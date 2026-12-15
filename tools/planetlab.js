// node tools/planetlab.js [--check] [--laps 4] [--r 238.73] [--zoom 0.4] [--out f.gdlvl] [--name "GDLM planet lab"]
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
const X0 = 90;                    // the spawn and where the lock / rotate / camera rotate fire: the spawn is at 15: a quarter second of line, under the cover (12-15 his "initial transition from the base gameplay")
const CY = F - RR;
const XCAM = 15 + 654;              // GD's view centre while its camera sits at the level's left edge (zoom 0.4)
const G = { HID: 10, MOVE: 20, ROT: 21, AIM: 30, MACH: 50, SPAWN: 60, COVER: 70, BIN: 100 };   // BIN + 8 * lap + bin
const o = (id, x, y, p = {}, ex = {}) => ({ id, x, y, rot: ex.rot || 0, flipX: !!ex.flipX, flipY: !!ex.flipY, props: Object.assign({}, p) });
const grp = (q, ...g) => { q.props[57] = [q.props[57], ...g].filter(Boolean).join("."); return q; };

// each lap's obstacles, in blocks along the lap (0 = where the lap starts, under the cube; 50 = the next lap's 0):
//   steps stay 1 high: the round play must fit in the view at every angle (rim 8 + step 1 + a jump 2.2 < 13.3 blocks)
//   s u = a spike on the floor at u; b u w h = a block step w wide, h high; o u h = a yellow orb h blocks over the floor;
//   p u = a spike standing on whatever block is at u (on top of a step)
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
const LAPS = Math.min(+arg("--laps", LAP_PLAN.length), LAP_PLAN.length);
const TAIL = 10;                  // blocks of line after the last lap (a clean planet: the last lap fades out too, 12-15 his "last lap hits the spikes")
const XEND = X0 + LAPS * LAP + TAIL * B;
const T_ALL = (XEND + 400 - X0) / V;   // every lock / rotate runs past the end (GD fires 3600 ~400 units early)

// the rolling map: a point (x, y) of the line -> the planet at the start (angle, radius) and the outward turn (GD rot, clockwise deg)
function roll(x, y) {
  const th = Math.PI / 2 - (x - X0) / RR, r = RR + (y - F);
  return { px: X0 + r * Math.cos(th), py: CY + r * Math.sin(th), rot: 90 - th * 180 / Math.PI, k: r / RR };
}
const deg = d => +(((d % 360) + 360) % 360).toFixed(2);

