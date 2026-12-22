// node tools/rgbdream.js [--seed 1] [--tier normal] [--open 2.5] [--fresh]
//   -> levels/lab/gdlm_rgb_dream.gdlvl (+ .planned.json, + .probe.json, + the saved route): the RGB dream, dream lab v15
//   (Evgeni 2026-12-13, RECURSION.md "The RGB dream").
//
// His redesign of the dream lab (tools/dreamlab.js v5-v14e): three worlds, not four -- RED outside, GREEN dream 1, BLUE dream 2
// ("the fourth ... too small and just makes the mechanics a bit weird"); real gameplay from our better generators -- red the cube,
// green the ball, blue the spider -- every jump in / out still done as the cube, the mode changing inside each dream; each world
// with rich deco in its colour (structures with lit edges, a pattern of light running over them on the beat, scenery, effects),
// the world you leave freezes; prettier clouds; the dream moves left again before each jump out (so you end where you started,
// not on the right); each window shows up later, close to its jump. No clocks or dialog (his 12-13 answer).
//
// How (the dream lab's machinery, kept): ONE real run, invisible (the real player hidden, its objects on a black channel at
// alpha 0). Every world k is drawn as a copy of its own stretch of that run, scaled s^k about the nest point (PR, PY) and locked
// to the player's x with mod 1 - s^k, so it scrolls at s^k inside its window; the avatar of world k is a drawn cube / ball /
// spider locked to the player's x (mod 1) and y (mod s^k). NEW in v15: every drawn group also rides the CAMERA's y (lock 142,
// mod 1), so GD's camera following the cube up a staircase, or a ball / spider band, never moves the picture: on screen only
// the avatars move, by s^k of the player's height (dream lab v1-v14 had a flat run, the camera never moved).
//   The gameplay: lib/combo.js buildN of [cube, leap, ball, leap, spider, leap, ball, leap, cube] made by the click-by-click
//   generators (tools/stepgen.js stepcube / stepball / stepspider), a flat walk in front (the locks start on flat ground) and a
//   LEAP piece between worlds (a cube stretch ending in two spikes: your press over them IS the jump into / out of a dream);
//   the mode portals come from the joins (lib/scenejoin.js), inside each world, after you land. Its planned presses are the
//   route (a join that dies gets combo's one-press join fix, planned with the join).
//   Jump out: for SLIDE s before your press the whole window you are in (plate, play, you, its clouds) drifts left by exactly
//   what puts your landing spot at the outer world's own spot -- so the outer world goes on right under you and the last
//   landing is where you started (BACK), with no pan at the end.
"use strict";
const fs = require("fs"), path = require("path");
// v43: no ball press in the air after a walk-off (the sim's "upside-down coyote"). GD took one 3 and 15 ticks late in Clutterfunk
// but NOT 10 ticks late here (the PC probe run of v42, 2026-12-18: the flipped ball rolled off the ceiling ledge at 51.57 s, the
// tap at 51.61 s did nothing, it rolled into the spike at x 16215). Until the rule is known, the route never leans on it.
if (!a0("--coyote")) process.env.GDLM_BALLCOYOTE = "0";
function a0(k) { return process.argv.includes(k); }
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, "..");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
const OUT = path.resolve(ROOT, arg("out", "levels/lab/gdlm_rgb_dream.gdlvl")), NAME = "GDLM RGB dream";
// v29: his sketch starts 12 blocks in (a run-in on his first box while the frame locks at x 330), so the song starts that much
// earlier and his board x 0 still lands on song 15 s
const LEAD_U = a.includes("--gen") ? 0 : 360;
const SONG = +arg("song", 644761), BPM = 156.016; let OFFSET = +arg("songstart", +(15 - LEAD_U / 311.58).toFixed(4)), BEAT0 = 0.2129 - OFFSET;   // v18: the level starts OFFSET s into the song (GD kA13); BEAT0 in level time          // Ichor (Xtrullor, CC BY-SA): viewer/song_grids.js
const ORB_TRIES = +arg("orbtries", 6), SEED = +arg("seed", 1), TIER = arg("tier", "normal");
// v34 (his 17.38 s mark: "i dont like the double click looks impossible"): his path is routed with no two presses under
// MIN_GAP ticks apart (lib/pathroute.js minGap; 19 = 80 ms was the v33 floor, a flip then an orb 83 ms later still came out)
const MIN_GAP = +arg("mingap", 40);
// GD starts a rotate (1346) 2 ticks after it fires (12-15 order lab, lib/vfx.js ROTLAG): every turn of an avatar's shape fires
// 2 ticks early, so a cube's spin ends flat on the landing tick and a spider turns over on its flip
const ROT_LAG = 2;
const BGF = +arg("bgf", 0.6);
const S = +arg("s", 0.68), Z = +arg("zoom", 0.6), D = 2;
const OPEN_S = +arg("open", 1.1), FADE_S = +arg("fade", 0.5), SLIDE_S = +arg("slide", 3.0);
const V1 = 311.58, TPS = 240, PER = 60 / BPM;
const W = 569 / Z, H = 320 / Z, GDB = 0.36 * W, BACK = 0.25 * W, CAMB0 = -90;
// GY = the floor the run starts on (v15-v28: GD's ground, 0; v29: his first box, spawned at height), CAMB the camera's bottom
let GY = 0, CAMB = GY + CAMB0, SKETCHED = false;
const PY = 0.25 * H / (1 - S), PR = 0.66 * W;
const X_LOCK = 330, X0 = -2;
const o = (id, x, y, props = {}) => ({ id, x, y, rot: +(props[6] || 0), flipX: props[4] === "1", flipY: props[5] === "1", props: Object.assign({ 1: String(id), 2: String(+x.toFixed(2)), 3: String(+y.toFixed(2)) }, props) });
const r2 = v => String(+(+v).toFixed(4));
const smooth = u => u * u * (3 - 2 * u);
const smoothIn = u => u * u;   // v37: eased in (starts slow, leaves fast)
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }

// THE WORLDS: sky, ground band, block fill, hazards, edge light (low, high), scenery, clouds (shadow, body, light)
const WORLD = [
  { name: "red",   sky: [70, 6, 18],  gnd: [91, 25, 28],  fill: [24, 2, 8],  spk: [255, 222, 210], lo: [150, 20, 35], hi: [255, 95, 85],   dec: [105, 18, 32], cs: [120, 40, 55], cb: [255, 150, 150], ch: [255, 230, 225] },
  { name: "green", sky: [6, 54, 30],  gnd: [2, 22, 10], fill: [2, 20, 10], spk: [215, 255, 222], lo: [20, 120, 50], hi: [90, 255, 130],  dec: [16, 88, 46],  cs: [40, 110, 70], cb: [150, 255, 175], ch: [230, 255, 235] },
  { name: "blue",  sky: [8, 20, 78],  gnd: [2, 6, 30],  fill: [2, 6, 28],  spk: [212, 228, 255], lo: [30, 60, 170], hi: [110, 170, 255], dec: [20, 42, 120], cs: [50, 70, 140], cb: [160, 195, 255], ch: [230, 240, 255] }];
const LIME = [125, 255, 0], CYAN = [0, 255, 255], BLACK = [0, 0, 0], WHITE = [255, 255, 255];
const CH = { real: 800, fill: k => 801 + k, gnd: k => 811 + k, plate: k => 821 + k, spk: k => 831 + k, cb: k => 841 + k, cs: k => 844 + k, chl: k => 847 + k,
  dec: k => 851 + k, tile: k => 874 + k, bd: (k, i) => 700 + 16 * k + i, mote: (k, j) => 748 + 2 * k + j, markIn: 856, markOut: 857, av: k => 861 + k, avO: k => 865 + k, avI: k => 869 + k, edge: (k, p) => 890 + 4 * k + p, side: k => 905 + k, motif: k => 877 + k, glow: k => 883 + k, cloud: (i, t) => 760 + 3 * i + t };
const DRIFT = [], MOTES = [], NEAR = [], PAR = [];   // PAR: v25, rows of trees / buildings behind the near row, scrolling slower (parallax)
   // NEAR: v24, each world's nearest scenery row, which scrolls with its play   // v23: the scenery rows that drift (world, group, amplitude, half period)
const G = { drift: (k, i) => 2000 + 10 * k + i, mote: (k, i) => 2100 + 20 * k + i, par: (k, i) => 2200 + 10 * k + i, pat: (k, b) => 2300 + 10 * k + b, real: 5, copy: k => 10 + k, av: k => 20 + k, avm: (k, m) => 60 + 3 * k + m, frame: 30, die: 35, hi: k => 40 + k, avc: k => 70 + k, spf: k => 125 + k, cover: 76, layer: k => 80 + k, win: k => 90 + k, used: k => 110 + k, icon: k => 120 + k, clip: n => { if (n >= 1800) throw new Error("clip groups run into the drift / mote groups (2000+)"); return 200 + n; }, cap: n => { if (n >= 4000) throw new Error("cap groups past 8999"); return 5000 + n; } };
{ const seen = new Map(), all = [["real", G.real], ["frame", G.frame], ["die", G.die], ["cover", G.cover]];        // every group range apart (v15: avm 24-32 had swallowed frame 30)
  for (let k = 0; k < 3; k++) { all.push(["spf", G.spf(k)], ["avc", G.avc(k)], ["copy", G.copy(k)], ["av", G.av(k)], ["hi", G.hi(k)], ["layer", G.layer(k)], ["win", G.win(k)], ["used", G.used(k)], ["icon", G.icon(k)]); for (let m = 0; m < 3; m++) all.push(["avm", G.avm(k, m)]); }
  for (const [n, g] of all) { if (seen.has(g) && seen.get(g) !== n) throw new Error(`group ${g} is both ${seen.get(g)} and ${n}`); seen.set(g, n); if (g >= 200) throw new Error(`group ${g} runs into the clip groups`); } }
const EDGE = w => w.lo.map((v, i) => Math.round(v + (w.hi[i] - v) * 0.85));   // v21: the structures' lit inline, steady (no beat pulse)
// v47 (his 12-18 call: "the structures ... are not visually out to me enough. Maybe let's add some 3D"; "a bit more vibrant and a
// bit standing out compared to the same color background"): the inline a touch past the world's light toward white, and a
// vivid 3D side face (between the low and the high light) behind every structure, up and right of it
const CLIPF = arg("clipfade", "0");   // v47: a cut column switches fast (the v46 0.25-0.3 s fades left half-seen columns at the window edge: "unfinished" structures); v50: at once, under the cloud bank (the 0.08 s fade still showed faint half-drawn blocks at the blue window's edges, 42-43 s, with their spikes at full strength over them)
const EDGE47 = w => w.hi.map(v => Math.round(v + (255 - v) * 0.25)), SIDE = w => w.lo.map((v, i) => Math.round(v + (w.hi[i] - v) * 0.4)), D3 = +arg("depth3d", 7);
const MODES = ["cube", "ball", "spider"];
const BD = {};   // backdrop channels -> colour (filled by backdrop())
const ch3 = k => [CH.plate(k), CH.gnd(k), CH.fill(k), CH.tile(k), CH.spk(k), CH.cb(k), CH.cs(k), CH.chl(k), CH.dec(k), CH.edge(k, 0), CH.edge(k, 1), CH.edge(k, 2), CH.edge(k, 3), CH.side(k), CH.motif(k), CH.glow(k)]
  .concat(Object.keys(BD).map(Number).filter(c => (c >= CH.bd(k, 0) && c < CH.bd(k, 16)) || c === CH.mote(k, 0) || c === CH.mote(k, 1)));
const colOf = (k, ch) => { const w = WORLD[k]; return ({ [CH.plate(k)]: w.sky, [CH.gnd(k)]: w.gnd, [CH.fill(k)]: w.fill, [CH.spk(k)]: w.spk, [CH.cb(k)]: w.cb, [CH.cs(k)]: w.cs,
  [CH.chl(k)]: w.ch, [CH.dec(k)]: w.dec, [CH.tile(k)]: w.fill.map((v, i) => Math.round(v + (w.lo[i] - v) * 0.4)), [CH.side(k)]: SIDE(w), [CH.motif(k)]: w.fill.map((v, i) => Math.round(v + (w.hi[i] - v) * 0.42)), [CH.edge(k, 0)]: EDGE47(w), [CH.edge(k, 1)]: EDGE47(w), [CH.edge(k, 2)]: EDGE47(w), [CH.edge(k, 3)]: EDGE47(w), [CH.glow(k)]: w.hi })[ch] || BD[ch] || w.lo; };
// a frozen world: a faded photo, paler and greyer each world deeper you are (the dream lab's "wash")
// v16 (his note on v15: the grey wash was ugly): it keeps its own hue, dimmer and a little flatter each world deeper
const wash = (c, n) => { if (!n) return c; const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15, f = Math.pow(0.6, n), m = 0.25 * n;
  return c.map(v => Math.round((v * (1 - m) + l * m) * f + 6 * n)); };
const mapK = (k, u, v) => { const s = Math.pow(S, k); return [PR + (u - PR) * s, PY + (v - PY) * s]; };

// ---------------------------------------------------------------- the gameplay
function flatZ(cols, deps) { const z = { map: Array.from({ length: 6 }, () => ".".repeat(cols)), mode: "cube", presses: [], tier: TIER };
  const r = deps.PR.replay(z, deps); z.path = r.path; return z; }
// the leap: flat floor, a run-up of `lead` cols, two spikes, 10 cols on; the press 1.3 cols before the spikes. v17: the run-up is
// the fine knob that puts each landing on its song moment (the section lengths are the coarse one: SYNC below)
function leapZ(deps, lead = 12) { const LEAP_W = lead + 12, LEAP_SP = lead, rows = []; for (let r = 5; r >= 0; r--) rows.push(r === 0 ? "#".repeat(LEAP_W) : r === 1 ? ".".repeat(LEAP_SP) + "^^" + ".".repeat(LEAP_W - LEAP_SP - 2) : ".".repeat(LEAP_W));
  const z = { map: rows, mode: "cube", presses: [LEAP_SP - 1.3], tier: TIER, leap: true, sp: LEAP_SP }, r = deps.PR.replay(z, deps);
  if (!r.ok) throw new Error("the leap piece does not clear alone: " + r.why); z.path = r.path; return z; }
// the stretches: [type, cols, world]; a leap between worlds
// v19 (his v18 notes: "the sections a bit too long", "i want some orb/dash/portals/speeds", "the biggest up beats should be when i
// jump into the dream"): ~12 s sections; the first green dream turns from ball to cube half way (a mode portal inside the dream);
// each piece asks the click-by-click generator for its own mix (design.counts: exactly n of each -- yellow / blue / green orbs,
// dash orbs, gravity portals, orb chains), so every section has its mechanics whatever the tier
// v24b (his: "dashes still off place"): no dash orbs inside the dreams. The hidden real player's dash flames are drawn by GD
// where the REAL player is (hiding the player hides only the icon), which is off the drawn dream's avatar in every inner
// world; in the red outside world the two are one spot, so dashes stay there.
const PLAN = [["stepcube", 62, 0, { jorb: 2, dash: 1, portal: 1 }], ["leap", 12, 0],
  ["stepball", 105, 1, { jorb: 2, flip: 1, jgreen: 1 }], ["stepcube", 100, 1, { jorb: 2, jflip: 1, chain: 1 }], ["leap", 12, 1],
  ["stepspider", 105, 2, { flip: 2, green: 1, orb: 1 }], ["leap", 12, 2],
  ["stepball", 100, 1, { jorb: 2, jflip: 1, flip: 1 }], ["leap", 12, 1],
  ["stepcube", 90, 0, { dash: 1, chain: 1, jorb: 1 }]];
// v17 SYNC (Evgeni: "i want the jumps into the dream to be with some song transition. the jumps out could be softer syncs";
// "we could extend/regenerate a section if needed"): each LANDING on a moment of Ichor (measured on the laptop, tools/impacts.js:
// drops 12.5 (0.65) and 24.8 (0.83) for the jumps in, the entry at 37.1 and the break at 46.4 for the jumps out). The section
// lengths and run-ups that land there are found by --fit and kept in specs/rgbdream.sync.json (cols per PLAN entry)
// v18 (his pick "the longer version that starts the song at about 40 s") -> v19 (his: "the biggest up beats should be when i
// jump into the dream", sections shorter): the song from 15 s; the jumps IN land on Ichor's two biggest hits near the start --
// the drop at 24.8 (0.83) and the accent at 49.4 (1.00, the biggest of the song) --, the jumps OUT on soft ones: the entry at 61.8,
// the accent at 74.0; red runs on to the loudest drop at 81.7. --songstart 0 = v17's short level (specs/rgbdream.sync.json)
const SYNC = (arg("sync", OFFSET ? "24.8,49.4,61.8,74.0" : "12.5,24.8,37.1,46.4")).split(",").map(t => +t - OFFSET), SYNCF = path.join(ROOT, OFFSET ? `specs/rgbdream.sync${OFFSET}.json` : "specs/rgbdream.sync.json");
if (fs.existsSync(SYNCF) && !a.includes("--nosync")) JSON.parse(fs.readFileSync(SYNCF, "utf8")).cols.forEach((c, i) => { PLAN[i][1] = c; });
// v26: a piece's tightest click: each press moved alone (others kept) until the piece's own replay dies, both sides capped at 1
// column (~96 ms at 1x); kept on the piece (_minWin) and in its cache file
const MIN_WIN_MS = +arg("minwin", 120), WIN_V = 2;   // WIN_V: the cached _minWin's version (2: holds' ends too)
function minWin(z, deps) {
  if (z._minWin != null && z._minWinV === WIN_V) return z._minWin;
  const PRp = deps.PR, CPS = 311.58 / 30, pr = z.presses || [], at = (q, e) => Array.isArray(q) ? q[e] : q;
  const ok = q => { const r = PRp.replay({ map: z.map, mode: z.mode, presses: q }, deps, { every: 2 }); return !!(r && r.ok); };
  let m = Infinity;
  // a hold [press, release] is two clicks: each end moved alone (inside the hold and between its neighbours)
  const ends = []; pr.forEach((p, i) => { if (Array.isArray(p)) ends.push([i, 0], [i, 1]); else ends.push([i, -1]); });
  const val = (q, i, e) => e < 0 ? q[i] : q[i][e], set = (q, i, e, v) => { if (e < 0) q[i] = v; else { q[i] = q[i].slice(); q[i][e] = v; } };
  const lo = (i, e) => e === 1 ? pr[i][0] : i ? at(pr[i - 1], 1) : -Infinity, hi = (i, e) => e === 0 ? pr[i][1] : i < pr.length - 1 ? at(pr[i + 1], 0) : Infinity;
  if (!ok(pr)) m = 0; else for (const [i, e] of ends) {
    const edge = sg => { let d = 0; for (let s = 0.02; s <= 1.0001; s += 0.02) { const q = pr.slice(), v = +(val(pr, i, e) + sg * s).toFixed(3);
      if (v <= lo(i, e) || v >= hi(i, e)) break; set(q, i, e, v); if (ok(q)) d = s; else break; } return d; };
    m = Math.min(m, Math.round((edge(-1) + edge(1)) / CPS * 1000)); }
  z._minWin = m === Infinity ? 999 : m; z._minWinV = WIN_V;
  if (z._file) fs.writeFileSync(z._file, JSON.stringify(z));
  return z._minWin;
}
function gameplay() {
  const SG = require("./sectiongen.js"); require("./stepgen.js");
  const deps = { GD, SJ: require("../lib/scenejoin.js"), PR: require("../lib/planreplay.js") }, C = require("../lib/combo.js");
  const cdir = path.join(ROOT, "local/rgbdream"); fs.mkdirSync(cdir, { recursive: true });
  const bump = {};                                          // a piece whose join no single press fixes: take its next seed (the generator's own pick)
  const pieces = () => { const zs = [flatZ(14, deps)], world = [0];
  PLAN.forEach(([type, cols, k, counts], i) => {
    if (type === "leap") { zs.push(leapZ(deps, cols)); world.push(k); return; }
    const sd0 = SEED + i + 100 * (bump[i + 1] || 0), ck = counts ? "_" + Object.entries(counts).map(e => e.join("")).join("") : "";
    const one = sd => { const f = path.join(cdir, `${type}_${TIER}_${cols}_${sd}${ck}.json`);
      let z = !a.includes("--fresh") && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
      if (!z) { const t = Date.now(); z = SG.make(type, Object.assign({ tier: TIER, seed: sd, cols, speed: 1 }, counts ? { design: { counts } } : {})); fs.writeFileSync(f, JSON.stringify(z));
        console.log(`  ${type} ${cols} cols seed ${sd}: made in ${((Date.now() - t) / 1000).toFixed(1)} s`); } Object.defineProperty(z, "_file", { value: f, enumerable: false }); return z; };
    // v20 (his "0 orbs on both spider and ball"): a ball / spider piece is the best of ORB_TRIES seeds by orbs placed (the generator's own pieces, picked, not patched)
    const orbsOf = z => ((z.map || []).join("").match(/[YBEOD]/g) || []).length;
    // v26 (his v25 run: "dying to some yellow orb in the ball ... the timing is hard there"): v25's first ball was the seed with the
    // most orbs, but two of its clicks (a flip, then a yellow orb 0.18 s later) had 77-81 ms windows, the rest ~190. Now a ball /
    // seed (cube too since v26b: a green cube hold had a 79 ms release) counts only if its tightest click or release (moved alone, the piece's own physics) keeps MIN_WIN_MS; most orbs among those
    let z = one(sd0);
    if (/^step/.test(type)) { const cands = [z]; for (let t = 1; t < ORB_TRIES; t++) cands.push(one(sd0 + 1000 * t));
      for (let t = ORB_TRIES; t < 2 * ORB_TRIES && !cands.some(c => minWin(c, deps) >= MIN_WIN_MS); t++) cands.push(one(sd0 + 1000 * t));
      const ok = cands.filter(c => minWin(c, deps) >= MIN_WIN_MS);
      z = ok.length ? ok.reduce((b, c) => orbsOf(c) > orbsOf(b) ? c : b) : cands.reduce((b, c) => minWin(c, deps) > minWin(b, deps) ? c : b); }
    console.log(`  ${type}: ${orbsOf(z)} orbs${z._minWin != null ? `, tightest click ${z._minWin} ms` : ""}`);
    zs.push(z); world.push(k);
  }); return { zs, world }; };
  let zs, world, Cb, ev, fixes;
  for (let round = 0; ; round++) {
    ({ zs, world } = pieces()); Cb = C.buildN(zs, deps); ev = Cb.events.slice(); fixes = 0; let bad = null;
    // v20: the plan is checked under the level's own zoom (the 1913 at X0): GD sets the ball / spider band from the camera, so a
    // piece that rolls on its band's roof at zoom 1 flies past it at zoom Z (v20's first ball died on a block at 21 s)
    Cb.world = GD.makeWorld(Cb.objects.concat([o(1913, X0, 900, { 371: r2(Z), 10: "0" })]), Cb.header);
    for (let it = 0; it < 8; it++) { const q = C.play(Cb, GD, ev); if (q.ok) break;
      const j = C.joinOf(Cb, q.dieX); if (j == null) { const pi = Cb.secs.findIndex(sc => q.dieX >= sc.x0 * 30 && q.dieX < sc.x1 * 30 + 30);   // dies inside a piece (its band under the zoom): that piece takes its next seed
        if (pi > 0 && !zs[pi].leap) { bad = pi; break; } throw new Error(`the planned run dies inside ${q.where} at x ${q.dieX | 0}: a generator bug, not patched here`); }
      const f = C.fixJoin(Object.assign({}, Cb, { events: ev }), GD, { join: j }); if (!f || !f.events) { bad = j; break; }
      ev = ev.concat(f.events).sort((p, q2) => p.tick - q2.tick); fixes++; }
    if (bad == null) break;
    const p = zs[bad] && !zs[bad].leap ? bad : bad - 1;          // C.joinOf k = the join between pieces k - 1 and k
    if (round > 6 || zs[p].leap || p === 0) throw new Error(`join ${bad} dies and no press or reseed fixes it`);
    bump[p] = (bump[p] || 0) + 1; console.log(`  join ${bad}: no single press fixes it, piece ${p} takes its next seed`);
  }
  if (!C.play(Cb, GD, ev).ok) throw new Error("the planned run does not clear");
  // the leaps: which sections, where their spikes stand
  const leaps = [], bounds = [];
  Cb.secs.forEach((sc, i) => { if (!zs[i].leap) return; const xs = (sc.x0 + zs[i].sp) * 30, k0 = world[i];
    const k1 = leaps.length < D ? k0 + 1 : k0 - 1; leaps.push({ i, from: k0, to: k1, xs, x0: sc.x0 * 30 }); bounds.push(xs + 60); });
  const worldAt = x => { let k = 0; for (const L of leaps) if (x >= L.xs + 60) k = L.to; return k; };
  return { C: Cb, events: ev, fixes, leaps, worldAt, secs: Cb.secs.map((sc, i) => Object.assign({}, sc, { world: world[i], type: i ? (PLAN[i - 1] || [])[0] : "walk" })) };
}

