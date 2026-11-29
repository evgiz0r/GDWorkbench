// node tools/lab81.js [--check] [--out levels/lab/gdlm_81_mismatch_lab.gdlvl]
//   -> GDLM 81 mismatch follow-up lab (LABS.md; Evgeni 2026-11-29, after GDLM 77): stations for the probe mod to play
//   hands-off, one open question each, with the sim's prediction per station in the .probe.json:
//     1-3  hold vs tap: a tapped cube jump, a held one let go in the air, a hold through the landing (the landing jump).
//          Evgeni: "a hold jump is slightly higher than a regular too ... the most tiny difference".
//     4-6  swing floor / roof / floor under a roof at rows 4, 6, 8 (GDLM 77 station 12: game peak 149, sim 144).
//     7-   the flipped cube onto the ground, a sweep of landing speeds (-0.5, -1, -1.7, -2.5, -4, -6): each from a green orb
//          and from a plain fall (an upside-down gravity portal on the way down), softest first, so the run ends at the
//          first speed the game kills (GDLM 77: dead at -1.68; GDLM 67: a soft touch at ~-1.7 lived). The orb / portal is
//          placed by scanning the sim for the spot that gives each speed (PHYSICS.md "Upside-down cube and the ground").
//   The sim's -4 cut kills the fastest ones, so the sim route ends in the last stations: their presses are placed at the
//   1x speed's ticks. Writes the level, .probe.json (stations {n, label, from, at, x0, w, sim} + events) and the route.
//   Play: node tools/probe.js play file:levels/lab/gdlm_81_mismatch_lab.gdlvl --launch --events levels/lab/gdlm_81_mismatch_lab.probe.json
//   Read: node tools/labvs.js levels/lab/gdlm_81_mismatch_lab.probe.json
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl, readGdlvl } = require("./io.js"), { build } = require("./make.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_81_mismatch_lab.gdlvl"));
const NAME = "GDLM 81 mismatch lab";
const b64 = s => Buffer.from(s).toString("base64");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const W = 22, GREEN = 1022, FLIP = 11, SWING = 1933;
const TARGETS = [-0.5, -1, -1.7, -2.5, -4, -6];

// [label, kind, opts]
const STATIONS = [
  ["cube tap jump", "jump", { presses: [[6, 4]] }],
  ["cube held jump, let go in the air", "jump", { presses: [[6, 60]] }],
  ["cube held through the landing", "jump", { presses: [[6, 200]] }],
  ["swing under a roof at row 4", "swing", { roof: 4, presses: [[7, 4], [13, 4]] }],
  ["swing under a roof at row 6", "swing", { roof: 6, presses: [[7, 4], [13, 4]] }],
  ["swing under a roof at row 8", "swing", { roof: 8, presses: [[7, 4], [13, 4]] }],
  ...TARGETS.flatMap(v => [[`flipped cube onto the ground at ${v}, green orb`, "green", { target: v, presses: [[6, 4]] }],
                            [`flipped cube onto the ground at ${v}, plain fall`, "fall", { target: v, presses: [[6, 4]] }]])];

function spec(extra) {
  const objects = [], st = []; let col = 22;   // GD's "Attempt N" text covers the first ~12 blocks
  STATIONS.forEach(([label, kind, o], i) => {
    for (let r = 0; r < 10; r++) objects.push([10, col, r]);              // normal gravity, every height
    for (const r of [1, 4, 7]) objects.push(["cube portal", col + 1, r]); // back to cube, every height
    objects.push([914, col + 5, 7.5, { props: { "31": b64(`${i + 1} ${label}`), "32": "0.5" } }]);
    if (kind === "swing") objects.push([SWING, col + 4, 1]);
    const roof = o.roof || 10;
    for (let k = col + (kind === "swing" ? 3 : 0); k < col + W; k++) objects.push(["block", k, roof]);
    if (kind === "swing") for (let k = col; k < col + 3; k++) objects.push(["block", k, 10]);
    const e = extra[i];
    if (e) objects.push([kind === "green" ? GREEN : FLIP, col + e.dc, e.row]);
    st.push({ n: i + 1, label, kind, from: col, at: col + (e ? e.dc : 6), x0: col, w: W, target: o.target, presses: o.presses.map(([a, b]) => [col + a, b]), orb: kind === "green" });
    col += W; });
  return { spec: { name: NAME, desc: "Mismatch follow-up lab: hold vs tap, swing heights, the flipped cube onto the ground. Made by humans, with Claude", objects, speed: "1x", endCol: col + 10, structures: false }, st };
}

