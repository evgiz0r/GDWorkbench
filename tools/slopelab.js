// node tools/slopelab.js [--check]  -> GDLM 114 slope lab (LABS.md; PHYSICS.md "Two landing facts from the visual-match runs")
//
// Three of 2026-12-12's GD runs left the sim at a cube LANDING with the button held or just let go (tools/visualmatch.js):
// Clubstep (released one tick before landing: GD does not jump, the sim's LB_GRACE does), The Journey (a held jump off a 45°
// slope: GD 10.83, sim 10.62), TowerOfSkill (a held jump at a slope's foot: GD lands flat and leaves at 11.921, the sim rides
// the slope and leaves at 11.18). One station per case, each a jump from flat ground at 1x speed, no hazards anywhere:
//   1 held jump landing on a 45° slope (1338)            2 held jump landing on a 22.5° slope (1339)
//   3 held jump landing just before a 45° slope's foot  4 held jump landing just past a 45° slope's top, on its plateau
//   5 released one tick before landing, flat ground     6 released one tick before landing, on a 45° slope
// The press / release ticks are set from the sim's own run of the finished level (release = the tick the sim first stands
// again, as Clubstep's route had it). Predictions per station in the .probe.json (`stations`): take-off, landing tick and
// spot, the vy the cube leaves with after the landing, or that it stays down.
// --check: the sim's numbers per station. In GD (his typed go first):
//   node tools/probe.js play file:levels/lab/gdlm_114_slope_lab.gdlvl --launch --events levels/lab/gdlm_114_slope_lab.probe.json
// then compare the newest attempts log with the stations: node tools/slopelab.js --vs [log]
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_114_slope_lab.gdlvl"), NAME = "GDLM 114 slope lab";
const W = 24, X0 = 10;   // blocks per station, first station's take-off block
const KINDS = [
  { k: "45 mid", slope: 1338, place: "mid", hold: true },
  { k: "22 mid", slope: 1339, place: "mid", hold: true },
  { k: "45 foot", slope: 1338, place: "foot", hold: true },
  { k: "45 top", slope: 1338, place: "top", hold: true },
  { k: "flat release-1", slope: null, hold: false },
  { k: "45 release-1", slope: 1338, place: "mid", hold: false }];
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y) }, props) });
const HEADER = "kS38,1_40_2_125_3_255_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1|1_0_2_102_3_255_11_255_12_255_13_255_4_-1_6_1001_7_1_15_1_18_0_8_1|,kA13,0,kA15,0,kA16,0,kA14,,kA6,0,kA7,0,kA25,0,kA17,0,kA18,0,kS39,0,kA2,0,kA3,0,kA8,0,kA4,0,kA9,0,kA10,0,kA22,0,kA23,0,kA24,0,kA27,1,kA40,1,kA41,1,kA42,1,kA28,0,kA29,0,kA31,1,kA32,1,kA36,0,kA43,0,kA44,0,kA45,1,kA33,1,kA34,1,kA35,0,kA37,1,kA38,1,kA39,1,kA19,0,kA26,0,kA20,0,kA21,0,kA11,0";
const run = (objs, events) => GD.run(GD.makeWorld(objs, HEADER), events);
const firstAt = (P, x, from = 0) => { for (let i = from; i < P.length; i++) if (P[i].x >= x) return i; return -1; };
const landAfter = (P, t) => { let up = false; for (let i = t; i < P.length; i++) { if (!P[i].grounded) up = true; else if (up) return i; } return -1; };
// a slope piece plus a 3-block plateau at its top, then the drop back to the ground
function slopeAt(id, sx) {
  const half = id === 1339 ? 30 : 15, out = [o(id, sx, 15)];
  for (let b = 0; b < 3; b++) out.push(o(1, sx + half + 15 + 30 * b, 15));
  return { objs: out, foot: sx - half, top: sx + half };
}
function build() {
  const objs = [], events = [], st = [];
  const end = (X0 + KINDS.length * W + 8) * 30;
  objs.push(o(1, end, -300));   // first: the world's end is set by its objects
  KINDS.forEach((K, i) => {
    const x0 = (X0 + i * W) * 30;
    // where a held jump from x0 lands on flat ground, with what is built so far
    let r = run(objs, events), P = r.path, t = firstAt(P, x0);
    const flat = run(objs, events.concat([{ tick: t, type: "press" }])).path, land = landAfter(flat, t), lx = flat[land].x;
    let sl = null;
    if (K.slope) {
      const half = K.slope === 1339 ? 30 : 15;
      const sx = K.place === "mid" ? lx : K.place === "foot" ? lx + 15 + 2 + half : lx - 15 - 10 - half - 60;   // top: the cube lands on the plateau's first block
      sl = slopeAt(K.slope, Math.round(sx)); objs.push(...sl.objs);
      if (K.place === "top") { objs.push(o(1, sl.top + 75 + 30, 15), o(1, sl.top + 75 + 60, 15)); }   // a longer plateau to land on
    }
    // the landing with the slope in place
    const ev = events.concat([{ tick: t, type: "press" }]);
    P = run(objs, ev).path; const ld = landAfter(P, t);
    const rel = K.hold ? ld + 30 : ld;   // held: let go after the bounce; release-1: let go on the tick the sim first stands (Clubstep)
    events.push({ tick: t, type: "press" }, { tick: rel, type: "release" });
    st.push({ i: i + 1, kind: K.k, x: x0, pressTick: t, releaseTick: rel, slope: sl ? { id: K.slope, foot: sl.foot, top: sl.top } : null });
  });
  // the sim's prediction per station, from the finished level
  const R = run(objs, events), P = R.path;
  for (const s of st) {
    const ld = landAfter(P, s.pressTick), a = P[ld], nx = P[ld + 1];
    const jumped = !!(nx && !nx.grounded && nx.vy > 1);
    Object.assign(s, { landTick: ld, landX: +a.x.toFixed(2), landY: +a.y.toFixed(2), onSlope: !!a.onSlope, landVy: +a.vy.toFixed(3), jumpsOnLanding: jumped, leaveVy: jumped ? +nx.vy.toFixed(3) : null,
      shotTick: ld + 2 });   // GD log tick n = sim step n - 1 (the probe's numbering)
  }
  const src = readGdlvl(path.join(ROOT, "levels/gdlm_93_highscore_auto.gdlvl"));
  GD.setField(src.rec, "k2", "s", NAME); GD.setField(src.rec, "k45", "i", "0");
  writeGdlvl(OUT, src.rec, { header: HEADER, objects: objs });
  const probe = { level: NAME, from: "tools/slopelab.js", events, stations: st,
    simEnd: P[P.length - 1].dead ? "dies at x " + P[P.length - 1].x.toFixed(0) : "clears",
    watch: { groups: [], every: 100000, shots: st.map(s => s.shotTick), half: false } };
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify(probe, null, 1));
  return probe;
}
function show(p) {
  console.log(`${NAME}: sim ${p.simEnd}, ${p.events.length} inputs`);
  for (const s of p.stations) console.log(`  ${s.i} ${s.kind.padEnd(15)} press ${s.pressTick} release ${s.releaseTick} | lands tick ${s.landTick} x ${s.landX} y ${s.landY}${s.onSlope ? " on the slope" : ""} -> ${s.jumpsOnLanding ? "jumps at vy " + s.leaveVy : "stays down"}`);
}
// the game's log against the stations: landing tick (log n - 1), y, and what it leaves with
function vs(logFile) {
  const p = JSON.parse(fs.readFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), "utf8"));
  if (!logFile) { const d = require("./gdpaths.js").probeAttempts ? require("./gdpaths.js").probeAttempts() : path.join(process.env.LOCALAPPDATA || "", "GeometryDash/geode/mods/gdlm.probe/attempts");
    logFile = fs.readdirSync(d).filter(f => /slope_lab/.test(f) && f.endsWith(".jsonl")).map(f => path.join(d, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; }
  const T = new Map(); for (const l of fs.readFileSync(logFile, "utf8").split("\n")) { try { const j = JSON.parse(l); if (j.t === "tick" && j.p) T.set(j.n, j.p); } catch (e) { } }
  console.log(`${NAME} vs ${path.basename(logFile)}`);
  for (const s of p.stations) {
    let up = false, land = null; for (let n = s.pressTick + 1; T.has(n); n++) { const q = T.get(n); if (q[2] !== 0) up = true; else if (up) { land = n; break; } }
    if (land == null) { console.log(`  ${s.i} ${s.kind}: no landing in the log`); continue; }
    const q = T.get(land), nx = T.get(land + 1), j = nx && nx[2] > 1;
    const row = `game lands step ${land - 1} y ${(q[9] - 90).toFixed(2)} -> ${j ? "jumps at " + nx[2] : "stays down"} | sim lands ${s.landTick} y ${s.landY} -> ${s.jumpsOnLanding ? "jumps at " + s.leaveVy : "stays down"}`;
    const same = land - 1 === s.landTick && j === s.jumpsOnLanding && (!j || Math.abs(nx[2] - s.leaveVy) < 0.01);
    console.log(`  ${s.i} ${s.kind.padEnd(15)} ${same ? "SAME" : "DIFF"}  ${row}`);
  }
}
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "--vs") vs(a[1]); else { const p = build(); console.log(`wrote ${path.relative(ROOT, OUT)} + .probe.json`); if (a.includes("--check")) show(p); }
}
module.exports = { build, vs };
