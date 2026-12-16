// node tools/planetlab.js [--check] [--hop [--angles 90,180,270] [--orbit]] [--rainbow [--orbit]] [--laps 4] [--r 238.73] [--zoom 0.4] [--out f.gdlvl] [--name "GDLM planet lab"]
//   -> levels/lab/gdlm_planet_lab.gdlvl (+ .planned.json + .probe.json)
// GDLM planet lab: round play by turning the WORLD, not the player (Evgeni 2026-12-15: "in theory if the circle is rotating under
// the cube ... and we somehow transform the vision that the camera is rotating from the middle"; after the ring labs: "the
// jumps look bad and uneven across all angles", "i imagine the circular play very close to what i sketched"). LOOP.md
// "The planet lab". GD points gravity 4 ways only, so a cube riding a ring jumps along an axis, not straight out; here it never
// turns at all:
//   - the real play is a straight line: an invisible floor at height F with invisible hazards, ordinary cube jumps at 1x;
//   - a drawn planet (disc, rim, and a deco copy of every obstacle) is "rolled" onto that line: an object at (x, y) on the line
//     is drawn at angle pi/2 - (x - X0) / RR, radius RR + (y - F) round the planet's centre C, turned to point outward
//     (RR = lap length / 2 pi: one lap = 1500 units = 50 blocks);
//   - the planet group (and C, and the stars) is locked to the player's x (901 key 58), so C stays right under the cube;
//     the planet rotates about C counterclockwise at v / RR (1346, one trigger for the whole run), so the obstacle under
//     the cube is always the one the real line has there, and a height over the line is a height straight out of the planet;
//   - a chain of static cameras (1914, one every 0.5 s, linear) keeps the view's centre on C at zoom 0.4, and camera rotate
//     (2015) turns the view by the same angle the planet turns, so on screen the planet stands still and the cube runs round
//     it clockwise, every jump straight out from the planet and the same at every angle; the stars (not rotated) wheel by;
//   - laps: the same rim comes round every 50 blocks; each lap brings its own obstacles (LAP_PLAN, shaped after his "cirlce
//     movement" sketch: spikes, stepped teeth, an arch, an orb), each drawn copy faded in about half a lap ahead (on the far
//     side) and out half a lap after it is passed, in 8 bins a lap;
//   - GD's ground hidden (2899 key 161), the player spawned at the line's height (kA36 marker): no ground play.
// UNCHECKED in GD: the sign of 2015 (the viewer: + turns the world clockwise on screen), whether a 1346 about a centre that a
// lock moves stays exact, how a chain of 1914s pans (GDLM 93: smooth). --check: the sim only, no file.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const K = require("./scenekit.js");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const CHECK = a.includes("--check"), ZOOM = +arg("--zoom", 0.4);
const B = 30, TPS = 240, LAP = 1500, RR = +arg("--r", LAP / (2 * Math.PI)), V = GD.SPEEDS[1].x * 60;   // units / s at 1x
const F = 22 * B;                 // the line's floor top (block tops); the planet's centre RR below it, over GD's camera floor (the view's centre >= 307 at zoom 0.4)
// GD never shows x < 15 (12-15 probe log), so the view's centre can't sit left of 15 + its half width (654 at zoom 0.4): with the
// first planet at x 90 the view stood still for 2.1 s while the planet turned under it (12-15 his "in the beginning i am static and
// the planet rotates"). A zoom-in start can't fix it (centred on C, the cube is out of a close view). So the first planet sits where
// the view starts (its top at x 669): the cube runs in on a straight runway at play height onto its top, and then it turns.
const X0 = 15 + 654;              // where the first planet's top meets the line, its lock / rotate / camera rotate start
const CY = F - RR;
const G = { CLD: 440, ENT: 432, SPIN: 420, TUN: 400, DASH: 260, HID: 10, MOVE: 200, ROT: 201, AIM: 230, MACH: 50, SPAWN: 60, COVER: 70, RUN: 71, WATCH: 280, BIN: 600 };   // MOVE / ROT 2 a planet, AIM / WATCH 1, DASH 2 (7 planets fit)   // BIN + 8 * lap + bin (600 up: at 300 the 14 laps of Rainbow Road ran into TUN 400+ and the lap fades hid the entrance clouds and the final rainbow, 12-15)
const o = (id, x, y, p = {}, ex = {}) => ({ id, x, y, rot: ex.rot || 0, flipX: !!ex.flipX, flipY: !!ex.flipY, props: Object.assign({}, p) });
const grp = (q, ...g) => { q.props[57] = [q.props[57], ...g].filter(Boolean).join("."); return q; };

// each lap's obstacles, in blocks along the lap (0 = where the lap starts, under the cube; 50 = the next lap's 0):
//   steps stay 1 high: the round play must fit in the view at every angle (rim 8 + step 1 + a jump 2.2 < 13.3 blocks)
//   s u = a spike on the floor at u; b u w h = a block step w wide, h high; o u h = a yellow orb h blocks over the floor;
//   p u = a spike standing on whatever block is at u (on top of a step)
//   reverse (12-15 his "a reverse play where you can jump ... off clouds a bit outside"): g u = a yellow gravity portal on the
//   floor at u (up to the clouds), c u w = a cloud ceiling CH blocks over the floor from u, w wide (solid, run on upside down),
//   h u = a spike hanging from the cloud ceiling at u, n u = a blue gravity portal under the ceiling at u (back down)
const STARS = process.argv.includes("--stars"), COVER = process.argv.includes("--cover");   // off by default (12-15 his "keep bg empty for now")
const LAP_PLAN = [
  // 1: single spikes all round, then a double
  ["s 12", "s 21", "s 30", "s 39", "s 40"],
  // 2: the teeth of his sketch (hop tooth to tooth), a spike, a step with a spike on it
  ["b 7 3 1", "s 10", "s 11", "b 12 3 1", "s 15", "s 16", "b 17 3 1", "s 25", "b 30 4 1", "p 31", "s 41", "s 42"],
  // 3: the arch: a long step with a spike on top, a double, the orb over a spike row
  ["b 8 10 1", "p 12", "s 24", "s 25", "o 34 1", "s 33", "s 34", "s 35", "s 36", "s 45"],
  // 4: everything together, a bit denser
  ["s 6", "s 7", "b 12 3 1", "p 13", "b 17 3 1", "s 25", "o 31 1", "s 30", "s 31", "s 32", "s 33", "b 38 3 1", "s 44", "s 45"],
];
const SEAL_R = +arg("--seal", 5); const SEAL_MAX = 6;   // never over 6 rows: the view ends there   // --layout: the hidden kill row's underside, rows over the line (over his highest jumps and orbs)
const CH = 4;   // the cloud ceiling's underside, blocks over the floor (the round play must still fit the view: rim 8 + 4 < 13.3)
const REV_PLAN = [
  // up onto the clouds: run upside down under them, jump the hanging spikes, back down
  ["s 6", "g 11", "c 10 22", "h 18", "h 24", "h 25", "n 31", "s 40", "s 41"],
  ["s 5", "s 6", "g 11", "c 10 24", "h 17", "h 18", "h 26", "h 27", "n 33", "b 40 3 1", "p 41"],
];
// --layout <sketch.json> (12-15 evening, Rainbow Road from his drawing: specs/rainbowroad_even.sketch.json): the planets, dashes and
// every obstacle, portal, orb and the path read from his sketch by lib/planetsketch.js (LOOP.md "Rainbow Road from his layout"),
// the presses found along HIS drawn path (lib/followplan.js), every surface he did not draw sealed (a flip, a fall or a flight off
// his route dies: his "there shouldn't be skips")
const LAYOUT_F = arg("--layout", ""), SHIFT = 266;
const LAYOUT = LAYOUT_F ? require("../lib/planetsketch.js").PLANETSKETCH.read(JSON.parse(fs.readFileSync(LAYOUT_F, "utf8")), { shift: SHIFT }) : null;
// his viewer marks on the built level, kept beside his sketch (never in it): <sketch>.edits.json {drop: [{k, x}], add: [{k, x, h | r}]}
// in line x (12-15 "remove the first one the 4", "extend this cloud forward like 3 blocks")
if (LAYOUT) { const EF = LAYOUT_F.replace(/\.sketch\.json$/, ".edits.json");
  if (EF !== LAYOUT_F && fs.existsSync(EF)) { const E = JSON.parse(fs.readFileSync(EF, "utf8"));
    for (const d of E.drop || []) { const i = LAYOUT.items.findIndex(q => q.k === d.k && Math.abs(q.x - d.x) < 3); if (i < 0) throw new Error("edits: no " + d.k + " at x " + d.x); LAYOUT.items.splice(i, 1); }
    for (const q of E.add || []) { const it = { k: q.k, x: q.x }; if (q.h != null) it.h = q.h; if (q.r != null) it.r = q.r; if (!LAYOUT.items.some(p => p.k === it.k && p.x === it.x)) LAYOUT.items.push(it); }
    // set: change one of his pieces in place, e.g. {k: "orb", x, id: 141, s: 1.5} (an orb's kind and its size)
    for (const d of E.set || []) { const it = LAYOUT.items.find(q => q.k === d.k && Math.abs(q.x - d.x) < 3); if (!it) throw new Error("edits: no " + d.k + " at x " + d.x);
      for (const [k, v] of Object.entries(d)) if (!["k", "x", "why"].includes(k)) it[k] = v; }
    LAYOUT.items.sort((p, q) => p.x - q.x);
    console.log(`  edits: ${(E.drop || []).length} dropped, ${(E.add || []).length} added (${EF})`); } }
const RAINBOW = a.includes("--rainbow") || !!LAYOUT, HOP = a.includes("--hop") || RAINBOW, ORBIT = a.includes("--orbit") || !!LAYOUT;   // two planets: a dash from the first to the second (12-15 his "dash into another planet and continue from there ... smoothly transitioning")
const LAPS = Math.min(+arg("--laps", LAP_PLAN.length), LAP_PLAN.length);
const TAIL = 10;                  // blocks of line after the last lap (a clean planet: the last lap fades out too, 12-15 his "last lap hits the spikes")
// the planets: O = where its top meets the line (its centre's x as its lock starts), laps = its LAP_PLAN rows (lap 0 starts at O),
// end = where it lets go (lock and turn end; its centre then rests at end), cam = where the view's turn starts (GD's camera reaches it)
// --hop: planet A turns from O 90; its view turn starts 20 blocks in (past GD's camera clamp at 669) and ends 2 whole view laps later,
// so the view is upright as the cube leaves A on its top; a green dash orb there, an 18-block gap, planet B (another colour)
const GAPU = 840;
// --even <total s> (12-15 evening his "place the whole length ... the ending like 4-5 seconds, the beginning like 3 seconds, and
// everything else cut evenly towards all the planets ... just with the dashes without any gameplay ... then I'll add the layout"):
// the rainbow skeleton with NO obstacles, every planet the same time on it (it lets go wherever that time ends: any angle), the
// entrance glide, the 6 dashes and the final dash as they are; the planet time = (total - entrance - dashes - ending) / 7
const EVEN = a.includes("--even") ? +arg("--even", 85) : 0, V0 = 311.58;
const EVEN_SPAN = EVEN ? Math.round((EVEN - (X0 - 15) / V0 - 6 * GAPU / V0 - (900 + 420) / V0) / 7 * V0 / B) * B : 0;
if (EVEN && EVEN_SPAN < 600) throw new Error("--even " + EVEN + " s leaves the planets too little time");                 // centre to centre: 2 radii + a 26-block gap (12-15 his "lets dash a bit further")
const PLANETS = [];
if (LAYOUT) LAYOUT.planets.forEach((p, i) => PLANETS.push({ O: p.O, end: p.end, laps: Array.from({ length: Math.ceil((p.end - p.O) / LAP) }, () => []), cam: p.O, ch: 800 + 20 * i, dash: true, hue: i,
  label: p.label, items: LAYOUT.items.filter(it => it.x >= p.O - 30 && it.x < p.end + 30) }));
