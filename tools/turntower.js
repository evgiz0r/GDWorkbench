// tools/turntower.js -- GDLM 123 turning tower, version A of the new tower (TOWERS.md): a lighthouse that stays in the middle of the screen
// and TURNS while he climbs the ledge round its outside. A sample of the idea, not the whole tower.
//   node tools/turntower.js [--bare] [--vet] [--out levels/lab/x.gdlvl]
// The play is an ordinary run to the right at 1x (lib/beatplan.js). The turn is a drawing (`Drum`): the tower is cut into narrow upright
// slices, and each slice slides so that it stands where a round wall would show it: R sin(angle) from the axis instead of R angle. Under him
// (angle 0) that is no shift at all, so what he touches is where it is drawn.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), BP = require("../lib/beatplan.js"), K = require("./scenekit.js"), FX = require("./effects.js"), SG = require("./signature.js"), EDGE = require("./gdedge.js"), { tuckEnd } = require("./islandkit.js"), { brush, mix, hex, rng, rights } = require("./brush.js");
const ROOT = path.resolve(__dirname, ".."), SONG = 743197, PERIOD = 0.400007, T0 = 0.0416, Y0 = 300, B = 30, TPS = 240, V = BP.V["1x"];
const NAME = "GDLM 123 turning tower", BASE = "lab/gdlm_123_turning_tower";
const W = 24, SLICES = 66, TURN = W * SLICES, R = TURN / (2 * Math.PI), LIP = 13, ZOOM = 0.8, STOP = 60;   // one turn = 1584 units = 5.1 s; the tower is 504 wide on a view 711 wide

function layout() {
  const P = BP.plan({ GD, period: PERIOD, t0: T0, y: Y0 + 15, speed: "1x", mode: "cube", name: "turntower" }), at = r => Y0 + r * B, G = (s, e, q) => P.ground(s, e, Object.assign({ base: Y0 }, q));
  G([[4, "jump", { y: 2 }], [5.5, "jump", { y: 2, spikes: 1 }], [7, "jump", { y: 4 }], [9, "jump"], [9.75, "yellow", { y: 6 }], [11.5, "jump", { y: 7 }], [13, "jump", { y: 7, spikes: 1 }], [14.5, "jump", { y: 9 }]], 16);
  P.gate("ball", 16);
  G([[17, "jump", { y: 14 }], [18.5, "fall", { y: 15 }], [19.5, "jump", { y: 11 }], [21, "jump", { y: 15 }], [22, "jump", { y: 12 }], [23, "fall", { y: 11 }], [24, "jump", { y: 16 }], [25.5, "jump", { y: 13 }], [27, "jump", { y: 18 }], [28, "jump", { y: 15 }], [29, "jump", { y: 18 }], [30, "jump", { y: 16 }]], 32);
  P.gate("ship", 32); const y1 = P.state().y;
  P.fly("ship", 48, { way: [[32, y1], [33.5, at(22)], [35.5, at(20)], [37.5, at(25)], [39.5, at(23)], [42, at(28)], [44, at(26)], [46, at(30)], [48, at(29.5)]], tol: 18, amp: 200, gap: 0.5, endV: 2 });
  P.gate("cube", 48);
  G([[48.2, "fall", { y: 28 }], [50, "jump", { y: 29 }], [51.5, "jump", { y: 31 }], [53, "jump"], [53.75, "yellow", { y: 33 }], [55.5, "jump", { y: 33, spikes: 1 }], [57, "jump", { y: 34 }], [58.5, "jump"], [59.25, "yellow", { y: 36 }], [61, "jump", { y: 37 }], [62.5, "pad", { y: 40 }]], 68, { tail: 340 });
  P.upTo(P.tickOf(68.55));
  // the ledge over the ball gate reaches back over it: a button still held there rolls him up onto it, not into the thorns
  const lid = P.pads.find(p => p.dir < 0 && p.y === at(14)), row = (a, b, y) => { const n = Math.ceil((b - a) / B); for (let i = 0; i < n; i++) P.objs.push(BP.O(1, +(a + B / 2 + (b - a - B) * i / Math.max(1, n - 1)).toFixed(2), y, BP.HIDE)); };
  { const x = P.path[P.tickOf(16)].x - 20; row(x, lid.x0, lid.y + B / 2); lid.x0 = x; }
  // and the ledge he rolls off runs on a little, for the one who jumped into the gate
  const run = P.pads.find(p => p.dir > 0 && p.y === at(9)); row(run.x1, run.x1 + 110, run.y - B / 2); run.x1 += 110; Object.assign(P, { lid, run }); return P;
}
function build() {
  const P = layout(), end = P.path[P.path.length - 1], E = BP.edges(P), H0 = E.hi, L0 = E.lo, top = P.path[P.tickOf(62)].x;
  const lid = P.lid, ease = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, hi1 = x => { const k = ease(x, lid.x0 - 260, lid.x0 - 60) * (1 - ease(x, lid.x1, lid.x1 + 200)), h = H0(x); return h + Math.max(0, lid.y + 62 - h) * k; };
  E.lo = x => L0(x) + Math.min(0, P.run.y - 62 - L0(x)) * ease(x, P.run.x0 - 100, P.run.x0) * (1 - ease(x, P.run.x1 + 20, P.run.x1 + 220));
  E.hi = x => hi1(x) + 260 * Math.max(0, Math.min(1, (x - top) / 90));   // the balcony has the sky over it
  const { objects, guards } = BP.solids(GD, P, E); return { P, end, E, guards, objects: tuckEnd(objects, end.x, 1200, 5979), header: P.header, events: P.events };
}

