#!/usr/bin/env node
// node tools/readplay.js <level.gdlvl ...> [--every 0.5] [--json] [--spots]
// CAN THE PLAY BE TOLD FROM THE PICTURE BEHIND IT? (Evgeni 2026-12-23 on Canvas Run: "the background is really looking like the structures
// themselves ... it's hard to tell where the gameplay is, whether the red is the gameplay or the blue"; "there are some big things that look
// like orbs in the background sometimes, but they are not"; "a bit too much shapes, like in 33 seconds ... hard to tell which is what".)
// The window round the player (2 blocks behind to 10 ahead, 5 up and down) as the viewer draws it, every half second:
//   LOOKALIKE  share of the background seen whose colour is that of something in front (layers B5-B3 against B2-T4, RGB distance under 55):
//              over 30% the eye cannot tell a block from a picture of one
//   BUSY       share of neighbouring background cells that differ sharply (over 60): over 14% the background is made of shapes
//   ORBLIKE    a round background thing of an orb's size (24-80 units) that stands out from what is behind it, not one of the level's orbs
// Fix: pull the background's colours towards its own ground (tools/gallerylook.js `hush`), give structures a colour of their own.
// Exported: check(file, {every}) -> {n, look, busy, orbs, spots: [{t, kind, v}]}; rules.js "read the play"; test node tests/readplay.js
"use strict";
if (require.main === module) require("./heavy.js").claim();
const path = require("path"), SV = require("./sceneview.js"), { GD } = require("./io.js");
const CELL = 15, LOOK_MAX = 0.3, BUSY_MAX = 0.14, NEAR = 55, SHARP = 60, RUN = 1;   // RUN: a second or more of it is a spot
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
const ROUND = new Set([1764, 1765, 497, 725]);

