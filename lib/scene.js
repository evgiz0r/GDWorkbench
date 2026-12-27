// lib/scene.js -- a level drawn with a FREE camera (any centre, any zoom), for the workbench viewer (WORKBENCH.md).
// One copy, node and browser. It reuses the game look (lib/look.js), the visual triggers (lib/vfx.js), the physics
// (lib/physics.js) and the camera track (lib/camera.js); it adds no look of its own.
//   prepare(levelStr, events?) -> L: level, world, path (world x, y; a ghost past a death or with no route), held, look, vfx,
//                                 box (the world's bounds), dur (s), death
//   draw(ctx, L, view, k, opt)  -> draws the level as at tick k. view = {W, H, cx, cy, scale}: the world point at the canvas
//                                 centre and px per unit. opt: {player: true, trail: true, route: true, layout: false}
//   tickNear(L, x, y)           -> the path tick nearest a world point (colours and moving deco follow the view, not the clock)
//   follow(L, k, W, H, scale)   -> the centre GD's own camera has at tick k (player 36% across, the eased height track)
(function (GD) {
  const TPS = 240;
  const kindOf = id => GD.objInfo(id).kind;

  function prepare(levelStr, events) {
    const level = GD.parseLevel(levelStr), world = GD.makeWorld(level.objects, level.header);
    const ev = events || [];
    let path = [], death = null;
    try { path = GD.run(world, ev).path.slice(); } catch (e) { path = [GD.startState(world)]; }
    const raw = path.slice();
    if (GD.worldXY && path.some(s => s.hd)) for (let k = 0; k < path.length; k++) if (path[k].hd) { const [X, Y] = GD.worldXY(path[k]); path[k] = Object.assign({}, path[k], { x: X, y: Y }); }
    let last = path[path.length - 1];
    if (last.dead || (!last.done && last.x < world.endX - 30)) { death = { x: last.x, y: last.y, t: (path.length - 1) / TPS, noRoute: !ev.length }; ghost(level, world, path); }
    const held = new Uint8Array(path.length);
    { const e = ev.slice().sort((a, b) => a.tick - b.tick); let h = 0, j = 0; for (let k = 0; k < path.length; k++) { while (j < e.length && e[j].tick <= k) { h = e[j].type === "press" ? 1 : 0; j++; } held[k] = h; } }
    const L = { level, world, path, held, death, events: ev };
    L.vrot = GD.LOOK.visualRot ? GD.LOOK.visualRot(path) : null;
    // a level that turns its gameplay times its triggers by the channel walk, not by x (lib/vfx.js chanTimes)
    const CT = GD.VFX && GD.VFX.chanTimes ? GD.VFX.chanTimes(level, world, raw, GD.worldXY) : null;
    const oIdx = CT ? new Map(level.objects.map((o, i) => [o, i])) : null;
    L.look = GD.LOOK.timeline(level, (x, o) => { if (CT && o && oIdx.has(o) && !(o.props && o.props[11] === "1")) { const i = oIdx.get(o); return CT.has(i) ? CT.get(i) : Infinity; }
      let lo = 0, hi = path.length - 1; if (path[hi].x < x) return Infinity;
      while (lo < hi) { const m = (lo + hi) >> 1; if (path[m].x >= x) hi = m; else lo = m + 1; } return lo / TPS; });
    try { L.vfx = GD.VFX.build(level, path, L.look, CT); L.dyn = new Set(L.vfx.dynamic.concat(L.vfx.physIdx || [])); L.phys = new Set(L.vfx.physIdx || []); } catch (e) { L.vfx = null; L.dyn = new Set(); L.phys = new Set(); }
    for (const p of world.posed || []) L.dyn.add(p.i);
    // static objects by x (culling), the play objects' bounds
    const objs = level.objects, st = [];
    let x0 = 0, x1 = world.endX || 0, y0 = 0, y1 = 300;
    for (let i = 0; i < objs.length; i++) { const o = objs[i]; o._i = i; if (kindOf(o.id) === "trigger") continue;
      if (!L.dyn.has(i)) st.push(i); x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); y0 = Math.min(y0, o.y); y1 = Math.max(y1, o.y); }
    for (const s of path) { if (s.y < y0) y0 = s.y; if (s.y > y1) y1 = s.y; }
    st.sort((a, b) => objs[a].x - objs[b].x);
    L.st = Int32Array.from(st); L.sx = Float64Array.from(st.map(i => objs[i].x));
    L.box = { x0: x0 - 60, x1: x1 + 60, y0: Math.min(y0, 0) - 60, y1: y1 + 120 };
    L.dur = (path.length - 1) / TPS;
    return L;
  }
  // past a death (or with no route) the camera goes on at the level's speed to its end: the whole level can be seen and played
  function ghost(level, world, path) {
    const portals = level.objects.filter(o => /^(speed|mode|gravity)$/.test(kindOf(o.id))).sort((a, b) => a.x - b.x);
    const v = sp => ((GD.SPEEDS[sp] || GD.SPEEDS[1]).x) * 60 / TPS;
    let k = path.length - 1; while (k > 0 && path[k].dead) k--;
    const b = path[k]; let x = b.x, y = b.y, sp = b.sp, mode = b.mode, grav = b.grav, pi = portals.findIndex(o => o.x > x); if (pi < 0) pi = portals.length;
    path.length = k + 1;
    for (let j = k + 1; x < world.endX + 60 && j < TPS * 1200; j++) {
      x += v(sp);
      while (pi < portals.length && portals[pi].x <= x) { const o = portals[pi], d = GD.objInfo(o.id);
        if (d.kind === "speed") sp = d.speed; else if (d.kind === "mode") { mode = d.mode; y = o.y; } else if (d.kind === "gravity") grav = d.grav === 0 ? -(grav || 1) : d.grav; pi++; }
      path.push(Object.assign({}, b, { x, y, sp, mode, grav, tick: j, dead: false, ghost: true }));
    }
  }
  function tickNear(L, x, y) {
    const p = L.path; let best = 0, bd = Infinity;
    const step = Math.max(1, Math.floor(p.length / 4000));
    for (let k = 0; k < p.length; k += step) { const dx = p[k].x - x, dy = (p[k].y - y) * 1.5, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = k; } }
    for (let k = Math.max(0, best - step); k < Math.min(p.length, best + step); k++) { const dx = p[k].x - x, dy = (p[k].y - y) * 1.5, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = k; } }
    return best;
  }
  // a view-friendly follow (not GD's own camera: a viewer must show the play whatever offsets the level sets): the player's
  // height eased over the run (a flying band's middle while flying), snapping through teleports; the ground kept low in view
  function follow(L, k, W, H, scale) {
    if (!L.ys) { const p = L.path, ys = new Float32Array(p.length); let c = null;
      for (let j = 0; j < p.length; j++) { const s = p[j], fly = isFinite(s.ceilY) && isFinite(s.floorY) && s.mode !== "cube" && s.mode !== "robot";
        const w = fly ? (s.floorY + s.ceilY) / 2 : s.y; c = c == null || Math.abs(w - c) > 400 ? w : c + (w - c) * (1 - Math.exp(-(fly ? 4 : 3) / TPS)); ys[j] = c; }
      L.ys = ys; }
    k = Math.max(0, Math.min(L.path.length - 1, k | 0));
    const viewH = H / scale, s = L.path[k];
    // a level with deco locked to the camera's y (901 key 142) or a static camera (1914): follow the same camera height the
    // locks follow (lib/vfx.js camY, GD's own camera), else the locked picture drifts on screen as the two cameras part
    // (Evgeni 2026-12-14 on the RGB dream at 21.6 s: "the green dream drops down here, ... glitch?")
    // A level that sets its own view (zoom 1913, camera offset 1916, static camera 1914) gets GD's view centre and zoom too
    // (lib/vfx.js centresOf / zoomAt): z = GD's zoom at k, which the page multiplies into its scale while following
    // (Evgeni 2026-12-14 on the RGB dream, zoom 0.6 from the start: "dream out of picture")
    const V = L.vfx, VFX = GD.VFX;
    if (V && VFX && VFX.centresOf && V.path && V.path.length && (V.zoom.length || V.offset.length || V.statics.length)) {
      const C = VFX.centresOf(V), j = Math.min(k, V.path.length - 1);
      return { cx: C[2 * j], cy: C[2 * j + 1], z: V.zoom.length ? VFX.zoomAt(V, j / TPS) : 1 };
    }
    const cl = V && (V.camYLock || V.camY);
    if (cl && cl.length) return { cx: s.x + W / scale * 0.14, cy: cl[Math.min(k, cl.length - 1)] - 30 * 3.1 + viewH / 2, z: 1 };
    return { cx: s.x + W / scale * 0.14, cy: Math.max(L.ys[k] + viewH * 0.08, viewH / 2 - 100), z: 1 };
  }
  // the mirror portals the run goes through (45 turns the picture round left to right, 46 back): from the tick he touches one the
  // view flips over MIRROR_S. 1 = as built, -1 = mirrored, between = on its way. The play itself does not change, only the picture.
  const MIRROR_S = 0.5;
  function mirrorAt(L, k) {
    if (!L.mirrors) { L.mirrors = []; const ps = L.level.objects.filter(o => o.id === 45 || o.id === 46).sort((a, b) => a.x - b.x); let now = 1;
      if (ps.length) for (let i = 0; i < L.path.length; i++) { const s = L.path[i]; for (const o of ps) { const to = o.id === 45 ? -1 : 1;
        if (to !== now && Math.abs(s.x - o.x) < 32 && Math.abs(s.y - o.y) < 60) { L.mirrors.push({ k: i, to }); now = to; } } } }
    let m = 1;
    for (const q of L.mirrors) { if (q.k > k) break; const u = Math.min(1, (k - q.k) / TPS / MIRROR_S), e = u * u * (3 - 2 * u); m = m + (q.to - m) * e; }
    return m;
  }
  function draw(ctx, L, V, k, opt) {
    opt = opt || {};
    // opt.mirror: the view rides with him, so it flips as GD's does (off in a free look round: there the level stays as it is built)
    if (opt.mirror) { const m = mirrorAt(L, k + (opt.f || 0)); if (m !== 1) { const w = Math.abs(m) < 0.02 ? 0.02 : m;
      // squeezed, the picture leaves the sides free: GD's own background is what stands there (without it the last frame stayed on screen)
      const Q = V.W / V.scale; GD.LOOK.drawBackground(ctx, { W: V.W, H: V.H, scale: V.scale, camX: V.cx - Q / 2, camY: V.cy, groundY: V.H / 2, sx: x => (x - V.cx + Q / 2) * V.scale, sy: y => V.H / 2 - (y - V.cy) * V.scale },
        GD.LOOK.stateAt(L.look, Math.max(0, Math.min(L.path.length - 1, k | 0)) / TPS)); ctx.save(); ctx.translate(V.W / 2, 0); ctx.scale(w, 1); ctx.translate(-V.W / 2, 0);
      const r = draw(ctx, L, V, k, Object.assign({}, opt, { mirror: false })), sx0 = r.sx; ctx.restore(); r.sx = x => V.W / 2 + (sx0(x) - V.W / 2) * w; r.mirror = m; return r; } }
    const W = V.W, H = V.H, scale = V.scale, camX = V.cx - W / 2 / scale, camY = V.cy, groundY = H / 2;
    const sx = x => (x - camX) * scale, sy = y => groundY - (y - camY) * scale;
    const view = { W, H, scale, camX, sx, sy };
    k = Math.max(0, Math.min(L.path.length - 1, k | 0));
    // the moment between two ticks while playing (opt.f), so the triggers' deco and the camera move with the drawn player
    // instead of stepping on the 240 Hz grid while the player glides (Evgeni 2026-12-15: "not smooth compared to the real game")
    const s0 = L.path[k], t = (k + Math.max(0, Math.min(1, opt.f || 0))) / TPS;
    let LS = GD.LOOK.stateAt(L.look, t);
    const objs = L.level.objects;
    // what is in view (with a margin): static ones by the x index, every moving one
    const xpad = 300 + (LS.camRot ? H / scale : 0), xa = camX - xpad, xb = camX + W / scale + xpad;
    const idx = []; { let a = 0, b = L.sx.length; while (a < b) { const m = (a + b) >> 1; if (L.sx[m] < xa) a = m + 1; else b = m; }
      for (let i = a; i < L.sx.length && L.sx[i] <= xb; i++) idx.push(L.st[i]); }
    for (const i of L.dyn) idx.push(i);
    idx.sort((p, q) => p - q);
    const layout = opt.layout || W / scale > 30 * 260;   // very far out: the layout only (blocks, hazards, portals), fast
    let now = [];
    if (L.vfx && !layout) {
      const Vx = L.vfx; LS = GD.VFX.stateAt(Vx, t, LS);
      LS.tint = (o, m, d) => o._i === undefined ? null : GD.VFX.groupTint(Vx, LS, o, o._i, m, d);
      let phys = null;
      if (L.phys.size && GD.posedObjects && L.world.posed) { const sub = L.world.posed.filter(p => L.phys.has(p.i)); phys = new Map(); if (sub.length) for (const p of GD.posedObjects(Object.assign({}, L.world, { posed: sub }), s0)) phys.set(p.i, p.off ? null : p.o); }
      for (const i of idx) { const o = phys && phys.has(i) ? phys.get(i) : L.dyn.has(i) ? GD.VFX.pose(Vx, LS, objs[i], i) : objs[i]; if (o) now.push(o); }
    } else for (const i of idx) now.push(objs[i]);
    const local = (o, fn, scaled) => { ctx.save(); ctx.translate(sx(o.x), sy(o.y)); ctx.rotate((o.rot || 0) * Math.PI / 180);
      const p = scaled && o.props, kk = p ? +(p[32] || 1) || 1 : 1, kx = p ? kk * (+(p[128] || 1) || 1) : 1, ky = p ? kk * (+(p[129] || 1) || 1) : 1;
      ctx.scale(scale * kx * (o.flipX ? -1 : 1), -scale * ky * (o.flipY ? -1 : 1)); fn(); ctx.restore(); };
    const localS = (o, fn) => local(o, fn, true);
    GD.LOOK.drawBackground(ctx, view, LS);
    if (!layout && !LS.hideMG) GD.LOOK.drawMiddleground(ctx, view, LS);
    // camera rotate 2015 (lib/look.js camRot): everything after the sky turns about the view's centre (+ = the world clockwise on
    // screen; the sign in GD is unchecked, LOOP.md "The planet lab"); culling then keeps what is in the view's circle
    const camRot = !layout && LS.camRot ? LS.camRot : 0;
    if (camRot) { ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(camRot * Math.PI / 180); ctx.translate(-W / 2, -H / 2); }
    const reach = o => { const p = o.props; if (!p) return 90; const s = +(p[32] || 1) * Math.max(+(p[128] || 1), +(p[129] || 1)); return s > 1.5 ? 90 + 30 * s * scale : 90; };
    const RD = Math.hypot(W, H) / 2;
    const on = now.filter(o => { const r = reach(o), X = sx(o.x), Y = sy(o.y);
      return camRot ? Math.hypot(X - W / 2, Y - H / 2) < RD + r + 60 : X > -r && X < W + r && Y > -r - 200 && Y < H + r + 200; });
    // the player, his trail and particles: GD draws him between the bottom (B) and the top (T) layers, so deco on T1-T4 covers him
    // here too (Canvas Run's GD shot, 2026-12-23: a lit cap over half the cube that this viewer had shown behind him)
    const drawHim = () => { if (opt.player === false || LS.hidePlayer) return;
      const f = opt.f || 0, s1 = L.path[Math.min(k + 1, L.path.length - 1)];
      const s = Object.assign({}, s0, { x: s0.x + (s1.x - s0.x) * f, y: s0.y + (s1.y - s0.y) * f, rot: L.vrot ? L.vrot[k] : s0.rot });
      if (opt.trail !== false && !layout) try { GD.LOOK.drawTrail(ctx, view, L.path, k, f, s); } catch (e) {}
      if (!layout) try { drawEmitters(ctx, L, LS, k, sx, sy, scale); } catch (e) {}
      // the second player of a dual part, his trail and his icon, under the first (main levels, Evgeni 2026-12-27: with only one of them drawn
      // the dual portal looked skipped). `hd`: the second player waits out of play
      const q0 = s0.hd ? null : s0.p2;
      if (q0) try { const q1 = s1.p2 && Math.abs(s1.p2.x - q0.x) + Math.abs(s1.p2.y - q0.y) < 60 ? s1.p2 : q0, q = Object.assign({}, q0, { x: q0.x + (q1.x - q0.x) * f, y: q0.y + (q1.y - q0.y) * f });
        const away = { x: -1e6, y: 0, mode: "", dead: true };
        if (opt.trail !== false && !layout) GD.LOOK.drawTrail(ctx, view, L.path2 || (L.path2 = L.path.map(p => p.p2 && !p.hd ? p.p2 : away)), k, f, q);
        ctx.globalAlpha = s0.ghost ? 0.45 : 1; GD.LOOK.drawPlayer(ctx, view, q, L.held[k], local, (GD.SPEEDS[s.sp] || GD.SPEEDS[1]).x, null); } catch (e) {}
      ctx.globalAlpha = s0.ghost ? 0.45 : 1;
      try { GD.LOOK.drawPlayer(ctx, view, s, L.held[k], local, (GD.SPEEDS[s.sp] || GD.SPEEDS[1]).x, null); } catch (e) {}
      ctx.globalAlpha = 1;
    };
    if (layout) drawLayout(ctx, on, LS, sx, sy, scale);
    else drawGame(ctx, on, LS, view, local, localS, scale, drawHim);
    if (!LS.hideGround && sy(0) < H) GD.LOOK.drawGround(ctx, view, LS);
    if (!layout && !opt.noUI) drawPinned(ctx, L, LS, W, H);
    // the end line
    ctx.strokeStyle = "rgba(61,255,176,.5)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx(L.world.endX), 0); ctx.lineTo(sx(L.world.endX), H); ctx.stroke();
    if (opt.route && !camRot) { const X = sx(s0.x), Y = sy(s0.y), h = layout || opt.player === false ? 0 : 15 * scale;   // the line goes round him, not over him
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(X - h, Y - h, 2 * h, 2 * h); ctx.clip("evenodd"); drawRoute(ctx, L, sx, sy, scale, camX, W, k); if (L.dual === undefined) L.dual = L.path.some(p => p.p2 && !p.hd); if (L.dual) drawRoute(ctx, L, sx, sy, scale, camX, W, k, true); ctx.restore(); }   // a turned view: the straight route is no picture of the play
    if (L.death) { const X = sx(L.death.x), Y = sy(L.death.y); if (X > -20 && X < W + 20) { ctx.strokeStyle = "#ff3b6b"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X - 9, Y - 9); ctx.lineTo(X + 9, Y + 9); ctx.moveTo(X + 9, Y - 9); ctx.lineTo(X - 9, Y + 9); ctx.stroke(); } }
    if (layout) drawHim();
    if (camRot) ctx.restore();
    return { LS, sx, sy, camX, camY, groundY, view };
  }
  // what GD's UI trigger (3613: 51 = the group, 71 = its target object) pins to the screen: hearts, counters. It stands as far from the middle of the screen
  // as it was built from its target, in units of an unzoomed picture (GDLM 99 UI lab), whatever the camera does (House of Cards' hearts, 2026-12-27)
  function drawPinned(ctx, L, LS, W, H) {
    const objs = L.level.objects;
    if (L.pinned === undefined) { L.pinned = []; for (const q of objs) if (q.id === 3613 && q.props) { const g = String(q.props[51]), t = String(q.props[71]), has = (o, v) => String((o.props || {})[57] || "").split(".").includes(v), at = objs.find(o => has(o, t)); if (at) L.pinned.push({ x: at.x, y: at.y, on: objs.map((o, i) => i).filter(i => has(objs[i], g)) }); } }
    for (const P of L.pinned) { const scale = Math.min(H / 320, W / 512), px = x => W / 2 + (x - P.x) * scale, py = y => H / 2 - (y - P.y) * scale, list = P.on.map(i => L.vfx && L.dyn.has(i) ? GD.VFX.pose(L.vfx, LS, objs[i], i) : objs[i]).filter(Boolean);
      const local = (o, fn, scaled) => { ctx.save(); ctx.translate(px(o.x), py(o.y)); ctx.rotate((o.rot || 0) * Math.PI / 180); const p = scaled && o.props, kk = p ? +(p[32] || 1) || 1 : 1; ctx.scale(scale * kk * (p ? +(p[128] || 1) || 1 : 1) * (o.flipX ? -1 : 1), -scale * kk * (p ? +(p[129] || 1) || 1 : 1) * (o.flipY ? -1 : 1)); fn(); ctx.restore(); };
      drawGame(ctx, list, LS, { W, H, scale, camX: P.x - W / 2 / scale, sx: px, sy: py }, local, (o, fn) => local(o, fn, true), scale, () => {}); }
  }
  // a particle emitter (2065) riding the player -- a trail (tools/fxkit.js streak, tools/skitrail.js): the particles it left over
  // the last `life` seconds, along the run. Only the kind that stays in the level (field 52 = 1) and flies nowhere of its own;
  // texture and scatter are approximate, GD is the reference. Fields: tools/skitrail.js.
  function drawEmitters(ctx, L, LS, k, sx, sy, scale) {
    if (!L.emit) { L.emit = []; const V = L.vfx, rides = {};
      if (V) { for (const g in V.riders) rides[g] = V.riders[g][0].t;
        for (const t of V.trig) if (t.id === 901 && t.p[58] === "1" && t.p[59] === "1" && t.fires.length) rides[t.p[51]] = Math.min(rides[t.p[51]] ?? Infinity, t.fires[0]);
        for (const o of L.level.objects) if (o.id === 2065 && o.props && o.props[145]) { const gs = String(o.props[57] || "").split("."), g = gs.find(q => rides[q] != null), f = String(o.props[145]).split("a").map(Number);
          if (g != null && f[52] === 1 && f[1] === -1) L.emit.push({ g, gs, f, from: rides[g] }); } } }
    const p = L.path;
    for (const e of L.emit) { if (e.gs.some(g => LS.off && LS.off[g])) continue; const f = e.f, n = Math.round(f[2] * TPS), al = e.gs.reduce((a, g) => a * (LS.alpha && LS.alpha[g] != null ? LS.alpha[g] : 1), 1);
      ctx.save();
      for (let j = Math.max(1, k - n, Math.round(e.from * TPS)); j <= k; j += 2) { const s = p[j], u = (k - j) / n, m = (a, b) => a + (b - a) * u, sz = m(f[17], f[29]) * scale; if (sz <= 0.1) continue;
        const h = ((j * 7919) % 101) / 50 - 1;
        ctx.globalAlpha = Math.max(0, Math.min(1, m(f[27], f[39]) * al * 0.5)); ctx.fillStyle = `rgb(${m(f[21], f[33]) * 255 | 0},${m(f[23], f[35]) * 255 | 0},${m(f[25], f[37]) * 255 | 0})`;
        ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y + h * f[10]), sz / 2, 0, 7); ctx.fill(); }
      ctx.restore(); }
  }
  // the game look (lib/look.js), drawn in GD's layer order -- as the retired viewer did
  function drawGame(ctx, on, LS, view, local, localS, scale, him) {
    const back = [], front = [], blocks = [], zOf = o => +(o.props && o.props[24]) || 0, zoOf = GD.LOOK.zOrder;
    const isBackHaz = o => o.props && o.props[24] != null && +o.props[24] < 5 && kindOf(o.id) === "hazard";
    const drawObj = o => drawPlay(ctx, o, LS, localS, scale);
    for (const o of on) { const a = GD.LOOK.objAlpha(o, LS.alpha); if (a <= 0.01) continue; const kd = kindOf(o.id);
      if (GD.LOOK.isSkin(o.id)) blocks.push([o, a]); else if (isBackHaz(o)) back.push([o, a, 1]);
      else if (kd === "decoration") { if (o.props && +o.props[24] >= 5) front.push([o, a]); else back.push([o, a]); } }
    back.sort((p, q) => zOf(p[0]) - zOf(q[0]) || zoOf(p[0]) - zoOf(q[0]));
    for (const [o, a, hz] of back) { ctx.globalAlpha = hz ? a : a * (GD.LOOK.isFlat(o.id) ? 1 : 0.85); if (hz) drawObj(o); else local(o, () => GD.LOOK.drawDeco(ctx, o, LS)); ctx.shadowBlur = 0; }
    ctx.globalAlpha = 1;
    GD.LOOK.drawBlocks(ctx, view, LS, blocks, localS);
    for (const o of on) if (kindOf(o.id) === "slope") { const a = GD.LOOK.objAlpha(o, LS.alpha); if (a > 0.01) { ctx.globalAlpha = a; drawObj(o); ctx.globalAlpha = 1; ctx.shadowBlur = 0; } }
    front.sort((p, q) => (+p[0].props[24] - +q[0].props[24]) || zoOf(p[0]) - zoOf(q[0]));
    const overHaz = o => +o.props[24] > 5 || (+o.props[24] === 5 && zoOf(o) > 2);
    for (const [o, a] of front) if (!overHaz(o)) { ctx.globalAlpha = a * (GD.LOOK.isFlat(o.id) ? 1 : 0.85); local(o, () => GD.LOOK.drawDeco(ctx, o, LS)); }
    ctx.globalAlpha = 1;
    for (const o of on) { const d = GD.objInfo(o.id); if (GD.LOOK.isSkin(o.id) || d.kind === "decoration" || d.kind === "trigger" || d.kind === "slope" || isBackHaz(o)) continue;
      const a = GD.LOOK.objAlpha(o, LS.alpha); if (a <= 0.01) continue; ctx.globalAlpha = a; drawObj(o); ctx.globalAlpha = 1; ctx.shadowBlur = 0; }
    if (him) him();
    for (const [o, a] of front) if (overHaz(o)) { ctx.globalAlpha = a * (GD.LOOK.isFlat(o.id) ? 1 : 0.85); local(o, () => GD.LOOK.drawDeco(ctx, o, LS)); }
    ctx.globalAlpha = 1;
    for (const o of on) if (GD.LOOK.isMark(o.id) && o.id === 914) { const a = GD.LOOK.objAlpha(o, LS.alpha); if (a > 0.01) { ctx.globalAlpha = a; local(o, () => GD.LOOK.drawMark(ctx, o, LS)); ctx.globalAlpha = 1; } }
  }
  // far out: one small rect per play object, coloured by kind (no deco: tens of thousands of objects stay fast)
  function drawLayout(ctx, on, LS, sx, sy, scale) {
    const w = Math.max(1, 30 * scale);
    for (const o of on) { const d = GD.objInfo(o.id), X = sx(o.x), Y = sy(o.y);
      if (d.kind === "solid" || d.kind === "slope") ctx.fillStyle = "rgba(170,190,255,.75)";
      else if (d.kind === "hazard") ctx.fillStyle = "#ff3b6b";
      else if (d.kind === "orb" || d.kind === "pad") ctx.fillStyle = "#ffe14d";
      else if (/^(mode|speed|gravity|size|teleport)$/.test(d.kind)) ctx.fillStyle = d.color || "#3dffb0";
      else continue;
      const big = /^(mode|gravity|size|teleport)$/.test(d.kind) ? 3 : 1;
      ctx.fillRect(X - w / 2, Y - w * big / 2, w, w * big); }
  }
  function drawPlay(ctx, o, LS, localS, scale) {
    if (o.props && o.props["135"] === "1") return;
    const ch = o.props && +o.props[21], op = LS.opacity && ch && LS.opacity[ch] != null ? LS.opacity[ch] : 1; if (op <= 0.003) return;
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.min(1, op);
    const d = GD.objInfo(o.id);
    try {
      if (d.kind === "decoration" || d.kind === "trigger") return;
      if (d.kind === "hazard" && !/saw|box/.test(d.shape)) return localS(o, () => GD.LOOK.drawSpike(ctx, null, LS, o, d, scale));
      localS(o, () => {
        const c = GD.LOOK.css(LS.col[+(o.props && o.props[21])] || LS.col[1004] || [255, 255, 255]);
        ctx.lineWidth = 2; ctx.beginPath();
        if (d.kind === "slope") { ctx.moveTo(-15, -15); ctx.lineTo(15, -15); ctx.lineTo(15, 15); ctx.closePath(); ctx.fillStyle = "rgba(0,0,0,.85)"; ctx.fill(); ctx.strokeStyle = c; ctx.stroke(); }
        else if (d.kind === "hazard" && d.shape === "saw") { const R = d.r * 1.25, r = d.r, n = Math.max(8, Math.round(R / 2.2));
          for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, rr = i % 2 ? r : R; ctx.lineTo(rr * Math.cos(a), rr * Math.sin(a)); } ctx.closePath(); ctx.fillStyle = "rgba(0,0,0,.85)"; ctx.fill(); ctx.strokeStyle = c; ctx.stroke(); }
        else if (d.kind === "hazard") { const hb = d.hit || { w: 30, h: 30 }; ctx.fillStyle = "rgba(255,59,107,.35)"; ctx.fillRect((hb.ox || 0) - hb.w / 2, (hb.oy || 0) - hb.h / 2, hb.w, hb.h); }
        else if (d.kind === "solid") { const hb = d.hit || { w: 30, h: 30 }; ctx.rect((hb.ox || 0) - hb.w / 2, (hb.oy || 0) - hb.h / 2, hb.w, hb.h); ctx.fillStyle = "rgba(0,0,0,.85)"; ctx.fill(); ctx.strokeStyle = c; ctx.stroke(); }
        else if (d.kind === "orb" && d.act === "dash") {   // GD's dash orb: a sun of sharp teeth round a solid disc with a white rim and a bold white double chevron along its dash line (12-15 his "make all the dashes look like dash and not like green orb"; "still don't exactly look like dash bulbs")
          ctx.shadowColor = d.color; ctx.shadowBlur = 12; ctx.fillStyle = d.color;
          for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; ctx.moveTo(11 * Math.cos(a - .32), 11 * Math.sin(a - .32)); ctx.lineTo(21 * Math.cos(a), 21 * Math.sin(a)); ctx.lineTo(11 * Math.cos(a + .32), 11 * Math.sin(a + .32)); } ctx.fill();
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, 7); ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 2; ctx.stroke();
          ctx.beginPath(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.2; ctx.lineJoin = "round"; for (const dx of [-4.5, 3]) { ctx.moveTo(dx - 3.5, -6.5); ctx.lineTo(dx + 3, 0); ctx.lineTo(dx - 3.5, 6.5); } ctx.stroke(); }
        else if (d.kind === "orb") {   // GD's jump orbs: a glowing solid ball, a darker band, a white inner ring round a light core, a thin outer ring (12-15 his "bulbs ... should look like not a circle with bulbs")
          ctx.shadowColor = d.color; ctx.shadowBlur = 12; ctx.fillStyle = d.color; ctx.arc(0, 0, 13, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
          ctx.beginPath(); ctx.arc(0, 0, 17.5, 0, 7); ctx.strokeStyle = d.color; ctx.lineWidth = 1.5; ctx.globalAlpha *= .7; ctx.stroke(); ctx.globalAlpha /= .7;
          ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, 7); ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.lineWidth = 3; ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, 7); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fill();
          ctx.beginPath(); ctx.arc(-1, -1, 10.5, 3.6, 4.6); ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 2; ctx.stroke(); }
        else if (/^(mode|gravity|size|teleport)$/.test(d.kind)) {   // a gate you see at once: a glowing filled oval, a thick rim, a white inner line (12-23: bare thin hoops read as scribble on a busy section change)
          const a = d.kind === "mode" ? 13 : 10, b = d.kind === "mode" ? 42 : 36, g0 = ctx.globalAlpha; ctx.ellipse(0, 0, a, b, 0, 0, 7); ctx.globalAlpha = g0 * .32; ctx.fillStyle = d.color; ctx.fill(); ctx.globalAlpha = g0;
          ctx.shadowColor = d.color; ctx.shadowBlur = 12; ctx.strokeStyle = d.color; ctx.lineWidth = 5; ctx.stroke(); ctx.shadowBlur = 0; ctx.beginPath(); ctx.ellipse(0, 0, a - 3, b - 3, 0, 0, 7); ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.3; ctx.stroke(); }
        else if (d.kind === "speed") {   // chevrons, as many as the game's: one for slow, two for normal, three and more for fast
          const n = ({ 200: 1, 201: 1, 202: 2, 203: 3, 1334: 4 })[o.id] || 2, back = o.id === 200 ? -1 : 1, w0 = 7 * (n - 1) / 2; ctx.shadowColor = d.color; ctx.shadowBlur = 8; ctx.strokeStyle = d.color; ctx.lineWidth = 5; ctx.lineJoin = "round";
          for (let i = 0; i < n; i++) { const x = -w0 + 7 * i; ctx.moveTo(x - 5 * back, -18); ctx.lineTo(x + 5 * back, 0); ctx.lineTo(x - 5 * back, 18); } ctx.stroke(); ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1.3; ctx.stroke(); }
        else if (d.kind === "pad") {   // a lit dome on its floor: GD's pads have their centre 2-3 units over the block they lie on (12-23: they were drawn 11 lower, inside the floor)
          ctx.shadowColor = d.color; ctx.shadowBlur = 14; ctx.fillStyle = d.color; ctx.moveTo(-13.5, -2.5); ctx.quadraticCurveTo(-9, 5.5, 0, 5.5); ctx.quadraticCurveTo(9, 5.5, 13.5, -2.5); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
          ctx.beginPath(); ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.6; ctx.moveTo(-9, 1.6); ctx.quadraticCurveTo(-6, 4, 0, 4); ctx.quadraticCurveTo(6, 4, 9, 1.6); ctx.stroke(); }
        else if (d.kind === "coin" || o.id === 142 || o.id === 1329) { ctx.shadowColor = "#ffd84d"; ctx.shadowBlur = 12; ctx.fillStyle = "#f2b632"; ctx.arc(0, 0, 15, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = "#ffe98a"; ctx.lineWidth = 3; ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, 7); ctx.strokeStyle = "rgba(120,70,0,.55)"; ctx.lineWidth = 2.4; ctx.stroke(); }
      });
    } finally { ctx.globalAlpha = ga; }
  }
  // the route as a thin line, yellow where the button is held (in view only)
  function drawRoute(ctx, L, sx, sy, scale, camX, W, now, second) {   // second: the way of a dual part's second player
    const p = L.path, x1 = camX + W / scale; ctx.lineWidth = 2; ctx.lineCap = "round";
    const step = Math.max(1, Math.round(2 / Math.max(scale, 0.05)));
    // a teleport back through a place he has already played (tools/concepts/wrap.js): only the way through it he is on now, not all of them at once
    if (!L.hops) { L.hops = [0]; for (let k = 1; k < p.length; k++) if (p[k].x < p[k - 1].x - 300) L.hops.push(k); L.hops.push(p.length); L.turns = p.some((q, k) => k && q.x < p[k - 1].x - 0.2 && q.x > p[k - 1].x - 30); }
    let i = 0; while (i < L.hops.length - 2 && L.hops[i + 1] <= (now || 0)) i++;
    // a run that turns round and comes back over itself (tools/concepts/keep.js): the last second and a half and the next three
    const from = L.turns ? Math.max(L.hops[i], (now || 0) - 360) : L.hops[i], to = L.turns ? Math.min(L.hops[i + 1], (now || 0) + 720) : L.hops[i + 1];
    let prev = null, col = null;
    for (let k = from; k < to; k += step) { const s = second ? (p[k].hd ? null : p[k].p2) : p[k];
      if (!s || s.x < camX - 60 || s.x > x1 + 60) { if (prev) { ctx.stroke(); prev = null; } continue; }
      const c = s.ghost ? "rgba(255,255,255,.25)" : L.held[k] ? "rgba(255,225,77,.85)" : second ? "rgba(127,212,255,.55)" : "rgba(61,255,176,.55)";
      const X = sx(s.x), Y = sy(s.y);
      if (prev && (c !== col || Math.abs(X - prev[0]) > 200 || Math.abs(Y - prev[1]) > 200)) { ctx.lineTo(X, Y); ctx.stroke(); prev = null; }
      if (!prev) { ctx.beginPath(); ctx.strokeStyle = c; ctx.moveTo(X, Y); col = c; } else ctx.lineTo(X, Y);
      prev = [X, Y]; }
    if (prev) ctx.stroke();
  }
  // the whole level in a small box (the overview strip): x and y scaled apart so a tall tower's floors still read
  function overview(cv, L) {
    const c = cv.getContext("2d"), W = cv.width, H = cv.height, b = L.box;
    const fx = x => (x - b.x0) / (b.x1 - b.x0) * W, fy = y => H - (y - b.y0) / (b.y1 - b.y0) * H;
    c.fillStyle = "#0b0a1a"; c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255,255,255,.06)"; c.fillRect(0, fy(0), W, H - fy(0));
    for (const o of L.level.objects) { const d = GD.objInfo(o.id);
      if (d.kind === "solid" || d.kind === "slope") c.fillStyle = "rgba(160,180,255,.55)"; else if (d.kind === "hazard") c.fillStyle = "rgba(255,70,110,.8)"; else continue;
      c.fillRect(fx(o.x), fy(o.y) - 1, Math.max(1, 30 / (b.x1 - b.x0) * W), Math.max(1.5, 30 / (b.y1 - b.y0) * H)); }
    c.lineWidth = 1.5; c.strokeStyle = "#3dffb0"; c.beginPath(); let pv = null;
    for (let k = 0; k < L.path.length; k += 8) { const s = L.path[k], X = fx(s.x), Y = fy(s.y); if (pv && Math.abs(Y - pv) > H * 0.3) c.moveTo(X, Y); else c.lineTo(X, Y); pv = Y; if (s.ghost && !L.path[Math.max(0, k - 8)].ghost) { c.stroke(); c.beginPath(); c.strokeStyle = "rgba(255,255,255,.3)"; c.moveTo(X, Y); } }
    c.stroke();
    return { fx, fy, ix: X => b.x0 + X / W * (b.x1 - b.x0), iy: Y => b.y0 + (H - Y) / H * (b.y1 - b.y0) };
  }
  GD.SCENE = { prepare, draw, mirrorAt, tickNear, follow, overview, TPS };
  if (typeof module !== "undefined") module.exports = GD.SCENE;
})(typeof module !== "undefined"
  ? Object.assign({ CAM: require("./camera.js") }, require("./gd.js"), require("./objects.js"), require("./physics.js"), require("./look.js"), require("./vfx.js"))
  : (window.GD = window.GD || {}));
