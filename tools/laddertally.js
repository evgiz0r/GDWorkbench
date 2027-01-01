// node tools/laddertally.js [--of <id,...>] : how many levels of each community list are cleared in real GD (local/ladder/plays.jsonl and the run files' outcome), and which lists an id is on
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), K = path.join(ROOT, "knowledge", "levels"), J = f => require(path.join(K, f));
const seen = new Set(), G = []; for (const g of J("gauntlets.json").gauntlets) g.levels.forEach((id, i) => { if (!seen.has(+id)) { seen.add(+id); G.push([+id, `${g.name} #${i + 1}`]); } });
const LISTS = { "Top 1s": J("demonlist_top1.json").levels.filter(l => l.kind === "top1").map(l => [+l.id, l.name]), rated: J("rated_ladder.json").levels.map(l => [+l.id, l.name]),
  "demon ladder": [...fs.readFileSync(path.join(__dirname, "demonladder.js"), "utf8").matchAll(/\{ id: (\d+), name: "([^"]+)", tier/g)].map(m => [+m[1], m[2]]), gauntlets: G };
const clear = new Set(), P = path.join(ROOT, "local", "ladder", "plays.jsonl");
if (fs.existsSync(P)) for (const l of fs.readFileSync(P, "utf8").split("\n")) if (l) { const q = JSON.parse(l); if (q.outcome === "cleared") clear.add(+q.id); }
for (const D of [path.join(ROOT, "local", "ladder", "gdruns"), path.join(ROOT, "knowledge", "ladder", "gdruns")]) if (fs.existsSync(D)) for (const f of fs.readdirSync(D)) if (/^\d+\..*gz$/.test(f)) try {
  if (/"outcome":"cleared"/.test(require("zlib").gunzipSync(fs.readFileSync(path.join(D, f))).toString("utf8", 0, 600))) clear.add(+f.split(".")[0]); } catch (e) { /* a file being written */ }
for (const id of clear) if (id >= 900000000) clear.delete(id);   // our own levels, recorded under made-up ids (900000141 = GDLM 141), are not community levels
const all = new Set(); for (const [k, L] of Object.entries(LISTS)) { const c = L.filter(([id]) => clear.has(id)); c.forEach(([id]) => all.add(id)); console.log(`${k}: ${c.length} of ${L.length}`); }
console.log(`on the lists: ${all.size}; cleared in all: ${clear.size}`);
const i = process.argv.indexOf("--of"); if (i > 0) for (const id of process.argv[i + 1].split(",")) console.log(id, clear.has(+id) ? "cleared" : "open", Object.entries(LISTS).flatMap(([k, L]) => L.filter(q => q[0] === +id).map(q => `${k} (${q[1]})`)).join(", ") || "on no list");
