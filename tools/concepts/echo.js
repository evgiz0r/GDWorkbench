#!/usr/bin/env node
// node tools/concepts/echo.js [--vet] [--out levels/lab/x.gdlvl]    -> levels/lab/gdlm_echo_room_lab.gdlvl + .planned.json
//
// Concept "Echo room" (CONCEPTS.md): one room, one screen. The walls turn him round on every bar, and what he does comes back: his own
// past self runs the same way four beats behind him, then a second one two beats behind, then one right at his heels. Every meeting is a rule he makes
// himself: jumped there last time, so run under it now.
// How: the walls are rotate gameplay triggers (2900, reverse), his place along the room is a matter of time only, so an echo's sideways
// part is a chain of timed moves; its height is GD's own "follow player y" (1814) with a delay: it copies what he REALLY did, not the plan.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), CK = require("../conceptkit.js"), { O, HIDE } = BP, { mix, rng } = CK;
const SONG = CK.songAt("743197", 32), BASE = "levels/lab/gdlm_echo_room_lab.gdlvl", per = SONG.period, TK = b => Math.round((SONG.t0 + b * per) * 240), V = 311.58 / 240;
const F = 600, H = 210, XR = 15 + V * (TK(4) - 12), XL = XR - V * 383, LAPS = "ddddduuddddd", OUT = XR + 960;   // floor, height, the walls' turning places, gravity after each turn
// GD remembers his height for 1.99 s (measured 2026-12-23), so no echo may be more than about 4.5 beats behind him, trail included
const ECHO = [{ d: 4, from: 4 }, { d: 2, from: 22, to: 37 }, { d: 1, from: 38 }].map(e => ({ ...e, U: e.to ? TK(e.to) : Infinity, D: Math.round(e.d * per * 240), T: TK(e.from) }));   // beats behind him, beat it steps out of the wall, beat it is gone again
const D = 18, ROOM = 33, SAW = 11;   // presses may come D ticks early or late; how near a meeting may come (a saw of 11 and half of him = 26)
const copy = s => ({ ...s, used: (s.used || []).slice() }), cx = (XL + XR) / 2, cy = F + H / 2;