// one moment: the cells of the window, the topmost thing in each and whether it lies behind the play
function moment(P, t) {
  const st = P.state(t), v = P.view(t, st), W = { x0: v.px - 60, x1: v.px + 300, y0: v.py - 150, y1: v.py + 150 }, nx = Math.round((W.x1 - W.x0) / CELL), ny = Math.round((W.y1 - W.y0) / CELL);
  const sky = st.col[1000] || P.start[1000] || [0, 0, 0], col = Array.from({ length: nx * ny }, () => sky), back = new Uint8Array(nx * ny).fill(1), orbs = [], list = P.inView(t, st, W);
  const real = list.filter(e => (GD.objInfo(e.q.id) || {}).kind === "orb");
  list.sort((a, b) => a.z - b.z || GD.LOOK.zOrder(a.q) - GD.LOOK.zOrder(b.q)).forEach(e => { const k = (GD.objInfo(e.q.id) || {}).kind; if (e.q.props && e.q.props[135] === "1") return; const c = P.colourOf(e.q, st), r = (e.q.rot || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r), behind = e.z < 0 && k !== "solid" && k !== "hazard" && k !== "slope";
    const R = Math.hypot(e.w, e.h), i0 = Math.max(0, Math.floor((e.q.x - R - W.x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((e.q.x + R - W.x0) / CELL)), j0 = Math.max(0, Math.floor((e.q.y - R - W.y0) / CELL)), j1 = Math.min(ny - 1, Math.floor((e.q.y + R - W.y0) / CELL)), disc = ROUND.has(e.q.id), hw = disc && e.q.id === 1764 ? e.w * 8 / 30 : e.w, hh = disc && e.q.id === 1764 ? e.h * 8 / 30 : e.h;
    if (disc && behind && e.a > 0.5 && hw === hh && hw >= 12 && hw <= 40 && !real.some(o => Math.hypot(o.q.x - e.q.x, o.q.y - e.q.y) < 20)) { const i = Math.floor((e.q.x - W.x0) / CELL), j = Math.floor((e.q.y - W.y0) / CELL); if (i >= 0 && j >= 0 && i < nx && j < ny && dist(col[j * nx + i], c) > 70) orbs.push({ x: e.q.x, y: e.q.y, d: hw * 2, i: j * nx + i, c }); }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = W.x0 + (i + 0.5) * CELL - e.q.x, dy = W.y0 + (j + 0.5) * CELL - e.q.y, u = dx * cs - dy * sn, w = dx * sn + dy * cs; if (Math.abs(u) > hw || Math.abs(w) > hh || disc && (u / hw) ** 2 + (w / hh) ** 2 > 1) continue;
      const n = j * nx + i; col[n] = e.a >= 0.99 ? c : col[n].map((q, m) => q * (1 - e.a) + c[m] * e.a); if (e.a > 0.5) back[n] = behind ? 1 : 0; } });
  // the colours in front that take up some room: 6% of the window (a structure, not its ink line)
  const seen = []; let nf = 0; for (let n = 0; n < col.length; n++) if (!back[n]) { nf++; const s = seen.find(q => dist(q.c, col[n]) < 25); if (s) s.n++; else seen.push({ c: col[n], n: 1 }); }
  const big = seen.filter(s => s.n >= Math.max(6, col.length * 0.06)); let nb = 0, like = 0, pairs = 0, sharp = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = j * nx + i; if (!back[n]) continue; nb++; if (big.some(s => dist(s.c, col[n]) < NEAR)) like++; for (const m of [i + 1 < nx ? n + 1 : -1, j + 1 < ny ? n + nx : -1]) if (m >= 0 && back[m]) { pairs++; if (dist(col[m], col[n]) > SHARP) sharp++; } }
  return { t, front: nf / col.length, look: nb > 20 && nf > 20 ? like / nb : 0, busy: pairs ? sharp / pairs : 0, orbs };
}
function check(file, o = {}) {
  const P = o.P || SV.prepare(file), every = o.every || 0.5, M = []; for (let t = 1; t < P.endT - 1; t += every) M.push(moment(P, t));
  const spots = [], runs = (kind, f, max) => { let a = null, w = 0; for (const m of [...M, null]) { const v = m && f(m); if (m && v > max) { if (a == null) { a = m.t; w = 0; } w = Math.max(w, v); } else { if (a != null && (m ? m.t : P.endT) - a >= RUN) spots.push({ t: +a.toFixed(1), to: +(m ? m.t : P.endT).toFixed(1), kind, v: +w.toFixed(2) }); a = null; } } };
  runs("LOOKALIKE", m => m.look, LOOK_MAX); runs("BUSY", m => m.busy, BUSY_MAX);
  const orbs = []; for (const m of M) for (const q of m.orbs) if (!orbs.some(u => Math.hypot(u.x - q.x, u.y - q.y) < 60)) { orbs.push(q); spots.push({ t: m.t, kind: "ORBLIKE", v: Math.round(q.d), x: Math.round(q.x), y: Math.round(q.y) }); }
  return { n: M.length, look: med(M.map(m => m.look)), busy: med(M.map(m => m.busy)), lookShare: M.filter(m => m.look > LOOK_MAX).length / (M.length || 1), orbs: orbs.length, spots: spots.sort((a, b) => a.t - b.t) };
}
const say = q => q.kind === "ORBLIKE" ? `ORBLIKE ${q.t} s: a round thing ${q.v} units wide behind the play at block ${Math.round(q.x / 30)}` : `${q.kind} ${q.t}-${q.to} s: ${Math.round(q.v * 100)}% ${q.kind === "BUSY" ? "of the background is edges between shapes" : "of the background has a structure's colour"}`;
if (require.main === module) {
  const a = process.argv.slice(2), ei = a.indexOf("--every"), every = ei >= 0 ? +a.splice(ei, 2)[1] : 0.5; let bad = 0;
  for (const f of a.filter(x => !x.startsWith("--"))) { const r = check(f, { every }); if (a.includes("--json")) { console.log(JSON.stringify(r)); continue; }
    console.log(`readplay ${path.basename(f)}: background in a structure's colour ${Math.round(r.look * 100)}% (over ${LOOK_MAX * 100}% in ${Math.round(r.lookShare * 100)}% of ${r.n} moments), busy ${Math.round(r.busy * 100)}%, orb-like ${r.orbs}`); for (const q of r.spots) console.log("   " + say(q)); if (r.spots.length) bad = 1; }
  process.exitCode = bad;
}
module.exports = { check, moment, say, LOOK_MAX, BUSY_MAX };