function build() {
  const real = [], deco = [];
  const binOf = (lap, x) => G.BIN + 8 * lap + Math.max(0, Math.min(7, Math.floor((x - X0 - lap * LAP) / (LAP / 8))));
  const lapX = (lap, u) => X0 + lap * LAP + u * B;
  // the line: an invisible floor of blocks from the start to past the end
  for (let x = 0; x < XEND + 600; x += B) real.push(grp(o(1, x + 15, F - 15), G.HID));
  // drawn copies, rolled onto the planet; dg = the lap's bin group
  const dsq = (x, y, w, h, ch, z, dg) => { const p = roll(x, y); deco.push(K.obj(211, p.px, p.py, { ch, z, sx: +(w / 30 * p.k).toFixed(3), sy: +(h / 30).toFixed(3), rot: deg(p.rot), groups: [G.MOVE, G.ROT, dg] })); };
  const dspike = (x, y, dg) => { for (const side of [-1, 1]) { const p = roll(x + side * 7.5, y + 15);
    deco.push(K.obj(693, p.px, p.py, { ch: 806, z: 3, sx: 0.5, sy: 1, rot: deg(p.rot), flipX: side > 0, groups: [G.MOVE, G.ROT, dg] })); } };
  const top = {};   // per lap: column -> height of the step there (for "p")
  LAP_PLAN.slice(0, LAPS).forEach((items, lap) => {
    const h = top[lap] = {};
    for (const it of items) { const [k, ...n] = it.split(" "); const u = +n[0];
      if (k === "b") { const [w, hh] = [+n[1], +n[2]]; for (let c = 0; c < w; c++) h[u + c] = hh; }
    }
    for (const it of items) {
      const [k, ...n] = it.split(" "), u = +n[0], x = lapX(lap, u) + 15, dg = binOf(lap, x);
      if (k === "s" || k === "p") {
        const y0 = F + (k === "p" ? (h[u] || 0) * B : 0);
        real.push(grp(o(8, x, y0 + 15), G.HID));
        dspike(x, y0, dg);
      } else if (k === "b") {
        const w = +n[1], hh = +n[2];
        for (let c = 0; c < w; c++) for (let r = 0; r < hh; r++) real.push(grp(o(1, lapX(lap, u + c) + 15, F + r * B + 15), G.HID));
        // the step drawn as a body + a lit top edge, rolled column by column (wider outside, as a wedge of the planet)
        for (let c = 0; c < w; c++) { const cx = lapX(lap, u + c) + 15;
          dsq(cx, F + hh * B / 2, 31, hh * B, 805, 1, dg);
          dsq(cx, F + hh * B - 2, 31, 4, 802, 2, dg); }
      } else if (k === "o") {
        const y = F + (+n[1]) * B + 15;
        real.push(grp(o(36, x, y), G.HID));
        const p = roll(x, y);
        deco.push(K.obj(1764, p.px, p.py, { ch: 807, z: 3, s: 4.2, groups: [G.MOVE, G.ROT, dg] }), K.obj(1764, p.px, p.py, { ch: 808, z: 4, s: 2.4, groups: [G.MOVE, G.ROT, dg] }));
      } else throw new Error("bad plan item " + it);
    }
  });
  // the planet: a dark disc, a band under the rim and a lit rim line, craters so its turn shows against the stars
  const NB = 96;
  for (let k = 0; k < NB; k++) {
    const t0 = (k + 0.5) / NB * 2 * Math.PI, len = 2 * Math.PI * RR / NB / 30, rot = deg(90 - t0 * 180 / Math.PI);
    const at = r => [X0 + r * Math.cos(t0), CY + r * Math.sin(t0)];
    deco.push(K.obj(211, ...at(RR - 18), { ch: 801, z: 1, sx: +(len * 1.08).toFixed(3), sy: 1.2, rot, groups: [G.MOVE, G.ROT] }));
    deco.push(K.obj(211, ...at(RR - 1.5), { ch: 802, z: 2, sx: +(len * 1.1).toFixed(3), sy: 0.1, rot, groups: [G.MOVE, G.ROT] }));
  }
  deco.push(K.obj(1764, X0, CY, { ch: 803, z: -1, s: +(2 * (RR - 30) / 8).toFixed(3), groups: [G.MOVE, G.ROT] }));
  const R = K.rng(7);
  for (let k = 0; k < 9; k++) { const t = k * 2 * Math.PI / 9 + R() * 0.4, r = RR * (0.25 + 0.5 * R()), s = 2 + R() * 3;
    deco.push(K.obj(1764, X0 + r * Math.cos(t), CY + r * Math.sin(t), { ch: 804, z: 0, s: +(s * 30 / 8).toFixed(3), groups: [G.MOVE, G.ROT] })); }
  // the stars: carried along with the planet (locked to the player's x), not turned with it, so they wheel by on screen
  for (let k = 0; k < 70; k++) { const t = R() * 2 * Math.PI, r = RR + 140 + R() * 520;
    if (STARS) deco.push(K.obj(1764, X0 + r * Math.cos(t), CY + r * Math.sin(t), { ch: 809, z: -3, s: +(0.4 + R() * 0.8).toFixed(2), groups: [G.MOVE] })); }
  // machinery: the centre C (in MOVE, the rotate's centre), the spawn marker, the camera aims
  const mach = [];
  mach.push(K.obj(211, X0, CY, { groups: [G.MOVE, G.AIM, G.MACH] }));
  mach.push(grp(o(3802, 15, F + 15), G.SPAWN, G.MACH));
  // a chain of static cameras: one every STEP s at the player's x then, panning linearly to where C will be STEP s later
  const STEP = 0.25, DX = V * STEP;
  let n = 0;
  mach.push(K.obj(211, X0, CY, { groups: [G.AIM + 1000, G.MACH] }));   // the first aim: C at the start
  mach.push(K.trig(1914, 10, { 71: String(G.AIM + 1000), 10: "0" }));
  // GD's first attempt parks the camera ~0.65 s and drops camera triggers fired in it (GD run 1: the planet off centre till ~2.5 s):
  // the static camera and the zoom again, instant, once the park is over, then a black cover fading out to show the turn begin
  const PARK = 15 + 0.8 * V;
  mach.push(K.zoom(PARK, ZOOM, 0));   // the static camera needs no re-fire: the chain fires every 0.25 s, the ones after the park take
  // no black cover: his standing rule, a level starts plainly at play height (no ramp, teleport or blackout); COVER = true brings it back
  if (COVER) { mach.push({ id: 211, x: X0, y: CY, rot: 0, flipX: false, flipY: false, props: { "21": "1010", "24": "9", "25": "40", "57": String(G.COVER), "128": "220", "129": "140", "96": "1" } });
    mach.push({ id: 1007, x: 15 + 0.55 * V, y: -510, rot: 0, flipX: false, flipY: false, props: { "51": String(G.COVER), "35": "0", "10": "0.35" } }); }
  for (let x = X0; x < XEND + 600; x += DX) { n++; const g = 2000 + n;
    mach.push(K.obj(211, x + DX, CY, { groups: [g, G.MACH] }), K.trig(1914, x + 15, { 71: String(g), 10: STEP.toFixed(4), 30: "0" })); }
  if (2000 + n > 9999) throw new Error("too many camera aims");
  // the turns: the planet's lock and rotation, the view's rotation, all fired at X0 for the whole run
  const turnDeg = -(T_ALL * V / RR) * 180 / Math.PI;   // counterclockwise (GD: + = clockwise)
  // GD fires a trigger when the player's FRONT edge reaches it (lib/look.js, measured): at X0 + 15 they fire with the centre at X0
  mach.push(K.lockX(X0 + 15, G.MOVE, T_ALL, 1), K.rotate(X0 + 15, G.ROT, turnDeg, T_ALL, { centre: G.AIM }));
  // the view's turn starts only once GD's camera can reach C: it never shows x < 15, so the view's centre stays at 15 + 654 (half
  // the view at zoom 0.4) till the player gets there (GD probe, 12-15 start-camera log). Before that the planet rolls under the
  // cube (no view turn: turning the view about the screen's middle with the planet off it made the planet circle the screen)
  const T_CAM = (XEND + 400 - XCAM) / V, camDeg = (T_CAM * V / RR) * 180 / Math.PI;
  mach.push(K.trig(2015, XCAM + 15, { 68: camDeg.toFixed(3), 10: T_CAM.toFixed(4), 30: "0" }));
  // hidden: the line's objects, the machinery; the far bins faded in half a lap ahead and out half a lap after
  mach.push(K.alpha(3, G.HID, 0, 0), K.alpha(4, G.MACH, 0, 0), K.zoom(5, ZOOM, 0), K.trig(2899, 6, { 161: "1", 195: "1" }));
  for (let lap = 0; lap < LAPS; lap++) for (let b = 0; b < 8; b++) {
    const g = G.BIN + 8 * lap + b, xa = X0 + lap * LAP + b * LAP / 8, xb = xa + LAP / 8;
    const fin = xb - 0.55 * LAP, fout = xa + 0.45 * LAP;
    if (fin > X0) mach.push(K.alpha(7, g, 0, 0), K.alpha(fin, g, 1, 0.4));
    mach.push(K.alpha(fout, g, 0, 0.4));   // the last lap too: past it the line runs on, and its items would roll round again under the cube
  }
  mach.push(K.trig(3600, XEND + 500, {}, 45));   // GD fires 3600 ~400 units early (LOOP.md "GD run 1 (outside)")
  return { objs: real.concat(deco, mach) };
}

