// node tools/ladderopen.js [--min 0] : the community ladder's levels that were played in real GD and are not cleared yet, furthest first: how far GD got (deaths in local/ladder/logs, by x against the level's
// end), which play, and the lists each is on. PC only (the logs are local)
"use strict";
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), ROOT = path.join(__dirname, ".."), LOGS = path.join(ROOT, "local", "ladder", "logs"), K = f => require(path.join(ROOT, "knowledge", "levels", f));
const tail = (f, n) => { const h = fs.openSync(f, "r"), s = fs.fstatSync(h).size, b = Buffer.alloc(Math.min(n, s)); fs.readSync(h, b, 0, b.length, s - b.length); fs.closeSync(h); return b.toString("utf8"); };
const best = new Map(), i = process.argv.indexOf("--min"), min = i > 0 ? +process.argv[i + 1] : 0;
for (const f of fs.readdirSync(LOGS)) { const m = /^(\d+)\.(.+)\.jsonl$/.exec(f); if (!m) continue; const t = tail(path.join(LOGS, f), 6000), d = [...t.matchAll(/\{"t":"death"[^\n]*\}/g)].pop(); if (!d) continue; let q; try { q = JSON.parse(d[0]); } catch (e) { continue; }
  if (!best.has(m[1]) || best.get(m[1]).x < q.x) best.set(m[1], { x: q.x, n: q.n, play: m[2] }); }
const out = require("child_process").execFileSync(process.execPath, [path.join(__dirname, "laddertally.js"), "--of", [...best.keys()].join(",")], { encoding: "utf8", windowsHide: true }).split("\n");
const rows = []; for (const l of out) { const m = /^(\d+) open ?(.*)$/.exec(l); if (!m) continue; const b = best.get(m[1]); let end = 0; try { const L = readGdlvl(path.join(ROOT, "local", "community", m[1] + ".gdlvl")).level; end = GD.makeWorld(L.objects, L.header).endX; } catch (e) { /* not on this PC */ }
  rows.push({ id: m[1], pct: end ? b.x / end * 100 : NaN, n: b.n, play: b.play, on: m[2] }); }
rows.sort((a, b) => b.pct - a.pct); for (const r of rows) if (!(r.pct < min)) console.log(`${r.pct.toFixed(1)} %  ${r.id}.${r.play}  tick ${r.n}  ${r.on}`);
console.log(rows.length + " played and open");