else if (!HOP) PLANETS.push({ O: X0, laps: LAP_PLAN.slice(0, LAPS), cam: X0, end: X0 + LAPS * LAP + TAIL * B, ch: 800 });
else {
  // 12-15 his "lets do 3 of those dashes. and a bit less gameplay on each planet": 4 planets, about a lap each
  // 12-15 his "dash to another planet from an angle ... like to the bottom, or to the top or to anywhere, and continue on that
  // planet from the same orientation": planet i lets go ANG[i] degrees past its top (clockwise on screen: 90 = its right side,
  // dashing down), its lap that much longer; the view keeps its angle across the dash, so the next planet lies that way on screen
  // and the cube lands on it at the same screen angle and runs on round it tilted. --angles 0,0,0 = every dash off the top
  // --rainbow (12-15 his "each of the planets to be a rainbow ... the color of the specific rainbow in order (structures, spikes)"):
  // 7 planets red .. violet, a lap each, two of them with the reverse cloud stretch, a dash between each
  const ROWS = EVEN ? Array.from({ length: 7 }, () => []) : RAINBOW ? [LAP_PLAN[0], LAP_PLAN[1], REV_PLAN[0], LAP_PLAN[2], LAP_PLAN[3], REV_PLAN[1], LAP_PLAN[3]] : LAP_PLAN;
  const NP = RAINBOW ? 7 : 4;
  const ANG = String(arg("--angles", RAINBOW ? "0,90,0,180,0,270" : "90,180,270")).split(",").map(Number);
  let O = X0;
  for (let i = 0; i < NP; i++) {
    const dash = i < NP - 1 || RAINBOW, ang = dash ? (ANG[i] || 0) / 360 : 0;
    const P = { O, laps: [ROWS[i]], cam: O, end: O + (EVEN ? EVEN_SPAN : LAP * (1 + ang) + (dash ? 0 : TAIL * B)), ch: 800 + 20 * i, dash, hue: i };
    PLANETS.push(P); O = P.end + GAPU;
  }
}
// --rainbow ends with a dash too (12-15 his "the ending dash into just some kind of something very pretty with rainbows, and it
// just dashes all the way to the finish"): off the last planet through rainbow ribbons to the end (FIN, not a planet)
if (LAYOUT && PLANETS[0].O !== X0) throw new Error("--layout: the red planet starts at " + PLANETS[0].O + ", not " + X0 + " (SHIFT)");
// 12-15 after v8 in GD, his "let's do so the player can let go after the dash, let's say after a second ... and have the end
// screen": the final dash is held ~1 s (rel: hidden spikes under and over the line only up to there), then free on the line,
// and the end comes ~1 s later (the dash is ~2 s, was ~2.6)
const FIN = LAYOUT ? { O: Math.min(LAYOUT.fin.end - 750, PLANETS[PLANETS.length - 1].end + Math.round(2.0 * V)), rel: PLANETS[PLANETS.length - 1].end + Math.round(1.0 * V), fin: true } : RAINBOW ? { O: PLANETS[PLANETS.length - 1].end + 900, fin: true } : null;
const NEXT = i => PLANETS[i + 1] || FIN;
const LAST = PLANETS[PLANETS.length - 1], XEND = FIN ? FIN.O : LAST.end;
// --rainbow starts with a dash too (12-15 his "instead of that first block, also that we are gliding on the clouds ... a fitting
// entrance compared to the other dashes"): a dash orb right after the spawn, a cloud tunnel onto the red planet's top
const ENTRY = RAINBOW, EX = 90, ENT = { end: EX, entry: true };
// the rainbow (red .. violet), one hue a planet: its steps and spikes in it, the rim and clouds a light tint, the disc a dark shade
const HUES = [[255, 64, 64], [255, 150, 40], [255, 225, 60], [70, 215, 90], [60, 140, 255], [100, 80, 235], [190, 90, 240]];
const CHRL = 750, rbw = x => RAINBOW ? CHRL + ((Math.floor(x / 60) % 7) + 7) % 7 : null;   // 12-15 his "all our white lines everywhere to be rainbowish": lit edges in rainbow bands 2 blocks each (CHRL 750-756, the pure hues a touch lit; the planet rims blend in CHF 0-6 so they shine)
// a cloud ceiling's running surface, one column. 12-15 it was a dark band with a rainbow edge line (his "not clear where the ground
// is"); 12-16 his "remove those rainbow lines from the clouds ... any lines ... the gameplay is okay now": in --layout (Rainbow Road)
// the underside is plain cloud body (ch 9), no band, no line. `--cloud-lines` brings the old look back.
const CLOUD_LINES = a.includes("--cloud-lines") || !LAYOUT_F;
const CGL = 300, CHBH = 760, CHO2 = 761, HOLE = -1, CHO = 989, TUNC = 940, TUNK = 3, CHL = 991, CHBG = 990, CHC = 992, CHS = 720, CHA = 700, CHG = 710, CHF = 730;   // CHF the finale's ribbons   // CHS sky tint (982 + planet), CHA the aura rings, CHG the planet glows   // + the clouds' highlight, the sky cover, the soft background clouds (992 + planet)   // the tunnels' colour channels: TUNC + 2 (TUNK gap + k) (+1 the back puffs)
const T_ALL = (XEND + 400 - X0) / V;   // every lock / rotate of the last planet runs past the end (GD fires 3600 ~400 units early)

// the rolling map: a point (x, y) of the line -> planet P at the start (angle, radius) and the outward turn (GD rot, clockwise deg)
function roll(x, y, P = PLANETS[0]) {
  const th = Math.PI / 2 - (x - P.O) / RR, r = RR + (y - F);
  return { px: P.O + r * Math.cos(th), py: CY + r * Math.sin(th), rot: 90 - th * 180 / Math.PI, k: r / RR };
}
const deg = d => +(((d % 360) + 360) % 360).toFixed(2);

// a cumulus as puffs in its own frame (a along, b up; 0,0 = the middle of its flat base), shaded the way his reference clouds
// are (12-15 his pictures: "deco on the level of these pictures, detail, lighting"): a flat darker base, a billowing body with
// big mounds on top, a lit cap on each mound (up and a bit against the light), tone 0 shadow / 1 body / 2 light
function cumulus(w, R) {
  const out = [], hump = a => Math.sin(Math.PI * (a / w + 0.5));
  for (let a = -w / 2; a <= w / 2; a += 16 + R() * 6) out.push({ a, b: R() * 4, d: 26 + R() * 10, tone: 0 });
  for (let a = -w / 2 + 10; a <= w / 2 - 10; a += 18 + R() * 8) out.push({ a, b: 10 + hump(a) * 10 + R() * 6, d: 30 + hump(a) * 20 + R() * 12, tone: 1 });
  const nm = Math.max(1, Math.round(w / 70));
  for (let k = 0; k < nm; k++) { const a = (k + 0.5 - nm / 2) * w / nm * 0.8 + (R() - 0.5) * 16, d = 38 + R() * 26 + hump(a) * 10, b = 18 + hump(a) * 14 + R() * 6;
    out.push({ a, b, d, tone: 1 }); out.push({ a: a - d * 0.12, b: b + d * 0.2, d: d * 0.58, tone: 2 }); }
  for (const q of out.filter(q => q.tone === 1 && q.b > 16 && R() < 0.5)) out.push({ a: q.a - q.d * 0.1, b: q.b + q.d * 0.22, d: q.d * 0.45, tone: 2 });
  return out.sort((p, q) => p.tone - q.tone);
}
const TONE = ["20a1.2a0.5a0a0", "0a0.85a0.78a0a0", null];   // the shadow a touch cooler   // HSV on the cloud's one (light) channel

