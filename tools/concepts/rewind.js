#!/usr/bin/env node
// node tools/concepts/rewind.js [--vet] [--out levels/lab/x.gdlvl]    -> levels/lab/gdlm_rewind_lab.gdlvl + .planned.json
//
// Concept "Rewind" (CONCEPTS.md): he runs out along a great bridge while it falls to pieces behind him and the day goes down into night. On
// the last tower stands an hourglass. He touches it, it turns over, and time runs backwards: he runs back the way he came, and every stone
// that fell flies up and sits down again in front of his feet, the towers stand up, the sun comes back.
// How: one rotate gameplay trigger (2900) turns him round; he runs at one speed, so at s seconds after the turn he is where he was s seconds
// before it, and every move out has its mirror on the way back (`both`). What he stands on is hidden and never moves; only the drawing falls.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), CK = require("../conceptkit.js"), { O, HIDE } = BP, { mix, rng } = CK;
const TURN = 30, SONG = CK.songAt("592012", 92 - TURN), BASE = "levels/lab/gdlm_rewind_lab.gdlvl", per = SONG.period, TK = b => Math.round((SONG.t0 + b * per) * 240), VT = 311.58 / 240;
const Y0 = 600, X = b => 1.3 + VT * TK(b), XR = X(TURN), D = 12, copy = s => ({ ...s, used: (s.used || []).slice() });
// what is on the way, by the beat he comes past it on the way out: gap, step up / down, spikes, a wide gap with a ring, a pad under a cliff
const WAY = [[4.5, "gap"], [6.5, "spike"], [8.5, "up"], [11, "ring"], [13.5, "spikes"], [15.5, "pad"], [18, "gap"], [20, "down"], [22, "spike"], [24.5, "ring"], [27, "up"], [28.5, "down"]];