// v29 (Evgeni 2026-12-14: "ok i sketchet the whole RGB layout. with the path. to keep the slop minimal, i used no saws. all are
// floating structures, 1 block gaps. only spikes"): the gameplay is HIS drawing (specs/rgbdream_v29.sketch.json, the sketch
// board doc sketches/rgbdream_v28 as he left it), read 1:1 by tools/sketchlevel.js (lib/sketchink.js readLayout: boxes ->
// blocks, his V / Λ -> spikes; lib/pathroute.js: the route that follows his path), floating over a hidden spike pit, the
// player spawned on his first box (spawn group: no ground, no ramp). The worlds switch at his mode portals, straight in (his
// "just straight jump into portal and gameplay"): IN at the first ball portal (red -> green) and the first spider portal
// (green -> blue), OUT at the first cube portal after the spider (blue -> green) and the last cube portal (green -> red).
// --gen = the old generated gameplay (v15-v28)
const SKETCH = path.resolve(ROOT, arg("sketch", "specs/rgbdream_v29.sketch.json")), SPAWN_G = 9990;   // v39: its own group (60 is avatar 0's: GD spawned the cube on it, spinning)
function gameplaySketch() {
  const crypto = require("crypto"), src = ["tools/sketchlevel.js", "lib/sketchink.js", "lib/pathroute.js", "lib/physics.js", "lib/sketch.js"].map(f => fs.readFileSync(path.join(ROOT, f), "utf8")).join("|");
  const fitOf = sk => { const hash = crypto.createHash("sha1").update(JSON.stringify(sk) + src + "|Z" + Z + "|G" + MIN_GAP + "|SF5" + (process.env.GDLM_BALLCOYOTE === "0" ? "|BC0" : "")).digest("hex").slice(0, 12);
    const cf = path.join(ROOT, "local/rgbdream", `sketchfit_${hash}.json`); fs.mkdirSync(path.dirname(cf), { recursive: true });
    let F = fs.existsSync(cf) && !a.includes("--fresh") ? JSON.parse(fs.readFileSync(cf, "utf8")) : null;
    if (!F) { const t = Date.now(); const r = require("./sketchlevel.js").build(sk, { GD, beam: +arg("beam", 120), lead: LEAD_U, minGap: MIN_GAP, thin: true, fit: true, prune: true, seal: true, extra: [o(1913, X0, 900, { 371: r2(Z), 10: "0" })], log: s => console.log("  sketch: " + s) });
      F = { objects: r.objects, header: r.header, events: r.route.events, ok: r.route.ok, dieX: r.route.dieX, changes: r.changes, thinned: r.L.thinned || [], pruned: r.L.pruned || [], sealMoved: r.L.sealMoved || [], bandRides: r.L.bandRides || 0, secs: (Date.now() - t) / 1000 };
      fs.writeFileSync(cf, JSON.stringify(F)); console.log(`  sketch fitted in ${F.secs.toFixed(0)} s: ${F.changes.length} changes`); }
    if (!F.ok) throw new Error(`his sketch does not clear yet: the route stops at x ${Math.round(F.dieX)} (block ${(F.dieX / 30).toFixed(1)})`);
    return F; };
  const ZT = o(1913, X0, 900, { 371: r2(Z), 10: "0" });
  const objsOf = F => F.objects.map(q => Object.assign({}, q, { props: Object.assign({}, q.props), pit: q.id === 8 && String((q.props || {})[57]) === "61", spawn: q.id === 3801 || q.id === 3802 }));
  const modesOf = (objects, F) => { const wr = GD.run(GD.makeWorld(objects.concat([ZT]), F.header), F.events), modeAt = [];
    for (let i = 1; i < wr.path.length; i++) if (wr.path[i].mode !== wr.path[i - 1].mode) modeAt.push({ x: wr.path[i].x, mode: wr.path[i].mode, t: i });
    const iSp = modeAt.findIndex(m => m.mode === "spider"), iBall = modeAt.findIndex(m => m.mode === "ball");
    const iOut1 = modeAt.findIndex((m, i) => i > iSp && m.mode === "cube"), iOut2 = modeAt.map(m => m.mode).lastIndexOf("cube");
    if ([iSp, iBall, iOut1, iOut2].some(i => i < 0) || !(iBall < iSp && iSp < iOut1 && iOut1 < iOut2)) throw new Error("his portals do not give ball -> spider -> cube -> cube in order: " + modeAt.map(m => m.mode + "@" + Math.round(m.x)).join(" "));
    return { pth: wr.path, modeAt, iSp, iBall, iOut1, iOut2, presses: F.events.filter(e => e.type === "press").map(e => e.tick) }; };
  const landOf = (pth, tp) => { let tl = tp + 2; if (!pth[tp].grounded) while (pth[tl] && pth[tl].grounded && tl < tp + 24) tl++; while (pth[tl] && !pth[tl].grounded) tl++; return tl; };
  // v34 (Evgeni 2026-12-15: "I want all the transitions out and in the dreams to be in the cube mode"): every leap is a CUBE
  // jump, taking off and landing. IN: the leap stays where he drew the dive (the last press before his ball / spider portal),
  // and that portal is moved onto the box the cube lands on, 2 blocks past the landing (then the sketch is fitted again with
  // it there, up to 3 rounds). OUT: his cube portal stays, and the leap is the first jump the cube makes after it.
  const sk = JSON.parse(fs.readFileSync(SKETCH, "utf8")), stampOf = (mode, x) => sk.items.filter(it => it.k === "stamp" && it.what === "portal:" + mode).sort((p, q) => Math.abs(p.x + LEAD_U - x) - Math.abs(q.x + LEAD_U - x))[0];
  const boxes = () => sk.items.filter(it => it.k === "stroke" && it.col === "#ffffff" && it.pts.length > 4).map(it => { const xs = it.pts.map(q => q[0]); return [Math.min(...xs), Math.max(...xs)]; });
  // v37 (Evgeni 2026-12-15: "In the spider where there is a 2-block hole on the floor, it should be a bigger hole and with a
  // yellow orb"): the hole after his spider yellow orb (sketch x 11723-11806) is made 2 blocks wider, his box after it starts later
  if (SKETCH.endsWith("rgbdream_v29.sketch.json") && !a.includes("--asdrawn")) {
    for (const it of sk.items) if (it.k === "stroke" && it.col === "#ffffff") { const xs = it.pts.map(q => q[0]);
      if (Math.min(...xs) > 11800 && Math.min(...xs) < 11812) it.pts = it.pts.map(([x, y]) => [x < 11866 ? (Math.max(...xs) < 11812 ? x + 60 : Math.max(x, 11866)) : x, y]); }
    console.log("  spider: the hole at sketch x 11723 made 2 blocks wider (to 11866)"); }
  // v34 (his 40.4 s mark: "this yellow orb makes no sense in the spider"): no yellow orbs in a spider stretch (from his
  // spider portal to the cube portal after it); the route flips there instead. v37: except a yellow orb right before a hole
  // (a box ending within 80 of it, the next one 2+ blocks later): there it is the jump over the hole (his v36 note)
  { const st = sk.items.filter(it => it.k === "stamp"), sp = st.filter(s => s.what === "portal:spider"), B = boxes();
    const L0 = require("../lib/sketchink.js").readLayout(sk, {}), yHis = require("../lib/pathroute.js").lineOf(L0.path);
    const cellSet = new Set(L0.cells.map(([c, r]) => c + "," + r));
    const tunnelAfter = s => { for (let x = s.x + 30; x <= s.x + 150; x += 15) { const c = Math.floor(x / 30), r = Math.floor(yHis(x) / 30);
      let under = false, over = false; for (let k = 1; k <= 6; k++) { if (cellSet.has(c + "," + (r - k))) under = true; if (cellSet.has(c + "," + (r + k))) over = true; }
      if (under && over && !cellSet.has(c + "," + r)) return c * 30; } return 0; };
    const atHole = s => B.some(([, e]) => e >= s.x - 10 && e <= s.x + 80 && !B.some(([b]) => b > e && b < e + 60) && B.some(([b]) => b >= e + 60 && b < e + 400));
    for (const p of sp) { const end = Math.min(...st.filter(s => /^portal:/.test(s.what) && s.what !== "portal:spider" && s.x > p.x).map(s => s.x).concat([1e9]));
      for (const s of st) if (s.what === "orb:yellow" && s.x > p.x && s.x < end && !s.off) {
        // v38 (his 40.5 s mark: "it skips the gameplay"): the orb at 12167 is the ONLY way into the tunnel he drew after it (his
        // path drops off the box through the orb into the gap between two boxes); with it gone the route rode on top of the
        // tunnel. An orb his path runs through within 150 units of a tunnel mouth (his path between a box under and a box over) stays
        if (tunnelAfter(s)) { const mouth = tunnelAfter(s), fl = sk.items.filter(it => it.k === "stroke" && it.col === "#ffffff" && it.pts.length > 4 && Math.abs(Math.min(...it.pts.map(q => q[0])) - mouth) <= 30)
            .sort((p, q) => Math.min(...p.pts.map(z => z[1])) - Math.min(...q.pts.map(z => z[1])))[0];
          // v38b (his "The spider still doesn't go into the gameplay"): the orb could not take the spider into the tunnel mouth
          // (it jumps down, then gravity pulls it back up before the mouth). Planned instead: his path drops off the box onto the
          // tunnel FLOOR, so the floor runs back under the drop (to the orb) and the spider flips down onto it and walks in; then it
          // flips over his floor spikes, under his hanging ones and out, as drawn. The orb is taken out.
          if (fl) { const x0 = Math.floor(s.x / 30) * 30, m0 = Math.min(...fl.pts.map(q => q[0])); fl.pts = fl.pts.map(([x, y]) => [x < m0 + 15 ? x0 : x, y]);
            s.off = true; console.log(`  spider: tunnel floor at sketch ${Math.round(m0)} runs back to ${x0} under his drop; the yellow orb at ${Math.round(s.x)},${Math.round(s.y)} taken out (the spider flips down onto the floor)`); continue; } }
        if (atHole(s)) { console.log(`  spider: yellow orb at sketch ${Math.round(s.x)},${Math.round(s.y)} kept (the jump over a hole)`); continue; }
        s.off = true; console.log(`  spider: yellow orb at sketch ${Math.round(s.x)},${Math.round(s.y)} taken out`); } } }
  // v47 (Evgeni 2026-12-18 call, the 48.2 s ball entry: "You need to jump in order to land on the upper block there, and it's
  // really awkward. It's not how you want usually your entrances into a section"): a ground-mode portal he drew in the gap
  // before a box (the cube had to jump up through it onto the box) stands ON that box instead, 2 blocks past its start, so the
  // cube lands, walks a flat run and rolls into the new mode (DESIGN_RULES: 2 flat blocks before a ground portal). The dives
  // (the first ball and the first spider portal) are moved by the cube leap below; cube portals are the leap-outs' and stay.
  if (!a.includes("--asdrawn")) { const B = boxes(), st = sk.items.filter(it => it.k === "stamp" && /^portal:(ball|spider)$/.test(it.what)).sort((p, q) => p.x - q.x);
    const dives = new Set(["ball", "spider"].map(m => st.find(s => s.what === "portal:" + m)));
    const tops = sk.items.filter(it => it.k === "stroke" && it.col === "#ffffff" && it.pts.length > 4).map(it => { const xs = it.pts.map(q => q[0]), ys = it.pts.map(q => q[1]); return { it, x0: Math.min(...xs), x1: Math.max(...xs), y1: Math.max(...ys) }; });
    for (const s of st) { if (dives.has(s) || B.some(([b, e]) => s.x >= b - 5 && s.x <= e + 5)) continue;
      const nb = tops.filter(t => t.x0 > s.x && t.x0 < s.x + 90 && t.x1 - t.x0 >= 90).sort((p, q) => p.x0 - q.x0)[0]; if (!nb) continue;
      // and no step up onto it either (the v47 test build: the portal stood on the box, but the box was a row over the one
      // before it, so the cube still jumped up): a box that starts right where a lower one ends comes down level with it
      // (his boxes are drawn as outlines or as two lines; the lower one here is two lines whose top is 7 units under this box's,
      // which the reading snaps a whole row apart: the box comes down to 5 under the line's top, which reads as one row)
      const lines = sk.items.filter(it => it.k === "stroke" && it.col === "#ffffff").map(it => { const xs = it.pts.map(q => q[0]), ys = it.pts.map(q => q[1]); return { it, x0: Math.min(...xs), x1: Math.max(...xs), y1: Math.max(...ys) }; });
      const pv = lines.filter(t => t.it !== nb.it && t.x1 <= nb.x0 + 15 && t.x1 > nb.x0 - 60 && t.x1 - t.x0 >= 90 && t.y1 < nb.y1).sort((p, q) => q.y1 - p.y1)[0];
      if (pv && nb.y1 - pv.y1 > 2 && nb.y1 - pv.y1 < 50) { const dy = pv.y1 - nb.y1 - 5; nb.it.pts = nb.it.pts.map(([x, y]) => [x, y + dy]); nb.y1 += dy;
        console.log(`  flat entry: the box at sketch ${Math.round(nb.x0)}-${Math.round(nb.x1)} down ${Math.round(-dy)} to the box before it (no step up into the portal)`); }
      const nx = Math.round(Math.min(nb.x0 + 75, (nb.x0 + nb.x1) / 2)), ny = Math.round(nb.y1 + 15);
      console.log(`  flat entry: ${s.what} at sketch ${Math.round(s.x)},${Math.round(s.y)} -> ${nx},${ny} (on the box at ${Math.round(nb.x0)}-${Math.round(nb.x1)}, a flat walk in)`);
      s.x = nx; s.y = ny; } }
  // v37 (Evgeni 2026-12-15: "now the part is off when we enter the blue dream ... We can just fix by moving parts of the level
  // forward"): see CUTS below (after the fit)
  let F = fitOf(sk), objects = objsOf(F), M = modesOf(objects, F);
  const anchors = [M.iBall, M.iSp].map(i => M.modeAt[i].x);   // the dives as he drew them (level x of the portal crossing)
  for (let round = 0; round < 3 && !a.includes("--modeleap"); round++) {
    let moved = 0;
    [[M.iBall, "ball", 0], [M.iSp, "spider", 1]].forEach(([i, mode, n]) => { const tp = M.presses.filter(t => M.pth[t].x < anchors[n] - 30).pop(), tl = landOf(M.pth, tp);
      if (M.pth[tl].mode === "cube" && M.pth[tp].mode === "cube") return;
      const st = stampOf(mode, M.modeAt[i].x); if (!st) return;
      const nx = Math.round((M.pth[tl].x - LEAD_U + 60) / 30) * 30 + 15, ny = Math.round(M.pth[tl].y);
      console.log(`  cube leap: ${mode} portal ${Math.round(st.x)},${Math.round(st.y)} -> ${nx},${ny} (the leap lands as ${M.pth[tl].mode} at x ${Math.round(M.pth[tl].x)})`);
      st.x = nx; st.y = ny; moved++; });
    if (!moved) break;
    F = fitOf(sk); objects = objsOf(F); M = modesOf(objects, F);
  }
  // v37 (Evgeni 2026-12-15: "now the part is off when we enter the blue dream ... We can just fix by moving parts of the level
  // forward"): his sketch puts the two dives 0.8 s further apart than Ichor's drop (24.83) and its big hit (49.44), so with the
  // first dive on the drop the second landed at 50.26. The green world is played 0.77 s shorter instead: one block column is
  // taken out of each of 8 plain walks on a box in it (grounded, no press near, nothing but the box there), everything after
  // moved back 30 and its inputs 30 units earlier. Cut in the fitted layout, not in the sketch (cutting the sketch moved the
  // fit's choices elsewhere and his spider no longer cleared)
  const CUTS = a.includes("--asdrawn") || !SKETCH.endsWith("rgbdream_v29.sketch.json") ? [] : (arg("cuts", "138,155,170,204,218,250,310,364")).split(",").filter(Boolean).map(Number);
  if (CUTS.length) { const UPT = 311.58 / TPS, hidden = q => q.id === 8 && (q.pit || String((q.props || {})[21]) === "799" || String((q.props || {})[57]) === "61");
    const pressT = F.events.filter(e => e.type === "press").map(e => e.tick);
    for (const c of CUTS) { const x0 = c * 30, x1 = x0 + 30, ts = M.pth.map((p, t) => p.x >= x0 - 30 && p.x < x1 + 30 ? t : -1).filter(t => t >= 0);
      const bad = objects.filter(q => q.x >= x0 && q.x < x1 && q.id !== 1 && !hidden(q));
      if (!ts.length || ts.some(t => !M.pth[t].grounded) || pressT.some(t => t >= ts[0] - 12 && t <= ts[ts.length - 1] + 12) || bad.length)
        throw new Error(`cut at col ${c} is not a plain walk (${bad.map(q => q.id).join(",") || "air or a press"})`); }
    const cutBefore = x => CUTS.filter(c => c * 30 + 30 <= x).length * 30;
    const tCross = CUTS.map(c => M.pth.findIndex(p => p.x >= c * 30 + 15));
    objects = objects.filter(q => !CUTS.some(c => q.x >= c * 30 && q.x < c * 30 + 30)).map(q => { const d = cutBefore(q.x); return d ? Object.assign({}, q, { x: q.x - d }) : q; });
    F = Object.assign({}, F, { events: F.events.map(e => { const n = tCross.filter(t => t >= 0 && t < e.tick).length; return n ? Object.assign({}, e, { tick: e.tick - Math.round(n * 30 / UPT) }) : e; }) });
    M = modesOf(objects, F); for (let n = 0; n < anchors.length; n++) anchors[n] -= cutBefore(anchors[n]);
    { const xm = Math.max(...objects.filter(q => q.id === 1).map(q => q.x)), xe = M.pth[M.pth.length - 1].x;
      // a cut moves the run's 240 Hz steps by a fraction of a tick against what comes after (23.11 ticks a block), which can
      // tip a tight spot: there the route is repaired from its own presses (tools/seedsolve.js, only where it dies)
      if (xe < xm - 200) { const SS = require("./seedsolve.js"), ev = F.events.slice().sort((p, q) => p.tick - q.tick), w = GD.makeWorld(objects.concat([ZT]), F.header), seeds = [];
        for (let i = 0; i < ev.length; i++) if (ev[i].type === "press") { const rl = ev.slice(i + 1).find(e => e.type !== "press"); seeds.push({ t: ev[i].tick / TPS, hold: ((rl ? rl.tick : ev[i].tick + 2) - ev[i].tick) / TPS }); }
        const sv = SS.solveSeeded(w, seeds, { through: r => r.path && r.path[r.path.length - 1].x >= xm - 200, maxRepairs: 20, repairMs: 120000 });
        console.log(`  sync: the route died at x ${Math.round(xe)} after the cuts; ${sv.ok ? "repaired (" + sv.repairs + " repair(s))" : "NOT repaired"}`);
        if (!sv.ok) throw new Error(`after the sync cuts the route stops at x ${Math.round(xe)} (block ${(xe / 30).toFixed(1)})`);
        F = Object.assign({}, F, { events: sv.events }); M = modesOf(objects, F); } }
    console.log(`  sync: ${CUTS.length} block columns taken out of the green world's walks (cols ${CUTS.join(", ")}): it plays ${(CUTS.length * 30 / 311.58).toFixed(2)} s shorter`); }
  // v37 (Evgeni 2026-12-15: "the ending is always so long for us ... we need to finish much earlier, but continue the deco
  // until the very end"): his last box is plain (no spike, no orb), yet the route hopped along it following his path's wiggle,
  // then ran off the runway into the pit as the level ended. Now the play ends where you land on his last box: no press after,
  // you walk END_WALK s on it and the level ends there with the box still under you; the deco runs to the end
  let xEndOverride = 0;
  if (!a.includes("--longend")) { const END_WALK = +arg("endwalk", 0.5), cells = objects.filter(q => q.id === 1);
    const xMax = Math.max(...cells.map(q => q.x)), rowY = cells.find(q => q.x === xMax).y, onRow = new Set(cells.filter(q => q.y === rowY).map(q => Math.round((q.x - 15) / 30)));
    let c0 = Math.round((xMax - 15) / 30); while (onRow.has(c0 - 1)) c0--;
    const tl = M.pth.findIndex(p => p.grounded && p.x >= c0 * 30 && Math.abs(p.y - (rowY + 30)) < 2);
    if (tl > 0) { const xEndPlay = M.pth[tl].x + END_WALK * 311.58, n0 = F.events.length;
      const all = F.events.slice().sort((p, q) => p.tick - q.tick), keep = all.filter(e => e.tick <= tl), last = keep[keep.length - 1];
      if (last && last.type === "press") { const rel = all.find(e => e.tick > last.tick && e.type !== "press"); if (rel) keep.push(rel); }   // its release
      F = Object.assign({}, F, { events: keep });
      // his last box runs on 8 blocks past where the level is measured to end, so the player is still on it when GD ends the
      // level (GD ends it 90 past the last object): no fall at the very end
      const cut = Math.ceil(xEndPlay / 30) * 30; objects = objects.filter(q => q.x < cut || q.id === 1913);
      for (let x = cut + 15; x < cut + 240; x += 30) objects.push({ id: 1, x, y: rowY, props: {} });
      xEndOverride = cut / 30 + 4;
      console.log(`  ending: you land on his last box at ${(tl / TPS).toFixed(2)} s (x ${Math.round(M.pth[tl].x)}); ${n0 - F.events.length} inputs after it dropped, the level ends ${END_WALK} s of walking later (x ${cut})`);
      M = modesOf(objects, F); } }
  // v42 (Evgeni 2026-12-17, playing v41b on the laptop: "If I jump a bit early on the cloud, I die ... If I jump there anywhere,
  // I just don't need to die. It doesn't need to be a timing", "the portal which is in the air. And if I jump into it, I just
  // die", "some of the jumps are infinitely impossible than the others"): a fairness pass on the fitted layout, before anything
  // is drawn (the drawn worlds copy it, so picture and play stay one). 1) every transition gives its 0.5 s of grace
  // (tools/transitions.js grace: the hazard a held / tapped / let-go player dies on is taken out while the route still clears);
  // 2) every press gets a fair player window (tools/slackfix.js: the hazard just outside a window under FAIR_MS taken out while
  // the press stays needed). Never a block, orb, pad or portal, never the hidden seal rows. Cached by layout + route
  // v44 (GD run 2, 2026-12-18): GD took no jump from an upside-down cube 6 ticks after it left a ceiling edge (64.0 s), where
  // the sim's coyote rule jumped. Until a lab measures that rule, no planned press leans on it: a cube / ball press made in
  // the air within 24 ticks of leaving a surface moves earlier, onto the surface, while the route still clears
  if (!a.includes("--coyote")) { const w = GD.makeWorld(objects.concat([ZT]), F.header); let ev = F.events.slice().sort((p, q) => p.tick - q.tick), moved = 0;
    for (let k = 0; k < ev.length; k++) { if (ev[k].type !== "press") continue; const pth = GD.run(w, ev).path, t = ev[k].tick, st = pth[t];
      if (!st || st.grounded || !(st.mode === "cube" || st.mode === "ball")) continue; let last = -1; for (let u = t - 1; u >= Math.max(0, t - 24); u--) if (pth[u] && pth[u].grounded) { last = u; break; }
      if (last < 0 || ev.some(e => e.type === "press" && e.tick > last && e.tick < t)) continue;
      let ok = false; for (let d = t - last; d <= t - last + 6 && !ok; d++) { if (!pth[t - d] || !pth[t - d].grounded) continue;
        const e2 = ev.map((e, j) => j === k || (j === k + 1 && e.type === "release") ? { ...e, tick: e.tick - d } : e);
        if (k > 0 && e2[k].tick <= ev[k - 1].tick) continue; if (!GD.run(w, e2).dead) { ev = e2; ok = true; moved++;
          console.log(`  fair: press at ${(t / TPS).toFixed(2)} s (${st.mode}, ${t - last} ticks off the edge) moved ${d} ticks earlier onto the surface`); } }
      if (!ok) console.log(`  !! fair: press at ${(t / TPS).toFixed(2)} s is ${t - last} ticks off the edge (${st.mode}) and could not move`); }
    if (moved) F = Object.assign({}, F, { events: ev }); }
  if (!a.includes("--nofair")) { const FAIR_MS = +arg("fair", 100), crypto = require("crypto"), keyQ = q => q.id + "@" + Math.round(q.x) + "," + Math.round(q.y);
    const fsrc = ["tools/transitions.js", "tools/slackfix.js", "lib/windows.js", "lib/difficulty.js", "lib/physics.js"].map(f => fs.readFileSync(path.join(ROOT, f), "utf8")).join("|");
    const fh = crypto.createHash("sha1").update(JSON.stringify(objects.map(keyQ)) + JSON.stringify(F.events) + fsrc + "|hs1|" + FAIR_MS + "|" + (process.env.GDLM_BALLCOYOTE || "")).digest("hex").slice(0, 12), ff = path.join(ROOT, "local/rgbdream", `fair_${fh}.json`);
    let FR = fs.existsSync(ff) ? JSON.parse(fs.readFileSync(ff, "utf8")) : null;
    if (!FR) { const t0 = Date.now(), lv = { objects: objects.concat([ZT]), header: F.header }, guard = q => !!(q.seal || q.pit || q.spawn);
      const g = require("./transitions.js").grace(GD, lv, F.events, { keep: guard, all: true, rounds: 12 });
      const sl = require("./slackfix.js").fix({ GD, objects: lv.objects, header: lv.header, events: F.events, min: FAIR_MS, log: s => console.log("  fair: " + s) });
      // 3) a button held from the first frame (tools/holdstart.js, his v25 "start hold desyncs"): where it dies on a seal
      // spike, that seal run moves a block away (kept while the route clears)
      const hsMoved = []; { const keepIdx = lv.objects.map((q, i) => i).filter(i => { const f = GD.objInfo(lv.objects[i].id); return !(f && f.kind === "decoration") || lv.objects[i].spawn || (lv.objects[i].id >= 3800 && lv.objects[i].id < 3900); });
        const dyOf = new Map(); const at = i => dyOf.has(i) ? { ...lv.objects[i], y: lv.objects[i].y + dyOf.get(i) } : lv.objects[i];
        for (let r = 0; r < 4; r++) { const w = GD.makeWorld(keepIdx.map(at), lv.header);
          const q = GD.run(w, [{ type: "press", tick: 0 }, { type: "release", tick: 360 }]); if (!q.dead || !q.killer) break;
          const k = keepIdx.find(i => { const o = at(i); return o.id === q.killer.id && Math.abs(o.x - q.killer.x) < 1 && Math.abs(o.y - q.killer.y) < 1; });
          if (k === undefined || !lv.objects[k].seal) break; const ko = at(k), dy = lv.objects[k].seal === "under" || (lv.objects[k].seal === "face" && lv.objects[k].rot === 180) ? -30 : 30;
          const run = keepIdx.filter(i => lv.objects[i].seal === lv.objects[k].seal && Math.abs(at(i).y - ko.y) < 1 && Math.abs(at(i).x - ko.x) <= 90);
          run.forEach(i => dyOf.set(i, (dyOf.get(i) || 0) + dy));
          if (GD.run(GD.makeWorld(keepIdx.map(at), lv.header), F.events).dead) { run.forEach(i => dyOf.set(i, dyOf.get(i) - dy)); break; }
          console.log(`  fair: held from the start died on the seal at (${Math.round(ko.x)}, ${Math.round(ko.y)}): ${run.length} seal spikes moved a block away`); }
        dyOf.forEach((d, i) => { if (d) hsMoved.push([keyQ(lv.objects[i]), d]); }); }
      const removed = g.removed.map(r => `${r.id}@${r.x},${r.y}`).concat([...sl.remove].map(i => keyQ(lv.objects[i])));
      const moved = [...sl.moved].map(([i, d]) => [keyQ(lv.objects[i]), d]).concat(hsMoved);
      const scaled = [...sl.scaled].map(([i, k]) => [keyQ(lv.objects[i]), k]);
      const shifted = [...sl.shifted].map(([i, d]) => [keyQ(lv.objects[i]), d]);
      FR = { removed, moved, scaled, shifted, grace: g.removed.map(r => `${r.t.toFixed(2)} s: hazard ${r.id} at (${r.x}, ${r.y})`), graceLeft: (g.left || []).map(q => q.t ? q.t.toFixed(2) + " s" : String(q)), slack: sl.notes, secs: (Date.now() - t0) / 1000 };
      fs.writeFileSync(ff, JSON.stringify(FR)); }
    const gone = new Set(FR.removed), mv = new Map(FR.moved || []); objects = objects.filter(q => !gone.has(keyQ(q)) || q.seal || q.pit);
    if (mv.size) objects = objects.map(q => mv.has(keyQ(q)) ? { ...q, y: q.y + mv.get(keyQ(q)) } : q);
    const shf = new Map(FR.shifted || []), scl = new Map(FR.scaled || []);
    if (scl.size) objects = objects.map(q => scl.has(keyQ(q)) ? { ...q, props: { ...q.props, 32: String(scl.get(keyQ(q))) } } : q);
    if (shf.size) objects = objects.map(q => shf.has(keyQ(q)) ? { ...q, x: q.x + shf.get(keyQ(q)) } : q);
    // 4) a transition grace could not give by taking a hazard out (a gravity portal over a box with a step right after it):
    // the portal itself moves 1-3 blocks earlier, kept when the route clears and that transition then has its grace
    if (FR.graceLeft.length) { const T = require("./transitions.js"), PORT = new Set([10, 11, 12, 13, 47, 111, 660, 745, 1331, 1933]);
      const checks = objs => { const w = GD.makeWorld(objs.concat([ZT]), F.header), r = GD.run(w, F.events); return r.dead ? null : T.routeChecks(GD, w, F.events, r.path); };
      const bad = c => (c.noinput && c.noinput.dies) || (c.held && c.held.dies) || (c.tap && c.tap.dies);
      for (const tl of FR.graceLeft.map(parseFloat)) { const c0 = (checks(objects) || []).find(c => Math.abs(c.t - tl) < 0.05); if (!c0) continue;
        const pi = objects.findIndex(q => PORT.has(q.id) && Math.abs(q.x - c0.x * 30) < 60); if (pi < 0) continue; let done = false;
        for (const dx of [-30, -60, -90, 30, 60, 90, 120, 150, 180, 210]) { const objs = objects.map((q, i) => i === pi ? { ...q, x: q.x + dx } : q), cs = checks(objs);
          if (!cs) continue; const c1 = cs.find(c => Math.abs(c.t - tl) < 0.3 && c.change === c0.change); const nBad = cs.filter(bad).length, oBad = (checks(objects) || []).filter(bad).length;
          if (c1 && !bad(c1) && nBad < oBad) { console.log(`  fair: ${tl.toFixed(2)} s ${c0.change}: its portal at (${Math.round(objects[pi].x)}, ${Math.round(objects[pi].y)}) ${Math.abs(dx)} units ${dx < 0 ? "earlier" : "later"} -- grace back`);
            objects = objs; FR.graceLeft = FR.graceLeft.filter(g => Math.abs(parseFloat(g) - tl) > 0.01); done = true; break; } }
        if (!done) console.log(`  fair: ${tl.toFixed(2)} s ${c0.change}: no portal nudge gives it grace`);
        // 5) v46 (GD fairness run: a jump held through the 48.2 s ball portal flipped the ball up into the over seal): a
        // short lip of blocks over the entry, one row under the roof he drew next, so a held flip rides it and lives its
        // grace; kept only when the route clears and the transition then has its grace. His boxes are never moved.
        if (!done) { const px = objects[pi].x, py = c0.y != null ? c0.y * 30 : objects[pi].y;
          outer: for (const y of [py + 180, py + 150, py + 120, py + 210]) for (const [a0, a1] of [[90, 150], [90, 180], [60, 150]]) {
            const lip = []; for (let x = Math.round((px + a0) / 30) * 30 - 15; x <= px + a1; x += 30) lip.push({ id: 1, x, y: Math.round((y - 15) / 30) * 30 + 15, props: {}, lip: true });
            if (lip.some(b => objects.some(q => Math.abs(q.x - b.x) < 20 && Math.abs(q.y - b.y) < 20))) continue;
            const objs = objects.concat(lip), cs = checks(objs); if (!cs) continue; const c1 = cs.find(c => Math.abs(c.t - tl) < 0.3 && c.change === c0.change);
            if (c1 && !bad(c1)) { console.log(`  fair: ${tl.toFixed(2)} s ${c0.change}: a ${lip.length}-block lip at y ${lip[0].y} over x ${lip[0].x}-${lip[lip.length - 1].x} -- grace back`);
              objects = objs; FR.graceLeft = FR.graceLeft.filter(g => Math.abs(parseFloat(g) - tl) > 0.01); done = true; break outer; } } } } }
    for (const n of FR.grace) console.log("  fair: grace " + n);
    if (FR.graceLeft.length) console.log("  !! fair: transitions still without grace at " + FR.graceLeft.join(", "));
    for (const n of FR.slack) console.log("  fair: " + n);
    console.log(`  fair: ${FR.removed.length} hazards taken out, ${(FR.moved || []).length} objects moved (${FR.secs.toFixed(0)} s)`); M = modesOf(objects, F); }
  // v49 (Evgeni 2026-12-19: "After the exits of the dreams ... we need like a moment to at least see what we are doing ... in
  // the exits it looks bad"): after each jump OUT lands, the route hopped along his flat box (his line drawn a little above it
  // made hops cheaper than walking). Presses in the CALM s after that landing are dropped, one at a time, kept dropped while the
  // whole route still clears; a press the layout needs (a spike) stays
  if (!a.includes("--nocalm")) { const CALMS = String(arg("calm", "2.5,1")).split(",").map(Number), w = GD.makeWorld(objects.concat([ZT]), F.header), xEnd = Math.max(...objects.filter(q => q.id === 1).map(q => q.x)) - 200;
    const clears = ev => { const r = GD.run(w, ev); return !r.dead && r.path[r.path.length - 1].x >= xEnd; };
    let ev = F.events.slice().sort((p, q) => p.tick - q.tick), dropped = 0;
    for (const [n, i] of [M.iOut1, M.iOut2].entries()) { const CALM = CALMS[n] != null ? CALMS[n] : CALMS[0], pth = GD.run(w, ev).path, tp = ev.find(e => e.type === "press" && pth[e.tick] && pth[e.tick].x > M.modeAt[i].x && pth[e.tick].mode === "cube");
      if (!tp) continue; const tl = landOf(pth, tp.tick);
      for (const e of ev.filter(e => e.type === "press" && e.tick > tl - 2 && e.tick <= tl + CALM * TPS)) {
        const k = ev.indexOf(e), rel = ev.slice(k + 1).find(q => q.type !== "press"), e2 = ev.filter(q => q !== e && q !== rel);
        if (clears(e2)) { ev = e2; dropped++; console.log(`  calm: press at ${(e.tick / TPS).toFixed(2)} s dropped (${((e.tick - tl) / TPS).toFixed(2)} s after the jump-out landing at ${(tl / TPS).toFixed(2)} s)`); }
        else console.log(`  calm: press at ${(e.tick / TPS).toFixed(2)} s kept (the route needs it)`); } }
    if (dropped) { F = Object.assign({}, F, { events: ev }); M = modesOf(objects, F); } }
  // v50 (the 49.15 s held ball entry, 2026-12-21): the fairness pass above runs before the calm pass, so a transition the calm
  // pass changes was never checked again (v49: a flip held from the 48.48 s ball portal died on his hanging spike at +0.35 s).
  // The grace check runs once more on the final route: the hazard a held / let-go player dies on inside the grace is taken out
  // while the route still clears (never a seal, the pit or the spawn)
  if (!a.includes("--nofair")) { const lv = { objects: objects.concat([ZT]), header: F.header };
    const g = require("./transitions.js").grace(GD, lv, F.events, { keep: q => !!(q.seal || q.pit || q.spawn), all: true, rounds: 6 });
    if (g.removed.length) { const gone = new Set(g.removed.map(r => `${r.id}@${r.x},${r.y}`)); objects = objects.filter(q => q.seal || q.pit || !gone.has(`${q.id}@${q.x},${q.y}`));
      for (const r of g.removed) console.log(`  fair (final route): grace ${r.t.toFixed(2)} s: hazard ${r.id} at (${r.x}, ${r.y}) taken out`); M = modesOf(objects, F); }
    if ((g.left || []).length) console.log("  !! fair (final route): transitions still without grace at " + g.left.map(q => q.t ? q.t.toFixed(2) + " s" : String(q)).join(", ")); }
  // v38: is the run on HIS way? Where it rides the other side of a structure from his drawn path, the build stops (his
  // "Plan the intended path and then compare whether the solver is what we see or not")
  if (SKETCH.endsWith("rgbdream_v29.sketch.json")) { const L1 = require("../lib/sketchink.js").readLayout(sk, {}), lift = Math.max(0, 2 - Math.min(...L1.cells.map(c => c[1]))) * 30;
    const toL = x => { x += LEAD_U; return x - CUTS.filter(c => c * 30 + 30 <= x).length * 30; };
    const yAt = require("../lib/pathroute.js").lineOf(L1.path.map(([x, y]) => [toL(x), y + lift]));
    const bad = require("../lib/pathroute.js").wrongSide(objects, M.pth, yAt);
    if (bad.length) { const txt = bad.map(b => `${(b.t0 / TPS).toFixed(2)}-${(b.t1 / TPS).toFixed(2)} s (x ${Math.round(b.x0)}-${Math.round(b.x1)})`).join(", ");
      if (!a.includes("--offway")) throw new Error("the route leaves his way (a structure between it and his drawn path): " + txt);
      console.log("  !! off his way: " + txt); } else console.log("  his way: the route is on his drawn path's side of every structure"); }
  for (const c of F.changes) console.log("  sketch: " + c.text);
  console.log(`  sketch: ${(F.thinned || []).length} structures made one block thick, ${(F.sealMoved || []).length} seal spots moved, band edge ridden ${F.bandRides || 0} ticks`);
  const { modeAt, iSp, iBall, iOut1, iOut2, pth, presses } = M;
  const portalNear = x => objects.filter(q => [12, 47, 1331, 13, 111, 660, 745].includes(q.id) && Math.abs(q.x - x) < 45).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0];
  const leaps = [[iBall, 0, 1], [iSp, 1, 2], [iOut1, 2, 1], [iOut2, 1, 0]].map(([i, from, to], n) => {
    if (a.includes("--modeleap")) { const p = portalNear(modeAt[i].x), px = p ? p.x : modeAt[i].x; return { i, from, to, xs: px - 15, x0: px - 15, portal: px }; }
    // xs: the world switch x, just past the leap's take-off press (build() takes the last press before xs - 15)
    const tp = n < 2 ? presses.filter(t => pth[t].x < anchors[n] - 30).pop() : presses.find(t => pth[t].x > modeAt[i].x && pth[t].mode === "cube");
    if (tp == null) throw new Error(`no cube press for leap ${from} -> ${to}`);
    const tl = landOf(pth, tp);
    if (pth[tp].mode !== "cube" || pth[tl].mode !== "cube") console.log(`  !! leap ${from} -> ${to} is not a cube leap: takes off as ${pth[tp].mode}, lands as ${pth[tl].mode}`);
    return { i, from, to, xs: pth[tp].x + 16, x0: pth[tp].x + 16, portal: -1e9 }; });
  const worldAt = x => { let k = 0; for (const L of leaps) if (x >= L.xs + 60) k = L.to; return k; };
  const xEnd = xEndOverride || Math.ceil(Math.max(...objects.filter(q => q.id === 1).map(q => q.x)) / 30) + 4;
  const secs = []; { let x = 0, k = 0, n = 0; for (const m of modeAt) { secs.push({ id: "s" + n++, type: "sketch", world: worldAt(x + 1), mode: secs.length ? secs[secs.length - 1].modeNext : "cube", x0: Math.round(x / 30), x1: Math.round(m.x / 30), modeNext: m.mode }); x = m.x; k++; }
    secs.push({ id: "s" + n, type: "sketch", world: worldAt(x + 1), mode: modeAt.length ? modeAt[modeAt.length - 1].mode : "cube", x0: Math.round(x / 30), x1: xEnd }); void k; }
  secs.forEach((sc, i) => { if (i === 0) sc.mode = "cube"; });
  return { C: { objects, header: F.header, xEnd, secs }, events: F.events, fixes: F.changes.length, leaps, worldAt, secs, sketch: true };
}

