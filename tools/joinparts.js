// node tools/joinparts.js <level.gdlvl> [--spec specs/NN.json] [--json]  -- where the no-click time across each join goes
//
// Evgeni 2026-12-05 on GDLM 110 (g110): "i dont understand why its not just a simple corridor connecting two sections, like 4
// blocks length. and each section somewhat ends in a jump or close". clickdensity.js says a join is too long (JOIN); this says
// WHY, per join of a typebuild level: the section before's empty end (its last press to the join), the join's own columns
// (lib/scenejoin.js's core + typebuild's lead / tail / settle / flex), and the next section's empty start (the piece's first
// column to its first press), in seconds along the saved route. Needs the spec's sectionsInfo (typebuild writes it) and a
// saved route (tools/shiproom.js routeOf). "across" is the longest wait between two inputs over all three (presses in the join count).
//   LONG  a join over JOIN_S (0.6 s, about 6 columns at 1x)
//   TAIL  a section's empty end over EDGE_S (0.4 s)      HEAD  an empty start over EDGE_S
// ofLevel(file, specFile) -> {joins: [{k, mode, tail, join, head, across, cols}], issues}
"use strict";
const path = require("path"), fs = require("fs");
const JOIN_S = 0.6, EDGE_S = 0.4;
function ofLevel(file, specFile, o = {}) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  const out = { joins: [], issues: [] };
  if (!specFile) { const b = path.basename(file).replace(/^gdlm_(\d+)_.*$/, "$1"), d = path.join(__dirname, "..", "specs");
    specFile = fs.readdirSync(d).map(f => path.join(d, f)).find(f => path.basename(f).startsWith(b + "_") && /^\d+_[^.]+\.json$/.test(path.basename(f))); }
  if (!R || !specFile || !fs.existsSync(specFile)) { out.issues.push(!R ? "no saved route" : "no spec"); return out; }
  const S = JSON.parse(fs.readFileSync(specFile, "utf8")).sectionsInfo; if (!S || !S.length) { out.issues.push("spec has no sectionsInfo"); return out; }
  const ev = R.events.filter(e => typeof e === "object"), P = GD.run(GD.makeWorld(L.level.objects, L.level.header), ev).path;
  const tAt = col => { const X = col * 30; for (let i = 0; i < P.length; i++) if (GD.progressX(P[i]) >= X) return i / 240; return P.length / 240; };
  const pt = ev.filter(e => e.type === "press").map(e => e.tick / 240), rel = ev.filter(e => e.type === "release").map(e => e.tick / 240);
  for (let k = 1; k < S.length; k++) { const s = S[k], w = s.gen && s.gen.W ? s.gen.W : null; if (w == null) continue;
    const jA = tAt(s.from), p0 = s.to - w, jB = tAt(p0);
    const before = Math.max(pt.filter(t => t < jA).pop() ?? -1, rel.filter(t => t < jA).pop() ?? -1), after = pt.find(t => t >= jB);
    if (before < 0 || after == null) continue;
    const r = { k, mode: s.mode, from: S[k - 1].mode, at: +jA.toFixed(2), cols: p0 - s.from, tail: +(jA - before).toFixed(2), join: +(jB - jA).toFixed(2), head: +(after - jB).toFixed(2) };
    // across = the longest wait between two inputs over the whole join: presses inside the join count (GDLM 130, 2026-12-23: 1.60 s was said
    // for a join with 5 inputs in it, longest wait 0.77 s)
    const all = [before, ...pt, ...rel, after].filter(t => t >= before && t <= after).sort((x, y) => x - y); r.across = +Math.max(...all.slice(1).map((t, i) => t - all[i])).toFixed(2); out.joins.push(r);
    const at = `${r.from} -> ${r.mode} at ${r.at} s`;
    if (r.join > (o.join ?? JOIN_S)) out.issues.push(`LONG: ${at}: the join is ${r.join} s (${r.cols} columns)`);
    if (r.tail > (o.edge ?? EDGE_S)) out.issues.push(`TAIL: ${at}: ${r.tail} s from the last input to the join`);
    if (r.head > (o.edge ?? EDGE_S)) out.issues.push(`HEAD: ${at}: ${r.head} s from the piece's start to its first press`); }
  return out;
}
module.exports = { ofLevel, JOIN_S, EDGE_S };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const f = a.find(x => x.endsWith(".gdlvl")); if (!f) { console.log("usage: node tools/joinparts.js <level.gdlvl> [--spec specs/NN.json] [--json]"); process.exit(1); }
  const r = ofLevel(f, opt("--spec"));
  if (a.includes("--json")) { console.log(JSON.stringify(r)); process.exit(0); }
  const med = k => { const v = r.joins.map(j => j[k]).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : 0; };
  console.log(`${path.basename(f)}: ${r.joins.length} joins; median tail ${med("tail")} s + join ${med("join")} s (${med("cols")} columns) + head ${med("head")} s ; longest wait ${med("across")} s`);
  for (const j of r.joins) console.log(`   s${j.k} ${j.from.padEnd(7)}-> ${j.mode.padEnd(7)} ${String(j.at).padStart(6)} s  tail ${j.tail.toFixed(2)}  join ${j.join.toFixed(2)} (${j.cols} col)  head ${j.head.toFixed(2)}  longest wait ${j.across.toFixed(2)} s`);
  for (const i of r.issues) console.log("   " + i);
}
