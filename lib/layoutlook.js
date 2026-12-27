// lib/layoutlook.js -- a level's LAYOUT as a clean drawing: what holds, what kills, what he touches, and the way through
// (Evgeni 2026-12-27 on the old one, a box per object: "it's just way too cubey ... I don't know what I'm looking at";
// "just I guess grid and the structures and the spikes"). One copy, node and browser. The workbench page draws "layout only"
// and the lower half of "game + layout" with it, for every version (a version's own engine only brings its data).
//   draw(ctx, L, V, k, opt) -> L = SCENE.prepare's level, V = {W, H, cx, cy, scale}; opt {route, f, look, player}. Returns what
//                              SCENE.draw returns ({LS, sx, sy, camX, camY, groundY, view}), so beats and marks go on it too
//   hits(L)                 -> which orbs and pads the way through sets off, when and where
//   build(L)                -> the pieces of the drawing (cached on L): solids, hazards, orbs, pads, gates as level shapes
// The drawing: a plain dark board with a grid of blocks; all solids and slopes in one colour as one shape with one outline;
// everything that kills in red (spikes, saws, spike slopes); orbs, pads and gates in GD's own colours, gates with their name.
// The orbs and pads the way through sets off stand out: bright, tied to the spot on the path where he sets them off, and they flash
// as it happens; the ones it passes by are faint (Evgeni 2026-12-27: "it's not exactly clear which orb activates").
// A block nobody sees in the game is drawn too: it is part of the layout.
(function (GD) {
  const TPS = 240;
  const BOARD = "#10141f", GRID = "120,140,190", BODY = "#4a5a8c", EDGE = "#c3d0ff", KILL = "#ff3f66", KILL_EDGE = "#ffc2cf", KILL_CORE = "#8c1733", KILL_LINE = "#b3234a";
  const SPIKE_SLOPES = new Set([363, 364, 366, 367, 1717, 1718, 1723, 1724]);   // lib/physics.js "SPIKE SLOPES"
  const GATE = { 45: "mirror", 46: "mirror off", 10: "gravity down", 11: "gravity up", 2926: "gravity flip", 99: "big", 101: "mini", 200: "0.5x", 201: "1x", 202: "2x", 203: "3x", 1334: "4x", 286: "dual", 287: "dual off", 747: "teleport", 2902: "teleport" };
  const on = (o, key) => !!(o.props && o.props[key] === "1");

  // a point of the object's own drawing (y up) in the level: scaled, flipped, turned clockwise
  function placer(o) {
    const p = o.props || {}, u = +p[32] || 1, kx = (+p[128] || u) * (o.flipX ? -1 : 1), ky = (+p[129] || u) * (o.flipY ? -1 : 1), a = (o.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return (x, y) => { x *= kx; y *= ky; return [o.x + x * c + y * s, o.y - x * s + y * c]; };
  }
  const span = q => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, x1, y0, y1 }; };

  // one object -> one piece {t, q: its corners, ...} or null (deco, triggers, helpers)
  function piece(o) {
    const d = GD.objInfo(o.id), k = d.kind, touch = !on(o, 121), hb = d.hit || { w: 30, h: 30 };
    const at = placer(o), poly = (t, q) => { q = q.map(p => at(p[0], p[1])); return Object.assign({ t, q, o }, span(q)); };
    const round = (t, r, more) => { const c = at(0, 0), e = at(r, 0), R = Math.hypot(e[0] - c[0], e[1] - c[1]); return Object.assign({ t, o, d, x: c[0], y: c[1], r: R, x0: c[0] - R, x1: c[0] + R, y0: c[1] - R, y1: c[1] + R }, more); };
    if (k === "solid") return touch ? box(hb, "solid") : null;
    if (k === "slope") { const w = hb.w / 2, h = hb.h / 2; return touch ? poly(SPIKE_SLOPES.has(o.id) ? "kill" : "solid", [[-w, -h], [w, -h], [w, h]]) : null; }
    if (k === "hazard") {
      if (!touch) return null;
      if (d.shape === "saw") return round("saw", d.r);
      // a spike's killing box is a small part of its drawing: 6 x 12 in a 30 x 30 triangle (GD's spikes and pits keep that share)
      if (hb.w <= 15 && hb.h <= 21 && o.id !== 3610) { const w = Math.min(30, 5 * hb.w) / 2, h = Math.min(30, 2.5 * hb.h) / 2, x = hb.ox || 0; return poly("kill", [[x - w, -h], [x, h], [x + w, -h]]); }
      return box(hb, "kill");
    }
    if (k === "orb") return round("orb", 15);
    if (k === "pad") { const p = round("pad", 15); p.at = at; return p; }
    if (GATE[o.id] || k === "mode") { const p = round("gate", k === "speed" ? 24 : k === "mode" || k === "dual" ? 44 : 38); p.name = k === "mode" ? d.mode : GATE[o.id]; p.hid = on(o, 135); p.off = !touch; return p; }
    if (k === "coin" || d.coin) return round("coin", 15);
    return null;
    function box(b, t) { const w = b.w / 2, h = b.h / 2, x = b.ox || 0, y = b.oy || 0; return poly(t, [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]]); }
  }

  // a gate stands once: the hidden copies that fill the way over and under it (tools/gatecatch.js) would read as a wall of gates
  function gatesOnce(list, path) {
    let j = 0; const p = path || [];
    const way = list.slice().sort((a, b) => a.x - b.x); for (const g of way) { while (j < p.length - 1 && p[j].x < g.x) j++; g.far = p[j] ? Math.abs(p[j].y - g.y) : 0; }
    way.sort((a, b) => (a.hid - b.hid) || (a.far - b.far)); const keep = [], cell = new Map();
    for (const g of way) { const key = c => g.o.id + ":" + c, c = Math.round(g.x / 60); let twin = false;
      for (const e of [c - 1, c, c + 1]) for (const h of cell.get(key(e)) || []) if (Math.abs(h.x - g.x) < 45 && (g.hid ? Math.abs(h.y - g.y) < 600 : Math.abs(h.y - g.y) < 30)) twin = true;
      if (twin) continue; keep.push(g); if (!cell.has(key(c))) cell.set(key(c), []); cell.get(key(c)).push(g); }
    return keep;
  }

  function build(L) {
    if (L.layoutPieces) return L.layoutPieces;
    const moved = L.phys || new Set(), still = [], gates = [], live = [];
    for (let i = 0; i < L.level.objects.length; i++) { const o = L.level.objects[i]; if (moved.has(i)) { live.push(i); continue; } const p = piece(o); if (p) { p.i = i; (p.t === "gate" ? gates : still).push(p); } }
    for (const g of gatesOnce(gates, L.path)) still.push(g);
    still.sort((a, b) => a.x0 - b.x0); let wide = 0; for (const p of still) wide = Math.max(wide, p.x1 - p.x0);
    return L.layoutPieces = { still, wide, live, x0: Float64Array.from(still, p => p.x0) };
  }
  // the pieces triggers move, as they are at tick k (as the game above shows them); a version whose data cannot be posed here: as built
  function moving(L, B, k) {
    if (!B.live.length) return [];
    if (B.at === k) return B.now;
    let list = null;
    if (GD.posedObjects && L.world.posed && !B.unposed) try {
      if (!B.sub) { const set = new Set(B.live); B.sub = Object.assign({}, L.world, { posed: L.world.posed.filter(p => set.has(p.i)) }); }
      list = GD.posedObjects(B.sub, L.path[k]).filter(p => !p.off);
    } catch (e) { B.unposed = true; }
    if (!list) list = B.live.map(i => ({ i, o: L.level.objects[i] }));
    const out = [], gates = []; for (const e of list) { const p = piece(e.o); if (p) p.i = e.i; if (p) (p.t === "gate" ? gates : out).push(p); }
    B.at = k; return B.now = out.concat(gatesOnce(gates, null));
  }

  // what the way through sets off: object index -> [{k: tick, x, y: where he is then}], orbs and pads only. The sim lists what each
  // player has used near him (s.used), so a new entry there is the moment. A player who has just come in brings his list with him
  function hits(L) {
    if (L.layoutHits) return L.layoutHits;
    const m = new Map(), p = L.path, kind = i => { const o = L.level.objects[i]; return o && GD.objInfo(o.id).kind; };
    const look = (now, was, k) => { const u = now.used, v = was && was.used; if (!u || !u.length || u === v) return;
      for (const i of u) if (!(v && v.includes(i)) && /^(orb|pad)$/.test(kind(i))) { if (!m.has(i)) m.set(i, []); m.get(i).push({ k, x: now.x, y: now.y }); } };
    for (let k = 1; k < p.length && !p[k].ghost; k++) { look(p[k], p[k - 1], k); if (p[k].p2 && p[k - 1].p2) look(p[k].p2, p[k - 1].p2, k); }
    return L.layoutHits = m;
  }

  function draw(ctx, L, V, k, opt) {
    opt = opt || {}; k = Math.max(0, Math.min(L.path.length - 1, k | 0));
    const { W, H, scale } = V, camX = V.cx - W / 2 / scale, camY = V.cy, groundY = H / 2, sx = x => (x - camX) * scale, sy = y => groundY - (y - camY) * scale;
    const view = { W, H, scale, camX, camY, groundY, sx, sy }, cell = 30 * scale, xa = camX - 60, xb = camX + W / scale + 60, ya = camY - H / 2 / scale - 60, yb = camY + H / 2 / scale + 60;
    const B = build(L), see = { solid: [], kill: [], saw: [], orb: [], pad: [], gate: [], coin: [] }, take = p => { if (p.x1 > xa && p.x0 < xb && p.y1 > ya && p.y0 < yb) see[p.t].push(p); };
    { let a = 0, b = B.x0.length; const from = xa - B.wide; while (a < b) { const m = (a + b) >> 1; if (B.x0[m] < from) a = m + 1; else b = m; } for (let i = a; i < B.x0.length && B.x0[i] < xb; i++) take(B.still[i]); }
    for (const p of moving(L, B, k)) take(p);
    ctx.save(); ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.lineJoin = "miter"; ctx.miterLimit = 3;
    ctx.fillStyle = BOARD; ctx.fillRect(0, 0, W, H); grid(ctx, view);
    const rim = (fill, line, w, bare) => { if (w) { ctx.strokeStyle = line; ctx.lineWidth = w; ctx.stroke(); } if (!bare) { ctx.fillStyle = fill; ctx.fill(); } };
    // every outline first, then every body over it: only the outline round the whole shape is left.
    // What kills goes under the structures: a spike's foot and a saw's half stand behind the block that carries them, as in the game
    const edge = Math.max(1, Math.min(2.2, 1.1 * scale)), fine = cell > 9;
    if (see.kill.length) { trace(ctx, see.kill, sx, sy); rim(KILL, KILL_EDGE, fine ? 2.2 * edge : 0); if (fine) rim(0, KILL_LINE, 0.8 * edge, true); }
    if (see.saw.length) saws(ctx, see.saw, sx, sy, scale, fine, () => rim(KILL, KILL_EDGE, fine ? 1.8 * edge : 0));
    const floor = sy(0) < H + 4 ? [{ q: [[xa - 60, 0], [xb + 60, 0], [xb + 60, Math.min(ya, -60) - 60], [xa - 60, Math.min(ya, -60) - 60]] }] : [];
    trace(ctx, see.solid.concat(floor), sx, sy); rim(BODY, EDGE, 2 * edge, true); rim(BODY, BODY, 0.7);
    // the end
    { const X = sx(L.world.endX); if (X > -40 && X < W + 40) { ctx.strokeStyle = "#3dffb0"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(X, 0); ctx.lineTo(X, H); ctx.stroke(); ctx.setLineDash([]); tag(ctx, "end", X, 14, "#3dffb0", W); } }
    for (const p of see.gate) gate(ctx, p, sx, sy, scale);
    if (opt.route) route(ctx, L, k, sx, sy, scale, camX, W);
    // no faint ones where the route is not whole: nobody knows there what it would have set off
    const H1 = hits(L), pale = !L.death && !!L.events.length, dim = p => { ctx.globalAlpha = pale && !H1.has(p.i) ? 0.3 : 1; };
    if (opt.route) for (const p of see.pad.concat(see.orb)) tie(ctx, p, H1.get(p.i), k, L, sx, sy, scale);
    for (const p of see.pad) { dim(p); pad(ctx, p, sx, sy, scale, edge); }
    for (const p of see.orb) { dim(p); orb(ctx, p, sx, sy, scale); }
    ctx.globalAlpha = 1; for (const p of see.pad.concat(see.orb)) flash(ctx, p, H1.get(p.i), k, sx, sy, scale);
    for (const p of see.coin) { ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), Math.max(4, p.r * scale), 0, 7); ctx.fillStyle = "#6b5510"; ctx.fill(); ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = Math.max(1.5, 3 * scale); ctx.stroke(); }
    names(ctx, see.gate, sx, sy, scale, W);
    if (L.death) { const X = sx(L.death.x), Y = sy(L.death.y); if (X > -20 && X < W + 20) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X - 9, Y - 9); ctx.lineTo(X + 9, Y + 9); ctx.moveTo(X + 9, Y - 9); ctx.lineTo(X - 9, Y + 9); ctx.stroke(); } }
    ctx.restore();
    if (opt.player !== false) him(ctx, L, k, opt, view);
    return { LS: null, sx, sy, camX, camY, groundY, view };
  }

  // the blocks' grid, every fourth line stronger; far out the thin ones go, then the others spread
  function grid(ctx, v) {
    let step = 30; while (step * v.scale < 11) step *= 4;
    const strong = step * 4, a0 = Math.min(0.13, 0.05 + step * v.scale / 500);
    for (const [st, al] of [[step, a0], [strong, 0.24]]) { ctx.strokeStyle = `rgba(${GRID},${al})`; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = Math.ceil(v.camX / st) * st; v.sx(x) < v.W; x += st) { const X = Math.round(v.sx(x)) + 0.5; ctx.moveTo(X, 0); ctx.lineTo(X, v.H); }
      for (let y = Math.ceil((v.camY - v.H / 2 / v.scale) / st) * st; v.sy(y) > 0; y += st) { const Y = Math.round(v.sy(y)) + 0.5; ctx.moveTo(0, Y); ctx.lineTo(v.W, Y); }
      ctx.stroke(); }
  }
  // one path round many shapes, all walked the same way round so that where two lie on each other the fill has no hole
  function trace(ctx, list, sx, sy) {
    ctx.beginPath();
    for (const { q } of list) { let a = 0; for (let i = 0; i < q.length; i++) { const p = q[i], n = q[(i + 1) % q.length]; a += p[0] * n[1] - n[0] * p[1]; }
      const n = q.length; for (let i = 0; i < n; i++) { const p = q[a < 0 ? n - 1 - i : i]; if (i) ctx.lineTo(sx(p[0]), sy(p[1])); else ctx.moveTo(sx(p[0]), sy(p[1])); } ctx.closePath(); }
  }
  function saws(ctx, list, sx, sy, scale, fine, paint) {
    ctx.beginPath();
    for (const p of list) { const X = sx(p.x), Y = sy(p.y), r = p.r * scale, n = Math.max(8, Math.min(20, Math.round(p.r / 2.4))), R = r * 1.16;
      if (!fine || p.r < 7) { ctx.moveTo(X + r, Y); ctx.arc(X, Y, r, 0, 7); continue; }
      for (let i = 0; i <= n; i++) { const a = i * 2 * Math.PI / n, b = a + Math.PI / n * 1.5; if (i) ctx.lineTo(X + R * Math.cos(a), Y + R * Math.sin(a)); else ctx.moveTo(X + R, Y); if (i < n) ctx.lineTo(X + r * 0.93 * Math.cos(b), Y + r * 0.93 * Math.sin(b)); } }
    paint(); if (!fine) return;
    ctx.beginPath(); for (const p of list) if (p.r >= 7) { const X = sx(p.x), Y = sy(p.y), r = p.r * scale * 0.42; ctx.moveTo(X + r, Y); ctx.arc(X, Y, r, 0, 7); } ctx.fillStyle = KILL_CORE; ctx.fill();
  }
  // an orb: a ball in its own colour with a white rim; an arrow on it when it does more than throw him up
  function orb(ctx, p, sx, sy, scale) {
    const X = sx(p.x), Y = sy(p.y), r = Math.max(4.5, p.r * scale), act = p.d.act;
    ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fillStyle = p.d.color || "#ffe000"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(1.2, r * 0.16); ctx.stroke();
    if (r < 7) return; ctx.save(); ctx.translate(X, Y); ctx.strokeStyle = act === "black" ? "#fff" : "#10141f"; ctx.lineWidth = r * 0.24; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath();
    if (act === "dash") { ctx.rotate((p.o.rot || 0) * Math.PI / 180); if (p.o.flipX) ctx.scale(-1, 1); for (const x of [-0.42, 0.12]) { ctx.moveTo(x * r, -0.42 * r); ctx.lineTo((x + 0.36) * r, 0); ctx.lineTo(x * r, 0.42 * r); } }
    else if (act === "blue" || act === "green" || act === "spider") for (const s of [-1, 1]) { ctx.moveTo(-0.34 * r, s * 0.16 * r); ctx.lineTo(0, s * 0.52 * r); ctx.lineTo(0.34 * r, s * 0.16 * r); }
    else if (act === "black") { ctx.moveTo(-0.4 * r, -0.12 * r); ctx.lineTo(0, 0.34 * r); ctx.lineTo(0.4 * r, -0.12 * r); }
    else { ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.arc(0, 0, r * 0.36, 0, 7); ctx.fill(); ctx.restore(); return; }
    ctx.stroke(); ctx.restore();
  }
  // where on the path he sets it off: a dot there and a line to the orb. One that moves: only round that moment
  function tie(ctx, p, at, k, L, sx, sy, scale) {
    if (!at || scale < 0.35) return; const moves = L.phys && L.phys.has(p.i);
    for (const h of at) { if ((moves || L.layoutBack) && Math.abs(h.k - k) > (moves ? 60 : 720)) continue; const X = sx(h.x), Y = sy(h.y);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(1.5, 2.2 * scale); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(sx(p.x), sy(p.y)); ctx.stroke();
      ctx.beginPath(); ctx.arc(X, Y, Math.max(2.5, 4 * scale), 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); }
  }
  // the moment it goes off: a ring in its colour running outwards for 0.4 s
  const FLASH = 96;
  function flash(ctx, p, at, k, sx, sy, scale) {
    const h = at && at.find(h => k >= h.k && k < h.k + FLASH); if (!h) return;
    const u = (k - h.k) / FLASH, X = sx(p.x), Y = sy(p.y), r = Math.max(5, p.r * scale); ctx.save();
    ctx.globalAlpha = 0.55 * (1 - u); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(X, Y, r * 1.15, 0, 7); ctx.fill();
    ctx.globalAlpha = 1 - u; ctx.lineWidth = Math.max(2, r * 0.34 * (1 - u * 0.6)); for (const [q, c] of [[1.3 + 1.7 * u, p.d.color || "#ffe000"], [1.15 + 1.1 * u, "#fff"]]) { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(X, Y, r * q, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  function pad(ctx, p, sx, sy, scale, edge) {
    const pt = (x, y) => { const q = p.at(x, y); return [sx(q[0]), sy(q[1])]; }, h = Math.max(8, 5 / scale), a = pt(-14, -2.5), b = pt(-9, h), c = pt(9, h), d = pt(14, -2.5);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.bezierCurveTo(b[0], b[1], c[0], c[1], d[0], d[1]); ctx.closePath(); ctx.fillStyle = p.d.color || "#ffe000"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = edge; ctx.stroke();
  }
  // a gate: a ring he goes through, turned as it stands; a speed gate: its arrows
  function gate(ctx, p, sx, sy, scale) {
    const c = p.d.color || "#3dffb0"; ctx.save(); ctx.translate(sx(p.x), sy(p.y)); ctx.rotate((p.o.rot || 0) * Math.PI / 180); const k = p.r * scale; ctx.strokeStyle = c;
    if (p.d.kind === "speed") { const n = ({ 200: 1, 201: 1, 202: 2, 203: 3, 1334: 4 })[p.o.id] || 1, b = (p.o.id === 200) !== !!p.o.flipX ? -1 : 1; ctx.lineWidth = Math.max(2, 4.5 * scale); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.beginPath();
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * k * 0.42; ctx.moveTo(x - 0.2 * k * b, -0.72 * k); ctx.lineTo(x + 0.2 * k * b, 0); ctx.lineTo(x - 0.2 * k * b, 0.72 * k); } ctx.stroke(); }
    else { ctx.beginPath(); ctx.ellipse(0, 0, Math.max(3, k * 0.34), k, 0, 0, 7); ctx.globalAlpha = 0.28; ctx.fillStyle = c; ctx.fill(); ctx.globalAlpha = 1; ctx.lineWidth = Math.max(2, 4.5 * scale); ctx.stroke(); }
    ctx.restore();
  }
  function tag(ctx, text, X, Y, colour, W) {
    ctx.font = "600 11px system-ui, sans-serif"; const w = ctx.measureText(text).width + 10, x = Math.max(2, Math.min(W - w - 2, X - w / 2));
    ctx.fillStyle = "rgba(10,13,22,.88)"; ctx.fillRect(x, Y - 8, w, 16); ctx.fillStyle = colour; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(text, x + 5, Y + 0.5); return { x, y: Y - 8, w, h: 16 };
  }
  // each gate's name over it; a name that would lie on another goes one line up
  function names(ctx, list, sx, sy, scale, W) {
    if (scale < 0.5) return; const put = []; ctx.font = "600 11px system-ui, sans-serif";
    for (const p of list.slice().sort((a, b) => a.x - b.x)) { const X = sx(p.x), w = ctx.measureText(p.name).width + 10; if (X < 0 || X > W) continue;
      let Y = Math.max(10, sy(p.y) - p.r * scale - 12); for (let n = 0; n < 8 && put.some(q => Math.abs(q.X - X) < (q.w + w) / 2 + 2 && Math.abs(q.Y - Y) < 17); n++) Y = Y - 17 < 10 ? Y + 17 * (n + 1) : Y - 17;
      if (put.some(q => q.name === p.name && Math.abs(q.X - X) < 60)) continue;
      put.push({ X, Y, w, name: p.name }); tag(ctx, p.name, X, Y, p.d.color === "#555" ? "#fff" : p.d.color || "#fff", W); }
  }
  // the way through: bright where he holds the button. A run that comes back over itself shows only the seconds round now
  function route(ctx, L, k, sx, sy, scale, camX, W) {
    const p = L.path; if (p.length < 2) return;
    if (L.layoutBack === undefined) { let m = -Infinity; L.layoutBack = p.some(q => { const b = q.x < m - 40; if (q.x > m) m = q.x; return b; }); }
    const from = L.layoutBack ? Math.max(0, k - 360) : 0, to = L.layoutBack ? Math.min(p.length, k + 720) : p.length, x1 = camX + W / scale, step = Math.max(1, Math.round(2 / Math.max(scale, 0.05))); ctx.lineCap = ctx.lineJoin = "round";
    for (const second of [false, true]) { let last = null, col = null; const end = () => { if (last) ctx.stroke(); last = null; };
      for (let i = from; i < to; i += step) { const a = p[i], s = second ? (a.hd ? null : a.p2) : a; if (!s || a.x < camX - 60 || a.x > x1 + 60) { end(); continue; }
        const c = a.ghost ? "rgba(255,255,255,.3)" : L.held[i] ? "#ffe14d" : second ? "#7fd4ff" : "#3dffb0", X = sx(s.x), Y = sy(s.y);
        if (last && Math.hypot(s.x - last[2], s.y - last[3]) > 60 + step * 8) end();
        if (last && c !== col) { ctx.lineTo(X, Y); end(); }
        if (!last) { ctx.beginPath(); ctx.strokeStyle = c; ctx.lineWidth = L.held[i] ? 3 : 2; ctx.moveTo(X, Y); col = c; } else ctx.lineTo(X, Y); last = [X, Y, s.x, s.y]; }
      end(); }
  }
  // him, as the game draws him (GD's own LOOK or the version's), never too small to find
  function him(ctx, L, k, opt, v) {
    const LK = opt.look || GD.LOOK, a = L.path[k], b = L.path[Math.min(k + 1, L.path.length - 1)], f = opt.f || 0, big = Math.max(1, 0.45 / v.scale);
    const one = (s, n, rot) => { if (!s) return; const far = !n || Math.abs(n.x - s.x) + Math.abs(n.y - s.y) > 60, q = Object.assign({}, s, { x: s.x + (far ? 0 : n.x - s.x) * f, y: s.y + (far ? 0 : n.y - s.y) * f, rot: rot == null ? s.rot : rot });
      const local = (o, fn) => { ctx.save(); ctx.translate(v.sx(o.x), v.sy(o.y)); ctx.rotate((o.rot || 0) * Math.PI / 180); const z = v.scale * big; ctx.scale(z * (o.flipX ? -1 : 1), -z * (o.flipY ? -1 : 1)); fn(); ctx.restore(); };
      ctx.save(); ctx.globalAlpha = a.ghost ? 0.5 : 1; try { LK.drawPlayer(ctx, v, q, L.held[k], local, 311, null); } catch (e) { const X = v.sx(q.x), Y = v.sy(q.y), r = Math.max(5, 13 * v.scale); ctx.fillStyle = "#fff"; ctx.fillRect(X - r, Y - r, 2 * r, 2 * r); } ctx.restore(); };
    if (a.p2 && !a.hd) one(a.p2, b.p2, null);
    one(a, b, L.vrot ? L.vrot[k] : null);
  }
  GD.LAYOUTLOOK = { draw, build, piece, hits, TPS };
  if (typeof module !== "undefined") module.exports = GD.LAYOUTLOOK;
})(typeof module !== "undefined"
  ? Object.assign({}, require("./gd.js"), require("./objects.js"), require("./physics.js"), require("./look.js"))
  : (window.GD = window.GD || {}));