// --layout: the mode his sketch has at x (the last portal before it; the level starts as a cube)
const FLY = new Set(["ship", "ufo", "wave", "swing"]);
const modeAt = x => { let m = "cube", bx = -Infinity; if (LAYOUT) for (const q of LAYOUT.items) if (q.k === "portal" && q.x <= x && q.x > bx) { m = q.mode; bx = q.x; } return m; };
function build() {
  const real = [], deco = [], mach = [];
  const inGap = x => PLANETS.some((P, i) => P.dash && x > P.end + 15 && x < (NEXT(i).rel || NEXT(i).O) - 15);
  // the line: an invisible floor of blocks from the start to past the end, open over each dash gap (hidden spikes under it)
  for (let x = 0; x < XEND + 600; x += B) {
    if (!inGap(x + 15)) real.push(grp(o(1, x + 15, F - 15), G.HID));
    // right under the line (top 9 under the cube's feet): a release anywhere in the gap, or no press at the orb, dies at once
    // (12-15 his "force the dash all the way, so you cant skip or release anywhere otherwise you will die"; at F - 75 a late release fell onto the next planet)
    else real.push(grp(o(8, x + 15, F - 9), G.HID));   // its hitbox top 3 under the dash line: a release falls onto it at once (12-15 his "hold all the way")
  }
  // --rainbow: the dash runs through a tunnel of clouds (12-15 his "during the dash ... surrounded by clouds that kill us if we
  // let go ... with the color of whatever we transition into and from"): puffs under the line (over its hidden spikes) and over
  // the corridor (over a row of hidden hanging spikes), their colour stepping from planet A's to planet B's over TUNK channels;
  // in the world (the dash is straight there), faded in as the cube nears the orb and out once it is on the next planet
  // (left in, they would swing round the screen with the view's turn)
  function tunnel(A, N, gi, glide) {
    if (LAYOUT && !glide) mach.push(ripple(A.end - 30));   // see SH below: a soft ripple as the dash starts
    const x0 = A.end + 15, x1 = N.O - 15, g = G.TUN + gi, R2 = K.rng(91 + gi);
    if (!glide) for (let x = x0 + 15; x < x1; x += B) real.push(grp(o(8, x, F + 75, {}, { flipY: true }), G.HID));
    // 12-15 his "the transition clouds are still very ugly compared to everything else": two banks of shaded cumulus (planetlab
    // cumulus(): flat darker base, billowing body, lit caps), the colour stepping from A's to B's along the gap. Under the
    // dash line the bank's lit tops reach up to just under the line (you skim over cloud tops); over it the bank's flat base is
    // the corridor's ceiling. One channel a step (its light colour), HSV for the shadow and body tones
    const put = (x, y, d, c, tone, zo) => deco.push(K.obj(1764, x, y, { ch: c, z: tone === 2 ? 2 : 1, zo, s: +(d / 8).toFixed(3), hsv: TONE[tone], groups: [g] }));
    const chAt = x => TUNC + TUNK * 2 * gi + 2 * Math.max(0, Math.min(TUNK - 1, Math.floor((x - x0) / (x1 - x0) * TUNK)));
    for (let x = x0 - 40; x <= x1 + 40; x += 95 + R2() * 30) {
      const w = 130 + R2() * 70, c = chAt(x);
      for (const q of cumulus(w, R2)) {   // under: tops up to ~F - 12
        const k = 1.15, top = 44 * k; put(x + q.a * k, F - 14 - top + q.b * k, q.d * k, c, q.tone, q.tone); }
      for (const q of cumulus(w * 0.9, R2)) put(x + 30 + q.a * 1.1, F + 54 + q.b * 1.1, q.d * 1.1, c, q.tone, q.tone);   // over: base = ceiling
    }
    for (let x = x0; x < x1; x += 40) if (R2() < 0.5) put(x + R2() * 30, F + 18 + R2() * 22, 3 + R2() * 2, CHL, 2, 9);   // sparkles in the corridor
    if (A.entry) mach.push(K.alpha(N.O + 30, g, 0, 0.25));   // the entrance: there from the start
    else mach.push(K.alpha(8, g, 0, 0), K.alpha(A.end - 0.15 * LAP, g, 1, 0.4), K.alpha(N.O + 30, g, 0, 0.25));   // short: off its gap the world tunnel swings round with the view's turn (12-15 GD run)
  }
  // the final dash: rainbow ribbons over and under the line (7 bands each, red outside, as a rainbow), a soft glow behind,
  // sparkles, hidden spikes over the corridor as in every dash; rects of at most 150 units (GD culls by an object's centre)
  // 12-15 round 4 his "maybe we can use some of the new warping techniques slightly somewhere": GD 2.2 shader triggers at the
  // lightest settings of the warp lab (tools/warplab.js on PR 792, knowledge/shaders.md there; his verdict "a tiny bit of those
  // here there ... especially in dreamy and planety and colorful stuff", no pinch): a soft ripple from the cube as each dash
  // starts, a light bulge + colour split through the final dash. The sim never sees them (screen only); the viewer can't draw them.
  const SH = (id, x, p) => K.trig(id, x, Object.assign({ 10: "0.5", 30: "0" }, p)), r3s = v => String(Math.round(v * 1000) / 1000);
  // 12-15 after v6 in GD: the strength-2 ripple at the dash start "way, way, way too strong" -> a fifth of it, thinner
  const ripple = x => SH(2905, x, { 175: "1", 180: "2", 176: "0.4", 179: "8", 181: "0", 182: "1", 512: "0", 138: "1", 188: "1", 10: "0" });
  const bulge = (x, b, secs, r = 400) => SH(2916, x, { 10: r3s(secs), 176: r3s(b), 180: String(r), 138: "1", 188: "1" });
  const chroma = (x, d, secs) => SH(2910, x, { 10: r3s(secs), 180: r3s(d), 189: r3s(d * 0.5), 188: "1", 190: "1" });
  if (RAINBOW && LAYOUT) mach.push(SH(2904, 6, { 196: "0", 197: "0" }));
  // 12-15 his "if we can do some slight warping, really slight in the gameplay": on every planet the view breathes, a bulge
  // easing up to 0.16 and back to 0.05 every 2 bars (the warp lab: 0.3 at radius 0 barely shows; 0.5 is the playable cap)
  if (RAINBOW && LAYOUT) for (const P of PLANETS) { const BR2 = 8 * 60 / 118.33 * V;
    for (let x = P.O + 0.5 * V, j = 0; x < P.end - 1.2 * V; x += BR2 / 2, j++) mach.push(bulge(x, j % 2 ? 0.05 : 0.16, 1.8));
    mach.push(bulge(P.end - 1.0 * V, 0, 0.8)); }
  function finale(A, N) {
    if (LAYOUT) mach.push(ripple(A.end - 30), bulge(A.end + 30, 0.45, 1.2), chroma(A.end + 30, 1.3, 1.2), bulge(N.O - 0.6 * V, 0, 1.5), chroma(N.O - 0.6 * V, 0, 1.5));
    const x0 = A.end + 15, x1 = N.O + 1300, g = G.TUN + 7, R2 = K.rng(97);   // the ribbons run on past the end (the view still shows it)
    for (let x = x0 + 15; x < (N.rel || N.O) - 15; x += B) real.push(grp(o(8, x, F + 75, {}, { flipY: true }), G.HID));
    for (let x = x0; x < x1; x += 150) { const w = Math.min(150, x1 - x), cx = x + w / 2;
      for (let k = 0; k < 7; k++) {
        deco.push(K.obj(211, cx, F + 58 + (6 - k) * 9, { ch: CHF + k, z: 1, zo: 2, sx: +(w / 30).toFixed(3), sy: 0.3, groups: [g] }));    // over: violet low .. red high
        deco.push(K.obj(211, cx, F - 22 - (6 - k) * 9, { ch: CHF + k, z: 1, zo: 2, sx: +(w / 30).toFixed(3), sy: 0.3, groups: [g] })); }  // under, mirrored
      deco.push(K.obj(211, cx, F + 85, { ch: CHF + 7, z: 1, zo: 0, sx: +(w / 30).toFixed(3), sy: 3.6, groups: [g] }), K.obj(211, cx, F - 50, { ch: CHF + 7, z: 1, zo: 0, sx: +(w / 30).toFixed(3), sy: 3.6, groups: [g] }));
    }
    for (let x = x0; x < x1; x += 22) { deco.push(K.obj(1764, x + R2() * 20, F + 20 + R2() * 26, { ch: CHL, z: 3, s: +(0.3 + R2() * 0.4).toFixed(2), groups: [g] }));
      if (R2() < 0.25) for (const rot of [0, 90]) deco.push(K.obj(211, x, F + 30 + R2() * 14, { ch: CHL, z: 3, sx: 0.5, sy: 0.05, rot, groups: [g] })); }
    mach.push(K.alpha(8, g, 0, 0), K.alpha(A.end - 0.15 * LAP, g, 1, 0.4));
    // the sky behind the final dash runs through the rainbow (12-15 his "some kind of color change on the screen"), dark enough
    // that the ribbons stay the brightest thing
    const span = Math.max(300, N.O + 300 - A.end);
    for (let k = 0; k < 8; k++) { const hk = HUES[k % 7]; mach.push(K.colour(A.end + k * span / 8, CHBG, hk.map((v, i) => Math.round(v + ([8, 10, 26][i] - v) * 0.72)), span / 8 / V)); }
    // 12-15 his "make the ending dash something pretty happening, make the screen [warp], more deco more stuff, screen full with
    // stuff" (no spins: he dropped the black hole's): the whole view filled with wavy rainbow bands above and below the ribbons,
    // the two halves swaying against each other on every beat, a colour wave running through them, warp streaks rushing past
    // in two layers, and the view breathing out wide at the start of the dash and back in as it lands
    const mxF = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), GB1 = G.TUN + 12, GB2 = G.TUN + 13, GW1 = G.TUN + 14, GW2 = G.TUN + 15, BEAT = 60 / 118.33, R3 = K.rng(131);
    const bx0 = A.end - 900, bx1 = N.O + 1300;
    // 12-15 after v8 his "instead of this rectangular rainbow pattern, it doesn't fit with what's happening in the rest of the
    // level": the screen above and below is rainbow CLOUD banks (soft overlapping puffs, as the clouds on the planets), one colour a
    // bank, rolling on the same wave and swaying on the beat; no rectangles
    for (let i = 0; i < 12; i++) for (const sd of [1, -1]) { const R4 = K.rng(500 + i * 2 + (sd > 0 ? 0 : 1)), k = (i + (sd < 0 ? 3 : 0)) % 7;
      for (let x = bx0; x < bx1; x += 34 + R4() * 18) {
        const y = sd > 0 ? F + 150 + i * 54 : F - 110 - i * 54, wv = 30 * Math.sin(x / 210 + i * 0.7 + (sd < 0 ? 1.6 : 0)), r = 30 + R4() * 16;
        deco.push(K.obj(1764, x, y + wv + (R4() - 0.5) * 14, { ch: CHF + 8 + k, z: -1, zo: i % 2, s: +(r / 4).toFixed(2), groups: [g, (i % 2) ? GB2 : GB1] }));
        if (R4() < 0.35) deco.push(K.obj(1764, x + (R4() - 0.5) * 20, y + wv + sd * (16 + R4() * 10), { ch: CHF + 8 + k, z: -1, zo: 2, hsv: "0a0.7a1.25a0a0", s: +((12 + R4() * 8) / 4).toFixed(2), groups: [g, (i % 2) ? GB2 : GB1] })); } }
    for (let n = 0; n < 220; n++) { const far = n % 3 !== 0, x = bx0 + R3() * (bx1 - bx0 + 1800), y = F + (R3() - 0.5) * 1150;
      if (Math.abs(y - F - 15) < 110) continue;
      deco.push(K.obj(211, x, y, { ch: CHL, z: -1, zo: far ? 1 : 3, sx: +((far ? 1.5 : 3.5) + R3() * 2).toFixed(2), sy: far ? 0.04 : 0.07, groups: [g, far ? GW1 : GW2] })); }
    const Tf = (bx1 - A.end) / V;
    mach.push(K.move(A.end - 0.15 * LAP, GW1, -900, 0, Tf, 0), K.move(A.end - 0.15 * LAP, GW2, -1800, 0, Tf, 0));
    mach.push(...K.bob(A.end - 0.15 * LAP, N.O + 300, GB1, 18, BEAT * V, BEAT * 0.95), ...K.bob(A.end - 0.15 * LAP + BEAT * V / 2, N.O + 300, GB2, -18, BEAT * V, BEAT * 0.95));
    for (let b = 0, x = A.end; x < N.O + 300; b++, x += BEAT * V / 2) { const k = b % 7; mach.push(K.colour(x, CHF + 8 + k, mxF(HUES[k], [255, 255, 255], 0.25), 0.12), K.colour(x + 0.3 * V, CHF + 8 + k, mxF(HUES[k], [8, 10, 26], 0.45), 0.6)); }
    mach.push(K.zoom(A.end + 30, 0.3, 0.9), K.zoom((N.rel || N.O - 1.2 * V), 0.45, 1.0));
  }
  // 12-15 his "some warping, some kind of non-linear thing happening somewhere like in the middle, like some black hole effect":
  // the middle dash (HOLE) flies through a black hole instead of a cloud tunnel: a black core right on the dash line, a rainbow
  // accretion disc of bead rings spinning fast round it, light streaks falling in the other way, a purple glow; the view zooms
  // out and spins one extra full turn across the gap (the 2015 below), back to normal as the cube lands
  function blackhole(A, N, gi) {
    const x0 = A.end + 15, x1 = N.O - 15, g = G.TUN + gi, cx = (x0 + x1) / 2, GC = G.TUN + 9, GS1 = G.TUN + 10, GS2 = G.TUN + 11, R2 = K.rng(77);
    for (let x = x0 + 15; x < x1; x += B) real.push(grp(o(8, x, F + 75, {}, { flipY: true }), G.HID));
    mach.push(K.obj(211, cx, F, { ch: CHBG, groups: [GC, G.MACH] }));
    for (const [r, k] of [[230, 0], [170, 1], [120, 2]]) deco.push(K.obj(1764, cx, F, { ch: CHG + 5, z: "B4", zo: 20 + k, s: +(2 * r / 8).toFixed(3), groups: [g] }));   // indigo glow
    for (let j = 0; j < 7; j++) { const r = 80 + 17 * j, n = Math.round(2 * Math.PI * r / 15);
      for (let i = 0; i < n; i++) { const t = i * 2 * Math.PI / n + j * 0.3; deco.push(K.obj(1764, cx + r * Math.cos(t), F + r * Math.sin(t), { ch: CHF + (6 - j), z: 1, zo: 3, s: +((11 + 3 * Math.sin(3 * t + j)) / 8).toFixed(3), groups: [g, GS1] })); } }
    for (let i = 0; i < 40; i++) { const t = i * 2 * Math.PI / 40 + R2() * 0.1, r0 = 220 + R2() * 60, len = 80 + R2() * 120, rm = r0 + len / 2;
      deco.push(K.obj(211, cx + rm * Math.cos(t), F + rm * Math.sin(t), { ch: CHL, z: 1, zo: 1, sx: +(len / 30).toFixed(3), sy: 0.07, rot: deg(-t * 180 / Math.PI), groups: [g, GS2] })); }
    deco.push(K.obj(1764, cx, F, { ch: CHBH, z: 1, zo: 6, s: +(2 * 58 / 8).toFixed(3), groups: [g] }), K.obj(1764, cx, F, { ch: CHL, z: 1, zo: 5, s: +(2 * 64 / 8).toFixed(3), groups: [g] }));   // the core + its lit rim
    const T = (x1 - x0) / V + 2;
    mach.push(K.rotate(A.end - 0.2 * LAP, GS1, 720, T + 1, { centre: GC }), K.rotate(A.end - 0.2 * LAP, GS2, -240, T + 1, { centre: GC }));
    mach.push(K.alpha(8, g, 0, 0), K.alpha(A.end - 0.15 * LAP, g, 1, 0.4), K.alpha(N.O + 30, g, 0, 0.3));
    mach.push(K.zoom(A.end, 0.3, 0.9), K.zoom(N.O - 90, ZOOM, 0.8));
  }
  let gl = 0;   // lap number over all planets (its bins' groups)
  PLANETS.forEach((P, pi) => {
    const GM = G.MOVE + 2 * pi, GR = G.ROT + 2 * pi, GA = G.AIM + pi, ch = n => P.ch + n;
    const binOf = (lap, x) => G.BIN + 8 * lap + Math.max(0, Math.min(7, Math.floor((x - P.O - (lap - P.gl0) * LAP) / (LAP / 8))));
    P.gl0 = gl;
    const lapX = (lap, u) => P.O + lap * LAP + u * B;
    // drawn copies, rolled onto the planet; dg = the lap's bin group
    const dsq = (x, y, w, h, c, z, dg) => { const p = roll(x, y, P); deco.push(K.obj(211, p.px, p.py, { ch: c, z, sx: +(w / 30 * p.k).toFixed(3), sy: +(h / 30).toFixed(3), rot: deg(p.rot), groups: [GM, GR, dg] })); };
    const cloudBase = (x, cy, dg) => { if (CLOUD_LINES) { dsq(x, cy + 10, 31, 20, ch(10), 2, dg); dsq(x, cy + 1.5, 31, 3, (rbw(x) || ch(2)), 3, dg); } else dsq(x, cy + 10, 31, 20, ch(9), 2, dg); }
    // 12-15 evening his "the spikes to have some kind of strong outlines so we can see them, otherwise they are pretty hidden": each
    // spike over a light copy of itself 1.35x about its middle (a 3-4 unit rim all round); 12-15 round 4 his "I don't want any
    // white spikes. All the spikes in the color of their planets": the rim is the planet's light tint (ch 19), never white
    const OUT = 1.35, dspike = (x, y, dg, up = 1) => { for (const side of [-1, 1]) {
      const p = roll(x + side * 7.5, y + up * 15, P), q = roll(x + side * 7.5 * OUT, y + up * (10 + 5 * OUT), P);
      deco.push(K.obj(693, q.px, q.py, { ch: ch(19), z: 2, zo: 9, sx: +(0.5 * OUT).toFixed(3), sy: OUT, rot: deg(q.rot), flipX: side > 0, flipY: up < 0, groups: [GM, GR, dg] }));
      deco.push(K.obj(693, p.px, p.py, { ch: up < 0 ? CHBH : ch(6), z: 3, sx: 0.5, sy: 1, rot: deg(p.rot), flipX: side > 0, flipY: up < 0, groups: [GM, GR, dg] })); } };   // 12-15 his "those yellow spikes on clouds ... just black": hanging ones black on a light rim
    P.laps.forEach((items, lap) => {
      const h = {}, L = gl + lap;
      for (const it of items) { const [k, ...n] = it.split(" "); const u = +n[0];
        if (k === "b") { const [w, hh] = [+n[1], +n[2]]; for (let c = 0; c < w; c++) h[u + c] = hh; }
      }
      for (const it of items) {
        const [k, ...n] = it.split(" "), u = +n[0], x = lapX(lap, u) + 15, dg = binOf(L, x);
        if (k === "s" || k === "p") {
          const y0 = F + (k === "p" ? (h[u] || 0) * B : 0);
          real.push(grp(o(8, x, y0 + 15), G.HID));
          dspike(x, y0, dg);
        } else if (k === "b") {
          const w = +n[1], hh = +n[2];
          for (let c = 0; c < w; c++) for (let r = 0; r < hh; r++) real.push(grp(o(1, lapX(lap, u + c) + 15, F + r * B + 15), G.HID));
          // the step drawn as a body + a lit top edge, rolled column by column (wider outside, as a wedge of the planet)
          for (let c = 0; c < w; c++) { const cx = lapX(lap, u + c) + 15;
            dsq(cx, F + hh * B / 2, 31, hh * B, ch(5), 1, dg);
            dsq(cx, F + hh * B - 2, 31, 4, (rbw(cx) || ch(2)), 2, dg); }
        } else if (k === "o") {
          const y = F + (+n[1]) * B + 15;
          real.push(grp(o(36, x, y), G.HID));
          const p = roll(x, y, P);   // GD's own orb, No Touch, over a soft glow (as --layout's orbs)
          deco.push(K.obj(1764, p.px, p.py, { ch: ch(7), z: 2, zo: 8, s: 3.6, groups: [GM, GR, dg] }), K.obj(36, p.px, p.py, { z: 4, rot: deg(p.rot), groups: [GM, GR, dg], props: { 121: "1" } }));
        } else if (k === "g" || k === "n") {
          // gravity portals: hidden real one on the line; a drawn copy rolled onto the planet, No Touch (only the real one acts)
          const y = k === "g" ? F + 45 : F + CH * B - 45, id = k === "g" ? 11 : 10;
          real.push(grp(o(id, x, y), G.HID));
          const p = roll(x, y, P); deco.push(K.obj(id, p.px, p.py, { rot: deg(p.rot), groups: [GM, GR, dg] })); deco[deco.length - 1].props[121] = "1";
        } else if (k === "c") {
          // the cloud ceiling: solid hidden blocks whose underside is CH blocks up; drawn as puffs in the planet's light tint,
          // sitting outside the planet (rolled, so they are wider round the outside)
          const w = +n[1], cy = F + CH * B;
          for (let c = 0; c < w; c++) real.push(grp(o(1, lapX(lap, u + c) + 15, cy + 15), G.HID));
          // 12-15 his "it's not exactly clear where the ground is ... where you can jump": the ceiling's running surface drawn
          // plainly, a solid band in the cloud's dark tone with a lit edge line right where the cube runs (rolled like the steps)
          for (let c = 0; c < w; c++) { const cx = lapX(lap, u + c) + 15, dgc = binOf(L, cx);
            cloudBase(cx, cy, dgc); }
          const R2 = K.rng(31 * u + lap);
          for (let c = 0; c <= w * 2; c++) { const cx = lapX(lap, u) + c * 15, edge = c === 0 || c === w * 2, dg = binOf(L, cx);   // each puff in its own bin (one bin for the whole ceiling faded it out over the cube)
            const p = roll(cx, cy + 16 + R2() * 8, P), s1 = (edge ? 1.6 : 2.2 + R2() * 1.2) * p.k;
            deco.push(K.obj(1764, p.px, p.py, { ch: ch(9), z: 2, s: +(s1 * 30 / 8 / 2.2).toFixed(3), groups: [GM, GR, dg] }));
            if (c % 2 === 0) { const q = roll(cx, cy + 34 + R2() * 10, P); deco.push(K.obj(1764, q.px, q.py, { ch: ch(10), z: 1, s: +(2.6 * p.k * 30 / 8 / 2.2 * (R2() < 0.3 ? 1.3 : 1)).toFixed(3), groups: [GM, GR, dg] })); }
            // detail: a lit cap on the outer side, a darker belly hanging under the ceiling, the odd sparkle
            if (c % 3 === 1) { const q = roll(cx + R2() * 6, cy + 44 + R2() * 8, P); deco.push(K.obj(1764, q.px, q.py, { ch: ch(9), z: 2, zo: 5, hsv: "0a0.8a1.2a0a0", s: +((1.2 + R2() * 0.8) * p.k).toFixed(3), groups: [GM, GR, dg] })); }   // lit caps in the planet's tint (12-15 evening: "clouds of the planet's colour")
            if (c % 2 === 1 && !edge) { const q = roll(cx, cy + 6 + R2() * 4, P); deco.push(K.obj(1764, q.px, q.py, { ch: ch(10), z: 2, zo: -2, s: +((1.4 + R2() * 0.6) * p.k).toFixed(3), groups: [GM, GR, dg] })); }
            if (R2() < 0.15) { const q = roll(cx, cy + 22 + R2() * 16, P); deco.push(K.obj(1764, q.px, q.py, { ch: CHL, z: 3, s: 0.45, groups: [GM, GR, dg] })); } }
        } else if (k === "h") {
          const yc = F + CH * B;
          real.push(grp(o(8, x, yc - 15, {}, { flipY: true }), G.HID));
          dspike(x, yc, dg, -1);   // hanging from the cloud ceiling, outlined too
        } else throw new Error("bad plan item " + it);
      }
    });
    // --layout: his drawn items (lib/planetsketch.js), each a hidden real object on the line and a copy rolled onto the planet
    if (P.items) {
      const dgAt = x => binOf(P.gl0 + Math.max(0, Math.min(P.laps.length - 1, Math.floor((x - P.O) / LAP))), x);
      const ceilAt = x => P.items.find(q => q.k === "ceil" && Math.abs(q.x - x) < 16);
      const its = P.items.slice().sort((p, q) => p.x - q.x);
      // a portal is a gate: copies stacked up to the ceiling over it (or the seal), so no jump goes over it; one drawn
      // the seal's underside: SEAL_R rows over the line, 2 over his drawn path where it goes higher, never past SEAL_MAX, where the view ends (the round play must fit
      // the screen at every angle: rim 8 + 4.6 blocks < 13.3), so whatever would leave the view dies instead
      // 12-15 his "I need to be able to jump to the orb and to the next orb ... easier ... it doesn't have to be a timing": over
      // an orb the seal goes as high as the view allows, so the cube can take the orb anywhere in its box (the seal right over
      // the orb made each orb a ~4-tick catch between its box and the hidden spikes)
      const orbsY = (P.items || []).filter(q => q.k === "orb").map(q => ({ x: q.x, y: q.y }));
      const sealAt = x => { let h = 0; for (let d = -90; d <= 90; d += 15) { const v = LAYOUT.pathAt(x + d); if (v != null) h = Math.max(h, v); }
        for (const q of orbsY) if (Math.abs(q.x - x) < 150) h = Math.max(h, q.y + 90);
        return F + Math.min(SEAL_MAX * B, Math.max(SEAL_R * B, Math.ceil((h + 60) / B) * B)); };
      const gate = (id, x, yc, extra) => {
        const c = ceilAt(x), top = c ? F + c.r * B : sealAt(x) + 30;
        for (let y = yc; y - 45 < top - 30 || y === yc; y += 90) real.push(grp(o(id, x, Math.min(y, top - 45), extra || {}), G.HID));
        const p = roll(x, yc, P); deco.push(K.obj(id, p.px, p.py, { rot: deg(p.rot), groups: [GM, GR, dgAt(x)] })); deco[deco.length - 1].props[121] = "1";
        if (extra) Object.assign(deco[deco.length - 1].props, extra);
      };
      for (const it of its) {
        const x = it.x, dg = dgAt(x);
        if (it.k === "block") {
          for (let r = 0; r < it.h; r++) real.push(grp(o(1, x, F + r * B + 15), G.HID));
          dsq(x, F + it.h * B / 2, 31, it.h * B, ch(5), 1, dg); dsq(x, F + it.h * B - 2, 31, 4, (rbw(x) || ch(2)), 2, dg);
        } else if (it.k === "spike") {
          real.push(grp(o(8, x, F + it.h * B + 15), G.HID)); dspike(x, F + it.h * B, dg);
        } else if (it.k === "hang") {
          real.push(grp(o(8, x, F + it.r * B - 15, {}, { flipY: true }), G.HID)); dspike(x, F + it.r * B, dg, -1);
        } else if (it.k === "orb") {
          const aj = ADJ[LAYOUT.items.indexOf(it)] || { dx: 0, dy: 0 }, x = it.x + aj.dx;
          const y = F + Math.max(15, Math.round((it.y - 15) / B) * B + 15) + aj.dy;
          // 12-15 after v8 his "these two yellow orbs ... still far apart ... really annoying timing": an orb up at his clouds
          // (taken upside down between two of them) is drawn and hit 1.5x, so the press has a wide window
          const OS = it.s || 1, OID = it.id || 36;
          real.push(grp(o(OID, x, y, OS > 1 ? { 32: String(OS) } : {}), G.HID));
          const p = roll(x, y, P);
          // 12-15 his "bulbs ... should look like not a circle with bulbs": GD's own yellow orb (No Touch: only the hidden one on
          // the line is ever taken), turned with the planet, over a soft glow of its colour
          deco.push(K.obj(1764, p.px, p.py, { ch: OID === 141 ? ch(18) : ch(7), z: 2, zo: 8, s: +(3.6 * OS).toFixed(2), groups: [GM, GR, dg] }), K.obj(OID, p.px, p.py, { z: 4, rot: deg(p.rot), s: OS, groups: [GM, GR, dg], props: { 121: "1" } }));
        } else if (it.k === "grav") {
          const c = ceilAt(x + 60) || ceilAt(x - 60) || ceilAt(x);
          const yc = it.y > 60 && c ? F + c.r * B - 45 : F + 45;
          if (yc > F + 45) { real.push(grp(o(it.id, x, yc), G.HID)); for (let y = yc - 90; y >= F + 45 - 1; y -= 90) real.push(grp(o(it.id, x, y), G.HID));
            const p = roll(x, yc, P); deco.push(K.obj(it.id, p.px, p.py, { rot: deg(p.rot), groups: [GM, GR, dg] })); deco[deco.length - 1].props[121] = "1"; }
          else gate(it.id, x, yc);
        } else if (it.k === "portal") gate(it.id, x, F + 45, { 111: "1" });   // free mode: no band, his floors and ceilings are the band
      }
      // the ceilings: runs of columns at one height; each a solid hidden block row, drawn as a cloud bank whose underside is
      // the running surface (a plain band with a lit edge, puffs over it, the planet's tint)
      const cs = its.filter(q => q.k === "ceil");
      for (let i = 0; i < cs.length;) {
        let j = i; while (j + 1 < cs.length && cs[j + 1].r === cs[i].r && cs[j + 1].x - cs[j].x <= 31) j++;
        const run = cs.slice(i, j + 1), cy = F + cs[i].r * B, R2 = K.rng(cs[i].x);
        for (const c of run) { real.push(grp(o(1, c.x, cy + 15), G.HID)); const dgc = dgAt(c.x);
          // flying under it (ship / ufo / wave / swing), his cloud is a wall, not a floor to ride: a hidden spike row under it
          // (12-15 the ship rode the indigo ceiling 1.3 s past his descent), unless his own path runs along it there
          const hp = LAYOUT.pathAt(c.x);
          if (FLY.has(modeAt(c.x)) && !(hp != null && hp > cs[i].r * B - 50)) { real.push(grp(o(8, c.x, cy - 15, {}, { flipY: true }), G.HID)); dspike(c.x, cy, dgc, -1); }   // and shown: a row of outlined teeth
          cloudBase(c.x, cy, dgc); }
        const x0 = run[0].x - 15, n = run.length * 2;
        for (let c = 0; c <= n; c++) { const cx = x0 + c * 15, edge = c === 0 || c === n, dgc = dgAt(cx);
          const p = roll(cx, cy + 16 + R2() * 8, P), s1 = (edge ? 1.6 : 2.2 + R2() * 1.2) * p.k;
          deco.push(K.obj(1764, p.px, p.py, { ch: ch(9), z: 2, s: +(s1 * 30 / 8 / 2.2).toFixed(3), groups: [GM, GR, dgc] }));
          if (c % 2 === 0) { const q = roll(cx, cy + 34 + R2() * 10, P); deco.push(K.obj(1764, q.px, q.py, { ch: ch(10), z: 1, s: +(2.6 * p.k * 30 / 8 / 2.2 * (R2() < 0.3 ? 1.3 : 1)).toFixed(3), groups: [GM, GR, dgc] })); }
          if (c % 3 === 1) { const q = roll(cx + R2() * 6, cy + 44 + R2() * 8, P); deco.push(K.obj(1764, q.px, q.py, { ch: ch(9), z: 2, zo: 5, hsv: "0a0.8a1.2a0a0", s: +((1.2 + R2() * 0.8) * p.k).toFixed(3), groups: [GM, GR, dgc] })); }
          if (R2() < 0.15) { const q = roll(cx, cy + 22 + R2() * 16, P); deco.push(K.obj(1764, q.px, q.py, { ch: CHL, z: 3, s: 0.45, groups: [GM, GR, dgc] })); }
          // 12-15 round 4 his "some kind of effects inside the clouds": glints in two sets that light up in turn on the beat
          if (c % 2 === 1 && !edge) { const q = roll(cx + (R2() - 0.5) * 10, cy + 18 + R2() * 22, P);
            deco.push(K.obj(1764, q.px, q.py, { ch: CHL, z: 3, zo: 2, s: +(1.1 + R2() * 0.7).toFixed(2), groups: [GM, GR, dgc, CGL + 2 * pi + (c % 4 === 1 ? 0 : 1)] })); } }
        i = j + 1;
      }
      if (cs.length) {   // the glints' beat (two sets, half a beat apart) and a soft light swell through the cloud body every bar
        const BT = 60 / 118.33 * V, base = HUES[pi % HUES.length].map(v => Math.round((v + (255 - v) * 0.1) * 0.72)), lit = base.map(v => Math.round(v + (255 - v) * 0.5));
        mach.push(K.alpha(7, CGL + 2 * pi, 0.15, 0), K.alpha(7, CGL + 2 * pi + 1, 0.15, 0));
        for (let b = 0, x = Math.max(P.O, cs[0].x - 2 * BT); x < P.end; b++, x += BT / 2) mach.push(K.alpha(x, CGL + 2 * pi + (b % 2), 1, 0.08), K.alpha(x + 0.12 * V, CGL + 2 * pi + (b % 2), 0.15, 0.35));
        for (let x = Math.max(P.O, cs[0].x - 2 * BT); x < P.end; x += 4 * BT) mach.push(K.colour(x, ch(9), lit, 0.25), K.colour(x + 0.3 * V, ch(9), base, 1.2));
      }
      // the seal (his "if I click on the spider and there is no roof on my planet, I just die"): wherever no ceiling is over the
      // line, a hidden row of hanging spikes SEAL_R rows up under a solid row (a spider's flip lands on it and dies), so a flip, a
      // fall upward or a flight off his route dies; the dash gaps have theirs already
      for (let x = Math.ceil((P.O - 15) / B) * B + 15; x < P.end + 30; x += B) {
        if (ceilAt(x) || inGap(x)) continue;
        const top = sealAt(x);
        real.push(grp(o(8, x, top - 15, {}, { flipY: true }), G.HID), grp(o(1, x, top + 15), G.HID));
      }
    }
    // the dash off the top: a green dash orb where the planet lets go (drawn on the planet, so it comes round to the top with it),
    // a hidden S block on the next planet's top (ends the dash there, a held button too)
    if (P.dash) {
      const x = P.end, y = F + 15, p = roll(x, y, P);
      // GD's own dash orb (its icon and, held, GD's dash flame), shown only in the last 2.5 blocks before it, where the turned
      // view puts the straight line's point within ~4 units of the rim: the drawn copy rides the planet till then
      const GO = G.DASH + 2 * pi;
      real.push(grp(o(1704, x, y), GO + 1));
      // the drawn copy is GD's own dash orb too (12-15 his "the dash looks like a green circle until you press it, it should look
      // like a dash orb from the start"), turned with the planet and No Touch (121): only the real one at x is ever taken
      deco.push(K.obj(1704, p.px, p.py, { rot: deg(p.rot), groups: [GM, GR, GO] }));
      deco[deco.length - 1].props[121] = "1";
      // the drawn copy in half a lap ahead (on B, C ... the orb sits where the cube lands: not shown on arrival)
      if (x - 0.55 * LAP > P.O) mach.push(K.alpha(7, GO, 0, 0), K.alpha(x - 0.55 * LAP, GO, 1, 0.4));
      mach.push(K.alpha(7, GO + 1, 0, 0), K.alpha(x - 75, GO + 1, 1, 0.12), K.alpha(x - 75, GO, 0, 0.12));
      real.push(grp(o(1829, NEXT(pi).O + 15, F + 15), G.HID));
      if (RAINBOW && NEXT(pi).fin) finale(P, NEXT(pi)); else if (RAINBOW && pi === HOLE && !EVEN) blackhole(P, NEXT(pi), pi); else if (RAINBOW) tunnel(P, NEXT(pi), pi);
      // 12-15 his "when we start dashing to the next planet, let's make already the previous planet and all its deco somewhat
      // fade pretty quickly": the whole planet (its group carries every drawn piece and its sky) goes as the dash starts
      if (RAINBOW) mach.push(K.alpha(P.end + 20, GM, 0, 0.45));
    }
    // the planet: a dark disc, a band under the rim and a lit rim line, craters so its turn shows
    const NB = 96;
    for (let k = 0; k < NB; k++) {
      const t0 = (k + 0.5) / NB * 2 * Math.PI, len = 2 * Math.PI * RR / NB / 30, rot = deg(90 - t0 * 180 / Math.PI);
      const at = r => [P.O + r * Math.cos(t0), CY + r * Math.sin(t0)];
      deco.push(K.obj(211, ...at(RR - 18), { ch: ch(1), z: 1, sx: +(len * 1.08).toFixed(3), sy: 1.2, rot, groups: [GM, GR] }));
      deco.push(K.obj(211, ...at(RR - 1.5), { ch: RAINBOW ? CHF + Math.floor(k * 7 / NB) : ch(2), z: 2, sx: +(len * 1.1).toFixed(3), sy: RAINBOW ? 0.16 : 0.1, rot, groups: [GM, GR] }));
    }
    const R = K.rng(7 + pi);
    // 12-15 his "small angles ... change of heights": the rim band's inside is a crust of rock teeth pointing in, each its own
    // width and depth (a ring of wedges, not a clean circle)
    if (RAINBOW) { const RT = K.rng(83 + pi);
      for (let t = 0; t < 2 * Math.PI - 0.02;) { const wv = 14 + RT() * 22, L = 8 + RT() * (RT() < 0.25 ? 40 : 18), tc = t + wv / 2 / (RR - 36), rc = RR - 34 - L / 2;
        for (const side of [-1, 1]) { const tx = Math.sin(tc), ty = -Math.cos(tc), px = P.O + rc * Math.cos(tc) + side * wv / 4 * tx, py = CY + rc * Math.sin(tc) + side * wv / 4 * ty;
          deco.push(K.obj(693, px, py, { ch: ch(1), z: 1, zo: -1, sx: +(wv / 2 / 30).toFixed(3), sy: +(L / 30).toFixed(3), rot: deg(90 - tc * 180 / Math.PI), flipX: side > 0, flipY: true, groups: [GM, GR] })); }
        t += (wv + RT() * 10) / (RR - 36); } }
    if (RAINBOW) {
      // 12-15 his "each internal of a planet to be a rainbow ... the color is outlined with patterns and movements, while the rest of
      // the colors are softer": the disc as 7 rings red (outside) .. violet (centre), soft but for this planet's own ring, which is
      // lit and outlined by dotted rings, with a dot pattern inside, all turning against the planet (SPIN, its own rotate about C)
      // 12-15 his "the internal of the planet is just so static ... anything but the circular ... patterns moving around it ... its
      // internals moving with all the colors": a rainbow swirl, 7 spiral arms (one per colour) turning round the centre (SPIN),
      // the planet's own arm vivid, wider and edged in light, the others softer, sparkles riding the arms
      // 12-15 evening his "the patterns inside the planets to be different at every planet": a pattern of its own per planet
      // (INSIDES, by planet index), every one in the 7 rainbow colours, the planet's own colour vivid and edged, turning with GS
      const R0 = RR - 30, GS = G.SPIN + pi, me = P.hue % 7;
      deco.push(K.obj(1764, P.O, CY, { ch: ch(3), z: -1, zo: 0, s: +(2 * R0 / 8).toFixed(3), groups: [GM, GR] }));
      // 12-15 his "less circular ... some small angles ... some kind of distortion in the shapes, some change of heights between
      // stuff, not everything on exactly the same diameter": each piece of the pattern is an angular shard (a stretched diamond, a
      // long sliver or a wedge, by planet), tilted off its line, a little in or out of its ring and bigger or smaller than the next
      const SHP = pi % 3, RJ = K.rng(41 + pi);
      const dot = (r, t, k, d) => { const own = k === me; d *= (own ? 1.3 : 1) * (0.78 + 0.44 * RJ()); r *= 1 + (RJ() - 0.5) * 0.09;
        const x = P.O + r * Math.cos(t), y = CY + r * Math.sin(t), along = 90 - t * 180 / Math.PI, tilt = (RJ() - 0.5) * 50;
        const put = (c, zo, f) => {
          if (SHP === 0) deco.push(K.obj(211, x, y, { ch: c, z: -1, zo, sx: +(f * d * 0.62 / 30).toFixed(3), sy: +(f * d * 0.38 / 30).toFixed(3), rot: deg(along + 45 + tilt * 0.4), groups: [GM, GR, GS] }));   // a squashed diamond
          else if (SHP === 1) deco.push(K.obj(211, x, y, { ch: c, z: -1, zo, sx: +(f * d * 1.5 / 30).toFixed(3), sy: +(f * d * 0.3 / 30).toFixed(3), rot: deg(along + 90 + tilt), groups: [GM, GR, GS] }));   // a sliver
          else deco.push(K.obj(693, x, y, { ch: c, z: -1, zo, sx: +(f * d * 0.9 / 30).toFixed(3), sy: +(f * d * 1.15 / 30).toFixed(3), rot: deg(along + tilt), flipX: RJ() < 0.5, groups: [GM, GR, GS] }));   // a wedge
        };
        put(ch(11 + k), own ? 3 : 1, 1);
        if (own) put(ch(19), 4, 0.35); };
      const INSIDES = [
        () => { for (let k = 0; k < 7; k++) for (let j = 0; j < 24; j++) { const f = (j + 1) / 24, r = R0 * (0.06 + 0.86 * f); dot(r, k * 2 * Math.PI / 7 + 2.4 * f, k, 10 + r * 0.3); } },       // swirl
        () => { for (let k = 0; k < 7; k++) { const r = R0 * (0.13 + 0.12 * k), n = Math.max(6, Math.round(2 * Math.PI * r / 26)); for (let j = 0; j < n; j++) dot(r, j * 2 * Math.PI / n + (k % 2) * Math.PI / n, 6 - k, 17); } },   // rings of beads, red outside
        () => { for (let k = 0; k < 7; k++) for (let j = 0; j < 16; j++) { const f = (j + 0.5) / 16, t = k * 2 * Math.PI / 7, r = R0 * 0.9 * f, w = Math.sin(Math.PI * f) * 0.32; for (const sd of [-1, 1]) dot(r, t + sd * w, k, 9 + 8 * Math.sin(Math.PI * f)); } },   // flower petals
        () => { for (let k = 0; k < 7; k++) for (let j = 0; j < 14; j++) { const r = R0 * (0.1 + 0.82 * j / 13); dot(r, k * 2 * Math.PI / 7, k, 8 + 10 * j / 13); dot(r * 0.6, k * 2 * Math.PI / 7 + Math.PI / 7, (k + 3) % 7, 7); } },   // star rays
        () => { const st = 25; for (let a = -R0; a <= R0; a += st) for (let b = -R0; b <= R0; b += st * 0.866) { const x = a + ((Math.round(b / (st * 0.866)) & 1) ? st / 2 : 0), r = Math.hypot(x, b); if (r > R0 - 12) continue; dot(r, Math.atan2(b, x), Math.floor((Math.atan2(b, x) + Math.PI) / (2 * Math.PI) * 7) % 7, 15); } },   // honeycomb in 7 sectors
        () => { for (let k = 0; k < 7; k++) for (let j = 0; j < 34; j++) { const f = (j + 1) / 34, r = R0 * (0.05 + 0.88 * f); dot(r, (k % 2 ? 1 : -1) * 4.4 * f + Math.floor(k / 2) * 2 * Math.PI / 4, k, 7 + r * 0.16); } },   // galaxy: tight arms both ways
        () => { for (let k = 0; k < 7; k++) { const r = R0 * (0.2 + 0.11 * k), n = 5 + k; for (let j = 0; j < n * 8; j++) { const t = j * 2 * Math.PI / (n * 8), rr = r + 9 * Math.sin(n * t); dot(rr, t, (k + j) % 7 === me ? me : k, 10); } } },   // wavy rings
      ];
      // 12-15 after v7 in GD his "I hate these circular patterns which are completely symmetrical ... those dots look like bugs in
      // the textures. I want coherent structures and textures, not just random dots everywhere": no rings of shards any more. The
      // planet is a map: a crust from the rim inward with a waving inner coast, and 7 land masses (one per rainbow colour, this
      // planet's own the biggest, lit along its coast), each one organic blob of overlapping discs, laid out unevenly round the
      // disc, all on GS so they still turn in bursts and take the colour waves (ch 11 + k)
      { const RL = K.rng(131 + pi), F1 = v => +v.toFixed(3);
        // the crust: a dark band from the rim in to a coast that waves (two waves of its own, not a circle), slivers round the disc
        const NS = 84, cin = R0 * 0.7, A = 7 + RL() * 6, m = 2 + (pi % 3), ph = RL() * 6.3, ph2 = RL() * 6.3;
        for (let j = 0; j < NS; j++) { const t = (j + 0.5) * 2 * Math.PI / NS, ri = cin + A * Math.sin(m * t + ph) + A * 0.6 * Math.sin((m + 3) * t + ph2), rm = (ri + R0 + 4) / 2;
          deco.push(K.obj(211, P.O + rm * Math.cos(t), CY + rm * Math.sin(t), { ch: ch(10), z: -1, zo: 2, sx: F1(2 * Math.PI * (R0 + 4) / NS / 30 * 1.15), sy: F1((R0 + 4 - ri) / 30), rot: deg(90 - t * 180 / Math.PI), groups: [GM, GR, GS] })); }
        // the land: 7 masses at uneven angles and depths, sizes uneven, the planet's own the biggest
        let t = RL() * 6.3; const gaps = Array.from({ length: 7 }, () => 0.6 + RL()), gs = gaps.reduce((a, b) => a + b, 0);
        for (let k = 0; k < 7; k++) {
          const own = k === me, S = R0 * (own ? 0.46 : 0.24 + RL() * 0.12), rc = Math.min(R0 * 0.9 - S * 0.75, R0 * (0.3 + RL() * 0.35));
          const cx = P.O + rc * Math.cos(t), cy = CY + rc * Math.sin(t), parts = [[0, 0, S * 0.55]];
          for (let j = 0, n = own ? 9 : 5 + Math.floor(RL() * 3); j < n; j++) { const a = RL() * 6.3, d = S * (0.25 + RL() * 0.45); parts.push([d * Math.cos(a), d * Math.sin(a), S * (0.22 + RL() * 0.26)]); }
          for (const [dx, dy, r0] of parts) { const x = cx + dx, y = cy + dy, rr = Math.min(r0, R0 * 0.9 - Math.hypot(x - P.O, y - CY)); if (rr < 4) continue;
            if (own) deco.push(K.obj(1764, x, y, { ch: ch(19), z: -1, zo: 3, s: F1(2 * (rr + 3) / 8), groups: [GM, GR, GS] }));   // its lit coast
            deco.push(K.obj(1764, x, y, { ch: ch(11 + k), z: -1, zo: own ? 4 : 3, s: F1(2 * rr / 8), groups: [GM, GR, GS] })); }
          t += gaps[k] / gs * 2 * Math.PI; } }
      // 12-15 his "some kind of color change on the screen. Some gradient changes on the decor inside the planet": a light wave
      // runs through the pattern's 7 colours once a bar (each colour brightens in turn, a beat apart, and settles back), and the
      // sky round the planet shades over toward the next planet's colour while this one is played, so the screen's colour moves
      { const mx = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), Wt = [255, 255, 255], SK = [8, 10, 26], DEEP = [44, 32, 100];
        const BARs = 4 * 60 / 118.33, h = HUES[me], hn = HUES[(me + 1) % 7], x0 = Math.max(8, P.O - 0.6 * V), x1 = P.end;
        for (let x = x0; x < x1; x += BARs * V) for (let k = 0; k < 7; k++) {
          const hk = HUES[k], own = k === me, base = own ? mx(hk, Wt, 0.12) : mx(hk, SK, 0.5), hot = own ? mx(hk, Wt, 0.55) : mx(hk, Wt, 0.12), t = x + k * 0.13 * BARs * V;
          if (t + 0.5 * V > x1) continue;
          mach.push(K.colour(t, ch(11 + k), hot, 0.3), K.colour(t + 0.45 * V, ch(11 + k), base, 0.9)); }
        const span = P.end - P.O;
        for (const [f, m] of [[0.2, 0.3], [0.55, 0.6], [0.85, 0.85]]) mach.push(K.colour(P.O + f * span, CHS + pi, mx(mx(h, hn, m), DEEP, 0.72), 2.6)); }
      // 12-15 his "moving in a non-ultra very linear way ... either just spinning or just moving very non-interestingly": the
      // pattern turns in eased bursts, one a bar (Wishful's 2.03 s), each its own size and direction, with a rest between,
      // only while the planet is in view (from the dash that brings it in to the dash that leaves it)
      { const RB2 = K.rng(300 + pi), BAR = 4 * 60 / 118.33, w0 = pi ? PLANETS[pi - 1].end - 0.15 * LAP : 8, w1 = (P === LAST ? XEND : P.end + GAPU);
        const MOVES = [110, -45, 160, -90, 70, 200, -30, 130];
        for (let x = w0, j = 0; x < w1; x += BAR * V, j++) mach.push(K.rotate(x, GS, MOVES[(j + Math.floor(RB2() * 8)) % 8] * (pi % 2 ? -1 : 1), BAR * (0.55 + 0.3 * RB2()), { centre: GA, ease: j % 3 === 2 ? 13 : 1 })); }
      // 12-15 his "radial clouds that are the deco, not the gameplay ... much more soft ... spinning, but pretty slowly on the
      // planet, not as fast as the player": soft cloud banks round the planet behind the play (B4), carried with it (GM) and
      // turned by their own rotate at 0.8 of the planet's turn: the view cancels the planet's, so on screen they drift round the
      // cube's way at a fifth of its speed. Faded in as the dash to this planet starts, out once the next one is reached
      const GC = G.CLD + pi, RC = K.rng(53 + pi), cch = CHC + pi;
      // the sky round this planet, all radial so the view's turn never shows on it: a deep tinted glow in rings (lighter near
      // the planet), a soft rainbow aura just outside the play (opaque rings, red outside .. violet in, his rainbow pictures),
      // clouds over it, stars and sparkles; opaque, faded in and out with the clouds
      for (let k = 0; k < 9; k++) { const r = 820 - k * 45; deco.push(K.obj(1764, P.O, CY, { ch: CHS + pi, z: "B5", zo: k - 4, s: +(2 * r / 8).toFixed(3), hsv: `0a1a${(0.42 + 0.035 * k).toFixed(3)}a0a0`, groups: [GM, GC] })); }   // 9 small steps: a gradient, no hard ring
      // the aura's rings are not round (12-15 his "not just pure circles ... not everything on exactly the same diameter"): each
      // ring's edge waves in and out on its own beat (a disc a little inside it + a band of slivers out to the waving edge),
      // turned with the planet (GR), so the waves hold still on screen
      { const RW = K.rng(61 + pi), m = 3 + (pi % 3), NS = 72;
        for (let k = 0; k < 7; k++) { const base = RR + 176 - 10 * k, A = 9 + RW() * 7, ph = RW() * 6.3, ph2 = RW() * 6.3, hsv = k === me ? "0a1.1a1.3a0a0" : null, rin = base - A - 18;
          deco.push(K.obj(1764, P.O, CY, { ch: CHA + k, z: "B5", zo: 5 + k, s: +(2 * rin / 8).toFixed(3), hsv, groups: [GM, GR, GC] }));
          for (let j = 0; j < NS; j++) { const t = (j + 0.5) * 2 * Math.PI / NS, ro = base + A * Math.sin(m * t + ph) + A * 0.45 * Math.sin((m + 2) * t + ph2), rm = (rin - 4 + ro) / 2;
            deco.push(K.obj(211, P.O + rm * Math.cos(t), CY + rm * Math.sin(t), { ch: CHA + k, z: "B5", zo: 5 + k, sx: +(2 * Math.PI * ro / NS / 30 * 1.12).toFixed(3), sy: +((ro - rin + 4) / 30).toFixed(3), rot: deg(90 - t * 180 / Math.PI), hsv, groups: [GM, GR, GC] })); } } }   // its own colour a little stronger (12-15 evening his "the rainbow behind a bit softer": was 1.4 / 1.9)
      deco.push(K.obj(1764, P.O, CY, { ch: CHS + pi, z: "B5", zo: 12, s: +(2 * (RR + 104) / 8).toFixed(3), hsv: "0a1a0.78a0a0", groups: [GM, GC] }));
      // the planet's own glow just round its rim (blending, its hue)
      for (const [r, k] of [[RR + 44, 0], [RR + 30, 1], [RR + 18, 2], [RR + 8, 3]]) deco.push(K.obj(1764, P.O, CY, { ch: CHG + pi, z: "B4", zo: k, s: +(2 * r / 8).toFixed(3), groups: [GM, GC] }));
      // cumulus banks round the planet, up = outward, lit on their outer side
      for (let k = 0; k < 10; k++) { const t0 = (k + RC() * 0.5) * 2 * Math.PI / 10, r0 = RR + (k % 2 ? 215 : 330) + RC() * 130, w = 170 + RC() * 150;
        for (const q of cumulus(w, RC)) { const th = t0 + 1.3 * q.a / r0, rr = r0 + 1.3 * q.b; q.d *= 1.3;
          deco.push(K.obj(1764, P.O + rr * Math.cos(th), CY + rr * Math.sin(th), { ch: cch, z: "B4", zo: 4 + q.tone, s: +(q.d / 8).toFixed(3), hsv: TONE[q.tone], groups: [GM, GC, 3000 + 12 * pi + k] })); }
        // each bank drifts on its own (12-15 his "the clouds ... exactly the same for 5 seconds"): a slow eased wander, its own
        // period and direction, while the planet is in view
        { const GK = 3000 + 12 * pi + k, per = 2.6 + RC() * 2.2, a0 = RC() * 2 * Math.PI, amp = 14 + RC() * 16, w0 = pi ? PLANETS[pi - 1].end - 0.15 * LAP : 8, w1 = (P === LAST ? XEND : P.end + GAPU);
          let sgn = 1, x = w0 + RC() * per * V * 0.5; for (; x < w1; x += per * V, sgn = -sgn) mach.push(K.move(x, GK, +(sgn * amp * Math.cos(a0)).toFixed(2), +(sgn * amp * Math.sin(a0)).toFixed(2), per, 13));
          if (sgn < 0) mach.push(K.move(x, GK, -amp * Math.cos(a0), -amp * Math.sin(a0), per, 13)); } }
      // stars (tiny, some with a 4-point sparkle)
      for (let k = 0; k < 110; k++) { const th = RC() * 2 * Math.PI, rr = RR + 120 + RC() * 640, x = P.O + rr * Math.cos(th), y = CY + rr * Math.sin(th);
        const tw = 3000 + 12 * pi + 10 + (k % 2);   // two twinkle groups, out of step
        deco.push(K.obj(1764, x, y, { ch: CHL, z: "B4", zo: 8, s: +(0.25 + RC() * 0.45).toFixed(2), groups: [GM, GC, tw] }));
        if (k % 4 === 0) for (const [rot, l] of [[0, 0.7], [90, 0.7], [45, 0.35], [135, 0.35]]) deco.push(K.obj(211, x, y, { ch: CHL, z: "B4", zo: 9, sx: l, sy: 0.05, rot, groups: [GM, GC, tw] })); }
      { const w0 = pi ? PLANETS[pi - 1].end - 0.15 * LAP : 8, w1 = (P === LAST ? XEND : P.end + GAPU);
        for (const m of [0, 1]) { let on = true; for (let x = w0 + m * 0.45 * V; x < w1; x += 0.9 * V, on = !on) mach.push(K.alpha(x, 3000 + 12 * pi + 10 + m, on ? 0.25 : 1, 0.45)); } }
      const Pend = P === LAST ? XEND + 400 : P.end, Tp = (Pend - P.O) / V, Tw = (XEND + 400 - P.O) / V;
      mach.push(K.rotate(P.O - GD.ROT_LAG * V / TPS, GC, -0.8 * (Tw * V / RR) * 180 / Math.PI, Tw, { centre: GA }));
      const prev = PLANETS[pi - 1], nxt = PLANETS[pi + 1];
      if (prev) mach.push(K.alpha(7, GC, 0, 0), K.alpha(prev.end, GC, 1, 0.6));
      if (nxt) mach.push(K.alpha(nxt.O + 30, GC, 0, 0.5));
    } else deco.push(K.obj(1764, P.O, CY, { ch: ch(3), z: -1, s: +(2 * (RR - 30) / 8).toFixed(3), groups: [GM, GR] }));
    if (!RAINBOW) for (let k = 0; k < 9; k++) { const t = k * 2 * Math.PI / 9 + R() * 0.4, r = RR * (0.25 + 0.5 * R()), s = 2 + R() * 3;
      deco.push(K.obj(1764, P.O + r * Math.cos(t), CY + r * Math.sin(t), { ch: ch(4), z: 0, s: +(s * 30 / 8).toFixed(3), groups: [GM, GR] })); }
    // the stars: carried along with the planet (locked to the player's x), not turned with it, so they wheel by on screen
    if (STARS) for (let k = 0; k < 70; k++) { const t = R() * 2 * Math.PI, r = RR + 140 + R() * 520;
      deco.push(K.obj(1764, P.O + r * Math.cos(t), CY + r * Math.sin(t), { ch: 809, z: -3, s: +(0.4 + R() * 0.8).toFixed(2), groups: [GM] })); }
    // its centre C (in its MOVE group: the rotate's centre)
    mach.push(K.obj(211, P.O, CY, { ch: 990, groups: [GM, GA, G.MACH] }));   // machinery: a defined channel (channels.js: no white if ever seen)
    // a hidden marker turned with the planet, watched by the probe (its rot = the planet's turn, against the camera's angle)
    mach.push(K.obj(211, P.O, CY + RR / 2, { ch: 990, groups: [GM, GR, G.WATCH + pi, G.MACH] }));
    // the turns: the planet's lock and rotation from O to its end (the last one past the level's end)
    const last = P === LAST, T = last ? (XEND + 400 - P.O) / V : (P.end - P.O) / V;
    // GD fires these when the player's CENTRE reaches them (12-15 hop v3 probe). A camera rotate moves on that tick, a rotate makes
    // its first step GD.ROT_LAG (2) ticks later (12-15 order lab, LABS.md; modelled in lib/physics.js and lib/vfx.js): so the
    // planet's rotate sits that far before O, and it turns with the view from O (v4 at O: 0.6 deg behind on every arrival)
    mach.push(K.lockX(P.O, GM, T, 1), K.rotate(P.O - GD.ROT_LAG * V / TPS, GR, -(T * V / RR) * 180 / Math.PI, T, { centre: GA }));
    // the bins: faded in half a lap ahead and out half a lap after (the last lap too: past it its items would roll round again)
    P.laps.forEach((_, lap) => { for (let b = 0; b < 8; b++) {
      const g = G.BIN + 8 * (gl + lap) + b, xa = P.O + lap * LAP + b * LAP / 8, xb = xa + LAP / 8;
      const fin = xb - 0.55 * LAP, fout = xa + 0.45 * LAP;
      if (fin > P.O) mach.push(K.alpha(7, g, 0, 0), K.alpha(fin, g, 1, 0.4));
      if (last || fout < P.end) mach.push(K.alpha(fout, g, 0, 0.4));   // a planet left behind keeps its far side as it was
    } });
    gl += P.laps.length;
  });
  if (G.BIN + 8 * gl > 999) throw new Error("too many bins");
  for (const [k, v] of Object.entries(G)) if (k !== "BIN" && v + 12 > G.BIN && v < G.BIN + 8 * gl) throw new Error("lap bin groups run into G." + k);
  mach.push(grp(o(3802, 15, F + 15), G.SPAWN, G.MACH));
  // a chain of static cameras on each planet: one every STEP s at the player's x then, panning linearly to where C will be STEP s
  // later; between planets one eased pan from the planet left behind (resting at its end) to the next one's centre, the length of the dash
  const STEP = 0.25, DX = V * STEP;
  let n = 0;
  const aim = (ax, tx, to, secs, ease) => { n++; const g = 2000 + n;
    mach.push(K.obj(211, to, CY, { ch: 990, groups: [g, G.MACH] }), K.trig(1914, tx, { 71: String(g), 10: secs.toFixed(4), 30: String(ease || 0) })); };
  mach.push(K.obj(211, X0, CY, { ch: 990, groups: [G.AIM + 1000, G.MACH] }));   // the first aim: C at the start
  mach.push(K.trig(1914, 10, { 71: String(G.AIM + 1000), 10: "0" }));
  PLANETS.forEach((P, pi) => {
    const stop = P === LAST ? XEND + 600 : P.end;
    let x = P.O;
    for (; x + DX <= stop; x += DX) aim(x, x, x + DX, STEP);
    if (P !== LAST) { if (stop > x + 1) aim(x, x, stop, (stop - x) / V);
      const N = PLANETS[pi + 1]; aim(stop, stop, N.O, (N.O - stop) / V, 0); }   // linear: the view keeps the player's speed (an eased pan stopped, then jumped to it: 12-15 probe)
  });
  if (2000 + n > 9999) throw new Error("too many camera aims");
  const PARK = 15 + 0.8 * V;   // (aims: the last planet's x chain runs on through the final dash, the view upright)
  mach.push(K.zoom(PARK, ZOOM, 0));   // the zoom again once GD's first-attempt park is over (the chain fires every 0.25 s by itself)
  if (ENTRY) {
    // 12-15 his "I want just the entrance to the no inputs until we reach the planet": a hands-free glide, the cube runs on the
    // line through the cloud tunnel (no orb, no spikes) onto the red planet's top
    tunnel(ENT, PLANETS[0], PLANETS.length - 1, true);
  }
  // 12-15 his "remove also the background deco ... it's spinning ... put everything on our own": an opaque sky of 150-unit tiles
  // (GD culls by an object's centre, so no big ones; abutting, never overlapping) over every view the turning camera can show
  if (RAINBOW) for (let x = -150; x < XEND + 1350; x += 150) for (let y = CY - 900; y < CY + 900; y += 150)
    deco.push(K.obj(211, x + 75, y + 75, { ch: CHBG, z: "B5", zo: -20, sx: 5.04, sy: 5.04 }));   // a hair over 150: once the final dash colours the sky, abutting tiles showed their seams
  // the runway in: a plank at play height from the spawn to the first planet's top, gone as the planet starts turning
  if (!ENTRY) for (let x = 15; x < X0 - 30; x += 60) deco.push(K.obj(211, x + 30, F - 1.5, { ch: 802, z: 2, sx: 2, sy: 0.1, groups: [G.RUN] }),
    K.obj(211, x + 30, F - 18, { ch: 801, z: 1, sx: 2, sy: 1.2, groups: [G.RUN] }));
  if (!ENTRY) mach.push(K.alpha(X0 - 90, G.RUN, 0, 0.25));   // gone before the view turns (it would swing with it)
  // no black cover: his standing rule, a level starts plainly at play height (no ramp, teleport or blackout); --cover brings it back
  if (COVER) { mach.push({ id: 211, x: X0, y: CY, rot: 0, flipX: false, flipY: false, props: { "21": "1010", "24": "9", "25": "40", "57": String(G.COVER), "128": "220", "129": "140", "96": "1" } });
    mach.push({ id: 1007, x: 15 + 0.55 * V, y: -510, rot: 0, flipX: false, flipY: false, props: { "51": String(G.COVER), "35": "0", "10": "0.35" } }); }
  // the view's turn (2015, an absolute angle): on each planet from its cam x (= O) to its end. A camera rotate fires when the
  // player's CENTRE gets there (12-15 probe log: a 2015 at 105 started at 105), the planet's rotate was at O + 15 (thought front-edge):
  // with the 2015 at O + 15 too, each planet turned 15 units (3.6 deg) alone (12-15 his "the planets do like 5 degree rotation
  // after i land"). History: it once started only once GD's camera could reach C:
  // GD never shows x < 15, so the view's centre stays at 15 + 654 (half the view at zoom 0.4) till the player gets there (GD probe,
  // 12-15 start-camera log); before that the planet rolls under the cube. The view's angle carries over each dash (--angles)
  // --orbit: the view keeps turning across each dash gap too (to the next planet's O), so the cube keeps going round the screen
  // centre at the same speed and the planets swap under it (12-15 GD run: the turn stopping dead as the dash starts and
  // restarting at full rate as the cube reaches the next planet reads as the glitch)
  let camTo = 0;
  for (const [pi, P] of PLANETS.entries()) {
    const hole = RAINBOW && pi === HOLE && !EVEN && P !== LAST;
    const to = P === LAST ? (FIN ? P.end : XEND + 400) : ORBIT && !hole ? PLANETS[pi + 1].O : P.end, Tc = (to - P.cam) / V;
    camTo += (Tc * V / RR) * 180 / Math.PI;
    mach.push(K.trig(2015, P.cam, { 68: camTo.toFixed(3), 10: Tc.toFixed(4), 30: "0" }));
    if (hole) {   // the black hole's gap: the view's own orbit turn (if any) plus one extra full spin, eased in and out
      const N = PLANETS[pi + 1], Tg = (N.O - P.end) / V;
      camTo += (ORBIT ? (Tg * V / RR) * 180 / Math.PI : 0) + 360;
      mach.push(K.trig(2015, P.end, { 68: camTo.toFixed(3), 10: Tg.toFixed(4), 30: "1" }));
    }
  }
  // hidden: the line's objects, the machinery
  mach.push(K.alpha(3, G.HID, 0, 0), K.alpha(4, G.MACH, 0, 0), K.zoom(5, ZOOM, 0), K.trig(2899, 6, { 161: "1", 195: "1" }));
  mach.push(K.trig(3600, XEND + (FIN ? 420 : 500), {}, 45));   // FIN: fires about as the final dash lands   // GD fires 3600 ~400 units early (LOOP.md "GD run 1 (outside)")
  // this file stacks deco on numbers -1 < 1 < 2 < 3 < 4, but GD has no layers 2 or 4 (12-15 v5 in GD: the white spike rims on 2
  // drew over the planet-coloured bodies on B1, "they're all white"): 2 goes into B1 under what was on 3, 4 into B1 over it,
  // the order kept by key 25 (tools/zlayer.js, rules.js "z layer")
  // 12-15 after v8 his "I need the end card made by the GD workbench ... there was no end signature in the level": the sign
  // (signature.js overlay) fades in as the final dash starts, locked to the view, bottom right under the line (the line and the
  // cube are in the top half at the end's zoom 0.45; scale 1.3 reads as the usual 0.6 on screen); channels 677-693, group 965
  if (RAINBOW && LAYOUT) deco.push(...require("./signature.js").overlay({ endX: XEND, xOfT: t => t * V, tOfX: x => x / V, secs: (XEND - LAST.end) / V,
    cam: CY, top: 120, dx: 300, scale: 1.3, ch0: 680, group0: 960 }));
  for (const q of real) if (q.id === 8) q.props[21] = String(CHBH);   // the line's hidden spikes: black, never GD's white, if they ever show
  for (const q of deco) { const z = q.props[24], zo = +(q.props[25] || 0);
    if (z === "2") { q.props[24] = "3"; q.props[25] = String(zo - 60); } else if (z === "4") { q.props[24] = "3"; q.props[25] = String(zo + 60); } }
  return { objs: real.concat(deco, mach) };
}