function room() {
  const turns = LAPS.split("").map((g, k) => { const left = k % 2 === 0; return O(2900, left ? XR : XL, cy, { 166: g === "d" ? "2" : "1", 167: left ? "3" : "4", 170: String(k ? 40 + k : 0), 171: "1", 173: String(k === LAPS.length - 1 ? 0 : 41 + k), 36: "1" }, { flipX: left }); });
  return [...BP.strip(-300, OUT + 60, F, 1), ...BP.strip(-300, XR + 62, F + H, -1), ...turns];
}
// the presses, found by trying them on half beats: every branch is flown three ways (on time, all early, all late) and each of those must
// pass each echo of each of those
function play(keep = 200) {
  const P = BP.plan({ GD, period: per, t0: SONG.t0, y: F + 15, speed: "1x", mode: "cube", name: "echo room" }); P.put(...room());
  const w = P.world(), at = s => GD.worldXY(s), bEnd = 4 * LAPS.length + 4.5, X = [], s0 = P.copy();
  { const s = P.copy(), E = TK(bEnd + 3); while (s.tick <= E && !s.dead) { X[s.tick] = at(s)[0]; GD.step(w, s, { press: false, held: false }); } }
  while (s0.tick < TK(2) - D) GD.step(w, s0, { press: false, held: false });
  const past = (n, t, i) => { while (n && t < n.t0) n = n.prev; return n && n.ys ? n.ys[i][t - n.t0] : F + 15; };
  let beam = [{ b: 2, t0: 0, prev: null, ys: null, vs: [s0, s0, s0], sc: 0, pr: [], meet: [] }];
  for (let b = 2; b < bEnd; b += 0.5) { const T = TK(b), A = T - D, Z = TK(b + 0.5) - D, nx = [];
    for (const n of beam) for (const press of b < 4 * LAPS.length + 3 ? [false, true] : [false]) { const m = { b: b + 0.5, t0: A, prev: n, ys: [[], [], []], vs: [], sc: n.sc, pr: press ? n.pr.concat(b) : n.pr, meet: n.meet }; let ok = true;
      for (let i = 0; i < 3 && ok; i++) { const s = copy(n.vs[i]), pt = T + [0, -D, D][i]; while (ok && s.tick < Z) { const t = s.tick, p = press && t === pt; if (p && !s.grounded) ok = false; m.ys[i].push(at(s)[1]); GD.step(w, s, { press: p, held: press && t >= pt && t < pt + 10 }); if (s.dead) ok = false; } m.vs.push(s); }
      if (ok) for (const e of ECHO) for (let t = Math.max(A, e.T); t < Math.min(Z, e.U) && ok; t++) { const dx = Math.abs(X[t] - X[t - e.D]); if (dx > ROOM) continue;
        for (let i = 0; i < 3 && ok; i++) for (let j = 0; j < 3; j++) if (Math.hypot(dx, m.ys[i][t - A] - past(m, t - e.D, j)) < ROOM) { ok = false; break; }
        if (ok && dx < 1.4) m.meet = m.meet.concat({ t: t / 240, x: X[t], y: m.ys[0][t - A], e: past(m, t - e.D, 0), d: e.d }); }
      if (!ok) continue; const l = m.pr, gap = l.length > 1 ? l[l.length - 1] - l[l.length - 2] : 2; if (press && (b % 4 === 3.5 || (b % 4 === 3 && LAPS[(b - 7) / 4] !== LAPS[(b - 3) / 4]))) m.sc -= 6; if (press) m.sc += gap < 1 ? -8 : gap === 1 ? 1.4 : gap === 1.5 ? 2.2 : gap === 2 ? 1.6 : gap > 3 ? 0 : 1.3;
      if (m.b % 4 === 0 && m.b > 8) { const pat = k => m.pr.filter(p => p >= k && p < k + 4).map(p => p - k).join(), a = pat(m.b - 4); for (let k = 4; k < m.b - 4; k += 4) if (pat(k) === a) m.sc -= 1.5; if (!a) m.sc -= 3; }
      m.key = m.pr.filter(p => p > b - 7).join(); nx.push(m); }
    nx.sort((a, b) => b.sc - a.sc); const seen = new Set(); beam = nx.filter(m => !seen.has(m.key) && seen.add(m.key)).slice(0, keep); if (!beam.length) throw new Error("echo room: no way on at beat " + b); }
  const best = beam[0], events = best.pr.flatMap(b => [{ tick: TK(b), type: "press" }, { tick: TK(b) + 10, type: "release" }]), s = P.copy(), E = TK(bEnd + 3.5), out = []; let held = false, j = 0; s.tick = s.tick || 0;
  while (s.tick < E && !s.dead) { let p = false; while (j < events.length && events[j].tick <= s.tick) { held = events[j].type === "press"; p = held; j++; } const [x, y] = at(s); out.push({ x, y, grav: s.grav, grounded: s.grounded, mode: s.mode, vy: s.vy }); GD.step(w, s, { press: p, held }); }
  const turns = []; for (let i = 2; i < out.length; i++) if ((out[i].x - out[i - 1].x) * (out[i - 1].x - out[i - 2].x) < 0) turns.push(i - 1);
  return { P, objs: P.objs.slice(), events, path: out, turns, meet: best.meet, presses: best.pr, header: P.header, score: best.sc };
}

