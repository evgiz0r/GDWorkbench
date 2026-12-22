// node tools/rgbreal.js [--play] [--bare] [--no-save]   -> levels/lab/gdlm_rgb_real.gdlvl (+ .planned.json, .probe.json)
// THE RGB DREAM WITH THE REAL PLAYER (Evgeni 2026-12-22, after playing v52 on his laptop: "the cube doesn't spin, so it looks
// like fake GD", "what I'm seeing is a lie on the screen", "maybe just redo this to something that makes sense and easier to
// handle"; his pick A: "Redo it with the real player", "much prettier", "much more thematic", "gameplay slightly more
// interesting. In those doors that we are going through ... along the whole path, adding a bit more here and there").
// v52 hid the player and drew one that replays the planned route, so off the route the picture lied. Here nothing about the
// player is drawn: GD's own icon, real portals and orbs, one level played left to right through three worlds (red volcano,
// green forest, blue deep sea, back out). The layout is his sketch as v52 played it in GD (specs/rgbreal.play.json: blocks,
// face spikes, orbs, portals, the route); this tool only ADDS moves (MOVES below) and never moves a box, an orb or a press.
// --play: only the play layer with its checks (seconds). RECURSION.md "The RGB dream with the real player".
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_rgb_real.gdlvl");
const PLAY = JSON.parse(fs.readFileSync(path.join(ROOT, "specs/rgbreal.play.json"), "utf8"));
const NAME = "RGB Dream", SONG = 644761, OFFSET = 13.6008, SPAWN_G = 9990, TPS = 240, V = 311.58, ZOOM = 0.68;
const PER = 60 / 156.016, B0 = ((0.2129 - OFFSET) % PER + PER) % PER;
const beat = (t, div = 2) => B0 + Math.round((t - B0) / (PER / div)) * PER / div;   // the nearest half (quarter) beat, s
const o = (id, x, y, props = {}, rot = 0, extra) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot, flipX: false, flipY: false, props }, extra);
const cell = x => Math.floor(x / 30) * 30 + 15;

// ---- the play layer ----
// his layout; the mode portals stand where a player who just walks meets them too (his "if I just go on the floor ... I'm
// keeping the cube play": the ball portal hung 60 units over the floor). x stays, so the route's timing stays.
const STAND = { "47,3915": 210, "1331,11295": [11339, 165], "12,14205": 165, "10,14175": 165, "47,15133": 165, "11,8069": 246, "12,18135": 165, "10,18075": 165 };
// PIT_Y: the ball's band floor sits at 33.5 (zoomed view), so the killers stand in it: at 15 a fallen ball rolled over them to the end
const PIT_Y = 38, END_X = 22845, FLOOR_X = END_X + 1410, LAST_X = 23600;   // LAST_X: where the last object stands, GD ends the level 35 units on (75.9 s)
function base() {
  const ob = PLAY.blocks.map(([x, y]) => o(1, x, y, {}, 0, { part: "block" }));
  // the last slab runs on to the level's end (v52 let the player fall off it in the dark)
  const last = PLAY.blocks.reduce((m, b) => b[0] > m[0] ? b : m);
  for (let x = last[0] + 30; x < FLOOR_X; x += 30) ob.push(o(1, x, last[1], {}, 0, { part: "block" }));
  PLAY.spikes.forEach(([x, y, r]) => ob.push(o(8, x, y, {}, r, { part: "spike" })));
  PLAY.things.forEach(([id, x, y]) => { const m = STAND[id + "," + x] || y; ob.push(Array.isArray(m) ? o(id, m[0], m[1], {}, 0, { part: "thing" }) : o(id, x, m, {}, 0, { part: "thing" })); });
  return ob;
}
const HEADER = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl")).level.header.replace(/(^|,)kA36,[^,]*/, "").replace(/(^|,)kA13,[-0-9.]+/, "") + ",kA13," + OFFSET + ",kA36," + SPAWN_G;
const MACHINE = () => [o(3801, PLAY.spawn[0], PLAY.spawn[1], { 57: String(SPAWN_G), 135: "1" }), o(1913, -2, 900, { 10: "0", 371: String(ZOOM) }), o(2899, -2, 630, { 161: "1", 195: "1", 532: "1" })];
const run = (S, ev) => GD.run(GD.makeWorld(S.ob.concat(MACHINE()), HEADER), ev || S.ev);
const spans = ev => { const out = []; let p = null; for (const e of ev) if (e.type === "press") p = e.tick; else if (p != null) { out.push([p, e.tick]); p = null; } if (p != null) out.push([p, p + 40]); return out; };
const events = sp => [].concat(...sp.slice().sort((a, b) => a[0] - b[0]).map(([a, b]) => [{ tick: a, type: "press" }, { tick: b, type: "release" }]));