function plan(w) {
  const taps = [], holds = [];   // holds: a dash orb pressed and held across each gap, released over the next planet
  const runT = ev => GD.run(w, ev.slice().sort((p, q) => p - q).concat(holds));
  const tickAt = (r, x) => r.path.findIndex(s => GD.worldXY(s)[0] >= x);
  for (let guard = 0; guard < 60; guard++) {
    const r = runT(taps);
    if (!r.dead) return { taps, holds, r };
    const D = r.path.length - 1, dx = GD.worldXY(r.path[D])[0];
    if (false) { const t0 = Math.max(1, tickAt(r, EX - 4)), t1 = t0 + Math.ceil((X0 + 30 - (EX - 4)) / (V / TPS));
      holds.push({ tick: t0, type: "press" }, { tick: t1, type: "release" }); ENT.dashed = true;
      console.log(`  entry dash: press t ${(t0 / TPS).toFixed(3)} s, held to ${(t1 / TPS).toFixed(3)} s`); continue; }
    const gap = PLANETS.find((P, i) => P.dash && !P.dashed && dx > P.end - 60 && dx < NEXT(i).O + 60);
    if (gap) { const N = NEXT(PLANETS.indexOf(gap)), t0 = tickAt(r, gap.end - 4);
      const t1 = t0 + Math.ceil(((N.rel || N.O) + 30 - (gap.end - 4)) / (V / TPS));
      holds.push({ tick: t0, type: "press" }, { tick: t1, type: "release" }); gap.dashed = true;
      console.log(`  dash: press t ${(t0 / TPS).toFixed(3)} s, held to ${(t1 / TPS).toFixed(3)} s`); continue; }
    const last = Math.max(taps[taps.length - 1] || 0, ...holds.map(h => h.tick));
    const lo = Math.max(last + 12, D - 140);
    const pass = [];
    for (let t = lo; t < D; t++) { const q = runT(taps.concat(t)); pass.push({ t, far: q.dead ? q.path.length - 1 : Infinity }); }
    const need = D + 40;
    let best = [], cur = [];
    for (const p of pass) { if (p.far > need) { cur.push(p.t); if (cur.length > best.length) best = cur.slice(); } else cur = []; }
    if (!best.length) return { taps, holds, r, stuck: { D, t: +(D / TPS).toFixed(2), why: r.why, at: GD.worldXY(r.end).map(v => Math.round(v)) } };
    const t = best[Math.floor(best.length / 2)]; taps.push(t);
    console.log(`  tap ${taps.length}: t ${(t / TPS).toFixed(3)} s, window ${best.length} ticks (${(best.length / TPS * 1000).toFixed(0)} ms), clears the ${r.why} at (${GD.worldXY(r.path[D]).map(v => v.toFixed(0)).join(", ")})`);
  }
  return { taps, holds, r: runT(taps), stuck: { why: "too many taps" } };
}