// ---------------------------------------------------------------- scenery, clouds
// each world's own scenery, behind its play: red crystal spires, green trees on hills, blue towers under stars. Parts
// [id, dx, dy, sc, props] about (x, ground)
function sceneOf(k, x0, x1, R) {
  const out = [], add = (x, parts, hw) => out.push({ k, x, parts, hw });
  // v23c (laptop v23b run: "dark leaning single-colour poles" still there): these flat props were the red shards, the
  // green stick trees and the blue towers -- one colour each, under the backdrop kit's shaded scenery. Gone.
  if (!process.env.RGB_PROPS) return out;
  for (let x = x0 + 60; x < x1 - 60; x += 150 + R() * 170) {
    if (k === 0) { const h = 3 + 6 * R(), lean = (R() - 0.5) * 16, w = 0.5 + 0.5 * R();   // a shard: a tall thin diamond (two turned bars)
      add(x, [[211, 0, 15 * h, 1, { 128: r2(w), 129: r2(h), 6: r2(lean) }], [211, 0, 30 * h + 6, 1, { 128: r2(w * 0.9), 129: r2(w * 0.9), 6: r2(45 + lean) }]], 20); }
    else if (k === 1) { const h = 1.6 + 1.6 * R();                              // a tree on a hill
      add(x, [[497, 0, -5, 2.6 + 0.8 * R(), { 25: "-14" }], [211, 0, 15 * h, 1, { 128: "0.3", 129: r2(h) }], [497, 0, 30 * h + 10, 1.0 + 0.5 * R(), {}], [497, 14, 30 * h - 2, 0.7, {}], [497, -14, 30 * h - 2, 0.7, {}]], 45); }
    else { const h = 4 + 6 * R(), w = 1 + 0.8 * R();                            // a tower with lit windows, a star above
      const parts = [[211, 0, 15 * h, 1, { 128: r2(w), 129: r2(h) }]];
      for (let j = 1; j < h - 0.5; j += 1.4) parts.push([211, 0, 30 * j, 1, { 128: r2(w * 0.35), 129: "0.18", 21: String(CH.edge(2, 1)), 25: "1" }]);
      if (R() < 0.6) parts.push([211, (R() - 0.5) * 60, 30 * h + 60 + 60 * R(), 1, { 128: "0.18", 129: "0.18", 6: "45", 21: String(CH.chl(2)) }]);
      add(x, parts, 30); }
  }
  return out;
}
// v17 (his note: "i dont want normal spikes"): every spike is drawn as its world's own hazard, from GD's right triangles (693):
// red crystal shards, green hooked thorns, blue icicle crowns; a pale body with a dark core. The real (hidden) spike keeps the
// hitbox; the drawing stays inside its 30-unit cell, tip where GD's tip is
// v46: bolder -- one big shard filling the cell (first) and fewer, larger side shards
const SPIKE_SHAPES = [
  [[[-11, -14], [11, -14], [1, 14]], [[-14.5, -14], [-4, -14], [-12.5, 0]]],
  [[[-12, -14], [10, -14], [4, 14]], [[3, -14], [14.5, -14], [13, -1]]],
  [[[-9, -14], [9, -14], [0, 14]], [[-14.5, -14], [-5, -14], [-11.5, 2]], [[5, -14], [14.5, -14], [11.5, 2]]]];