function plan(w) {
  const taps = [];
  const runT = ev => GD.run(w, ev.slice().sort((p, q) => p - q));
  for (let guard = 0; guard < 60; guard++) {
    const r = runT(taps);
    if (!r.dead) return { taps, r };
    const D = r.path.length - 1, lo = Math.max((taps[taps.length - 1] || 0) + 12, D - 140);
    const pass = [];
    for (let t = lo; t < D; t++) { const q = runT(taps.concat(t)); pass.push({ t, far: q.dead ? q.path.length - 1 : Infinity }); }
    const need = D + 40;
    let best = [], cur = [];
    for (const p of pass) { if (p.far > need) { cur.push(p.t); if (cur.length > best.length) best = cur.slice(); } else cur = []; }
    if (!best.length) return { taps, r, stuck: { D, t: +(D / TPS).toFixed(2), why: r.why, at: GD.worldXY(r.end).map(v => Math.round(v)) } };
    const t = best[Math.floor(best.length / 2)]; taps.push(t);
    console.log(`  tap ${taps.length}: t ${(t / TPS).toFixed(3)} s, window ${best.length} ticks (${(best.length / TPS * 1000).toFixed(0)} ms), clears the ${r.why} at (${GD.worldXY(r.path[D]).map(v => v.toFixed(0)).join(", ")})`);
  }
  return { taps, r: runT(taps), stuck: { why: "too many taps" } };
}

