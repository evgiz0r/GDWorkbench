#!/usr/bin/env node
// node tools/concepts/pinball.js [--vet] [--out levels/lab/x.gdlvl]    -> levels/lab/gdlm_pinball_lab.gdlvl + .planned.json
//
// Concept "Pinball" (CONCEPTS.md): he is the ball, and his click is the flipper button. Along the trough, shot up by the plunger, over the
// bumpers, off the slingshots, past the flippers, up the wire ramp to the upper playfield, and at double speed into the jackpot. The side
// walls throw him back the other way on a new path (mirror turns, lib/foldplan.js). A ball nobody hits rolls off into a kickout hole.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), CK = require("../conceptkit.js"), GL = require("../glyphs.js"), { Fold } = require("../../lib/foldplan.js"), { O, HIDE, saw } = BP;
const LAUNCH = 11, SONG = CK.songAt("1214150", 35 - LAUNCH), BASE = "levels/lab/gdlm_pinball_lab.gdlvl", per = SONG.period, Y0 = 420, B = 30;   // the drums come in as the plunger fires
const TURNS = [13, 21.9, 30.4, 42.6, 55.7, 65.5], END = 80;

function play() {
  const P = BP.plan({ GD, period: per, t0: SONG.t0, y: Y0 + 15, speed: "1x", mode: "cube", name: "pinball" });
  P.grow(P.on(), 400); P.upTo(P.tickOf(1)); P.gate("ball", 2);
  P.ground([
    [4.5, "jump", { y: 4 }], [6, "jump", { y: 0 }], [7.5, "jump", { y: 4 }], [9, "jump", { y: 0 }], [LAUNCH, "up", { y: 28 }],                                                    // the trough and the plunger
    [15.5, "jump"], [16.2, "yellow", { y: 23 }], [18.5, "jump", { y: 28 }], [20, "jump", { y: 23 }], [21.3, "fall", { y: 15 }],                                                  // the bumpers
    [24.3, "jump", { y: 20 }], [25.6, "jump"], [26.2, "blue", { y: 20 }], [27.6, "jump", { y: 15 }], [28.7, "pad"], [29.4, "yellow", { y: 7 }],                                    // the slingshots
    [32.8, "jump", { y: 12 }], [34.2, "jump", { y: 7 }], [35.5, "jump", { y: 12 }], [37, "jump", { y: 7 }], [39.2, "pad"], [40, "dash", { hold: 3, rot: -69, y: 32 }],            // the flippers and the wire ramp
    [45.2, "jump", { y: 37 }], [46.6, "jump", { y: 32 }], [48, "lowpad"], [48.7, "pink", { y: 32 }], [50.6, "jump", { y: 37 }], [52, "jump", { y: 32 }], [54.8, "up", { y: 45 }],  // the drop targets and the kicker
    [57.5, "2x"], [58.7, "jump", { y: 40 }], [60, "jump", { y: 45 }], [61.3, "jump"], [61.9, "yellow", { y: 40 }], [64.2, "jump", { y: 53 }],                                      // multiball
    [67.2, "jump", { y: 48 }], [68.5, "jump", { y: 53 }], [69.8, "jump"], [70.4, "yellow", { y: 48 }], [72.5, "jump", { y: 53 }], [73.8, "jump", { y: 48 }]], END, { base: Y0, tail: 200 });
  P.upTo(P.tickOf(END)); return P;
}

// every place the ball can be: the plan, and each press or release up to 80 ms early or late, followed until two entries on
function reach(P) {
  const w = P.world(), E = P.events, out = P.path.map(p => [p.x, p.y]);
  E.forEach((e, i) => { const tap = e.type === "press" && E[i + 1] && E[i + 1].tick - e.tick <= 14; if (e.type === "release" && i && e.tick - E[i - 1].tick <= 14) return;
    for (const d of [-20, -10, 10, 20]) { const ev = E.map((a, k) => k === i || tap && k === i + 1 ? { ...a, tick: a.tick + d } : a); if (ev.some((a, k) => k && a.tick <= ev[k - 1].tick)) continue; const n = E[i + (tap ? 2 : 1)], till = Math.min(P.path.length, n ? n.tick + 24 : 1e9);
      const r = GD.run(w, ev.filter(a => a.tick < till)); for (let t = e.tick - 21; t < Math.min(till, r.path.length); t++) out.push([r.path[t].x, r.path[t].y]); } });
  return out;
}