// --layout: the presses along HIS drawn path (lib/followplan.js); the dashes held as in plan()
function planLayout(w) {
  const ceilAt0 = x => LAYOUT.items.some(q => q.k === "ceil" && Math.abs(q.x - x) < 16);
  const FP = require("../lib/followplan.js").FOLLOWPLAN;
  const gaps = PLANETS.map((P, i) => ({ x0: P.end - 4, x1: (NEXT(i).rel || NEXT(i).O) + 30 }));
  const exp = s => { if (s.x < X0 || gaps.some(g => s.x > g.x0 - 30 && s.x < g.x1 + 30)) return null; const h = LAYOUT.pathAt(s.x); return h == null ? null : F + h - 15 * s.grav; };
  const t0 = Date.now();
  const go = () => FP.follow(GD, w, { exp, fixed: gaps, verbose: a.includes("--verbose"),
    rescue: (st, held, gx) => { const q = GD.solveFrom(w, st, { held, goal: z => GD.worldXY(z)[0] >= gx, maxStates: 1500000 }); return q.ok ? q.events : null; } });
  const remake = () => { objs = build().objs; LV = { header, objects: objs }; w = GD.makeWorld(objs, header); };
  // his drawing is by hand: an orb a block off the jump that should take it, a cloud ceiling that starts a little after the
  // flipped cube comes back up. Where the follow gets stuck by one, it is fitted to the physics on his route (as tools/orbfit.js
  // does for board sections): the orb moved onto the run's own arc where it passes nearest the drawn spot (up to 2.5 blocks),
  // the ceiling run reached back over where the cube rose past it; then the follow again
  let R = go();
  const moved = {};
  for (let round = 0; R.stuck && round < 40; round++) {
    const sx = R.stuck.x, path = R.path.filter(q => !q.dead);
    let fixed = null;
    // a ceiling just ahead that the flipped cube rose before (its head past the ceiling's line, so it died on the seal short of it)
    {
      const c = LAYOUT.items.filter(q => q.k === "ceil" && q.x > sx - 15 && q.x < sx + 180).sort((p, q) => p.x - q.x)[0];
      if (c && R.stuck.y + 15 > F + c.r * B && !LAYOUT.items.some(q => q.k === "ceil" && Math.abs(q.x - (c.x - B)) < 2)) {
        const add = []; for (let x = c.x - B; x >= sx - 45; x -= B) add.push({ k: "ceil", x, r: c.r, added: "fitted: the cube comes back up here" });
        for (const q of add) { LAYOUT.items.push(q); const Pq = PLANETS.find(P => q.x >= P.O - 30 && q.x < P.end + 30); if (Pq) Pq.items.push(q); }
        fixed = `ceiling at x ${c.x} reaches back to ${add[add.length - 1].x}`;
      }
    }
    if (!fixed) {
      const near = LAYOUT.items.map((it, i) => ({ it, i })).filter(q => q.it.k === "orb" && (moved[q.i] || 0) < 3 && q.it.x > sx - 360 && q.it.x < sx + 90).reverse();
      for (const { it, i } of near) {
        const ox = it.x, oy = F + Math.max(15, Math.round((it.y - 15) / B) * B + 15);
        let bq = null, bd = Infinity;
        for (const q of path) { const dx = q.x - ox, dy = q.y - oy; if (Math.abs(dx) > 75 || Math.abs(dy) > 60) continue; const d = Math.hypot(dx, dy * 1.5); if (d < bd) { bd = d; bq = q; } }
        const cur = ADJ[i] || { dx: 0, dy: 0 };
        if (!bq || (Math.abs(bq.x - ox - cur.dx) < 4 && Math.abs(bq.y - oy - cur.dy) < 4)) continue;
        ADJ[i] = { dx: Math.round(bq.x - ox), dy: Math.round(bq.y - oy) }; moved[i] = (moved[i] || 0) + 1;
        fixed = `orb at x ${ox} moved by ${ADJ[i].dx}, ${ADJ[i].dy} onto the arc`; break;
      }
    }
    if (!fixed) break;
    remake(); R = go();
    console.log(`  fit: ${fixed} -> ${R.stuck ? "stuck at x " + R.stuck.x : "clears"}`);
  }
  // ORB CHAINS (12-15 his notes on v7: "I need to be able to jump to the orb and to the next orb and to the next easier ... It
  // doesn't have to be a timing"): an orb the upside-down cube takes over a gap in his clouds sits where the arc before it
  // (from the jump or the orb before, pressed mid-window) comes back up to the orb's height, so the cube runs into the orb's
  // middle, not its corner; one at a time in x order, the follow redone after each, kept only while it still clears
  for (let pass = 0; pass < 2 && !R.stuck; pass++) {
    const orbs = LAYOUT.items.map((it, i) => ({ it, i })).filter(q => q.it.k === "orb").sort((p, q) => p.it.x - q.it.x);
    for (const { it, i } of orbs) {
      const ev = R.events.slice().sort((p, q) => p.tick - q.tick), path = GD.run(w, ev).path;
      const aj = ADJ[i] || { dx: 0, dy: 0 }, ox = it.x + aj.dx, oy = F + Math.max(15, Math.round((it.y - 15) / B) * B + 15) + aj.dy;
      const pr = ev.filter(e => e.type === "press" && path[e.tick] && Math.abs(path[e.tick].x - ox) < 45 && Math.abs(path[e.tick].y - oy) < 45)[0];
      if (!pr || path[pr.tick].grav > 0 || ceilAt0(ox)) continue;
      const p0 = ev.filter(e => e.type === "press" && e.tick < pr.tick).pop(); if (!p0 || pr.tick - p0.tick > 200) continue;
      // the launch it is fitted to: a jump half a block before his cloud ends (on the cloud, not off its edge), or the orb before
      // taken at its middle; not the follow's own press, which may sit at an edge of its window
      const ce = LAYOUT.items.filter(q => q.k === "ceil" && q.x < ox && q.x > ox - 260).sort((p, q) => q.x - p.x)[0];
      const prevOrb = orbs.filter(q => q.it.x + ((ADJ[q.i] || {}).dx || 0) < ox - 30 && q.it.x + ((ADJ[q.i] || {}).dx || 0) > ox - 260).pop();
      const lx = prevOrb && (!ce || prevOrb.it.x + ((ADJ[prevOrb.i] || {}).dx || 0) > ce.x) ? prevOrb.it.x + ((ADJ[prevOrb.i] || {}).dx || 0) : ce ? ce.x : null;
      let tL = lx == null ? p0.tick : Math.max(p0.tick - 60, Math.min(p0.tick + 60, path.findIndex(q => q.x >= lx)));
      if (prevOrb && lx === prevOrb.it.x + ((ADJ[prevOrb.i] || {}).dx || 0)) {   // the middle of the ticks the cube spends in that orb's box
        const pa = ADJ[prevOrb.i] || { dx: 0, dy: 0 }, py = F + Math.max(15, Math.round((prevOrb.it.y - 15) / B) * B + 15) + pa.dy;
        const fr = GD.run(w, ev.filter(e => e.tick < p0.tick)).path, inBox = [];
        for (let k = p0.tick - 80; k < Math.min(fr.length, p0.tick + 80); k++) if (fr[k] && Math.abs(fr[k].x - lx) < 30 && Math.abs(fr[k].y - py) < 30) inBox.push(k);
        if (inBox.length) tL = inBox[Math.floor(inBox.length / 2)];
      }
      const base = ev.filter(e => e.tick < p0.tick).concat([{ tick: tL, type: "press" }, { tick: tL + 1, type: "release" }]).sort((p, q) => p.tick - q.tick);
      const solo = GD.run(w, base).path, y0 = solo[tL] ? solo[tL].y : path[p0.tick].y;
      let t = tL + 20, far = 0; for (; t < solo.length; t++) { const d = y0 - solo[t].y; far = Math.max(far, d); if (far > 20 && d <= Math.max(0, y0 - oy)) break; }
      if (t >= solo.length) continue;
      const nx = Math.round(solo[t].x) + 4, old = ADJ[i];
      if (Math.abs(nx - ox) < 4) continue;
      ADJ[i] = { dx: nx - it.x, dy: aj.dy }; remake(); const R2 = go();
      if (R2.stuck) { ADJ[i] = old; remake(); R = go(); console.log(`  orb chain: orb at x ${it.x} to ${nx} dies: kept at ${ox}`); continue; }
      R = R2; console.log(`  orb chain: orb at x ${it.x} (drawn) to ${nx}, the middle of the arc's way back up`);
    }
  }
  // IN VIEW: the play must stay inside the turning view (the cube's top under its edge); where an orb throws the route over
  // the line, that orb (the last before the high spot) goes down 15 units at a time, at most 2 blocks' worth of tries,
  // kept while the follow still clears (12-15 his rows of spikes made the red planet's orb jump 0.1 block too high)
  const LIMV = 320 / ZOOM / 2 / B - 0.8 - RR / B;
  for (let round = 0; round < 4 && !R.stuck; round++) {
    const hi = R.path.filter(q => !q.dead && (q.y - F) / B > LIMV)[0]; if (!hi) break;
    const it = LAYOUT.items.map((it, i) => ({ it, i })).filter(q => q.it.k === "orb" && q.it.x + ((ADJ[q.i] || {}).dx || 0) < hi.x + 30 && q.it.x > hi.x - 300).pop();
    if (!it) break;
    const cur = ADJ[it.i] || { dx: 0, dy: 0 };
    ADJ[it.i] = { dx: cur.dx, dy: cur.dy - 15 }; remake(); const R2 = go();
    if (R2.stuck) { ADJ[it.i] = cur; remake(); R = go(); console.log(`  in view: orb at x ${it.it.x} lower dies: kept`); break; }
    R = R2; console.log(`  in view: orb at x ${it.it.x} down 15 (the route went ${((hi.y - F) / B).toFixed(2)} blocks over the rim at x ${Math.round(hi.x)})`);
  }
  // NO SKIPS (Evgeni 12-15: "there shouldn't be skips"): every press of the route must be needed. A press the level clears
  // without is either a tap that changes nothing (dropped from the route) or a jump his path makes over a floor nothing
  // guards: a hazard goes on the surface the press-less player rides, under the route's highest point (a spike on the line
  // floor, a hanging one under his ceiling when upside down), kept only when the route still clears and the press is now needed
  const addItem = q => { LAYOUT.items.push(q); const Pq = PLANETS.find(P => q.x >= P.O - 30 && q.x < P.end + 30); if (Pq) Pq.items.push(q); };
  const dropItem = q => { for (const L of [LAYOUT.items, ...PLANETS.map(P => P.items)]) { const i = L.indexOf(q); if (i >= 0) L.splice(i, 1); } };
  const SKIPS = require("./skippress.js");
  for (let round = 0; round < 20 && !R.stuck; round++) {
    const ev = R.events.slice().sort((p, q) => p.tick - q.tick), sk = SKIPS.skips(LV, ev).list.filter(q => q.kind === "SKIP" || q.kind === "SKIP2");
    if (!sk.length) break;
    const q = sk[0], i = ev.findIndex(e => e.type === "press" && e.tick === q.tick), rel = ev.findIndex((e, j) => j > i && e.type === "release");
    const less = ev.filter((_, j) => j !== i && j !== rel), A = GD.run(w, ev).path, Bp = GD.run(w, less).path;
    let apex = null, dmax = 0;
    for (let t = q.tick; t < Math.min(A.length, Bp.length, q.tick + 240); t++) {
      const s = A[t], n = Bp[t], dy = Math.abs(s.y - n.y); dmax = Math.max(dmax, dy);
      const c = LAYOUT.items.find(it => it.k === "ceil" && Math.abs(it.x - n.x) < 16);
      const onSurf = n.grav > 0 ? Math.abs(n.y - (F + 15)) < 2 : c && Math.abs(n.y - (F + c.r * B - 15)) < 2;
      if (onSurf && dy >= 50 && (!apex || dy > apex.dy)) apex = { x: Math.round((n.x - 15) / B) * B + 15, dy, up: n.grav > 0, c };
    }
    let fixed = null;
    if (dmax < 10) { R.events = less; fixed = `tap at x ${q.x} changed nothing: dropped`; }
    else if (apex) {
      for (const dx of [0, -B, B]) {
        const it = apex.up ? { k: "spike", x: apex.x + dx, h: 0, added: "no skip" } : { k: "hang", x: apex.x + dx, r: apex.c.r, added: "no skip" };
        addItem(it); remake();
        const r2 = GD.run(w, ev), r3 = GD.run(w, less);
        if (!r2.dead && r2.path[r2.path.length - 1].done && (r3.dead || !r3.path[r3.path.length - 1].done)) { fixed = `${it.k} at x ${it.x} makes the press at x ${q.x} needed`; break; }
        dropItem(it);
      }
      if (!fixed) remake();
    }
    console.log(`  no skip: ${fixed || "press at x " + q.x + " (" + q.mode + ") still skippable: nothing found"}`);
    if (!fixed) break;
    R = Object.assign(R, { events: R.events });
  }
  for (const l of R.log) console.log(l);
  console.log(`  follow run: ${R.dead ? "dies at x " + Math.round(R.x) + " (" + R.why + ")" : "clears"}`);
  console.log(`  follow: ${R.inputs} inputs in ${((Date.now() - t0) / 1000).toFixed(0)} s; off his path by ${R.dev.mean} units on average, at most ${R.dev.max} (x ${R.dev.at})`);
  const evs = R.events, taps = [], holds = [];
  for (let i = 0; i < evs.length; i += 2) { const p = evs[i], q = evs[i + 1]; if (q && q.tick === p.tick + 1) taps.push(p.tick); else holds.push(p, q); }
  const fin = GD.run(w, evs);
  return { taps, holds: holds.filter(Boolean), r: fin, stuck: R.stuck, dev: R.dev };
}
const ADJ = {};   // --layout: orbs moved to where the physics meets them (item index -> {dx, dy}), see planLayout
let { objs } = build();
const SKY = [8, 10, 26], mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), shade = (a, f) => a.map(v => Math.round(v * f)), W = [255, 255, 255];
const RB = {};
if (RAINBOW) {
  PLANETS.forEach((P, i) => { const c = HUES[i % HUES.length], b = P.ch;
    Object.assign(RB, { [b + 1]: { rgb: shade(c, 0.45) }, [b + 2]: { rgb: mix(c, W, 0.7), blend: true }, [b + 3]: { rgb: shade(c, 0.16) },
      [b + 4]: { rgb: shade(c, 0.24) }, [b + 5]: { rgb: shade(c, 0.75) }, [b + 6]: { rgb: c }, [b + 7]: { rgb: [255, 220, 60], blend: true },
      [b + 8]: { rgb: [255, 250, 200] }, [b + 9]: { rgb: shade(mix(c, W, 0.1), 0.72) }, [b + 10]: { rgb: shade(c, 0.5) } });
    HUES.forEach((h, k) => { RB[b + 11 + k] = { rgb: k === i % 7 ? mix(h, W, 0.12) : mix(h, SKY, 0.5) }; });
    RB[b + 18] = { rgb: mix(c, W, 0.7), blend: true }; RB[b + 19] = { rgb: mix(c, W, 0.3) }; });
  RB[CHL] = { rgb: [246, 248, 255] }; RB[CHO] = { rgb: [255, 255, 245] }; RB[CHO2] = { rgb: [18, 12, 36] }; RB[CHBH] = { rgb: [0, 0, 0] }; RB[CHBG] = { rgb: SKY };   // CHO2: dark rims for spikes hanging from light clouds (12-15 his "the spikes on the clouds ... blend in")
  PLANETS.forEach((P, i) => { const h = HUES[i % 7];
    RB[CHC + i] = { rgb: mix(mix(h, W, 0.3), SKY, 0.2) };   // the clouds' lit colour: the planet's own colour (12-15 his "not white")
    RB[CHS + i] = { rgb: mix(h, [44, 32, 100], 0.74) };         // the sky round it (HSV darkens it ring by ring)
    RB[CHG + i] = { rgb: shade(h, 0.1), blend: true }; });
  HUES.forEach((h, k) => { RB[CHA + k] = { rgb: mix(h, SKY, 0.74) };   /* softer aura (was 0.62) */ RB[CHF + k] = { rgb: mix(h, W, 0.1), blend: true }; });
  RB[CHF + 7] = { rgb: [40, 30, 70], blend: true };
  HUES.forEach((h, k) => { RB[CHRL + k] = { rgb: mix(h, W, 0.15) }; });   // the rainbow lines on clouds and blocks
  HUES.forEach((h, k) => { RB[CHF + 8 + k] = { rgb: mix(h, SKY, 0.45) }; });   // the finale's full-screen bands (738-744)
  const tun = PLANETS.map((P, i) => P.dash ? [i, HUES[i % 7], HUES[(i + 1) % 7]] : null).filter(Boolean);
  if (ENTRY) tun.push([PLANETS.length - 1, HUES[0], HUES[0]]);   // the entrance: red clouds (12-15 his "the entering cloud is white")
  tun.forEach(([i, a, z]) => {
    for (let k = 0; k < TUNK; k++) { const c = mix(a, z, (k + 0.5) / TUNK), ch0 = TUNC + TUNK * 2 * i + 2 * k;
      RB[ch0] = { rgb: mix(c, W, 0.28) }; RB[ch0 + 1] = { rgb: shade(mix(c, W, 0.3), 0.75) }; } });
  if (TUNC + TUNK * 2 * (PLANETS.length + 1) > 990) throw new Error("too many channels");
  // 12-15 his "many clouds are white, we want them the colour of the planet": every cloud channel keeps its hue (HSV saturation
  // >= 0.3; the old 62-85% white mixes were 0.13-0.29 and read white on the dark sky). knowledge/checklist.md
  const sat = ([r, g, bb]) => { const mx = Math.max(r, g, bb), mn = Math.min(r, g, bb); return mx ? (mx - mn) / mx : 0; };
  const cloudCh = [...PLANETS.map((P, i) => CHC + i), ...PLANETS.map(P => P.ch + 9), ...Object.keys(RB).map(Number).filter(c => c >= TUNC && c < TUNC + TUNK * 2 * (PLANETS.length + 1))];
  const pale = cloudCh.filter(c => RB[c] && sat(RB[c].rgb) < 0.3);
  if (pale.length) { console.log("!! PALE CLOUDS (read white):", pale.map(c => c + " " + RB[c].rgb.join(",")).join("; ")); process.exitCode = 1; }
}
const header = (RAINBOW && LAYOUT ? h => require("./signature.js").header(h, { ch0: 680 }) : h => h)(K.channels(GD.DEFAULT_HEADER.replace(/kA36,\d+/, "kA36," + G.SPAWN).replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + (LAYOUT ? +(SHIFT / V).toFixed(3) : 0)), {
  1000: { rgb: [8, 10, 26] }, 1001: { rgb: [8, 10, 26] }, 1009: { rgb: [8, 10, 26] }, 1002: { rgb: [8, 10, 26] }, 1013: { rgb: [8, 10, 26] }, 1014: { rgb: [8, 10, 26] },
  801: { rgb: [52, 120, 160] }, 802: { rgb: [210, 250, 255], blend: true }, 803: { rgb: [26, 48, 80] }, 804: { rgb: [36, 70, 108] },
  805: { rgb: [70, 150, 190] }, 806: { rgb: [255, 255, 255] }, 807: { rgb: [255, 220, 60], blend: true }, 808: { rgb: [255, 250, 200] }, 809: { rgb: [200, 220, 255] },
  810: { rgb: [60, 255, 110], blend: true }, 811: { rgb: [210, 255, 220] },   // the dash orb
  // planet B: a warm one
  821: { rgb: [170, 80, 60] }, 822: { rgb: [255, 225, 190], blend: true }, 823: { rgb: [80, 34, 30] }, 824: { rgb: [110, 50, 42] },
  825: { rgb: [200, 110, 80] }, 826: { rgb: [255, 255, 255] }, 827: { rgb: [255, 220, 60], blend: true }, 828: { rgb: [255, 250, 200] },
  // planet C: violet; planet D: green
  841: { rgb: [120, 80, 180] }, 842: { rgb: [235, 215, 255], blend: true }, 843: { rgb: [44, 30, 80] }, 844: { rgb: [64, 46, 108] },
  845: { rgb: [150, 110, 210] }, 846: { rgb: [255, 255, 255] }, 847: { rgb: [255, 220, 60], blend: true }, 848: { rgb: [255, 250, 200] },
  861: { rgb: [70, 150, 90] }, 862: { rgb: [215, 255, 220], blend: true }, 863: { rgb: [24, 60, 36] }, 864: { rgb: [36, 84, 52] },
  865: { rgb: [100, 180, 110] }, 866: { rgb: [255, 255, 255] }, 867: { rgb: [255, 220, 60], blend: true }, 868: { rgb: [255, 250, 200] }, ...RB }));