// arches he runs under: whoever just keeps the button down and hops along hits the spike that hangs in them
const GATES = [912, 2178, 3133];
function ground() {
  const top = [], obj = [], spikes = [], rings = [], pads = []; let x0 = -330, y = Y0; const cut = (a, b, dy) => { top.push({ x0, x1: a, y }); x0 = b; y += dy; };
  for (const [b, k] of WAY) { const c = X(b);
    if (k === "gap") cut(c - 34, c + 34, 0); else if (k === "up") cut(c - 22, c + 22, 30); else if (k === "down") cut(c - 22, c + 22, -30);
    else if (k === "spike") spikes.push({ x: c, y }); else if (k === "spikes") spikes.push({ x: c - 9, y }, { x: c + 13, y, small: true });
    else if (k === "ring") { rings.push({ x: c, y: y + 66 }); cut(c - 84, c + 84, 0); }
    else if (k === "pad") { pads.push({ x: c - 62, y }); cut(c, c, 90); } }
  top.push({ x0, x1: XR + 420, y });
  for (const p of top) for (let r = 0; r < 4; r++) obj.push(...BP.strip(p.x0, p.x1, p.y - r * 30, 1));
  for (const s of spikes) obj.push(s.small ? O(39, s.x, s.y + 7, HIDE) : O(8, s.x, s.y + 15, HIDE)); // a ring works once, so the way back has rings of its own, switched on at the turn
  for (const s of rings) obj.push(O(36, s.x, s.y, HIDE), O(36, s.x, s.y, { ...HIDE, 57: "4900" })); obj.push(O(1049, 3, Y0 + 400, { 51: "4900", 56: "0", ...HIDE }), O(1049, XR - 60, Y0 + 400, { 51: "4900", 56: "1", ...HIDE })); for (const s of pads) obj.push(O(35, s.x, s.y + 2, HIDE));
  for (let x = -300; x < XR + 400; x += 30) obj.push(O(8, x, Y0 - 215, HIDE));
  const gates = GATES.map(x => ({ x, y: top.find(p => x < p.x1).y })); for (const s of gates) obj.push(O(8, s.x, s.y + 72, HIDE, { flipY: true }));
  return { top, spikes, rings, pads, gates, obj };
}
// the presses, tried on half beats and flown three ways (on time, early, late); there and back on the same stones
function play(keep = 120) {
  const A = ground(), P = BP.plan({ GD, period: per, t0: SONG.t0, y: Y0 + 15, speed: "1x", mode: "cube", name: "rewind" });
  P.put(...A.obj, O(2900, XR, Y0 + 200, { 166: "2", 167: "3", 170: "0", 171: "1", 173: "41", 36: "1", 128: "1", 129: "1" }, { flipX: true }));
  const w = P.world(), at = s => GD.worldXY(s), bEnd = 2 * TURN - 1, s0 = P.copy(); while (s0.tick < TK(2) - D) GD.step(w, s0, { press: false, held: false });
  let beam = [{ vs: [s0, s0, s0], pr: [], sc: 0 }], far = 0;
  for (let b = 2; b < bEnd; b += 0.5) { const T = TK(b), Z = TK(b + 0.5) - D, nx = []; for (const n of beam) for (const press of [false, true]) { const m = { vs: [], pr: press ? n.pr.concat(b) : n.pr, sc: n.sc - (press ? 1 : 0) }; let ok = true;
      for (let i = 0; i < 3 && ok; i++) { const s = copy(n.vs[i]), pt = T + [0, -D, D][i]; while (ok && s.tick < Z) { const p = press && s.tick === pt, air = !s.grounded; GD.step(w, s, { press: p, held: press && s.tick >= pt && s.tick < pt + 12 }); if (s.dead || (p && air && !(s.vy * s.grav > 6))) ok = false; } m.vs.push(s); }
      if (ok) { nx.push(m); far = b; } }
    nx.sort((p, q) => q.sc - p.sc); const seen = new Set(); beam = nx.filter(m => { const k = m.vs.map(s => [s.y.toFixed(0), s.vy.toFixed(1)]).join(); return !seen.has(k) && seen.add(k); }).slice(0, keep); if (!beam.length) throw new Error("rewind: no way on at beat " + b); }
  const pr = beam[0].pr, events = pr.flatMap(b => [{ tick: TK(b), type: "press" }, { tick: TK(b) + 12, type: "release" }]), s = P.copy(), path = []; let held = false, j = 0;
  while (s.tick < TK(bEnd) && !s.dead) { let p = false; while (j < events.length && events[j].tick <= s.tick) { held = events[j].type === "press"; p = held; j++; } const [x, y] = at(s); path.push({ x, y, grav: s.grav, grounded: s.grounded, mode: s.mode, vy: s.vy }); GD.step(w, s, { press: p, held }); }
  return { ...A, objs: P.objs.slice(), events, path, presses: pr, header: P.header, turn: path.reduce((a, p, i) => p.x > path[a].x ? i : a, 0) };
}

