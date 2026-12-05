// tools/unforced.js <layoutstats results.jsonl> [type] -- why planned presses stay unforced (skippable) after sectiongen's
// forceAll: every section of a layoutstats run that had unforced presses is made again the same way (layoutstats section()),
// and each press forceAll could not force is listed with the reason forceInput gave: nocand (the run without it never goes
// 1.4+ rows off the plan where a spike / saw could sit), nofit (every spot tried broke the plan or left the wrong run alive),
// check (the plan itself failed the check). Streams one line per section to stdout.
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), LS = require("./layoutstats.js");
function main() {
  const file = process.argv[2], only = process.argv[3]; if (!file) { console.log("usage: node tools/unforced.js <results.jsonl> [type]"); return; }
  const rows = fs.readFileSync(file, "utf8").trim().split("\n").map(l => JSON.parse(l)), tally = {};
  for (const r of rows) for (const s of r.secs || []) { if (!s.unforced || (only && !String(s.type).includes(only))) continue;
    const sec = LS.section(s.type, s.mode, s.tier, s.seed, { cols: s.cols, ud: s.ud, door: s.door ? s.door.at : undefined, doors: true, off: {} }), z = sec.z || {};
    for (const w of z.unforcedWhy || []) { const k = s.mode + " " + w.split(":")[1]; tally[k] = (tally[k] || 0) + 1; }
    console.log([s.type, s.mode, s.tier, "seed " + s.seed, "unforced " + (sec.row.unforced || 0), "forced " + (typeof z.forced === "number" ? z.forced : 0), "left " + (z.unforcedLeft || 0), "dropped " + (z.unforcedDropped || 0), "why " + (z.unforcedWhy || []).join(" ")].join(" | ")); }
  console.log("TALLY", JSON.stringify(tally)); }
if (require.main === module) main();
module.exports = { main };
