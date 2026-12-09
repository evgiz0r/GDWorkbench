// node tools/mechanics.js [<id> ...] [--list rated|top1|ladder] [--json]   -- which gameplay mechanics a set of levels uses
//   that the sim does NOT model yet, so the next solver work goes where the most levels need it (Evgeni 2026-12-08: "solve
//   some more levels on the cloud, slowly increasing the difficulty or covering more stuff"). Per level (local/community/
//   <id>.gdlvl): every unmodelled gameplay trigger id (tools/wallwhy.js GAMEPLAY minus MODELLED; camera / colour / sound
//   ones left out) with its count; then a table over the set: id, name, how many levels use it, objects, and the ladder
//   rungs that use it. Light: parsing only, no solve, no heavy slot. Other people's levels stay in local/.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const { readGdlvl } = require("./io.js");
const { MODELLED, GAMEPLAY } = require("./wallwhy.js");
const CAMERA_ONLY = new Set([1520, 1934, 2062, 3029, 1913, 1916, 2903, 3609, 3602, 3606, 3612]);
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

function census(id) {
  const s = readGdlvl(path.join(ROOT, "local", "community", id + ".gdlvl")).levelStr, cnt = {};
  for (const m of s.matchAll(/(?:^|;)1,(\d+),/g)) {
    const n = +m[1];
    if (GAMEPLAY[n] && !MODELLED.has(n) && !CAMERA_ONLY.has(n)) cnt[n] = (cnt[n] || 0) + 1;
  }
  // unmodelled KEYS on modelled triggers: a spawn trigger's remap (1268 key 442 "old.new" pairs: the spawned triggers act on
  // the new groups; lib/physics.js spawns them unmapped; oSiriS, rated ladder run 8)
  for (const o of s.split(";")) if (/^1,1268,/.test(o) && /,442,/.test(o)) cnt["1268r"] = (cnt["1268r"] || 0) + 1;
  return cnt;
}
function listIds(name) {
  if (name === "rated") return require("../knowledge/levels/rated_ladder.json").levels.map(l => ({ id: l.id, name: l.name, tier: l.tier }));
  if (name === "top1") return require("../knowledge/levels/demonlist_top1.json").levels.filter(l => l.kind === "top1" && l.onServer !== false).reverse().map(l => ({ id: l.id, name: l.name, tier: "top1" }));
  return [];
}
if (require.main === module) {
  const ids = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(id => ({ id: +id, name: "", tier: "" }));
  const set = ids.length ? ids : listIds(arg("--list", "rated"));
  const by = {}, rows = [];
  for (const l of set) {
    if (!fs.existsSync(path.join(ROOT, "local", "community", l.id + ".gdlvl"))) continue;
    const c = census(l.id); rows.push({ ...l, unmodelled: c });
    for (const k in c) { by[k] = by[k] || { id: k === "1268r" ? k : +k, name: k === "1268r" ? "spawn remap (1268 key 442)" : GAMEPLAY[k], levels: 0, objects: 0, who: [] }; by[k].levels++; by[k].objects += c[k]; by[k].who.push(l.name || l.id); }
  }
  if (process.argv.includes("--json")) { console.log(JSON.stringify({ rows, by: Object.values(by) })); process.exit(0); }
  console.log(`${rows.length} levels; ${rows.filter(r => !Object.keys(r.unmodelled).length).length} use no unmodelled gameplay trigger\n`);
  console.log("| id | trigger | levels | objects | e.g. |\n|---|---|---|---|---|");
  for (const b of Object.values(by).sort((a, b) => b.levels - a.levels))
    console.log(`| ${b.id} | ${b.name} | ${b.levels} | ${b.objects} | ${b.who.slice(0, 4).join(", ")} |`);
}
module.exports = { census };
