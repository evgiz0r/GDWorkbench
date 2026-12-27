#!/usr/bin/env node
// node tools/cuberun.js [--vet] [--parts N] [--out levels/x.gdlvl]      -> levels/gdlm_134_cube_run.gdlvl + .planned.json
//
// GDLM 134 "Cube Run" (Evgeni 2026-12-27: "just build a generic layout, just cube ... with reverse, with speed ups ... normal, harder
// difficulty and very tight to the beat. With orbs, with dashes ... 1 minute"): a bare layout, no deco, cube from start to end.
// Song: Mako [Resonate] by DJStriden (Newgrounds 588818, CC BY), 129 BPM, played from its beat 36 on, so level beat 0 = song beat 36:
//   0 melody alone | 28 drums come in (2x) | 60 full, voices from 68 (1x, small) | 77 2x | 92 the break | 96 the drop (3x) | 131 end.
// The run is made first (lib/beatplan.js: every press on the song's sixteenths in the real physics); then `grid` turns the platforms it needs
// into whole blocks on GD's grid, all of it drawn, with a floor / roof of spikes that ends a missed jump. BUILDS.md "GDLM 134".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { writeGdlvl, GD } = require("./io.js"), BP = require("../lib/beatplan.js"), SIG = require("./signature.js"), TR = require("./transitions.js");
const { O, B } = BP, ROOT = path.join(__dirname, "..");
const SONG = 588818, BASE = "gdlm_134_cube_run", NAME = "GDLM 134 Cube Run", PERIOD = 0.465121, T0 = 0, SONG_FROM = 0.0491 + 36 * PERIOD, Y0 = 600;

// [name, end beat, script]: script = [beat, what, {y: the row he lands on next, spikes, hold}] (lib/beatplan.js P.ground)
const PARTS = [
  ["melody", 28, [
    [2.5, "jump", { y: 0, spikes: 1 }], [4, "jump", { y: 1 }], [5, "jump", { y: 2 }], [6, "jump"], [6.75, "yellow", { y: 3 }], [8, "jump", { y: 3, spikes: 1 }], [9.5, "jump", { y: 2 }], [11, "pad", { y: 5 }], [12, "jump"], [12.75, "pink", { y: 6 }], [14, "jump", { y: 5 }],
    [16, "jump", { y: 6 }], [17, "jump", { y: 7 }], [18, "jump"], [18.75, "yellow", { y: 8 }], [20, "jump", { y: 8, spikes: 1 }], [21.5, "jump", { y: 7 }], [23, "pad", { y: 10 }], [24, "jump"], [24.75, "blue", { y: 16 }], [26, "jump", { y: 15 }], [27, "jump", { y: 14 }]]],
  ["drums", 60, [
    [28, "2x"], [29, "jump"], [29.75, "yellow", { y: 13 }], [31, "jump", { y: 12 }], [32, "jump", { y: 12, spikes: 1 }], [33.5, "jump"], [34.25, "pink", { y: 11 }], [36, "jump"], [36.5, "blue", { y: 5 }],
    [38, "jump", { y: 6 }], [39, "jump", { y: 7 }], [40, "jump", { y: 7, spikes: 1 }], [41.5, "jump", { y: 6 }], [43.5, "jump"], [44, "dash", { hold: 1.25, y: 7 }], [47, "jump", { y: 8 }], [48, "bigpad", { y: 13 }],
    [50, "jump"], [50.75, "yellow", { y: 14 }], [52, "jump", { y: 13 }], [53.5, "jump", { y: 13, spikes: 1 }], [55, "jump"], [55.5, "pink", { y: 14 }], [56.5, "jump", { y: 11 }], [58.25, "jump", { y: 8 }]]],
  ["small", 77, [
    [60, "mini"], [60.5, "1x"], [61, "jump", { y: 9 }], [62, "jump", { y: 9, spikes: 1 }], [63, "jump", { y: 10 }], [64, "jump", { y: 11 }], [65, "jump"], [65.5, "yellow", { y: 12 }], [67, "jump", { y: 12, spikes: 1 }], [68, "up", { y: 17 }],
    [69.5, "jump", { y: 17, spikes: 1 }], [71, "jump", { y: 16 }], [72, "jump", { y: 15 }], [73, "jump"], [73.5, "yellow", { y: 14 }], [75, "jump", { y: 14, spikes: 1 }], [76, "big"]]],
  ["voices", 92, [
    [77, "2x"], [78, "jump"], [78.75, "yellow", { y: 13 }], [80, "jump", { y: 13, spikes: 2 }], [81.5, "jump", { y: 14 }], [83.25, "jump"], [83.75, "dash", { hold: 1.25, y: 13 }], [86, "jump"], [86.75, "green", { y: 10 }], [88, "jump", { y: 11 }], [89, "jump", { y: 12 }],
    [90, "jump", { y: 12 }]]],
  ["break", 96, [[93, "jump"], [93.75, "red", { y: 13, dy: -8 }]]],
  ["drop", 131, [
    [96, "3x"], [97, "jump", { y: 13, spikes: 2 }], [98.5, "jump"], [99.25, "yellow", { y: 15 }], [101, "jump"], [101.75, "pink", { y: 16 }], [103, "jump", { y: 15 }], [104.5, "jump"], [105, "dash", { hold: 1.25, y: 15 }],
    [108, "pad", { y: 19 }], [109, "jump", { y: 19, spikes: 2 }], [110.5, "jump"], [111, "blue", { y: 25 }], [112.5, "jump", { y: 25, spikes: 2 }], [114, "jump", { y: 24 }], [115, "jump"], [115.75, "yellow", { y: 23 }], [117, "jump"], [117.75, "blue", { y: 16 }],
    [119.5, "jump", { y: 16, spikes: 2 }], [121, "jump"], [121.5, "pink", { y: 17 }], [122.5, "jump", { y: 18 }], [123.75, "jump"], [124.25, "dash", { hold: 1.25, y: 18 }], [127.25, "jump"], [127.75, "yellow", { y: 21 }]]],
];
const END = 131, ORBS = ["yellow", "pink", "red", "blue", "green", "dash"], AHEAD = 12;