let LV = { header, objects: objs };
let w = GD.makeWorld(objs, LV.header);
const P = LAYOUT ? planLayout(w) : plan(w), r = P.r, path0 = r.path;
const [ex] = GD.worldXY(r.end);
// the cube's planet-frame height: straight out from C (C rides at the player's x, so the angle is the planet's turn alone)
const hs = path0.map(s => GD.worldXY(s)[1] - F);
const maxH = Math.max(...hs) / B, minH = Math.min(...hs);
const viewR = 320 / ZOOM / 2 / B;   // the view's half height in blocks: the round play must fit inside it at every angle
const NL = PLANETS.reduce((n, P) => n + P.laps.length, 0);
console.log(`${PLANETS.length} planet(s), r ${(RR / B).toFixed(2)} blocks, lap ${LAP} units = ${(LAP / V).toFixed(2)} s, ${NL} laps: ${r.dead ? "DIES (" + r.why + ")" : r.done ? "clears" : "runs out"} after ${(path0.length / TPS).toFixed(2)} s at x ${ex.toFixed(0)}; ${P.taps.length} taps${P.holds.length ? ", " + P.holds.length / 2 + " dash" : ""}`);
if (P.stuck) console.log("  stuck:", JSON.stringify(P.stuck));
console.log(`  highest point ${maxH.toFixed(2)} blocks over the rim -> ${(RR / B + maxH + 0.5).toFixed(2)} from the centre; the view's half height ${viewR.toFixed(2)} blocks at zoom ${ZOOM}; lowest ${minH.toFixed(1)} units`);
{ const lim = viewR - 0.8 - RR / B, hi = []; let cur = null;
  for (const q of path0) { const h = (q.y - F) / B; if (h > lim) { if (!cur) hi.push(cur = { x0: q.x, x1: q.x, h }); cur.x1 = q.x; cur.h = Math.max(cur.h, h); } else cur = null; }
  if (hi.length) console.log("  out of view (over " + lim.toFixed(2) + " blocks):", hi.map(z => `x ${z.x0.toFixed(0)}-${z.x1.toFixed(0)} ${z.h.toFixed(2)}`).join("; ")); }