// A move: S.clear(t0, t1) takes the route's presses there out, then jumps / orbs / pads / dashes are put ON the simulated path.
class Play {
  constructor() { this.ob = base(); this.sp = spans(PLAY.events.map(([t, p]) => ({ tick: t, type: p ? "press" : "release" }))); this.base = this.sp.slice(); this.added = []; this.path0 = run(this).path; }
  get ev() { return events(this.sp); }
  T(t) { return Math.round(t * TPS); }
  path() { return run(this).path; }
  clear(t0, t1) { this.sp = this.sp.filter(([a]) => a < this.T(t0) || a > this.T(t1)); }
  press(t, hold = 0.09) { const k = this.T(t); this.sp.push([k, k + this.T(hold)]); this.sp.sort((a, b) => a[0] - b[0]); this.added.push(k); return k; }
  solids() { return this.ob.filter(q => q.id === 1); }
  // the surface the player stands on at tick k: {y of its face, dir: 1 floor / -1 ceiling}
  put(q) { this.ob.push(Object.assign(q, { nw: true })); return q; }
  // spikes on the surface under / over the path between two x, one per cell that has a block to stand on
  spikes(x0, x1, face, dir) {
    const n = [], len = run(this).path.length;
    for (let x = cell(x0); x <= x1; x += 30) {
      if (x < x0 || !this.ob.some(q => q.id === 1 && Math.abs(q.x - x) < 16 && Math.abs(q.y - (face - dir * 15)) < 2)) continue;
      if (this.ob.some(q => q.id === 8 && Math.abs(q.x - x) < 10 && Math.abs(q.y - (face + dir * 15)) < 4)) continue;
      const q = this.put(o(8, x, face + dir * 15, {}, dir > 0 ? 0 : 180, { part: "spike" }));
      if (run(this).path.length < len) this.ob.pop(); else n.push(q);   // never one the route touches
    }
    return n;
  }
  // a jump at t over n spikes under its middle (cube); returns {land}
  jump(t, n = 2, o1 = {}) { const k = this.press(t, o1.hold); return this.over(k, n, o1); }
  over(k, n, o1 = {}) { const p = this.path(), dir = p[k].grav || 1, face = p[k - 1].y - dir * 15; let e = k + 6; while (p[e] && !p[e].grounded) e++;
    const mid = (p[k].x + p[e].x) / 2 + (o1.shift || 0), c0 = Math.round((mid - (n - 1) * 15 - 15) / 30) * 30 + 15; if (n) this.spikes(c0 - 1, c0 + (n - 1) * 30 + 1, face, dir); return { k, land: e, face, dir }; }
  orb(t, id = 36, o1 = {}) { const k = this.T(t), p = this.path()[k]; this.put(o(id, p.x + (o1.dx ?? 10), p.y + (o1.dy ?? 0), {}, 0, { part: "thing" })); return this.press(t, o1.hold); }
  pad(t, id = 35) { const k = this.T(t), p = this.path()[k], dir = p.grav || 1; const q = o(id, p.x, p.y - dir * 13, {}, 0, { part: "thing" }); if (dir < 0) q.flipY = true; this.put(q); return k; }
  dash(t0, t1) { const k = this.T(t0), p = this.path()[k]; this.put(o(1704, p.x + 8, p.y, {}, 0, { part: "thing" })); this.sp.push([k, this.T(t1) + 14]); this.sp.sort((a, b) => a[0] - b[0]); this.added.push(k);
    const q = this.path()[this.T(t1)]; this.put(o(1829, q.x + 15, q.y, {}, 0, { part: "sblock" })); return k; }
  slab(t0, t1, y) { const x0 = cell(t0 * V), x1 = cell(t1 * V); for (let x = x0; x <= x1; x += 30) this.put(o(1, x, y, {}, 0, { part: "block" })); return [x0, x1]; }
  // does the route meet the old one again by t (same y, mode, gravity, standing the same)?
  joins(t) { const p = this.path(), k = this.T(t), a = p[k], b = this.path0[k]; return !!(a && b && Math.abs(a.y - b.y) < 0.02 && a.mode === b.mode && a.grav === b.grav && a.grounded === b.grounded); }
}

