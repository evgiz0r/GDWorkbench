// node tools/features_data.js [--out <file>]   -- the feature board's data.json (FEATURES.md)
// knowledge/features.json (the cards) + each card's intent results from knowledge/intents/ (tools/intentcheck.js) + the
// repo commit -> local/features/data.json by default. Then republish features/page.html with files {"data.json": <out>}.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, "..");
function build() {
  const F = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "features.json"), "utf8"));
  for (const f of F.features) {
    if (!f.intents) continue;
    const p = path.join(ROOT, "knowledge", "intents", path.basename(f.intents));
    try { const r = JSON.parse(fs.readFileSync(p, "utf8")); f.intentResults = { at: r.at, vibe: r.vibe, results: r.results.map(x => ({ id: x.id, say: x.say, check: x.check, pass: x.pending ? null : !!x.pass, got: x.got || x.why || "" })) }; } catch (e) {}
  }
  let commit = ""; try { commit = cp.execFileSync("git", ["log", "-1", "--format=%h %s"], { cwd: ROOT, encoding: "utf8", windowsHide: true }).trim(); } catch (e) {}
  return require("./privlinks.js").resolve(Object.assign(F, { at: new Date().toISOString(), commit }));   // "link:<key>" -> local/private_links.json
}
module.exports = { build };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf("--out"), out = i >= 0 ? a[i + 1] : path.join(ROOT, "local", "features", "data.json");
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(build(), null, 1));
  console.log("wrote " + out);
}
