// THE SNOW GAMES 3D VIEW of a layout -- the same GD level the layout player edits, drawn in the Snow Games sketch's fixed iso view
// (sketches/snow_games.html, DEPTH3D.md "Snow Games"), so every edit shows in 3D at once. Evgeni 2026-12-03: "we open a new view
// for the 3d sketch, with a proper layout editor together with the 3d view on top of it". (That editor page is retired; tools/snowgd.js builds the look in GD.)
//
// How a 2D layout becomes the 3D run (one column = one block down the run, u = x / 30):
//   - each section between mode portals has a VIEW: "top" (ball / wave: the 2D height is ACROSS the run, v = row; the floor and
//     roof rows are the snow banks; the hiker rolls / slaloms between them) or "side" (cube, robot, ship ... and a ball that
//     comes after a cube: the 2D height is real height, h = row above the floor).
//   - blocks are see-through track fences, orange safety nets on posts (top) or see-through ice slabs (side); spikes are slalom
//     poles (a hanging one is an icicle in a side view); the track's edges carry safety nets; a START gate where a level starts
//     in a top-view run;
//     orbs float; pads lie flat; portals are arches across the run, named.
//   - the player: in a top section a hiker on skis that turns SMOOTHLY toward where the run goes (heading = the path's own
//     direction, over +-0.3 s, eased in ~0.1 s, turned at most 240 deg/s); elsewhere a block of
//     the mode's colour. The planned path is drawn on the snow, green; orange dashed past an unsolved spot; a red X where it dies.
// Works in node (sections, headings: tests/snow3d.js) and the page (draw).
(function (root) {
  "use strict";
  const TPS = 240, TILT = 0.17, PK = 0.22;
  // the camera: side-on sections run left to right; a top section (the hiker sliding) runs DOWNHILL, top to bottom, and shows about
  // one GD screen of run, not five (Evgeni 2026-12-04: "i want the sliding to be more from top to bottom i want to view like i would
  // see in the game not x5 screen")
  const CAM = { side: { tilt: TILT, v: [0.3, -0.92], back: 8, ahead: 44, run: 26 }, top: { tilt: 0.1, v: [0.3, -0.66], back: 5, ahead: 14, pk: 0.08 } };   // top: a flat 2.5D view, banks almost level (Evgeni 2026-12-04: "the streched ones dont look amazing hard to see forward ... more flat 2.5d view, slightly tilted")
  let U = [Math.cos(TILT), Math.sin(TILT)], V = CAM.side.v;
  const MODES = { 12: "cube", 13: "ship", 47: "ball", 111: "ufo", 660: "wave", 745: "robot", 1331: "spider", 1933: "swing" };
  const MCOL = { cube: "#3dffb0", ship: "#ff8ad8", ball: "#ff5b5b", ufo: "#ffb13d", wave: "#3dd8ff", robot: "#e0e0e0", spider: "#b48cff", swing: "#ffe14d" };
  const START = ["cube", "ship", "ball", "ufo", "wave", "robot", "spider", "swing"];

  // the sections between mode portals, each with its view and its floor / roof rows
  function sections(GD, level) {
    const objs = level.objects, por = objs.filter(o => MODES[o.id]).sort((a, b) => a.x - b.x);
    const hdr = String(level.header || ""), km = /kA2,(\d+)/.exec(hdr), m0 = START[km ? +km[1] : 0] || "cube";
    const maxX = objs.reduce((m, o) => Math.max(m, o.x), 0) + 60;
    const S = []; let x = -1e9, mode = m0;
    for (const p of por) { if (MODES[p.id] === mode) continue; S.push({ x0: x, x1: p.x, mode }); x = p.x; mode = MODES[p.id]; }
    S.push({ x0: x, x1: maxX, mode });
    let out = S.filter(s => s.x1 > s.x0 + 1); let sawCube = false;
    // a short lead-in before the first mode portal (a cube walking into the START gate) belongs to the next section: the player is
    // the hiker from the first frame, hidden inside the gate until it comes out at that portal (Evgeni 2026-12-04: "in the entrance
    // in the beginning, i want it already to be the hiker, not the cube ... just hide for a moment and show up when we exiting out of the gate")
    if (out.length > 1 && out[0].x0 < -1e8 && out[0].x1 <= 900) { out[1].x0 = out[0].x0; out[1].lead = out[0].x1; out = out.slice(1); }
    for (const s of out) {
      s.view = (s.mode === "ball" || s.mode === "wave" || s.mode === "ship") && !(s.mode === "ball" && sawCube) ? "top" : "side";   // the ship flies across the run (x-y, the snow plane), the robot jumps in real height (z) (Evgeni 2026-12-03: "i wan the robot on the Z , and ship on the X Y")
      if (s.mode === "cube" && s.x0 > 0) sawCube = true;
      // floor / roof: the lowest and highest rows a block covers in most of the section's columns
      const c0 = Math.max(0, Math.floor(s.x0 / 30)), c1 = Math.floor(s.x1 / 30), n = Math.max(1, c1 - c0), rows = new Map();
      for (const o of objs) { if (o.x < s.x0 || o.x >= s.x1) continue; const d = GD.objInfo(o.id); if (!d || d.kind !== "solid") continue; const r = Math.floor(o.y / 30); rows.set(r, (rows.get(r) || 0) + 1); }
      const full = [...rows].filter(([, k]) => k > n * 0.6).map(([r]) => r).sort((a, b) => a - b);
      s.floor = full.length ? full[0] : -1;                                   // -1: GD's own ground
      s.roof = full.length > 1 ? full[full.length - 1] : (s.view === "top" ? s.floor + 9 : null);
      if (s.roof != null && s.roof <= s.floor + 1) s.roof = null;
      s.lane = s.view === "top" ? (s.roof - s.floor - 1) : 4;                // rows across (top) / the run's width (side)
    }
    return out;
  }
  const sectionAt = (S, x) => { for (let i = S.length - 1; i >= 0; i--) if (x >= S[i].x0) return S[i]; return S[0]; };

  // the heading at every tick (radians, 0 = straight down the run, + = across toward the far bank), smoothed and rate-limited
  // (Evgeni 2026-12-03: "can the hiker rotate smoother, it feels very jumpy on every turn": a wider window, an eased turn -- it
  // closes ~4% of the gap a tick, ~0.1 s to settle -- and at most 240 deg/s)
  function headings(R, o) { o = o || {}; const n = R.xs.length, w = Math.max(1, Math.round((o.win || 0.3) * TPS)), rate = (o.rate || 240) * Math.PI / 180 / TPS, ease = o.ease || 0.04;
    const raw = new Float32Array(n), out = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - w), b = Math.min(n - 1, i + w), dx = R.xs[b] - R.xs[a], dy = R.ys[b] - R.ys[a];
      raw[i] = dx > 0.5 || Math.abs(dy) > 0.5 ? Math.atan2(dy, Math.max(0.01, dx)) : (i ? raw[i - 1] : 0); }
    let h = raw[0] || 0; for (let i = 0; i < n; i++) { const d = raw[i] - h; h += Math.max(-rate, Math.min(rate, d * ease)); if (R.ghost && R.ghost[i] && R.ghost[i - 1] === 0) h = raw[i]; out[i] = h; }
    return out; }

  // ------------------------------------------------------------------ drawing (page) --------------------------------------------
  function view(canvas) {
    const cx = canvas.getContext("2d"); let W = 0, H = 0, S0 = 26, ox = 0, oy = 0, ax = 0, ay = 0;
    let cache = { lvl: null, S: null, run: null, head: null }, sm = { u: null }, dbg = {}, REAL = false;   // REAL: the player at its hitbox size (f.real)
    const iso = (u, v, h) => [ox + (u * U[0] + v * V[0]) * S0, oy + (u * U[1] + v * V[1] - (h || 0)) * S0];
    let pk = PK; const fac = (u, v) => Math.max(0.3, Math.min(2, 1 + 2 * pk * (iso(u, v, 0)[1] - ay) / H));
    const P = (u, v, h) => { const b = iso(u, v, 0), f = fac(u, v); return [ax + (b[0] - ax) * f, ay + (b[1] - ay) * f - (h || 0) * S0 * f]; };
    const poly = (pts, fill, stroke, lw) => { cx.beginPath(); pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath(); if (fill) { cx.fillStyle = fill; cx.fill(); } if (stroke) { cx.strokeStyle = stroke; cx.lineWidth = lw || 1; cx.stroke(); } };
    function box(u, v, h, du, dv, dh, top, side, front, edge) { const a = u - du / 2, b = u + du / 2, c = v - dv / 2, d = v + dv / 2;
      poly([P(a, c, h), P(b, c, h), P(b, c, h + dh), P(a, c, h + dh)], front, edge);          // the near face (v low)
      poly([P(b, c, h), P(b, d, h), P(b, d, h + dh), P(b, c, h + dh)], side, edge);           // the downhill face
      poly([P(a, c, h + dh), P(b, c, h + dh), P(b, d, h + dh), P(a, d, h + dh)], top, edge); }
    // a side-view track strip from u0 to u1 at height g (block rows over the floor), with a riser to the next column's height
    function trackStrip(u0, u1, g, gn) { const z = g + 0.01;
      poly([P(u0, 1.35, z), P(u1, 1.35, z), P(u1, 2.65, z), P(u0, 2.65, z)], "#d6e6f7", "#8fb0d4");
      cx.strokeStyle = "#7f9cbd"; cx.lineWidth = 2; for (const vv of [1.35, 2.65]) { const p0 = P(u0, vv, z + 0.02), p1 = P(u1, vv, z + 0.02); cx.beginPath(); cx.moveTo(p0[0], p0[1]); cx.lineTo(p1[0], p1[1]); cx.stroke(); }
      cx.setLineDash([8, 8]); cx.strokeStyle = "rgba(29,43,68,.35)"; { const p0 = P(u0, 2, z + 0.01), p1 = P(u1, 2, z + 0.01); cx.beginPath(); cx.moveTo(p0[0], p0[1]); cx.lineTo(p1[0], p1[1]); cx.stroke(); } cx.setLineDash([]);
      if (gn != null && gn !== g && u1 === Math.round(u1)) poly([P(u1, 1.35, g + 0.01), P(u1, 2.65, g + 0.01), P(u1, 2.65, gn + 0.01), P(u1, 1.35, gn + 0.01)], "rgba(214,230,247,.85)", "#8fb0d4"); }
    function spike(u, v, h, ht, w, c1, c2, e) { w = w || 0.32; const t = P(u, v, h + ht);
      poly([P(u - w, v - w, h), P(u + w, v - w, h), t], c1 || "#e8f8ff", e || "#2f86cf", 1.4); poly([P(u + w, v - w, h), P(u + w, v + w, h), t], c2 || "#9fd3f5", e || "#2f86cf", 1.4); }
    function hang(u, v, h, ht, w) { w = w || 0.32; const t = P(u, v, h - ht);
      poly([P(u - w, v - w, h), P(u + w, v - w, h), t], "#e8f8ff", "#2f86cf", 1.4); poly([P(u + w, v - w, h), P(u + w, v + w, h), t], "#9fd3f5", "#2f86cf", 1.4); }
    function orb(u, v, h, col) { const [x, y] = P(u, v, h), r = 0.3 * S0 * fac(u, v); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = col; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = "#fff"; cx.stroke(); }
    // a glowing ring on the ground (Evgeni 2026-12-04: "a red circle on the ground of the hazards, so its clear its a hazard")
    function ring(u, v, h, r, col) { const [x, y] = P(u, v, h), f = fac(u, v), rx = r * S0 * f, ry = rx * 0.42; cx.save();
      cx.shadowColor = col; cx.shadowBlur = 10; cx.globalAlpha = 0.28; cx.fillStyle = col; cx.beginPath(); cx.ellipse(x, y, rx, ry, -0.15, 0, 6.29); cx.fill();
      cx.globalAlpha = 0.95; cx.lineWidth = Math.max(2, 0.07 * S0 * f); cx.strokeStyle = col; cx.beginPath(); cx.ellipse(x, y, rx, ry, -0.15, 0, 6.29); cx.stroke(); cx.restore(); }
    // an orb as a glowing pole of its colour, a ring of that colour at its foot (Evgeni 2026-12-04: "the yellow and teal orbs will be
    // also poles of that color. a bit glowy"); h0 = the ground under it, h = the orb's height (its cap sits there)
    function orbPole(u, v, h0, h, col) { const f = fac(u, v), a = P(u, v, h0), t = P(u, v, Math.max(h, h0 + 0.9)); ring(u, v, h0, 0.42, col); cx.save();
      cx.shadowColor = col; cx.shadowBlur = 14; cx.lineCap = "round"; cx.strokeStyle = col; cx.lineWidth = 0.16 * S0 * f; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(t[0], t[1]); cx.stroke();
      cx.strokeStyle = "rgba(255,255,255,.75)"; cx.lineWidth = 0.05 * S0 * f; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(t[0], t[1]); cx.stroke();
      cx.fillStyle = col; cx.beginPath(); cx.arc(t[0], t[1], 0.22 * S0 * f, 0, 7); cx.fill(); cx.shadowBlur = 0; cx.lineWidth = 2; cx.strokeStyle = "#fff"; cx.stroke(); cx.restore(); }
    function shadow(u, v, h, r) { const [x, y] = P(u, v, h), f = fac(u, v); cx.fillStyle = "rgba(40,70,110,.22)"; cx.beginPath(); cx.ellipse(x, y, r * S0 * f, r * S0 * f * 0.42, -0.15, 0, 6.29); cx.fill(); }
    // a track fence (Evgeni 2026-12-03: "something which is not a block, because we want to have some see through it ... those
    // things they put on the side of the tracks"): an orange safety net on two posts, from (u0,v0) to (u1,v1), see-through
    function fence(u0, v0, u1, v1, ht) { ht = ht || 0.5; const a = P(u0, v0, 0), b = P(u1, v1, 0), c = P(u1, v1, ht), d = P(u0, v0, ht);
      // grey, low and sparse (Evgeni 2026-12-03: "the barriers a bit smaller ... less crowded ... really close to those red flags
      // in color. greyish for the fence would be better")
      poly([a, b, c, d], "rgba(120,132,150,.13)");
      cx.strokeStyle = "rgba(110,122,140,.55)"; cx.lineWidth = 1; cx.beginPath();
      { const p0 = P(u0, v0, ht / 2), p1 = P(u1, v1, ht / 2); cx.moveTo(p0[0], p0[1]); cx.lineTo(p1[0], p1[1]); }
      { const m = P((u0 + u1) / 2, (v0 + v1) / 2, 0), n = P((u0 + u1) / 2, (v0 + v1) / 2, ht); cx.moveTo(m[0], m[1]); cx.lineTo(n[0], n[1]); }
      cx.stroke(); cx.strokeStyle = "#8b95a5"; cx.lineWidth = 1.8; cx.beginPath(); cx.moveTo(d[0], d[1]); cx.lineTo(c[0], c[1]); cx.stroke();   // the top rail
      for (const [u, v] of [[u0, v0], [u1, v1]]) { const p = P(u, v, 0), q = P(u, v, ht + 0.06); cx.strokeStyle = "#4d5563"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke(); } }
    // a WAVE wall (Evgeni 2026-12-03: "for the wave, i want it to be somehow clear you can die on the walls"): the wave dies on any
    // block face unless a D block (1755, the 🧊 slide tool) arms it, so in a wave run a block is a red / white crash board with ice
    // teeth on top (it kills, like the red poles), and a face with a slide tile on it is a smooth blue ice cushion (slide on it)
    // a strip along the bank's inner edge from u0 to u1 (dir: +1 the floor bank, the run is at higher v; -1 the roof bank): red
    // and glowing where touching it kills, blue where it slides
    function bankEdge(u0, u1, v, dir, slide) { const w = 0.28 * dir, col = slide ? "#43b4ff" : "#ff2a4a"; cx.save(); cx.shadowColor = col; cx.shadowBlur = slide ? 4 : 9;
      poly([P(u0, v, 0.02), P(u1, v, 0.02), P(u1, v + w, 0.02), P(u0, v + w, 0.02)], slide ? "rgba(120,205,255,.8)" : "rgba(255,42,74,.55)");
      cx.strokeStyle = col; cx.lineWidth = 2.5; const p0 = P(u0, v, 0.03), p1 = P(u1, v, 0.03); cx.beginPath(); cx.moveTo(p0[0], p0[1]); cx.lineTo(p1[0], p1[1]); cx.stroke(); cx.restore(); }
    function wall(u0, v0, u1, v1, slide) { const ht = slide ? 0.32 : 0.5;
      if (slide) { const a = P(u0, v0, 0), b = P(u1, v1, 0), c = P(u1, v1, ht), d = P(u0, v0, ht); poly([a, b, c, d], "rgba(120,205,255,.85)", "#2f8fd6", 1.5);
        cx.strokeStyle = "rgba(255,255,255,.85)"; cx.lineWidth = 1.5; cx.beginPath(); const e = P(u0, v0, ht * 0.7), g = P(u1, v1, ht * 0.7); cx.moveTo(e[0], e[1]); cx.lineTo(g[0], g[1]); cx.stroke(); return; }
      // a wall has thickness: a slab with a lit top, so a wall across the run never shrinks to a 1 px line (Evgeni 2026-12-04: "the
      // obstacles are 1 pixel width cant see them")
      { const L = Math.hypot(u1 - u0, v1 - v0) || 1, t = 0.2, pu = -(v1 - v0) / L * t, pv = (u1 - u0) / L * t;
        poly([P(u0 - pu, v0 - pv, 0), P(u1 - pu, v1 - pv, 0), P(u1 - pu, v1 - pv, ht), P(u0 - pu, v0 - pv, ht)], "#9e1530");
        poly([P(u1 - pu, v1 - pv, 0), P(u1 + pu, v1 + pv, 0), P(u1 + pu, v1 + pv, ht), P(u1 - pu, v1 - pv, ht)], "#b81c3c");
        poly([P(u0 - pu, v0 - pv, 0), P(u0 + pu, v0 + pv, 0), P(u0 + pu, v0 + pv, ht), P(u0 - pu, v0 - pv, ht)], "#b81c3c");
        poly([P(u0 - pu, v0 - pv, ht), P(u1 - pu, v1 - pv, ht), P(u1 + pu, v1 + pv, ht), P(u0 + pu, v0 + pv, ht)], "#ffe9ee", "#7a1020", 1.2);
        u0 += pu; v0 += pv; u1 += pu; v1 += pv; }
      const n = 4; for (let k = 0; k < n; k++) { const f0 = k / n, f1 = (k + 1) / n, U0 = u0 + (u1 - u0) * f0, V0 = v0 + (v1 - v0) * f0, U1 = u0 + (u1 - u0) * f1, V1 = v0 + (v1 - v0) * f1;
        poly([P(U0, V0, 0), P(U1, V1, 0), P(U1, V1, ht), P(U0, V0, ht)], k % 2 ? "#ffffff" : "#e0234e"); }
      poly([P(u0, v0, 0), P(u1, v1, 0), P(u1, v1, ht), P(u0, v0, ht)], null, "#7a1020", 1.2);
      for (let k = 0; k < 3; k++) { const f0 = k / 3, f1 = (k + 1) / 3, fm = (f0 + f1) / 2;   // ice teeth
        poly([P(u0 + (u1 - u0) * f0, v0 + (v1 - v0) * f0, ht), P(u0 + (u1 - u0) * f1, v0 + (v1 - v0) * f1, ht), P(u0 + (u1 - u0) * fm, v0 + (v1 - v0) * fm, ht + 0.28)], "#eaf6ff", "#7fa6c9", 1); } }
    // a hazard on the snow: a slalom pole, red / white bands and a small flag (top view, and upright in a side view)
    function pole(u, v, h, col) { col = col || "#e0234e"; const f = fac(u, v), p = P(u, v, h), ht = 1.15, n = 5; shadow(u, v, h, 0.18);
      for (let k = 0; k < n; k++) { const a = P(u, v, h + ht * k / n), b = P(u, v, h + ht * (k + 1) / n); cx.strokeStyle = k % 2 ? "#ffffff" : col; cx.lineWidth = 0.13 * S0 * f; cx.lineCap = "butt"; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); }
      const t = P(u, v, h + ht), s = S0 * f; poly([[t[0], t[1]], [t[0] + 0.42 * s, t[1] + 0.1 * s], [t[0], t[1] + 0.3 * s]], col, "#7a1020", 1);
      cx.fillStyle = "#1d2b44"; cx.beginPath(); cx.arc(t[0], t[1], 0.05 * s, 0, 7); cx.fill(); cx.lineCap = "round"; }
    // the start gate the ball comes out of: a hut with an open door and a START banner across the run
    // the start gate: a small hut over the lane the player starts on, his size (Evgeni 2026-12-03: "it looks like he sneaks on the
    // side of the gate. make a smaller gate just in the bottom for him"), and a sign above it with a clear ball drawn on it
    // ("lets draw a textbox above it, with clear ball drawing")
    function startGate(u, vc) { const ht = 1.9, hw = 0.95, a = vc - hw, b = vc + hw, wood = ["#d9e6f3", "#8a5a34", "#b07a48", "#5a3a20"];
      box(u - 0.35, a - 0.15, 0, 0.7, 0.3, ht, ...wood); box(u - 0.35, b + 0.15, 0, 0.7, 0.3, ht, ...wood);                     // the two posts
      box(u - 0.35, vc, ht, 0.9, 2 * hw + 0.6, 0.28, "#f4f9ff", "#9a6a40", "#c08a58", "#5a3a20");                                 // the snowy lintel
      poly([P(u, a, ht - 0.35), P(u, b, ht - 0.35), P(u, b, ht - 0.05), P(u, a, ht - 0.05)], "#e0234e", "#7a1020", 1);             // a red band
      // the sign on a pole above: a white board, a ball drawn on it, BALL under it
      const sh = ht + 0.28, top = sh + 1.9, [px0, py0] = P(u - 0.35, vc, sh), [px1, py1] = P(u - 0.35, vc, top - 0.6), f = fac(u, vc), k = S0 * f;
      cx.strokeStyle = "#5a3a20"; cx.lineWidth = 0.08 * k; cx.beginPath(); cx.moveTo(px0, py0); cx.lineTo(px1, py1); cx.stroke();
      const [cxp, cyp] = P(u - 0.35, vc, top), bw = 1.7 * k, bh = 1.35 * k;
      cx.fillStyle = "#ffffff"; cx.strokeStyle = "#1d2b44"; cx.lineWidth = 2.5; cx.beginPath();
      if (cx.roundRect) cx.roundRect(cxp - bw / 2, cyp - bh / 2, bw, bh, 0.12 * k); else cx.rect(cxp - bw / 2, cyp - bh / 2, bw, bh); cx.fill(); cx.stroke();
      const r = 0.4 * k, bx = cxp, by = cyp - 0.17 * k;                                                                           // the ball: GD's ball, a ring with a cross
      cx.beginPath(); cx.arc(bx, by, r, 0, 6.29); cx.fillStyle = "#ff5a2b"; cx.fill(); cx.lineWidth = 0.07 * k; cx.strokeStyle = "#1d2b44"; cx.stroke();
      cx.beginPath(); cx.arc(bx, by, r * 0.55, 0, 6.29); cx.fillStyle = "#ffd23d"; cx.fill(); cx.lineWidth = 0.05 * k; cx.stroke();
      cx.beginPath(); for (let q = 0; q < 4; q++) { const t = q * Math.PI / 2 + Math.PI / 4; cx.moveTo(bx + Math.cos(t) * r * 0.55, by + Math.sin(t) * r * 0.55); cx.lineTo(bx + Math.cos(t) * r, by + Math.sin(t) * r); } cx.stroke();
      cx.fillStyle = "#1d2b44"; cx.font = `bold ${Math.round(0.32 * k)}px system-ui`; cx.textAlign = "center"; cx.fillText("BALL", bx, cyp + 0.55 * k); cx.textAlign = "left"; }
    // the hiker on skis, facing heading a (0 = down the run)
    function hiker(u, v, h, a, ghost, up) {   // up: upside-down gravity -> a yellow jacket, normal -> blue (the gravity portals' colours; Evgeni 2026-12-04: "lets have a blue and yellow shirts. according to our gravity")
      // shaded like the scene: light from the top left, rounded volumes (gradients), skis and poles with thickness (Evgeni 2026-12-04:
      // "the man a bit smaller again, and a bit better looking. bit of 3d to match the scene")
      shadow(u, v, h, REAL ? 0.45 : 0.55); const f = fac(u, v), du = Math.cos(a), dv = Math.sin(a), s = S0 * f * (REAL ? 0.95 : 1.35);
      const [x, y] = P(u, v, h), q = P(u + du * 0.5, v + dv * 0.5, h), dir = [q[0] - x, q[1] - y], L = Math.hypot(dir[0], dir[1]) || 1, d = [dir[0] / L, dir[1] / L], nx = [-d[1], d[0]];
      const shade = (x0, y0, r, light, dark) => { const g = cx.createRadialGradient(x0 - r * 0.4, y0 - r * 0.45, r * 0.1, x0, y0, r * 1.15); g.addColorStop(0, light); g.addColorStop(1, dark); return g; };
      const J = up ? ["#fff0a6", "#ffcc1f", "#b88400"] : ["#9cc4ff", "#2f7bff", "#123f9e"];
      cx.globalAlpha = ghost ? 0.5 : 1; cx.lineCap = "round"; cx.lineJoin = "round";
      // the skis along the movement as drawn on screen, side by side across it: a dark sole under a lit top, tips curled up
      for (const k of [-0.11, 0.11]) { const sx = (t) => x + (nx[0] * k * 0.6 + d[0] * t) * s, sy = (t) => y + (nx[1] * k * 0.6 + d[1] * t) * s;
        cx.strokeStyle = "#0f1626"; cx.lineWidth = 0.1 * s; cx.beginPath(); cx.moveTo(sx(-0.5), sy(-0.5) + 0.03 * s); cx.lineTo(sx(0.5), sy(0.5) + 0.03 * s); cx.stroke();
        cx.strokeStyle = "#e0393e"; cx.lineWidth = 0.065 * s; cx.beginPath(); cx.moveTo(sx(-0.5), sy(-0.5)); cx.lineTo(sx(0.47), sy(0.47)); cx.quadraticCurveTo(sx(0.6), sy(0.6), sx(0.62), sy(0.62) - 0.07 * s); cx.stroke();
        cx.strokeStyle = "rgba(255,255,255,.6)"; cx.lineWidth = 0.02 * s; cx.beginPath(); cx.moveTo(sx(-0.45), sy(-0.45) - 0.015 * s); cx.lineTo(sx(0.4), sy(0.4) - 0.015 * s); cx.stroke(); }
      const bx = x, by = y - 0.82 * s, back = [-d[0] * 0.2 * s, -d[1] * 0.1 * s];
      // legs: two rounded trousers, the far one darker, knees bent a little forward
      for (const [k, col] of [[0.07, "#26324a"], [-0.07, "#3b4a68"]]) { cx.strokeStyle = col; cx.lineWidth = 0.13 * s; cx.beginPath();
        cx.moveTo(bx + k * s, y - 0.55 * s); cx.lineTo(bx + k * s + d[0] * 0.07 * s, y - 0.28 * s); cx.lineTo(bx + k * s, y - 0.04 * s); cx.stroke(); }
      cx.fillStyle = "#1a2234"; for (const k of [0.07, -0.07]) { cx.beginPath(); cx.ellipse(bx + k * s + d[0] * 0.03 * s, y - 0.03 * s, 0.09 * s, 0.05 * s, 0, 0, 6.29); cx.fill(); }   // boots
      // backpack behind, shaded
      { const px0 = bx + back[0], py0 = by + back[1] + 0.08 * s; cx.fillStyle = shade(px0, py0, 0.2 * s, "#7d8497", "#2e323e"); cx.beginPath(); cx.roundRect ? cx.roundRect(px0 - 0.15 * s, py0 - 0.18 * s, 0.3 * s, 0.38 * s, 0.07 * s) : cx.rect(px0 - 0.15 * s, py0 - 0.18 * s, 0.3 * s, 0.38 * s); cx.fill(); }
      // the jacket: a rounded body lit from the top left, a zip, the far arm darker
      cx.beginPath(); cx.ellipse(bx, by + 0.05 * s, 0.21 * s, 0.3 * s, 0, 0, 6.29); cx.fillStyle = shade(bx, by + 0.05 * s, 0.3 * s, J[0], J[2]); cx.fill(); cx.lineWidth = 0.025 * s; cx.strokeStyle = "rgba(15,22,38,.6)"; cx.stroke();
      cx.strokeStyle = "rgba(255,255,255,.55)"; cx.lineWidth = 0.02 * s; cx.beginPath(); cx.moveTo(bx + d[0] * 0.12 * s, by - 0.2 * s); cx.lineTo(bx + d[0] * 0.14 * s, by + 0.3 * s); cx.stroke();
      // poles (with a dark side) and the arms holding them
      for (const k of [-1, 1]) { const hx0 = bx + nx[0] * k * 0.2 * s + d[0] * 0.05 * s, hy0 = by + 0.12 * s, ex = bx + (nx[0] * k * 0.3 - d[0] * 0.28) * s, ey = y + 0.04 * s;
        cx.strokeStyle = "#4b5568"; cx.lineWidth = 0.035 * s; cx.beginPath(); cx.moveTo(hx0, hy0); cx.lineTo(ex, ey); cx.stroke();
        cx.strokeStyle = "#c9d2df"; cx.lineWidth = 0.015 * s; cx.beginPath(); cx.moveTo(hx0 - 0.01 * s, hy0); cx.lineTo(ex - 0.01 * s, ey); cx.stroke();
        cx.strokeStyle = k > 0 ? J[2] : J[1]; cx.lineWidth = 0.09 * s; cx.beginPath(); cx.moveTo(bx + k * 0.12 * s, by - 0.1 * s); cx.lineTo(hx0, hy0); cx.stroke(); }
      // head: shaded face, a beanie with a fold and a pompom, goggles looking where it goes
      const hx = bx + d[0] * 0.04 * s, hy = by - 0.37 * s;
      cx.beginPath(); cx.arc(hx, hy, 0.15 * s, 0, 6.29); cx.fillStyle = shade(hx, hy, 0.15 * s, "#ffe6cf", "#d99a74"); cx.fill();
      cx.beginPath(); cx.arc(hx, hy - 0.03 * s, 0.16 * s, Math.PI, 0); cx.fillStyle = shade(hx, hy - 0.08 * s, 0.16 * s, "#ff7a7e", "#a81d24"); cx.fill();
      cx.fillStyle = "#f4f4f4"; cx.fillRect(hx - 0.165 * s, hy - 0.05 * s, 0.33 * s, 0.05 * s);
      cx.beginPath(); cx.arc(hx, hy - 0.2 * s, 0.05 * s, 0, 6.29); cx.fillStyle = shade(hx, hy - 0.2 * s, 0.05 * s, "#ffffff", "#c9d2df"); cx.fill();
      { const gx = hx + d[0] * 0.08 * s, gy = hy + 0.035 * s + d[1] * 0.04 * s; cx.beginPath(); cx.ellipse(gx, gy, 0.09 * s, 0.045 * s, 0, 0, 6.29);
        const g = cx.createLinearGradient(gx, gy - 0.045 * s, gx, gy + 0.045 * s); g.addColorStop(0, "#ffd36b"); g.addColorStop(1, "#d9521f"); cx.fillStyle = g; cx.fill(); cx.lineWidth = 0.02 * s; cx.strokeStyle = "#1d2b44"; cx.stroke(); }
      cx.globalAlpha = 1; }
    function block(u, v, h, mode, rot, ghost) { const f = fac(u, v), [x, y] = P(u, v, h + (REAL ? 0.5 : 0.4)), s = (REAL ? 1 : 0.55) * S0 * f; shadow(u, v, 0, 0.4);
      cx.save(); cx.globalAlpha = ghost ? 0.5 : 1; cx.translate(x, y); cx.rotate((rot || 0) * Math.PI / 180); cx.fillStyle = MCOL[mode] || "#3dffb0"; cx.strokeStyle = "#0b0620"; cx.lineWidth = 2;
      cx.fillRect(-s / 2, -s / 2, s, s); cx.strokeRect(-s / 2, -s / 2, s, s); cx.restore(); }

    // one frame: the level (lp.levelString parsed), the run, the time / view the editor is at
    function draw(GD, level, R, f) {
      const dpr = Math.min(2, root.devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#9fc3e8"); g.addColorStop(1, "#dfeefa"); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      REAL = !!f.real; if (!level) return;
      if (cache.lvl !== level) { cache = { lvl: level, S: sections(GD, level), run: null, head: null, cells: null }; }
      if (R && cache.run !== R) { cache.run = R; cache.head = headings(R, { win: 0.05, rate: 1440, ease: 0.5 }); }   // the skis point where the hiker goes (Evgeni 2026-12-04: "i want the skis always point to the direction of the movement"); the old 0.3 s window and slow easing lagged turns
      const SS = cache.S, ti = Math.max(0, Math.min(R ? R.xs.length - 1 : 0, Math.round(f.t * TPS))), px = f.x != null ? f.x : (R ? R.xs[ti] : 0), py = f.y != null ? f.y : (R ? R.ys[ti] : 0);
      // the camera: the player while it is in the editor's view, else the editor's view (so an edit off to the side shows)
      const inView = f.x0 == null || (px >= f.x0 && px <= f.x1), camX = inView ? px : f.x0 + (f.x1 - f.x0) * 0.3;
      const sec = sectionAt(SS, camX), lane = Math.max(4, sec.view === "top" ? sec.lane + 2 : 7);
      const cam = CAM[sec.view] || CAM.side; U = [Math.cos(cam.tilt), Math.sin(cam.tilt)]; V = cam.v; pk = cam.pk != null ? cam.pk : PK;
      S0 = Math.max(10, Math.min(46, Math.min(H * 0.6 / (lane * -V[1] + 3), W / cam.run)));   // side view (top: fitted below)
      const cu = camX / 30; sm.u = cu;   // no easing: a seek draws once, and an eased camera stayed behind it
      const vmid = sec.view === "top" ? (sec.floor + sec.roof + 1) / 2 : 2;
      if (sec.view === "top") {
        // the lane FILLS the screen: its banks run from edge to edge, no snow margin around the play, the hiker left (Evgeni 2026-12-04,
        // his sketch: two banks crossing the frame on a gentle downhill, "something like this no gaps between gameplay and map")
        const rows = sec.roof + 1 - sec.floor; S0 = Math.max(8, Math.min(160, H * 0.84 / (rows * -V[1])));
        // the lane's middle crosses the screen's centre, so the top bank meets the top edge about mid-way and the bottom bank the left
        // edge (his sketch; anchoring the hiker's spot instead pushed the lane to the top left: "yours always on the top left"); the perspective draws the far bank smaller, hence the lower centre (0.68) and the steeper tilt
        const uc = cu + W * 0.22 / (U[0] * S0); ox = 0; oy = 0; const a0 = iso(uc, vmid, 0); ax = W * 0.5; ay = H * 0.53; ox = ax - a0[0]; oy = ay - a0[1];
        const span = W / (U[0] * S0 * 0.8); cam.back = Math.ceil(span * 0.3) + 2; cam.ahead = Math.ceil(span * 0.9) + 4;   // what the frame shows, and a bit past its edges
      } else {
        ax = W * 0.27; ay = H * 0.6;   // the player left and up: more of the run ahead (Evgeni 2026-12-03)
        ox = 0; oy = 0; const a0 = iso(sm.u, vmid, 0); ox = ax - a0[0]; oy = ay - a0[1]; }
      const uA = sm.u - cam.back, uB = sm.u + cam.ahead, D = [];   // drawables: [depth, fn]
      dbg.last = { camX, px, py, S0, sec: { x0: sec.x0, x1: sec.x1, mode: sec.mode, view: sec.view, floor: sec.floor, roof: sec.roof }, W, H };
      const dep = (u, v) => u * U[1] + v * V[1];
      // side view: the play (player, hazards, orbs) is drawn over the see-through ice slabs, so a robot or a spike on a block top is
      // never hidden inside the next block (Evgeni 2026-12-03: "hazards should be visible if they are on the top", "the robot is
      // jumping wierd inside the blocks")
      const LIFT = 1e4;
      if (!cache.cells) { cache.cells = new Set(); cache.dcells = new Set(); for (const o of level.objects) { const d = GD.objInfo(o.id), k = Math.floor(o.x / 30) + "," + Math.floor(o.y / 30);
        if (d && (d.kind === "solid" || d.kind === "slope")) cache.cells.add(k); else if (o.id === 1755) cache.dcells.add(k); } }
      // where the track runs in a side-view column: the top of the highest block under the path there (the route's lowest foot in
      // the column), else the top of the blocks stacked on the floor; in block rows over the floor
      if (cache.surfRun !== R) { cache.surfRun = R; cache.surf = new Map(); cache.foot = new Map();
        if (R) for (let i = 0; i < R.xs.length; i++) { const c = Math.floor(R.xs[i] / 30), y = R.ys[i]; if (!(cache.foot.get(c) <= y)) cache.foot.set(c, y); } }
      const surf = (s, c) => { if (s.view !== "side") return 0; const k = c; if (cache.surf.has(k)) return cache.surf.get(k);
        const fy = cache.foot.get(c); let top = s.floor;
        if (fy != null) { for (let r = Math.min((s.roof != null ? s.roof : 999) - 1, Math.floor(fy / 30)); r > s.floor; r--) if (cache.cells.has(c + "," + r) && (r + 1) * 30 <= fy + 8) { top = r; break; } }
        else { while (cache.cells.has(c + "," + (top + 1)) && (s.roof == null || top + 1 < s.roof)) top++; }
        const g = top - s.floor; cache.surf.set(k, g); return g; };
      const has = (c, r) => cache.cells.has(c + "," + r), hasD = (c, r) => cache.dcells.has(c + "," + r);
      // the ground of each section in range: snow, banks (top) / the run's width (side)
      for (const s of SS) { const a = Math.max(uA, s.x0 / 30), b = Math.min(uB, s.x1 / 30); if (b <= a) continue;
        if (s.view === "top") { const v0 = s.floor + 1, v1 = s.roof;
          poly([P(a, v0, 0), P(b, v0, 0), P(b, v1, 0), P(a, v1, 0)], "#f4f9ff", "#c9dbee");
          for (let u = Math.ceil(a); u < b; u += 2) poly([P(u, v0, 0), P(u + 1, v0, 0), P(u + 1, v1, 0), P(u, v1, 0)], "rgba(190,215,240,.25)");
          // far bank (the roof row): a tall snow wall; near bank (floor row): low, so it never hides the run
          D.push([dep(a, v1) - 1e3, () => { poly([P(a, v1, 0), P(b, v1, 0), P(b, v1 + 0.9, 1.1), P(a, v1 + 0.9, 1.1)], "#e6f0fb", "#b3c9e2"); poly([P(a, v1 + 0.9, 1.1), P(b, v1 + 0.9, 1.1), P(b, v1 + 2.2, 1.1), P(a, v1 + 2.2, 1.1)], "#fbfdff", "#b3c9e2"); }]);
          D.push([1e6, () => { poly([P(a, v0 - 1.4, 0.45), P(b, v0 - 1.4, 0.45), P(b, v0, 0), P(a, v0, 0)], "rgba(236,244,253,.92)", "#b3c9e2"); }]);
          // the safety nets along both sides of the track
          for (let u = Math.floor(a / 3) * 3; u < b; u += 3) { const u0 = Math.max(a, u), u1 = Math.min(b, u + 3); if (u1 <= u0) continue;
            D.push([dep(u0, v1) - 0.5, () => fence(u0, v1, u1, v1, 0.55)]); D.push([dep(u0, v0) + 1e5, () => fence(u0, v0, u1, v0, 0.45)]); }
          // the wave's floor and roof: red where a block there kills, blue where a slide tile lets it slide (Evgeni 2026-12-04: "lets
          // add some red to the groud/roof of the wave ( besides the slides ) so its clear [...] ( unless there is a slider)")
          if (s.mode === "wave") for (let c = Math.floor(a); c < Math.ceil(b); c++) { const u0 = Math.max(a, c), u1 = Math.min(b, c + 1); if (u1 <= u0) continue;
            for (const [row, edge, inner] of [[s.floor, v0, s.floor + 1], [s.roof, v1, s.roof - 1]]) { if (!has(c, row)) continue; const sl = hasD(c, inner) || hasD(c, row);
              D.push([edge === v0 ? 1e6 + 1 : dep(u0, v1) - 0.4, () => bankEdge(u0, u1, edge, edge === v0 ? 1 : -1, sl)]); } }
          if ((s.x0 < -1e8 || s.x0 / 30 < 2) && uA < (s.lead || 36) / 30 + 2 && uB > 0) { const gu = s.lead ? s.lead / 30 : 1.2, vc = Math.max(v0 + 1, Math.min(v1 - 1, R ? R.ys[0] / 30 : v0 + 1)); D.push([dep(gu, vc) + 0.004, () => startGate(gu, vc)]); } }   // the start gate sits where the lead-in ends: the hiker comes out of it   // the start gate is fixed at the start (it once rode the view's left edge)
        else { const v0 = 0, v1 = 4; poly([P(a, v0, 0), P(b, v0, 0), P(b, v1, 0), P(a, v1, 0)], "#eef5fd", "#c9dbee");
          poly([P(a, v0, 0), P(b, v0, 0), P(b, v0, -0.6), P(a, v0, -0.6)], "#b9cde3");
          // the track the play runs along, like HouseAdventure's marked path (Evgeni 2026-12-03: "a kind of track signifying the path
          // ... and the hazards should be on there"): a groomed lane with rails and a dashed centre line; hazards stand on it
          // the track goes ON the blocks the play runs over (Evgeni 2026-12-03: "the track should go "on" the blocks not stay on the
          // ground"): one strip per column at the top of the block the path stands on, drawn right after that column's block
          for (let c = Math.floor(a); c < Math.ceil(b); c++) { const g = surf(s, c), u0 = Math.max(a, c), u1 = Math.min(b, c + 1); if (u1 <= u0) continue;
            D.push([dep(c + 0.5, 0) + g * 0.001 + 0.0006, () => trackStrip(u0, u1, g, surf(s, c + 1))]); } }
        // the section's name where it starts
        if (s.x0 / 30 >= uA && s.x0 / 30 <= uB && s.x0 > -1e8) { const [x, y] = P(s.x0 / 30, s.view === "top" ? s.roof + 1 : 4, 2.6); cx.fillStyle = "#1d2b44"; cx.font = "bold 13px system-ui"; cx.fillText((s.view === "top" ? "⛷ " : "") + s.mode + (s.view === "top" ? " (top view)" : ""), x - 20, y); } }
      // where a 2D point is in 3D
      const at = (x, y) => { const s = sectionAt(SS, x), u = x / 30; if (s.view === "top") return [u, y / 30, 0, s]; return [u, 2, Math.max(0, y / 30 - (s.floor + 1)), s]; };
      // the path on the snow; in a side view it is drawn after the ice slabs so a block never hides it
      const drawPath = () => { if (!R) return; cx.lineWidth = 3; let seg = -1; const i0 = Math.max(0, R.xs.findIndex(x => x / 30 > uA - 1)), path = [];
        for (let i = i0; i < R.xs.length; i += 3) { if (R.xs[i] / 30 > uB) break; const [u, v, h] = at(R.xs[i], R.ys[i]), p = P(u, v, sectionAt(SS, R.xs[i]).view === "top" ? 0.02 : Math.max(0, h - 0.5) + 0.03), gh = R.ghost[i];
          if (gh !== seg) { if (seg >= 0) { cx.lineTo(p[0], p[1]); cx.stroke(); } cx.beginPath(); cx.setLineDash(gh ? [6, 6] : []); cx.strokeStyle = gh ? "#ff8a1d" : "#12b886"; cx.moveTo(p[0], p[1]); seg = gh; } else cx.lineTo(p[0], p[1]); }
        cx.stroke(); cx.setLineDash([]);
        for (const d of R.deaths) { if (d.x / 30 < uA || d.x / 30 > uB) continue; const [u, v, h] = at(d.x, d.y); D.push([dep(u, v) + 0.01, () => { const [x, y] = P(u, v, h + 0.5); cx.strokeStyle = "#e0234e"; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(x - 9, y - 9); cx.lineTo(x + 9, y + 9); cx.moveTo(x + 9, y - 9); cx.lineTo(x - 9, y + 9); cx.stroke(); }]); } };
      if (sec.view !== "side") drawPath();
      // the objects; blocks in a top-view run are fences, turned along the run of blocks they belong to
      for (const o of level.objects) { const u = o.x / 30; if (u < uA || u > uB) continue; const d = GD.objInfo(o.id); if (!d || d.kind === "decoration" || d.kind === "trigger") continue;
        const s = sectionAt(SS, o.x), r = Math.floor(o.y / 30), rot = ((((o.rot || 0) % 360) + 360) % 360), down = (rot === 180) !== !!o.flipY;
        if (s.view === "top") { if ((d.kind === "solid" || d.kind === "slope") && (r <= s.floor || r >= s.roof)) continue;   // the banks
          const v = o.y / 30;
          if (d.kind === "solid" || d.kind === "slope") { const c = Math.floor(o.x / 30), along = has(c - 1, r) || has(c + 1, r) || !(has(c, r - 1) || has(c, r + 1));
            if (s.mode === "wave" || s.mode === "ship") { const sl = along && (s.mode === "ship" || hasD(c, r + 1) || hasD(c, r - 1)); D.push([dep(u, v), () => along ? wall(u - 0.5, v, u + 0.5, v, sl) : wall(u, v - 0.5, u, v + 0.5, false)]); }   // (a ship slides block tops / bottoms by itself)
            else D.push([dep(u, v), () => along ? fence(u - 0.5, v, u + 0.5, v) : fence(u, v - 0.5, u, v + 0.5)]); }
          else if (d.kind === "hazard") D.push([dep(u, v), () => { ring(u, v, 0, 0.45, "#ff2a4a"); pole(u, v, 0); }]);
          else if (MODES[o.id] && s.x0 < -1e8 && o.x < Math.max(90, (s.lead || 0) + 1)) continue;                        // the start portal sits inside the START gate
          else if (MODES[o.id] || /portal/.test(d.name || "")) { const vc = Math.max(s.floor + 1 + 0.95, Math.min(s.roof - 0.95, v)); D.push([dep(u, vc) + 0.004, () => portalGate(u, vc, d, o)]); }   // a gate the size of the start gate where the portal is (Evgeni 2026-12-03)
          else if (/orb/.test(d.name || "")) D.push([dep(u, v), () => orbPole(u, v, 0, 1.1, o.id === 84 ? "#19d3c5" : "#ffd23d")]);
          else if (/pad/.test(d.name || "")) D.push([dep(u, v), () => poly([P(u - .4, v - .4, .02), P(u + .4, v - .4, .02), P(u + .4, v + .4, .02), P(u - .4, v + .4, .02)], "#ffd23d", "#a07a00")]); }
        else { const h = o.y / 30 - (s.floor + 1) - 0.5, v = 2;
          if (r <= s.floor) continue;                                       // the floor itself is the snow
          if (d.kind === "solid" || d.kind === "slope") { const roof = s.roof != null && r >= s.roof; D.push([dep(u, 0) + h * 0.001, () => { cx.globalAlpha = roof ? 0.3 : 0.62; box(u, v, h, 1, 4, 1, "#f3f9ff", "#9cb8d6", "#c3d7ec", "#7f9cbd"); cx.globalAlpha = 1; }]); }   // see-through ice slabs
          else if (d.kind === "hazard") D.push([LIFT + dep(u, 2) + 0.002, () => down ? (ring(u, 2, surf(s, Math.floor(u)), 0.45, "#ff2a4a"), hang(u, 2, h + 1, 0.9)) : (ring(u, 2, h, 0.5, "#ff2a4a"), spike(u, 2, h, 0.95, 0.42, "#ff6b7d", "#c81d3a", "#6e0f1f"))]);   // a red spike on the track: the hazard reads at once, on a block top too   // on the track, where the path is
          else if (MODES[o.id] || /portal/.test(d.name || "")) D.push([dep(u, 0), () => gate(u, 0, 4, Math.max(0, h - 1), d, o)]);
          else if (/orb/.test(d.name || "")) D.push([LIFT + dep(u, 1) + 0.003, () => orbPole(u, 2, Math.min(surf(s, Math.floor(u)), h + 0.5), h + 0.5, o.id === 84 ? "#19d3c5" : "#ffd23d")]);
          else if (/pad/.test(d.name || "")) D.push([dep(u, 1), () => poly([P(u - .4, 1, h), P(u + .4, 1, h), P(u + .4, 3, h), P(u - .4, 3, h)], "#ffd23d", "#a07a00")]); } }
      // the player
      const inGate = sec.lead && px < sec.lead;   // inside the START gate: hidden until it comes out
      if ((R || f.x != null) && !inGate) { const [u, v, h, s] = at(px, py), gh = !f.you && R && R.ghost[ti];
        if (s.view === "top") { const a = !f.you && cache.head ? cache.head[ti] : 0; D.push([dep(u, v) + 0.005, () => hiker(u, v, 0, a, gh, f.up != null ? !!f.up : !!(R && R.st && R.st[ti] && R.st[ti][0] < 0))]); }
        else { const st = R && R.st && R.st[ti]; D.push([LIFT + dep(u, 2) + 0.005, () => block(u, 2, h, s.mode, st ? st[2] : 0, gh)]); } }
      D.sort((p, q) => p[0] - q[0]); let pathDone = sec.view !== "side"; for (const [d, fn] of D) { if (!pathDone && d >= LIFT / 2) { drawPath(); pathDone = true; } fn(); }   // the path between the slabs and the play
      if (!pathDone) drawPath();
      cx.fillStyle = "rgba(29,43,68,.75)"; cx.font = "12px system-ui"; cx.fillText(`3D · ${sec.mode}${sec.view === "top" ? " seen from above: height in the editor = across the run" : ": height is height"}`, 10, H - 10);
    }
    // a portal seen from above: a small gate like the start gate, at the portal's own place across the run, in the portal's colour,
    // its name on the lintel (Evgeni 2026-12-03: "lets put the gravity and the normal portals, in the size of the first gate")
    function portalGate(u, vc, d, o) { const ht = 1.7, hw = 0.95, a = vc - hw, b = vc + hw, col = d.color || (MODES[o.id] ? MCOL[MODES[o.id]] : "#b48cff");
      // thin glowing lines, mostly see-through (Evgeni 2026-12-04: "much more see through, something much more minimal in width,
      // it hides a lot of the gameplay")
      // ... but this camera sees a gate across the run edge-on, so a thin frame alone vanished next to the path (Evgeni 2026-12-04: "the
      // view is too thin of the portal ... its too close to the gameplay to be so unseen"): a glowing strip on the snow under it
      // reads from any angle and hides nothing
      floorBand(u, a, b, 0, col);
      slimGate([P(u, a, 0), P(u, a, ht), P(u, b, ht), P(u, b, 0)], col, fac(u, vc));
      const [x, y] = P(u, vc, ht + 0.45); cx.fillStyle = "#1d2b44"; cx.font = "bold 12px system-ui"; cx.textAlign = "center"; cx.fillText(MODES[o.id] || (d.name || "").replace(/ portal/, ""), x, y); cx.textAlign = "left"; }
    function floorBand(u, a, b, h, col) { const w = 0.45; cx.save(); cx.shadowColor = col; cx.shadowBlur = 14; cx.globalAlpha = 0.45;
      poly([P(u - w, a, h), P(u + w, a, h), P(u + w, b, h), P(u - w, b, h)], col); cx.globalAlpha = 0.95; cx.lineWidth = Math.max(2, 0.08 * S0 * fac(u, (a + b) / 2));
      cx.strokeStyle = col; cx.beginPath(); cx.moveTo(...P(u, a, h)); cx.lineTo(...P(u, b, h)); cx.stroke(); cx.restore(); }
    function slimGate(pts, col, f) { cx.save(); cx.globalAlpha = 0.07; poly(pts, col); cx.globalAlpha = 0.9; cx.shadowColor = col; cx.shadowBlur = 8; cx.lineCap = "round"; cx.lineJoin = "round";
      cx.strokeStyle = col; cx.lineWidth = Math.max(2, 0.06 * S0 * f); cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) cx.lineTo(pts[k][0], pts[k][1]); cx.stroke(); cx.restore(); }
    function gate(u, v0, v1, h, d, o) { const col = d.color || (MODES[o.id] ? MCOL[MODES[o.id]] : "#b48cff"), ht = 2.6;
      floorBand(u, v0, v1, h, col);
      slimGate([P(u, v0, h), P(u, v0, h + ht), P(u, v1, h + ht), P(u, v1, h)], col, fac(u, (v0 + v1) / 2));
      const [x, y] = P(u, (v0 + v1) / 2, h + ht + 0.35); cx.fillStyle = "#1d2b44"; cx.font = "bold 12px system-ui"; cx.textAlign = "center"; cx.fillText(MODES[o.id] || (d.name || "").replace(/ portal/, ""), x, y); cx.textAlign = "left"; }
    return { draw, dbg };
  }

  // ------------------------------------------------------------------ the GD view --------------------------------------------
  // THE SAME PICTURE THE GD LEVEL SHOWS (Evgeni 2026-12-04: "lets change the view to match. lets have the real size of the window
  // already, not stretched"; the rule: a view of the gameplay is built only from what GD can do, PREFERENCES.md). tools/snowgd.js
  // builds the level's deco from lanes() below; gdView draws that deco with GD's camera: a 16:9 window 320 units tall (zoom 1),
  // tilted TILT_GD degrees, held on the lane's middle (snowgd's static camera chain) 80 units ahead of the player.
  const B = 30, TILT_GD = 10, AHEAD_GD = 80, SKIER = 1, BODY_W = 1.15, ZOOM_GD = 0.75;   // the skier fills the player's 30 x 30 hitbox (Evgeni 2026-12-04: "draw something thicker matching more the hitbox", so a death reads as a hit): skis 30 across at SKIER 1, the body BODY_W wider (~27 units)   // zoomed out, the field bigger and the skier smaller (Evgeni 2026-12-04: "zooming a bit more out making the field bigger, us smaller")
  const SC = { shade: "rgba(0,0,0,.22)", bank: "#f4f9ff", bankEdge: "#b0c0d6", snow: "#f4f9ff", stripe: "#e4eefb", fence: "#788496", red: "#e0234e", white: "#ffffff", top: "#ffe9ee",
    dark: "#7a1020", ring: "#ff2a4a", ringIn: "#9e1530", slide: "#43b4ff", slideTop: "#bfe6ff", net: "rgba(224,35,78,.2)", rail: "#e0234e", post: "#7a1020", railHi: "#ff8aa0", flag: "#d61a42", knob: "#1d2b44", tape: "#e61e3c", cone: "#ff8020", coneDk: "#d6540e", band: "#ffd628", bandDk: "#deaa0c", stripe2: "#e4eefb", coneFoot: "#b35a16", board: "#d61a42", glow: "rgba(255,60,90,.55)", skin: "#ffd9b8", beanie: "#e0393e",
    blue: "#2f7bff", yellow: "#ffcc1f", pack: "#4a4f5c", legs: "#33415a", ski: "#e0393e", skiSole: "#0f1626", shadow: "#aabad2" };
  // the lanes of a level's top sections: banks = solid blocks in a horizontal run of 6+; per column, the lane runs from the bank
  // under the route (its y there: ys[] by column) to the bank over it. -> { SS, bank: Set "c,r", solid: Set, mid: Map col -> y,
  // runs: [{ s, c0, c1, f, r }] (columns c0..c1 with the same floor / roof rows), midAt(x) (the lane middle smoothed +-12 columns) }
  function lanes(GD, level, pyAt) {
    const SS = sections(GD, level).filter(s => s.view === "top"), solid = new Set(), bank = new Set(), run6 = new Set(), rows = new Map(), mid = new Map(), runs = [];
    let maxX = 0;
    for (const ob of level.objects) { const d = GD.objInfo(ob.id); maxX = Math.max(maxX, ob.x); if (!d || d.kind !== "solid") continue; const c = Math.floor(ob.x / B), r = Math.floor(ob.y / B); solid.add(c + "," + r); if (!rows.has(r)) rows.set(r, []); rows.get(r).push(c); }
    for (const [r, cs] of rows) { cs.sort((a, b) => a - b); let i = 0; while (i < cs.length) { let j = i; while (j + 1 < cs.length && cs[j + 1] === cs[j] + 1) j++; if (j - i + 1 >= 6) for (let k = i; k <= j; k++) run6.add(cs[k] + "," + r); i = j + 1; } }
    const runRows = [...rows.keys()].sort((a, b) => a - b);
    for (const s of SS) {
      const c0 = Math.floor(Math.max(-90, s.x0) / B), c1 = Math.floor(Math.min(s.x1, maxX + 600) / B); let lastF = s.floor, lastR = s.roof, cur = null;
      // per column the OUTERMOST bank rows are the lane's edges (an inner run of 6+ blocks is a wall in the lane, not a bank:
      // Evgeni 2026-12-04, "in some sections the alignment is completely off"); with one bank row, the route's side decides
      for (let cc = c0; cc < c1; cc++) { const pv = pyAt(cc), ks = []; for (const rr of runRows) if (run6.has(cc + "," + rr)) ks.push(rr);
        let f = lastF, r = lastR;
        if (ks.length >= 2) { f = ks[0]; r = ks[ks.length - 1]; }
        else if (ks.length === 1) { const py = pv != null ? pv : (lastF + lastR + 1) * B / 2; if ((ks[0] + 0.5) * B < py) f = ks[0]; else r = ks[0]; }
        if (r <= f + 1) { f = lastF; r = lastR; }
        lastF = f; lastR = r; mid.set(cc, (f + 1 + r) * B / 2); if (run6.has(cc + "," + f)) bank.add(cc + "," + f); if (run6.has(cc + "," + r)) bank.add(cc + "," + r);
        if (cur && cur.f === f && cur.r === r && cc - cur.c0 < 10) cur.c1 = cc; else { cur = { s, c0: cc, c1: cc, f, r }; runs.push(cur); } } }
    // the ship's walled-off pockets (Evgeni 2026-12-04: "in the ship, in blocked areas from both sides, lets remove the fences. and let the
    // people stand inside those empty areas"; then "cut the fences till they really match the red fences and let more room in that pocket
    // ... i want these pockets to be clean"): a flood from the route through the lane, walled by hazards and by the red fences as DRAWN
    // (hazRuns' segments, which bridge one-cell gaps the route does not take); every lane cell it never reaches is dead (dead: Set "c,r").
    // A lane edge whose cell next to the bank is dead has no fence or red edge; the fence beside it stops at the red fence's post
    // (fence(run, side) -> [[xa, xb]] in units). open.get(cc) = { top, bot } where that edge is open. crowd() fills every pocket.
    const hzc = new Set(), hzl = []; for (const ob of level.objects) { const d = GD.objInfo(ob.id); if (d && d.kind === "hazard") { hzc.add(Math.floor(ob.x / B) + "," + Math.floor(ob.y / B)); hzl.push(ob); } }
    const rowOf = new Map(); for (const run of runs) for (let cc = run.c0; cc <= run.c1; cc++) rowOf.set(cc, run);
    const wall = new Set(hzc), rc = new Set(); for (const cc of rowOf.keys()) { const pv = pyAt(cc); if (pv != null) rc.add(cc + "," + Math.floor(pv / B)); }
    const HR = hazRuns(hzl.map(o => ({ x: o.x, y: o.y, mode: (SS.find(s => o.x >= s.x0 && o.x < s.x1) || {}).mode })), rc, "mix");
    for (const hr of HR.runs) if (hr.n >= 2) for (const [p, q] of hr.segs) { const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 4);
      for (let i = 0; i <= n; i++) wall.add(Math.floor((p.x + (q.x - p.x) * i / n) / B) + "," + Math.floor((p.y + (q.y - p.y) * i / n) / B)); }
    const inLane = (c, r) => { const run = rowOf.get(c); return !!run && run.s.mode === "ship" && r > run.f && r < run.r; };
    const seen = new Set(), st = [];
    for (const k of rc) { const [c, r] = k.split(",").map(Number); if (inLane(c, r) && !wall.has(k) && !solid.has(k)) { seen.add(k); st.push([c, r]); } }
    while (st.length) { const [c, r] = st.pop(); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c2 = c + dc, r2 = r + dr, k = c2 + "," + r2;
      if (seen.has(k) || !inLane(c2, r2) || wall.has(k) || solid.has(k)) continue; seen.add(k); st.push([c2, r2]); } }
    const dead = new Set(), open = new Map();
    for (const run of runs) if (run.s.mode === "ship") for (let cc = run.c0; cc <= run.c1; cc++) { for (let r = run.f + 1; r < run.r; r++) { const k = cc + "," + r; if (!seen.has(k) && !wall.has(k) && !solid.has(k)) dead.add(k); }
      const e = {}; if (dead.has(cc + "," + (run.r - 1))) e.top = 1; if (dead.has(cc + "," + (run.f + 1))) e.bot = 1; if (e.top || e.bot) open.set(cc, e); }
    // the fence of one side of a run, as unit intervals: whole columns where the edge is live; a column whose edge cell is the wall
    // itself keeps only the half toward the live side, ending at the cell's middle (the red fence's post)
    function fence(run, side) { const out = []; let a = null; const er = side === "top" ? run.r - 1 : run.f + 1, op = c => !!(open.get(c) || {})[side];
      const isW = c => wall.has(c + "," + er) && !op(c);
      const span = c => { if (op(c)) return null; const L0 = c * B, R0 = L0 + B; if (!isW(c)) return [L0, R0];
        let lo = c, hi = c; while (isW(lo - 1) && lo - 1 >= run.c0 - 40) lo--; while (isW(hi + 1) && hi + 1 <= run.c1 + 40) hi++;   // the stretch of red fence along the edge
        const l = op(lo - 1), r = op(hi + 1); if (l && r) return null;   // between two pockets: the red fence is the edge
        return l && c === lo ? [L0 + B / 2, R0] : r && c === hi ? [L0, L0 + B / 2] : [L0, R0]; };
      for (let c = run.c0; c <= run.c1; c++) { const sp = span(c); if (sp && a && Math.abs(a[1] - sp[0]) < 0.01) a[1] = sp[1]; else { if (a) out.push(a); a = sp ? [sp[0], sp[1]] : null; } }
      if (a) out.push(a);
      for (const q of out) { q[2] = q[0] > run.c0 * B + 0.01 || op(run.c0 - 1); q[3] = q[1] < (run.c1 + 1) * B - 0.01 || op(run.c1 + 1); }   // [xa, xb, cut at a, cut at b]
      return out; }
    const cs = [...mid.keys()].sort((a, b) => a - b);
    const midAt = x => { const cc = Math.floor(x / B); let sum = 0, n = 0; for (let k = cc - 12; k <= cc + 12; k++) if (mid.has(k)) { sum += mid.get(k); n++; }
      if (n) return sum / n; if (!cs.length) return 150; let best = cs[0]; for (const k of cs) if (Math.abs(k - cc) < Math.abs(best - cc)) best = k; return mid.get(best); };
    return { SS, bank, solid, mid, runs, midAt, open, dead, wall, fence };
  }
  // the crowd (Evgeni 2026-12-04: "lets start add some viewers cheering, some standing some sitting, some have sign, some with dog. we
  // have some places to add without obstructing the gameplay"): only on the FAR bank, just behind the roof's fence -- heights go up the
  // screen, away from the lane, so a viewer never covers the play -- never next to a higher lane or a gate. Each viewer is GD's plain
  // shapes in upright local units (x across, y up from the snow): t "r" = square 211 (w x h), "d" = disk 497 (w x h diameters), centred
  // at (x, y). Parts with g are a cheering viewer's arms (or a sign): they bob CHEER_UP units every CHEER s, groups "a" / "b" out of
  // phase (tools/snowgd.js: a move trigger per group every CHEER s; gdView: the same offset from the frame's time).
  const CROWD_COL = { shirt0: "#e0393e", shirt1: "#2f7bff", shirt2: "#2fb36b", shirt3: "#ff8a3d", shirt4: "#8a5cff", shirt5: "#1fb5c4", pants: "#33415a",
    skin0: "#ffd9b8", skin1: "#c98e66", hat0: "#e0393e", hat1: "#1d2b44", hat2: "#ffcc1f", hair: "#4a3428", bench: "#6b4a33", sign: "#fff1c9", signFr: "#1d2b44", stick: "#6b4a33", dog: "#a8733f", dogDark: "#5a3a22",
    eye: "#1d2235", mouth: "#9c2f3a", shoe: "#22262e", scarf0: "#ffcc1f", scarf1: "#ffffff", glove: "#1d2b44",
    grass0: "#5fae4a", grass1: "#3f8f3a", grass2: "#8cc860", stem: "#3f8f3a", pet0: "#ff5d8f", pet1: "#ffd23f", pet2: "#7cc6ff", rockHi: "#c4ccd8", pet3: "#9b6bff", pet4: "#ff8a3d", heart: "#ffcc1f", rock: "#9aa6b8", shadow: "#c9d6e8",
    fir0: "#1f6a4c", fir1: "#2b7f55", firDk: "#174a37", trunk: "#6b4a33", trunkDk: "#4a3324", leaf0: "#3f9a4f", leaf1: "#5fb35a", leafHi: "#8cd06a", autumn: "#e8a33d", autumnHi: "#ffc864", birch: "#e3dccb", birchMk: "#33415a", snowCap: "#ffffff" };
  const CHEER = 0.25, CHEER_UP = 3, CROWD_S = 1.2, NEAR_DY = 70, CROWD_STEP = 42, NEAR_STEP = 62;   // people near the skier's size (Evgeni 2026-12-04: "the people are too small compared to our player"), spaced to match
  const rnd = (n, k) => { let h = Math.imul(n | 0, 374761393) + Math.imul(k | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // -> [{ x, y, kind: "stand" | "sit" | "sign" | "dog", v }] from lanes(); avoid: xs (gates) a viewer keeps 45 units from
  function crowd(L, avoid) {
    const roof = new Map(); for (const r of L.runs) for (let cc = r.c0; cc <= r.c1; cc++) roof.set(cc, r.r);
    const cs = [...roof.keys()]; if (!cs.length) return [];
    const lo = Math.min(...cs), hi = Math.max(...cs), out = [];
    for (let k = Math.ceil(lo * B / CROWD_STEP); k * CROWD_STEP < hi * B; k++) { const x = k * CROWD_STEP + 8 * (rnd(k, 1) - 0.5), cc = Math.floor(x / B), r = roof.get(cc);
      if (r == null || rnd(k, 2) < 0.22) continue;
      let ok = true; for (let d = -2; d <= 2; d++) { const q = roof.get(cc + d); if (q == null || q > r) ok = false; } if (!ok) continue;   // no higher lane beside it
      if ((avoid || []).some(ax => Math.abs(ax - x) < 45)) continue;
      const u = rnd(k, 3), kind = u < 0.4 ? "stand" : u < 0.65 ? "sit" : u < 0.85 ? "sign" : "dog";
      out.push({ x, y: r * B + 14 + Math.round(rnd(k, 4) * 2) * 7, kind, v: Math.floor(rnd(k, 5) * 1e6) }); }
    // the near side, seen from behind (Evgeni 2026-12-04: "some people on the bottom (with their backs to us)"): sparser, standing well
    // under the floor's fence so their heads stay below it (NEAR_DY), no faces
    const floor = new Map(); for (const r of L.runs) for (let cc = r.c0; cc <= r.c1; cc++) floor.set(cc, r.f);
    for (let k = Math.ceil(lo * B / NEAR_STEP); k * NEAR_STEP < hi * B; k++) { const x = k * NEAR_STEP + 14 * (rnd(k, 31) - 0.5), cc = Math.floor(x / B), f = floor.get(cc);
      if (f == null || rnd(k, 32) < 0.35) continue;
      let ok = true; for (let d = -2; d <= 2; d++) { const q = floor.get(cc + d); if (q == null || q < f) ok = false; } if (!ok) continue;
      if ((avoid || []).some(ax => Math.abs(ax - x) < 45)) continue;
      const u = rnd(k, 33), kind = u < 0.6 ? "stand" : u < 0.85 ? "sign" : "dog";
      out.push({ x, y: f * B + 1 - NEAR_DY - Math.round(rnd(k, 34) * 2) * 6, kind, v: Math.floor(rnd(k, 35) * 1e6), back: true }); }
    // in the ship's walled-off pockets (lanes().dead): every pocket filled, each viewer a clear cell back from the red fences (Evgeni
    // 2026-12-04: "let more room in that pocket ... there are still some empty places"): a pocket over the route faces us, one under it
    // is seen from behind; a viewer's feet cell and the cells its body covers (2 up) are dead, with no wall in the cells round them
    const dead = L.dead || new Set(), wall = L.wall || new Set(), rowOf = new Map(); for (const r of L.runs) for (let cc = r.c0; cc <= r.c1; cc++) rowOf.set(cc, r);
    const room = (c, r, up) => { for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= up + 1; dr++) { const k = (c + dc) + "," + (r + dr), run = rowOf.get(c + dc);
      if (wall.has(k)) return false; if (dr >= 0 && dr <= up && !dc && !dead.has(k) && !(run && r + dr >= run.r)) return false; } return true; };
    for (let k = Math.ceil(lo * B / CROWD_STEP); k * CROWD_STEP < hi * B; k++) { const x = k * CROWD_STEP + 6 * (rnd(k, 61) - 0.5), cc = Math.floor(x / B), run = rowOf.get(cc); if (!run) continue;
      if ((avoid || []).some(ax => Math.abs(ax - x) < 45)) continue;
      for (let r = run.f + 1; r < run.r; r++) { if (!dead.has(cc + "," + r)) continue; const over = rowOf.has(cc) && r > (run.f + run.r) / 2;
        const fits = room(cc, r, 1) || (dead.has(cc + "," + (r + 1)) || r + 1 >= run.r) && !wall.has((cc - 1) + "," + r) && !wall.has((cc + 1) + "," + r) && !wall.has(cc + "," + (r + 1));   // a shallow pocket: just its own two cells
        if (!fits || rnd(k, 63 + r) < 0.15) continue; const u = rnd(k, 64 + r);
        out.push(over ? { x, y: r * B + 6 + 6 * rnd(k, 65 + r), kind: u < 0.6 ? "stand" : u < 0.85 ? "sign" : "dog", v: Math.floor(rnd(k, 66 + r) * 1e6), infield: true }
          : { x, y: r * B + 6, kind: u < 0.7 ? "stand" : "sign", v: Math.floor(rnd(k, 66 + r) * 1e6), back: true, infield: true });
        r++; } }
    return out;
  }
  // trees behind the far crowd (Evgeni 2026-12-04: "can we add some trees behined the people, with some veriaty"): a loose row past the
  // far bank's crowd and flora (TREE_DY over the roof's fence, so nearer things cover them), never by a gate or next to a higher lane;
  // kinds fir (stepped tiers with snow caps), snowy fir, round, autumn, birch; size TREE_S..TREE_S2. Same part format as crowdParts.
  const TREE_STEP = 78, TREE_P = 0.8, TREE_DY = 78, TREE_S = 1.8, TREE_S2 = 2.6;
  function trees(L, avoid) { const roof = new Map(); for (const r of L.runs) for (let cc = r.c0; cc <= r.c1; cc++) roof.set(cc, r.r);
    const cs = [...roof.keys()]; if (!cs.length) return []; const lo = Math.min(...cs), hi = Math.max(...cs), out = [];
    for (let k = Math.ceil(lo * B / TREE_STEP); k * TREE_STEP < hi * B; k++) { const x = k * TREE_STEP + 30 * (rnd(k, 81) - 0.5), cc = Math.floor(x / B), r = roof.get(cc);
      if (r == null || rnd(k, 82) >= TREE_P || (avoid || []).some(ax => Math.abs(ax - x) < 40)) continue;
      let ok = true; for (let d = -2; d <= 2; d++) { const q = roof.get(cc + d); if (q == null || q > r) ok = false; } if (!ok) continue;
      const u = rnd(k, 83), kind = u < 0.32 ? "fir" : u < 0.55 ? "snowfir" : u < 0.75 ? "round" : u < 0.88 ? "birch" : "autumn";
      out.push({ x, y: r * B + TREE_DY + Math.round(rnd(k, 84) * 2) * 8, kind, v: Math.floor(rnd(k, 85) * 1e6), s: TREE_S + (TREE_S2 - TREE_S) * rnd(k, 86) }); }
    return out; }
  function treeParts(kind, v, s) { const P = [], R = (x, y, w, h, c) => P.push({ t: "r", x, y, w, h, c }), Dk = (x, y, w, h, c) => P.push({ t: "d", x, y, w, h, c });
    Dk(0, 0, 22, 6, "shadow");
    if (kind === "fir" || kind === "snowfir") { const n = 4 + (v % 2), c0 = (v >> 2) % 2 ? "fir0" : "fir1"; R(0, 4, 3.4, 8, "trunk");
      for (let i = 0; i < n; i++) { const w = 26 - i * (20 / n), y = 10 + i * 7; R(0, y, w, 8, c0); R(-w / 4, y - 1, w / 2, 6, "firDk");
        if (kind === "snowfir" || i === n - 1) R(0, y + 3.2, w - 4, 2, "snowCap"); }
      if (kind === "snowfir") R(0, 10 + n * 7 - 2, 4, 3, "snowCap"); }
    else if (kind === "birch") { R(0, 14, 3, 28, "birch"); for (let i = 0; i < 4; i++) R(i % 2 ? 0.6 : -0.6, 6 + i * 6, 1.6, 1, "birchMk");
      Dk(-4, 30, 13, 12, "leaf1"); Dk(4, 34, 12, 12, (v >> 3) % 2 ? "autumn" : "leaf1"); Dk(0, 40, 11, 10, "leafHi"); }
    else { const a = kind === "autumn", c0 = a ? "autumn" : (v >> 3) % 2 ? "leaf0" : "leaf1", hi = a ? "autumnHi" : "leafHi"; R(0, 8, 4, 16, "trunk"); R(-1, 8, 1.4, 14, "trunkDk");
      Dk(-6, 22, 16, 14, c0); Dk(6, 23, 15, 14, c0); Dk(0, 30, 18, 16, c0); Dk(-3, 33, 7, 6, hi); }
    for (const p of P) { p.x *= s; p.y *= s; p.w *= s; p.h *= s; }
    return P; }
  // -> parts of one viewer (see above), scaled by CROWD_S
  function crowdParts(kind, v, back) {
    const P = [], R = (x, y, w, h, c, g, top) => P.push({ t: "r", x, y, w, h, c, g, top }), Dk = (x, y, w, h, c, g, top) => P.push({ t: "d", x, y, w, h, c, g, top });
    const shirt = "shirt" + (v % 6), skin = "skin" + ((v >> 3) % 2), hat = (v >> 4) % 4, g = (v >> 6) % 2 ? "a" : "b", cheer = kind !== "dog" && (v >> 7) % 4 !== 0;
    const person = (dx, base, sit) => {
      // a sitter (Evgeni 2026-12-04: "no bodies and hands deattached"): the body sits ON the seat (its foot at the seat's top + the
      // thighs), the shins hang from the seat's front edge to the snow, shoes on the snow -- every part touches the next
      if (sit) { R(dx, base - 1.5, 22, 3, "bench"); R(dx - 8, base - 4.5, 2, 6, "bench"); R(dx + 8, base - 4.5, 2, 6, "bench");
        R(dx, base + 1.2, 10, 2.6, "pants"); R(dx - 2.5, base - 4, 3, 10, "pants"); R(dx + 2.5, base - 4, 3, 10, "pants");
        R(dx - 2.5, 0.8, 4, 1.8, "shoe"); R(dx + 2.5, 0.8, 4, 1.8, "shoe"); }
      else { R(dx - 2.5, base + 5, 3, 10, "pants"); R(dx + 2.5, base + 5, 3, 10, "pants"); }
      const b = sit ? base + 2.4 : base + 10;   // the body's foot
      if (!sit) { R(dx - 2.5, base + 0.8, 4, 1.8, "shoe"); R(dx + 2.5, base + 0.8, 4, 1.8, "shoe"); }
      R(dx, b + 6.5, 10, 13, shirt); R(dx, b + 2.5, 10, 1.2, "pants", null, 1);                       // a belt
      if ((v >> 11) % 3 === 0) R(dx, b + 12.4, 10.4, 2.2, "scarf" + ((v >> 13) % 2), null, 1);           // a scarf
      else R(dx, b + 8, 10, 1.6, (v >> 13) % 2 ? "scarf0" : "scarf1", null, 1);                         // a stripe across the shirt
      Dk(dx, b + 17, 8, 8, skin);
      // the face looks at the field, toward the camera (they face us: two eyes and a mouth on the front of the head)
      if (back) Dk(dx, b + 18.2, 8, 6.4, hat === 1 ? "hair" : "hat" + ((v >> 9) % 3), null, 1);   // from behind: the back of the head, no face
      else { Dk(dx - 1.6, b + 17.8, 1.3, 1.5, "eye", null, 1); Dk(dx + 1.6, b + 17.8, 1.3, 1.5, "eye", null, 1); R(dx, b + 15, 2.6, 0.9, "mouth", null, 1); }
      if (hat === 0) { Dk(dx, b + 20, 8.5, 4, "hat" + ((v >> 9) % 3), null, 1); Dk(dx, b + 22.4, 2.4, 2.4, "hat2", null, 1); }   // a bobble hat
      else if (hat === 1) R(dx, b + 20.5, 8, 2.5, "hair", null, 1);
      return b; };
    if (kind === "dog") { const b = person(-6, 0, false); R(-12.5, b + 7, 2.5, 10, shirt); R(0.5, b + 7, 2.5, 10, shirt);
      R(9, 6, 12, 5, "dog"); Dk(15.5, 10, 6, 5.5, "dog"); R(14, 12.5, 2, 3, "dogDark"); Dk(17.2, 10.8, 1.2, 1.2, "eye", null, 1); Dk(18.6, 9.4, 1.4, 1.2, "eye", null, 1); R(3, 8, 1.5, 5, "dog", "tail"); R(4.5, 2, 1.5, 4, "dog"); R(13, 2, 1.5, 4, "dog"); R(2.5, 9.5, 1.5, 5, "dog"); }
    else { const b = person(0, kind === "sit" ? 9 : 0, kind === "sit");
      if (kind === "sign" && back) { R(-5, b + 21, 1.5, 14, "stick", g); R(5, b + 21, 1.5, 14, "stick", g); R(0, b + 31, 22, 11, "stick", g); R(-6.5, b + 9, 2.5, 8, shirt); R(6.5, b + 9, 2.5, 8, shirt); }
      else if (kind === "sign") { R(-5, b + 21, 1.5, 14, "stick", g); R(5, b + 21, 1.5, 14, "stick", g); R(0, b + 31, 24.4, 13.4, "signFr", g); R(0, b + 31, 22, 11, "sign", g); R(0, b + 31, 16, 4, shirt, g); Dk(-8, b + 34.5, 3, 3, "heart", g, 1); Dk(8, b + 34.5, 3, 3, "heart", g, 1); R(0, b + 27.5, 12, 1.4, "eye", g, 1); R(-6.5, b + 9, 2.5, 8, shirt); R(6.5, b + 9, 2.5, 8, shirt); }
      // raised arms start inside the shoulders and reach CHEER_UP + 1 below the torso's top, so the bob never lifts them off it
      else if (cheer) for (const q of [-1, 1]) { R(q * 6, b + 16, 2.5, 15, shirt, g); Dk(q * 6.5, b + 24, 3.4, 3.4, (v >> 14) % 2 ? "glove" : skin, g); }
      else { R(-6.5, b + 7, 2.5, 10, shirt); R(6.5, b + 7, 2.5, 10, shirt); } }
    for (const p of P) { p.x *= CROWD_S; p.y *= CROWD_S; p.w *= CROWD_S; p.h *= CROWD_S; }
    return P;
  }
  // grass and flowers outside the field (Evgeni 2026-12-04: "a bit more deco outside the field, some grass some flowers"): short tufts
  // and flowers on the NEAR side under the floor's fence (low, heights go up the screen toward the bank but stop 6 units under it)
  // and taller ones on the far side behind the crowd; never near a gate. Same part format as crowdParts.
  // more of it (Evgeni 2026-12-04: "lets add more flowers grass deco patches on the bottom top and field empty spaces"): denser banks,
  // PATCH_P of the spots grow a small patch (2-3 items close together), and the field gets FIELD_TRY spots per step, each kept only in
  // a cell with no block or hazard within one cell; "patch" = a low grass mat with blades (flat, under the play)
  const FIELD_P = 0.3, FIELD_TRY = 2, PATCH_P = 0.4, NEAR_P = 0.85, FAR_P = 0.75, FLORA_STEP = 23;   // 0.4 / 14 before the 40k object line (2026-12-04); 18 -> 20 for the finish judges, 20 -> 23 when it went in at 40,084 (snowgd prints the total vs 39,500)
  // cells a block or a hazard stands in ("c,r")
  function occOf(GD, level) { const out = new Set(); for (const o of level.objects) { const d = GD.objInfo(o.id); if (d && d.kind !== "decoration" && d.kind !== "trigger") out.add(Math.floor(o.x / B) + "," + Math.floor(o.y / B)); } return out; }
  function flora(L, avoid, occ) {
    const fl = new Map(), rf = new Map(); for (const r of L.runs) for (let cc = r.c0; cc <= r.c1; cc++) { fl.set(cc, r.f); rf.set(cc, r.r); }
    const cs = [...fl.keys()]; if (!cs.length) return [];
    const lo = Math.min(...cs), hi = Math.max(...cs), out = [], S = FLORA_STEP;
    const kindOf = (k, n, patch) => { const u = rnd(k, n); return patch && u < 0.3 ? "patch" : u < 0.45 ? "flower" : rnd(k, n + 1) < 0.12 ? "rock" : "grass"; };
    // a spot and, now and then, a patch round it (the extra items a few units off, same band)
    const spot = (k, n, x, y, base) => { out.push({ x, y, ...base, kind: kindOf(k, n, true), v: Math.floor(rnd(k, n + 2) * 1e6) });
      if (rnd(k, n + 3) < PATCH_P) for (let j = 0; j < 2; j++) out.push({ x: x + (j ? 7 : -6) + 2 * (rnd(k, n + 4 + j) - 0.5), y: y + (j ? -3 : 3), ...base,
        kind: rnd(k, n + 6 + j) < 0.55 ? "grass" : "flower", v: Math.floor(rnd(k, n + 8 + j) * 1e6) }); };
    for (let k = Math.ceil(lo * B / S); k * S < hi * B; k++) { const x = k * S + 7 * (rnd(k, 21) - 0.5), cc = Math.floor(x / B);
      if (!fl.has(cc) || (avoid || []).some(ax => Math.abs(ax - x) < 40)) continue;
      let f = fl.get(cc), r = rf.get(cc); for (let d = -1; d <= 1; d++) { if (fl.has(cc + d)) f = Math.min(f, fl.get(cc + d)); if (rf.has(cc + d)) r = Math.max(r, rf.get(cc + d)); }
      if (rnd(k, 22) < NEAR_P) spot(k, 50, x, f * B - 22 - Math.round(rnd(k, 24) * 4) * 7, { low: true });
      if (rnd(k, 27) < FAR_P) spot(k, 60, x + 5, r * B + 46 + Math.round(rnd(k, 28) * 4) * 7, {});
      // and ON the field (Evgeni 2026-12-04: "flowers and grass here and there on the field as well. our player can step over them"):
      // small, pure deco under the skier, never in a cell next to a block or hazard (occ), so nothing reads as gameplay
      const tries = Math.max(FIELD_TRY, Math.round((r - f - 1) / 3));   // taller open lanes get more (Evgeni 2026-12-04: "if we have open space filling with something")
      if (occ) for (let i = 0; i < tries; i++) { if (rnd(k, 41 + 10 * i) >= FIELD_P) continue;
        const rr = f + 1 + Math.floor(rnd(k, 42 + 10 * i) * Math.max(1, r - f - 1)), xf = x + 9 + (i ? -6 * i : 0), cl = Math.floor(xf / B); let free = rr < r;
        for (let dc = -1; dc <= 1 && free; dc++) for (let dr = -1; dr <= 1; dr++) if (occ.has((cl + dc) + "," + (rr + dr))) { free = false; break; }
        if (free) spot(k, 70 + 10 * i, xf, rr * B + 4 + Math.round(rnd(k, 43 + 10 * i) * 3) * 6, { low: true, field: true }); } }
    return out;
  }
  function floraParts(kind, v, low, field) {
    const P = [], R = (x, y, w, h, c, top) => P.push({ t: "r", x, y, w, h, c, top }), Dk = (x, y, w, h, c, top, gnd) => P.push({ t: "d", x, y, w, h, c, top, gnd });   // gnd: lies flat on the field (its axes), not up the screen (Evgeni 2026-12-04: "some of the ground items are not angled like others")
    const s = field ? 0.9 : low ? 1.4 : 1.5, g = "grass" + (v % 3);
    if (kind === "rock") { Dk(0, 0, 13, 7, "shadow", 0, 1); Dk(0, 2.5, 10, 6, "rock"); Dk(2, 3.5, 4, 2, "rockHi", 1); }
    else if (kind === "patch") { Dk(0, 0, 24, 9, g, 0, 1); Dk(-3, 0.5, 12, 5, "grass2", 0, 1);
      for (let i = -2; i <= 2; i++) R(i * 3.6, 3.5 + ((v >> (i + 4)) % 2), 1.4, 4 + ((v >> (i + 6)) % 3), i % 2 ? g : "grass" + ((v + 1) % 3));
      if ((v >> 9) % 2) { Dk(6, 5.5, 3.4, 3.2, "pet" + ((v >> 10) % 5), 1); Dk(6, 5.5, 1.2, 1.2, "pet1", 1); } }
    else if (kind === "grass") { for (let i = -1; i <= 1; i++) R(i * 2.6, 3 + (i === 0 ? 1 : 0), 1.6, 6 + (i === 0 ? 2 : 0) + ((v >> (i + 2)) % 3), i ? g : "grass" + ((v + 1) % 3)); }
    else { const n = 1 + (v >> 4) % 2, pc = "pet" + ((v >> 6) % 5);
      for (let j = 0; j < n; j++) { const dx = (j - (n - 1) / 2) * 5, h = 9 + ((v >> (8 + j)) % 3) * 2.5; R(dx, h / 2, 1.1, h, "stem"); R(dx + 1.8, h * 0.4, 2.6, 1.2, "grass1");
        Dk(dx, h, 5, 4.6, pc, 1); Dk(dx, h, 1.9, 1.9, pc === "pet1" ? "pet4" : "pet1", 1); } }
    for (const p of P) { p.x *= s; p.y *= s; p.w *= s; p.h *= s; }
    return P;
  }
  // hazard runs as THIN WALLS (Evgeni 2026-12-04: "i spammed a bit the spikes but the point is to have thin wall"): spikes touching
  // (8 ways), or one empty cell apart where the route does not pass that cell, form a run; a run of 2+ is drawn ONE cell thick along its
  // spine -- per column (row, for an upright run) one point at the members' mean -- in its style (mix: cones in the ball, rope in the
  // wave, boards in the ship); every other member keeps its hitbox and draws nothing. hz: [{x, y, mode}], routeCells: Set "c,r" or null.
  // -> { runOf: [] run index per spike, runs: [{ m: [i], style, pts: [{x, y}] (ordered), n }] }. tools/snowgd.js and the GD view share it.
  const HAZ_MIX = { ball: "cones", wave: "rope", ship: "boards" };
  function hazRuns(hz, routeCells, style) {
    const st0 = style || "mix", cell = new Map(); hz.forEach((h, i) => cell.set(Math.floor(h.x / B) + "," + Math.floor(h.y / B), i));
    const runOf = new Array(hz.length).fill(-1), runs = [];
    hz.forEach((h, i) => { if (runOf[i] >= 0) return; const st = [i], m = []; runOf[i] = runs.length;
      while (st.length) { const k = st.pop(); m.push(k); const c0 = Math.floor(hz[k].x / B), r0 = Math.floor(hz[k].y / B);
        for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { if (!dx && !dy) continue; const j = cell.get((c0 + dx) + "," + (r0 + dy)); if (j == null || runOf[j] >= 0) continue;
          if (Math.max(Math.abs(dx), Math.abs(dy)) === 2) { const mc = c0 + Math.round(dx / 2), mr = r0 + Math.round(dy / 2), mc2 = c0 + Math.trunc(dx / 2), mr2 = r0 + Math.trunc(dy / 2);
            if (routeCells && (routeCells.has(mc + "," + mr) || routeCells.has(mc2 + "," + mr2))) continue; }   // a gap the route goes through stays a gap
          runOf[j] = runs.length; st.push(j); } }
      const xs = m.map(k => hz[k].x), ys = m.map(k => hz[k].y), alongX = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
      const by = new Map(); for (const k of m) { const key = Math.round((alongX ? hz[k].x : hz[k].y) / B); if (!by.has(key)) by.set(key, []); by.get(key).push(k); }
      const keys = [...by.keys()].sort((a, b) => a - b), pts = keys.map(key => { const g = by.get(key); return { x: g.reduce((a, k) => a + hz[k].x, 0) / g.length, y: g.reduce((a, k) => a + hz[k].y, 0) / g.length }; });
      // a column whose members spread across the run (a spammed cluster) gets a CROSS wall from its first member to its last, and a post at
      // each end: every hidden spike lies on something drawn (Evgeni 2026-12-04: "i keep dying to air" -- the mean spine left the outer
      // spikes of thick clusters drawn nowhere, up to a cell off)
      const cross = [], ends = [];
      keys.forEach(key => { const g = by.get(key).map(k => hz[k]), across = h => alongX ? h.y : h.x; g.sort((a, b) => across(a) - across(b));
        const a = g[0], b = g[g.length - 1]; if (across(b) - across(a) < 8) return; cross.push([{ x: a.x, y: a.y }, { x: b.x, y: b.y }]); ends.push({ x: a.x, y: a.y }, { x: b.x, y: b.y }); });
      const segs = pts.slice(1).map((q, j) => [pts[j], q]).concat(cross);
      runs.push({ m, pts, segs, posts: pts.concat(ends), n: m.length, style: m.length < 2 ? "flags" : st0 === "mix" ? (HAZ_MIX[hz[i].mode] || "flags") : st0 }); });
    return { runOf, runs };
  }
  // the wind on the flags (Evgeni 2026-12-04: "can we make the flags waving, not all the same, somewhat random slightly from the wind"):
  // each pennant in one of WIND's groups (by a hash of its x), the group swinging +-WIND_A degrees about each pennant's own centre with
  // its own period and start; tools/snowgd.js: one rotate trigger (1346, no centre: each object about itself) per swing, eased in-out;
  // windAngle() = the same angle at a time, for the editor
  const WIND = [{ p: 0.55, d: 0 }, { p: 0.68, d: 0.21 }, { p: 0.5, d: 0.37 }, { p: 0.74, d: 0.12 }], WIND_A = 7;
  const windGroup = x => Math.floor(rnd(Math.round(x), 31) * WIND.length);
  const ease = f => f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f);
  function windAngle(g, t) { const w = WIND[g]; if (t < w.d) return 0; const u = t - w.d;
    if (u < w.p / 2) return WIND_A * ease(u / (w.p / 2));
    const v = (u - w.p / 2) / w.p, k = Math.floor(v), from = k % 2 === 0 ? WIND_A : -WIND_A; return from - 2 * from * ease(v - k); }
  // grass and flowers sway with the same wind (Evgeni 2026-12-04: "maybe flowers and grass also shaking slightly from the wind"): blades
  // and stems turn FLORA_K x the flags' angle about their own centres, flower heads slide FLORA_M units across the screen with it
  const FLORA_K = 0.6, FLORA_M = 1.6;
  // the crowd alive (Evgeni 2026-12-04: "and in general the crowd alive as well"): besides the arms, some viewers hop now and then,
  // each in one of HOP's groups (own period and start), dogs wag; hopUp() = the lift at a time (tools/snowgd.js: two move triggers a hop)
  const HOP = [{ p: 1.3, d: 0.1 }, { p: 1.55, d: 0.6 }, { p: 1.15, d: 0.95 }, { p: 1.7, d: 0.35 }], HOP_UP = 3.5, HOP_T = 0.12;
  const hopGroup = v => (v >> 17) % 5 < 2 ? -1 : ((v >> 19) % HOP.length);
  function hopUp(g, t) { if (g < 0) return 0; const h = HOP[g]; if (t < h.d) return 0; const u = (t - h.d) % h.p;
    return u < HOP_T ? HOP_UP * u / HOP_T : u < 2 * HOP_T ? HOP_UP * (2 - u / HOP_T) : 0; }
  // ski tracks (Evgeni 2026-12-04: "can we leave a skating trail where were go"): two faint lines on the snow along the route, each
  // piece shown only once the skier has passed it (never ahead: no path to follow), not under the flying ship. trackSegs(xs, ys, S) ->
  // [{x, y, len, ang (deg), t}] every TRACK_STEP ticks; the editor draws those with t <= now, tools/snowgd.js fades each chunk of
  // TRACK_CHUNK s in as the player passes its start
  const TRACK_STEP = 10, TRACK_GAP = 3.5, TRACK_CHUNK = 0.1, TRACK_COL = "#b9cbe3";
  const TRACKS = false;   // the ski marks are off (Evgeni 2026-12-04 in GD: "messy and buggy"); tools/snowgd.js --tracks puts them in GD
  const TRACK_FLAT = false;   // true = only floor / roof runs (the same spot every run)
  function trackSegs(xs, ys, S) { const out = []; for (let i = TRACK_STEP; i < xs.length; i += TRACK_STEP) { const a = i - TRACK_STEP, dx = xs[i] - xs[a], dy = ys[i] - ys[a];
      if (S && sectionAt(S, xs[i]).mode === "ship") continue; const len = Math.hypot(dx, dy); if (len < 1) continue;
      if (TRACK_FLAT && Math.abs(dy) > 0.5) continue;   // only where the skis run along a floor / roof: the same place on every run (a flip's diagonal moves with his timing; Evgeni 2026-12-04 "the skis mark should match our path")
      out.push({ x: (xs[i] + xs[a]) / 2, y: (ys[i] + ys[a]) / 2, len: len + 0.5, ang: Math.atan2(dy, dx) * 180 / Math.PI, t: i / TPS }); }
    return out; }
  // a portal's drawn gate: small, in the middle of the lane (Evgeni 2026-12-04: "i want the gravity gates to be small not through the hole
  // map. on the gamemode changes also i want a small gate in the middle"); the real portals still fill the lane (tools/snowfit.js),
  // so no route passes by them. gateSpan(st, rn, y) -> [ya, yb]: GATE_HALF either side of the lane's middle (the stack's without a lane)
  const GATE_HALF = 45;
  // Evgeni 2026-12-04 ("the portals just look janky within the blocks"): the gate sits in the OPEN gap the route passes through at its
  // column (solid cells "c,r" above and below the route's y bound it), centred on the route's y, never into a wall; gateSpan(st, rn, y,
  // py, solid) -- py the route's y at the gate (null: the lane's middle), solid the lane's solid cell set
  // a SPEED gate (full) closes the whole open path, wall to wall (Evgeni 2026-12-04: "stretch the speed gates to close the whole path
  // (some have 1 block gap)"); the mode / gravity gates stay small
  function gateSpan(st, rn, y, py, solid, full) { let m = py != null ? py : rn ? ((rn.f + 1) * B + rn.r * B) / 2 : st && st.lo != null ? (st.lo + st.hi) / 2 : y;
    let lo = rn ? (rn.f + 1) * B : -1e9, hi = rn ? rn.r * B : 1e9;
    if (solid && py != null && st && st.c != null) { const r0 = Math.floor(py / B), cs = full ? [st.c] : [st.c - 1, st.c, st.c + 1], hit = r => cs.some(c => solid.has(c + "," + r));
      for (let r = r0 + 1; r < r0 + 40; r++) if (hit(r)) { hi = Math.min(hi, r * B); break; }
      for (let r = r0 - 1; r > r0 - 40; r--) if (hit(r)) { lo = Math.max(lo, (r + 1) * B); break; } }
    if (full && lo > -1e8 && hi < 1e8) return [lo, hi];
    const h = Math.min(GATE_HALF, (hi - lo) / 2 - 4); m = Math.max(lo + h + 4, Math.min(hi - h - 4, m)); return [m - h, m + h]; }
  function wallOf(GD, level) { const w = new Set(); for (const o of level.objects) { const d = GD.objInfo(o.id); if (d && /^(solid|slope|hazard)$/.test(d.kind)) w.add(Math.floor(o.x / B) + "," + Math.floor(o.y / B)); } return w; }
  function routeYAt(xs, ys, x) { if (!xs || !xs.length) return null; let i = 0; while (i < xs.length - 1 && xs[i] < x) i++; return ys[i]; }
  // the start countdown (Evgeni 2026-12-04: "need to make the entrance a bit more slowed, in like 1 2 3 GO"): a start board standing on
  // the far bank at the START gate, three red lamps and a green one over a big number. The run-up ends
  // on a beat; the lamps light on the three beats before it and the green one with GO as the skier passes the gate.
  // countPlan(gx, xs, period): tg = when the route meets the gate (a block before its centre, where the portal fires)'s x, the steps at tg - 3, 2, 1 beats and tg; GO stays GO_HOLD s.
  const GO_HOLD = 1.0, BEAT = 0.66674;   // BEAT: the level song's beat (NG 110798, viewer/song_grids.js: 89.99 bpm)
  function countPlan(gx, xs, period) { let i = 0; while (i < xs.length - 1 && xs[i] < gx - 30) i++; const tg = i / TPS, P = period || BEAT;
    return { tg, end: tg + GO_HOLD, steps: [["3", tg - 3 * P], ["2", tg - 2 * P], ["1", tg - P], ["GO", tg]].map(([k, t], j) => ({ k, t, lamp: j })) }; }
  // the board in local units (x across the screen, y straight up it, from its foot on the snow): r = a square 211 rect, d = a disk 497,
  // dim lamps always on, lit ones (lit: lamp index) shown from their step on; text at (0, BOARD_TXT.y) size BOARD_TXT.s (GD text scale)
  const BOARD_COL = { post: "#1d2b44", plate: "#1d2b44", frame: "#f4f9ff", red: "#ff3b3b", redDim: "#5a2230", green: "#3dff7a", greenDim: "#1f4a32", text: "#ffffff" };
  const BOARD_LAMPS = [-27, -9, 9, 27], BOARD_TXT = { y: 60, s: 1.0 };
  function boardParts() { const P = [], R = (x0, y0, x1, y1, c, o) => P.push(Object.assign({ t: "r", x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, c }, o));
    R(-31, 0, -27, 40, "post"); R(27, 0, 31, 40, "post"); R(-44, 38, 44, 102, "frame"); R(-42, 40, 42, 100, "plate");
    BOARD_LAMPS.forEach((x, j) => { const g = j === 3; P.push({ t: "d", x, y: 89, w: 12, h: 12, c: g ? "greenDim" : "redDim" }); P.push({ t: "d", x, y: 89, w: 12, h: 12, c: g ? "green" : "red", lit: j }); });
    return P; }
  // the board's face runs along the field's x (Evgeni 2026-12-04: "the sign is not aligned to the 3d, its line is parallel to the screen
  // but our X is not"): its local x is the world's x, its local y straight up the screen; a flat face is built from thin world-aligned
  // strips, one per BOARD_STRIP of height (GD has no shear; the editor draws the same strips). boardPlaced(tilt) -> parts in world
  // offsets: {t: "r" | "d", dx, dy, w, h, c, up (an upright post), lit?}
  const BOARD_STRIP = 4;
  function boardPlaced(ZS, ZC) { const out = [];
    for (const q of boardParts()) { if (q.c === "post" || q.t === "d") { out.push(Object.assign({}, q, { dx: q.x - ZS * q.y, dy: ZC * q.y, up: q.c === "post" })); continue; }
      for (let h = q.y - q.h / 2; h < q.y + q.h / 2 - 0.01; h += BOARD_STRIP) { const hh = Math.min(BOARD_STRIP, q.y + q.h / 2 - h), m = h + hh / 2;
        out.push({ t: "r", c: q.c, dx: q.x - ZS * m, dy: ZC * m, w: q.w, h: hh * ZC + 0.6 }); } }
    return out; }
  // a lamp's lit state at time t: the reds from their beat until GO, the green from GO on; the board's number at t
  // where the board stands: in the start area just before the START gate (the first mode portal), on the lane's middle (the far bank is
  // out of the view there; the skier runs in along the near fence, in front of it); gx = the gate's x for the timing
  function boardAt(objs, L) { const g = objs.filter(o => MODES[o.id]).sort((a, b) => a.x - b.x)[0]; if (!g) return null; const c = Math.floor(g.x / B), rn = L.runs.find(q => c >= q.c0 && c <= q.c1);
    return { x: g.x - 90, gx: g.x, y: rn ? ((rn.f + 1) * B + rn.r * B) / 2 + 20 : g.y + 60 }; }
  const lampOn = (cp, j, t) => j === 3 ? t >= cp.steps[3].t : t >= cp.steps[j].t && t < cp.steps[3].t;
  const boardText = (cp, t) => { let k = null; for (const s of cp.steps) if (t >= s.t) k = s.k; return t >= cp.end ? null : k; };
  // portals stacked at one x (tools/snowfit.js puts a gravity portal next to a mode portal ON it: Evgeni 2026-12-04 "in those normal +
  // gamemode portals, stack them into 1, and put both signs on the top of that portal in the entrance"): one gate, its signs side by side.
  // -> Map portal object -> { i, n, lead }: lead draws the gate, i / n place its sign at local x signX(i, n)
  // what is a gate, and its sign: mode / gravity portals, and speed portals (Evgeni 2026-12-04: the ship's 1x 2x 3x 4x run, each a small
  // gate on the path, its sign 1-4 chevrons)
  const isGate = (GD, o) => { const d = GD.objInfo(o.id); return !!(MODES[o.id] || (d && (/portal/.test(d.name || "") || d.kind === "speed"))); };
  const gateSign = (GD, o) => { const d = GD.objInfo(o.id) || {}; return MODES[o.id] || (o.id === 10 ? "down" : o.id === 11 ? "up" : d.kind === "speed" ? "s" + (d.speed || 0) : ""); };
  function gateStacks(objs, isPortal) { const ps = objs.filter(isPortal).sort((a, b) => a.x - b.x || (MODES[b.id] ? 1 : 0) - (MODES[a.id] ? 1 : 0)), out = new Map();
    for (let k = 0; k < ps.length;) { let j = k; while (j + 1 < ps.length && Math.abs(ps[j + 1].x - ps[k].x) < 2) j++;
      // copies of one portal (tools/snowfit.js fills the lane with them) are one sign: skip = draw nothing
      const ids = [...new Set(ps.slice(k, j + 1).map(q => q.id))].sort((a, b) => (MODES[b] ? 1 : 0) - (MODES[a] ? 1 : 0)), seen = new Set();
      for (let q = k; q <= j; q++) { const id = ps[q].id, first = !seen.has(id); seen.add(id);
        out.set(ps[q], { i: ids.indexOf(id), n: ids.length, lead: q === k, skip: !first && q !== k, lo: Math.min(...ps.slice(k, j + 1).map(o => o.y)), hi: Math.max(...ps.slice(k, j + 1).map(o => o.y)) }); }
      k = j + 1; }
    return out; }
  const signX = (i, n) => (i - (n - 1) / 2) * 27;
  // a gate's mode NAME on a word plate over its icon plate (Evgeni 2026-12-05: "lets add 'Ball, Wave, Ship' in the section gates"):
  // plate w x h (units) centred dy over the icon's centre, the word at GD text scale s in the mode's colour; snowgd.js modeSign
  const MODE_WORD = { ball: "BALL", wave: "WAVE", ship: "SHIP", swing: "SWING" }, WORD = { dy: 26, w: 78, h: 24, s: 0.65 };
  // the skier's body as parts (same format as crowdParts, + rot in degrees), in local units x along the run, y up the screen from the
  // skis; the editor and tools/snowgd.js draw the same list (Evgeni 2026-12-04: "lets make ... our player as well (lets into skates, face)
  // ... whatever it has it has to be directionally aligned with the game ... no eyes popping on top of the head if cant see them"): he
  // always moves down the run (+x), so the face is a profile looking +x -- goggles, nose and mouth only on that side, the back of the head
  // plain, the pack behind. c "jacket" = the jacket's channel (blue / yellow by gravity). The mode's icon on the chest (Evgeni: "the current
  // game mode on our shirt (on top of the changing color, always visible)"): MODE_ICON[mode], white on a dark badge, top layer.
  const SKIER_COL = { legs: "#33415a", boot: "#1d2235", pack: "#4a4f5c", skin: "#ffd9b8", beanie: "#e0393e", white: "#ffffff", goggle: "#1d2235",
    lens: "#ff9f1c", lensHi: "#fff3c4", mouth: "#9c2f3a", pole: "#9aa6b8", scarf: "#ffcc1f", badge: "#1d2b44", glove: "#1d2235",
    legsHi: "#4f6283", beanieDk: "#a8262b", skinDk: "#e3b08a", blush: "#f4a3a0", zip: "#1d2235", buckle: "#c9d2df", shade: "#22304a" };
  // the body turned about its own up axis (Evgeni 2026-12-04: "the player should 'tilt' less, it looks like shaking, and should 'rotate'
  // more with the body"): yaw > 0 = turning toward the far bank (away from us: the pack comes round, the face goes), < 0 = toward us.
  // Each part has a depth z (+ = toward us: the near arm; - = away: the far pole); turned by yaw a part moves to x cos + z sin, rects
  // narrow with it, and parts that come round past +-YAW_SORT draw in front / behind the rest. GD shows one pre-turned copy per YAWS
  // step, cross-faded (tools/snowgd.js); the editor and tools/skiersheet.js draw the same parts.
  const YAWS = [-50, -25, 0, 25, 50], YAW_K = 1.1, YAW_SORT = 4;   // 4: at a quarter turn (25) the lens and mouth still show and the pack stays behind (at 2.5 he had blank goggles and a grey slab on his back: Night Slalom in GD, 2026-12-22)
  const yawOf = a => YAWS.reduce((b, y) => Math.abs(y - a * YAW_K) < Math.abs(b - a * YAW_K) ? y : b, 0);
  function skierParts(yaw) { const P0 = skierParts0(); if (!yaw) return P0; const f = yaw * Math.PI / 180, cs = Math.cos(f), sn = Math.sin(f);
    const back = [], mid = [], front = [];
    for (const q0 of P0) { const z = q0.z || 0, q = Object.assign({}, q0, { x: q0.x * cs + z * sn }), zz = z * cs - q0.x * sn;
      if (q.t === "r" && !q.rot) q.w = q0.w * (0.55 + 0.45 * cs);
      (zz < -(q0.y > 30 ? 3.5 : YAW_SORT) ? back : zz > YAW_SORT && q0.y < 30 ? front : mid).push(q); }   // the head keeps its own order (an ear never over the goggles)
    return back.concat(mid, front); }
  function skierParts0() { const P = [], R = (x, y, w, h, c, top, rot) => P.push({ t: "r", x, y, w, h, c, top, rot }), Dk = (x, y, w, h, c, top, gnd) => P.push({ t: "d", x, y, w, h, c, top, gnd });   // gnd: lies flat on the field (its axes), not up the screen (Evgeni 2026-12-04: "some of the ground items are not angled like others")
    R(11, 11, 1.2, 21, "pole", 0, -12); Dk(8.6, 1.4, 4, 1.6, "pole");                                 // the far pole, planted ahead
    R(-2.5, 9, 3.6, 12.6, "legs"); R(2.5, 9, 3.6, 12.6, "legs");   // the boots ride the skis (skiBoots), not the body
    R(-1.4, 9.6, 0.9, 9, "legsHi"); R(3.4, 9.6, 0.9, 9, "legsHi");    // more detail (Evgeni 2026-12-04: "can we make the player even more detailed"): trouser creases, boot buckles
    R(-6, 24, 7, 11, "pack"); R(-6, 29.4, 7, 1.6, "boot");
    Dk(-1.8, 22.8, 16, 28, "shade");   // a little depth (Evgeni 2026-12-04: "maybe tiny bitsy 3d on the player"): its dark side, down and back from the light
    Dk(0, 24, 16, 28, "jacket"); R(0, 12, 14, 2, "legs");   // slimmer (Evgeni 2026-12-04: "hes so fat, maybe less fat")
    R(3.4, 22, 0.9, 18, "zip"); R(0, 26.6, 15.4, 1.6, "white"); R(-3.6, 17, 5, 3, "legs");              // the zip, a chest stripe, a pocket
    R(-3.4, 25, 1.6, 13, "boot", 0, -8);                                                               // the pack's strap over the shoulder                                             // the jacket, a dark hem
    R(5.6, 22, 3.2, 10, "jacket", 0, -35); R(11.4, 20.2, 2, 3.4, "boot", 0, -12); Dk(9.4, 17.6, 3.6, 3.6, "glove"); R(8.4, 19.4, 3.8, 1.2, "white", 0, -35);   // the pole's grip, the glove's cuff                         // the near arm reaching for the pole
    R(0, 31, 13, 2.6, "scarf"); R(-7.2, 30, 6, 2, "scarf", 0, 18);                                    // the scarf, its tail blowing back
    Dk(-1.4, 36, 15, 15, "skinDk");
    Dk(0, 37, 15, 15, "skin"); Dk(7.4, 35.2, 2.8, 2.6, "skin"); Dk(-3.6, 37, 3.4, 4.2, "skinDk"); Dk(4.4, 33.8, 2.6, 1.6, "blush");   // the ear, a cheek                                     // the head, the nose (+x)
    Dk(-1.4, 41.6, 16, 9, "beanieDk", 1);
    Dk(0, 42.6, 16, 9, "beanie", 1); R(0, 39.4, 15.6, 1.8, "white", 1); R(-3.6, 43.6, 1, 5, "beanieDk", 1); R(0, 44.2, 1, 6, "beanieDk", 1); R(3.6, 43.6, 1, 5, "beanieDk", 1); Dk(-1.5, 47.4, 4.6, 4.6, "white", 1);   // the beanie's ribs
    R(-2, 36.4, 8, 1.4, "goggle", 1); R(4.4, 36.4, 5.6, 3.4, "goggle", 1); R(5.4, 36.4, 3.4, 2.2, "lens", 1); R(6.4, 37, 1, 0.8, "lensHi", 1);   // goggles, the strap round the back
    R(5.2, 32.6, 2.2, 0.8, "mouth", 1);
    for (const q of P) { q.x *= BODY_W; q.w *= BODY_W;   // thicker, to fill the hitbox (see SKIER)
      q.z = q.c === "pole" ? -4 : q.c === "glove" || q.rot === -35 || (q.c === "boot" && q.rot === -12) ? 4 : 0; }   // the far pole away, the near arm toward us
    return P; }
  // the boots, one on each ski, in the skis' own frame (x along the skis, y across: the skis at y -2 / +2), so they turn with the skis
  // (Evgeni 2026-12-04: "the seem to be on the same skate when he is turned, and the shoes are not turned properly")
  // the ski pair as GD's Advanced Follow can carry it: every piece centred on him (it moves each object of its group onto his centre)
  const skiCentred = () => [{ x: 0, y: 0, w: 30, h: 7, c: "skiSole" }, { x: 0, y: 0, w: 29, h: 6, c: "ski" }, { x: 0, y: 0, w: 30, h: 1.2, c: "snow" }, { x: 0, y: 0, w: 8, h: 7.4, c: "boot" }];
  const skiBoots = () => [-2, 2].flatMap(d => [{ t: "r", x: 0.5, y: d, w: 8, h: 3, c: "boot" }, { t: "r", x: -0.6, y: d, w: 1, h: 3, c: "buckle" }, { t: "r", x: 2.4, y: d, w: 1, h: 3, c: "buckle" }]);
  const ICON_AT = [0, 20], ICON_K = 1.05;   // mid-chest, clear of the head (Evgeni 2026-12-04: "a bit more in the middle. now it overlaps the head slightly")
  const MODE_ICON = {
    ball: [["d", 0, 0, 9, 9, "white"], ["d", 0, 0, 4.4, 4.4, "badge"], ["r", 0, 0, 9, 1.2, "badge"]],
    wave: [["r", -2.4, 0, 1.6, 6, "white", -45], ["r", 0.6, 0, 1.6, 6, "white", 45], ["r", 3.4, 0, 1.6, 4.6, "white", -45]],
    ship: [["r", 0.5, -1, 9, 3, "white"], ["r", -2, 1.6, 3.4, 3, "white"], ["r", 4.2, -1, 2.6, 2.6, "white", 45]],
    // the swing: an arrow up and an arrow down (each click turns him to the other bank)
    swing: [["r", -2.6, 0, 1.5, 7.4, "white"], ["r", -3.8, 2.6, 1.4, 3.6, "white", 45], ["r", -1.4, 2.6, 1.4, 3.6, "white", -45], ["r", 2.6, 0, 1.5, 7.4, "white"], ["r", 3.8, -2.6, 1.4, 3.6, "white", 45], ["r", 1.4, -2.6, 1.4, 3.6, "white", -45]],
    cube: [["r", 0, 0, 8, 8, "white"], ["r", 0, 0, 4, 4, "badge"]] };
  function iconParts(mode) { const L = MODE_ICON[mode] || MODE_ICON.cube; const k = ICON_K;   // bigger, a white ring round it (Evgeni 2026-12-04: "we want a clear sign of the gameplay")
    return [{ t: "d", x: ICON_AT[0], y: ICON_AT[1], w: 13.4 * k, h: 13.4 * k, c: "white", top: 1 }, { t: "d", x: ICON_AT[0], y: ICON_AT[1], w: 12 * k, h: 12 * k, c: "badge", top: 1 }]
    .concat(L.map(q => ({ t: q[0], x: ICON_AT[0] + q[1] * k, y: ICON_AT[1] + q[2] * k, w: q[3] * k, h: q[4] * k, c: q[5], rot: q[6] || 0, top: 2 }))); }
  // the skis' angle, driven by what the player DOES (Evgeni 2026-12-04: "im the ball i didnt click on the ground and my skates rotate ... for
  // every movement, we want the skates to match the pattern on the game ( directionaly )"): one of SKI_ANGLES, picked by GD's own events
  // (GJGameEvent ids) per stretch between mode / gravity changes. tools/snowgd.js builds it with event triggers (3604); skiOfRoute() replays
  // the same rule on a route for the editor, so both show the same skis.
  const SKI_ANGLES = [-45, -20, -10, 0, 10, 20, 45], LAND = [1, 2, 3, 4, 5];
  // the body turns with the skis (Evgeni 2026-12-04: "rotate the body as well ... slightly thinner when rotating"): seen more from the
  // side it is narrower; GD shows one body copy per |angle|, cross-faded with the same events as the skis
  // the level starts SONG_AT s into its song (header kA13): the editor snaps presses to 1/6 s (a quarter beat at 90 bpm, from 0) while
  // the song's beats fall at 0.3656 + k x 0.66674 s, so every input came 26 ms before its beat (tools/snowbeats.js); the song starts that
  // much in, and every input lands on its beat (Evgeni 2026-12-04: "the waving should have the beats in the obvious locations")
  const SONG_AT = 0.026;
  // people have depth across the field (Evgeni 2026-12-04: "lets add some width on Y to objects that dont have any (people, deco)"):
  // SIDE_N darker copies of each figure stepped SIDEWAYS (+x) up to SIDE_D units, drawn behind it: a dark rim on one side of every part,
  // read as its thickness. (Stepped back along y they showed a second head over the shoulders: Evgeni 2026-12-04, "idk if supposed to be
  // 4 people, or bugged 3d of single people it looks like 2 2d".) SIDE_Y: the copy's y nudge, only to sort it behind its figure.
  const SIDE_D = 2.5, SIDE_N = 1, SIDE_K = 0.62, SIDE_Y = 0.5;
  // only the big parts get a side (body, head): a level under GD's 40k high-object line (Evgeni 2026-12-04, "go for it")
  const SIDE_AREA = 30, sideOf = q => q.w * q.h >= SIDE_AREA;
  const sideCol = h => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * SIDE_K).toString(16).padStart(2, "0")).join("");
  const BODY_SQ = { 0: 1, 10: 0.94, 20: 0.88, 45: 0.76 }, bodySq = a => BODY_SQ[Math.abs(a)] || 1;
  function skiMap(mode, up) { const sw = up ? -1 : 1;
    if (mode === "ball") return [[10, 45], [11, -45], ...LAND.map(e => [e, 0])];
    if (mode === "wave") return [[21, 45 * sw], [22, -45 * sw]];
    if (mode === "ship") return [[16, 20 * sw], [17, -20 * sw], ...LAND.map(e => [e, 0])];
    return []; }
  // -> [{ x, mode, up, map: [[event, angle], ...] }]: a new stretch at each mode change, and (wave / ship) each gravity change
  function skiSegments(GD, level, path) { const out = []; let key = null;
    for (const q of path) { const up = !!(q.grav < 0 || q.up || q.upside), k = q.mode + (q.mode === "ball" ? "" : up ? "U" : "D");
      if (k !== key) { key = k; out.push({ x: q.x, mode: q.mode, up, map: skiMap(q.mode, up) }); } }
    return out; }
  // the skis' angle per tick, ABSOLUTE and in 15-degree steps (Evgeni 2026-12-04 on the GD build: "the skates are a bit janky though,
  // not always aligned to the 'y' when we move" -- GD's chain of relative rotate triggers drifted off the route): the direction of the
  // route over +-0.05 s, snapped to 15 deg, clamped to +-SKI_MAX, held at least SKI_HOLD ticks before a change. tools/snowgd.js shows one
  // of the pre-turned ski pairs (alpha triggers, no rotation), gdView draws the same angle.
  // the editor's skis (GD: the event rule above): the route's direction over +-3 ticks snapped to the nearest of SKI_ANGLES (in GD a
  // push / release / landing jumps straight to its pair), held 3 ticks; SKI_FADE = GD's cross-fade between two pairs
  const SKI_STEP = 15, SKI_MAX = 45, SKI_HOLD = 3, SKI_FADE = 0.1;
  // in the ship a turn eases through the half angle (Evgeni 2026-12-04: "in the flying the ski rotation a bit smoother ... not insta turns"):
  // the event shows its half-way pair at once, a spawn trigger shows the target pair SHIP_EASE s later
  const SHIP_EASE = 0.08;
  function skiAngles(xs, ys) { const n = xs.length, out = new Array(n), w = 3; let cur = 0, cand = 0, since = 0;
    for (let i = 0; i < n; i++) { const i0 = Math.max(0, i - w), i1 = Math.min(n - 1, i + w), dx = xs[i1] - xs[i0], dy = ys[i1] - ys[i0];
      let q = cur; if (dx > 0.01 || Math.abs(dy) > 0.01) { const d = Math.atan2(dy, Math.max(0.01, dx)) * 180 / Math.PI; q = SKI_ANGLES.reduce((b, a) => Math.abs(a - d) < Math.abs(b - d) ? a : b, 0); }
      if (q !== cur) { if (q !== cand) { cand = q; since = 0; } if (++since >= SKI_HOLD || i === 0) { cur = q; since = 0; } } else { cand = cur; since = 0; }
      out[i] = cur; }
    return out; }
  // NOT USED (GD followed the plan, not his play): ball and wave skis following the PATTERN, not each press (Evgeni 2026-12-04: "i want our player to be more static ( not pumping to
  // music ) only changing width/visuals when rotating, in the ball, wave, to the direction of the pattern we are going"): the route's
  // direction over +-PAT_W s (a zigzag's mean, a climb or a dive), snapped to SKI_ANGLES, a change held PAT_HOLD s first. The ship keeps
  // the press pairs (skiMap): his own flight, so he reads the ship's angle from them.
  const PAT_W = 0.4, PAT_HOLD = 0.35;
  function patternAngles(xs, ys) { const n = xs.length, out = new Array(n), w = Math.round(PAT_W * TPS), H = Math.round(PAT_HOLD * TPS); let cur = null, cand = 0, since = 0;
    for (let i = 0; i < n; i++) { const i0 = Math.max(0, i - w), i1 = Math.min(n - 1, i + w), dx = xs[i1] - xs[i0], dy = ys[i1] - ys[i0];
      const d = Math.atan2(dy, Math.max(0.01, dx)) * 180 / Math.PI, q = SKI_ANGLES.reduce((b, a) => Math.abs(a - d) < Math.abs(b - d) ? a : b, 0);
      if (cur == null) cur = q; else if (q !== cur) { if (q !== cand) { cand = q; since = 0; } if (++since >= H) { cur = q; since = 0; } } else { cand = cur; since = 0; }
      out[i] = cur; }
    return out; }
  // the body's turn (Evgeni 2026-12-04: "lets make it turn like 1/2 - 1/3 ... the more static is better"): the route's pattern
  // (patternAngles: the mean over +-0.4 s, a change held 0.35 s) / BODY_K, none in the cube (a jump is not a turn: "if i just jump the
  // skis sometimes go crazy"); GD eases each change over BODY_EASE s (tools/snowgd.js), the editor and tools/skiersheet.js draw the same
  const BODY_K = 8, BODY_EASE = 0.4;
  function bodyAngles(xs, ys, modes) { const pa = patternAngles(xs, ys);
    return pa.map((a, i) => modes && modes[i] === "cube" ? 0 : Math.round(a / BODY_K * 10) / 10); }
  const YAW_FADE = 0.12;
  function bodyYaws(xs, ys, modes) { const pa = patternAngles(xs, ys); return pa.map((a, i) => modes && modes[i] === "cube" ? 0 : yawOf(a)); }
  const cheerUp = (t, g) => ((Math.floor(t / CHEER) + (g === "b" ? 1 : 0)) % 2 === 0 ? CHEER_UP : 0);
  // the camera, as tools/snowgd.js builds it in GD: a static camera (1914) fired every CAM_STEP s from CAM_T0, each easing linearly to
  // its aim over that step; an aim is the lane's middle where the player will be, kept so the skier stays in the window (his body
  // reaches ~35 units over the player and ~25 under it; the window is 320 tall). camAims -> [{t, x, y}], camAt(aims, t) -> y.
  const CAM_T0 = 0.85, CAM_STEP = 0.5, CAM_ROOM = 100;
  function camAims(L, xs, ys) { const n = xs.length, tEnd = (n - 1) / TPS, out = []; if (!n) return out;
    for (let t = CAM_T0; t < tEnd + 1; t += CAM_STEP) { const i = Math.min(n - 1, Math.round(Math.min(tEnd, t + CAM_STEP) * TPS)), x = xs[i], py = ys[i];
      out.push({ t, x, y: Math.max(py - CAM_ROOM, Math.min(py + CAM_ROOM, L.midAt(x))) }); }
    return out; }
  function camAt(A, t) { if (!A.length) return null; if (t <= A[0].t) return A[0].y; for (let k = 0; k < A.length; k++) { const a = A[k];
      if (t < a.t + CAM_STEP) { const y0 = k ? A[k - 1].y : a.y; return y0 + (a.y - y0) * Math.max(0, Math.min(1, (t - a.t) / CAM_STEP)); } }
    return A[A.length - 1].y; }
  function gdView(canvas) {
    const cx = canvas.getContext("2d"); let cache = { lvl: null, R: null, L: null }, camY = null;
    const rect = (x0, y0, x1, y1, col) => { cx.fillStyle = col; cx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); };
    const ell = (x, y, rx, ry, col, stroke) =>   // GD's disk 497 is 50 units across: rx / ry = 25 x its scale
      { cx.beginPath(); cx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.29); if (stroke) { cx.strokeStyle = col; cx.lineWidth = stroke; cx.stroke(); } else { cx.fillStyle = col; cx.fill(); } };
    function draw(GD, level, R, f) {
      const dpr = Math.min(2, root.devicePixelRatio || 1), CW = canvas.clientWidth, CH = canvas.clientHeight; if (!CW || !CH) return;
      if (canvas.width !== Math.round(CW * dpr) || canvas.height !== Math.round(CH * dpr)) { canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr); }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = "#0e1726"; cx.fillRect(0, 0, CW, CH);
      // the game window: 16:9, as big as fits, never stretched
      const W = Math.min(CW, CH * 16 / 9), H = W * 9 / 16, X0 = (CW - W) / 2, Y0 = (CH - H) / 2;
      cx.save(); cx.beginPath(); cx.rect(X0, Y0, W, H); cx.clip(); cx.fillStyle = SC.bank; cx.fillRect(X0, Y0, W, H);
      if (!level) { cx.restore(); return; }
      if (cache.lvl !== level || cache.R !== R) { const py = new Map(); if (R) for (let i = 0; i < R.xs.length; i++) { const c = Math.floor(R.xs[i] / B); if (!py.has(c)) py.set(c, R.ys[i]); }
        cache = { lvl: level, R, L: lanes(GD, level, c => py.has(c) ? py.get(c) : null), all: sections(GD, level) }; cache.A = R ? camAims(cache.L, R.xs, R.ys) : []; }
      const L = cache.L, n = R ? R.xs.length : 0, ti = Math.max(0, Math.min(n - 1, Math.round((f.t || 0) * TPS)));
      const px = f.x != null ? f.x : (R ? R.xs[ti] : 0), py = f.y != null ? f.y : (R ? R.ys[ti] : 0);
      const inView = f.x0 == null || (px >= f.x0 && px <= f.x1), camX = (inView ? px : f.x0 + (f.x1 - f.x0) * 0.3) + AHEAD_GD;
      const sec = sectionAt(cache.all, camX - AHEAD_GD), top = sec.view === "top";
      const ca = inView && cache.A.length ? camAt(cache.A, f.t || 0) : null; camY = ca != null ? ca : top ? L.midAt(camX - AHEAD_GD) : py + 40;   // GD's static camera chain, the same aims (camAims)
      const k = H * ZOOM_GD / 320;   // GD's zoom 1913 to ZOOM_GD (tools/snowgd.js); the view centred on the static camera's aim (unchecked in GD at zoom != 1)
      cx.translate(X0 + W / 2, Y0 + H / 2); cx.rotate(TILT_GD * Math.PI / 180); cx.scale(k, -k); cx.translate(-camX, -camY);
      const xa = camX - 520, xb = camX + 520;
      // the lanes: snow, stripes, banks over them, edges, fences, glow
      const runs = L.runs.filter(r => (r.c1 + 1) * B > xa && r.c0 * B < xb);
      for (const r of runs) rect(r.c0 * B, (r.f + 1) * B, (r.c1 + 1) * B, r.r * B, SC.snow);
      // the stripes end exactly on the field, never past its edges (Evgeni 2026-12-04: "the stripes ending exactly on the field and not
      // outside"); straight across the lane, on the block grid: every line of the field runs along x or y, as every object's does
      for (const r of runs) { const a = r.c0 * B, b = (r.c1 + 1) * B; for (let c = Math.floor(a / B / 4) * 4; c * B < b; c += 4) { const x0 = Math.max(a, c * B), x1 = Math.min(b, c * B + 2 * B); if (x1 > x0) rect(x0, (r.f + 1) * B, x1, r.r * B, SC.stripe); } }
      if (R && TRACKS) { if (!cache.tracks) cache.tracks = trackSegs(R.xs, R.ys, cache.all); const now = f.t || 0; cx.fillStyle = TRACK_COL;
        for (const q of cache.tracks) { if (q.t > now) break; if (q.x < xa - 40 || q.x > xb + 40) continue; cx.save(); cx.translate(q.x, q.y); cx.rotate(q.ang * Math.PI / 180);
          for (const k of [-TRACK_GAP, TRACK_GAP]) cx.fillRect(-q.len / 2, k - 0.75, q.len, 1.5); cx.restore(); } }   // ski tracks behind the skier
      // heights go straight up the SCREEN, only the ground (x, y) is tilted (Evgeni 2026-12-04: "the Z in the objects has to be parallel to
      // the screen ... if all is tilted is like tilted 2d"): a height h is the world vector h (-sin t, cos t); upright pieces are drawn turned by t
      const TH = TILT_GD * Math.PI / 180, ZS = Math.sin(TH), ZC = Math.cos(TH);
      const rz = (x0, y0, x1, y1, h, col) => rect(x0 - ZS * h, y0 + ZC * h, x1 - ZS * h, y1 + ZC * h, col);   // a flat piece lifted h
      const poly = (pts, col) => { cx.fillStyle = col; cx.beginPath(); pts.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.closePath(); cx.fill(); };
      const wallY = (x0, x1, y, h, col) => poly([[x0, y], [x1, y], [x1 - ZS * h, y + ZC * h], [x0 - ZS * h, y + ZC * h]], col);   // a face standing on a line along x
      const wallX = (x, y0, y1, h, col) => poly([[x, y0], [x, y1], [x - ZS * h, y1 + ZC * h], [x - ZS * h, y0 + ZC * h]], col);   // a face standing on a line along y
      const upr = (x, y, fn) => { cx.save(); cx.translate(x, y); cx.transform(1, 0, -ZS, ZC, 0, 0); fn(); cx.restore(); };   // local +x = the field's x, local +y = straight up the screen (Evgeni 2026-12-04: "all the objects should be on that axis")
      // depth: everything standing on the snow is drawn far to near by its ground y, so a nearer piece (lower on the screen) covers or
      // shows through what is behind it, never the other way (Evgeni 2026-12-04: "every item down hides the item below"); snowgd.js
      // gives the same order as GD z orders (depthZ)
      const DL = [];
      // a gate's mode sign (Evgeni 2026-12-04: "with the ball sign above it (and for other gamemode portals)"): a dark plate on a short
      // stem over the crossbar, the mode's icon in its colour, from GD's plain shapes only (square, disk, triangle); snowgd.js modeSign
      const modeSign = (m, col, HG) => { const y0 = HG + 4, c = HG + 20; rect(-1.5, y0, 1.5, c - 10, SC.knob); rect(-12, c - 11, 12, c + 11, SC.knob); rect(-10, c - 9, 10, c + 9, "#2a3a58");
        cx.fillStyle = col;
        if (m === "ball") { ell(0, c, 7, 7, col); rect(-7, c - 1, 7, c + 1, SC.knob); }
        else if (m === "wave") { cx.save(); cx.translate(0, c); cx.rotate(Math.PI / 4); rect(-5, -5, 5, 5, col); cx.restore(); }
        else if (m === "up" || m === "down") { const d = m === "up" ? 1 : -1; rect(-1.5, c - d * 8, 1.5, c + d * 4, col);
          for (const q of [-1, 1]) { cx.save(); cx.translate(q * 3, c + d * 3); cx.rotate(-q * d * Math.PI / 4); rect(-5, -1.5, 5, 1.5, col); cx.restore(); } }
        else if (m === "ship") { cx.beginPath(); cx.moveTo(-8, c - 4); cx.lineTo(8, c - 4); cx.lineTo(-8, c + 6); cx.closePath(); cx.fill(); rect(-8, c - 6, 2, c - 4, col); }
        else if (m === "cube" || m === "robot") rect(-6, c - 6, 6, c + 6, col);
        else if (/^s\d/.test(m)) { const n = Math.max(1, +m.slice(1)), w = 4; for (let i = 0; i < n; i++) { const xx = (i - (n - 1) / 2) * w;   // a speed: n chevrons
            for (const q of [-1, 1]) { cx.save(); cx.translate(xx, c + q * 2.5); cx.rotate(-q * Math.PI / 4); rect(-3, -0.9, 3, 0.9, col); cx.restore(); } } }
        else { ell(0, c, 7, 5, col); }
        if (MODE_WORD[m]) { const wy = c + WORD.dy; rect(-WORD.w / 2, wy - WORD.h / 2, WORD.w / 2, wy + WORD.h / 2, SC.knob); rect(-WORD.w / 2 + 2, wy - WORD.h / 2 + 2, WORD.w / 2 - 2, wy + WORD.h / 2 - 2, "#2a3a58");
          cx.save(); cx.translate(0, wy); cx.scale(1, -1); cx.fillStyle = col; cx.font = "bold " + Math.round(30 * WORD.s) + "px system-ui"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(MODE_WORD[m], 0, 0); cx.restore(); } };
      const wallYh = (x0, x1, y, h0, h1, col) => poly([[x0 - ZS * h0, y + ZC * h0], [x1 - ZS * h0, y + ZC * h0], [x1 - ZS * h1, y + ZC * h1], [x0 - ZS * h1, y + ZC * h1]], col);
      const wallXh = (x, y0, y1, h0, h1, col) => poly([[x - ZS * h0, y0 + ZC * h0], [x - ZS * h0, y1 + ZC * h0], [x - ZS * h1, y1 + ZC * h1], [x - ZS * h1, y0 + ZC * h1]], col);
      for (const r of runs) { const a = r.c0 * B, b = (r.c1 + 1) * B, lo = (r.f + 1) * B, hi = r.r * B, deadly = r.s.mode !== "ball";
        for (const [side, e, d] of [["bot", lo, -1], ["top", hi, 1]]) for (const [sa, sb, ca, cb] of L.fence(r, side)) { const ee = e + d * 4;   // not where the ship's walls close a pocket off (lanes().fence)
          if (deadly) { rect(sa, d < 0 ? e : e - 6, sb, d < 0 ? e + 6 : e, "rgba(224,35,78,.22)"); rect(sa, d < 0 ? e : e - 1.5, sb, d < 0 ? e + 1.5 : e, SC.rail); }   // a red edge where touching kills
          DL.push([ee, () => { for (const px of fencePosts(sa, sb, ca, cb)) upr(px, ee, () => { rect(-1.5, 0, 1.5, 16, SC.knob); rect(-2.5, 14.5, 2.5, 17.5, SC.knob); });   // a two-rail fence just outside the lane
            for (const h of [7, 14]) rz(sa, ee - 1, sb, ee + 1, h, SC.fence); }]); } }
      // the play
      const dcell = new Set(); for (const o of level.objects) if (o.id === 1755 && o.x > xa - 60 && o.x < xb + 60) dcell.add(Math.floor(o.x / B) + "," + Math.floor(o.y / B));
      const hasD = (c, r) => dcell.has(c + "," + r);
      // the wave: the bank edges glow red where they kill, blue where a slide tile lets it slide (as the 3D sketch)
      for (const r of runs) if (r.s.mode === "wave") for (let c = r.c0; c <= r.c1; c++) { const a = c * B, b = a + B, lo = (r.f + 1) * B, hi = r.r * B;
        if (hasD(c, r.f) || hasD(c, r.f + 1)) { rect(a, lo, b, lo + 8, SC.slide); rect(a, lo + 6, b, lo + 8, SC.slideTop); }
        if (hasD(c, r.r) || hasD(c, r.r - 1)) { rect(a, hi - 8, b, hi, SC.slide); rect(a, hi - 8, b, hi - 6, SC.slideTop); } }
      const hz = [], solids = [], other = [];
      for (const o of level.objects) { if (o.x < xa - 60 || o.x > xb + 60) continue; const d = GD.objInfo(o.id); if (!d) continue;
        if (d.kind === "hazard") hz.push(o); else if (d.kind === "solid" || d.kind === "slope") solids.push(o); else if (d.kind !== "decoration" && d.kind !== "trigger") other.push([o, d]); }
      for (const o of solids) { const c = Math.floor(o.x / B), r = Math.floor(o.y / B), s = sectionAt(cache.all, o.x); if (L.bank.has(c + "," + r)) continue;
        const x0 = o.x - 15, x1 = o.x + 15, y0 = o.y - 15, y1 = o.y + 15;
        if (s.view === "top" && s.mode !== "ball") {   // a red crash fence box on the block's hitbox: its footprint on the snow, see-through walls
          // raised on legs (LEG) up to HW, straight up the screen, a see-through net on top, shaded side faces, rails on the open edges,
          // posts at every corner down to the snow; blue where it slides (Evgeni 2026-12-04: "no sides, and the front have no legs")
          const HW = 14, LEG = 4, upO = !L.solid.has(c + "," + (r + 1)), dnO = !L.solid.has(c + "," + (r - 1)), lO = !L.solid.has((c - 1) + "," + r), rO = !L.solid.has((c + 1) + "," + r);
          const slU = s.mode === "ship" || hasD(c, r + 1), slD = s.mode === "ship" || hasD(c, r - 1);
          DL.push([o.y, () => {
          rect(x0, y0, x1, y1, "rgba(122,16,32,.16)");   // footprint
          if (upO) { wallYh(x0, x1, y1, LEG, HW, "rgba(122,16,32,.14)"); for (const qx of [-1, 1]) upr(o.x + qx * 15, y1, () => rect(-2, 0, 2, HW + 1, SC.post)); }   // the back wall, behind the net
          if (rO) wallXh(x1, y0, y1, LEG, HW, "rgba(122,16,32,.3)");   // the far side (mostly under the net)
          rz(x0, y0, x1, y1, HW, "rgba(255,220,228,.4)");   // the raised top: a see-through net
          cx.strokeStyle = "rgba(224,35,78,.4)"; cx.lineWidth = 1; cx.beginPath(); for (const q of [-7.5, 0, 7.5]) { cx.moveTo(o.x + q - ZS * HW, y0 + ZC * HW); cx.lineTo(o.x + q - ZS * HW, y1 + ZC * HW); cx.moveTo(x0 - ZS * HW, o.y + q + ZC * HW); cx.lineTo(x1 - ZS * HW, o.y + q + ZC * HW); } cx.stroke();
          if (lO) { wallXh(x0, y0, y1, LEG, HW, "rgba(122,16,32,.55)");   // the near side: a shaded face
            for (const yy of [y0, y1]) upr(x0, yy, () => rect(-1.5, 0, 1.5, HW + 1, SC.post)); }
          if (dnO) { wallYh(x0, x1, y0, LEG, HW, slD ? "rgba(67,180,255,.45)" : "rgba(224,35,78,.45)");   // the front wall, on legs
            cx.strokeStyle = "rgba(255,255,255,.5)"; cx.lineWidth = 1.2; cx.beginPath(); for (const q of [-7.5, 0, 7.5]) { cx.moveTo(o.x + q - ZS * LEG, y0 + ZC * LEG); cx.lineTo(o.x + q - ZS * HW, y0 + ZC * HW); } cx.moveTo(x0 - ZS * (HW + LEG) / 2, y0 + ZC * (HW + LEG) / 2); cx.lineTo(x1 - ZS * (HW + LEG) / 2, y0 + ZC * (HW + LEG) / 2); cx.stroke(); }
          if (upO) { rz(x0, y1 - 2, x1, y1 + 2, HW, slU ? SC.slide : SC.rail); rz(x0, y1 - 0.6, x1, y1 + 0.6, HW, slU ? "#ffffff" : SC.railHi); }
          if (dnO) { rz(x0, y0 - 2, x1, y0 + 2, HW, slD ? SC.slide : SC.rail); rz(x0, y0 - 0.6, x1, y0 + 0.6, HW, slD ? "#ffffff" : SC.railHi); }
          if (lO) rz(x0 - 1.5, y0, x0 + 1.5, y1, HW, SC.rail); if (rO) rz(x1 - 1.5, y0, x1 + 1.5, y1, HW, SC.rail);
          if (dnO) for (const qx of [-1, 1]) if (qx < 0 ? (lO || c % 2 === 0) : (rO || c % 2 === 1)) upr(o.x + qx * 15, y0, () => rect(-2, 0, 2, HW + 1, SC.post)); }]); }   // front legs, snow to top
        else DL.push([o.y, () => {   // ball: a fence standing on the block's open edges, the field's own snow under it (no grey fill: "doesnt match the field")
          if (!L.solid.has(c + "," + (r + 1))) for (const h of [4, 11]) rz(x0, y1 - 1, x1, y1 + 1, h, SC.fence);
          if (!L.solid.has(c + "," + (r - 1))) for (const h of [4, 11]) rz(x0, y0 - 1, x1, y0 + 1, h, SC.fence);
          if (c % 2 === 0) for (const yy of [y0, y1]) upr(x0, yy, () => rect(-1.5, 0, 1.5, 13, SC.knob)); }]); }
      if (!cache.stk) cache.stk = gateStacks(level.objects, o => isGate(GD, o));
      for (const [o, d] of other) { const nm = d.name || "", st = cache.stk.get(o) || { i: 0, n: 1, lead: true }, col = d.color || (MODES[o.id] ? MCOL[MODES[o.id]] : o.id === 10 ? "#43b4ff" : o.id === 11 ? "#ffd23d" : "#b48cff");
        if (isGate(GD, o)) { const sc = o.props && +o.props[32] || 1, c = Math.floor(o.x / B), rn = L.runs.find(q => c >= q.c0 && c <= q.c1), lo = rn ? (rn.f + 1) * B + 6 : o.y - 40 * sc, hi = rn ? rn.r * B - 6 : o.y + 40 * sc, [ya, yb] = gateSpan(Object.assign({ c }, st), rn, o.y, R ? routeYAt(R.xs, R.ys, o.x) : null, GD.objInfo(o.id).kind === "speed" ? (L.wall || (L.wall = wallOf(GD, level))) : L.solid, GD.objInfo(o.id).kind === "speed");   // a stack of copies: one gate over all   // the gate spans the portal, inside the lane
          const HG = 26; if (!st.lead) { DL.push([ya - 0.5, () => upr(o.x, (ya + yb) / 2, () => { cx.translate(signX(st.i, st.n), 0); modeSign(gateSign(GD, o), col, HG); })]); continue; }
          rect(o.x - 3, ya, o.x + 3, yb, col);   // its foot line on the snow, a see-through panel standing up the screen to a crossbar, two upright pillars
          DL.push([yb, () => upr(o.x, yb, () => { rect(-5, 0, 5, HG + 4, SC.knob); rect(-5, HG + 4, 5, HG + 8, col); })]);   // the far pillar
          DL.push([(ya + yb) / 2, () => { cx.globalAlpha = 0.25; wallX(o.x, ya, yb, HG, col); cx.globalAlpha = 1;
            rz(o.x - 4, ya, o.x + 4, yb, HG, col); rz(o.x - 4, ya, o.x + 4, yb, HG - 4, "rgba(0,0,0,.25)"); rz(o.x - 1, ya, o.x + 1, yb, HG, "rgba(255,255,255,.7)"); }]);   // the panel and crossbar
          DL.push([ya - 0.5, () => upr(o.x, (ya + yb) / 2, () => { cx.translate(signX(st.i, st.n), 0); modeSign(gateSign(GD, o), col, HG); })]);   // the mode's sign over the gate
          DL.push([ya, () => upr(o.x, ya, () => { rect(-5, 0, 5, HG + 4, SC.knob); rect(-5, HG + 4, 5, HG + 8, col); rect(-5, HG + 6.5, 5, HG + 8, "rgba(255,255,255,.6)"); })]); }
        else if (/orb/.test(nm)) { const oc = o.id === 84 ? "#19d3c5" : "#ffd23d";   // an orb: a pole of its colour standing up the screen, a ring at its foot
          const od = o.id === 84 ? "#0c7870" : "#c48c0a", og = o.id === 84 ? "#a8ece6" : "#fff0c0", kn = "#1d2b44";   // stands out on the snow (Evgeni 2026-12-04: "they blend a bit"): solid ring, dark core, outlined pole, bigger head with a halo (snowgd.js builds the same)
          ell(o.x, o.y, 19.8, 9.9, oc); ell(o.x, o.y, 12, 6, od);
          DL.push([o.y, () => upr(o.x, o.y, () => { rect(-3.5, 0, 3.5, 40, kn); rect(-2.25, 0.5, 2.25, 39.5, oc); rect(-1.4, 1, -0.2, 39, "#ffffff"); ell(0, 42, 11.5, 11.5, og); ell(0, 42, 8.5, 8.5, kn); ell(0, 42, 7, 7, oc); ell(-2, 44, 2, 2, "#ffffff"); })]); }
        else if (/pad/.test(nm)) rect(o.x - 13, o.y - 13, o.x + 13, o.y - 8, "#ffd23d"); }
      // the start board: 3 2 1 GO with its lamps (countPlan; snowgd.js builds the same)
      if (R) { if (!cache.board) { const at = boardAt(level.objects, L); cache.board = at ? Object.assign(at, { cp: countPlan(at.gx, R.xs) }) : -1; }
        const bd = cache.board, t = f.t || 0; if (bd !== -1 && Math.abs(bd.x - camX) < 700) DL.push([bd.y, () => {
          for (const q of boardPlaced(ZS, ZC)) { if (q.lit != null && !lampOn(bd.cp, q.lit, t)) continue; const col = BOARD_COL[q.c], x = bd.x + q.dx, y = bd.y + q.dy;
            if (q.up) upr(x, y, () => rect(-q.w / 2, -q.h / 2, q.w / 2, q.h / 2, col)); else if (q.t === "r") rect(x - q.w / 2, y - q.h / 2, x + q.w / 2, y + q.h / 2, col); else upr(x, y, () => ell(0, 0, q.w / 2, q.h / 2, col)); }
          const tx = boardText(bd.cp, t); if (tx) { cx.save(); cx.translate(bd.x - ZS * BOARD_TXT.y, bd.y + ZC * BOARD_TXT.y); cx.scale(1, -1); cx.fillStyle = tx === "GO" ? BOARD_COL.green : BOARD_COL.text; cx.font = "bold " + Math.round(30 * BOARD_TXT.s) + "px system-ui"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(tx, 0, 0); cx.restore(); } }]); }
      // spikes as thin walls (hazRuns; tools/snowgd.js builds the same): the run's spine in its style, single spikes flag poles
      if (!cache.hzr) { const all = level.objects.filter(o => { const d = GD.objInfo(o.id); return d && d.kind === "hazard"; }), rc = new Set();
        if (R) for (let i = 0; i < R.xs.length; i++) rc.add(Math.floor(R.xs[i] / B) + "," + Math.floor(R.ys[i] / B));
        cache.hzr = { all, r: hazRuns(all.map(o => ({ x: o.x, y: o.y, mode: sectionAt(cache.all, o.x).mode })), R ? rc : null, "mix") }; }
      const flagPole = (x, y, pen) => { ell(x, y, 13, 6.5, SC.ring); ell(x, y, 8.5, 4.2, SC.ringIn);   // a solid red ring with a dark core on the snow
        DL.push([y, () => upr(x, y, () => { for (let q = 0; q < 5; q++) rect(-1.8, q * 7, 1.8, q * 7 + 7, q % 2 ? SC.white : SC.red);   // a slim banded pole straight up the screen
          if (pen) { cx.save(); cx.translate(9, 29.5); cx.rotate(-windAngle(windGroup(x), f.t || 0) * Math.PI / 180); cx.translate(-9, -29.5); cx.fillStyle = SC.flag; cx.beginPath(); cx.moveTo(1.2, 35); cx.lineTo(19.2, 29.5); cx.lineTo(1.2, 24); cx.fill(); cx.restore(); }   // a pennant flush on the pole, as snowgd.js builds it
          ell(0, 36, 2.6, 2.6, SC.knob); })]); };
      const hbar = (A, Bq, h, w, col) => { cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath(); cx.moveTo(A.x - ZS * h, A.y + ZC * h); cx.lineTo(Bq.x - ZS * h, Bq.y + ZC * h); cx.stroke(); };
      for (const run of cache.hzr.r.runs) { const HS = run.style, P = run.pts; if (P[P.length - 1].x < xa - 60 || P[0].x > xb + 60) continue;
        if (HS === "flags") { for (const k of run.m) flagPole(cache.hzr.all[k].x, cache.hzr.all[k].y, true); continue; }
        for (const [A, Bq] of run.segs) { DL.push([Math.max(A.y, Bq.y) - 0.1, () => {
          if (HS === "rope") { hbar(A, Bq, 26, 2.4, SC.tape); hbar(A, Bq, 14, 1.6, SC.band); }
          else if (HS === "cones") hbar(A, Bq, 9, 2.2, SC.tape);
          else { if (Math.abs(Bq.y - A.y) > 1.5 * Math.abs(Bq.x - A.x)) { // across the lane: a side face and a cap, so it stands (snowgd.js builds the same)
              // an upright panel: foot on the ground line, top the same line raised (Evgeni's sketch, 2026-12-04); bands as snowgd.js stacks them
              const up = (q, h) => [q.x - ZS * h, q.y + ZC * h], band = (h0, h1, col) => { cx.fillStyle = col; cx.beginPath(); cx.moveTo(...up(A, h0)); cx.lineTo(...up(Bq, h0)); cx.lineTo(...up(Bq, h1)); cx.lineTo(...up(A, h1)); cx.fill(); };
              band(0, BOARD_H, SC.board); band(0, 2.5, SC.dark); band(7, 10, SC.white); band(BOARD_H - 1.5, BOARD_H, SC.railHi); }
            else { hbar(A, Bq, 7, 12, SC.board); hbar(A, Bq, 9, 2, SC.white); } } }]); }
        run.posts.forEach((q, i) => { const x = q.x, y = q.y;
          if (HS === "cones") { ell(x + 5, y - 1, 5.4, 2.1, SC.shade); DL.push([y, () => upr(x, y, () => { ell(0, 0, 5.5, 1.8, SC.cone); for (const [h0, cl, cr] of [[0, SC.cone, SC.coneDk], [10, SC.band, SC.bandDk], [16, SC.cone, SC.coneDk]]) { const bw = 11 * (27 - h0) / 27;   // a smooth cone, the band on its slope, its right half shaded, as snowgd.js builds it in GD
            cx.fillStyle = cl; cx.beginPath(); cx.moveTo(-bw, h0); cx.lineTo(0, h0); cx.lineTo(0, 27); cx.closePath(); cx.fill(); cx.fillStyle = cr; cx.beginPath(); cx.moveTo(0, h0); cx.lineTo(bw, h0); cx.lineTo(0, 27); cx.closePath(); cx.fill(); } })]); }
          else if (HS === "boards") { rect(x - 13.5, y - 4.5, x + 13.5, y + 4.5, SC.ringIn); DL.push([y, () => upr(x, y, () => rect(-6, 0, 6, 14, SC.board))]); }
          else flagPole(x, y, i === 0 || i === P.length - 1); }); }
      // the crowd on the far bank (crowd() above; tools/snowgd.js builds the same viewers)
      if (!cache.crowd) cache.crowd = crowd(L, level.objects.filter(o => { const d = GD.objInfo(o.id); return MODES[o.id] || (d && /portal/.test(d.name || "")); }).map(o => o.x));
      for (const w of cache.crowd) { if (w.x < xa - 60 || w.x > xb + 60) continue; const parts = crowdParts(w.kind, w.v, w.back);
        const hg = w.kind === "sit" || w.kind === "dog" ? -1 : hopGroup(w.v);
        for (let k = SIDE_N; k >= 1; k--) { const yy = w.y + SIDE_Y, xx = w.x + SIDE_D * k / SIDE_N; DL.push([yy, () => upr(xx, yy, () => { const hy = hopUp(hg, f.t || 0); for (const q of parts) { if (q.g === "tail" || !sideOf(q)) continue; const dy = (q.g === "a" || q.g === "b" ? cheerUp(f.t || 0, q.g) : 0) + hy, col = sideCol(CROWD_COL[q.c]);
          if (q.t === "r") rect(q.x - q.w / 2, q.y + dy - q.h / 2, q.x + q.w / 2, q.y + dy + q.h / 2, col); else ell(q.x, q.y + dy, q.w / 2, q.h / 2, col); } })]); }   // its side
        DL.push([w.y, () => upr(w.x, w.y, () => { const hy = hopUp(hg, f.t || 0); for (const q of parts) { const dy = (q.g === "a" || q.g === "b" ? cheerUp(f.t || 0, q.g) : 0) + hy, col = CROWD_COL[q.c];
          if (q.g === "tail") { cx.save(); cx.translate(q.x, q.y - q.h / 2); cx.rotate(windAngle(windGroup(w.x), (f.t || 0) * 3) * 4 * Math.PI / 180); rect(-q.w / 2, 0, q.w / 2, q.h, col); cx.restore(); continue; }
          if (q.t === "r") rect(q.x - q.w / 2, q.y + dy - q.h / 2, q.x + q.w / 2, q.y + dy + q.h / 2, col); else ell(q.x, q.y + dy, q.w / 2, q.h / 2, col); } })]); }
      if (!cache.trees) cache.trees = trees(L, level.objects.filter(o => { const d = GD.objInfo(o.id); return MODES[o.id] || (d && /portal/.test(d.name || "")); }).map(o => o.x));
      for (const w of cache.trees) { if (w.x < xa - 60 || w.x > xb + 60) continue; const parts = treeParts(w.kind, w.v, w.s);
        DL.push([w.y, () => { for (const q of parts) if (q.c === "shadow") ell(w.x + q.x, w.y + q.y, q.w / 2, q.h / 2, CROWD_COL[q.c]);
          upr(w.x, w.y, () => { for (const q of parts) { if (q.c === "shadow") continue; const col = CROWD_COL[q.c];
            if (q.t === "r") rect(q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2, col); else ell(q.x, q.y, q.w / 2, q.h / 2, col); } }); }]); }   // trees behind the far crowd (trees() above; tools/snowgd.js builds the same)
      // grass and flowers outside the field (flora() above; tools/snowgd.js builds the same)
      if (!cache.flora) cache.flora = flora(L, level.objects.filter(o => { const d = GD.objInfo(o.id); return MODES[o.id] || (d && /portal/.test(d.name || "")); }).map(o => o.x), occOf(GD, level));
      for (const w of cache.flora) { if (w.x < xa - 40 || w.x > xb + 40) continue; const parts = floraParts(w.kind, w.v, w.low, w.field);
        const wa = windAngle(windGroup(w.x), f.t || 0);
        DL.push([w.y, () => { for (const q of parts) if (q.gnd) ell(w.x + q.x, w.y + q.y, q.w / 2, q.h / 2, CROWD_COL[q.c]); upr(w.x, w.y, () => { for (const q of parts) { if (q.gnd) continue; const col = CROWD_COL[q.c];
          if (q.t === "r") { cx.save(); cx.translate(q.x, q.y); cx.rotate(-wa * FLORA_K * Math.PI / 180); rect(-q.w / 2, -q.h / 2, q.w / 2, q.h / 2, col); cx.restore(); }
          else ell(q.x + (q.top ? wa / WIND_A * FLORA_M : 0), q.y, q.w / 2, q.h / 2, col); } }); }]); }
      DL.sort((a, b) => b[0] - a[0]); for (const [, fn] of DL) fn();   // far to near
      // the path (the editor's; GD draws none)
      if (R) { cx.strokeStyle = "rgba(18,184,134,.75)"; cx.lineWidth = 1.6; cx.beginPath(); let on = false; for (let i = 0; i < n; i += 3) { if (R.xs[i] < xa) continue; if (R.xs[i] > xb) break; on ? cx.lineTo(R.xs[i], R.ys[i]) : cx.moveTo(R.xs[i], R.ys[i]); on = true; } cx.stroke();
        for (const d of R.deaths || []) { if (d.x < xa || d.x > xb) continue; cx.strokeStyle = "#e0234e"; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(d.x - 9, d.y - 9); cx.lineTo(d.x + 9, d.y + 9); cx.moveTo(d.x + 9, d.y - 9); cx.lineTo(d.x - 9, d.y + 9); cx.stroke(); } }
      // the skier (tools/snowgd.js: locked to the player, centred on it, skis pointing along the route, the jacket yellow upside down)
      const inGate = false;   // the skier is seen passing the START gate (Evgeni 2026-12-04: "I want to see us passing the gate")
      if ((R || f.x != null) && !inGate) { const S = SKIER, up = f.up != null ? !!f.up : !!(R && R.st && R.st[ti] && R.st[ti][0] < 0), gh = !f.you && R && R.ghost && R.ghost[ti];
        if (R && cache.skiR !== R) { cache.skiR = R; const md = R.xs.map((x, i) => R.modes && R.mode ? R.modes[R.mode[i]] : sectionAt(cache.all, x).mode);
          const k0 = md.findIndex(m => m !== md[0]); cache.ski = skiAngles(R.xs, R.ys).map((a, i) => md[0] === "cube" && (k0 < 0 || i < k0) ? 0 : a);   // flat through the cube run-up (GD: F waits there)
          cache.body = bodyAngles(R.xs, R.ys, md); cache.yaw = bodyYaws(R.xs, R.ys, md); }   // the route's own direction (GD: his presses pick the pair)
        // the same pairs GD shows, cross-faded over SKI_FADE s like GD's alpha triggers (no rotation in between)
        const sk = cache.ski, a1 = R && sk ? sk[ti] : 0; let tc = ti; while (R && sk && tc > 0 && sk[tc - 1] === a1) tc--;
        const a0 = R && sk && tc > 0 ? sk[tc - 1] : a1, fa = Math.min(1, (ti - tc) / (SKI_FADE * 240));
        cx.save(); cx.globalAlpha = gh ? 0.5 : 1; cx.translate(px, py); cx.scale(S, S); cx.translate(0, -3);   // the skis on the player's spot (the route), the body standing up from there
        const pair = (deg, al) => { if (al <= 0.01) return; cx.save(); cx.globalAlpha *= al; cx.translate(0, 2); cx.rotate(deg * Math.PI / 180); for (const q of skiCentred()) rect(q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2, SKIER_COL[q.c] || SC[q.c]); cx.restore(); };
        pair(a0, 1 - fa); pair(a1, fa); if (R && cache.body) { const bd = cache.body, b1 = bd[ti]; let tb = ti; while (tb > 0 && bd[tb - 1] === b1) tb--;
          const b0 = tb > 0 ? bd[tb - 1] : b1, u = Math.min(1, (ti - tb) / (BODY_EASE * 240)), ag = (b0 + (b1 - b0) * u * u * (3 - 2 * u)) * Math.PI / 180;
          cx.translate(0, 2); cx.rotate(ag); cx.translate(0, -2); }   // the body turns a third of the run's pattern, eased (tools/snowgd.js)
        cx.rotate(TH); const shipNow = R && R.modes && R.mode && R.modes[R.mode[ti]] === "ship"; cx.scale(1, 1);   // one body width (tools/snowgd.js show: no squeeze)   // the ship: the body keeps its width (tools/snowgd.js)   // the body stands straight up the screen, narrower as it turns
        const mode = sectionAt(cache.all, px).mode, jc = up ? SC.yellow : SC.blue;
        for (const q of skierParts(R && cache.yaw ? cache.yaw[ti] : 0).concat(iconParts(mode))) { const col = q.c === "jacket" ? jc : SKIER_COL[q.c];
          cx.save(); cx.translate(q.x, q.y); if (q.rot) cx.rotate(-q.rot * Math.PI / 180);
          if (q.t === "r") rect(-q.w / 2, -q.h / 2, q.w / 2, q.h / 2, col); else ell(0, 0, q.w / 2, q.h / 2, col); cx.restore(); }
        cx.restore(); }
      cx.restore();
      cx.fillStyle = "rgba(29,43,68,.7)"; cx.font = "12px system-ui"; cx.fillText("as in GD: 16:9, tilted " + TILT_GD + "°, the camera on the lane", X0 + 10, Y0 + H - 10);
    }
    return { draw };
  }

  // runs of consecutive columns c0..c1 where keep(c): [[a, b], ...]
  // a lane fence's posts: every 2 blocks on the grid, and one at each end of a cut piece
  const fencePosts = (xa, xb, ca, cb) => { const out = []; if (ca) out.push(xa); for (let x = Math.ceil(xa / (2 * B) - 0.001) * 2 * B; x < xb - 0.001; x += 2 * B) if (!(ca && x < xa + 8) && !(cb && x > xb - 8)) out.push(x); if (cb) out.push(xb); return out; };
  const spansOf = (c0, c1, keep) => { const out = []; let a = null; for (let c = c0; c <= c1 + 1; c++) { if (c <= c1 && keep(c)) { if (a == null) a = c; } else if (a != null) { out.push([a, c - 1]); a = null; } } return out; };
  const BOARD_H = 15;
  const OPEN_MIN = 4, OPEN_GAP = 48, OPEN_TALL = 70;   // walled-off strips: columns in a row, a viewer's feet over the wall's cell, room a back-view viewer needs   // a crash board's height (both the editor and tools/snowgd.js)
  const API = { spansOf, fencePosts, BOARD_H, OPEN_MIN, OPEN_GAP, OPEN_TALL, isGate, gateSign, TRACK_STEP, TRACK_GAP, TRACK_CHUNK, TRACK_COL, TRACK_FLAT, trackSegs, hazRuns, HAZ_MIX, occOf, FIELD_P, FIELD_TRY, PATCH_P, NEAR_DY, GATE_HALF, gateSpan, routeYAt, BEAT, boardAt, GO_HOLD, countPlan, BOARD_COL, BOARD_LAMPS, BOARD_TXT, boardParts, boardPlaced, BOARD_STRIP, lampOn, boardText, FLORA_K, FLORA_M, HOP, HOP_UP, HOP_T, hopGroup, hopUp, WIND, WIND_A, windGroup, windAngle, gateStacks, signX, MODE_WORD, WORD, skiAngles, patternAngles, bodyAngles, BODY_K, BODY_EASE, YAWS, YAW_K, yawOf, YAW_FADE, bodyYaws, PAT_W, PAT_HOLD, SKI_ANGLES, SKI_FADE, SHIP_EASE, BODY_SQ, bodySq, SONG_AT, SIDE_D, SIDE_N, SIDE_K, SIDE_Y, SIDE_AREA, sideOf, sideCol, skierParts, skiBoots, skiCentred, SC, iconParts, MODE_ICON, SKIER_COL, ICON_AT, skiMap, skiSegments, flora, floraParts, SKI_STEP, SKI_MAX, crowd, crowdParts, trees, treeParts, TREE_DY, cheerUp, CROWD_COL, CHEER, CHEER_UP, sections, sectionAt, headings, view, gdView, lanes, camAims, camAt, CAM_T0, CAM_STEP, MODES, TILT_GD, AHEAD_GD, SKIER, BODY_W, ZOOM_GD };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.Snow3D = API;
})(typeof window !== "undefined" ? window : this);