const ok = !r.dead && ex >= XEND - 30 && RR / B + maxH + 0.5 < viewR - 0.3 && minH > -1;
console.log(ok ? `PLANET OK (${NL} laps round)` : "!! PLANET NOT OK");
if (!CHECK) {
  const out = arg("--out", path.join(__dirname, "..", "levels", ...(LAYOUT ? ["gdlm_rainbow_road.gdlvl"] : ["lab", RAINBOW ? `gdlm_rainbow_planets${ORBIT ? "_orbit" : ""}_lab.gdlvl` : HOP ? "gdlm_planet_hop_lab.gdlvl" : "gdlm_planet_lab.gdlvl"]))); fs.mkdirSync(path.dirname(out), { recursive: true });
  const name = arg("--name", LAYOUT ? "GDLM Rainbow Road" : RAINBOW ? `GDLM rainbow planets${ORBIT ? " orbit" : ""} lab` : HOP ? "GDLM planet hop lab" : "GDLM planet lab");
  const rec = GD.newRecord(name, "Planet lab: run round a little planet. Made by evgiz0r");
  // --rainbow: Rainbow Road's song, "Wishful" by AeronMusic (NG 664389, CC BY-NC-SA; his pick 12-15, replacing 1072970)
  const song = arg("--song", RAINBOW ? "664389" : ""); if (song) { GD.setField(rec, "k45", "i", String(song)); console.log("  song", song); }
  writeGdlvl(out, rec, LV);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: P.taps.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 1, type: "release" }]).concat(P.holds).sort((p, q) => p.tick - q.tick),   // exact ticks (a bare number is GD.run's 1-tick tap; planned.js read the mix as taps only and lost the dashes)
 planned: P.taps.map(t => ({ t: +(t / TPS).toFixed(4), what: "tap" })) }));
  const shots = []; for (let t = 1; t * TPS < path0.length; t += 1) shots.push(t * TPS);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: name, from: "tools/planetlab.js planned taps",
    events: P.taps.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 1, type: "release" }]).concat(P.holds).sort((p, q) => p.tick - q.tick), watch: { groups: [G.AIM, ...PLANETS.map((_, i) => G.WATCH + i)], every: 4, shots } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json + .probe.json");
}
process.exitCode = ok ? 0 : 1;