// ---- the added moves, in level seconds. Each one leaves the route and lands back on the same surface before the next old
// press, so everything after it plays exactly as his sketch does (joins()). `was` = the presses it replaces.
const at = (S, t) => S.sp.find(([a]) => Math.abs(a - t * TPS) < 3)[0];
const twin = (S, a, b, y, x0, x1) => {   // ball / spider: over to a new platform and back, over the spikes of the surface left
  const p = S.path0[S.T(a)], dir = p.grav || 1, face = p.y - dir * (p.mode === "spider" ? 13.5 : 15);
  S.press(a); S.slab(x0, x1, y); S.press(b);
  const q = S.path(), off = []; for (let k = S.T(a); k < S.T(b) + 60; k++) if (Math.abs(q[k].y - p.y) > 45) off.push(q[k].x);
  S.spikes(off[0] + 12, off[off.length - 1] - 12, Math.round(face / 15) * 15, dir);
};
const hop = (S, t, id) => { const k = S.pad(t, id), p = S.path(), dir = S.path0[k].grav || 1; let e = k + 8; while (!p[e].grounded) e++; const m = (p[k].x + p[e].x) / 2; S.spikes(m - 46, m + 46, S.path0[k].y - dir * 15, dir); };
const MOVES = [
  { name: "slope of three", t: 8.35, end: 9.5, f: S => S.jump(beat(8.73), 2) },
  { name: "gate 1: an orb in the cloud gate, over the long lava bed", t: 10.8, end: 12, gate: true, f: S => { const k = at(S, 10.8); S.orb(beat(11.1, 4), 36); const p = S.path(); let e = k + 6; while (!p[e].grounded) e++; S.spikes(p[k].x + 45, p[e].x - 45, 180, 1); } },
  { name: "ball: pad over thorns", t: 12.98, end: 13.7, f: S => hop(S, 12.98) },
  { name: "ball: down to a root and back", t: 14.62, end: 15.4, f: S => twin(S, 14.62, 14.98, 195, 14.75, 15.1) },
  { name: "ball: pad over thorns 2", t: 19.05, end: 19.7, f: S => hop(S, 19.05) },
  { name: "ball: down to a root and back 2", t: 20.25, end: 21, f: S => twin(S, 20.25, 20.62, 165, 20.4, 20.75) },
  { name: "gate 2: a dash through the cloud gate", t: 35.58, end: 36.5, gate: true, f: S => { S.clear(35.8, 36.0); S.dash(35.58, 35.84); S.spikes(35.54 * V, 35.86 * V, 120, 1); } },
  { name: "spider: down and back", t: 36.75, end: 37.8, f: S => twin(S, 36.75, 37.2, 165, 36.7, 37.4) },
  { name: "spider: down and back 2", t: 38.68, end: 39.4, f: S => twin(S, 38.68, 39.05, 195, 38.6, 39.15) },
  { name: "gate 3: a pad throws you up to an orb in the gate", t: 46.4, end: 48.4, gate: true, f: S => { S.clear(46, 47.5); S.pad(46.4); S.orb(46.8); const p = S.path(); S.spikes(46.55 * V, 47.2 * V, 120, 1); } },
  { name: "ball: pad over thorns 3", t: 53.95, end: 54.6, f: S => hop(S, 53.95) },
  { name: "ball: up to a root and back 3", t: 56.72, end: 57.4, f: S => twin(S, 56.72, 57.02, 285, 56.85, 57.2) },
  { name: "gate 4: a dash over the lava", t: 59.55, end: 60.6, gate: true, f: S => { S.dash(59.55, 60.0); S.spikes(59.62 * V, 60.0 * V, 120, 1); } },
  { name: "last run", t: 70.95, end: 74.5, f: S => { S.jump(beat(70.95), 2); S.jump(beat(71.75), 2); S.orb(beat(72.12, 4), 36); const p = S.path(); S.spikes(beat(72.12, 4) * V + 20, beat(72.12, 4) * V + 70, 210, 1); S.jump(beat(73.1), 1); } },
];
// every old hop gets a reason: a spike or two under it where the player would just keep running (his boxes stay)
function reasons(S) {
  const n0 = S.ob.length, r0 = run(S).path.length; let i = 0;
  for (const [k] of S.sp.slice()) {
    const p = S.path(), a = p[k - 1]; if (!a || a.mode !== "cube" || !a.grounded) continue;
    const r = run(S, events(S.sp.filter(q => q[0] !== k))); if (r.dead && r.path.length < k + 1.1 * TPS) continue;
    if (Math.abs(k / TPS - 45.51) < 0.05) continue;   // right behind the portal back to the cube: letting go there must live
    const keep = S.ob.length; let e = k + 6; while (p[e] && !p[e].grounded) e++; if (!p[e] || Math.abs(p[e].y - a.y) > 95) continue;
    S.over(k, ++i % 3 ? 1 : 2, { shift: p[e].y > a.y + 5 ? -18 : 0 }); if (run(S).path.length < r0) S.ob.length = keep;
  }
  return S.ob.length - n0;
}
function play(log = () => {}) {
  const S = new Play();
  for (const m of MOVES) { m.f(S); const r = run(S), ok = S.joins(m.end); log(`${ok ? "ok  " : "OFF "} ${m.t} ${m.name}${r.dead ? "  DEAD " + (r.path.length / TPS).toFixed(2) + " " + r.path[r.path.length - 1].why : ""}`); }
  log(`spikes under old hops: ${reasons(S)}`);
  const r = run(S); log(`route: ${r.dead ? "DEAD " + (r.path.length / TPS).toFixed(2) : "clears"}, ${S.sp.length} presses (${S.added.length} new), ${S.ob.length} play objects`);
  return S;
}