const HOLE = 26, LX = -4, RX = 55, BY = -5.4, TY = 57.5;   // the cabinet, in blocks
function layout() {
  const P = play(), F = new Fold(P, TURNS), way = reach(P).map(([x, y]) => [F.x(x), y]), cell = new Map(); for (const p of way) { const k = Math.floor(p[0] / 60) + "," + Math.floor(p[1] / 60); (cell.get(k) || cell.set(k, []).get(k)).push(p); }
  const free = (x, y, r) => { const n = Math.ceil((r + 26) / 60), a = Math.floor(x / 60), b = Math.floor(y / 60); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of cell.get((a + i) + "," + (b + j)) || []) if (Math.hypot(p[0] - x, p[1] - y) < r + 24) return false; return true; };
  const last = P.path[P.path.length - 1], base = F.objects(P.objs).concat(O(1, F.x(last.x), 200, HIDE)), pads = P.pads.map(p => { const k = F.part((p.x0 + p.x1) / 2), a = F.x(p.x0, k), b = F.x(p.x1, k); return { x0: Math.min(a, b), x1: Math.max(a, b), y: p.y, dir: p.dir, k, p }; });
  const clear = (x, y, r) => free(x, y, r) && !pads.some(p => x > p.x0 - r - 6 && x < p.x1 + r + 6 && y > p.y - (p.dir > 0 ? 24 : 0) - r && y < p.y + (p.dir > 0 ? 0 : 24) + r);
  // the drain under the table and the kickout holes: where a ball that was not hit (or held) goes, the first free place takes it
  const holes = [], drain = []; for (let x = -4 * B; x < 53 * B; x += 24) drain.push(saw(x, Y0 - 4.6 * B, 14));
  for (let y = -4; y < 58; y += 1.6) for (const x of [LX - 1, RX + 1]) if (x < 0 || Math.abs(Y0 + y * B - last.y) > 100) drain.push(saw(x * B, Y0 + y * B, 26)); for (let x = LX; x <= RX; x += 1.6) drain.push(saw(x * B, Y0 + (TY + 1) * B, 26));   // and the cabinet round it: no ball leaves the table (but for the hidden player, behind the jackpot hole)
  const fin = [O(1268, 12, 90, { 51: "9901", 63: ((P.path.length - 12) / 240).toFixed(4) }), O(3600, -200, 90, { 57: "9901", 62: "1", 87: "1" })];   // the level ends there, by time
  const objs = () => base.concat(fin, drain, holes.map(h => saw(h.x, h.y, HOLE)));
  const taps = P.events.filter(e => e.type === "press"), stray = [];
  for (const held of [false, true]) taps.forEach((e, i) => { for (let n = 0; n < 6; n++) { const r = GD.run(GD.makeWorld(objs(), P.header), P.events.filter(q => q.tick < e.tick).concat(held ? { tick: e.tick, type: "press" } : [])), nx = taps[i + 2], bad = r.path.length > (nx ? nx.tick : P.path.length) && !(held && P.events[P.events.indexOf(e) + 1].tick - e.tick > 14);
    if (!bad) return; const from = Math.round(e.tick + 0.3 * 240); let hit = null; for (let t = from; t < r.path.length && t < e.tick + 1200; t += 3) { const p = r.path[t], [x, y] = GD.worldXY(p); if (clear(x, y, HOLE)) { hit = { x, y }; break; } }
    if (!hit) { stray.push((held ? "held " : "missed ") + ((e.tick / 240 - P.t0) / per).toFixed(1)); return; } holes.push({ x: Math.round(hit.x), y: Math.round(hit.y) }); } });
  return { P, F, pads, holes, stray, objects: objs(), path: F.path(), header: P.header, events: P.events };
}
// ---- the table: a dark blue playfield with a faint print, chrome rails, white flippers with red rubber, bumpers round the orbs
function draw(L) {
  const { P, F } = L, k = CK.kit({ name: "GDLM Pinball lab", ...SONG, path: L.path, header: L.header, bg: "#0a0c1c", clock: true }), sec = b => SONG.t0 + b * per, X = v => v * B, Y = r => Y0 + r * B, R = CK.rng(7);
  const rect = (x0, y0, x1, y1, ...a) => k.rect(X(x0), Y(y0), X(x1), Y(y1), ...a), bar = (x0, y0, x1, y1, w, ...a) => k.bar(X(x0), Y(y0), X(x1), Y(y1), w * B, ...a), disk = (x, y, w, h, ...a) => k.disk(X(x), Y(y), w * B, (h || w) * B, ...a), poly = (pts, ...a) => k.poly(pts.map(p => [X(p[0]), Y(p[1])]), ...a);
  const FIELD = "#141a3c", PRINT = "#1b2350", PRINT2 = "#222c62", WOOD = "#2b1a22", WOOD2 = "#40262d", CHROME = "#dfe6f5", STEEL = "#7683ad", SHADE = "#465180", WHITE = "#f6f7ff", RED = "#ff3d4d", AMBER = "#ffc23d", CYAN = "#58e6ff", OFF = "#2c3874";
  const place = t => { const p = L.path[Math.max(0, Math.min(L.path.length - 1, Math.round(t * 240)))]; return [p.x / B, (p.y - Y0) / B]; }, hub = (x, y) => { const g = k.group(); k.put(k.K.obj(211, X(x), Y(y), { groups: [g, DARK], props: { 135: "1" } })); return g; }, DARK = k.hidden();
  const word = (x, y, str, h, col, z, zo, g, q = {}) => { for (const o of GL.text(X(x), Y(y), str, { h: h * B, style: "clean", ch: k.C(col), ...q })) { o.props = { ...o.props, 24: undefined, 25: undefined }; k.put(k.K.obj(+o.id, o.x, o.y, { ch: k.C(col), z, zo, sx: +(o.props[128] || o.props[32]), sy: +(o.props[129] || o.props[32]), rot: o.rot, groups: [].concat(g || []) })); } };
  const flash = (t, g, d = 0.35, to = 0) => { k.al(t, g, 1, 0); k.al(t + 0.06, g, to, d); };

  // the cabinet and the field with its print: a planet with a ring, a sunburst, orbit lines

  rect(LX - 24, BY - 18, RX + 24, TY + 24, "#0a0c1c", "B5", -20); rect(LX - 2, BY - 2, RX + 2, TY + 2, WOOD, "B5", -18); rect(LX - 1.7, BY - 1.7, RX + 1.7, TY + 1.7, WOOD2, "B5", -17); rect(LX - 0.6, BY - 0.6, RX + 0.6, TY + 0.6, STEEL, "B5", -16); rect(LX - 0.25, BY - 0.25, RX + 0.25, TY + 0.25, "#0c1029", "B5", -15); rect(LX, BY, RX, TY, FIELD, "B5", -14);
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, b = a + 0.17, r = 60, c = [24.5, 27], clip = (x, y) => { const f = Math.min(1, (x > c[0] ? RX - c[0] : c[0] - LX) / Math.abs(x - c[0]), (y > c[1] ? TY - c[1] : c[1] - BY) / Math.abs(y - c[1])); return [c[0] + (x - c[0]) * f, c[1] + (y - c[1]) * f]; }; poly([c, clip(c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)), clip(c[0] + r * Math.cos(b), c[1] + r * Math.sin(b))], PRINT, "B5", -13); }
  // the table lights turn with the game: blue at the launch, sea green from the wire ramp, violet while three balls run
  for (const [b, f, p1, p2] of [[42, "#0d2b38", "#11394a", "#17495c"], [57.2, "#2b1547", "#391c5c", "#482473"]]) for (const [c, to] of [[FIELD, f], [PRINT, p1], [PRINT2, p2]]) k.tint(sec(b), c, undefined, to, 0.6);
  disk(24.5, 27, 21, 21, PRINT2, "B5", -12); disk(24.5, 27, 18.5, 18.5, FIELD, "B5", -11); disk(24.5, 27, 15, 15, PRINT2, "B5", -10); for (const [y, w] of [[31, 9], [28.5, 13.6], [25, 14], [22.5, 9.4]]) rect(24.5 - w / 2, y - 0.35, 24.5 + w / 2, y + 0.35, PRINT, "B5", -9);
  for (let i = 0; i < 70; i++) { const x = LX + 1 + R() * (RX - LX - 2), y = BY + 1 + R() * (TY - BY - 2), s = 0.1 + R() * 0.14; rect(x - s, y - s, x + s, y + s, "#33407f", "B5", -8); }

  // lights in the field along his way: dark arrows that light as he passes and stay lit
  const cols = [CYAN, CYAN, AMBER, AMBER, "#ff7ad9", "#8dff9c", AMBER];
  for (let b = 4.8; b < END - 5; b += 0.5) { const t = sec(b), i = Math.round(t * 240), p = L.path[i], q = L.path[i + 6]; if (!p || !q || Math.abs(q.y - p.y) < 3) continue; const [x, y] = place(t), a = Math.atan2(q.y - p.y, q.x - p.x), w = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)], chev = (col, zo, g) => { for (const s of [-1, 1]) bar(...w(0.3, 0), ...w(-0.22, s * 0.46), 0.2, col, "B4", zo, g); };
    if (F.turns.some(u => Math.abs(u - b) < 0.45)) continue; chev(OFF, 0); const g = k.hidden(); chev(cols[p.part], 1, g); k.al(t - 0.02, g, 1, 0.05); k.al(t + 0.5, g, 0.45, 0.6); }
  // the trough: PINBALL lights letter by letter as he rolls in
  [..."PINBALL"].forEach((c, i) => { const [x] = place(sec(0.9 + i * 0.5)), g = k.hidden(); rect(x - 0.72, 1.35, x + 0.72, 3.35, "#0f1430", "B4", 2); word(x, 2.35, c, 1.15, OFF, "B4", 3); word(x, 2.35, c, 1.15, AMBER, "B4", 5, g); k.al(sec(0.9 + i * 0.5), g, 1, 0.08); });

  // rails, and a flipper at the end of each where he presses
  const press = P.events.filter(e => e.type === "press"), multi = [0, 0.42, 0.84], twist = (g, c, t, a) => { k.rot(t, g, a, 0.05, { centre: c }); k.rot(t + 0.09, g, -a, 0.14, { centre: c, ease: 2 }); };
  for (const p of L.pads) {
    const s = p.k % 2 ? -1 : 1, d = p.dir, x0 = Math.max(p.x0 / B, LX + 0.2), x1 = Math.min(p.x1 / B, place(sec(75.45))[0] - 1.6), y = (p.y - Y0) / B, end = s > 0 ? x1 : x0, start = s > 0 ? x0 : x1, hit = press.filter(e => { const q = L.path[e.tick]; return q.part === p.k && Math.abs(q.y - p.y - d * 15) < 6 && q.x > p.x0 - 20 && q.x < p.x1 + 20; }), len = Math.min(3.4, Math.abs(end - start) - 0.1), fly = hit.length ? end - s * len : end;
    const box = (a, b, u, v, ...r) => rect(Math.min(a, b), Math.min(y - d * u, y - d * v), Math.max(a, b), Math.max(y - d * u, y - d * v), ...r);
    if (Math.abs(fly - start) > 0.4) { box(start, fly, 0, 0.62, STEEL, "B1", 0); box(start, fly, 0, 0.2, CHROME, "B1", 1); box(start, fly, 0.48, 0.62, SHADE, "B1", 1); for (let x = Math.min(start, fly) + 0.5; x < Math.max(start, fly) - 0.3; x += 2) rect(x - 0.1, y - d * 0.34 - 0.08, x + 0.1, y - d * 0.34 + 0.08, SHADE, "B1", 2); }
    if (!hit.length) continue;
    const px = fly, py = y - d * 0.42, g = k.group(), c = hub(px, py), tip = end - s * 0.24, wedge = (r, q, ...a) => { poly([[px, py + r], [tip, y - d * 0.24 + q], [tip, y - d * 0.24 - q], [px, py - r]], ...a); disk(px, py, 2 * r, 2 * r, ...a); disk(tip, y - d * 0.24, 2 * q, 2 * q, ...a); };
    wedge(0.42, 0.24, RED, "B1", 4, g); wedge(0.29, 0.12, WHITE, "B1", 5, g); disk(px, py, 0.26, 0.26, SHADE, "B1", 6);
    for (const e of hit) for (const dl of p.k >= 5 ? multi : [0]) twist(g, c, e.tick / 240 + dl, -s * d * 30);
  }

  // bumpers round the orbs: they jump and flash, the score flies off; a small kicker for each pad
  const score = (x, y, str, t, col) => { const g = k.hidden(); word(x, y, str, 0.85, col, "T1", 20, g); k.al(t + 0.02, g, 1, 0.04); k.mv(t, g, 0, 1.6 * B, 0.7, 2); k.al(t + 0.45, g, 0, 0.25); };
  for (const o of P.orbs) { const n = F.part(o.x), x = F.x(o.x, n) / B, y = (o.y - Y0) / B, t = sec(o.b); if (o.kind === "dash") continue; const g = k.group(), c = o.kind === "blue" ? "#3f8dff" : o.kind === "pink" ? "#ff7ad9" : AMBER;
    disk(x, y, 3.1, 3.1, SHADE, "B3", 0); disk(x, y, 2.8, 2.8, WHITE, "B3", 1, g); disk(x, y, 2.35, 2.35, RED, "B3", 2, g); disk(x, y, 1.75, 1.75, "#2a1030", "B3", 3, g); const h = k.hidden(); disk(x, y, 3.7, 3.7, c, "B4", 8, h, null, { blend: true, opacity: 0.8 }); disk(x, y, 2.8, 2.8, WHITE, "B3", 4, h); flash(t, h); score(x, y + 1.9, "100", t, c); }
  for (const c of P.kicks) { const n = F.part(c.x), x = F.x(c.x, n) / B, y = (c.y - Y0) / B, g = k.group(); rect(x - 0.75, y - c.dir * 0.62 - 0.3, x + 0.75, y - c.dir * 0.62 + 0.3, "#8a1f36", "B1", 7); rect(x - 0.6, y - 0.12, x + 0.6, y + 0.1, RED, "B1", 8, g); k.mv(sec(c.b), g, 0, c.dir * 0.5 * B, 0.05); k.mv(sec(c.b) + 0.08, g, 0, -c.dir * 0.5 * B, 0.2); }

  // the slingshots: he is thrown back the other way by a rubber band between two posts
  F.turns.forEach((b, i) => { const t = sec(b), [x, y] = place(t), s = i % 2 ? -1 : 1, w = x + s * 0.72, H = 2.3, g = k.group(), h = k.hidden(); if (i === 3) return;
    poly([[w + s * 0.35, y - H], [w + s * 0.35, y + H], [w + s * 1.9, y]], "#8a1f36", "B2", 0); poly([[w + s * 0.55, y - H * 0.7], [w + s * 0.55, y + H * 0.7], [w + s * 1.55, y]], RED, "B2", 1); poly([[w + s * 0.35, y - H], [w + s * 0.35, y + H], [w + s * 1.9, y]], AMBER, "B2", 2, h); flash(t, h, 0.4);
    bar(w + s * 0.12, y - H, w + s * 0.12, y + H, 0.24, WHITE, "B2", 3, g); for (const v of [-1, 1]) { disk(w + s * 0.3, y + v * H, 0.8, 0.8, CHROME, "B2", 4); disk(w + s * 0.3, y + v * H, 0.4, 0.4, SHADE, "B2", 5); } k.mv(t - 0.01, g, s * 0.35 * B, 0, 0.04); k.mv(t + 0.05, g, -s * 0.35 * B, 0, 0.22, 9); score(x - s * 2.2, y + 0.6, "500", t, WHITE); });

  // the plunger and the kicker: a spring under his way that lets go
  for (const g0 of P.gates.filter(g => g.kind === "up")) { const n = F.part(g0.x), s = n % 2 ? -1 : 1, x = F.x(g0.x, n) / B + s * 0.4, [, yb] = place(sec(g0.b)), y = yb - 0.5, t = sec(g0.b), g = k.group(), coil = [];
    rect(x - 1, y - 4.3, x + 1, y - 3.7, STEEL, "B2", 0); for (let j = 0; j < 5; j++) { const c = k.group(); coil.push(c); bar(x - 0.7, y - 3.6 + j * 0.62, x + 0.7, y - 3.25 + j * 0.62, 0.2, CHROME, "B2", 1, c); k.mv(t, c, 0, (j + 1) * 0.3 * B, 0.06); k.mv(t + 0.12, c, 0, -(j + 1) * 0.3 * B, 0.5, 9); }
    rect(x - 0.95, y - 0.62, x + 0.95, y - 0.08, RED, "B2", 2, g); rect(x - 0.95, y - 0.24, x + 0.95, y - 0.08, WHITE, "B2", 3, g); k.mv(t, g, 0, 1.8 * B, 0.06); k.mv(t + 0.12, g, 0, -1.8 * B, 0.5, 9); }
  // chrome lanes: outside the plunger shot, and the wire ramp round the dash
  const lane = (b0, b1, off, col, w, z, zo) => { let a = null; for (let b = b0; b <= b1 + 0.001; b += 0.25) { if (F.turns.some(u => Math.abs(u - b) < 0.2)) continue; const i = Math.round(sec(b) * 240), p = L.path[i], q = L.path[i + 4], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, e = [p.x / B + off * (q.y - p.y) / l, (p.y - Y0) / B - off * (q.x - p.x) / l]; if (a) bar(...a, ...e, w, col, z, zo); a = e; } };
  lane(11.4, 12.5, 1.1, STEEL, 0.42, "B2", 6); lane(11.4, 12.5, 1.0, CHROME, 0.16, "B2", 7); lane(14.15, 14.9, 1.1, STEEL, 0.42, "B2", 6); lane(14.15, 14.9, 1.0, CHROME, 0.16, "B2", 7);
  const side = (b, o) => { const i = Math.round(sec(b) * 240), p = L.path[i], q = L.path[i + 4], l = Math.hypot(q.x - p.x, q.y - p.y); return [p.x / B + o * (q.y - p.y) / l, (p.y - Y0) / B - o * (q.x - p.x) / l]; }, bend = place(sec(TURNS[3]));
  for (const o of [-0.95, 0.95]) { const way = [side(40.1, o), [bend[0] + o * 1.02, bend[1]], side(o < 0 ? 42.97 : 42.88, o)]; for (const [w, c, z] of [[0.34, STEEL, 6], [0.14, CHROME, 7]]) for (const i of [1, 2]) bar(...way[i - 1], ...way[i], w, c, "B2", z); disk(...way[1], 0.34, 0.34, STEEL, "B2", 6); disk(...way[2], 0.5, 0.5, CHROME, "B2", 8); }
  for (let b = 40.3; b < 42.5; b += 0.22) { const i = Math.round(sec(b) * 240), p = L.path[i], q = L.path[i + 4], l = Math.hypot(q.x - p.x, q.y - p.y), n = [(q.y - p.y) / l, -(q.x - p.x) / l], x = p.x / B, y = (p.y - Y0) / B, g = k.hidden(); bar(x - n[0], y - n[1], x + n[0], y + n[1], 0.12, SHADE, "B3", 5); bar(x - n[0], y - n[1], x + n[0], y + n[1], 0.2, CYAN, "B3", 6, g); flash(sec(b), g, 0.5, 0.35); }

  // what kills: kickout holes with a red rim, and the drain
  for (const h of L.holes) { const x = h.x / B, y = (h.y - Y0) / B; disk(x, y, 2.3, 2.3, "#5c1024", "B2", 8); disk(x, y, 2.05, 2.05, RED, "B2", 9); disk(x, y, 1.6, 1.6, "#05060f", "B2", 10); for (const a of [0.785, -0.785]) bar(x - 0.42 * Math.cos(a), y - 0.42 * Math.sin(a), x + 0.42 * Math.cos(a), y + 0.42 * Math.sin(a), 0.17, RED, "B2", 11); }
  rect(LX, BY, RX, -4.35, "#5c1024", "B4", 10); rect(LX, -4.45, RX, -4.25, RED, "B4", 11);

  // multiball: two more balls on his heels, in at double speed
  const TM = sec(57.4), TE = sec(74.9); for (const dl of multi.slice(1)) { const [x0, y0] = place(TM), g = k.hidden(), dt = 0.075; disk(x0, y0, 0.94, 0.94, SHADE, "B1", 20, g); disk(x0 - 0.03, y0 + 0.03, 0.8, 0.8, "#aab4d6", "B1", 21, g); disk(x0 - 0.17, y0 + 0.17, 0.3, 0.3, WHITE, "B1", 22, g); k.al(TM + dl, g, 1, 0.1); let a = [x0, y0]; for (let t = TM; t < TE - dl; t += dt) { const e = place(t + dt); if (Math.hypot(e[0] - a[0], e[1] - a[1]) > 0.02) k.mv(t + dl, g, (e[0] - a[0]) * B, (e[1] - a[1]) * B, dt); a = e; } k.al(TE - 0.1, g, 0, 0.1); }

  // the jackpot: the ball drops into the saucer, the whole table lights
  const TJ = sec(75.45), [jx, jy] = place(TJ), J = k.hidden();
  poly([[jx - 1.6, jy - 0.5], [jx + 1.6, jy - 0.5], [jx + 1.1, jy - 1.3], [jx - 1.1, jy - 1.3]], AMBER, "T1", 5); rect(jx - 1.1, jy - 0.75, jx + 1.1, jy - 0.5, "#05060f", "T1", 6);
  k.at(TJ, k.FX.T.hidePlayer(0));
  rect(9.5, TY - 1, 46.5, TY + 7, WOOD, "B4", 12); rect(9.9, TY - 0.6, 46.1, TY + 6.6, STEEL, "B4", 13); rect(10.2, TY - 0.3, 45.8, TY + 6.3, "#0c1029", "B4", 14); word(28, TY + 3, "JACKPOT", 3.6, OFF, "B4", 16); word(28, TY + 3, "JACKPOT", 3.6, AMBER, "B4", 17, J);
  for (let i = 0; i < 5; i++) k.al(TJ + 0.05 + i * per, J, i % 2 ? 0 : 1, 0.06);

  // ---- camera: ahead of him in the way he runs, back for the plunger shot and for the jackpot
  const N = L.path.length, tEnd = (N - 1) / 240, y = t => k.posAt(t).y, soft = t => { let v = 0; for (let n = -10; n <= 10; n++) v += y(Math.max(0, Math.min(tEnd, t + n * 0.07))); return v / 21; }, lead = t => { let v = 0; for (let n = -6; n <= 6; n++) v += L.path[Math.max(0, Math.min(N - 1, Math.round((t + 0.35 + n * 0.08) * 240)))].dir; return v / 13 * 100; }, S = CK.smooth, mx = (a, b, w) => a + (b - a) * w;
  const w1 = t => S((t - sec(9.6)) / 0.8) * (1 - S((t - sec(14)) / 0.8)), w2 = t => S((t - sec(74.4)) / 0.9);
  k.camera(t => { const a = w1(t), b = w2(t); return { x: mx(mx(k.xAt(Math.min(t, tEnd)) + lead(t), X(35), a), X(30.5), b), y: mx(mx(soft(t), y(Math.min(tEnd, t + 0.12)) * 0.62 + Y(14) * 0.38, a), Y(54), b) }; }, [[0, 0.85], [sec(9.6), 0.5, 0.8, 1], [sec(14), 0.85, 0.8, 1], [sec(39.6), 0.7, 0.6, 1], [sec(43.4), 0.85, 0.7, 1], [sec(57), 0.8, 0.6, 1], [sec(74.4), 0.4, 0.9, 1]]);
  return k;
}
module.exports = { play, layout, draw, NAME: "GDLM Pinball lab" };
if (require.main === module) {
  const L = layout(), b = t => (t / 240 - L.P.t0) / per, r = GD.run(GD.makeWorld(L.objects, L.header), L.events), e = r.path[r.path.length - 1], ok = r.done;
  console.log(ok ? "clears" : `DIES at beat ${b(r.path.length).toFixed(2)} x ${Math.round(e.x)} row ${((e.y - Y0) / 30).toFixed(1)} ${r.why}`, L.objects.length, "objects", L.holes.length, "holes; no hole for", L.stray.join(", "));
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: L.P.t0, period: per }); console.log("skips", v.skips.join(" "), "| windows", v.wins.map(w => w.b + (w.up ? "u" : "") + ":" + w.ms).join(" ")); }
  if (process.env.MAP) { let s = ""; const y = v => 58 - (v - Y0) / 30; for (const p of L.pads) s += `<rect x="${p.x0 / 30}" y="${y(p.y) - (p.dir < 0 ? .6 : 0)}" width="${(p.x1 - p.x0) / 30}" height=".6" fill="#aaf"/>`; for (const h of L.holes) s += `<circle cx="${h.x / 30}" cy="${y(h.y)}" r="${HOLE / 30}" fill="red"/>`; L.path.forEach((p, i) => { if (i % 6 === 0) s += `<circle cx="${p.x / 30}" cy="${y(p.y)}" r=".15" fill="#fff"/>`; if (i % 80 === 72) s += `<text x="${p.x / 30}" y="${y(p.y) - .4}" font-size="1.1" fill="#ff0">${Math.round(b(i))}</text>`; });
    require("fs").writeFileSync(process.env.MAP, `<body style="margin:0;background:#111"><svg width="1100" height="1150" viewBox="-6 -2 64 67">${s}</svg>`); }
  if (ok) { const k = draw(L), at = process.argv.indexOf("--out"), seen = ["2x"].concat(L.P.orbs.map(q => q.kind), L.P.kicks.map(q => q.kind)).map(q => String(BP.ID[q])); for (const o of L.objects) if (seen.includes(String(o.id)) && (String(o.id) !== String(BP.ID["2x"]) || Math.abs(o.y - L.P.gates.find(g => g.speed).y) < 20)) o.show = true;
    k.save(L.objects, L.events, at > 0 ? process.argv[at + 1] : BASE, { cover: true }); }
}