function dreamSpike(k, q) {
  const SVG = require("./svg2gd.js"), sc = q.props[32] ? +q.props[32] : 1, fx = q.flipX ? -1 : 1, fy = q.flipY ? -1 : 1;
  const t = (+(q.rot || 0)) * Math.PI / 180, tf = ([x, y]) => { x *= fx * sc; y *= fy * sc; return [x * Math.cos(t) + y * Math.sin(t), -x * Math.sin(t) + y * Math.cos(t)]; };
  const z = k ? 20 * k + 8 : -8, out = [];
  const tri = (T, ch, zz) => { for (const r of SVG.triToRight(T.map(tf).map(([x, y]) => [x, -y]), null, 1, 0.4))
    out.push([693, r.x, -r.y, 1, Object.assign({ 128: r2(r.w / 30), 129: r2(r.h / 30), 6: r2(((r.rot % 360) + 360) % 360), 21: String(ch), 25: String(zz) }, r.fx ? { 4: "1" } : {})]); };
  // v46 (his: "I can't see the spikes", "looks very drawn"): GD's spike look in each world's shape -- a near-black body with a
  // bright rim all round (GD draws its spike black with a white outline), a small core in the world's colour in the main shard
  const cen = T => [(T[0][0] + T[1][0] + T[2][0]) / 3, (T[0][1] + T[1][1] + T[2][1]) / 3], sc_ = (T, f, dy = 0) => { const [cx, cy] = cen(T); return T.map(([x, y]) => [cx + (x - cx) * f, cy + dy + (y - cy) * f]); };
  for (const T of SPIKE_SHAPES[k]) tri(sc_(T, 1.26, -0.7), CH.spk(k), z - 1);
  for (const T of SPIKE_SHAPES[k]) tri(T, CH.fill(k), z);
  tri(sc_(SPIKE_SHAPES[k][0], 0.42, -1.5), CH.glow(k), z + 1);
  return out;
}
// cloud puffs round a rectangle (the dream lab v14e border: waves along the edge, big round corners), each puff in three tones
function puffs(u0, v0, u1, v1, R) {
  // v31 (his: "i want the clouds prettier and covering the whole surrounding"): one unbroken bank of cloud all the way round --
  // puffs a little over a radius apart (no gaps, no tiny dots between big ones), their size swelling slowly along the edge,
  // pushed a bit outwards so the bank covers the edge; a second, smaller row inside the first gives the soft scalloped rim;
  // big round puffs on the corners
  const out = [], W = u1 - u0, H = v1 - v0, per = 2 * (W + H), at = d => { d = ((d % per) + per) % per;
    if (d < W) return [u0 + d, v0, 0, -1]; if ((d -= W) < H) return [u1, v0 + d, 1, 0]; if ((d -= H) < W) return [u1 - d, v1, 0, 1]; d -= W; return [u0, v1 - d, -1, 0]; };
  // v47 (his 12-18 call: "I want the clouds to be a bit less ... symmetric ... too balanced"): the bank swells in a few
  // uneven billows (random places, widths and heights, never a regular wave), a heavier top than bottom, puffs pushed out
  // by different amounts, and the corners of different sizes (one big billow, one small)
  // v48 (his 12-19: "the clouds are still spread way too uniformly around the structure, in all dreams"): a few big billows
  // that bulge INTO the window (clumps of large puffs pushed inward, a second and third layer there), long thin stretches
  // between them where the bank is a slim rim, and puff sizes that jump (a big one beside small ones), never an even ring
  const nb = 3 + Math.floor(R() * 2), bil = Array.from({ length: nb }, () => ({ c: R() * per, w: per * (0.03 + 0.07 * R()), h: 0.5 + 0.8 * R() }));
  const side = d => { d = ((d % per) + per) % per; return d < W ? 1.1 : d < W + H ? 0.9 : d < 2 * W + H ? 0.78 : 0.95; };   // top heavy, bottom light
  const bl = d => bil.reduce((u, b) => { const e = Math.min(Math.abs(d - b.c), per - Math.abs(d - b.c)); return u + b.h * Math.exp(-(e * e) / (b.w * b.w)); }, 0);
  const size = d => side(d) * (0.5 + bl(d));
  for (let d = 0; d < per;) { const jump = R() < 0.18 ? 1.45 : 0.75 + 0.4 * R(), sc = size(d) * jump, [u, v, nx, ny] = at(d), r = 25 * sc, push = 0.05 + 0.5 * R();
    out.push([u + nx * push * r, v + ny * push * r, sc]); d += (0.8 + 0.45 * R()) * r; }
  for (let d = 12; d < per;) { const b = bl(d + 40), sc = (0.35 + 0.45 * b) * side(d) * (0.7 + 0.6 * R()), [u, v, nx, ny] = at(d), r = 25 * sc;
    out.push([u - nx * (0.6 + 0.5 * R()) * r, v - ny * (0.6 + 0.5 * R()) * r, sc]); d += (b > 0.4 ? 0.9 : 2.2 + 1.5 * R()) * r; }
  // the billows' clumps: 2-4 more puffs each, deeper in the window
  for (const b of bil) { const n = 2 + Math.floor(R() * 3); for (let j = 0; j < n; j++) { const d = b.c + (R() - 0.5) * 1.4 * b.w, [u, v, nx, ny] = at(d), sc = (0.55 + 0.5 * R()) * b.h * side(d), r = 25 * sc;
    out.push([u - nx * (1.1 + 0.9 * R()) * r, v - ny * (1.1 + 0.9 * R()) * r, sc]); } }
  const cs = [1.6, 1.0, 1.3, 0.85].map(c => c + 0.2 * R()), sh = Math.floor(R() * 4);
  [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach(([u, v], i) => out.push([u, v, cs[(i + sh) % 4]]));
  return out;
}

// ---------------------------------------------------------------- the level
function build() {
  const GP = a.includes("--gen") ? gameplay() : gameplaySketch(), C = GP.C, ev = GP.events, wr = GD.run(GD.makeWorld(GP.sketch ? C.objects.concat([o(1913, X0, 900, { 371: r2(Z), 10: "0" })]) : C.objects, C.header), ev), pth = wr.path;   // v29: run under the level's zoom (it sets the ball band)
  const xAt = t => pth[Math.min(t, pth.length - 1)].x, presses = ev.filter(e => e.type === "press").map(e => e.tick);
  const LEN = C.xEnd * 30, END = pth.length / TPS;
  SKETCHED = !!GP.sketch; GY = Math.round(pth[0].y - 15);   // v29: everything drawn round the floor he starts on
  // the camera's bottom when the locks fire: GD's ground modes follow the cube 205 under it, never under the ground's rest view
  // (lib/camera.js want: -90 for a run on the ground; his first box is high, so the camera starts higher). UNCHECKED in GD at
  // zoom 0.6 with a spawn group: if GD starts it at rest, the whole picture sits (start y - 115) lower on screen
  CAMB = SKETCHED ? Math.max(0, pth[0].y - 205 - CAMB0) + CAMB0 : GY + CAMB0;
  const y0 = pth.find(p => p.x >= X_LOCK - 40).y, y1 = pth.find(p => p.x >= X_LOCK + 40).y;
  if (Math.abs(y0 - (GY + 15)) > 0.5 || Math.abs(y1 - (GY + 15)) > 0.5) {
    const msg = `the run is not on its start floor (y ${GY + 15}) round the locks (x ${X_LOCK}): ${y0}, ${y1}`;
    if (!SKETCHED) throw new Error(msg); console.log("  !! " + msg); }
  // the leaps: YOUR press before the two spikes, where you land
  const LP = GP.leaps.map(L => { const tp = presses.filter(t => pth[t].x < L.xs - 15).pop(); let tl = tp + 2; if (!pth[tp].grounded) while (pth[tl] && pth[tl].grounded && tl < tp + 24) tl++; while (pth[tl] && !pth[tl].grounded) tl++;   // v33: a press buffered just before a landing leaves from that landing
    return Object.assign({}, L, { tp, tl, xp: pth[tp].x, xl: pth[tl].x, h: t => pth[Math.min(t, pth.length - 1)].y - (pth[tp].y) }); });
  if (process.env.LEAPDBG) LP.forEach(L => console.log("  leap", L.from, "->", L.to, "press", (L.tp / TPS).toFixed(2), pth[L.tp].mode, "x", Math.round(L.xp), "portal x", Math.round(L.portal), "land", (L.tl / TPS).toFixed(2), pth[L.tl].mode, "x", Math.round(L.xl), "y", Math.round(pth[L.tp].y), "->", Math.round(pth[L.tl].y)));
  const lin = LP.slice(0, D), lout = LP.slice(D);
  // v31 (Evgeni 2026-12-14: "in the first dream we also are like 1.5 bars late", "late in the blue dream transition by like a
  // second"): a sketched level's dives sit where HE drew the portals, ~1.1 s after the song's two big hits on his beats board,
  // so the song start (kA13) is set from the dives themselves: each jump IN lands on its hit (song 24.83 s and 49.44 s,
  // Ichor's drop and its biggest hit), the mean of the two
  if (SKETCHED && !a.includes("--songstart")) { const HITS = [24.83, 49.44], d = lin.map((L, i) => HITS[i] - L.tl / TPS);
    // v36 (his pick 12-15: "On the drop (song 24.8 s)"; the mean of the two left the first dive ~1 beat early): the song start
    // is set by the FIRST dive on Ichor's drop; the second then lands where the sketch puts it
    OFFSET = +d[0].toFixed(4); BEAT0 = 0.2129 - OFFSET;
    console.log(`  song start ${OFFSET} s: dives IN land at song ${lin.map(L => (OFFSET + L.tl / TPS).toFixed(2)).join(", ")} (hits ${HITS.join(", ")})`); }
  // frozen spans of each world (real x): from the press that leaves it to the landing back in it (+ the dream you jump out of:
  // from your press, while you are in the air)
  const frozen = k => (k < D ? [[lin[k].xp, lout[D - 1 - k].xl]] : []).concat(k > 0 ? [[lout[D - k].xp, lout[D - k].xl + 1.5 * V1]] : []);
  const eOf = (k, x) => frozen(k).reduce((e, [p, q]) => e + Math.min(Math.max(x - p, 0), q - p), 0);
  const off = (k, x) => { const sp = frozen(k).find(([p, e]) => x > p && x < e); return eOf(k, sp ? sp[0] : x); };
  const camL0 = X_LOCK - BACK, wx = u => camL0 + u, wy = v => CAMB + v, lg = k => (k ? "." + G.layer(k) : "");
  const objs = [], trig = [], HDR = {};
  // the real run: collision only, hidden
  for (const q of C.objects) if (q.spawn) objs.push(o(3801, q.x, q.y, { 57: String(SPAWN_G), 135: "1" })); else objs.push(o(q.id, q.x, q.y, Object.assign({}, q.props, { 21: String(CH.real), 57: G.real, 507: "1", 116: "1" }, q.rot ? { 6: r2(q.rot) } : {}, q.flipX ? { 4: "1" } : {}, q.flipY ? { 5: "1" } : {})));
  // GD culls by an object's centre: every bar in pieces at most BARW wide
  let BARW = 60;
  const bar1 = (x0, y0_, x1, y1_, ch, groups, z, layer) => o(211, (x0 + x1) / 2, (y0_ + y1_) / 2, Object.assign({ 128: r2((x1 - x0) / 30), 129: r2((y1_ - y0_) / 30), 21: String(ch), 24: layer, 25: String(z) }, groups ? { 57: groups } : {}));
  const bar = (x0, y0_, x1, y1_, ch, groups, z, layer = "-3") => { const n = Math.ceil((x1 - x0) / BARW), w = (x1 - x0) / n, out = [];
    for (let i = 0; i < n; i++) out.push(bar1(x0 + i * w - (i ? 1 : 0), y0_, x0 + (i + 1) * w, y1_, ch, groups, z, layer)); return out; };
  // the red world's sky and ground: screen-fixed (frame), in its own channels (it freezes and washes like the others)
  { const SKW = 100, SKH = 200, x0 = camL0 - 2 * W, x1 = camL0 + 3 * W, ya = CAMB - H, yb = CAMB + 3 * H, ny = Math.ceil((yb - ya) / SKH), hh = (yb - ya) / ny;
    BARW = SKW; for (let j = 0; j < ny; j++) objs.push(...bar(x0, ya + j * hh - (j ? 1 : 0), x1, ya + (j + 1) * hh, CH.plate(0), String(G.frame), -100, "-5")); BARW = 60;
    if (!SKETCHED) objs.push(...bar(x0, ya, x1, GY, CH.gnd(0), String(G.frame), -90, "-5")); }   // v29: no ground band (his "no ground")
  // windows 1..D: plate, ground band, clouds in three tones
  const RP = rng(SEED + 3), PF = puffs(0, 0, W, H, RP), PF0 = puffs(14, 12, W - 14, H - 12, rng(SEED + 4));   // PF0: red's, a little in from the screen's edge
  // v28 (his: "make the external, the first red also with the clouds on the perimeter"): world 0 gets the same puff border
  // round the screen's edge (screen-fixed in the frame group, its own cloud channels, so it washes when red freezes)
  for (let k = 0; k <= D; k++) {
    const s = Math.pow(S, k), [x0, yA] = mapK(k, 0, 0), [x1, yB] = mapK(k, W, H), [, gy1] = mapK(k, 0, GY - CAMB), gs = k ? G.frame + lg(k) + "." + G.win(k) : String(G.frame);
    if (k) objs.push(...bar(wx(x0), wy(yA), wx(x1), wy(yB), CH.plate(k), gs, 20 * k + 1));
    if (k && !SKETCHED) objs.push(...bar(wx(x0), wy(yA), wx(x1), wy(gy1), CH.gnd(k), gs, 20 * k + 4));
    for (const [u, v, sc] of (k ? PF : PF0)) { const [p, q] = mapK(k, u, v), r = 25 * sc * s;
      objs.push(o(497, wx(p) + 0.08 * r, wy(q) - 0.22 * r, { 32: r2(sc * s * 1.06), 21: String(CH.cs(k)), 57: gs, 24: "-2", 25: String(20 * k + 16) }));   // shade under
      objs.push(o(497, wx(p), wy(q), { 32: r2(sc * s), 21: String(CH.cb(k)), 57: gs, 24: "-2", 25: String(20 * k + 17) }));                                 // body
      objs.push(o(497, wx(p) - 0.18 * r, wy(q) + 0.24 * r, { 32: r2(sc * s * 0.52), 21: String(CH.chl(k)), 57: gs + "." + G.hi(k), 24: "-2", 25: String(20 * k + 18) })); }   // light on top
  }
  // v16 BACKDROPS (his note: "the deco is kinda ugly", "something more impressive"): a still picture behind each world's play,
  // drawn by the background art kit (tools/bgart.js) in the world's own hue -- red: a blood sun over jagged peaks and a burnt
  // ridge; green: a pale sun, far mountains, rolling hills with trees; blue: a moon over two skyline depths with lit windows.
  // Far layers close to the sky, nearer ones a step lighter; in window coordinates (scaled s^k into each window, screen-fixed
  // for red), so it freezes, washes and opens with its world.
  { const BA = require("./bgart.js"), RB = BA.rng(SEED + 21);
    // v17c (his: "grab the deco designs the other thread is building"): each world's backdrop is now a whole scene of the
    // background art kit (tools/bgart.js SCENES: red = hell, green = meadow, blue = city), its layers in the kit's order and
    // options, coloured in the world's own hue by depth (far = near the sky, near = lighter); still pictures (no parallax yet:
    // they are clipped to the window). Layers marked for the play's own layer (z B2) are left out.
    // v18 (his: the kit's sun "very crude with big black"): the kit's orb (dark see-through rings on an opaque channel) is left
    // out; each world gets its own soft sun / moon instead -- a core in the world's light hue and four halo rings that step
    // gently back into the sky (channels bd 4-7, so the halo freezes and washes with its world), a faint lit cap up-left.
    // v20 (his: "the deco is still a bit soft and empty", "the moons are too strong"): each world's own fuller layer list on the
    // kit's rows (more depths, fewer gaps, a near row of detail), and more contrast from far to near (far near the sky, the
    // nearest row well lit); the sun / moon smaller and dimmer, its halo barely off the sky
    const L_ = (row, d, base, o) => ({ row, d, base, o });
    const SCN = [
      [L_("clouds", 0.6, 250, { size: 120, gap: 2 }), L_("mountains", 0.9, 40, { h: 250, snow: false }), L_("mountains", 0.75, 30, { h: 150, snow: false }),
       L_("city", 0.6, 25, { size: 170, winShare: 0.1, open: 0.12 }), L_("trees", 0.42, 15, { kind: "pine", size: 140, gap: 0.45, rocks: true, open: 0.15 }),
       L_("trees", 0.2, 5, { kind: "pine", size: 190, gap: 0.6, rocks: true, open: 0.2 })],
      [L_("clouds", 0.6, 250, { size: 110, gap: 2 }), L_("mountains", 0.88, 40, { h: 210 }), ...(SKETCHED ? [] : [L_("hills", 0.72, 50, { h: 100 })]),   // v41: with no ground strip a hill is a bare dark disc
       L_("trees", 0.5, 30, { kind: "round", size: 110, gap: 0.35, open: 0.12 }),
       L_("trees", 0.25, 15, { kind: "round", size: 150, bushes: true, rocks: true, grass: 42, open: 0.15 })],
      [L_("clouds", 0.65, 260, { size: 100, gap: 2.5 }), L_("mountains", 0.93, 50, { h: 170, snow: false }), L_("city", 0.82, 40, { size: 210, winShare: 0.14, open: 0.02 }),
       L_("city", 0.58, 30, { size: 175, winShare: 0.26, open: 0.05 }), L_("city", 0.32, 10, { size: 160, winShare: 0.38, open: 0.12 })]];
    // v22b (his: "those bland single color poles ... way lower quality than the rest"): no poplars, round trees only
    const PLANS = SCN.map(Ls => Ls.map(L => [L.row, 0.08 + 0.55 * Math.pow(1 - L.d, 0.8), Object.assign({}, L.o, SKETCHED ? { ground: false } : {}), Math.max(0, L.base - 20)]));   // v29: no ground strips under the rows (his "no ground")
    const SUN = [{ r: 46, at: 0.72 }, { r: 36, at: 0.74 }, { r: 32, at: 0.76 }];
    const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    for (let k = 0; k <= D; k++) {
      const w = WORLD[k], s = Math.pow(S, k), gnd = GY - CAMB, [rx0, ry0, rx1, ry1] = k ? (() => { const [a0, b0] = mapK(k, 0, 0), [a1, b1] = mapK(k, W, H); return [wx(a0), wy(b0), wx(a1), wy(b1)]; })() : [wx(-60), SKETCHED ? wy(0) : GY, wx(W + 60), wy(H)];
      const lit = CH.bd(k, 14), glow = CH.bd(k, 15); BD[lit] = k === 2 ? mix(w.sky, w.ch, 0.72) : mix(w.sky, w.hi, 0.45); BD[glow] = mix(w.sky, w.ch, 0.5);   // v41b: the blue city's windows lit (the blue dream read dark and empty)
      // v23 (his: "the point of the deco is that its moving in the dreams well, its just static now"): each row of a world's
      // scenery drifts gently to and fro, the near rows more than the far ones (parallax), the clouds most; it stops while
      // its world is frozen. A row is clipped AMP inside its window, so its drift never crosses the window's edge.
      // Trees and hills get twice the kit's light / shade (his: "textureless blobs").
      const emit = (pieces, ch, row = null, name = "") => {
        const amp = row ? row.amp * s : 0, tk = /trees|hills/.test(name) ? 2.2 : 1;
        for (const q of BA.toObjects(pieces, { ch, lit, glow, z: k ? -3 : -5, zo0: 0, tk })) {
          const [u, v] = k ? mapK(k, q.x, q.y) : [q.x, q.y], X = wx(u), Y = wy(v), p = q.props;
          p[128] = r2(+p[128] * s); p[129] = r2(+p[129] * s); p[25] = String(k ? 20 * k + 2 : -80); p[57] = (k ? G.frame + lg(k) + "." + G.win(k) : String(G.frame)) + (row ? "." + row.g : "");
          const t = (q.rot || 0) * Math.PI / 180, hw = 15 * +p[128], hh = 15 * +p[129], ex = Math.abs(hw * Math.cos(t)) + Math.abs(hh * Math.sin(t)), ey = Math.abs(hw * Math.sin(t)) + Math.abs(hh * Math.cos(t));
          let x = X, y = Y;
          if (q.id === 211 && !(q.rot % 180)) {           // a plain bar: cut to the window
            const a0 = Math.max(X - ex, rx0 + (k ? amp : 0)), a1 = Math.min(X + ex, rx1 - (k ? amp : 0)), b0 = Math.max(Y - ey, ry0), b1 = Math.min(Y + ey, ry1);
            if (a1 - a0 < 1 || b1 - b0 < 1) continue; x = (a0 + a1) / 2; y = (b0 + b1) / 2; p[128] = r2((a1 - a0) / 30); p[129] = r2((b1 - b0) / 30); }
          else if (X - ex < rx0 + (k ? amp : 0) || X + ex > rx1 - (k ? amp : 0) || Y - ey < ry0 || Y + ey > ry1) continue;
          p[1] = String(q.id); p[2] = String(+x.toFixed(2)); p[3] = String(+y.toFixed(2)); if (q.rot) p[6] = r2(q.rot); if (q.flipX) p[4] = "1";
          objs.push({ id: q.id, x, y, rot: q.rot || 0, flipX: !!q.flipX, flipY: false, props: p });
        }
      };

      const sun = () => { const sn = SUN[k], cx = sn.at * W, cy = gnd + [300, 250, 300][k], core = mix(w.sky, w.hi, 0.75), disk = (r, dx = 0, dy = 0, t = 0) => ({ k: "disk", x: cx + dx, y: cy + dy, w: 2 * r, h: 2 * r, t });
        [[1.7, 0.05], [1.4, 0.1], [1.18, 0.18]].forEach(([m, f], j) => { const ch = CH.bd(k, 10 + j); BD[ch] = mix(w.sky, core, f); emit([disk(sn.r * m)], ch); });
        const cc = CH.bd(k, 13); BD[cc] = mix(w.sky, core, 0.55);
        emit([disk(sn.r * 1.05), disk(sn.r * 0.93, 0, 0, 0.1), disk(sn.r * 0.62, -0.14 * sn.r, 0.14 * sn.r, 0.2)], cc); };   // rim, body, lit cap (hsv lifts)
      // v23: motes that live in each world -- embers rising in red, fireflies wandering in green, sparks drifting down in blue;
      // each its own group: fades in, moves, fades out, comes back unseen, staggered (no two together); they hold while their
      // world is frozen. Kept 70 units (x s) inside the window, so their path never leaves it.
      { const n = 15, RM = rng(SEED + 40 + k), [mx0, my0] = k ? mapK(k, 0, 0) : [0, 0], [mx1, my1] = k ? mapK(k, W, H) : [W, H];
        const path = [[0, 1], [1, 0.4], [0, -1]][k];
        for (let i = 0; i < n; i++) { const g = G.mote(k, i), m = 70 * s, u = mx0 + m + RM() * (mx1 - mx0 - 2 * m), v = my0 + m + (0.25 + 0.6 * RM()) * (my1 - my0 - 2 * m);
          const dx = (path[0] + (k === 1 ? RM() * 2 - 1 : 0)) * 45 * s, dy = (path[1] + (k === 1 ? RM() - 0.5 : 0)) * 45 * s, sz = (2.5 + 2 * RM()) * s;
          // v23b (laptop run: the motes read as dark specks): a soft halo and a bright core on their own channels, bigger
          const mc = CH.mote(k, 0), mh = CH.mote(k, 1); BD[mc] = mix(w.hi, [255, 255, 255], 0.55); BD[mh] = mix(w.sky, w.hi, 0.45);
          const dk = (r, c) => ({ k: "disk", x: 0, y: 0, w: 2 * r, h: 2 * r, t: 0, ch: c });
          for (const q of BA.toObjects([dk(sz * 1.5, "glow"), dk(sz * 0.6, "lit")], { ch: mc, lit: mc, glow: mh, z: k ? -3 : -5, zo0: 0 })) { const p = q.props;
            p[57] = (k ? G.frame + lg(k) + "." + G.win(k) : String(G.frame)) + "." + g; p[25] = String(k ? 20 * k + 7 : -70);
            const X = wx(u + q.x), Y = wy(v + q.y); p[1] = String(q.id); p[2] = String(+X.toFixed(2)); p[3] = String(+Y.toFixed(2));
            objs.push({ id: q.id, x: X, y: Y, rot: 0, flipX: false, flipY: false, props: p }); }
          MOTES.push({ k, g, dx, dy, per: 3.5 + 2 * RM(), at: RM() }); } }
      PLANS[k].forEach(([row, f, opt, lift], i) => {
        const ch = CH.bd(k, i); BD[ch] = mix(w.sky, w.hi, BGF * f * [1, 0.7, 0.62][k]);   // v46 (his 12-17: "I can't see the spikes", "still pretty bland"): the scenery a step back into the sky so the play reads first   // v41b: the blue rows a step out of the sky (was 0.4: a murky blue)   // v21: quieter backdrop deeper in, so the play reads
        // v24 (his: "the deco is still weak compared to the moving background in the real one"): the nearest row is not a
        // still picture any more: it is laid along the world's own play and scrolls with it (emitted with the play below)
        if (i === PLANS[k].length - 1) { NEAR[k] = { row, opt, lift, ch, gnd, lit, glow }; return; }
        if (i === [3, 1, 2][k]) sun();
        // v25 (his, on v24c: "the green trees in the first dream. some moving some static"): every row of trees or buildings
        // scrolls with the play, the farther the slower (f = how far it moves per unit the play moves); only the sky,
        // the clouds, the mountains and the hills stay put far behind
        if (row === "trees" || row === "city") { const dN = SCN[k][PLANS[k].length - 1].d, d = SCN[k][i].d;
          PAR.push({ k, i, row, opt, lift, ch, gnd, lit, glow, f: Math.max(0.25, Math.min(0.85, (1 - d) / (1 - dN))) }); return; }                  // red: in front of the burnt city; green: behind all; blue: in front of the far skyline
        // only the clouds drift (trees, hills, buildings sliding to and fro would read as the ground swaying)
        const dr = row === "clouds" ? { name: row, g: G.drift(k, i), amp: 40, half: 7 } : null;
        if (dr) DRIFT.push(Object.assign({ k }, dr));
        emit(BA.ROWS[row](-60 - (dr ? dr.amp : 0), W + 60 + (dr ? dr.amp : 0), gnd + lift, opt, RB), ch, dr, row);
      });
    }
  }
  // the avatars: cube (icon 1), ball (a disc with a bar across, so it reads rolling), spider (a flat body on four legs)
  const SPOT = [], avPos = [];
  for (let k = 0; k <= D; k++) { const [u, v] = mapK(k, BACK, GY + 15 - CAMB), s = Math.pow(S, 0.7 * k), g = G.av(k) + lg(k), X = wx(u), Y = wy(v); SPOT[k] = [X, Y]; avPos[k] = [X, Y];   // v21 (his: the inner dreams "hard to see ... the gamemode"): the avatar a little bigger than its world (s^0.7k)
    const put = (m, id, dx, dy, p) => objs.push(o(id, X + dx * s, Y + dy * s, Object.assign({ 57: g + "." + (m === 3 ? G.spf(k) : G.avm(k, m)), 24: "5" }, p)));
    const zz = n => String(40 * k + 8 + n);
    // v32 (his: "the spider is broken again ... i asked to check it like 8th time"): every turn of an avatar's shape is about
    // ONE point, the player's own centre: a hidden dot alone in group avc. A turn about a shape's own group (GD / the viewer:
    // its first object) turned the spider about its eye, and the cube spins and leap turns on the whole avatar carried
    // over into the spider, so its legs pointed at the air (tools/avatarsync.js SPIDER checks it)
    objs.push(o(211, X, Y, { 57: g + "." + G.avc(k), 24: "5", 32: "0.02", 21: String(CH.avO(k)), 25: zz(0) }));
    // v46 (his 12-17: "the ball doesn't look like the ball", "the spider ... the worst"): the avatars are now his own icons
    // as GD draws them (the PC read them from his save + GD's icon art, 12-18: cube 1, ball 1, spider 1, colours lime / cyan,
    // no glow) rebuilt from flat shapes: the cube's black-ringed hole and cyan core, the ball a pinwheel saw of 8 hooked teeth
    // round a cyan 8-point star, the spider a head wide at the top with a round cyan eye on four hooked legs. Every part has
    // a black outline under it, as GD's icons do. Units: the 30-unit icon box, y up, about the player's centre.
    const OK = String(CH.avO(k)), LM = String(CH.av(k)), CY = String(CH.avI(k));
    const disc = (m, x, y, r, ch, z) => put(m, 497, x, y, { 32: r2(2 * r / 50 * s), 21: ch, 25: zz(z) });
    const sq = (m, x, y, w, h, rot, ch, z) => put(m, 211, x, y, Object.assign({ 128: r2(w / 30 * s), 129: r2(h / 30 * s), 21: ch, 25: zz(z) }, rot ? { 6: r2(rot) } : {}));
    // a right triangle by its right-angle corner P and its two legs u, v (GD's 693: right angle bottom-right, flipped bottom-left)
    const tri = (m, P, u, v, ch, z) => { const lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]), fu = Math.atan2(u[1], u[0]) * 180 / Math.PI, fl = u[0] * v[1] - u[1] * v[0] > 0;
      put(m, 693, P[0] + (u[0] + v[0]) / 2, P[1] + (u[1] + v[1]) / 2, Object.assign({ 128: r2(lu / 30 * s), 129: r2(lv / 30 * s), 6: r2(-(fl ? fu : fu + 180)), 21: ch, 25: zz(z) }, fl ? { 4: "1" } : {})); };
    const bar = (m, A, B, wd, ch, z) => { const dx = B[0] - A[0], dy = B[1] - A[1]; sq(m, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, wd, Math.hypot(dx, dy) + wd * 0.3, Math.atan2(dx, dy) * 180 / Math.PI, ch, z); };
    // cube
    [[30, OK], [27.2, LM], [16.1, OK], [13.3, String(CH.plate(k))], [8.4, OK], [5.5, CY]].forEach(([w, ch], i) => sq(0, 0, 0, w, w, 0, ch, i));
    // ball: outline disc, 8 hooked teeth (black under green), body, star core
    disc(1, 0, 0, 11.6, OK, 0);
    for (let i = 0; i < 8; i++) { const t = (i * 45 + 10) * Math.PI / 180, er = [Math.cos(t), Math.sin(t)], et = [Math.sin(t), -Math.cos(t)];
      const P = r => [er[0] * r, er[1] * r], add = (A, B, f) => [A[0] + B[0] * f, A[1] + B[1] * f];
      tri(1, add(P(8.4), et, -1.2), [er[0] * 7.6, er[1] * 7.6], [et[0] * 8, et[1] * 8], OK, 1);
      tri(1, P(9.4), [er[0] * 5.2, er[1] * 5.2], [et[0] * 5.4, et[1] * 5.4], LM, 2); }
    disc(1, 0, 0, 10.2, LM, 3);
    sq(1, 0, 0, 11.2, 11.2, 0, OK, 4); sq(1, 0, 0, 11.2, 11.2, 45, OK, 4); sq(1, 0, 0, 8.6, 8.6, 0, CY, 5); sq(1, 0, 0, 8.6, 8.6, 45, CY, 5);
    // spider: legs, head (a block and its slanted left side), eye with a glint. GD flips an upside-down spider top to bottom and
    // it still faces right (eye on the right), so it is drawn twice: m 2 standing, m 3 hanging (G.spf), one shown by gravity
    const LEGS = [[[-4, -0.5], [-9.6, -3], [-11.4, -9]], [[-0.6, -1], [-3, -3.4], [-3.8, -9]], [[3.2, -1], [3.4, -4], [3, -9]], [[9, -0.5], [11.6, -3], [12.2, -9]]];
    for (const fy of [1, -1]) { const m = fy > 0 ? 2 : 3, F = ([x, y]) => [x, fy * y], T = (P, u, v, ch, z) => tri(m, F(P), F(u), F(v), ch, z);
      for (const [wd, ch, z] of [[4.2, OK, 0], [2.4, LM, 1]]) for (const [A, K, B] of LEGS) { bar(m, F(A), F(K), wd, ch, z); bar(m, F(K), F(B), wd, ch, z);
        disc(m, ...F(K), z ? 1.2 : 2.1, z ? LM : OK, z); }
      sq(m, 3.65, fy * 4.5, 15.6, 11.4, 0, OK, 2); T([-3, 10.2], [-7.4, 0], [0, -11.6], OK, 2);
      sq(m, 3.65, fy * 4.5, 13.8, 9.6, 0, LM, 3); T([-2.2, 9.4], [-5.6, 0], [0, -9.6], LM, 3);
      disc(m, 5.4, fy * 5, 2.9, OK, 4); disc(m, 5.4, fy * 5, 2.1, CY, 5); disc(m, 4.7, fy * 5 + 0.8, 0.7, String(CH.chl(k)), 6); }
    // v46 (his: "the motion looks not like geometry dash"): GD throws small squares off the player's back as it goes. A particle
    // emitter (2065) rides with the avatar; position type 0 keeps its squares on the screen, and as the camera follows the player
    // in x, squares thrown back stream away behind it like GD's own (settings fields: tools/skitrail.js). Off with --trail 0
    // v46l (his 12-18 call: "there is no trail"; PC shots showed 5-10 dim lime specks, lost on the green world): two emitters --
    // squares white at birth fading to lime (they read on every world's sky), bigger, denser, longer-lived; and a soft glow streak
    // (texture 25) right behind the avatar, like the ribbon GD draws behind its own icon
    if (+arg("trail", 1)) { const em = v => { const f = new Array(72).fill(0);
        Object.assign(f, { 0: v.max, 1: -1, 2: v.life, 3: v.life / 4, 4: v.rate, 5: 180, 6: v.ang, 7: v.sp * s, 8: v.sp * s / 3, 9: 1, 10: v.sy * s,
          17: v.size * s, 18: v.size * s / 4, 21: 1, 23: 1, 25: 1, 27: v.a, 29: v.end * s, 33: 0.49, 35: 1, 37: 0, 39: 0, 41: 0, 43: 0.2, 52: 0, 57: v.tex });
        objs.push(o(2065, X - 13 * s, Y - 9 * s, { 57: g, 24: "5", 25: zz(-2), 145: f.map(x => String(+(+x).toFixed(4))).join("a") })); };
      em({ max: 70, life: 0.5, rate: 120, ang: 22, sp: 160, sy: 5, size: 7, end: 2, a: 1, tex: 0 });
      em({ max: 90, life: 0.22, rate: 360, ang: 4, sp: 260, sy: 3, size: 13, end: 4, a: 0.55, tex: 25 }); }
    // v26 (his v25 run: "when i jump into the dream a bit early and i die, it looks weird"): the real player is hidden, so a death
    // showed nothing, the drawn avatar just stopped. Every avatar carries a burst (group die, off from the start); GD's on-death
    // trigger turns it on, so you see where you died in whatever world you are in (tools/deathvis.js NODEATH)
    const burst = (id, dx, dy, p) => objs.push(o(id, X + dx * s, Y + dy * s, Object.assign({ 57: g + "." + G.die, 24: "5" }, p)));
    burst(497, 0, 0, { 32: r2(1.6 * s), 21: String(CH.av(k)), 25: String(40 * k + 6) });
    burst(497, 0, 0, { 32: r2(1.25 * s), 21: String(CH.avO(k)), 25: String(40 * k + 7) });
    for (let i = 0; i < 10; i++) { const an = i * Math.PI / 5 + 0.3, r = 22 + (i % 3) * 8;
      burst(211, Math.cos(an) * r, Math.sin(an) * r, { 32: r2((0.24 + (i % 3) * 0.06) * s), 6: String((i * 37) % 90), 21: String(i % 2 ? CH.av(k) : CH.avI(k)), 25: String(40 * k + 13) }); }
  }
  // every world's play, drawn: an object of world k (real x) stands at window u = X + BACK - x(player) + (frozen so far), so
  // it is under the avatar when the real player is on it. Blocks: a flat fill + a lit line on each open edge, the line's
  // channel by its diagonal band ((col + row) % 4: the pattern that runs over the structures); hazards light; the rest as is
  const blocks = new Set(C.objects.filter(q => q.id === 1).map(q => Math.round((q.x - 15) / 30) + "," + Math.round((q.y - 15) / 30)));
  const HAZ = id => { const d = GD.objInfo ? GD.objInfo(id) : null; return d ? d.kind === "hazard" : id === 8; };
  const shown = [];   // {k, X, y, parts: [[id, dx, dy, sc, props]], hw, used}
  const leapSpike = q => { const L = GP.leaps.findIndex(L => q.id === 8 && Math.abs(q.x - L.xs - 15) < 2 || q.id === 8 && Math.abs(q.x - L.xs - 45) < 2); return L; };
  // v32's blocks past the press that leaves a world (not drawn, below): v51b: a run's glow strip ends before them too (it lay over
  // columns that are not there, so nothing ever switched it off and it stuck out past the window's clouds: v51 GD run)
  const past = q => GP.sketch && LP.some(L => L.from === GP.worldAt(q.x) && q.x > L.xp + 45 && q.x < L.xs + 60) && leapSpike(q) < 0;
  const undrawn = new Set(C.objects.filter(q => q.id === 1 && past(q)).map(q => Math.round((q.x - 15) / 30) + "," + Math.round((q.y - 15) / 30)));
  for (const q of C.objects) {
    if (q.pit || q.spawn) continue;   // v29: the hidden spike pit over GD's ground and the spawn marker are machinery
    // v31 (his: "the red portal is stuck in the dream"): the mode portal a dive goes through is machinery too -- the dive IS
    // the change, and its drawing stayed frozen in the world you left, poking into the window over it
    if (GP.sketch && [12, 47, 1331, 13, 111, 660, 745].includes(q.id) && GP.leaps.some(L => Math.abs(q.x - L.portal) < 2)) continue;
    // v36 (the red ring in the green dream at 13 s): since v34 a cube leap's mode portal stands on the box it lands on, so the
    // dive's own mode change sat drawn just past the landing -- the same machinery, not drawn either
    // v37 (his: "I don't see the spider portal at all"): taken back -- the mode portal you play into after a dive is drawn again
    if (a.includes("--hideportals") && GP.sketch && [10, 11, 12, 47, 1331, 13, 111, 660, 745].includes(q.id) && LP.some(L => q.x > L.xp - 450 && q.x < L.xl + 480)) {
      if (process.env.PDBG) console.log("  hidden portal", q.id, Math.round(q.x)); continue; }
    // v32 (his marks: "those blocks on end", "dont know what happens in this gameplay its wierd"): what a world holds past
    // the press that leaves it is never played in it -- the leap carries you out -- yet it stayed drawn: frozen under the
    // world's own resumed part (a stair of blocks running into it) or, on a jump out, orbs and portals you never see used
    if (past(q)) continue;
    const k = GP.worldAt(q.x), X = q.x - off(k, q.x), c = Math.round((q.x - 15) / 30), r = Math.round((q.y - 15) / 30), parts = [];
    const extra = Object.assign({}, q.rot ? { 6: r2(q.rot) } : {}, q.flipX ? { 4: "1" } : {}, q.flipY ? { 5: "1" } : {});
    if (q.id === 1) { parts.push([211, 0, 0, 1, { 21: String(CH.fill(k)), 25: String(k ? 20 * k + 6 : -10) }]);
      // v47: the 3D side -- a copy of the block D3 up and right, behind every fill: only where no neighbour covers it does it show,
      // so each structure gets a solid vivid side face on its top and right, closed round its corners
      if (D3) parts.push([211, D3, D3, 1, { 21: String(CH.side(k)), 25: String(k ? 20 * k + 4 : -13) }]);
      // v27 (his v26 marks: "can we have the levels not on the ground, all these ground blocks are just hard to watch"): a block
      // under others is body, not surface -- only the top two rows of a column get the tile, only the top row its motif, so a
      // structure reads as a lit platform over a dark mass instead of a wall of patterned bricks standing on the ground
      let depth = 0; while (depth < 3 && blocks.has(c + "," + (r + depth + 1))) depth++;
      if (depth < 2) parts.push([211, 0, 0, 0.74, { 21: String(CH.tile(k)), 25: String(k ? 20 * k + 7 : -9) }]);   // a tile inside each block, a dark seam round it
      // v17 (his note: "structures a bit more interesting, so the freeze looks cooler"): each world's own motif in every tile,
      // red a diamond, green a round seed, blue two lit slats; on a checker the motif turns, so a structure reads as a pattern.
      // v27 (his: "make the patterns on the structures actually move ... something that affects all of them"): every motif is
      // in one of 4 groups by its diagonal band; each group sways to and fro a step after the one before, so a wave runs along
      // every structure (never all at once: no group pulse); it stops while its world is frozen (pattern moves below)
      const mz = String(k ? 20 * k + 8 : -8), mc = String(CH.motif(k)), alt = ((c + r) % 2 + 2) % 2, pg = { _pg: G.pat(k, ((c + r) % 4 + 4) % 4) };
      if (depth > 0) {}
      else if (k === 0) parts.push([211, 0, 0, 1, Object.assign({ 128: alt ? "0.34" : "0.22", 129: alt ? "0.34" : "0.22", 6: "45", 21: mc, 25: mz }, pg)]);
      else if (k === 1) { parts.push([497, 0, 0, alt ? 0.26 : 0.16, Object.assign({ 21: mc, 25: mz }, pg)]); if (alt) parts.push([497, 0, 0, 0.1, Object.assign({ 21: String(CH.tile(k)), 25: String(20 * k + 9) }, pg)]); }
      else for (const dy of alt ? [-5, 5] : [0]) parts.push([211, 0, dy, 1, Object.assign({ 128: "0.5", 129: "0.09", 21: mc, 25: mz }, pg)]);
      const band = ((c + r) % 4 + 4) % 4, e = String(CH.edge(k, band)), T = +(0.12 * Math.pow(S, -k / 2)).toFixed(3), ED = +(15 - 15 * T).toFixed(2);   // v21: inlines thicker deeper in (read at s^k)
      if (!blocks.has(c + "," + (r + 1))) parts.push([211, 0, ED, 1, { 128: "1", 129: r2(T), 21: e, 25: String(k ? 20 * k + 8 : -8) }]);
      // v36: a soft light rising off every open top edge and a fainter one under every open bottom edge (GD's soft strip 1293,
      // solid at the edge, fading out), on the world's blending glow channel: platforms that glow in their dream's light
      // v46 (his: "the outlines are bad ... looks very drawn"): the light only a thin rim over the top (2 blocks wide strips of 26
      // units overlapped into a blur above and under every platform), so a platform's edge reads crisp, as GD's blocks do
      // one strip per run of open tops, from its first block (a strip per block reads as a row of teeth: the strip's ends are soft)
      const wOf = cc => GP.worldAt(cc * 30 + 15), openTop = cc => blocks.has(cc + "," + r) && !undrawn.has(cc + "," + r) && wOf(cc) === k && !blocks.has(cc + "," + (r + 1));
      if (openTop(c) && !openTop(c - 1)) { let n = 1; while (openTop(c + n)) n++;
        parts.push([1293, (n - 1) * 15, 15 + 5, 1, Object.assign({ 128: r2(n + 0.3), 129: r2(10 / 30), 21: String(CH.glow(k)), 25: String(k ? 20 * k + 5 : -11) }, k && n > 1 ? { _span: String(n) } : {})]); }
      if (r > 0 && !blocks.has(c + "," + (r - 1))) parts.push([211, 0, -ED, 1, { 128: "1", 129: r2(T), 21: e, 25: String(k ? 20 * k + 8 : -8) }]);
      if (!blocks.has((c - 1) + "," + r)) parts.push([211, -ED, 0, 1, { 128: r2(T), 129: "1", 21: e, 25: String(k ? 20 * k + 8 : -8) }]);
      if (!blocks.has((c + 1) + "," + r)) parts.push([211, ED, 0, 1, { 128: r2(T), 129: "1", 21: e, 25: String(k ? 20 * k + 8 : -8) }]);
      // v47 (his 12-18 call: "in the spider and the ball, half of the structures don't have the proper edge, the same inline like
      // the rest of the structure"): a dream's window shows its structures column by column, so where the window's edge cuts a
      // structure the cut column stood open, no inline on it. Each block with a neighbour beside it gets that side's inline too,
      // shown only while its own column is in the window and the neighbour's is not (a cap that closes the cut)
      if (k) for (const sd of [-1, 1]) if (blocks.has((c + sd) + "," + r)) parts.push([211, sd * ED, 0, 1, { 128: r2(T), 129: "1", 21: e, 25: String(20 * k + 8), _cap: String(sd) }]);
      // v49 (his 12-19: "some unconnected structure that you just walk on"): where the window's edge cut a box down to its last
      // block, that one block stood alone, closed by its caps, a tiny box of its own. A box's end block now shows only while
      // the block beside it in the box does too, so a box leaves (and comes in) at least two blocks wide
      if (k) { const L_ = blocks.has((c - 1) + "," + r), R_ = blocks.has((c + 1) + "," + r);
        if (L_ !== R_) for (const pp of parts) pp[4] = Object.assign({}, pp[4], { _need: L_ ? "-1" : "1" }); } }
    else if (q.id === 8) parts.push(...dreamSpike(k, q));
    else if (HAZ(q.id)) parts.push([q.id, 0, 0, 1, Object.assign({ 21: String(CH.spk(k)), 25: String(k ? 20 * k + 8 : -8) }, extra, q.props[32] ? { 32: q.props[32] } : {})]);
    else if (q.id === 1338 || q.id === 1339) {             // a slope: the fill, and a lit line along its open face (v15 had none)
      const w = q.id === 1339 ? 60 : 30, tw = { 128: r2(w / 30), 129: "1" };
      // v27: drawn with GD's flat right triangle (693, the same shape as an unflipped 1338), not the slope's own art: that art
      // is a black wedge with a thin outline whatever its colour (his: "the slope is ugly")
      if (D3) parts.push([693, D3, D3, 1, Object.assign({ 21: String(CH.side(k)), 25: String(k ? 20 * k + 4 : -13) }, tw, extra)]);   // v47: its 3D side too
      parts.push([693, 0, 0, 1, Object.assign({ 21: String(CH.fill(k)), 25: String(k ? 20 * k + 6 : -10) }, tw, extra)]);
      const fx = q.flipX ? -1 : 1, fy = q.flipY ? -1 : 1, a = Math.atan2(15 * fx * fy, w / 2) * 180 / Math.PI, rot = +(q.rot || 0);
      // v27 (his: "the slope is ugly": a black wedge next to tiled blocks): a tile-coloured slope inside it, drawn to the
      // right-angle corner with the blocks' seam, so a slope is made of the same stuff as the blocks it leans on
      if (!q.rot) { const si = 0.7, m = 3.2, sx = (1 - si) * w / 2 - m * (w / 30), sy = (1 - si) * 15 - m;
        parts.push([693, fx * sx, -fy * sy, 1, Object.assign({ 21: String(CH.tile(k)), 25: String(k ? 20 * k + 7 : -9) }, { 128: r2(si * w / 30), 129: r2(si) }, extra)]); }
      const band = ((c + r) % 4 + 4) % 4, L = Math.hypot(w, 30);
      parts.push([211, 0, 0, 1, { 128: r2(L / 30), 129: "0.12", 6: r2(rot - a), 21: String(CH.edge(k, band)), 25: String(k ? 20 * k + 8 : -8) }]); }
    else parts.push([q.id, 0, 0, 1, Object.assign({ 25: String(k ? 20 * k + 8 : -8), 507: "1" }, extra, q.props[32] ? { 32: q.props[32] } : {})]);
    const li = leapSpike(q), used = li >= 0 && li < D ? li : -1;
    if (used >= 0) for (const pp of parts) pp[4] = Object.assign({}, pp[4], { 25: String(20 * (k + 1) + 12) });   // the leap's spikes stay over the window opening on them
    shown.push({ k, X, y: q.y, parts, hw: 15, used, c, cX: X + 30 * c + 15 - q.x, block: q.id === 1 });
  }
  // v17 (his note: "maybe the indicator could be something more interesting, like a cloud of the color"): over every jump
  // between worlds a small puffy cloud in the colours of the world it takes you to (green before green, blue before blue,
  // red on the way home), 1.5 blocks before the spikes, a little higher for the way out
  const RC = rng(SEED + 31);
  LP.forEach((L, i) => { const parts = [], z = 20 * (L.from + 1) + 13, up = L.to > L.from;
    const P = [[0, 0, 0.55], [-17, -4, 0.4], [17, -4, 0.42], [-9, 9, 0.42], [10, 10, 0.36], [-27, -9, 0.26], [27, -9, 0.28]].map(([u, v, r]) => [u, v, r * (0.9 + 0.2 * RC())]);
    for (const [u, v, r] of P) parts.push([497, u + 2, v - 3, r * 1.08, { 21: String(CH.cloud(i, 2)), 25: String(z) }]);
    for (const [u, v, r] of P) parts.push([497, u, v, r, { 21: String(CH.cloud(i, 0)), 25: String(z + 1) }]);
    for (const [u, v, r] of P.slice(0, 5)) parts.push([497, u - 0.2 * 25 * r, v + 0.24 * 25 * r, r * 0.5, { 21: String(CH.cloud(i, 1)), 25: String(z + 2) }]);
    // v31 (his: "I want an indicator under the cloud that we have to jump"): in a sketched level the cloud stands over the
    // spot you press on (his portals are where you land, not where you jump), with two chevrons under it pointing up
    if (SKETCHED) for (const cy of [-44, -32]) for (const sg of [-1, 1])
      parts.push([211, sg * 5.5, cy, 1, { 128: "0.5", 129: "0.13", 6: r2(sg * 45), 21: String(CH.cloud(i, 0)), 25: String(z + 3) }]);
    const x = SKETCHED ? pth[L.tp].x + 15 : L.xs - 45; shown.push({ k: L.from, X: x - off(L.from, x), y: (SKETCHED ? pth[L.tp].y - 15 : GY) + (up ? 60 : 72), parts, hw: 40, used: i < D ? i : -1 }); });
  // scenery over each world's own stretches (real x), placed like its play
  const RS = rng(SEED + 11), spans = [];
  { let k = 0, x = 0; for (const L of GP.leaps) { spans.push([k, x, L.xs + 60]); x = L.xs + 60; k = L.to; } spans.push([k, x, LEN]); }
  if (!SKETCHED) for (const [k, xa, xb] of spans) for (const sc of sceneOf(k, xa, xb, RS))   // ground props: none over his floating structures
    shown.push({ k, X: sc.x - off(k, sc.x), y: GY, hw: sc.hw, parts: sc.parts.map(([id, dx, dy, z, p]) => [id, dx, dy, z, Object.assign({ 21: String(CH.dec(k)), 25: String(k ? 20 * k + 5 : -12) }, p)]) });
  // v24: each world's nearest scenery row along its own stretches of play, scrolling with the play (the far rows, the sun and
  // the clouds stay put behind it: depth). Placed like the play: real x, the same clip groups at the window's edges.
  { const BA = require("./bgart.js"), RN = rng(SEED + 51);
    for (const [k, xa, xb] of spans) { const N = NEAR[k]; if (!N) continue;
      const opt = Object.assign({}, N.opt, { ground: false });
      const pcs = BA.ROWS[N.row](xa - 200, xb + 200, N.gnd + N.lift, opt, RN);
      for (const q of BA.toObjects(pcs, { ch: N.ch, lit: N.lit, glow: N.glow, z: k ? -3 : -5, zo0: 0, tk: /trees|hills/.test(N.row) ? 2.2 : 1 })) {
        if (q.x < xa - 150 || q.x > xb + 150) continue;
        const p = Object.assign({}, q.props, { 25: String(k ? 20 * k + 3 : -60) }); delete p[57];
        // kept inside the window's height (v 0..H): a plain bar is cut at the bottom, anything else crossing it is left out
        const t = (q.rot || 0) * Math.PI / 180, hw = 15 * +p[128], hh = 15 * +p[129], ey = Math.abs(hw * Math.sin(t)) + Math.abs(hh * Math.cos(t));
        let v = q.y;
        if (q.id === 211 && !(q.rot % 180)) { const b0 = Math.max(v - ey, 1), b1 = Math.min(v + ey, H - 1); if (b1 - b0 < 1) continue; v = (b0 + b1) / 2; p[129] = r2((b1 - b0) / 30); }
        else if (v - ey < 1 || v + ey > H - 1) continue;
        const y = v + CAMB;
        if (q.rot) p[6] = r2(q.rot); if (q.flipX) p[4] = "1";
        shown.push({ k, X: q.x - off(k, q.x), y, parts: [[q.id, 0, 0, 1, p]], hw: 15, used: -1 }); } } }
  // v25: the slower rows (PAR). A row at factor f is locked to the player's x at 1 - f s^k (the play at 1 - s^k), so at player
  // x it shows window u = X + BACK - X_LOCK (1 - f) - f (x - frozen so far); laid once per world over every x it can show
  { const BA = require("./bgart.js"), RP = rng(SEED + 61), byK = {};
    for (const [k, xa, xb] of spans) (byK[k] = byK[k] || []).push([k ? xa : Math.max(xa, X_LOCK), xb]);
    for (const P of PAR) { const f = P.f, at = x => -BACK + X_LOCK * (1 - f) + f * (x - eOf(P.k, x)), rg = [];
      for (const [xa, xb] of byK[P.k] || []) rg.push([Math.min(at(xa), P.k ? Infinity : xa - BACK) - 200, at(xb) + W + 200]);
      rg.sort((a, b) => a[0] - b[0]); const mg = []; for (const r of rg) { const m = mg[mg.length - 1]; if (m && r[0] <= m[1]) m[1] = Math.max(m[1], r[1]); else mg.push(r.slice()); }
      for (const [qa, qb] of mg) { const pcs = BA.ROWS[P.row](qa, qb, P.gnd + P.lift, Object.assign({}, P.opt, { ground: false }), RP);
        for (const q of BA.toObjects(pcs, { ch: P.ch, lit: P.lit, glow: P.glow, z: P.k ? -3 : -5, zo0: 0, tk: P.row === "trees" ? 2.2 : 1 })) {
          const p = Object.assign({}, q.props, { 25: String(P.k ? 20 * P.k + 2 : -70 + P.i) }); delete p[57];
          const t = (q.rot || 0) * Math.PI / 180, hw = 15 * +p[128], hh = 15 * +p[129], ey = Math.abs(hw * Math.sin(t)) + Math.abs(hh * Math.cos(t));
          let v = q.y;
          if (q.id === 211 && !(q.rot % 180)) { const b0 = Math.max(v - ey, 1), b1 = Math.min(v + ey, H - 1); if (b1 - b0 < 1) continue; v = (b0 + b1) / 2; p[129] = r2((b1 - b0) / 30); }
          else if (v - ey < 1 || v + ey > H - 1) continue;
          if (q.rot) p[6] = r2(q.rot); if (q.flipX) p[4] = "1";
          shown.push({ k: P.k, X: q.x, y: v + CAMB, parts: [[q.id, 0, 0, 1, p]], hw: 15, used: -1, par: { g: G.par(P.k, P.i), f } }); } } } }
  // v51b (the v51 GD run: "two studs overlap" in the frozen green platform): where a dream goes on after a deeper one its two parts
  // meet a part of a block over each other; the later block there keeps its body and edges, not its tile and motif
  { let n = 0; const B = shown.filter(q => q.block);
    for (const q of B) if (B.some(p => p.k === q.k && p.c < q.c - 1 && Math.abs(p.y - q.y) < 3 && Math.abs(p.X - q.X) < 24)) { const ch = new Set([String(CH.tile(q.k)), String(CH.motif(q.k))]);
      const m = q.parts.length; q.parts = q.parts.filter(p => !ch.has(String(p[4][21]))); if (q.parts.length < m) n++; }
    if (n) console.log(`  dream parts meeting: ${n} overlapping blocks drawn without their own tile`); }
  // emit. One clip group per (world, column): it shows while that column is whole inside its window
  const clipOf = new Map(), clips = [], capOf = new Map(); let nClip = 0;
  const ext = p => { const has = z => p[z] != null && p[z] !== "", sc = has(32) ? +p[32] : 1, sx = has(128) ? +p[128] : sc, sy = has(129) ? +p[129] : sc;
    const t = (+p[6] || 0) * Math.PI / 180, w = 15 * sx, h = 15 * sy; return [Math.abs(w * Math.cos(t)) + Math.abs(h * Math.sin(t)), Math.abs(w * Math.sin(t)) + Math.abs(h * Math.cos(t))]; };
  const winRect = k => { const [x0, yA] = mapK(k, 0, 0), [x1, yB] = mapK(k, W, H); return [wx(x0), wy(yA), wx(x1), wy(yB)]; };
  const outside = [], ICON_IDS = new Set([10, 11, 12, 13, 35, 36, 47, 67, 84, 99, 101, 111, 140, 141, 660, 745, 1022, 1330, 1331, 1332, 1333, 1594, 1704, 1751, 1933]);
  for (const q of shown) {
    const s = Math.pow(S, q.k), play = q.c != null, col = play ? q.c : Math.round(q.X / 30), tag = q.par ? ":p" + q.par.g : play ? "" : ":n", key = q.k + ":" + col + ":" + q.used + tag;
    // v25: the red world fills the screen, so its slower rows need no clip (a clip there kept them off the screen's edges)
    let cg = q.par && !q.k ? { g: null, hw: 0 } : clipOf.get(key); if (!cg) { cg = { g: G.clip(nClip++), k: q.k, X: play ? q.cX : q.X, hw: 0, f: q.par ? q.par.f : 1, play }; clipOf.set(key, cg); clips.push(cg); }
    if (q.block) cg.block = true;
    const groups = String(q.par ? q.par.g : G.copy(q.k)) + lg(q.k) + (q.k ? "." + G.win(q.k) : "") + (q.used >= 0 ? "." + G.used(q.used) : "") + (cg.g ? "." + cg.g : "");
    const R_ = winRect(q.k);
    for (const [id, dx, dy, sc, p] of q.parts) { const [pu, pv] = mapK(q.k, q.X + dx - camL0, q.y + dy - CAMB);
      const p2 = Object.assign({ 32: r2(s * sc), 121: "1", 57: groups, 24: "-3" }, p, { 32: r2(s * sc * (p[32] ? +p[32] : 1)) });
      // v47: a cap (shown while its column is in and the one beside it out) and a strip over several columns (the top glow:
      // shown only while all its columns are in, else it lay over the hidden ones at the window's edge)
      const kOf = cc => q.k + ":" + cc + ":" + q.used + tag;
      const own = !(p2._cap || p2._span || p2._need);   // v48: a cap / strip has its own group, so it does not widen its column
      if (p2._cap || p2._span || p2._need) { const nd = p2._need ? [kOf(col + +p2._need)] : [];
        const ck = (p2._cap ? key + ":c" + p2._cap : p2._span ? key + ":s" + p2._span : key) + (p2._need ? ":n" + p2._need : ""); let cp = capOf.get(ck);
        if (!cp) { cp = p2._cap ? { g: G.cap(capOf.size), need: [key].concat(nd), not: [kOf(col + +p2._cap)], sd: +p2._cap } : p2._span ? { g: G.cap(capOf.size), span: true, need: Array.from({ length: +p2._span }, (_, j) => kOf(col + j)), not: [] } : { g: G.cap(capOf.size), need: [key].concat(nd), not: [] }; capOf.set(ck, cp); }
        p2[57] = groups.split(".").filter(g => g !== String(cg.g)).concat([cp.g]).join("."); delete p2._cap; delete p2._span; delete p2._need; }
      if (p[128] || p[129]) { p2[128] = r2((+p[128] || 1) * s * sc); p2[129] = r2((+p[129] || 1) * s * sc); delete p2[32]; }
      if (p2._pg) { p2[57] = groups + "." + p2._pg; delete p2._pg; }
      // v41 (polish round): an orb / pad / portal copy is on another sprite sheet than the window plates, so in GD (and the
      // viewer) it draws OVER the next dream's window. A frozen world's play icons fade out while you are in a deeper dream
      // (nothing in a frozen picture is played; which ones sit under the window depends on where it froze).
      if (q.k < D && ICON_IDS.has(id)) p2[57] += "." + G.icon(q.k);
      const e = o(id, wx(pu), wy(pv), p2), [ex, ey] = ext(p2); if (own) { const hwNew = (Math.abs(e.x - wx(mapK(q.k, cg.X - camL0, 0)[0])) + ex) / s; if (hwNew > cg.hw) cg.wid = id + "/" + (p2[128] || p2[32] || 1); } if (own) cg.hw = Math.max(cg.hw, (Math.abs(e.x - wx(mapK(q.k, cg.X - camL0, 0)[0])) + ex) / s);
      if (q.k && (e.y - ey < R_[1] - 0.5 || e.y + ey > R_[3] + 0.5)) outside.push(`world ${q.k} id ${id} at x ${q.X | 0}: y ${(e.y - ey) | 0}..${(e.y + ey) | 0} outside ${R_[1] | 0}..${R_[3] | 0}`);
      objs.push(e); }
  }
  if (outside.length) throw new Error(`${outside.length} dream objects reach out of their window:\n  ` + outside.slice(0, 12).join("\n  "));

  // ------------------------------------------------------------ triggers
  let ty = 0; const Y = () => 660 + 30 * (ty++ % 60);
  // v36 (his 12-15 mark at 8.5 s: "very weak deco structures, need some life. glow. blur. blend"): each world's glow channel
  // (CH.glow) blends (additive) at GLOW_OP, so every colour trigger on it keeps both
  const GLOWS = new Set([0, 1, 2].map(k => CH.glow(k))), GLOW_OP = 0.6;
  const colTo = (x, ch, c, secs, op) => { const gl = GLOWS.has(ch); if (op == null) op = gl ? GLOW_OP : 1;
    if (x === X0) HDR[ch] = Object.assign({ rgb: c, opacity: op }, gl ? { blend: true } : {});
    trig.push(o(899, x, Y(), Object.assign({ 23: String(ch), 7: String(c[0]), 8: String(c[1]), 9: String(c[2]), 10: r2(secs), 35: String(op) }, gl ? { 17: "1" } : {}))); };
  const move = (x, g, dx, dy, secs, ease = 0) => trig.push(o(901, x, Y(), { 51: String(g), 28: r2(dx), 29: r2(dy), 10: r2(secs), 30: String(ease) }));
  const alpha = (x, g, to, secs) => trig.push(o(1007, x, Y(), { 51: String(g), 35: String(to), 10: r2(secs) }));
  const lock = (x, g, key, mod, y, secs = 999) => trig.push(o(901, x, y, { 51: String(g), [key]: "1", [{ 58: 143, 59: 144, 141: 143, 142: 144 }[key]]: r2(mod), 10: r2(secs) }));
  // the camera: zoom Z, the player at BACK from the view's left edge
  trig.push(o(1913, X0, 900, { 371: r2(Z), 10: "0" }), o(1916, X0, 930, { 28: r2(GDB - BACK), 29: "0", 10: "0" }));
  trig.push(o(2899, X0, 630, { 161: "1", 195: "1", 532: "1" }));
  // colours. world j shown at depth d (n = how many worlds deeper you are), or closed into the world behind it
  const layers = (x, d, open, secs) => {
    for (let j = 0; j <= D; j++) {
      if (j <= open) { const n = j < d ? d - j : 0; for (const ch of ch3(j)) colTo(x, ch, frost(j, ch, wash(colOf(j, ch), n), n), secs);
        if (j === 0) { colTo(x, 1000, wash(WORLD[0].sky, n), secs); colTo(x, 1001, wash(SKETCHED ? WORLD[0].sky : WORLD[0].gnd, n), secs); colTo(x, 1009, wash(SKETCHED ? WORLD[0].sky : WORLD[0].gnd, n), secs); } }
      else { const bk = wash(WORLD[open].sky, open < d ? d - open : 0); for (const ch of ch3(j)) colTo(x, ch, bk, secs); }
      if (j < D) alpha(x + (secs ? 0.1 * V1 : 0), G.icon(j), d > j ? 0 : 1, secs ? 0.3 : 0);   // v41: outer world's icons off the inner window
      if (j >= 1 && j > open) alpha(x + (secs ? secs * V1 + 2 : 0), G.win(j), 0, secs ? 0.5 : 0);   // v24b: the frame fades, no snap
    }
  };
  // v17: a frozen world's lines and motifs turn to frost (its washed colour, a third of the way to white), so the frozen
  // structures read as a still picture; at the moment it freezes its lines flash white first
  const frostCh = j => new Set([0, 1, 2, 3].map(p => CH.edge(j, p)).concat([CH.motif(j)]));
  function frost(j, ch, c, n) { if (!n || !frostCh(j).has(ch)) return c; return c.map(v => Math.round(v + (255 - v) * 0.33)); }
  layers(X0, 0, 0, 0);
  colTo(X0, CH.real, BLACK, 0, 0); alpha(X0, G.real, 0, 0);
  for (let k = 0; k <= D; k++) { colTo(X0, CH.av(k), LIME, 0); colTo(X0, CH.avO(k), BLACK, 0); colTo(X0, CH.avI(k), CYAN, 0); alpha(X0, G.av(k), 0, 0); alpha(X0, G.avm(k, 1), 0, 0); alpha(X0, G.avm(k, 2), 0, 0); alpha(X0, G.spf(k), 0, 0); }
  LP.forEach((L, i) => { const w = WORLD[L.to]; colTo(X0, CH.cloud(i, 0), w.cb, 0); colTo(X0, CH.cloud(i, 1), w.ch, 0); colTo(X0, CH.cloud(i, 2), w.cs, 0); });
  for (let k = 1; k <= D; k++) alpha(X0, G.win(k), 0, 0);
  // the locks. Everything drawn rides the camera's y; the frame and the avatars ride the player's x; world k's play scrolls at s^k
  lock(X_LOCK, G.frame, 58, 1, 630);
  for (const g of [G.frame].concat([0, 1, 2].map(G.copy), [0, 1, 2].map(G.av))) lock(X_LOCK, g, 142, 1, 1500 + 30 * (ty++ % 30));
  // v26 (his: "if i jump in the start it desyncs"; tools/holdstart.js): the y lock follows the player's height CHANGES from when it
  // fires; at X_LOCK a button held from the start had the player 66 up, so every avatar stayed that much low all level. It fires
  // at the load (x -2, the player on its spawn ground before any input) and only follows from there
  for (let k = 0; k <= D; k++) { lock(X_LOCK, G.av(k), 58, 1, 660 + 60 * k); lock(X0, G.av(k), 59, Math.pow(S, k), 690 + 60 * k); }
  trig.push(o(1049, X0, 2400, { 51: String(G.die), 56: "0" }), o(1812, X0, 2430, { 51: String(G.die), 56: "1" }));
  for (let k = 1; k <= D; k++) lock(X_LOCK, G.copy(k), 58, 1 - Math.pow(S, k), 1200 + 30 * k);
  for (let k = 0; k <= D; k++) for (const [p, q] of frozen(k)) lock(p, G.copy(k), 58, Math.pow(S, k), Y(), (q - p) / V1);   // a frozen world rides the camera
  // v25: the slower rows: x at 1 - f s^k, y with the camera; frozen with their world
  for (const P of PAR) { const g = G.par(P.k, P.i), sk = Math.pow(S, P.k); lock(X_LOCK, g, 58, 1 - P.f * sk, 1200 + 30 * (ty++ % 30)); lock(X_LOCK, g, 142, 1, 1500 + 30 * (ty++ % 30));
    for (const [p, q] of frozen(P.k)) lock(p, g, 58, P.f * sk, Y(), (q - p) / V1); }
  // v23: the scenery drifts (DRIFT, filled with the backdrops): a move to the other side every half period, the first one from
  // the middle, none that would run into a frozen stretch; a world that unfreezes goes on from where it stopped
  { const xEnd = pth[pth.length - 1].x, inFrozen = (k, a, b) => frozen(k).some(([p, q]) => b > p && a < q);
    for (const d of DRIFT) { const step = d.half * V1, amp = d.amp * Math.pow(S, d.k); let pos = 0, dir = 1, x = X_LOCK + 20 + 37 * (d.g % 10);
      while (x + step < xEnd) {
        if (inFrozen(d.k, x, x + step)) { const f = frozen(d.k).find(([p, q]) => x + step > p && x < q); x = f[1] + 2; continue; }
        const to = dir * amp; move(x, d.g, to - pos, 0, d.half, 1); pos = to; dir = -dir; x += step; } } }
  // v27 (his: "make the patterns on the structures actually move , up down back forth, something, that effects all of them"):
  // each world's motifs sway in 4 band groups (diagonal bands of the structures) -- red diamonds up / down, green seeds back /
  // forth, blue slats to and fro -- an eased half swing every PAT_HALF s, each band a quarter swing after the one before, so a
  // wave runs over every structure and no two bands move together (no group pulse). A frozen world's motifs hold still.
  { const xEnd = pth[pth.length - 1].x, inFrozen = (k, a, b) => frozen(k).some(([p, q]) => b > p && a < q), PAT_HALF = 0.6;
    const DIR = [[0, 3.5], [3.5, 0], [3, 0]];
    for (let k = 0; k <= D; k++) for (let b = 0; b < 4; b++) { const g = G.pat(k, b), sk = Math.pow(S, k), step = PAT_HALF * V1;
      let pos = 0, dir = 1, x = X_LOCK + 10 + b * step / 2;
      while (x + step < xEnd) {
        if (inFrozen(k, x, x + step)) { const f = frozen(k).find(([p, q]) => x + step > p && x < q); x = f[1] + 2; continue; }
        const to = dir; move(x, g, (to - pos) * DIR[k][0] * sk, (to - pos) * DIR[k][1] * sk, PAT_HALF, 1); pos = to; dir = -dir; x += step; } } }
  // v23: the motes' lives: fade in 0.8 s, travel (dx, dy) over per, fade out the last 0.8 s, jump back unseen; never across a freeze
  { const xEnd = pth[pth.length - 1].x, inFrozen = (k, a, b) => frozen(k).some(([p, q]) => b > p && a < q);
    for (const m of MOTES) { alpha(X0, m.g, 0, 0); const step = (m.per + 0.6) * V1; let x = X_LOCK + 30 + m.at * step;
      while (x + step < xEnd) {
        if (inFrozen(m.k, x, x + step)) { const f = frozen(m.k).find(([p, q]) => x + step > p && x < q); x = f[1] + 2; continue; }
        alpha(x, m.g, 1, 0.8); move(x, m.g, m.dx, m.dy, m.per, 0); alpha(x + (m.per - 0.8) * V1, m.g, 0, 0.8);
        move(x + (m.per + 0.1) * V1, m.g, -m.dx, -m.dy, 0, 0); x += step; } } }
  // v16: GD's lock to the player's y does not follow a spider's teleport (v15 run: the blue avatar stood still through every
  // flip while it followed the ball and the cube). Each teleport's landing gets a hidden collision block (1816) at the spot
  // the player lands on; touching it spawns a move of that world's avatar by s^k of the teleport. Pressed a little early or
  // late, the player still lands on the same surface inside the block, so the avatar always ends where the player is.
  { let n = 0;
    for (let t = 1; t < pth.length; t++) { const a = pth[t - 1], b = pth[t], d = b.y - a.y;
      if (b.mode !== "spider" || Math.abs(d) <= 12) continue;
      const k = GP.worldAt(b.x), id = 1 + n, sg = 3000 + n; n++;
      objs.push(o(1816, b.x + 6, b.y, { 128: "2.2", 129: "0.5", 80: String(id), 57: String(G.real) }));
      trig.push(o(1815, X0, 2100 + 30 * n, { 138: "1", 95: String(id), 51: String(sg), 56: "1" }));
      // v17c: EVERY avatar is moved, not only the spider's: they all ride the same y lock, so a flip the others miss leaves them
      // off by s^j of it for good (v17 laptop run: the green ball one row (0.68 x 30) over its floor after the blue world)
      for (let j = 0; j <= D; j++) trig.push(o(901, X0 + 40 + 10 * j, 2100 + 30 * n, { 51: String(G.av(j)), 28: "0", 29: r2(Math.pow(S, j) * d), 10: "0", 30: "0", 62: "1", 87: "1", 57: String(sg) }));
    }
    if (n > 999) throw new Error("too many spider teleports for the spawn groups");
  }
  // you become the red avatar the moment the locks hold (on the ground, so it stands exactly where you are)
  trig.push(o(1612, X_LOCK + 2, 600)); alpha(X_LOCK + 2, G.av(0), 1, 0);   // (v24's options hide P1, key 162: dropped; v24b had this alpha inside the comment, so no player showed in red)
  // v33 (his marks "non red block on the start", "levels not on the ground"): until the frame locks (x 330, ~1 s; GD's camera is
  // parked before ~0.8 s on a first attempt, so nothing is drawn in place earlier) you ran on nothing at the horizon, which
  // read as GD's ground. The level now opens from black: a cover locked to your x (player locks hold from the load) over all
  // the scenery, faded out until the lock, so the first thing seen standing is the red world's own platform
  { const GC = G.cover, CC = 855; colTo(X0, CC, BLACK, 0);
    objs.push(o(211, pth[0].x, pth[0].y, { 57: String(GC), 21: String(CC), 24: "1", 25: "999", 32: "120", 121: "1" }));
    lock(X0, GC, 58, 1, Y()); alpha(X_LOCK - 0.3 * V1, GC, 0, 0.3); }
  // clipping. v47: one half-width per world (the widest column's), so the cut moves through a structure in order (a column
  // with a spike on it had a wider half-width, hid earlier than its neighbours, and left a lone block standing past the cut)
  // v48 (his 12-19: "some of the blocks disappear ... some don't end"): v47 capped the shared half-width at 40 while most columns
  // measured 45-52, so those kept their own and a structure still came in out of order (a column missing between two shown,
  // each closed by its caps, blinking as the cut passed). Now every column of a world uses ONE half-width, the world's widest
  // v51 (the v50 GD run: a lone block, a gap, then its platform at the window's edge): a play column shared its clip with the near
  // scenery standing in it (a wide hill or house made it switch 20-80 units off its neighbours: a hole in the box), and was
  // measured from a grid 30 units right of the blocks (cut 50 units inside the window on the right). Now a play column is its
  // own clip, centred on its blocks, scenery clips by itself, and every column with a block uses the one half-width
  { const hwK = {}, byK = {}; for (const c of clips) if (c.play) (byK[c.k] = byK[c.k] || []).push(c.hw);
    // the world's median (a block column); a column wider than twice that (a lone wide piece, not a block) keeps its own
    for (const k in byK) { const v = byK[k].sort((p, q) => p - q); hwK[k] = v[v.length >> 1]; }
    for (const c of clips) c.own = c.hw;
    for (const c of clips) if (c.play && (c.block || c.hw <= 2 * hwK[c.k])) c.hw = hwK[c.k];
    // the red world fills the screen: no window to be cut by, so a column shows as long as any part of it is in view
    for (const c of clips) if (c.k === 0 && c.f === 1) c.hw = -Math.min(c.own, 1500);
    if (process.env.HWDUMP) for (const k in byK) { const v = byK[k]; console.log(`  world ${k}: ${v.length} columns, half-width p50 ${v[v.length >> 1].toFixed(1)} used ${hwK[k].toFixed(1)} max ${v[v.length - 1].toFixed(1)}, own ${v.filter(x => x > 2 * hwK[k]).length}: ${clips.filter(c => c.play && !c.block && c.k == k && c.hw > 2 * hwK[k]).slice(0, 8).map(c => c.X + ":" + c.wid).join(" ")}`); }
  }
  // v48 (his 12-19: "the spider portal disappears after I enter it"): a column may tuck TUCK units under the cloud bank before
  // it is cut, so what you just passed stays a moment longer (the bank's puffs reach ~15 units in)
  const TUCK = 12;
  for (const c of clips) {
    const FADE = (+CLIPF + 0.02) * V1, vis = x => { const u = c.X + BACK - X_LOCK * (1 - c.f) - c.f * (x - eOf(c.k, x)); return u >= c.hw - TUCK + FADE && u <= W - c.hw + TUCK; };
    let on = false; trig.push(o(1007, X0, -300, { 51: String(c.g), 35: "0", 10: "0" }));
    for (let x = X_LOCK + 2; x < LEN; x += 2) { const v = vis(x); if (v !== on) { trig.push(o(1007, x, -330 - (on ? 30 : 0), { 51: String(c.g), 35: v ? "1" : "0", 10: v ? CLIPF : CLIPF })); on = v; } }
  }
  // v47 caps: shown while the own column is in and the neighbour column is out (both by the clip's rule above)
  { const visOf = c => { const FADE = (+CLIPF + 0.02) * V1; return x => { const u = c.X + BACK - X_LOCK * (1 - c.f) - c.f * (x - eOf(c.k, x)); return u >= c.hw - TUCK + FADE && u <= W - c.hw + TUCK; }; };
    let nCap = 0;
    for (const cp of capOf.values()) { const need = cp.need.map(k => clipOf.get(k)), not = cp.not.map(k => clipOf.get(k)).filter(Boolean);
      // v51: the column DRAWN beside it counts too: where a dream goes on after a deeper one, its two parts meet in the picture
      if (cp.sd && need[0]) for (const c of clips) if (c.block && c.k === need[0].k && !not.includes(c) && Math.abs(c.X - need[0].X - 30 * cp.sd) <= 15) not.push(c);
      if (!need[0] || (cp.span && need.some(c => !c))) { console.log(`  !! a cap / strip with a column missing never switches: ${cp.need[0]}`); continue; } const A = need.filter(Boolean).map(visOf), N = not.map(visOf); let on = false;
      trig.push(o(1007, X0, -360, { 51: String(cp.g), 35: "0", 10: "0" }));
      for (let x = X_LOCK + 2; x < LEN; x += 2) { const v = A.every(f => f(x)) && !N.some(f => f(x)); if (v !== on) { trig.push(o(1007, x, -390 - (on ? 30 : 0), { 51: String(cp.g), 35: v ? "1" : "0", 10: v ? CLIPF : CLIPF })); on = v; nCap++; } } }
    console.log(`  caps: ${capOf.size} cut-edge inlines, ${nCap} switches`); }
  // the windows open late: OPEN_S before the jump, coloured in over FADE_S from the colour of the world behind (eased: u^3)
  // v16 (his note: the clouds came too early and hid the gameplay): it opens only once the world you are in has nothing left
  // to play but the leap (its spikes stay drawn over the window), already in its own colours, faded in by alpha
  lin.forEach((L, i) => { const k = i + 1, x = Math.max(L.xp - OPEN_S * V1, L.x0 + 30);
    for (const ch of ch3(k)) colTo(x - 0.1 * V1, ch, colOf(k, ch), 0);
    alpha(x, G.win(k), 1, FADE_S); L.open = x; });
  // a leap: your press off the spikes carries you from world k0 to world k1; both avatars draw the same path (linear moves at
  // the route's own ticks; the up-and-down is the real jump through the y locks, both draw the bigger world's arc)
  const STEPS = 10;
  // v30 (his v29 note: "it gets off sync on like the 2nd dream like 1 row"): each avatar's own moves (MY[k], on top of its
  // y lock, which already adds s^k of every height change since the load) are kept exactly: 0 while its world is live, so it
  // stands where the real player is in its drawing. A leap draws ONE path on screen for both avatars -- from where the world
  // you leave shows you, to where the world you land in shows you, plus the real jump's rise and fall (the bigger world's) --
  // and each avatar's moves are that path minus what its lock adds. v15-v29 aimed every landing at the start floor's height
  // (SPOT): right for the generated levels (all on one floor), half a row off where his drawn floors differ.
  const MY = new Array(D + 1).fill(0), Y0 = pth[0].y;
  const leap = (L, target) => {
    const k0 = L.from, k1 = L.to, s0 = Math.pow(S, k0), s1 = Math.pow(S, k1), sm = Math.max(s0, s1), n = L.tl - L.tp, P0 = avPos[k0].slice();
    const yT = t => pth[Math.min(t, pth.length - 1)].y, yA = yT(L.tp), yB = yT(L.tl);
    const v0 = P0[1] + s0 * (yA - Y0), v1 = target[1] + s1 * (yB - Y0);          // on screen: where you are seen at the press / landing
    const tick = i => L.tp + Math.round(n * i / STEPS);
    const want = (i, k) => { const u = i / STEPS, t = tick(i), vis = v0 + (v1 - v0) * u + sm * (L.h(t) - u * L.h(L.tl));
      return [P0[0] + (target[0] - P0[0]) * u, vis - Math.pow(S, k) * (yT(t) - Y0)]; };   // y = the avatar's own move total MY
    { const w0 = want(0, k1); move(L.xp - 1, G.av(k1), w0[0] - avPos[k1][0], w0[1] - (avPos[k1][1] + MY[k1]), 0); }
    for (let i = 0; i < STEPS; i++) { const t0 = tick(i), t1 = tick(i + 1), xi = xAt(t0), secs = (t1 - t0) / TPS;
      for (const k of [k0, k1]) { const p = want(i, k), q = want(i + 1, k); move(xi, G.av(k), q[0] - p[0], q[1] - p[1], secs); } }
    for (const k of [k0, k1]) { const e = want(STEPS, k); avPos[k] = [target[0], target[1]]; MY[k] = e[1] - target[1]; trig.push(o(1346, pth[Math.max(0, L.tp - ROT_LAG)].x, Y(), { 51: String(G.avm(k, 0)), 71: String(G.avc(k)), 68: "180", 10: r2(n / TPS), 30: "0" })); }
    const xm = xAt(L.tp + Math.round(0.3 * n)); alpha(xm, G.av(k0), 0, 0.4 * n / TPS); alpha(xm, G.av(k1), 1, 0.4 * n / TPS);
    return L.xl;
  };
  lin.forEach((L, d) => { for (const ch of frostCh(d)) colTo(L.xp, ch, WHITE, 0.05); layers(L.xp + 0.12 * V1, d + 1, d + 1, 0.6); alpha(L.xp + 0.4 * V1, G.used(d), 0, 0.8); leap(L, SPOT[d + 1]); });
  // the jumps out: the window you are in drifts left for SLIDE_S before your press, by what puts your landing on the outer
  // world's own spot; the outer world wakes as you land; the window you left closes behind you
  lout.forEach(L => { const d = L.from, air = (L.tl - L.tp) / TPS * V1, s1 = Math.pow(S, d - 1);
    const dl = avPos[d][0] + 0.5 * air * s1 - SPOT[d - 1][0], NS = 10, x0 = L.xp - (SLIDE_S + 0.15) * V1;
    if (dl > 0) { for (let i = 0; i < NS; i++) move(x0 + i * SLIDE_S / NS * V1, G.layer(d), -dl * (smooth((i + 1) / NS) - smooth(i / NS)), 0, SLIDE_S / NS); avPos[d][0] -= dl; L.slide = dl; }
    if (d - 1) colTo(L.xp, CH.cb(d - 1), WORLD[d - 1].cb, 0.4);
    const xl = leap(L, SPOT[d - 1]);
    layers(L.xp + 0.1 * V1, d - 1, d, 0.4); layers(xl + 0.25 * V1, d - 1, d - 1, 1.6);
    // v37 (his: "When we exit from the green to the red ... the platform is completely gone ... I just can't see the gameplay for
    // a few seconds"): the window you jumped out of sat on the left of the view, over the outer world's next platforms, while it
    // melted. Now it also slides out of the view to the left as you land (eased in, 0.9 s), so it never covers what you play
    // v49 (his 12-19: "when you exit one of the dreams, you just don't see the gameplay ... In the entering, it's fine, but in the
    // exits, it looks bad"): the window you leave sat over the outer world until 0.9 s after you landed. Now it starts to leave
    // as the inner avatar fades (a quarter into the leap) and is gone 0.3 s after the landing, so you land in a clear view
    { const NS = 9, SL = 0.6, dx = 1400, xs = xAt(L.tp + Math.round(0.25 * (L.tl - L.tp))); for (let i = 0; i < NS; i++) move(xs + i * SL / NS * V1, G.layer(d), -dx * (smoothIn((i + 1) / NS) - smoothIn(i / NS)), 0, SL / NS); } });   // v24b (his: the dream "vanishes kinda suddenly"): it melts away over 1.6 s, then the frame fades
  // the avatar's shape follows the mode; a ball rolls, a spider turns over with its gravity, a cube spins on its own jumps
  { let m = 0, g = 1, xs = 0, sOri = 1; const live = t => { let d = 0; for (const L of LP) if (L.tl <= t) d = L.to; return d; };
    // v49 (his 12-19: "the ball was not spinning or wasn't looking great"): his ball icon is 8 hooked teeth round an 8-point
    // star, the same every 45 deg; at 1190 deg/s it turned ~20 deg a 60 fps frame, a step the eye reads as a twitch or as
    // standing still. 540 deg/s (9 deg a frame) reads as a steady roll
    const BALL_DPS = +arg("balldps", 540);
    const rollTo = (x0, x1, sign) => { for (let x = x0; x < x1; x += V1) { const secs = Math.min(V1, x1 - x) / V1; for (let k = 0; k <= D; k++) trig.push(o(1346, x, Y(), { 51: String(G.avm(k, 1)), 71: String(G.avc(k)), 68: r2(sign * BALL_DPS * secs), 10: r2(secs), 30: "0" })); } };
    for (let t = 1; t < pth.length; t++) { const p = pth[t], mm = MODES.indexOf(p.mode), gg = p.grav < 0 ? -1 : 1;
      if (mm >= 0 && mm !== m) { if (m === 1) rollTo(xs, p.x, g);
        // v46: the spider is shown standing (avm 2) or hanging (spf) by its gravity, never turned over (GD flips it, eye still right)
        for (let k = 0; k <= D; k++) { alpha(p.x, G.avm(k, m), 0, 0); if (m === 2) alpha(p.x, G.spf(k), 0, 0); alpha(p.x, mm === 2 && gg < 0 ? G.spf(k) : G.avm(k, mm), 1, 0); }
        m = mm; xs = p.x; if (m === 2) sOri = gg; }
      if (gg !== g) { if (m === 1) { rollTo(xs, p.x, g); xs = p.x; } g = gg; }
      // the spider's legs on the side its gravity pulls to: turned over on entering upside down and on every flip after
      if (m === 2 && sOri !== g) { const xf = p.x; for (let k = 0; k <= D; k++) { alpha(xf, g < 0 ? G.avm(k, 2) : G.spf(k), 0, 0); alpha(xf, g < 0 ? G.spf(k) : G.avm(k, 2), 1, 0); } sOri = g; }
    }
    if (m === 1) rollTo(xs, LEN, g);
    // GD's cube turns at one speed in the air (a flat jump, 0.425 s at 1x, is half a turn: ~424 deg/s), whether it jumped or
    // fell, the other way upside down, and lands flat on the nearest quarter turn (Evgeni 2026-12-14: "the cube ... looks a
    // bit off in the feel and movement from the real cube": it used to turn 180 over any air, and not at all on a fall)
    const PRESS = ev.filter(e => e.type === "press").map(e => e.tick), SPIN_UP = 40;
    // the button is down at tick t (a hold carried through a landing jumps again: that jump is the button's too)
    const EVS = ev.filter(e => e.type === "press" || e.type === "release").sort((p, q) => p.tick - q.tick);
    const DOWN = t => { let d = false; for (const e of EVS) { if (e.tick > t) break; d = e.type === "press"; } return d; }; let nSpin = 0;
    const CUBE_DPS = 180 / 0.425, leapAt = t => LP.some(L => t >= L.tp - 2 && t <= L.tl + 2);
    for (let t = 1; t < pth.length; t++) { const p = pth[t];
      if (p.grounded || !pth[t - 1].grounded || p.mode !== "cube" || p.x < X_LOCK || leapAt(t)) continue;
      let tl = t; while (pth[tl] && !pth[tl].grounded && pth[tl].mode === "cube") tl++;
      const air = (tl - t) / TPS, turn = Math.round(CUBE_DPS * air / 90) * 90; if (!turn || leapAt(tl)) { t = tl; continue; }
      const spin = { 51: String(G.avm(live(t), 0)), 71: String(G.avc(live(t))), 68: String((p.grav < 0 ? -1 : 1) * turn), 10: r2(air), 30: "0" };
      // v40 (his 12-15 laptop run of v39: "still spins on the start" with no click): a spin fired by x turned the avatar where
      // the ROUTE jumps, pressed or not. A jump's spin is now fired by the jump itself: a hidden collision block (1816) up in
      // the jump's arc, out of reach of a player who stays on the ground, spawns the spin when the player passes through it
      // (once an attempt). A fall (no press) keeps its x spin: a fall happens wherever the route walks off
      const pressed = DOWN(t - 1) || PRESS.some(q => q >= t - 4 && q <= t), sg_ = p.grav < 0 ? -1 : 1, yg = pth[t - 1].y;
      // the block (15 x 30) sits up in the arc, and never where the route is before this jump (a held re-jump starts right
      // where the last jump comes down: a wide block there spun the cube twice at once)
      const hit = (q, bx, by) => Math.abs(pth[q].x - bx) < 7.5 + 15 && Math.abs(pth[q].y - by) < 15 + 15;
      let ta = t; while (ta < tl && sg_ * (pth[ta].y - yg) < SPIN_UP) ta++;
      while (ta < tl - 6) { const bx = pth[ta].x, by = pth[ta].y + sg_ * 15; let clash = false; for (let q = Math.max(0, t - 240); q < t; q++) if (hit(q, bx, by)) { clash = true; break; } if (!clash) break; ta += 2; }
      if (pressed && ta < tl - 6) { const id = 1001 + nSpin, gq = 4000 + nSpin++; if (gq > 4999) throw new Error("too many jump spins for groups 4000-4999");
        objs.push(o(1816, pth[ta].x, pth[ta].y + sg_ * 15, { 128: "0.5", 129: "1", 80: String(id), 57: String(G.real) }));
        trig.push(o(1815, X0, 2440 + 30 * (nSpin % 40), { 138: "1", 95: String(id), 51: String(gq), 56: "1" }));
        trig.push(o(1346, X0 + 60, 2440 + 30 * (nSpin % 40), Object.assign(spin, { 10: r2(Math.max(0.05, (tl - ta - ROT_LAG) / TPS)), 62: "1", 57: String(gq) })));
      } else trig.push(o(1346, pth[Math.max(0, t - ROT_LAG)].x, Y(), spin));
      t = tl; }
  }
  // EFFECTS, only in the world you are in (a frozen world keeps its last light): the light runs over the structures band by
  // band on every beat (a diagonal wave, one band lit a beat, a bar round), the sky breathes on the bar, the cloud tops shimmer
  // and bob. All by colour (works the same in every scaled copy) and one small move per window.
  { const live = []; { let k = 0, x = X_LOCK; for (const L of LP) { live.push([k, x, L.xp]); x = L.xl; k = L.to; } live.push([k, x, LEN]); }
    const bt = t => Math.ceil((t - BEAT0) / PER);
    // v21 (his: "i dont like those pulses on all the objects its very crude anti patternish"): no beat pulses on the
    // structures, the sky or the cloud tops any more; the lit inlines stay steady (colOf), the windows hold still
    void bt; void live;
    // v47 (his 12-18 call: "the bigger effect of movement on the structures themselves"): a light SWEEPS over the structures --
    // not a pulse of the whole level: the four diagonal bands of inline light up one after the other (0.12 s apart), a soft
    // white sheen that glides along every structure once every 2 bars, only in the world you are playing (stops 1 s before
    // you leave it; the freeze sets its frost after). Colour only, so every scaled copy shows the same. --sheen 0 = off
    if (arg("sheen", "1") !== "0") { const tOfX = x => { let lo = 0, hi = pth.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (pth[m].x < x) lo = m + 1; else hi = m; } return lo / TPS; };
      const xOfT = t => xAt(Math.round(t * TPS)); let n = 0;
      for (const [k, xa, xb] of live) { const ta = tOfX(xa) + 0.6, tb = tOfX(xb) - 1.0, w = WORLD[k], E = EDGE47(w), Hh = E.map(v => Math.round(v + (255 - v) * 0.7));
        for (let b = bt(ta); BEAT0 + b * PER < tb; b += 8) { const t0 = BEAT0 + b * PER;
          for (let p = 0; p < 4; p++) { const t1 = t0 + 0.12 * p; if (t1 + 0.9 > tb) break;
            colTo(xOfT(t1), CH.edge(k, p), Hh, 0.18); colTo(xOfT(t1 + 0.22), CH.edge(k, p), E, 0.65); n++; } } }
      console.log(`  sheen: ${n} light sweeps over the structures' bands`); }
    // v47 soft view (his 12-18 call: "maybe we can use some soft effects inside these dreams to play with the view, but nothing
    // too drastic because the gameplay is not the greatest anyway"): inside a dream the whole view leans a little, side to
    // side, one slow lean every 4 bars (green 1.2 deg, blue 2 deg), eased; level again 1.2 s before every leap and at home.
    // Only GD and the workbench viewer's camera draw it; --sway 0 = off
    if (arg("sway", "1") !== "0") { const tOfX = x => { let lo = 0, hi = pth.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (pth[m].x < x) lo = m + 1; else hi = m; } return lo / TPS; };
      const xOfT = t => xAt(Math.round(t * TPS)), rot = (t, deg, secs) => trig.push(o(2015, xOfT(t), Y(), { 68: r2(deg), 10: r2(secs), 30: "1", 85: "2", 36: "1" })); let n = 0;
      for (const [k, xa, xb] of live) { if (!k) continue; const ta = tOfX(xa) + 1.0, tb = tOfX(xb) - 1.2, A = k === 1 ? 1.2 : 2, L4 = 16 * PER; let sgn = 1, t = ta;
        while (t + L4 <= tb) { rot(t, sgn * A, L4); t += L4; sgn = -sgn; n++; }
        if (n) rot(t, 0, 1.0); }
      console.log(`  sway: ${n} slow leans inside the dreams`); }
    // v22 (his: "when i say pulsing i mean that object scale up and down, its still there"): the window bob moved only the
    // puff highlights (group hi) against their still bodies every 1.6 s, so every cloud puff seemed to swell and shrink.
    // Gone: nothing in the level moves on a period now (tools/growpulse.js PARTBOB catches it).
  }
  // v39 dream warp (Evgeni 2026-12-15 on the warp lab, PR 792: "a tiny bit of those here there should add some more fluid
  // effects, especially in dreamy ... stuff"; pinch "weird", strong settings distort gameplay): GD 2.2 shaders, only the
  // GD-checked gentle ones (knowledge/shaders.md): a small bulge + a chromatic fringe that grow one step per dream deeper,
  // all faded back to nothing on the way home. --warp 0 = off. Only GD draws them.
  // v52: no shock wave on the landings any more (--wave <strength> puts it back): GD frames of four versions (2026-12-21,
  // tools/warpvariants.js) show it tears the picture along its front for 0.8 s, at 0.3 and still at 0.1; without it, clean.
  if (arg("warp", "1") !== "0") {
    // v40 (his v39 run: "the wrapiing is way too strong"): a whisper, about a quarter of v39 (bulge 0.3 / 0.5, chroma 1 / 1.5,
    // shock wave 2); Rainbow Road's round 5 found the same: str 2 is too strong in a real level, 0.4 was still felt
    const ST = [{ b: 0, r: 0, c: 0 }, { b: 0.08, r: 350, c: 0.3 }, { b: 0.12, r: 350, c: 0.45 }], WAVE = { speed: 1, thick: 3, str: +arg("wave", "0"), width: 15, fout: 1 };
    const sh = (id, x, p) => trig.push(o(id, x, Y(), Object.assign({ 36: "1", 30: "0" }, p)));
    const set = (x, d, secs) => { const s = ST[Math.min(d, ST.length - 1)];
      sh(2916, x, { 10: r2(secs), 176: r2(s.b), 180: r2(s.r), 138: "1", 188: "1" });
      sh(2910, x, { 10: r2(secs), 180: r2(s.c), 189: r2(s.c * 0.5), 188: "1", 190: "1" }); };
    const wave = x => WAVE.str && sh(2905, x, { 175: r2(WAVE.speed), 180: r2(WAVE.thick), 176: r2(WAVE.str), 179: r2(WAVE.width), 182: r2(WAVE.fout), 138: "1", 188: "1", 10: "0" });
    sh(2904, -2, { 196: "0", 197: "0" });
    lin.forEach((L, k) => { set(L.xl, k + 1, 1.5); wave(L.xl); });
    lout.forEach((L, j) => { const d = D - 1 - j; set(L.xl, d, d ? 1.5 : 2.5); if (d) wave(L.xl); });
  }
  objs.push(o(1, LEN + 600, -300));
  objs.push(...trig);
  const src = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"));
  const level = { header: require("./scenekit.js").channels(src.level.header, HDR), objects: objs };
  GD.setField(src.rec, "k2", "s", NAME); GD.setField(src.rec, "k45", "i", String(SONG));
  if (OFFSET) level.header = /(^|,)kA13,/.test(level.header) ? level.header.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + OFFSET) : level.header + ",kA13," + OFFSET;
  // v29: the player spawns on his first box (GD's spawn group: header kA36 + the 3802 marker in that group), no ramp, no ground
  if (SKETCHED) level.header = level.header.replace(/(^|,)kA36,[^,]*/, "") + ",kA36," + SPAWN_G;
  writeGdlvl(OUT, src.rec, level);
  // v32: the avatar-sync sidecar for tools/avatarsync.js (Evgeni 2026-12-15: "the spider is broken again"): where each world's
  // avatar is drawn against where its world's drawing has the player, on every live stretch, checked in the viewer's own code
  { const live = [], ends = [[0, 0]].concat(LP.map(L => [L.from, L.tp, L.to, L.tl]));
    let k = 0, t = 0; for (const L of LP) { live.push([k, t, L.tp]); k = L.to; t = L.tl; } live.push([k, t, pth.length - 1]); void ends;
    fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".avsync.json"), JSON.stringify({ S, D, PY, CAMB, spotY: SPOT.map(p => p[1]), copy: [0, 1, 2].map(G.copy), av: [0, 1, 2].map(G.av), avm: [0, 1, 2].map(k => [0, 1, 2].map(m => G.avm(k, m))), avc: [0, 1, 2].map(G.avc), spf: [0, 1, 2].map(G.spf), live })); }
  return { level, GP, LP, trig: trig.length, END, events: ev, clips: clips.length };
}
// where each leap lands (s), on the planned run
function landings(GP) { const pth = GD.run(GD.makeWorld(GP.C.objects, GP.C.header), GP.events).path, pr = GP.events.filter(e => e.type === "press").map(e => e.tick);
  return GP.leaps.map(L => { const tp = pr.filter(t => pth[t].x < L.xs - 15).pop(); let tl = tp + 2; if (!pth[tp].grounded) while (pth[tl] && pth[tl].grounded && tl < tp + 24) tl++; while (pth[tl] && !pth[tl].grounded) tl++; return tl / TPS; }); }   // v33: a press buffered just before a landing leaves from that landing