// ---- the drum: groups per slice, and the moves that turn them. Everything drawn with `at(X, r)` rides on slice X at radius r ("wall" | "lip")
const A0 = 1.6, RATE = 2.82, TILT = 0.1;
class Drum {
  constructor(c, trg, out) { this.c = c; this.trg = trg; this.out = out; this.g = new Map(); }
  static slice(X) { return Math.floor(X / W); }
  // the shift a thing at column centre X needs when he is at px
  static shift(X, px, d) { const a = Math.max(-A0, Math.min(A0, (X - px) / R)); return [R * (Math.sin(a) - a) + d * Math.sin(a), R * TILT * (1 - Math.cos(a))]; }
  group(k, lip) { const id = k + (lip ? "L" : "W"); let q = this.g.get(id); if (!q) this.g.set(id, q = { k, lip, X: (k + 0.5) * W, g: this.c.group(), objs: [] }); return q; }
  // draws fn() (brushes with group g) on slice k
  on(k, lip, fn) { const q = this.group(k, lip), n = this.out.length; fn(q.g); for (let i = n; i < this.out.length; i++) q.objs.push(this.out[i]); }
  turn(xEnd) {
    const { trg } = this, f = v => +v.toFixed(3); let n0 = trg.length;
    for (const q of this.g.values()) {
      const { X, g, lip } = q, d = lip ? LIP : 0, see = lip ? 1.4 : 1.3, A = R * (A0 - Math.sin(A0)), H = R * TILT, seen0 = X - R * see, seen1 = X + R * see;
      if (seen1 < 0 || seen0 > xEnd) { for (const o of q.objs) o.dead = true; continue; }
      let sx, sy; const start = X - 2 * A0 * R < 4, late = !start && X + A0 * R > xEnd, from = X - A0 * R;
      if (late) [sx, sy] = Drum.shift(X, from, d);   // still turning when the tower stops: small steps that end right there
      else if (!start) { sx = -2 * A + d; sy = H; }
      else [sx, sy] = Drum.shift(X, 0, d);
      for (const o of q.objs) { o.x = f(o.x + sx); o.y = f(o.y + sy); }
      const go = (x, dx, dy, len, e, r) => { if (x < xEnd) trg.push(K.move(x, g, f(dx), f(dy), f(len / V), e, r)); };
      const steps = (a, b) => { const m = Math.max(3, Math.ceil((b - a) / 45)); let [ax, ay] = [sx, sy]; for (let i = 0; i < m; i++) { const p0 = a + (b - a) * i / m, p1 = a + (b - a) * (i + 1) / m, [bx, by] = Drum.shift(X, p1, d); go(i || a ? p0 : -5, bx - ax, by - ay, p1 - p0, 0, 2); [ax, ay] = [bx, by]; } };
      if (late) steps(from, xEnd); else if (!start) { go(X - 2 * A0 * R, 2 * A, 0, 2 * A0 * R, 1, RATE); go(X - R * Math.PI / 2, 0, -H, R * Math.PI / 2, 15); if (d) go(X - R * Math.PI / 2, -2 * d, 0, R * Math.PI, 13); go(X, A, 0, A0 * R, 2, RATE); go(X, 0, H, R * Math.PI / 2, 14); }
      else steps(0, Math.min(xEnd, X + A0 * R));
      if (seen0 > 0) { trg.push(K.alpha(-16, g, 0, 0)); trg.push(K.alpha(seen0, g, 1, 0.08)); }
      if (seen1 < xEnd) trg.push(K.alpha(seen1 - 20, g, 0, 0.07));
    }
    return trg.length - n0;
  }
}