// a press no echo asks for gets a pin: a spike that comes up out of the floor (or down from the roof) where that jump is highest, once he
// has gone by there the time before, and sinks again behind him. Nobody presses for nothing.
function pins(k, S) { const T = CK.TPS, out = [], PY = -4000;
  for (const b of S.presses) { const t0 = TK(b); let end = t0 + 20; while (end < S.path.length - 1 && !S.path[end].grounded) end++; if (S.meet.some(m => m.t * T > t0 + 12 && m.t * T < end - 12 && (m.y - m.e) * S.path[t0].grav > 0)) continue;
    let best = null; for (let t = t0 + 22; t < end - 22; t++) { const p = S.path[t], h = (p.y - S.path[t0].y) * p.grav, wall = Math.min(p.x - XL, XR - p.x); if (wall > 44 && (!best || h > best.h)) best = { t, h, x: p.x, s: p.grav }; } if (!best || best.h < 40) { console.log("no pin fits at beat", b); continue; }
    let prev = best.t - 60; while (prev > 0 && Math.abs(S.path[prev].x - best.x) > 34) prev--; const y0 = best.s > 0 ? F : F + H, s = best.s, up = Math.max(prev / T + 0.12, best.t / T - 3 * per), x = Math.round(best.x), g = k.group(), slot = k.hidden();
    const q = O(8, x, PY + s * 15, { ...HIDE, 57: String(g) }, { rot: s > 0 ? 0 : 180 }); q.r = q.rot; out.push(q);
    k.poly([[x - 17, PY], [x + 17, PY], [x + 3, PY + s * 38], [x - 3, PY + s * 38]], "#05060c", "B3", 10, g); k.poly([[x - 13, PY], [x + 13, PY], [x + 1.5, PY + s * 34], [x - 1.5, PY + s * 34]], "#ff3b47", "B3", 11, g); k.poly([[x - 5, PY], [x + 5, PY], [x + 1, PY + s * 22], [x - 1, PY + s * 22]], "#ffe0c8", "B3", 12, g);
    k.rect(x - 20, Math.min(y0, y0 - s * 5), x + 20, Math.max(y0, y0 - s * 5), "#ff3b47", "B2", 25, slot); k.al(best.t / T - 3.4 * per, slot, 1, 0.15); k.al(best.t / T + 0.15, slot, 0, 0.3);
    k.mv(Math.max(0.03, up - 0.1), g, 0, y0 - s * 44 - PY, 0); k.mv(up, g, 0, s * 44, 0.22, 15); k.mv(best.t / T + 0.16, g, 0, -s * 44, 0.2, 14); k.mv(best.t / T + 0.4, g, 0, -(y0 - s * 44 - PY), 0); }
  return out; }

// a clock weight on a rod comes down from the roof where he only has to run: high enough to pass under, too low for someone who holds the
// button and hops along instead (none in the first second: a held start must not hurt)
const WEIGHTS = [4.32, 7.52];
function weights(k, S) { const T = CK.TPS, out = [], PY = 4000;
  for (const t of WEIGHTS) { const x = Math.round(S.path[Math.round(t * T)].x), g = k.group(), Y = F + 44, up = Math.max(0.03, t - 0.75);
    for (const h of [15, 29]) { const q = O(8, x, PY + h, { ...HIDE, 57: String(g) }, { rot: 180 }); q.r = 180; out.push(q); }
    k.poly([[x, PY], [x - 15, PY + 40], [x + 15, PY + 40]], "#05060c", "B3", 10, g); k.poly([[x, PY + 6], [x - 10.5, PY + 37], [x + 10.5, PY + 37]], "#ff3b47", "B3", 11, g); k.poly([[x, PY + 15], [x - 4, PY + 34], [x + 4, PY + 34]], "#ffe0c8", "B3", 12, g);
    k.rect(x - 15, PY + 38, x + 15, PY + 58, "#05060c", "B3", 10, g); k.rect(x - 12, PY + 40, x + 12, PY + 55, "#c98a45", "B3", 11, g); k.rect(x - 12, PY + 51, x + 12, PY + 55, "#f4d9a0", "B3", 12, g); k.rect(x - 2.5, PY + 56, x + 2.5, PY + H + 60, "#8a6a4a", "B3", 9, g);
    const drop = up > 0.1 ? 90 : 0; k.mv(up - 0.02, g, 0, Y + drop - PY, 0); if (drop) k.mv(up, g, 0, -drop, 0.3, 15); k.mv(t + 0.2, g, 0, 120, 0.3, 14); k.mv(t + 0.55, g, 0, PY - Y - 120, 0); }
  return out; }