// --fit: lengthen / shorten the section before each leap (coarse, regenerated) and its run-up (fine, 8-18 cols) till every
// landing is within 0.06 s of its moment; one leap at a time, in order
function fit() {
  for (let round = 0; round < 24; round++) {
    const GP = gameplay(), got = landings(GP), j = got.findIndex((t, i) => Math.abs(SYNC[i] - t) > 0.06);
    console.log(`fit ${round}: landings ${got.map(t => t.toFixed(2)).join(", ")} (want ${SYNC.join(", ")})`);
    if (j < 0) { fs.writeFileSync(SYNCF, JSON.stringify({ song: SONG, songstart: OFFSET, sync: SYNC, landings: got.map(t => +t.toFixed(3)), cols: PLAN.map(p => p[1]) }, null, 1) + "\n"); return got; }
    const dc = Math.round((SYNC[j] - got[j]) * V1 / 30), li = PLAN.map((p, i) => p[0] === "leap" ? i : -1).filter(i => i >= 0)[j], si = li - 1, lead = PLAN[li][1] + dc;
    if (dc && lead >= 8 && lead <= 18 && Math.abs(dc) <= 3) PLAN[li][1] = lead;
    else if (dc) { PLAN[si][1] += dc + (12 - PLAN[li][1]); PLAN[li][1] = 12; }
    else PLAN[li][1] += SYNC[j] > got[j] ? 1 : -1;   // under one col off but over 0.06 s: a col is 0.096 s
  }
  throw new Error("the fit did not settle");
}
function save(b) {
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: b.events }));
  const r = require("./routesave.js").save(OUT, b.events);
  const shots = [2, 6].concat(...SYNC.map(t => [t - 0.6, t + 0.3, t + 2]), [b.END - 2]).filter(t => t < b.END).map(t => Math.round(t * TPS));
  const stations = [[0, b.LP[0].tl / TPS, "red: cube"]].concat(b.LP.map((L, i) => [L.tl / TPS, i + 1 < b.LP.length ? b.LP[i + 1].tl / TPS : b.END + 1, `${WORLD[L.to].name} (after leap ${i + 1})`]));
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/rgbdream.js", attempts: 1, runs: [{ label: "route", events: b.events }],
    stations: stations.map(([t0, t1, name], n) => ({ n: n + 1, name, span: [Math.round(t0 * TPS), Math.round(t1 * TPS)], groups: [5, 30, 10, 11, 12, 20, 21, 22, 81, 82, 91, 92] })),
    note: "v15 RGB dream: does the camera-y lock (142) keep every drawn world still while GD's camera follows the cube / ball / spider; the slide left before each jump out; windows open 2.5 s before each jump in",
    watch: { groups: [5, 30, 20, 21, 22, 91, 92], every: 24, shots, half: true } }, null, 1));
  return r;
}
if (require.main === module) {
  require("./heavy.js").claim();
  if (a.includes("--fit")) fit();
  const b = build();
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${b.level.objects.length} objects (${b.trig} triggers, ${b.clips} clip groups), ${b.END.toFixed(1)} s, join fixes ${b.GP.fixes}`);
  for (const L of b.LP) console.log(`  leap ${WORLD[L.from].name} -> ${WORLD[L.to].name}: press ${(L.tp / TPS).toFixed(2)} s, air ${((L.tl - L.tp) / TPS).toFixed(2)} s${L.slide ? `, slide left ${L.slide.toFixed(0)}` : ""}`);
  b.GP.secs.forEach(sc => console.log(`  ${sc.id} ${sc.type} (${WORLD[sc.world].name}, ${sc.mode}): cols ${sc.x0}-${sc.x1}`));
  const r = save(b); console.log(r.ok ? `route saved: ${r.presses} presses` : `route NOT saved: ${r.why}`);
}
module.exports = { build, mapK, WORLD, gameplay, PLAN };