// ---- the deadly bottom and top ---- (nothing is ever played on GD's ground or a band's roof: his rule)
// the bottom is one level row; the top steps up only where the route needs the room
function lids(S) {
  const p = run(S).path, xs = [], hi = []; for (const q of p) { const c = Math.floor(q.x / 30); hi[c] = Math.max(hi[c] || 0, q.y); }
  const n = Math.ceil((FLOOR_X) / 30), modeAt = []; for (const q of p) modeAt[Math.floor(q.x / 30)] = q.ceilY && q.mode !== "cube" ? q.ceilY : 9999;
  const raw = []; for (let c = 0; c < n; c++) { let m = 0, roof = 9999; for (let k = -3; k <= 3; k++) { m = Math.max(m, hi[c + k] || 0); roof = Math.min(roof, modeAt[c + k] ?? 9999); }
    const top = S.ob.reduce((u, b) => b.part && b.id !== 1704 && Math.abs(b.x - (c * 30 + 15)) < 45 ? Math.max(u, b.y) : u, 0);
    raw.push({ need: Math.max(m + 48, top + (top > m ? 32 : 0)), roof }); }
  // steps: per 4 cells the lowest height the route and his boxes leave free, never over the band's roof, not under 400
  const steps = []; for (let c = 0; c < n; c += 4) { const s = raw.slice(c, c + 4), need = Math.max(...s.map(q => q.need)), roof = Math.min(...s.map(q => q.roof)), y = Math.max(400, need), cap = roof < 9999 ? roof - 14 : 9999;
    steps.push({ x0: c * 30, x1: Math.min(n, c + 4) * 30, y: Math.round((roof < 9999 ? Math.min(y, Math.max(cap, need)) : Math.max(y, 445)) / 5) * 5, roof }); }
  for (let i = steps.length - 1; i > 0; i--) if (steps[i].y === steps[i - 1].y && !GATES.some(g => steps[i].x0 > g.t * V - 1 && steps[i - 1].x1 < g.t * V)) { steps[i - 1].x1 = steps[i].x1; steps.splice(i, 1); }
  const len = p.length;
  for (let x = -285; x < FLOOR_X; x += 30) S.ob.push(o(8, x, PIT_Y, {}, 0, { part: "pit" }), o(8, x, 12, {}, 0, { part: "pit" }));   // the low row for bands whose floor is GD's ground
  for (const st of steps) for (let x = st.x0 + 15; x < st.x1; x += 30) S.ob.push(o(8, x, st.y, {}, 180, { part: "roof" }));
  if (run(S).path.length < len) { const r = run(S); throw new Error(`the lids touch the route at ${(r.path.length / TPS).toFixed(2)} s, y ${r.path[r.path.length - 1].y.toFixed(0)}`); }
  return steps;
}