// an echo: pieces built at (0, 0) of a hidden corner, brought in when it steps out, walked by timed moves, its height GD's follow player y
function ghosts(k, S) {
  const { K } = k, saws = [], T = CK.TPS, PX = -900, PY = F + H / 2, xOf = t => S.path[Math.max(0, Math.min(S.path.length - 1, t))].x;
  const walker = (g, delay, from) => { k.at(0, K.trig(1814, 0, { 51: String(g), 90: "10", 91: (delay / T).toFixed(3), 92: "0", 10: "-1", 105: "0" })); const stops = [from, ...S.turns.map(t => t + delay).filter(t => t > from), S.path.length - 1]; k.mv(from / T, g, xOf(from - delay) - PX, 0, 0);
    for (let i = 1; i < stops.length; i++) { const a = Math.min(stops[i - 1], S.path.length - 1), b = Math.min(stops[i], S.path.length - 1); if (b > a) k.mv(a / T, g, xOf(b - delay) - xOf(a - delay), 0, (b - a) / T, 0); } };
  ECHO.forEach((e, n) => { const mine = [], c = ["#37e0ff", "#ff4fb4", "#ffd23e"][n];
    for (const [lag, s, op] of [[30, 20, 0.16], [20, 24, 0.28], [10, 27, 0.42]]) { const g = k.group(); mine.push(g); k.rect(PX - s / 2, PY - s / 2, PX + s / 2, PY + s / 2, c, "B1", 20, g, { opacity: op }); walker(g, e.D + lag, e.T + lag); }
    const g = k.group(); mine.push(g); const r = (h, col, zo) => k.rect(PX - h, PY - h, PX + h, PY + h, col, "B1", zo, g); r(16.5, "#05060c", 30); r(15, c, 31); r(11.6, "#0a0c18", 32);
    for (const q of [-5, 5]) k.rect(PX + q - 1.9, PY - 4.6, PX + q + 1.9, PY + 4.6, "#ffffff", "B1", 33, g); walker(g, e.D, e.T);
    if (e.to) for (const h of mine) { k.al(e.U / T - 0.25, h, 0, 0.25); k.tog(e.U / T, h, false); }
    saws.push(BP.saw(PX, PY, SAW)); const q = saws[saws.length - 1]; q.props[57] = String(g); });
  return saws;
}

