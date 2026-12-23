// node tools/alive.js <level.gdlvl ...> [--json]
// Is a level alive to look at, as popular levels are? Evgeni 2026-12-23 on the full Hellgate: structures "almost empty of deco,
// nothing moves"; "too zoomed in all the time". Measures the level with tools/fxstudy.js and holds each number against the
// quartiles of 105 popular, mostly 2.2 levels (knowledge/levels/fxstudy.json, popular_effects.md): LOW = under the 25% line.
//   skin       share of the deco on the structures that ever moves, fades, turns or changes colour
//   hazards    the same for spikes and saws
//   still      share of the seconds in which no structure in view does anything (LOW = more than 3 in 4 popular levels)
//   moves      structure moves a minute     zoom   zoom changes a minute     objects   objects a second
//   player     something small rides the player or answers a jump / landing / orb
// A guide, not a target to fill: motion belongs to details, never a level-wide pulse. rules.js "alive" (WARN).
// `require("./alive.js").check(file)` -> {rows: [{key, ours, q, low}], issues: [text]}
"use strict";
const path = require("path"), REF = path.join(__dirname, "..", "knowledge/levels/fxstudy.json");
const HOW = { skin: "dress the structures with deco that moves (tools/fxkit.js panel, react)", hazards: "tools/fxkit.js wake, tools/spikedesign.js spin", still: "stagger small motion through the section (fxkit panel's drift, arrive)", moves: "tools/fxkit.js arrive, react", zoom: "tools/fxkit.js zooms", objects: "more detail per structure (tools/structdeco.js, fxkit panel)", player: "tools/fxkit.js streak, react" };
function check(file) {
  const FS = require("./fxstudy.js"), ref = require(REF), r = FS.study(file, 5), rows = [], S = r.secs || 1; if (!r.alive) return { rows, issues: [], skip: r.skip };
  const add = (key, ours, q, less) => rows.push({ key, ours, q, low: q ? (less ? ours > q[2] : ours < q[0]) : !ours });
  add("skin", r.alive.skin.any ?? 0, ref.alive.skin.any); if (r.alive.hazards.n !== 0) add("hazards", r.alive.hazards.any ?? 0, ref.alive.hazards.any);
  add("still", r.stillStructures, ref.stillStructures, true); add("moves", (r.moves.structures || {}).perMin || 0, ref.moves.structures.perMin);
  add("zoom", r.camera.zoomsPerMin ?? 0, ref.camera.zoomsPerMin); add("objects", r.objects / S, ref.objectsPerSec);
  const L = require("./corpus.js").file(file), rides = L.objects.some(o => o.id === 3016 || o.id === 3604 || (o.id === 901 && o.props[58] === "1" && o.props[59] === "1")); add("player", rides ? 1 : 0, null);
  const n = v => v < 2 && v > 0 ? v.toFixed(2) : Math.round(v);
  return { rows, issues: rows.filter(q => q.low).map(q => `LOW ${q.key}: ${q.q ? `${n(q.ours)}, popular levels ${q.q.map(n).join(" / ")}` : "nothing rides or answers the player"} -- ${HOW[q.key]}`) };
}
module.exports = { check };
if (require.main === module) { const a = process.argv.slice(2), files = a.filter(f => !f.startsWith("--"));
  for (const f of files) { const r = check(f); if (a.includes("--json")) { console.log(JSON.stringify({ file: path.basename(f), rows: r.rows })); continue; }
    console.log(`${path.basename(f)}: ${r.issues.length ? r.issues.length + " low" : "alive"}`); for (const q of r.rows) console.log(`  ${q.low ? "LOW" : "ok "} ${q.key.padEnd(8)} ${(+q.ours).toFixed(2).padStart(8)}   ${q.q ? "popular " + q.q.join(" / ") : ""}`); } }
