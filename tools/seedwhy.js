// node tools/seedwhy.js <spec.json> [level.gdlvl]
//   -> WHY A BUILD'S SEEDED ROUTE IS NOT ITS HUMAN ROUTE (Evgeni 2026-12-02: "what takes so long for the generators these days").
//      make.js takes the pieces' own presses (spec seedPresses) as the human route when they clear with few repairs, skip
//      nothing and jump over nothing (tools/solutions.js humanPlan); else it plans the whole level naturally, which was 16 of
//      27 min of GDLM 103's make. This replays the seeded solve on the built level and prints which test refuses it:
//      repairs over the cap, no clear, a skipped portal / orb (skipCheck), or jumps over nothing (pointlessJumps) with spots.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const path = require("path"), fs = require("fs");
function why(specFile, levelFile) {
  const { GD, readGdlvl } = require("./io.js"); Object.assign(GD, require("../lib/natural.js"));
  const spec = JSON.parse(fs.readFileSync(specFile, "utf8"));
  levelFile = levelFile || path.join(__dirname, "..", "levels", path.basename(specFile).replace(/^(\d+)_/, "gdlm_$1_").replace(/\.json$/, ".gdlvl"));
  const L = readGdlvl(levelFile), w = GD.makeWorld(L.level.objects, L.level.header);
  const sd = require("./seedsolve.js").solveSeeded(w, spec.seedPresses || [], {}), out = { level: levelFile, ok: sd.ok, repairs: sd.repairs, seeds: (spec.seedPresses || []).length };
  out.cap = Math.max(3, Math.round(0.2 * out.seeds));
  if (!sd.ok) return out;
  const p = GD.run(w, sd.events).path, end = p[p.length - 1];
  out.clears = !!end.done; out.skips = end.done ? GD.skipCheck(w, p, sd.events) : null;
  const pj = (GD.pointlessJumps || (() => []))(w, sd.events);
  out.pointless = pj.map(j => { const t = p.findIndex(s => s && s.x >= j.x); return { s: +(t / 240).toFixed(2), block: +(j.x / 30).toFixed(1), down: j.down }; });
  if (pj.length && GD.dropPointless) { const ev = GD.dropPointless(w, sd.events, p); out.afterDrop = (GD.pointlessJumps(w, ev) || []).length; }
  return out;
}
module.exports = { why };
if (require.main === module) { const a = process.argv.slice(2); const r = why(a[0], a[1]);
  console.log(`${r.level}: seeded ${r.ok ? "ok" : "FAILED"}, ${r.repairs} repair(s) (cap ${r.cap} of ${r.seeds} presses), ${r.clears ? "clears" : "does not clear"}`);
  console.log(`  skips: ${r.skips ? JSON.stringify(r.skips).slice(0, 400) : "none"}`);
  console.log(`  jumps over nothing: ${(r.pointless || []).length}`); for (const j of (r.pointless || []).slice(0, 30)) console.log(`    ${j.s} s  block ${j.block}${j.down ? " (down)" : ""}`);
  if (r.afterDrop != null) console.log(`  after dropping them (natural.js dropPointless): ${r.afterDrop} left -> ${r.afterDrop ? "refused: the whole-level natural plan" : "taken as the human route"}`); }
