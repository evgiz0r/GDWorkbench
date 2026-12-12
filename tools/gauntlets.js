// node tools/gauntlets.js [--fetch-levels]
//   Every Gauntlet from GD's own server (getGJGauntlets21.php, the request the game's Gauntlets page makes; both the classic
//   list and special=1, the 2.2 ones), oldest first (gauntlet id ascending), each with its 5 level ids in the game's order ->
//   knowledge/levels/gauntlets.json (numbers and names only). --fetch-levels: every level into local/community/ by
//   tools/fetch_level.js (one request every 2 s; other people's levels stay local). Then
//   `node tools/demonladder.js --list gauntlets` solves them (Evgeni 2026-12-12: "lets try to solve all guantlets from the
//   oldest to newest"). Names: the game shows them from its own table by id; the ones we know are below, others "Gauntlet N".
const fs = require("fs"), path = require("path"), http = require("http"), qs = require("querystring");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "knowledge", "levels", "gauntlets.json");
const NAMES = { 1: "Fire", 2: "Ice", 3: "Poison", 4: "Shadow", 5: "Lava", 6: "Bonus", 7: "Chaos", 8: "Demon", 9: "Time", 10: "Crystal",
  11: "Magic", 12: "Spike", 13: "Monster", 14: "Doom", 15: "Death", 16: "Forest", 17: "Rune", 18: "Force", 19: "Spooky", 20: "Dragon",
  21: "Water", 22: "Haunted", 23: "Acid", 24: "Witch", 25: "Power", 26: "Potion", 27: "Snake", 28: "Toxic", 29: "Halloween",
  30: "Treasure", 31: "Ghost", 32: "Spider", 33: "Gem", 34: "Inferno", 35: "Portal", 36: "Strange", 37: "Fantasy", 38: "Christmas",
  39: "Surprise", 40: "Mystery", 41: "Cursed", 42: "Cyborg", 43: "Castle", 44: "Grave", 45: "Temple", 46: "World", 47: "Galaxy",
  48: "Universe", 49: "Discord", 50: "Split", 51: "NCS I", 52: "NCS II" };

function post(special) {
  const body = qs.stringify(Object.assign({ secret: "Wmfd2893gb7", gameVersion: 22, binaryVersion: 42 }, special ? { special: 1 } : {}));
  return new Promise((res, rej) => {
    const req = http.request({ host: "www.boomlings.com", path: "/database/getGJGauntlets21.php", method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body), "User-Agent": "" }, timeout: 30000 },
      r => { let d = ""; r.setEncoding("latin1"); r.on("data", c => d += c); r.on("end", () => res(d)); });
    req.on("error", rej); req.on("timeout", () => req.destroy(new Error("timeout"))); req.end(body);
  });
}
// "1:<id>:3:<l1>,<l2>,...|1:...#hash"
function parse(resp) {
  const out = [];
  for (const g of resp.split("#")[0].split("|")) { const p = g.split(":"), kv = {}; for (let i = 0; i + 1 < p.length; i += 2) kv[p[i]] = p[i + 1];
    if (kv[1] && kv[3]) out.push({ id: +kv[1], name: NAMES[+kv[1]] || "Gauntlet " + kv[1], levels: kv[3].split(",").map(Number) }); }
  return out;
}
async function main() {
  const all = new Map();
  for (const sp of [false, true]) { const r = await post(sp); if (r.trim() === "-1") { console.log(`server: -1 (special ${sp})`); continue; }
    for (const g of parse(r)) all.set(g.id, g); await new Promise(z => setTimeout(z, 2000)); }
  const list = [...all.values()].sort((a, b) => a.id - b.id);
  if (!list.length) { console.log("no gauntlets returned"); process.exit(1); }
  fs.writeFileSync(OUT, JSON.stringify({ source: "boomlings getGJGauntlets21.php (classic + special=1)", fetched: new Date().toISOString().slice(0, 10),
    note: "oldest first (gauntlet id); levels in the game's order. Names: from memory of the game's table, UNVERIFIED (only the ids and levels come from the server).", gauntlets: list }, null, 1) + "\n");
  console.log(`${list.length} gauntlets, ${list.reduce((a, g) => a + g.levels.length, 0)} levels -> ${path.relative(ROOT, OUT)}`);
  for (const g of list) console.log(`  ${g.id} ${g.name}: ${g.levels.join(", ")}`);
  if (process.argv.includes("--fetch-levels")) {
    const { fetchOne } = require("./fetch_level.js");
    for (const g of list) for (const id of g.levels) {
      try { const r = await fetchOne(id, path.join(ROOT, "local", "community")); console.log(`${g.name} ${id}: ${r.skipped ? "had it" : r.name || "ok"}`); if (!r.skipped) await new Promise(z => setTimeout(z, 2000)); }
      catch (e) { console.log(`${g.name} ${id}: FAILED ${e.message}`); await new Promise(z => setTimeout(z, 2000)); }
    }
  }
}
if (require.main === module) main();
module.exports = { parse, NAMES };
