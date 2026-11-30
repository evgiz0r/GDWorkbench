// usage: node tools/framesheets.js [--write]  -- which GD sprite sheet (Resources/*-uhd.plist) holds each frame named in
// lib/objects_frames.js, frame name -> sheet file name, facts only (no art). --write -> knowledge/objects/sheets.json.
// Why: on one z layer GD keeps z order only inside one sheet (objects from another sheet draw as a batch), so pieces from two
// sheets interleave wrongly (HouseAdventure's wall clock: a 497 face between 693 pieces). tools/textcover.js has the same rule.
const fs = require("fs"), path = require("path");
const gdp = require("./gdpaths.js");
const FR = require("../lib/objects_frames.js").FRAMES;
const res = path.join(gdp.GAME, "Resources");
const sheets = fs.readdirSync(res).filter((f) => /-uhd\.plist$/.test(f));
const where = {};
for (const s of sheets) {
  const txt = fs.readFileSync(path.join(res, s), "utf8");
  for (const m of txt.matchAll(/<key>([^<]+\.png)<\/key>\s*<dict>/g)) if (!where[m[1]]) where[m[1]] = s.replace("-uhd.plist", "");
}
const names = new Set(Object.values(FR || {}));
const out = {}; let miss = 0;
for (const n of [...names].sort()) { if (where[n]) out[n] = where[n]; else { out[n] = null; miss++; } }
if (process.argv.includes("--write")) {
  fs.mkdirSync(path.join(__dirname, "../knowledge/objects"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../knowledge/objects/sheets.json"), JSON.stringify({ _about: "GD 2.2 frame name -> the uhd sprite sheet holding it (tools/framesheets.js); null = not found in any sheet", frames: out }, null, 0).replace(/,"/g, ',\n"'));
}
const by = {}; for (const v of Object.values(out)) by[v] = (by[v] || 0) + 1;
console.log(names.size, "frames;", miss, "not found;", JSON.stringify(by));
for (const q of process.argv.slice(2).filter((a) => !a.startsWith("--"))) console.log(q, "->", where[q] || "not found");