const { objs } = build();
const header = K.channels(GD.DEFAULT_HEADER.replace(/kA36,\d+/, "kA36," + G.SPAWN), {
  1000: { rgb: [8, 10, 26] }, 1001: { rgb: [8, 10, 26] }, 1009: { rgb: [8, 10, 26] }, 1002: { rgb: [8, 10, 26] }, 1013: { rgb: [8, 10, 26] }, 1014: { rgb: [8, 10, 26] },
  801: { rgb: [52, 120, 160] }, 802: { rgb: [210, 250, 255], blend: true }, 803: { rgb: [26, 48, 80] }, 804: { rgb: [36, 70, 108] },
  805: { rgb: [70, 150, 190] }, 806: { rgb: [255, 255, 255] }, 807: { rgb: [255, 220, 60], blend: true }, 808: { rgb: [255, 250, 200] }, 809: { rgb: [200, 220, 255] } });
const LV = { header, objects: objs };
const w = GD.makeWorld(objs, LV.header);
const P = plan(w), r = P.r, path0 = r.path;
const [ex] = GD.worldXY(r.end);
// the cube's planet-frame height: straight out from C (C rides at the player's x, so the angle is the planet's turn alone)
const hs = path0.map(s => GD.worldXY(s)[1] - F);
const maxH = Math.max(...hs) / B, minH = Math.min(...hs);
const viewR = 320 / ZOOM / 2 / B;   // the view's half height in blocks: the round play must fit inside it at every angle
const lapsDone = Math.floor((Math.min(ex, X0 + LAPS * LAP) - X0) / LAP + 1e-6);
console.log(`planet r ${(RR / B).toFixed(2)} blocks, lap ${LAP} units = ${(LAP / V).toFixed(2)} s, ${LAPS} laps: ${r.dead ? "DIES (" + r.why + ")" : r.done ? "clears" : "runs out"} after ${(path0.length / TPS).toFixed(2)} s at x ${ex.toFixed(0)}; ${lapsDone} laps round; ${P.taps.length} taps`);
if (P.stuck) console.log("  stuck:", JSON.stringify(P.stuck));
console.log(`  highest point ${maxH.toFixed(2)} blocks over the rim -> ${(RR / B + maxH + 0.5).toFixed(2)} from the centre; the view's half height ${viewR.toFixed(2)} blocks at zoom ${ZOOM}; lowest ${minH.toFixed(1)} units`);
const ok = !r.dead && lapsDone >= LAPS && RR / B + maxH + 0.5 < viewR - 0.3 && minH > -1;
console.log(ok ? `PLANET OK (${LAPS} laps)` : "!! PLANET NOT OK");
if (!CHECK) {
  const out = arg("--out", path.join(__dirname, "..", "levels", "lab", "gdlm_planet_lab.gdlvl")); fs.mkdirSync(path.dirname(out), { recursive: true });
  const name = arg("--name", "GDLM planet lab");
  writeGdlvl(out, GD.newRecord(name, "Planet lab: run round a little planet. Made by evgiz0r"), LV);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: P.taps, planned: P.taps.map(t => ({ t: +(t / TPS).toFixed(4), what: "tap" })) }));
  const shots = []; for (let t = 1; t * TPS < path0.length; t += 1) shots.push(t * TPS);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: name, from: "tools/planetlab.js planned taps",
    events: P.taps.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 1, type: "release" }]), watch: { groups: [G.AIM], every: 4, shots } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json + .probe.json");
}
process.exitCode = ok ? 0 : 1;