function draw(S) {
  const k = CK.kit({ name: "GDLM Rewind lab", ...SONG, path: S.path, header: S.header, bg: "#141a33", clock: true }), { rect, disk, bar, tri, poly, mv, al, rot } = k, sec = b => SONG.t0 + b * per, T = S.turn / 240, END = (S.path.length - 1) / 240, rr = rng(17), INK = "#141225";
  // ---- everything on the way out has its mirror on the way back
  const back = e => ({ 2: 3, 3: 2, 14: 15, 15: 14 })[e] ?? e, fits = t => 2 * T - t < END + 2;
  const both = { mv: (t, g, dx, dy, d, e = 0, s = 0) => { mv(t, g, dx, dy, d, e); if (fits(t + d)) mv(2 * T - t - d - s, g, -dx, -dy, d, back(e)); }, al: (t, g, a, b, d, s = 0) => { al(t, g, b, d); if (fits(t + d)) al(2 * T - t - d - s, g, a, d); }, rot: (t, g, deg, d, q, s = 0) => { rot(t, g, deg, d, q); if (fits(t + d)) rot(2 * T - t - d - s, g, -deg, d, { ...q, ease: back(q.ease || 0) }); } };
  // ---- camera: he looks the way he runs; wide at the turn, when the whole wreck is in sight
  const EARLY = 0.6, lead = t => 92 - 222 * CK.smooth((t - T + 0.35) / 1.5), camX = t => k.posAt(t).x + lead(t), ys = []; { let y = Y0 + 45; for (let t = 0; t < END + 1; t += 1 / 60) { const f = S.path[Math.min(S.path.length - 1, Math.round(t * 240))], g = topAt(S, f.x) + 45; y += (g - y) * 0.03; ys.push(y); } } const camY = t => ys[Math.max(0, Math.min(ys.length - 1, Math.round(t * 60)))];
  k.camera(t => ({ x: camX(t), y: camY(t) }), [[0, 0.95], [sec(9), 0.85, 1.4, 1], [sec(24), 0.8, 2, 1], [sec(TURN) + 0.7, 0.86, 1.6, 1], [sec(46), 0.95, 2, 1]]);
  // ---- depth: a group that keeps `share` of the camera's own way (1 = stands still on the screen)
  const cuts = [0.03, T - 0.35, T, T + 0.4, T + 0.75, T + 1.15, END + 0.5], depth = share => { const g = k.group(); for (let i = 1; i < cuts.length; i++) mv(cuts[i - 1], g, share * (camX(cuts[i]) - camX(cuts[i - 1])), 0, cuts[i] - cuts[i - 1], 0); return g; };
  const sky = depth(1), C0 = camX(0), W = 520, sk = (cols, y0, z, g) => cols.forEach((c, i) => { const h = 760 / cols.length; rect(C0 - W, Y0 + 460 - (i + 1) * h, C0 + W, Y0 + 460 - i * h + 1, c, "B5", z + i, g); });
  const dusk = k.hidden(), night = k.hidden(); sk(["#7cc4e8", "#93d0e9", "#aeddea", "#c9e8e6", "#e2f0dd", "#f4f1d2", "#fbeec6"], 0, 1, sky); sk(["#5d3f7e", "#84497f", "#ad5678", "#d3696b", "#ee855f", "#f9a862", "#ffc873"], 0, 10, [sky, dusk]); sk(["#0b1030", "#10163c", "#161d49", "#1e2556", "#282e63", "#33376f", "#40417a"], 0, 20, [sky, night]);
  both.al(sec(4), dusk, 0, 1, sec(13) - sec(4)); both.al(sec(15), night, 0, 1, sec(24) - sec(15));
  const sun = k.group(); disk(C0 + 130, Y0 + 270, 120, 120, "#fffbe6", "B5", 40, [sky, sun]); both.mv(sec(2), sun, 60, -430, sec(17) - sec(2), 0);
  const stars = k.hidden(), moon = k.group(); for (let i = 0; i < 14; i++) { const x = C0 - 430 + (i + rr() * 0.7) * 64, y = Y0 + 110 + rr() * 300, r = 4 + rr() * 4; rect(x - r, y - 0.8, x + r, y + 0.8, "#f2f0ff", "B5", 41, [sky, stars]); rect(x - 0.8, y - r, x + 0.8, y + r, "#f2f0ff", "B5", 41, [sky, stars]); } both.al(sec(20), stars, 0, 0.9, 1.4);
  disk(C0 - 230, Y0 - 160, 84, 84, "#f3ecd2", "B5", 42, [sky, moon]); disk(C0 - 214, Y0 - 148, 20, 20, "#d9cfae", "B5", 43, [sky, moon]); disk(C0 - 246, Y0 - 176, 13, 13, "#d9cfae", "B5", 43, [sky, moon]); both.mv(sec(16), moon, 40, 440, sec(27) - sec(16), 3);
  // ---- a city behind the bridge: every tower leans over and goes down when he is past it, and stands up again on his way home
  const span = camX(T) - camX(0), city = (share, cols, n, hBase, hVar, wBase, zo, dt) => { const g = depth(share), x0 = C0 - 520, x1 = C0 + span * (1 - share) + 620; for (let i = 0; i < n; i++) { const w = wBase * (0.75 + rr() * 0.5), x = x0 + (i + 0.5) / n * (x1 - x0) + (rr() - 0.5) * 20, h = hBase + rr() * hVar, c = cols[i % cols.length], q = k.group(), o = k.group(), G = [g, q], base = Y0 - 260;
      k.put(k.K.obj(211, x, base, { groups: [g, q, o], props: { 135: "1" } })); rect(x - w / 2, base, x + w / 2, Y0 + h, c, "B4", zo, G); const kind = i % 4, top = Y0 + h, d = mix(c, "#1a1440", 0.22), l = mix(c, "#fff1c9", 0.5);
      rect(x - w / 2, base, x - w / 2 + w * 0.28, top, d, "B4", zo + 1, G); if (kind === 0) { rect(x - w / 2 - 5, top, x + w / 2 + 5, top + 9, c, "B4", zo + 1, G); for (let j = 0; j < 4; j++) rect(x - w / 2 - 5 + j * (w + 10) / 4 + 2, top + 9, x - w / 2 - 5 + j * (w + 10) / 4 + (w + 10) / 8 + 2, top + 19, c, "B4", zo + 1, G); } else if (kind === 1) { rect(x - w * 0.34, top, x + w * 0.34, top + 26, c, "B4", zo + 1, G); rect(x - w * 0.18, top + 26, x + w * 0.18, top + 52, c, "B4", zo + 1, G); rect(x - 2, top + 52, x + 2, top + 84, c, "B4", zo + 1, G); } else if (kind === 2) { disk(x, top, w, w, c, "B4", zo, G); rect(x - 2, top + w / 2, x + 2, top + w / 2 + 22, c, "B4", zo + 1, G); } else { rect(x - w / 2 - 4, top - 34, x + w / 2 + 4, top - 26, l, "B4", zo + 2, G); rect(x - w * 0.3, top, x + w * 0.3, top + 14, d, "B4", zo + 1, G); }
      for (let y = top - 28; y > Y0 - 150; y -= 32) for (let j = 0; j < 3; j++) if (rr() < 0.62) rect(x - w * 0.3 + j * w * 0.26, y - 13, x - w * 0.3 + j * w * 0.26 + w * 0.11, y, l, "B4", zo + 2, G);
      // seen at x on a screen that has moved: the moment it is `dt` left of the middle
      let t = 0; while (t < T && x + share * (camX(t) - C0) > camX(t) - dt) t += 0.05; t += rr() * 0.3; if (t > T - 1.7) continue; const lean = (i % 2 ? 1 : -1) * (14 + rr() * 16); both.rot(t, q, lean, 1.6, { centre: o, ease: 2 }); both.mv(t + 0.35, q, 0, -(h + 330), 1.35, 2); } return g; };
  city(0.72, ["#8fb0c9", "#a3bccb", "#86a5c4"], 15, 60, 110, 62, 5, 40); city(0.5, ["#6f7fa8", "#7d86ad", "#66789f"], 17, 0, 100, 84, 20, 90);
  const shade = k.hidden(); rect(C0 - W, Y0 - 330, C0 + W, Y0 + 460, "#1b1440", "B4", 60, [sky, shade], { opacity: 0.5 }); both.al(sec(12), shade, 0, 1, sec(23) - sec(12));
  // mist in the gorge
  for (const [sh, c, y, zo, n] of [[0.6, "#d9d3e6", -150, 62, 9], [0.3, "#efe6ea", -205, 64, 14]]) { const g = depth(sh), x0 = C0 - 560, x1 = C0 + span * (1 - sh) + 620; rect(x0, Y0 - 420, x1, Y0 + y - 16, c, "B4", zo, g); for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) / n * (x1 - x0); disk(x, Y0 + y - 18, (x1 - x0) / n * 1.35, 60 + rr() * 34, c, "B4", zo, g); } }
  // ---- the bridge, in pieces: each falls half a second after he has left it, and is back half a second before he needs it
  const STONE = ["#d9b78c", "#cfa97e", "#e0c199"], DK = "#8a6257", LIP = "#fff0cf", RED = "#ff3f4e", x0 = -330, ghost = (a, b, y) => { for (let x = a; x < b - 2; x += 18) rect(x, y - 3, Math.min(b, x + 11), y, "#ffffff", "B2", 1, null, { opacity: 0.45 }); rect(a, y - 22, a + 2.4, y, "#ffffff", "B2", 1, null, { opacity: 0.45 }); rect(b - 2.4, y - 22, b, y, "#ffffff", "B2", 1, null, { opacity: 0.45 }); };
  const tAt = x => { let i = S.path.findIndex(p => p.x >= x); return i < 0 ? 1e9 : i / 240; }; let nr = 0;
  const last = S.top.length - 1; S.top.forEach((p, j) => { const L = p.x1 - p.x0, n = Math.max(1, Math.round(L / 118)), w = L / n; if (j < last) ghost(Math.max(p.x0, -330), p.x1, p.y);
    for (let i = 0; i < n; i++) { const a = p.x0 + i * w, b = a + w, m = (a + b) / 2, y = p.y, c = STONE[nr++ % 3], g = k.group(), o = k.group(), G = g, t = tAt(b + 46), keep = j === last || t > T - 1.1 - EARLY / 2; k.put(k.K.obj(211, m, y - 60, { groups: [g, o], props: { 135: "1" } }));
      rect(a, y - 30, b, y, INK, "B1", 10, G); rect(a + (i ? 0 : 2.5), y - 27.5, b - (i === n - 1 ? 2.5 : 0), y - 6, c, "B1", 11, G); rect(a, y - 6, b, y, LIP, "B1", 12, G); for (const q of [0.22, 0.52, 0.8]) rect(a + w * q, y - 27.5, a + w * q + 2.5, y - 6, DK, "B1", 12, G); rect(a + 3, y - 27.5, b - 3, y - 23, mix(c, DK, 0.5), "B1", 12, G);
      const pw = Math.min(44, w * 0.4), pc = mix(c, "#6b4a68", 0.38), pd = mix(c, "#3c2a52", 0.6); for (let r = 0; r < 3; r++) rect(m - pw / 2 - 30 + r * 10, y - 39 - r * 9, m + pw / 2 + 30 - r * 10, y - 29 - r * 9, pc, "B2", 5, G); rect(m - pw / 2, y - 400, m + pw / 2, y - 30, pc, "B2", 5, G); rect(m - pw / 2, y - 400, m - pw / 2 + pw * 0.3, y - 56, pd, "B2", 6, G); for (let q = 0; q < 7; q++) rect(m - pw / 2 + (q % 2 ? pw * 0.34 : pw * 0.55), y - 92 - q * 40, m - pw / 2 + (q % 2 ? pw * 0.7 : pw * 0.95), y - 89 - q * 40, pd, "B2", 6, G);
      if (i % 2 === 1 && w > 80 && !S.spikes.concat(S.rings, S.pads, S.gates).some(q => Math.abs(q.x - (a + 16)) < 46)) { const x = a + 16; rect(x - 2, y, x + 2, y + 50, INK, "B3", 5, G); rect(x - 7, y + 48, x + 7, y + 52, INK, "B3", 5, G); rect(x - 5, y + 52, x + 5, y + 64, "#ffd98a", "B3", 6, G); rect(x - 8, y + 64, x + 8, y + 67, INK, "B3", 5, G); }
      if (!keep) { const e = (nr % 2 ? 1 : -1) * (9 + rr() * 15); both.mv(t, g, 0, -640, 1.05, 2, EARLY); both.rot(t, g, e, 1.05, { centre: o, ease: 2 }, EARLY);
        for (let q = 0; q < 3; q++) { const u = k.hidden(), x = a + rr() * w, s = 5 + rr() * 8, yy = y - 10 - rr() * 24, tq = t + 0.02 + q * 0.09; rect(x - s, yy - s * 0.7, x + s, yy + s * 0.7, q % 2 ? c : pc, "B2", 8, u); both.al(tq, u, 0, 1, 0.02, EARLY); both.mv(tq, u, (rr() - 0.5) * 70, -520, 0.95, 2, EARLY); both.al(tq + 0.96, u, 1, 0, 0.02, EARLY); } }
      p.gs = (p.gs || []).concat([[a, b, g]]); } });
  const on = (x, y) => { const p = S.top.find(q => x >= q.x0 - 1 && x <= q.x1 + 1 && Math.abs(q.y - y) < 2); return p.gs.find(q => x >= q[0] - 0.5 && x <= q[1] + 0.5)[2]; };
  const spike = (x, y, h, hw, g, o) => { const q = o ? { opacity: o } : undefined; if (o) { bar(x - hw, y, x, y + h, 2.2, "#ff9aa2", "B2", 1, null, { opacity: o }); bar(x + hw, y, x, y + h, 2.2, "#ff9aa2", "B2", 1, null, { opacity: o }); return; } tri(x - hw, x + hw, y, h, INK, "B1", 20, g); tri(x - hw + 3, x + hw - 3, y + 1.5, h - 6, RED, "B1", 21, g); tri(x - hw * 0.42, x + hw * 0.42, y + 3, h * 0.45, "#ffd9d2", "B1", 22, g); };
  for (const s of S.spikes) { const g = on(s.x, s.y), h = s.small ? 17 : 32, w = s.small ? 11 : 15; spike(s.x, s.y, h, w, g); spike(s.x, s.y, h, w, null, 0.5); }
  for (const s of S.gates) { const g = on(s.x, s.y), c = "#b98f73"; for (const e of [-1, 1]) { rect(s.x + e * 31 - 6, s.y, s.x + e * 31 + 6, s.y + 90, INK, "B3", 8, g); rect(s.x + e * 31 - 4, s.y, s.x + e * 31 + 4, s.y + 90, c, "B3", 9, g); } rect(s.x - 43, s.y + 86, s.x + 43, s.y + 102, INK, "B1", 19, g); rect(s.x - 40.5, s.y + 88.5, s.x + 40.5, s.y + 96, "#d9b78c", "B1", 20, g); rect(s.x - 40.5, s.y + 96, s.x + 40.5, s.y + 99.5, "#fff0cf", "B1", 20, g);
    tri(s.x - 15, s.x + 15, s.y + 87, -31, INK, "B1", 21, g); tri(s.x - 12, s.x + 12, s.y + 86, -26, "#ff3f4e", "B1", 22, g); tri(s.x - 6, s.x + 6, s.y + 84, -14, "#ffd9d2", "B1", 23, g); for (const e of [-1, 1]) bar(s.x + e * 15, s.y + 87, s.x, s.y + 57, 2.2, "#ff9aa2", "B2", 1, null, { opacity: 0.5 }); }
  for (const s of S.pads) { const g = on(s.x, s.y); rect(s.x - 17, s.y, s.x + 17, s.y + 6, INK, "B1", 20, g); rect(s.x - 14, s.y + 1.5, s.x + 14, s.y + 8, "#ffd23e", "B1", 21, g); rect(s.x - 9, s.y + 6, s.x + 9, s.y + 8, "#fffbe0", "B1", 22, g); }
  // the rings hang on their own; used up on the way out, filled again by the turn
  for (const s of S.rings) { const core = k.group(), t = tAt(s.x) - 0.02, circ = (r, wd, c, zo) => { for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, b = (i + 1.12) / 20 * 6.2832; bar(s.x + r * Math.cos(a), s.y + r * Math.sin(a), s.x + r * Math.cos(b), s.y + r * Math.sin(b), wd, c, "B1", zo); } }; circ(19, 8, INK, 24); circ(19, 4, "#ffd23e", 25); disk(s.x, s.y, 25, 25, "#ffd23e", "B1", 26, core); disk(s.x, s.y, 14, 14, "#fffbe0", "B1", 27, core); al(t, core, 0, 0.18); al(T + 0.1, core, 1, 0.3); al(2 * T - t, core, 0, 0.18); }
  return { k, sec, T, END, both, sky, C0, camX, camY };
}
const topAt = (S, x) => { let y = Y0; for (const p of S.top) if (x >= p.x0) y = p.y; return y; };

