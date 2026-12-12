// node tools/smoothlab.js [--check]  -> GDLM 117 smooth ship lab + GDLM 118 smooth swing lab (LABS.md, g151)
// node tools/smoothlab.js --vs <ship|swing> <attempt log .jsonl> ...   the game's attempts against the sim's runs
//
// The smooth corridors (tools/smoothfly.js, tools/smoothship.js) draw their walls as flat 211 deco and kill with HIDDEN saws
// (1705, key 135) on the curve; the ship piece turns the camera's zoom to 0.75-0.95 before its portal so the band is 10 / z
// rows. None of it is checked in GD yet: does a hidden saw kill where the sim says, does the band follow the zoom, does the
// stretched 211 deco show (picture). One lab level per piece (hard, seed 1, as tools/layoutcheck.js checks a piece), played
// (the mod, v0.11.0, ends a "runs" batch on a clear: play run 0 alone, then the death runs as their own batch)
// by the probe mod with "runs" (mod v0.9.0): run 0 = the piece's planned presses (the sim clears), runs 1.. = the plan cut
// after press k and then the button HELD for good, or LET GO for good -- the sim dies on a hidden saw of the roof / floor (or
// the band's edge) at a known tick and spot. Same death tick and spot in GD = the hidden saw's hitbox is the sim's.
// In GD (his typed go first, LABS.md):
//   node tools/probe.js play file:levels/lab/gdlm_117_smooth_ship_lab.gdlvl --launch --events levels/lab/gdlm_117_smooth_ship_lab.probe.json
//   node tools/probe.js play file:levels/lab/gdlm_118_smooth_swing_lab.gdlvl --launch --events levels/lab/gdlm_118_smooth_swing_lab.probe.json
// then: node tools/smoothlab.js --vs ship <log> ... (one log per attempt, in run order)
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl, readGdlvl } = require("./io.js");
const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), { build: makeBuild } = require("./make.js");
const ROOT = path.join(__dirname, "..");
const LABS = {
  ship: { key: "smoothship", n: 117, name: "GDLM 117 smooth ship lab", file: "levels/lab/gdlm_117_smooth_ship_lab.gdlvl" },
  swing: { key: "smoothswing", n: 118, name: "GDLM 118 smooth swing lab", file: "levels/lab/gdlm_118_smooth_swing_lab.gdlvl" } };