const P0 = { wall: "#e6d8c3", wallDk: "#cdbba6", band: "#2f7f86", bandDk: "#276c74", brick: "#d5c4ad", bandBrick: "#3a8f94", ink: "#17152a", iron: "#2a2947", ironHi: "#ffdca0", ironMid: "#4a4672", red: "#e8232f", rim: "#fff1dc", vine: "#3b1f3f", warm: "#ffc65c", warmHi: "#fff0b8" };
function dress(L) {
  const { P, E, end } = L, c = FX.context({ path: P.path, grid: { t0: T0, period: PERIOD }, ch0: 60, group0: 6001, share: true }), out = [], trg = [], Q = brush({ c, out }), { rect, disk, bar, grad, tri, poly } = Q, D = new Drum(c, trg, out);
  const xEnd = end.x - STOP, k0 = Math.floor(-1.6 * R / W), k1 = Math.ceil((xEnd + 1.6 * R) / W), at = P.path, TOP = Y0 + 40 * B;
  const al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), mv = (x, g, dx, dy, d, e, r) => trg.push(K.move(x, g, dx, dy, d, e, r)), xB = b => c.xAt(P.beatT(b));
  // ---- the climb: a steady line through his run; the band, the windows and the bricks are laid along it, a turn above and a turn below too
  const N = Math.ceil(xEnd / 40) + 1, raw = Array.from({ length: N }, (_, i) => at[Math.min(at.length - 1, Math.round(c.tAt(i * 40) * TPS))].y), rise = 0.142;
  const climb = x => { let s = 0, w = 0; for (let i = -16; i <= 16; i++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * i / 17), p = x + i * 52, j = Math.max(0, Math.min(N - 1, Math.round(p / 40))), v = raw[j] + (p < 0 ? p * rise : p > xEnd ? 0 : 0); s += u * v; w += u; } return s / w; };
  const camY = x => { let s = 0, w = 0; for (let i = -8; i <= 8; i++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * i / 9), p = Math.max(0, Math.min(xEnd, x + 30 + i * 32)), y = at[Math.min(at.length - 1, Math.round(c.tAt(p) * TPS))].y; s += u * y; w += u; } return s / w + 14; };
  const HV = 160 / ZOOM, seen = (X, y0, y1) => { let a = 1e9, b = -1e9; for (let u = -1; u <= 1; u += 0.5) { const y = camY(Math.max(0, Math.min(xEnd, X + u * R * 1.4))); a = Math.min(a, y); b = Math.max(b, y); } return y1 > a - HV - 30 && y0 < b + HV + 10; };
  // a thing of the tower at column X, drawn on every turn on which it is in view. fn(g, turn): turn 0 = the one he runs on
  const each = (X, y0, y1, lip, fn) => { for (let t = -2; t <= 2; t++) { const k = Drum.slice(X) + t * SLICES; if (k < k0 || k > k1) continue; const X2 = X + t * TURN; if (!seen(X2, y0, y1)) continue; D.on(k, lip, g => fn(g, t, X2 - X)); } };

  // ---- the wall: a barrel in the middle of the screen, a teal band winding up it between two turns of the ledge, bricks, windows
  const body = c.group(), yBase = Y0 - 95; rect(-R, yBase, R, TOP, P0.wall, "B4", 10, body);
  const Rn = rng(5);
  for (let k = k0; k <= k1; k++) { const X = (k + 0.5) * W, x0 = k * W, x1 = x0 + W; if (X + 1.35 * R < 0 || X - 1.35 * R > xEnd) continue;
    for (let t = -2; t <= 2; t++) { const u = X + t * TURN, ya = climb(u - W / 2) + 82, yb = climb(u + W / 2) + 82, y = Math.min(ya, yb), s = yb - ya; if (u < -TURN || !seen(X, y, y + 105) || y > TOP - 78) continue; const h = Math.min(105, TOP - 74 - y);
      D.on(k, false, g => { rect(x0 - 0.5, y, x1 + 0.5, y + h, P0.band, "B4", 20, g); if (Math.abs(s) > 0.8 && h > 100) tri(x0, x1, y + h - 0.3, Math.abs(s), P0.band, "B4", 20, g, s > 0 ? 1 : 0); if (Math.abs(s) > 0.8) { tri(x0, x1, y - 0.2, Math.abs(s), P0.wall, "B4", 21, g, s > 0 ? 1 : 0); } }); } }
  // bricks and windows sit on the real wall (angle, height), so they come round again a turn later
  const cell = (s, row) => { const h = Math.imul(s * 73856093 ^ row * 19349663, 2654435761) >>> 0; return h / 4294967296; }, bandAt = (X, y) => { for (let t = -3; t <= 3; t++) { const b = climb(X + t * TURN) + 82; if (X + t * TURN > -TURN && b <= TOP - 78 && y > b + 2 && y < Math.min(b + 100, TOP - 86)) return true; } return false; };
  for (let k = k0; k <= k1; k++) { const X = (k + 0.5) * W, s = ((k % SLICES) + SLICES) % SLICES, yc = camY(Math.max(0, Math.min(xEnd, X))); if (X + 1.3 * R < 0 || X - 1.3 * R > xEnd) continue;
    for (let r = Math.floor((yc - HV - 60) / 15); r < (yc + HV + 60) / 15; r++) { const y = r * 15; if (y < yBase + 10 || y > TOP - 26 || cell(s, r) > 0.085) continue; const b = bandAt(X, y + 5); if (b !== bandAt(X, y)) continue; D.on(k, false, g => rect(X - 11, y, X + 11, y + 9, b ? P0.bandBrick : P0.brick, "B4", 24, g)); } }
  // windows in the band: dark until he has climbed past, then lit for good
  const lit = []; for (let X = 372; X < xEnd - 300; X += 396) { const y = climb(X) + 112, k = Drum.slice(X), x = (k + 1) * W; if (y + 90 > TOP) continue; lit.push({ X: x, y });
    for (let t = -2; t <= 2; t++) for (const s of [-1, 1]) { const kk = k + (s > 0 ? 1 : 0) + t * SLICES, cx = x + t * TURN; if (kk < k0 || kk > k1 || !seen(cx, y - 20, y + 60)) continue;
      D.on(kk, false, g => { const L1 = Math.min(cx, cx + s * 21), R1 = Math.max(cx, cx + s * 21), L2 = Math.min(cx, cx + s * 15), R2 = Math.max(cx, cx + s * 15), on = t > 0 ? null : c.group(), G2 = on ? [g, on] : g;
        rect(L1, y - 8, R1, y + 46, P0.wallDk, "B4", 30, g); tri(L1, R1, y + 46, 12, P0.wallDk, "B4", 30, g, s < 0 ? 1 : 0); rect(L1 - (s < 0 ? 4 : 0), y - 13, R1 + (s > 0 ? 4 : 0), y - 7, P0.rim, "B4", 31, g);
        rect(L2, y - 4, R2, y + 42, "#1c2747", "B4", 32, g); tri(L2, R2, y + 42, 9, "#1c2747", "B4", 32, g, s < 0 ? 1 : 0);
        if (t >= 0) { const gl = t ? g : [g, c.hideAtStart(on)]; rect(L2, y - 4, R2, y + 42, P0.warm, "B4", 33, gl); tri(L2, R2, y + 42, 9, P0.warm, "B4", 33, gl, s < 0 ? 1 : 0); rect(Math.min(cx, cx + s * 9), y + 2, Math.max(cx, cx + s * 9), y + 28, P0.warmHi, "B4", 34, gl); if (!t) al(x - 30 + s * 6, on, 1, 0.25); }
        if (s > 0) rect(cx - 1.5, y - 4, cx + 1.5, y + 48, P0.ink, "B4", 36, g); rect(L2, y + 19, R2, y + 22, P0.ink, "B4", 36, g); }); } }

  // ---- what he stands on: an iron ledge standing out of the wall, a lit edge on top, brackets under it
  const ledge = (p, i) => { const d = p.dir, last = p.y >= TOP - 1; if (last) return; const n = Math.max(1, Math.round((p.x1 - p.x0) / W)), w = (p.x1 - p.x0) / n;
    for (let j = 0; j < n; j++) { const a = p.x0 + j * w, b = a + w, X = (a + b) / 2, y = p.y, T = (y0, y1) => [Math.min(y - d * y0, y - d * y1), Math.max(y - d * y0, y - d * y1)];
      each(X, Math.min(y, y - d * 45), Math.max(y, y - d * 45), true, (g, t, o) => { const A = a + o - 0.4, C = b + o + 0.4, far = t !== 0, iron = far ? "#6f6a86" : P0.iron, hi = far ? "#b9a48f" : P0.ironHi, mid = far ? "#857f9b" : P0.ironMid, zo = far ? 40 : 60, e0 = j === 0 ? 2.5 : 0, e1 = j === n - 1 ? 2.5 : 0;
        if (!far) { const q = T(-2.5, 21.5); rect(A - e0, q[0], C + e1, q[1], P0.ink, "B2", zo, g); } let q = T(0, 19); rect(A, q[0], C, q[1], iron, "B2", zo + 1, g); q = T(0, 4.5); rect(A, q[0], C, q[1], hi, "B2", zo + 2, g); q = T(11, 14); rect(A, q[0], C, q[1], mid, "B2", zo + 2, g);
        if (j % 3 === 1 && !far) { const m = (A + C) / 2; tri(m - 11, m + 11, y - d * 21, -d * 24, P0.ink, "B2", zo - 2, g, 0.5); tri(m - 7, m + 7, y - d * 21, -d * 16, mid, "B2", zo - 1, g, 0.5); } });
      each(X, Math.min(y, y - d * 60), Math.max(y, y - d * 60), false, (g, t, o) => { if (t) return; const q = T(16, 40); rect(a - 0.4 + o, q[0], b + 0.4 + o, q[1], "#5a4a5e", "B3", 5, g, { opacity: 0.28 }); }); } };
  P.pads.forEach(ledge);

  // ---- the thorn vines: one winds under the ledge, one over it. They end a fall
  const vine = (f, dir, from, to) => { for (let k = Drum.slice(from); k <= Drum.slice(to); k++) { const x0 = k * W, x1 = x0 + W, X = x0 + W / 2; const wob = x => 5 * Math.sin(x / 41) , ya = f(x0) + dir * (7 + wob(x0)), yb = f(x1) + dir * (7 + wob(x1)); if (ya > TOP - 70) continue;
      D.on(k, true, g => { bar(x0 - 2, ya, x1 + 2, yb, 15, P0.ink, "B2", 20, g); bar(x0 - 2, ya, x1 + 2, yb, 10, P0.vine, "B2", 21, g); bar(x0, ya + 3, x1, yb + 3, 2.4, "#8a4a78", "B2", 22, g);
        const y = (ya + yb) / 2 - dir * 5; if (k % 2 === 0) { const l = 0.5 + 0.25 * Math.sin(k * 1.7); tri(X - 11, X + 11, y, -dir * 25, P0.ink, "B2", 17, g, l); tri(X - 8.5, X + 8.5, y, -dir * 21, P0.rim, "B2", 18, g, l); tri(X - 5.5, X + 5.5, y, -dir * 16, P0.red, "B2", 19, g, l); } }); } };
  const xTop = P.path[P.tickOf(62)].x; vine(E.lo, -1, 210, xTop + 60); vine(E.hi, 1, 210, xTop - 20);
  // spikes, guards, pads, orbs, gates: whole things on one slice
  const whole = (X, lip, fn) => D.on(Drum.slice(X), lip, g => { const o = (Drum.slice(X) + 0.5) * W; fn(g, o); });
  const spike = s => whole(s.x, true, g => { const d = s.dir, h = s.small ? 15 : 31, w = 32; tri(s.x - w / 2 - 3, s.x + w / 2 + 3, s.y - d, d * (h + 6), P0.ink, "B1", 700, g); tri(s.x - w / 2, s.x + w / 2, s.y, d * (h + 1), P0.rim, "B1", 701, g); tri(s.x - w / 2 + 4.5, s.x + w / 2 - 4.5, s.y, d * (h - 7), P0.red, "B1", 702, g); });
  P.spikes.forEach(spike);
  for (const q of L.guards) whole(q.x, true, g => { const S = q.r + 7; for (const [w, col, zo] of [[S * 1.5 + 5, P0.ink, 690], [S * 1.5, P0.rim, 691], [S * 1.5 - 7, P0.red, 692]]) for (let i = 0; i < 4; i++) Q.put(211, q.x, q.y, { ch: Q.C(col), z: "B1", zo, s: w / 30, rot: i * 22.5, groups: [g] }); disk(q.x, q.y, q.r, q.r, "#8d1020", "B1", 693, g); });
  for (const k of P.kicks) whole(k.x, true, g => { rect(k.x - 23, k.y, k.x + 23, k.y + 9, P0.ink, "B1", 710, g); rect(k.x - 20, k.y, k.x + 20, k.y + 6, "#c98a12", "B1", 711, g); rect(k.x - 15, k.y, k.x + 15, k.y + 10, "#ffd21f", "B1", 712, g); rect(k.x - 8, k.y, k.x + 8, k.y + 13, P0.warmHi, "B1", 713, g); });
  for (const o of P.orbs) { whole(o.x, true, g => { const col = { yellow: "#ffd21f", pink: "#ff7ae0", blue: "#35b6ff" }[o.kind]; disk(o.x, o.y, 47, 47, P0.ink, "B1", 720, g); disk(o.x, o.y, 41, 41, P0.rim, "B1", 721, g); disk(o.x, o.y, 34, 34, P0.ink, "B1", 722, g); disk(o.x, o.y, 28, 28, col, "B1", 723, g); disk(o.x - 5, o.y + 5, 9, 9, "#ffffff", "B1", 724, g); });
    const r = c.hideAtStart(c.group()), t = c.xAt(P.beatT(o.b)); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, b = (i + 1.1) / 12 * 2 * Math.PI; bar(o.x + 25 * Math.cos(a), o.y + 25 * Math.sin(a), o.x + 25 * Math.cos(b), o.y + 25 * Math.sin(b), 4, P0.warmHi, "B1", 730, r); } al(t, r, 1, 0.02); trg.push(FX.T.scale(t, r, 2.1, 2.1, 0.3, { ease: 3 })); al(t + 25, r, 0, 0.2); }
  // a gate is a stone arch standing out from the wall: he runs through it
  for (const a of P.gates) whole(a.x, true, g => { const col = { ball: "#ff7a3c", ship: "#ff6fd0", cube: "#62e06a" }[a.kind] || "#fff", h = 92, y = a.y + (a.mode === "ship" ? 0 : 34); for (let i = 0; i < 24; i++) { const t0 = i / 24 * 2 * Math.PI - Math.PI / 2, t1 = (i + 1) / 24 * 2 * Math.PI - Math.PI / 2, z = i < 12 ? "T1" : "B1", p = t => [a.x + 20 * Math.cos(t), y + h * Math.sin(t)], u = p(t0 - 0.05), v = p(t1 + 0.05); bar(...u, ...v, 15, P0.ink, z, 890, g); bar(...u, ...v, 9.5, col, z, 891, g); bar(u[0] - 1, u[1] + 1, v[0] - 1, v[1] + 1, 2.8, mix(col, "#ffffff", 0.55), z, 892, g); } });

  // ---- the roundness: dark towards both sides, lit from the left where the sun went down
  const sh = c.group(); for (let i = 0; i < 9; i++) { const w = R / 9; for (const s of [-1, 1]) { const u = (i + 0.5) / 9, o = s < 0 ? 0.05 + 0.42 * Math.pow(u, 3.2) : 0.10 * u + 0.62 * Math.pow(u, 2.4); const xa = s < 0 ? -(i + 1) * w : i * w; rect(xa, yBase, xa + w + 0.4, TOP, "#1d1740", "B3", 30, sh, { opacity: +o.toFixed(2) }); } }

  // ---- the balcony and the lamp on top
  const lamp = c.group(), RB = R + 34, deck = (y0, y1, r, col, z, zo) => rect(-r, y0, r, y1, col, z, zo, lamp);
  deck(TOP - 52, TOP - 22, R + 8, P0.iron, "B3", 60); deck(TOP - 54, TOP - 51, R + 11, P0.ironMid, "B3", 61); deck(TOP - 28, TOP - 18, R + 20, P0.ironMid, "B3", 61); deck(TOP - 20, TOP - 2, RB, P0.iron, "B3", 62); deck(TOP - 5, TOP, RB, P0.ironHi, "B3", 63);
  deck(TOP, TOP + 26, 92, P0.wallDk, "B4", 40); deck(TOP + 22, TOP + 30, 104, P0.iron, "B4", 42); deck(TOP + 28, TOP + 148, 84, "#24345f", "B4", 41); deck(TOP + 146, TOP + 158, 106, P0.iron, "B4", 43); poly([[-100, TOP + 157], [100, TOP + 157], [62, TOP + 196], [22, TOP + 216], [-22, TOP + 216], [-62, TOP + 196]], P0.band, "B4", 42, lamp); deck(TOP + 215, TOP + 240, 4, P0.iron, "B4", 41); disk(0, TOP + 244, 17, 17, P0.warm, "B4", 44, lamp);
  for (const o of require("./glyphs.js").text(0, TOP - 38, "MADE BY EVGIZ0R   GDWORKBENCH", { h: 14, ch: Q.C(P0.ironHi), layer: 1, z: 65, g: lamp, wrap: 60 })) out.push(o);
  const lightOn = c.hideAtStart(c.group()), LY = TOP + 88; rect(-82, TOP + 30, 82, TOP + 146, P0.warm, "B4", 45, [lamp, lightOn]); disk(0, LY, 88, 96, P0.warmHi, "B4", 46, [lamp, lightOn]); disk(0, LY, 46, 52, "#ffffff", "B4", 47, [lamp, lightOn]);
  // glazing bars and railing posts turn with the tower
  for (const x of [-56, -20, 20, 56]) rect(x - 2.5, TOP + 28, x + 2.5, TOP + 147, P0.iron, "B4", 50, lamp);
  for (let k = Drum.slice(xEnd - 1.6 * R - 500); k <= k1; k += 2) { const X = (k + 0.5) * W; if (X < xTop - 1.4 * R) continue; D.on(k, true, g => { rect(X - 2.5, TOP - 1, X + 2.5, TOP + 27, P0.iron, "B3", 70, g); }); D.on(k, true, g => bar(X - W, TOP + 27, X + W, TOP + 27, 5, P0.iron, "B3", 71, g)); }
  // the beam: two long wedges from the lamp that sweep round once
  const beam = c.hideAtStart(c.group()), hub = c.group(); Q.put(211, 0, LY, { groups: [hub, lamp], props: { 135: "1" } });
  for (const s of [-1, 1]) for (const [w, op] of [[74, 0.5], [40, 0.5]]) for (const r of rights([[s * 30, LY], [s * 600, LY - w], [s * 600, LY + w]])) Q.put(693, r.x, r.y, { ch: Q.C("#8a7440", { blend: true, opacity: op }), z: "B5", zo: 60, sx: r.w / 30, sy: r.h / 30, rot: r.rot, flipX: r.fx, groups: [lamp, beam] });

  // ---- the world behind: sea, sun, islands, clouds, stars. The view goes round the tower, so what lies behind it drifts the other way
  const layer = (mx, my) => ({ g: c.group(), mx, my }), sky = layer(1, 0.52), far = layer(1.012, 0.52), mid = layer(1.03, 0.6), near = layer(1.05, 0.72), Hx = 490, yS = Y0 - 230;
  const SK = [[0, "#f7a35c"], [70, "#f28a5f"], [140, "#dc6a6e"], [220, "#b2557e"], [310, "#814a86"], [410, "#584182"], [520, "#3b3672"], [640, "#292c5e"], [780, "#1c224b"], [940, "#141a3c"], [1200, "#0f1430"]]; const sea = yS + 200;
  for (let i = 0; i < SK.length - 1; i++) { const [a, u] = SK[i], [b, v] = SK[i + 1], n = Math.ceil((b - a) / 24); for (let j = 0; j < n; j++) rect(-Hx, sea + a + (b - a) * j / n, Hx, sea + a + (b - a) * (j + 1) / n + 1, mix(u, v, j / n), "B5", 1, sky.g); }
  disk(-255, sea + 34, 150, 150, "#ffd27a", "B5", 4, sky.g); disk(-255, sea + 34, 118, 118, "#ffe9ae", "B5", 5, sky.g);
  for (let i = 0; i < 9; i++) rect(-Hx, sea - (i + 1) * 26, Hx, sea - i * 26 + 0.5, mix("#5d4a86", "#1b2350", i / 8), "B5", 10, sky.g);
  { const r = rng(8); for (let i = 0; i < 26; i++) { const v = r(), y = sea - 6 - v * 200, w = 18 + v * 70, x = i % 2 ? -255 + (r() - 0.5) * (60 + v * 150) : (r() - 0.5) * 820; rect(x - w / 2, y, x + w / 2, y + 2 + v * 3, i % 2 ? "#ffc98a" : "#7a68a6", "B5", 11, far.g); }
    // islands on the horizon
    for (const [x, w, h] of [[-420, 190, 34], [270, 230, 52], [-90, 150, 24], [560, 160, 40], [-700, 220, 46]]) poly([[x - w / 2, sea - 2], [x + w / 2, sea - 2], [x + w * 0.3, sea + h * 0.6], [x + w * 0.08, sea + h], [x - w * 0.12, sea + h * 0.75], [x - w * 0.34, sea + h * 0.35]], "#7b4a7e", "B5", 12, far.g);
    // clouds: long flat banks with a lit edge
    const bank = (L0, x, y, s, a, b) => { for (const [dx, dy, w, h] of [[0, 0, 200, 26], [-46, 17, 96, 30], [22, 24, 116, 42], [70, 10, 80, 26]]) { disk(x + dx * s, y + dy * s, w * s, h * s, a, "B5", 21, L0.g); disk(x + dx * s - 3, y + dy * s + 4 * s, w * s * 0.92, h * s * 0.8, b, "B5", 22, L0.g); } };
    [[-330, 170, 0.8], [300, 235, 1], [-280, 330, 1.1], [330, 420, 0.8], [-380, 520, 0.9], [240, 610, 0.8], [-150, 700, 0.7], [-640, 240, 1], [-720, 430, 0.9]].forEach(([x, y, s], i) => { const k = Math.min(1, y / 640); bank(i % 2 ? near : mid, x, sea + y, s, mix("#c96a7c", "#2b3064", k), mix("#ffb27c", "#454a86", k)); });
    // stars: small, in the high sky only, set in constellations
    const cons = [[[-330, 760], [-300, 792], [-262, 786], [-232, 815], [-240, 850]], [[262, 740], [292, 770], [330, 762], [340, 800], [300, 812], [292, 770]], [[-360, 900], [-318, 915], [-290, 890], [-322, 868], [-360, 900]], [[270, 900], [300, 926], [345, 915]]];
    for (const q of cons) q.forEach(([x, y], i) => { disk(x, sea + y, 6, 6, "#fdf3d4", "B5", 16, sky.g); if (i) bar(q[i - 1][0], sea + q[i - 1][1], x, sea + y, 1.2, "#5a6196", "B5", 15, sky.g); });
    disk(270, sea + 655, 78, 78, "#f5e8c8", "B5", 17, sky.g); disk(288, sea + 668, 66, 66, mix("#292c5e", "#1c224b", 0.15), "B5", 18, sky.g); }
  // the rock it stands on
  const rock = c.group(); poly([[-R - 130, yS - 120], [R + 150, yS - 120], [R + 96, yBase - 20], [R + 40, yBase + 34], [R - 60, yBase + 20], [-60, yBase + 8], [-R + 30, yBase + 26], [-R - 50, yBase + 40], [-R - 92, yBase - 30]], "#3a2c4c", "B3", 40, rock); poly([[-R - 50, yBase + 40], [-R - 92, yBase - 30], [-R - 30, yBase - 12], [-R + 30, yBase + 26]], "#7a4f66", "B3", 41, rock); poly([[R + 40, yBase + 34], [R - 60, yBase + 20], [R - 10, yBase - 40], [R + 96, yBase - 20]], "#54405f", "B3", 41, rock);
  // the light on the wall changes on the way up: sunset, dusk, night, the last bit under the lamp
  const LIGHT = { wall: ["#c79fa6", "#8488b4", "#8f9ccc"], brick: ["#b78c98", "#7579a8", "#7f8dc0"], wallDk: ["#a9839a", "#6a6d9e", "#7683b6"], band: ["#4c5f8e", "#27497c", "#2a5f8c"], bandBrick: ["#5a6f9c", "#33588b", "#386f9c"] };
  [[13, 6], [31, 8], [49, 5]].forEach(([b, d], i) => { for (const k in LIGHT) trg.push(K.colour(xB(b), Q.C(P0[k]), hex(LIGHT[k][i]), d * PERIOD)); });
  // everything that stays in the middle rides with his x; the layers behind also follow part of the climb
  const secs = xEnd / V; for (const g of [body, sh, lamp, rock]) trg.push(K.lockX(-6, g, secs, 1)); for (const q of [sky, far, mid, near]) trg.push(K.lockX(-6, q.g, secs, q.mx));

  // ---- camera: he stays in the middle, the view climbs with him. View, tower and sky stop together at xEnd, and he runs the last steps to the rail
  const STEP = 0.4, CAM0 = 0.75, aims = []; for (let t = CAM0; c.xAt(t) < xEnd - 8; t += STEP) { const x = Math.min(xEnd, c.xAt(t + STEP)); aims.push({ t, x, y: camY(x), d: +Math.min(STEP, (x - c.xAt(t)) / V).toFixed(3) }); }
  const MACH = c.group(); trg.push(K.alpha(-16, MACH, 0, 0)); for (const a of aims) { const ag = c.group(); out.push(K.obj(211, a.x, a.y, { groups: [MACH, ag], props: { 135: "1" } })); trg.push(K.trig(1914, c.xAt(a.t), { 71: String(ag), 10: String(a.d), 30: "0", 85: "2" })); }
  const y0 = camY(c.xAt(CAM0)); aims.forEach((a, i) => { const p = i ? aims[i - 1].y : y0; for (const q of [sky, far, mid, near]) if (Math.abs(a.y - p) > 0.3) mv(c.xAt(a.t), q.g, 0, +((a.y - p) * q.my).toFixed(2), a.d, 0); });
  trg.push(FX.T.zoom(-12, ZOOM, 0), FX.T.zoom(c.xAt(CAM0), ZOOM, 0), FX.T.hideGameUI(-2), K.trig(1819, -11, {}));
  { const x = xB(64); al(x, lightOn, 1, 0.12); al(x, beam, 1, 0.3); trg.push(K.rotate(x, beam, -42, (xEnd - x) / V + 0.4, { centre: hub, ease: 0 })); }

  const n = D.turn(xEnd), cov = require("./startfade.js").cover(out, P.path, { group: c.group(), until: 0.9, fade: 0.25 });
  for (const o of L.objects) if (o.id !== 211) o.props["135"] = "1";
  // GD ends the level behind its last object: what stands past the end is stored before it and moved out at the start
  const all = [...out.filter(o => !o.dead), ...cov, ...trg, ...c.prelude()], late = c.group(), BACK = 1200, xStop = end.x - 6, DECO = new Set([211, 693, 1764, 1293]); const kept = all.filter(q => { if (q.x <= xStop) return true; if (!DECO.has(q.id)) return false; q.x = +(q.x - BACK).toFixed(2); q.props["57"] = (q.props["57"] ? q.props["57"] + "." : "") + late; return true; }); kept.push(K.move(-13, late, BACK, 0, 0, 0));
  const ink = { rgb: hex("#0f1430") }, header = SG.header(c.header(K.channels(L.header, { 1000: ink, 1001: ink, 1009: ink, 1002: ink })), {});
  console.log(`turning tower: ${kept.length} objects, ${D.g.size} slices, ${n} moves that turn them, ${trg.length} triggers`); return { objects: EDGE.still(L.objects.concat(kept)), header };
}
module.exports = { build, layout, dress, Drum, NAME, BASE, SONG, R, TURN, W };
if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, L = build(), { P, end } = L; console.log("ends at beat", P.beatNow().toFixed(2), "x", Math.round(end.x), "presses", P.events.filter(e => e.type === "press").length, "guards", L.guards.length);
  const D = process.argv.includes("--bare") ? L : dress(L), out = path.resolve(ROOT, arg("--out") || "levels/" + BASE + ".gdlvl"), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG);
  writeGdlvl(out, rec, { header: D.header, objects: D.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out));
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: T0, period: PERIOD }); console.log("clears", v.clears, v.why || "", "skips", v.skips.join(" "), "\nunder 150 ms:", v.wins.filter(q => q.ms < 150).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")); }
}