// ---- the picture ----
const IK = require("./islandkit.js"), K = require("./scenekit.js"), BG = require("./bgart.js");
// the gates: where, how big, from which world to which (0 volcano, 1 forest, 2 sea)
const GATES = [{ t: 11.12, y: 268, floor: 180, a: 0, b: 1, c: 2 }, { t: 35.84, y: 208, floor: 120, a: 1, b: 2, c: 1 }, { t: 46.82, y: 225, floor: 120, a: 2, b: 1, c: 0 }, { t: 59.79, y: 208, floor: 120, a: 1, b: 0, c: 1 }, { t: 74.35, y: 285, floor: 195, a: 0, b: 1, c: 2 }];   // the last one is where it ends: the dream goes on
const SPANS = [{ w: 0, x0: 0 }, ...GATES.map(g => ({ w: g.b, x0: g.t * V }))].map((q, i, l) => ({ ...q, x1: l[i + 1] ? l[i + 1].x0 : FLOOR_X }));
const worldAt = x => SPANS.find(q => x < q.x1 || q === SPANS[SPANS.length - 1]).w;
const SCENE = [
  { pal: { top: [40, 8, 22], hor: [226, 74, 30], glow: [150, 56, 20], lit: [255, 160, 70] }, light: "right", layers: [
    { row: "orb", d: 1, base: 210, tint: [255, 150, 80], o: { at: 640, size: 74, rays: 4, horizon: 110 }, mod: 0.98 },
    { row: "mountains", d: 0.9, base: 30, tint: [112, 26, 34], o: { h: 180, snow: false }, mod: 0.93 },
    { row: "trees", d: 0.45, base: 0, tint: [52, 14, 22], o: { kind: "stalagmite", size: 150, gap: 0.8, open: 0.4, fill: false }, mod: 0.55 },
    { row: "specks", z: "B2", d: 0.25, base: 30, tint: [255, 140, 50], o: { gap: 62, band: 360, size: 5 }, mod: 0.35 } ] },
  { pal: { top: [18, 76, 96], hor: [126, 196, 156], glow: [96, 110, 66], lit: [250, 255, 214] }, light: "left", rays: 0.09, layers: [
    { row: "orb", d: 1, base: 250, tint: [255, 252, 206], o: { at: 230, size: 60, rays: 4, horizon: 100 }, mod: 0.98 },
    { row: "mountains", d: 0.9, base: 30, tint: [88, 160, 136], o: { h: 200, snow: false }, mod: 0.93 },
    { row: "trees", d: 0.7, base: 20, tint: [56, 130, 96], o: { kind: "pine", size: 190, gap: 0.5, open: 0.25, fill: false }, mod: 0.78 },
    { row: "trees", d: 0.48, base: 0, tint: [28, 88, 66], o: { kind: "pine", size: 290, gap: 0.55, open: 0.35, fill: false }, mod: 0.58 },
    { row: "birds", d: 0.7, base: 330, tint: [40, 90, 80], o: { gap: 800 }, mod: 0.84 },
    { row: "specks", z: "B2", d: 0.25, base: 30, tint: [240, 255, 170], o: { gap: 74, band: 360, size: 5 }, mod: 0.35 } ] },
  { pal: { top: [6, 26, 76], hor: [40, 150, 190], glow: [140, 230, 255], lit: [210, 250, 255] }, light: "left", rays: 0.1, layers: [
    { row: "shafts", d: 1, base: 430, tint: [140, 230, 255], o: { gap: 240 }, mod: 0.95 },
    { row: "mountains", d: 0.9, base: 30, tint: [26, 92, 136], o: { h: 190, kinds: [2, 1], snow: false }, mod: 0.92 },
    { row: "trees", d: 0.65, base: 20, tint: [30, 110, 120], o: { kind: "kelp", size: 270, gap: 0.45, open: 0.35, fill: false }, mod: 0.74 },
    { row: "birds", d: 0.62, base: 230, tint: [70, 150, 190], o: { kind: "fish", gap: 420, size: 34 }, mod: 0.72 },
    { row: "focal", d: 0.5, base: 10, tint: [24, 50, 82], o: { kind: "wreck", size: 330, gap: 1300 }, mod: 0.62 },
    { row: "trees", d: 0.38, base: 0, tint: [150, 80, 150], o: { kind: "coral", size: 130, gap: 1.0, open: 0.4, rocks: true, fill: false }, mod: 0.46 },
    { row: "specks", z: "B2", d: 0.3, base: 20, tint: [180, 240, 255], o: { gap: 74, band: 380, size: 5 }, mod: 0.36 } ] },
];
function slabs(S) {   // his boxes and the new ones as platforms: runs of cells in one row, with the side the route uses
  const cells = S.ob.filter(q => q.id === 1), key = q => q.x + "," + q.y, has = new Set(cells.map(key)), sp = new Set(S.ob.filter(q => q.id === 8 && q.part === "spike").map(q => q.x + "," + q.y + "," + q.rot)), seen = new Set(), p = run(S).path, out = [];
  for (const c of cells.slice().sort((a, b) => a.x - b.x)) { if (seen.has(key(c))) continue; let x = c.x; const cut = GATES.map(g => g.t * V);
    while (has.has((x + 30) + "," + c.y) && !cut.some(q => x + 15 < q && x + 45 >= q)) x += 30;
    for (let u = c.x; u <= x; u += 30) seen.add(u + "," + c.y);
    const s = { x0: c.x - 15, x1: x + 15, y: c.y, w: worldAt(c.x) };
    let up = 0, dn = 0; for (const q of p) if (q.grounded && q.x > s.x0 - 14 && q.x < s.x1 + 14) { if (Math.abs(q.y - (c.y + 30)) < 4) up++; else if (Math.abs(q.y - (c.y - 30)) < 4) dn++; }
    const n = d => { let k = 0; for (let u = c.x; u <= x; u += 30) if (sp.has(`${u},${c.y + d * 30},${d > 0 ? 0 : 180}`)) k++; return k; };
    const nu = n(1), nd = n(-1); s.walk = up || dn ? (up >= dn ? 1 : -1) : nu > nd ? -1 : 1; s.touched = up + dn; s.n = { 1: nu, [-1]: nd };
    s.open = [!has.has((c.x - 30) + "," + c.y), !has.has((x + 30) + "," + c.y)]; out.push(s); }
  return out;
}
function dress(S, steps) {
  const R = IK.rng(20261222), out = [], defs = IK.channels(), W = 569 / ZOOM, late = W * 0.6 - 0.3 * V; let g = 6100; const grp = n => { const l = []; for (let i = 0; i < n; i++) l.push(g++); return l; };
  // the worlds behind: each scene switches at its gate, behind the cloud bank
  SPANS.forEach((q, i) => { const sc = BG.scene(SCENE[q.w], q.x0, q.x1, { ch0: 300 + 20 * q.w, g0: g, seed: 40 + i, order: i, screen: W, fade: [i ? q.x0 + late : 0, q.x1 + late, -2], y: 20 }); g += sc.groups.length + 2; out.push(...sc.objects); Object.assign(defs, sc.channels);
    const m = SCENE[q.w].pal; out.push(K.colour(i ? q.x0 - 0.2 * V : -2, 1000, m.top.map((a, k) => Math.round(a * 0.55 + m.hor[k] * 0.45)), i ? 0.4 : 0)); });   // GD's own background in the sky's middle tone: no seam between sky tiles shows
  const spikeOwner = new Set();
  for (const s of slabs(S)) {
    // whole rows of face spikes are the ragged side; loose ones are hazards of their own
    s.haz = [1, -1].filter(d => d !== s.walk && s.n[d] >= 1);
    const rows = []; let run0 = null; for (const d of s.haz) for (let x = s.x0 + 15; x <= s.x1; x += 30) { const k = `${x},${s.y + d * 30}`; if (S.ob.some(q => q.part === "spike" && q.id === 8 && q.x === x && q.y === s.y + d * 30)) { spikeOwner.add(k); if (run0 && run0.d === d && run0.x1 === x - 15) run0.x1 = x + 15; else rows.push(run0 = { d, x0: x - 15, x1: x + 15 }); } }
    out.push(...IK.island({ ...s, haz: [] }, s.w, R));
    // what grows on it: on the side you use only where nothing is dangerous close by, behind you; more of it hanging from the bare back
    for (const d of [s.walk, -s.walk]) for (let x = s.x0 + 18 + R() * 40; x < s.x1 - 14; x += d === s.walk ? 130 + R() * 150 : 70 + R() * 70) { const yy = s.y + d * 15; if (S.ob.some(q => q.part && q.part !== "block" && q.part !== "pit" && q.part !== "roof" && Math.abs(q.x - x) < (d === s.walk ? 62 : 24) && (q.y - yy) * d > -5 && Math.abs(q.y - yy) < 70)) continue; if (S.ob.some(q => q.part === "block" && Math.abs(q.x - x) < 26 && (q.y - yy) * d > 0 && Math.abs(q.y - yy) < 60)) continue; out.push(...IK.plant(x, yy, d, s.w, R, null, d === s.walk ? 1 : 0.8)); } for (const q of rows) out.push(...IK.ragged(q.x0, q.x1, s.y + q.d * 15, q.d, s.w, R));
  }
  for (const q of S.ob) if (q.part === "spike" && q.id === 8 && !spikeOwner.has(q.x + "," + q.y)) out.push(...IK.spike({ x: q.x, y: q.y, dir: q.rot ? -1 : 1, near: [-30, 30].map(d => S.ob.some(u => u.part === "spike" && u.x === q.x + d && u.y === q.y)) }, worldAt(q.x), R));
  for (const q of SPANS) { const [gs] = grp(1), a = q.x0 ? q.x0 : -600; out.push(...IK.sea(a, q.x1, PIT_Y + 17, q.w, R, [gs]));
    for (let k = 0; k * 4 * V + a < q.x1; k++) out.push(K.move(Math.max(-2, a) + k * 4 * V + (k ? 0 : 0), gs, k % 2 ? -60 : 60, 0, 4, 13));
    out.push(...IK.roof(steps.map(s => [Math.max(s.x0, a), Math.min(s.x1, q.x1), s.y + 2]).concat(q.x0 ? [] : [[-600, 0, steps[0].y + 2]]).filter(s => s[1] > s[0]), q.w, R)); }
  GATES.forEach((G, i) => {
    const [ring, pic, back, fx] = grp(4), x = G.t * V; out.push(...IK.gate(x, G.y, 118, G.a, G.b, G.c, R, { ring: [ring], pic: [pic], back: [back] }, { floor: G.floor, roof: steps.find(s => x < s.x1).y }));
    // it breathes in place; the cloud ring drifts slowly round its middle; as you go through, light and a puff of cloud fly out
    for (const [gg, d, s] of [[ring, 7, 1.6], [pic, 5, 2.1]]) for (let k = 0, sgn = 1; k < 4; k++, sgn = -sgn) out.push(K.move(x - 900 + k * s * V, gg, 0, sgn * d, s, 13));
    out.push(...IK.glow(x, G.y, 760, 760, IK.ch(G.b, "glow"), "B1", 90, [fx]), K.alpha(-2, fx, 0, 0), K.alpha(x - 60, fx, 0.45, 0.12), K.alpha(x + 10, fx, 0, 0.55));
    for (let k = 0; k < 9; k++) { const [pg] = grp(1), a = k / 9 * 6.283 + R(), r = 14 + R() * 16; out.push(...IK.puff(x + 60 * Math.cos(a), G.y + 60 * Math.sin(a), r, G.b, "B1", 100 + 3 * k, [pg]), K.alpha(-2, pg, 0, 0), K.alpha(x - 40, pg, 1, 0.05), K.move(x - 40, pg, 170 + 190 * Math.cos(a), 150 * Math.sin(a), 0.8, 3), K.alpha(x + 90, pg, 0, 0.45)); } });
  // things far behind that drift by slower than the play: made where they are when you pass time t, f = the share of your speed they
  // keep. Each is locked on well before it comes into view and let go after it has left
  const far = (t, size, f, mk, bob = 0, w = -1) => { const [bg, lt] = grp(2), x = t * V, D = (560 + size) / (1 - f), from = Math.max(-2, x - D), secs = (D + (330 + size) / (1 - f)) / V, l = mk(x, [bg], [bg, lt]), dx = (x - from) * f;
    for (const q of l) q.x = +(q.x - dx).toFixed(2); out.push(...l, K.lockX(from, bg, secs, f)); if (bob) for (let k = 0, sg = 1; k * 1.6 < secs; k++, sg = -sg) out.push(K.move(from + 4 + k * 1.6 * V, bg, 0, sg * bob, 1.6, 13)); 
    // a thing of one world is seen only from that world: it comes and goes with the gate, behind the clouds
    if (w >= 0) { const sp = SPANS.find(q => x >= q.x0 && x < q.x1); if (sp.x0 > from) out.push(K.alpha(-2, bg, 0, 0), K.alpha(sp.x0, bg, 1, 0.12)); if (sp.x1 < from + secs * V) out.push(K.alpha(sp.x1, bg, 0, 0.12)); }
    return { from, secs, lt }; };
  // small dreams, each with the next one inside
  for (const [t, y, r, w, c] of [[4.4, 330, 46, 1, 2], [19, 120, 52, 2, 1], [28.6, 330, 58, 0, 1], [41.5, 130, 50, 1, 0], [52.3, 330, 54, 2, 0], [66.4, 330, 60, 1, 2]]) far(t, r * 2, 0.45, (x, g1) => IK.bubble(x, y, r, w, c, R, g1), 14);
  // the volcanoes: their light swells slowly, on the bar
  const BAR = 4 * PER; for (const [t, s] of [[2.6, 400], [8.1, 330], [62.6, 360], [67.9, 440], [72.6, 380]]) { const q = far(t, s * 0.7, 0.72, (x, g1, g2) => IK.volcano(x, 34, s, 0, R, g1, g2), 0, 0); let b = Math.ceil((q.from / V - B0) / BAR) * BAR + B0; for (; b < q.from / V + q.secs; b += BAR) out.push(K.alpha(b * V, q.lt, 1, 0.25), K.alpha((b + BAR * 0.5) * V, q.lt, 0.68, 0.7)); }
  for (const [t, y, r] of [[37.4, 190, 26], [39.6, 330, 20], [42.4, 330, 30], [44.2, 215, 22], [45.6, 340, 18]]) far(t, r * 3, 0.4, (x, g1) => IK.jelly(x, y, r, 2, R, g1), 18, 2);
  return { objects: out, defs };
}
function build(log) {
  const S = play(log), steps = lids(S); log(`lids: roof ${[...new Set(steps.map(s => s.y))].join(" ")}`);
  const D = dress(S, steps), base = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"));
  const hidden = S.ob.map(q => [1, 8, 1829].includes(q.id) ? { ...q, props: { ...q.props, 135: "1", 96: "1" } } : { ...q, props: { ...q.props, 24: "7", 25: "50" } });   // portals, orbs and pads over the clouds of the gates
  for (const q of hidden) { delete q.part; delete q.nw; }
  const header = require("./signature.js").header(K.channels(HEADER, Object.assign({ 1000: { rgb: [14, 8, 24] }, 1001: { rgb: [10, 6, 16] }, 1009: { rgb: [10, 6, 16] } }, D.defs)), {});
  // the signature, quiet, the last 5 s: sized for this zoom, in the view's top right
  const sig = require("./signature.js"), endX = END_X + 60, sign = sig.overlay({ endX, xOfT: t => t * V, tOfX: x => x / V, secs: 5, scale: 0.7 / ZOOM, dx: 330, cam: 42, top: 385, group0: 9700 });
  D.objects.push(...sign);
  for (const q of D.objects) if (q.id === 1007 && q.x >= 0 && q.x < 30) q.x = -2;   // on the start line a load trigger may not fire in GD
  const objects = IK.tuckEnd(MACHINE().concat(hidden, D.objects, [o(1, LAST_X, -300)]), LAST_X, FLOOR_X + 200 - LAST_X, 9690);
  GD.setField(base.rec, "k2", "s", NAME); GD.setField(base.rec, "k45", "i", String(SONG));
  const EV = S.ev.map(e => Array.isArray(e) ? { tick: e[0], type: e[1] ? "press" : "release" } : e);
  if (!process.argv.includes("--no-save")) writeGdlvl(OUT, base.rec, { header, objects });
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: EV }));
  const r = require("./routesave.js").save(OUT, EV); log(`route saved: ${JSON.stringify(r).slice(0, 160)}`);
  if (!process.argv.includes("--no-save")) fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify(probe(objects, header, EV)));
  const kinds = {}; for (const q of D.objects) { const k = q.props[24] || "trig"; kinds[k] = (kinds[k] || 0) + 1; }
  log(`${objects.length} objects (play ${hidden.length}); by layer ${JSON.stringify(kinds)}`);
  return { S, objects, header };
}
// the GD check (tools/probe.js play file:... --events <this>): the route with a shot every 5 s and at each gate, every press a frame
// or two early / late, and what broke v52: running into each mode portal without the press the route has there. `sim` = where the
// sim says each run ends; GD must agree
function probe(objects, header, EV) {
  const w = GD.makeWorld(objects, header), runs = [], shift = d => EV.map(e => ({ ...e, tick: Math.max(0, e.tick + d) }));
  const add = (label, events) => { const r = GD.run(w, events); runs.push({ label, events, ticks: Math.min(r.path.length + 240, 18600), sim: { clears: !!r.done, tick: r.path.length - 1, x: Math.round(r.end.x), y: Math.round(r.end.y), mode: r.end.mode } }); return r; };
  const R = add("route", EV).path;
  for (const d of [-8, -4, 4, 8]) add(`every press ${d > 0 ? "+" : ""}${Math.round(d / 0.24)} ms`, shift(d));
  for (let i = 1; i < R.length; i++) if (R[i].mode !== R[i - 1].mode) {
    const cut = i - 84, ev = EV.filter(e => e.tick < cut); if (ev.length && ev[ev.length - 1].type === "press") ev.push({ tick: cut, type: "release" });
    add(`no press from 0.35 s before the ${R[i].mode} portal at ${(i / TPS).toFixed(2)} s`, ev); }
  const shots = []; for (let t = 1; t < 75.5; t += 5) shots.push(Math.round(t * TPS));
  for (const G of GATES) shots.push(Math.round((G.t - 0.6) * TPS), Math.round((G.t + 0.1) * TPS));
  return { level: "GDLM RGB real", from: "tools/rgbreal.js", attempts: runs.length, runs, stations: [], note: "does GD play the real-player RGB dream as the sim does, on and off the route", watch: { groups: [], every: 240, shots: [...new Set(shots)].sort((a, b) => a - b), half: true } };
}
module.exports = { build, probe, slabs, lids, Play, play, MOVES, run, events, base, HEADER, MACHINE, beat, V, TPS, PER, B0, ROOT, OUT, NAME, SONG, PIT_Y, END_X, FLOOR_X };
if (require.main === module) {
  if (process.argv.includes("--play")) { play(console.log); process.exit(0); }
  build(console.log);
}
