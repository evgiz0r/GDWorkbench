// node tools/layoutroutes.js <random tower.gdlvl> [--shard i/n]  -- does every saved layout route (<base>.routes.json, towervariants.js)
//   still clear on today's physics? No rebuild: ~2 s a layout (GDLM 120: 243 layouts in 2 min 40 with 3 shards at once). Run it after a physics
//   change; a layout that dies means a rejoin (towervariants.js). One line per death as it happens, then "N of M clear".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), { GD, readGdlvl } = require("./io.js");
const a = process.argv.slice(2), f = a.find(x => /\.gdlvl$/.test(x)), si = a.indexOf("--shard"), [i, n] = si >= 0 ? a[si + 1].split("/").map(Number) : [0, 1];
if (!f) { console.log("usage: node tools/layoutroutes.js <random tower.gdlvl> [--shard i/n]"); process.exit(2); }
const L = readGdlvl(f).level, R = JSON.parse(fs.readFileSync(f.replace(/\.gdlvl$/, ".routes.json"), "utf8"));
const codes = Object.keys(R.routes).filter((c, k) => k % n === i); let ok = 0, done = 0;
for (const c of codes) {
  const w = GD.makeWorld(L.objects, L.header); w.itemStart = Object.fromEntries(c.split("-").map((v, k) => [R.items[k], +v]));   // a world each: the run cache does not know itemStart
  const r = GD.run(w, R.routes[c]), e = r.path[r.path.length - 1]; done++;
  if (r.done && !r.dead) ok++; else console.log(`${c} dies at ${((r.path.length - 1) / 240).toFixed(1)} s, x ${Math.round(GD.worldXY(e)[0])} (${r.why})`);
  if (done % 20 === 0) console.log(`${done} / ${codes.length}, ${ok} clear`);
}
console.log(`${ok} of ${codes.length} clear`); process.exitCode = ok === codes.length ? 0 : 1;
