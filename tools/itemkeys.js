// node [--max-old-space-size=3000] tools/itemkeys.js [dir | file.gdlvl ...] [--ids 1812,3619,...] [--json out.json]
// Read-only key census of GD 2.2's item / death / checkpoint objects (the parts of a "lives + checkpoints" system, LIVES.md):
// on death 1812, count 1611, instant count 1811, pickup 1817, counter label 1615, item edit 3619, item compare 3620,
// persistent item 3641, reset 3618, end 3600, checkpoint 2063, collectible items 1275 / 1587-1589 / 1598. Per id: levels,
// objects, every key with its count and most common values, and how it fires (x / touch 11 / spawned 62). Default input:
// local/community/*.gdlvl. Numbers only (prints, never writes level data). Results: LIVES.md "What levels use".
const fs = require("fs"), path = require("path");
const io = require("./io.js");
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const IDS = arg("--ids", "1812,1611,1811,1817,1615,3619,3620,3641,3618,3600,2063,1275,1587,1588,1589,1598").split(",").map(Number);
const NAME = { 1812: "on death", 1611: "count", 1811: "instant count", 1817: "pickup", 1615: "counter", 3619: "item edit",
  3620: "item compare", 3641: "persistent item", 3618: "reset", 3600: "end", 2063: "checkpoint", 1275: "key item", 1587: "item 1587",
  1588: "item 1588", 1589: "item 1589", 1598: "item 1598" };
let inputs = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!inputs.length) inputs = [path.join(__dirname, "..", "local", "community")];
const files = [];
for (const p of inputs) {
  if (fs.statSync(p).isDirectory()) for (const f of fs.readdirSync(p)) { if (f.endsWith(".gdlvl")) files.push(path.join(p, f)); }
  else files.push(p);
}
const out = {}; for (const id of IDS) out[id] = { levels: 0, objects: 0, keys: {}, fired: {} };
const how = (o) => o.props["62"] === "1" ? "spawn" : o.props["11"] === "1" ? "touch" : "x";
let scanned = 0, platformer = 0;
for (const f of files) {
  let L; try { L = io.readGdlvl(f).level; } catch (e) { continue; }
  scanned++;
  if (/(^|,)kA22,1(,|$)/.test(typeof L.header === "string" ? L.header : "")) platformer++;
  for (const id of IDS) {
    const os = L.objects.filter((o) => o.id === id);
    if (!os.length) continue;
    const r = out[id]; r.levels++; r.objects += os.length;
    for (const o of os) {
      r.fired[how(o)] = (r.fired[how(o)] || 0) + 1;
      for (const [k, v] of Object.entries(o.props || {})) {
        if (k === "1" || k === "2" || k === "3") continue;
        const e = r.keys[k] || (r.keys[k] = { n: 0, vals: {} }); e.n++; e.vals[v] = (e.vals[v] || 0) + 1;
      }
    }
  }
}
console.log(`scanned ${scanned} levels (${platformer} platformer)`);
for (const id of IDS) {
  const r = out[id]; if (!r.objects) { console.log(`\n${id} ${NAME[id] || ""}: none`); continue; }
  console.log(`\n${id} ${NAME[id] || ""}: ${r.objects} objects in ${r.levels} levels; fired ${Object.entries(r.fired).map(([k, v]) => k + " " + v).join(", ")}`);
  const ks = Object.entries(r.keys).sort((a, b) => b[1].n - a[1].n);
  for (const [k, e] of ks) {
    const vals = Object.entries(e.vals).sort((a, b) => b[1] - a[1]);
    console.log(`  ${k.padStart(4)}  n ${String(e.n).padStart(5)}  ${vals.length} values: ${vals.slice(0, 6).map(([v, n]) => `${String(v).slice(0, 14)} (${n})`).join(", ")}`);
  }
}
const j = arg("--json"); if (j) fs.writeFileSync(j, JSON.stringify(out, null, 1));