// presses as ticks; past the sim's death, ticks from the 1x speed (the sim kills the fastest flipped landings)
function events(path0, st) {
  const last = path0[path0.length - 1], dx = (path0[path0.length - 1].x - path0[0].x) / Math.max(1, path0.length - 1);
  const tickAt = x => { const i = path0.findIndex(s => s.x >= x); return i >= 0 ? i : last.tick + Math.round((x - last.x) / dx); };
  const ev = [];
  for (const S of st) {
    for (const [c, len] of S.presses) { const t = tickAt(c * 30 + 15); ev.push({ tick: t, type: "press" }, { tick: t + len, type: "release" }); }
    if (S.orb) { const t = tickAt(S.at * 30 - 4); ev.push({ tick: t, type: "press" }, { tick: t + 4, type: "release" }); } }
  return ev.sort((a, b) => a.tick - b.tick);
}

// the flipped cube's first touch of the ground in a station: vy the tick before (or where the sim kills it)
function impact(r, S) {
  const seg = r.path.filter(s => s.x >= S.from * 30 && s.x < (S.from + W) * 30);
  for (let i = 1; i < seg.length; i++) { const a = seg[i - 1], b = seg[i];
    if (a.grav === -1 && (b.dead || (b.y <= 15.01 && a.y > 15.01))) return { vy: +a.vy.toFixed(3), dead: !!b.dead }; }
  return null;
}

function predict(r, st) {
  return st.map(S => {
    const seg = r.path.filter(s => s.x >= S.from * 30 && s.x < (S.from + W) * 30);
    const ys = seg.map(s => s.y), im = S.target != null ? impact(r, S) : null;
    return { n: S.n, label: S.label, reached: seg.length > 0, maxY: ys.length ? +Math.max(...ys).toFixed(1) : null, minY: ys.length ? +Math.min(...ys).toFixed(1) : null,
      grav: seg.length ? seg[seg.length - 1].grav : null, impactVy: im ? im.vy : null, simKills: im ? im.dead : null };
  });
}

function make() {
  // pass 1 without the sweep's orbs / portals: the jump arcs; then per sweep station scan the spot on its descending arc
  // (orb: anywhere on the arc, tapped as it meets it) that gives the target landing speed, one station at a time
  const extra = {};
  const one = spec(extra), L1 = quiet(() => build(one.spec, "lab81", {}).level);
  const base = L1.objects.slice(), w1 = GD.makeWorld(base, L1.header), p1 = GD.run(w1, events(GD.run(w1, []).path, one.st)).path;
  one.st.forEach((S, i) => {
    if (S.target == null) return;
    const jumpAt = S.presses[0][0];
    let best = null;
    for (let dc = 6.3; dc <= 9.6; dc += 0.05) {
      const s = p1.find(q => q.x >= (S.from + dc) * 30); if (!s || s.y < 40) continue;
      const row = (s.y - 15) / 30, cand = Object.assign({}, extra, { [i]: { dc: +dc.toFixed(2), row: +row.toFixed(2) } });
      const objs = base.concat([{ id: S.kind === "green" ? GREEN : FLIP, x: (S.from + dc) * 30 + 15, y: row * 30 + 15, rot: 0, props: {} }]);
      const w = GD.makeWorld(objs, L1.header), stc = Object.assign({}, S, { at: S.from + dc });
      const sts = one.st.map((q, k) => k === i ? stc : q);
      const r = GD.run(w, events(GD.run(w1, []).path, sts), { path: true });
      const im = impact(r, stc); if (!im) continue;
      const d = Math.abs(im.vy - S.target);
      if (!best || d < best.d) best = { d, dc: +dc.toFixed(2), row: +row.toFixed(2), vy: im.vy };
    }
    if (best) extra[i] = { dc: best.dc, row: best.row };
    console.log(`  ${S.label}: ${best ? `col +${best.dc}, row ${best.row} -> ${best.vy}` : "no spot found"}`);
    void jumpAt;
  });
  const two = spec(extra), B = quiet(() => build(two.spec, "lab81", {})), w = GD.makeWorld(B.level.objects, B.level.header);
  const ev = events(GD.run(w, []).path, two.st), r = GD.run(w, ev, { path: true });
  return { B, st: two.st, ev, r, pred: predict(r, two.st) };
}

if (require.main === module) {
  require("./heavy.js").claim();
  const { B, st, ev, r, pred } = make();
  for (const p of pred) console.log(`${String(p.n).padStart(2)} ${p.label.padEnd(46)} ${p.reached ? `y ${p.minY}..${p.maxY}  grav ${p.grav}` : "not reached in the sim"}${p.impactVy != null ? `  lands at vy ${p.impactVy}${p.simKills ? " (the sim kills)" : ""}` : ""}`);
  const end = r.path[r.path.length - 1];
  console.log(r.done ? "the route clears" : `the sim's run ends at block ${(end.x / 30).toFixed(1)} (${r.why || ""}): expected for the fastest flipped landings`);
  if (process.argv.includes("--check")) process.exit(0);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/lab81.js", stations: st.map((S, i) => Object.assign({}, S, { sim: pred[i] })), events: ev }, null, 1));
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ planned: ev.filter(e => e.type === "press").map(e => ({ t: +(e.tick / 240).toFixed(4) })) }));
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json;", ev.filter(e => e.type === "press").length, "presses");
}
module.exports = { make, STATIONS };