function hourglass(S, q) { const { k, sec, T, END, sky, C0 } = q, { rect, bar, tri, mv, al, rot } = k, y0 = S.top[S.top.length - 1].y, cx = XR + 15 + 58, cy = y0 + 104, INK = "#141225", GOLD = "#e9b44c", g = k.group(), o = k.group(); k.put(k.K.obj(211, cx, cy, { groups: [o], props: { 135: "1" } }));
  for (const s of [-1, 1]) { const b = (a, c, col, zo, w) => rect(cx - w, cy + Math.min(s * a, s * c), cx + w, cy + Math.max(s * a, s * c), col, "B2", zo, g); b(84, 100, INK, 30, 60); b(87, 97, GOLD, 31, 57); b(94, 97, "#fff0cf", 32, 57); for (const e of [-1, 1]) { rect(cx + e * 49 - 4, cy + Math.min(0, s * 85), cx + e * 49 + 4, cy + Math.max(0, s * 85), "#8f5a34", "B2", 28, g); } }
  // the glass, and the sand in it: rows, so it can turn as one
  const half = u => 5 + 34 * Math.pow(Math.min(1, u / 60), 0.8); for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const u = i * 6, w = half(u + 3); rect(cx - w, cy + Math.min(s * u, s * (u + 6.4)), cx + w, cy + Math.max(s * u, s * (u + 6.4)), "#cfe9f5", "B2", 24, g, { opacity: 0.34 }); for (const e of [-1, 1]) rect(cx + e * w - 1.7, cy + Math.min(s * u, s * (u + 6.6)), cx + e * w + 1.7, cy + Math.max(s * u, s * (u + 6.6)), "#ffffff", "B2", 26, g); }
  const lower = [], upper = []; for (let i = 0; i < 13; i++) { const u = 82 - i * 6, w = half(u) - 3, a = k.group(); rect(cx - w, cy - u, cx + w, cy - u + 6.4, "#f4a63a", "B2", 25, [g, a]); lower.push(a); }
  // full below when he comes; turned over it is full above and runs again
  rot(T - 0.02, g, 180, 0.62, { centre: o, ease: 18 }); for (const h of [g, o]) { mv(T - 0.02, h, 0, 26, 0.26, 3); mv(T + 0.26, h, 0, -26, 0.3, 2); } lower.slice().reverse().forEach((a, i) => al(T + 1.2 + i * 0.16, a, 0, 0.12));
  // what the turn sends out: a pale front that runs over the wreck, and rings round the glass
  for (let i = 0; i < 3; i++) { const f = k.hidden(); rect(XR - 10 - i * 26, y0 - 420, XR + 2 - i * 26 + (2 - i) * 6, y0 + 420, "#fff6dc", "B3", 40, f, { opacity: 0.5 - i * 0.12 }); al(T, f, 1, 0.05); mv(T, f, -900, 0, 1.0, 3); al(T + 0.55, f, 0, 0.45); }
  // two small arrows in the corner of the picture while time runs backwards, as on a tape player
  { const a = k.hidden(), ride = k.group(), X = q.camX(T) - 262, Y = q.camY(T) + 128, G = [ride, a]; for (let t = T; t < END; t += 0.15) mv(t, ride, q.camX(t + 0.15) - q.camX(t), q.camY(t + 0.15) - q.camY(t), 0.15, 0); for (const e of [0, 20]) for (const [d, c, zo] of [[3, INK, 50], [0, "#ffffff", 51]]) { tri(X + e - d * 1.6, X + e + 18 + d, Y - 10 - d, 0.01, c, "T1", zo, G); poly2(k, [[X + e + 18 + d * 0.7, Y - 11 - d * 1.4], [X + e + 18 + d * 0.7, Y + 11 + d * 1.4], [X + e - d * 1.7, Y]], c, zo, G); } al(T + 0.4, a, 0.9, 0.3); for (let t = T + 1.6; t < END - 1.4; t += 2 * per * 2) { al(t, a, 0.35, 0.35); al(t + 2 * per, a, 0.9, 0.35); } al(END - 0.7, a, 0, 0.4); }
  k.at(END - 0.03, k.K.trig(3600, 0, {})); }
const poly2 = (k, pts, c, zo, g) => k.poly(pts, c, "T1", zo, g);

module.exports = { play, SONG };
if (require.main === module) {
  const S = play(); console.log("presses", S.presses.length, "on beats", S.presses.join(" "), "\nturn tick", S.turn, "of", TK(TURN), "seconds", (S.path.length / 240).toFixed(1)); const q = draw(S); hourglass(S, q); const i = process.argv.indexOf("--out"), lvl = q.k.save(S.objs, S.events, i > 0 ? process.argv[i + 1] : BASE, { cover: true });
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, lvl.objects, lvl.header, S.events, { t0: SONG.t0, period: per, cap: 32 }); console.log("clears", v.clears, "skips", v.skips.join(" ") || "none", "\nwindows", v.wins.map(q => `${q.b}${q.up ? "up" : ""}:${q.ms}`).join(" ")); }
}