function draw(S) {
  const k = CK.kit({ name: "GDLM Echo room lab", ...SONG, path: S.path, header: S.header, bg: "#0d0a1c", clock: true }), { rect, disk, bar, poly, tri, grad, mv, al, rot } = k, T = CK.TPS, sec = b => SONG.t0 + b * per, R = rng(3), L = XL - 16, Q = XR + 16, TOP = F + H;
  // ---- the back wall in four lights, one after another as the echoes come: lamp gold, night blue, violet, ember
  const ACT = [["#6b3a2e", "#8a4d33", 0], ["#173c5c", "#1f5273", 6], ["#43205f", "#5a2c78", 22], ["#6a1836", "#8b2240", 38]];
  ACT.forEach(([a, b, from], i) => { const g = i ? k.hidden() : null; for (let x = L, j = 0; x < Q - 1; x += (Q - L) / 9, j++) rect(x, F, x + (Q - L) / 9, TOP, j % 2 ? a : mix(a, b, 0.55), "B4", 1 + i * 3, g); rect(L, TOP - 30, Q, TOP, mix(a, "#000000", 0.35), "B4", 2 + i * 3, g); rect(L, F, Q, F + 26, mix(a, "#000000", 0.3), "B4", 2 + i * 3, g); if (i) al(sec(from) - 0.1, g, 1, 0.5); });
  // the clock behind it all, too big for the room; its hand steps on every beat
  const mx = cx + 62, my = cy + 6; { const n = 60, ra = 94; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1.1) / n * 6.2832; bar(mx + ra * Math.cos(a), my + ra * Math.sin(a), mx + ra * Math.cos(b), my + ra * Math.sin(b), 7, "#0f0b20", "B4", 30, null, { opacity: 0.55 }); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, r0 = i % 3 ? 78 : 68; bar(mx + r0 * Math.cos(a), my + r0 * Math.sin(a), mx + 86 * Math.cos(a), my + 86 * Math.sin(a), i % 3 ? 4 : 7, "#f7e6c4", "B4", 31, null, { opacity: 0.3 }); }
    const c = k.group(), h1 = k.group(), h2 = k.group(); put0(k, mx, my, c); rect(mx - 2, my - 18, mx + 2, my + 74, "#f7e6c4", "B4", 33, h1, { opacity: 0.55 }); rect(mx - 4, my - 12, mx + 4, my + 46, "#f7e6c4", "B4", 32, h2, { opacity: 0.4 }); disk(mx, my, 15, 15, "#f7e6c4", "B4", 34);
    for (let b = 0; b < 4 * LAPS.length + 7; b++) { rot(sec(b), h1, 30, 0.16, { centre: c, ease: 18 }); if (b % 4 === 0) rot(sec(b), h2, 30, 0.3, { centre: c, ease: 18 }); } }
  // ---- the building round the room, cut open: masonry, beams, wheels in the walls that turn with the clock
  const M0 = "#141021", M1 = "#221a36", M2 = "#2e2447", EDGE = "#f4d9a0"; rect(L - 420, F - 330, Q + 46, F, M0, "B2", 1); rect(L - 420, TOP, Q + 46, TOP + 330, M0, "B2", 1); rect(L - 420, F, L, TOP, M0, "B2", 1);
  for (const [y0, y1] of [[F - 210, F - 12], [TOP + 12, TOP + 210]]) for (let y = y0, r = 0; y < y1 - 8; y += 22, r++) for (let x = L - 300 + (r % 2) * 26; x < Q - 30; x += 52) if (R() < 0.62) rect(x, y, x + 47, y + 17, R() < 0.3 ? M2 : M1, "B2", 2);
  for (let y = F - 200, r = 0; y < TOP + 200; y += 22, r++) for (let x = L - 300 + (r % 2) * 26; x < L - 60; x += 52) if (R() < 0.55) rect(x, y, Math.min(x + 47, L - 14), y + 17, M1, "B2", 2);
  const wheel = (x, y, r, dir, c) => { const g = k.group(), o = k.group(); put0(k, x, y, o); disk(x, y, r * 2, r * 2, c, "B2", 8, g); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; bar(x + (r - 3) * Math.cos(a), y + (r - 3) * Math.sin(a), x + (r + 9) * Math.cos(a), y + (r + 9) * Math.sin(a), 11, c, "B2", 8, g); } disk(x, y, r * 1.3, r * 1.3, M0, "B2", 9, g); for (let i = 0; i < 3; i++) { const a = i / 3 * 3.1416; bar(x - r * 0.8 * Math.cos(a), y - r * 0.8 * Math.sin(a), x + r * 0.8 * Math.cos(a), y + r * 0.8 * Math.sin(a), 6, c, "B2", 10, g); } disk(x, y, r * 0.5, r * 0.5, c, "B2", 11, g);
    for (let b = 0; b < 4 * LAPS.length + 7; b++) rot(sec(b), g, dir * 22.5, 0.2, { centre: o, ease: 18 }); };
  wheel(L + 96, F - 58, 34, 1, "#c98a45"); wheel(L + 163, F - 82, 24, -1, "#9a6638"); wheel(Q - 120, TOP + 60, 36, -1, "#c98a45"); wheel(Q - 48, TOP + 78, 25, 1, "#9a6638"); wheel(L - 50, cy + 40, 26, 1, "#9a6638");
  // the floor and the roof he runs on: thick beams with one bright edge
  for (const s of [1, -1]) { const y = s > 0 ? F : TOP, z = (a, b) => [Math.min(y - s * a, y - s * b), Math.max(y - s * a, y - s * b)], w = (a, b, c, zo, x0 = L - 420, x1 = s > 0 ? OUT + 700 : Q + 46) => { const [p, q] = z(a, b); rect(x0, p, x1, q, c, "B2", zo); }; w(0, 13, "#3b2a3f", 20); w(0, 4, EDGE, 21); w(13, 16, "#0a0714", 21); for (let x = L - 100; x < Q; x += 62) rect(x, z(4, 13)[0], x + 3, z(4, 13)[1], "#1a1126", "B2", 22); }
  // ---- the walls: a sprung panel each, pushed in when he bounces off; its lamp says where his feet go next (down = floor, up = roof)
  const panel = (x, s) => { const g = k.group(); rect(x, F + 4, x + s * 12, TOP - 4, "#1a1230", "B1", 1, g); rect(x + s * 1, F + 8, x + s * 6, TOP - 8, EDGE, "B1", 2, g); for (const y of [F + 40, TOP - 40]) rect(x + s * 12, y - 5, x + s * 34, y + 5, "#8d7a9e", "B1", 1); rect(x + s * 26, F, x + s * 46, TOP, M2, "B1", 0); return g; };
  // built so that x is the face he touches
  const pR = panel(Q, 1), pL = panel(L, -1); S.turns.forEach((t, i) => { const g = i % 2 ? pL : pR, s = i % 2 ? -1 : 1; mv(t / T - 0.03, g, s * 9, 0, 0.05, 15); mv(t / T + 0.03, g, -s * 9, 0, 0.35, 18); });
  LAPS.split("").forEach((g, i) => { if (i && g === LAPS[i - 1]) return; if (!i) return; const x = i % 2 ? L + 24 : Q - 24, s = g === "u" ? 1 : -1, q = k.hidden(), t0 = sec(4 + 4 * i); for (let j = 0; j < 3; j++) for (const [w, c, zo] of [[13, "#05060c", 40], [7, "#7dff6b", 41]]) for (const e of [-1, 1]) bar(x + e * 13, cy - s * 34 + s * j * 24, x, cy - s * 34 + s * (j * 24 + 13), w, c, "B2", zo, q); al(t0 - 3.2 * per, q, 1, 0.2); al(t0 + 0.05, q, 0, 0.4); });
  // ---- where he took off stays lit until his echo has been there too
  for (const b of S.presses) { const p = S.path[TK(b)], g = k.hidden(), s = p.grav; rect(p.x - 19, p.y - s * 15 - (s > 0 ? 4 : 0), p.x + 19, p.y - s * 15 + (s > 0 ? 0 : 4), "#ffffff", "B2", 24, g); rect(p.x - 13, p.y - s * 15 - (s > 0 ? 0 : 3), p.x + 13, p.y - s * 15 + (s > 0 ? 3 : 0), "#ffffff", "B2", 24, g); al(b * per + SONG.t0, g, 0.9, 0.04); al(b * per + SONG.t0 + 0.1, g, 0.4, 0.5); al((b + 4) * per + SONG.t0, g, 0, 0.35); }
  // ---- the way in and the way out: a door in each wall; past the right one the roofs of the town at dawn
  { rect(XL - 420, F, L - 44, F + 64, "#4a2b28", "B1", 0); }
  const X0 = Q + 46; rect(X0, F, OUT + 700, F + 520, "#ffb27d", "B5", 1); rect(X0, F + 130, OUT + 700, F + 520, "#f58a78", "B5", 2); rect(X0, F + 250, OUT + 700, F + 520, "#b8557c", "B5", 3); disk(XR + 500, F + 96, 150, 150, "#fff0c4", "B5", 4); for (let x = X0; x < OUT + 640; ) { const w = 44 + R() * 60, h = 34 + R() * 70; rect(x, F - 60, x + w, F + h, "#8c4668", "B5", 6); tri(x - 6, x + w + 6, F + h, 20 + R() * 16, "#8c4668", "B5", 6); if (R() < 0.6) rect(x + w * 0.3, F + h * 0.45, x + w * 0.3 + 9, F + h * 0.45 + 13, "#ffd98a", "B5", 7); x += w + 4; }
  return { k, L, Q, X0, pR };
}
const put0 = (k, x, y, g) => k.put(k.K.obj(211, x, y, { groups: [g], props: { 135: "1" } }));