function eventsOf(z, w, x0) {
  const p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
  const T0 = Math.ceil((x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
  for (const q of z.presses) if (Array.isArray(q)) { const a = tk(q[0]); ev.push({ tick: a, type: "press" }, { tick: Math.max(a + 1, tk(q[1])), type: "release" }); }
  else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
  return ev;
}
const hiddenSawAt = (objs, x, y) => { let best = null; for (const o of objs) if (o.id === 1705 && o.props && o.props[135] === "1") {
  const d = Math.hypot(o.x - x, o.y - y); if (!best || d < best.d) best = { d: +d.toFixed(1), x: o.x, y: o.y }; } return best; };

function buildLab(which) {
  const L = LABS[which], z = SG.make(L.key, { cols: 60, seed: 1, tier: "hard" });
  if (!z) throw new Error(L.key + ": no piece");
  z.key = L.key;
  const S = LC.specOf(z); S.spec.name = L.name;
  const level = makeBuild(S.spec, "smoothlab:" + which, {}).level, w = GD.makeWorld(level.objects, level.header);
  const plan = eventsOf(z, w, S.x0), R = GD.run(w, plan), P = R.path;
  if (!R.done || R.dead) throw new Error(L.key + ": the plan dies in the sim");
  const runs = [{ label: "plan", events: plan, sim: { result: "clears", ticks: P.length } }];
  // zoom + band the sim gives the piece (ship): floor / roof at the first tick after the portal
  const fly = P.find(s => s.mode === z.mode), band = fly ? { floor: fly.floorY, roof: fly.ceilY } : null;
  // cut points: after 3 presses spread through the piece, the button then held / let go for good
  const presses = plan.filter(e => e.type === "press"), cuts = [1, Math.floor(presses.length / 2), presses.length - 2].filter((k, i, a) => k > 0 && a.indexOf(k) === i);
  for (const k of cuts) for (const how of ["hold", "let go"]) {
    const t = presses[k].tick, ev = plan.filter(e => e.tick < t);
    if (how === "hold") ev.push({ tick: t, type: "press" });
    else if (ev.length && ev[ev.length - 1].type === "press") ev.push({ tick: t, type: "release" });
    const r = GD.run(w, ev), e = r.path[r.path.length - 1];
    if (!r.dead) continue;
    const saw = hiddenSawAt(level.objects, e.x, e.y);
    runs.push({ label: `cut at press ${k} then ${how}`, events: ev, sim: { result: "dies", tick: r.path.length - 1, x: +e.x.toFixed(2), y: +e.y.toFixed(2), why: r.why || null,
      hiddenSaw: saw && saw.d < 60 ? saw : null } });
  }
  const out = path.join(ROOT, L.file);
  const src = readGdlvl(path.join(ROOT, "levels/gdlm_93_highscore_auto.gdlvl"));
  GD.setField(src.rec, "k2", "s", L.name); GD.setField(src.rec, "k45", "i", "0");
  writeGdlvl(out, src.rec, { header: level.header, objects: level.objects });
  const probe = { level: L.name, from: "tools/smoothlab.js", piece: { key: L.key, seed: 1, tier: "hard", zoom: z.zoom || 1, x0: S.x0 }, band, runs,
    watch: { groups: [], every: 100000, shots: [Math.round(P.length * 0.3), Math.round(P.length * 0.6)], half: false } };
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify(probe, null, 1));
  return probe;
}
function show(p) {
  console.log(`${p.level}: ${p.piece.key} zoom ${p.piece.zoom}${p.band ? `, sim band floor ${p.band.floor} roof ${p.band.roof} (${((p.band.roof - p.band.floor) / 30).toFixed(1)} rows)` : ""}, ${p.runs.length} runs`);
  p.runs.forEach((r, i) => console.log(`  run ${i} ${r.label.padEnd(26)} sim ${r.sim.result}${r.sim.tick != null ? ` tick ${r.sim.tick} x ${r.sim.x} y ${r.sim.y}` : ""}${r.sim.hiddenSaw ? ` on the hidden saw at ${r.sim.hiddenSaw.x},${r.sim.hiddenSaw.y} (${r.sim.hiddenSaw.d} from its centre)` : r.sim.result === "dies" ? " (no hidden saw near: the band edge?)" : ""}`));
}
// the game's logs (one per attempt, run order) against the runs: death tick (log n = sim step n + 1) and spot
function vs(which, logs) {
  const p = JSON.parse(fs.readFileSync(path.join(ROOT, LABS[which].file.replace(/\.gdlvl$/, ".probe.json")), "utf8"));
  logs.forEach((f, i) => { const r = p.runs[i]; if (!r) return;
    const lines = fs.readFileSync(f, "utf8").trim().split(/\r?\n/).map(l => { try { return JSON.parse(l); } catch (e) { return {}; } });
    const ticks = lines.filter(l => l.t === "tick"), end = lines.find(l => l.t === "end"), last = ticks[ticks.length - 1];
    const g = { result: end ? end.result : "cut", tick: last ? last.n - 1 : null, x: last ? last.p[0] : null, y: last ? last.p[1] - 90 : null };
    const same = r.sim.result === "clears" ? /clear|complete|win/i.test(String(g.result)) : Math.abs(g.tick - r.sim.tick) <= 1 && Math.hypot(g.x - r.sim.x, g.y - r.sim.y) < 6;
    console.log(`  run ${i} ${r.label.padEnd(26)} ${same ? "SAME" : "DIFF"}  game ${g.result} tick ${g.tick} x ${g.x != null ? g.x.toFixed(1) : "-"} y ${g.y != null ? g.y.toFixed(1) : "-"} | sim ${r.sim.result}${r.sim.tick != null ? ` tick ${r.sim.tick} x ${r.sim.x} y ${r.sim.y}` : ""}`); });
}
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "--vs") vs(a[1], a.slice(2));
  else for (const k of Object.keys(LABS)) { const p = buildLab(k); console.log(`wrote ${LABS[k].file} + .probe.json`); if (a.includes("--check")) show(p); }
}
module.exports = { buildLab, vs };