function layout(n = PARTS.length) {
  const P = BP.plan({ GD, period: PERIOD, t0: T0, y: Y0 + 15, speed: "1x", mode: "cube", name: "cuberun" });
  // one script from start to end: every landing knows the entry after it
  // every orb hangs a little past the spot where he is on the beat: a late press still has it (without it 50 ms late missed one, 130 ms early did not)
  const all = PARTS.slice(0, n), ahead = e => (ORBS.includes(e[1]) ? [e[0], e[1], { dx: AHEAD, ...e[2] }] : e);
  P.ground(all.flatMap(p => p[2]).map(ahead), all[all.length - 1][1], { base: Y0 });
  return P;
}
// The platforms of the plan as whole blocks on GD's grid: each stands as a column on a floor (upside down: hangs from a roof) DEEP rows past
// the lowest platform near it, and every gap between two columns has spikes at its foot. Nothing is hidden: what kills him is what he sees.
const DEEP = 4, NEAR = 7, col = x => Math.round(x / B), row = y => Math.round((y - Y0) / B);
function grid(P) {
  const end = P.path[P.path.length - 1], n = col(end.x) + 34, solid = new Map(), spikes = [], key = (c, r) => c + "," + r;
  const pads = P.pads.map((p, i) => ({ dir: p.dir, y: row(p.y), c0: i ? col(p.x0) : -4, c1: Math.max(col(p.x0) + 1, col(p.x1)) - 1 }));
  { const last = pads[pads.length - 1]; last.c1 = n; }
  // which way he falls in each column, and the platforms there
  const grav = new Int8Array(n + 1); for (const p of P.path) grav[Math.max(0, Math.min(n, Math.floor(p.x / B)))] |= p.grav > 0 ? 1 : 2; for (let c = 1; c <= n; c++) grav[c] = grav[c] || grav[c - 1];
  const wide = Int8Array.from(grav, (_, c) => { let g = 0; for (let d = -5; d <= 14; d++) g |= grav[Math.max(0, Math.min(n, c - d))]; return g; });
  for (const dir of [1, -1]) {
    const mine = pads.filter(p => p.dir === dir), bit = dir > 0 ? 1 : 2, foot = [];
    // the foot: flat stretches of 8 columns, DEEP rows past the platforms near them
    for (let c = -4; c <= n; c++) { const k = Math.floor(c / 8) * 8, near = mine.filter(p => p.c1 >= k - NEAR && p.c0 <= k + 7 + NEAR).map(p => p.y); foot[c + 4] = near.length ? (dir > 0 ? Math.min(...near) - DEEP : Math.max(...near) + DEEP) : null; }
    for (let i = 1; i < foot.length; i++) if (foot[i] == null) foot[i] = foot[i - 1];
    for (let i = foot.length - 2; i >= 0; i--) if (foot[i] == null) foot[i] = foot[i + 1];
    for (let c = -4; c <= n; c++) {
      if (!(wide[Math.max(0, c)] & bit)) continue; const f = foot[c + 4], here = mine.filter(p => c >= p.c0 && c <= p.c1).map(p => p.y), top = here.length ? (dir > 0 ? Math.max(...here) : Math.min(...here)) : null;
      // (r = the row a block fills; a floor's top row is y - 1, a roof's lowest is y)
      const from = dir > 0 ? f - 2 : f + 1, to = top == null ? (dir > 0 ? f - 1 : f) : dir > 0 ? top - 1 : top;
      for (let r = from; dir > 0 ? r <= to : r >= to; r += dir) solid.set(key(c, r), [c, r]);
      if (top == null) spikes.push([c, f, dir]);
    }
  }
  const yAt = x => (P.path.find(p => p.x >= x) || end).y, GATES = [10, 11, 99, 101, 200, 201, 202, 203, 1334];
  // one portal a gate is drawn: the copy he runs through; the ones over it catch a late jump and stay hidden (key 135)
  const best = new Map(); for (const o of P.objs) if (GATES.includes(+o.id)) { const k = o.id + "@" + Math.round(o.x), d = Math.abs(o.y - yAt(o.x)); if (!best.has(k) || d < best.get(k).d) best.set(k, { o, d }); }
  const keep = new Set([...best.values()].map(q => q.o)), objects = P.objs.filter(o => ![1, 8, 39].includes(+o.id)).map(o => (!GATES.includes(+o.id) || keep.has(o) ? o : { ...o, props: { ...o.props, 135: "1" } })), at = (c, r) => [c * B + 15, Y0 + r * B + 15];
  for (const [c, r] of solid.values()) objects.push(O(1, ...at(c, r)));
  for (const [c, f, dir] of spikes) { const r = dir > 0 ? f : f - 1; if (!solid.has(key(c, r))) objects.push(O(8, ...at(c, r), {}, dir < 0 ? { flipY: true } : {})); }
  for (const q of P.spikes) objects.push(O(q.small ? 39 : 8, q.x, q.y + q.dir * (q.small ? 7 : 15), {}, q.dir < 0 ? { flipY: true } : {}));
  return objects;
}
// A button held from any click must not carry him past the next ones: where a held run comes down on a platform away from the route's own
// path, a spike stands (kept only while the route still clears, no click gets under 115 ms to press in, no gate kills a held button, and the
// held run ends sooner). -> how many spikes were put
function holdSpikes(P, objects, header, events, past = 3) {
  const press = events.filter(e => e.type === "press"), marks = new Set(objects.flatMap(o => (+o.id === 8 ? [o.x + "," + o.y] : +o.id === 1 ? ["b" + o.x + "," + o.y] : []))); let put = 0;
  const near = (x, y) => x > P.path[P.path.length - 1].x - 6 * B || P.path.some(p => Math.abs(p.x - x) < 24 && Math.abs(p.y - y) < 27);
  const fair = () => !BP.vet(GD, objects, header, events, { t0: T0, period: PERIOD }).wins.some(q => q.ms < 115) && (w => !TR.routeChecks(GD, w, events, GD.run(w, events).path).some(q => q.fail))(GD.playWorld(GD.makeWorld(objects, header)));
  let W = GD.playWorld(GD.makeWorld(objects, header));
  const held = (w, e) => { const path = GD.run(w, events.filter(q => q.tick < e.tick).concat([e]), { until: e.tick + 1100 }).path; return { path: path.filter(p => p.tick > e.tick), end: path[path.length - 1].tick }; };
  for (const e of press) for (let round = 0; round < 5; round++) {
    const h = held(W, e); if (press.filter(q => q.tick > e.tick && q.tick < h.end).length < (h.path.some(q => q.dashing) ? 2 : past)) break;   // (a dash kept held: two clicks are enough to stop it)
    let done = false;
    for (let i = 1; i < h.path.length && !done; i++) {
      const p = h.path[i], q = h.path[i - 1]; if (!(p.grounded && !q.grounded) && !(q.vy * q.grav <= 0 && p.vy * p.grav > 3) && !(p.dashing && Math.floor(p.x / B) !== Math.floor(q.x / B))) continue;   // comes down, bounces on, or flies on in a dash held too long
      for (const dx of [0, 1, -1, 2]) { if (done) break;
      const x = Math.floor(p.x / B) * B + 15 + dx * B, y = Math.round((p.y - 15 * p.grav - Y0) / B) * B + Y0 + 15 * p.grav; if (marks.has(x + "," + y) || near(x, y)) continue;
      // (it stands on a pillar down to the platforms: never a spike hanging in the air)
      const from = objects.length, pillar = []; for (let r = 1; r <= 12 && !marks.has("b" + x + "," + (y - r * B * p.grav)); r++) pillar.push(O(1, x, y - r * B * p.grav)); if (pillar.length === 12) {   // no platform straight behind it: an arm back to the last one, one to three rows behind the spike
        pillar.length = 0; for (let r = 1; r <= 3 && !pillar.length; r++) { const yr = y - r * B * p.grav; let k = 1; while (k <= 10 && !marks.has("b" + (x - k * B) + "," + yr)) k++;
          if (k <= 10) { for (let i = 1; i <= r; i++) pillar.push(O(1, x, y - i * B * p.grav)); for (let i = 1; i < k; i++) pillar.push(O(1, x - i * B, yr)); } }
        if (!pillar.length) continue; }
      objects.push(O(8, x, y, {}, p.grav < 0 ? { flipY: true } : {}), ...pillar); const w = GD.playWorld(GD.makeWorld(objects, header));
      if (GD.run(w, events).path.length >= P.path.length - 2 && held(w, e).end < h.end - 20 && fair()) { W = w; marks.add(x + "," + y); put++; done = true;
        for (const q of pillar) { marks.add("b" + q.x + "," + q.y); const i = objects.findIndex(o => o.id === 8 && o.x === q.x && o.y === q.y); if (i >= 0) objects.splice(i, 1); }   // the foot's spike under the pillar
      } else objects.length = from; }
    }
    if (!done) break;
  }
  return put;
}
// How far the camera stands back from each beat on (GD zoom): further back where the next platform is far up or down, or the run is fast.
const ZOOMS = [[0, 0.9], [22, 0.8], [28, 0.85], [45, 0.76], [60, 0.9], [66.5, 0.8], [77, 0.85], [96, 0.8], [106.5, 0.75], [112, 0.8]];
// The background and ground colour of each part: a plain, dark tint that turns where the song does (a bare layout, no other look).
const TINTS = [[0, [28, 52, 110]], [28, [18, 84, 96]], [60, [74, 44, 120]], [77, [22, 92, 66]], [92, [44, 48, 66]], [96, [120, 36, 48]], [111, [104, 60, 24]]];
const xAt = (P, beat) => P.path[Math.min(P.path.length - 1, Math.round(beat * PERIOD * 240))].x;
function build() {
  const P = layout(), objects = grid(P), header = P.header.replace(/(^|,)kA13,[^,]*/, "$1kA13," + SONG_FROM.toFixed(5));
  const held = holdSpikes(P, objects, header, P.events);
  const zooms = ZOOMS.map(([b, z]) => O(1913, b ? xAt(P, b) : -2, Y0 + 400, { 10: b ? "0.9" : "0", 30: "2", 85: "2", 371: String(z) })), tints = TINTS.flatMap(([b, c]) => [1000, 1001].map((ch, i) => O(899, b ? xAt(P, b) : -2, Y0 + 430 + i * 30, { 7: c[0], 8: c[1], 9: c[2], 10: b ? "0.25" : "0", 23: String(ch), 35: "1" }))),
    level = { header, objects: objects.concat(zooms, tints) }; require("./zoomcentre.js").fix(level);
  // the sign, after the last click (never over the play)
  const end = P.path[P.path.length - 1], V = (end.x - P.path[P.path.length - 241].x), last = ZOOMS[ZOOMS.length - 1][1], endX = Math.max(...objects.map(o => o.x)), xOfT = t => { const p = P.path[Math.round(t * 240)]; return p ? p.x : end.x + (t - (P.path.length - 1) / 240) * V; }, tOfX = x => { const p = P.path.find(q => q.x >= x); return p ? p.tick / 240 : (P.path.length - 1) / 240 + (x - end.x) / V; };
  const sign = SIG.overlay({ endX, xOfT, tOfX, secs: 2.4, scale: 0.55 / last, dx: 330, cam: end.y - 122, group0: 9700 });
  // GD's own drawing: a portal sunk into a platform shows whole, pads / orbs / portals lie over the blocks
  require("./portalseat.js").fix(GD, level); require("./playtop.js").fix(level); require("./blendlayer.js").fix(level);
  return { P, objects: level.objects.concat(sign), header: SIG.header(header, {}), events: P.events, held };
}
module.exports = { build, layout, grid, PARTS, END, SONG, BASE, NAME, PERIOD, T0, Y0, SONG_FROM };
if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  if (arg("--parts")) { const P = layout(+arg("--parts")); console.log("ends at beat", P.beatNow().toFixed(2)); process.exit(0); }
  const L = build(), { P } = L; console.log("ends at beat", P.beatNow().toFixed(2), (P.beatNow() * PERIOD).toFixed(1) + " s", "presses", L.events.filter(e => e.type === "press").length, "objects", L.objects.length, "hold spikes", L.held);
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: T0, period: PERIOD }); console.log("clears", v.clears, v.why || "", "| can be left out:", v.skips.join(" ") || "none", "\nunder 110 ms:", v.wins.filter(q => q.ms < 110).map(q => `${q.b}${q.up ? "^" : ""}:-${q.early}+${q.late}`).join(" "), "\nfree (over 260 ms):", v.wins.filter(q => q.ms > 260).map(q => `${q.b}${q.up ? "^" : ""}:${q.ms}`).join(" ")); }
  const out = path.resolve(ROOT, arg("--out") || "levels/" + BASE + ".gdlvl"), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG);
  writeGdlvl(out, rec, { header: L.header, objects: L.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events }));
}