function finish(S, q) { const { k, Q, X0, pR } = q, sec = b => SONG.t0 + b * per, last = 4 * LAPS.length;
  // the right wall slides up out of his way once he is on his last lap; until then masonry hides the town
  const m = k.group(); k.rect(Q + 46, F - 330, Q + 460, F + H + 330, "#141021", "B2", 60, m); k.al(sec(last + 1), m, 0, 1.0); k.mv(sec(last + 1.5), pR, 0, H + 10, 0.8, 2); k.al(sec(last + 2.2), pR, 0, 0.3);
  k.at((S.path.length - 8) / CK.TPS, k.K.trig(3600, 0, {}));
  const out = t => CK.smooth((t - sec(last + 1.8)) / 1.7); k.camera(t => ({ x: Math.min(S.path[S.path.length - 1].x - 10, cx + (k.posAt(t).x + 70 - cx) * out(t)), y: cy }), [[0, 1.0], [sec(21), 0.97, 1.2, 1], [sec(37), 0.94, 1.2, 1], [sec(last + 2.5), 1.05, 1.6, 1]]); }

module.exports = { play, draw, ghosts, SONG };
if (require.main === module) {
  const S = play(); console.log("presses", S.presses.length, "of beats", S.presses.join(" "), "\nmeetings", S.meet.map(m => `${((m.t - SONG.t0) / per).toFixed(1)}:${m.y - m.e > 0 ? "over" : "under"}`).join(" "), "\nseconds", (S.path.length / 240).toFixed(1));
  const q = draw(S), saws = ghosts(q.k, S).concat(pins(q.k, S), weights(q.k, S)); finish(S, q); const i = process.argv.indexOf("--out"), lvl = q.k.save(S.objs.concat(saws), S.events, i > 0 ? process.argv[i + 1] : BASE, { cover: true, tuck: true });
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, lvl.objects, lvl.header, S.events, { t0: SONG.t0, period: per, cap: 32 }); console.log("clears", v.clears, "skips", v.skips.join(" ") || "none", "\nwindows", v.wins.map(q => `${q.b}${q.up ? "up" : ""}:${q.ms}`).join(" ")); }
}
