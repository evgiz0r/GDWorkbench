// node tools/routecheck.js [level.gdlvl ...] [--out f.jsonl]  -- does every committed level's saved route still clear on
//   today's physics (a physics change must not leave main with routes it breaks; the coordinator, 2026-12-12, after the slope lab)
//   Default: levels/*.gdlvl, levels/lab/*.gdlvl, examples/**/*.gdlvl. Per level, each route it has: the saved solution
//   (local/solutions, any physics) and the planned presses (<level>.planned.json / levels/<slug>.planned.json). An auto level
//   (planned {auto: true}) runs with no press. One line per level to --out (default local/routecheck/<physics commit>.jsonl)
//   as it finishes, a running summary, then the list of BROKEN ones (a route that cleared on its own physics and no longer does).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const SOL = require("./solutions.js"), PL = require("./planned.js");
const ROOT = path.join(__dirname, "..");
const a = process.argv.slice(2), oi = a.indexOf("--out");
const OUT = oi >= 0 ? a[oi + 1] : path.join(ROOT, "local/routecheck", (SOL.physicsCommit() || "now") + ".jsonl");
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.gdlvl$/.test(e.name) ? [path.join(d, e.name)] : []) : [];
let files = a.filter((x, i) => /\.gdlvl$/.test(x) && a[i - 1] !== "--out").map(f => path.resolve(f));
if (!files.length) files = [...fs.readdirSync(path.join(ROOT, "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, "levels", f)),
  ...walk(path.join(ROOT, "levels/lab")), ...walk(path.join(ROOT, "examples"))];
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, "");
const clears = (w, ev) => { const r = GD.run(w, ev), e = r.path[r.path.length - 1]; return { ok: !!(r.done || (!e.dead && e.x >= w.endX)), pct: +Math.min(100, 100 * GD.progressX(e) / w.endX).toFixed(1), why: e.why || null }; };
const sum = { levels: 0, routes: 0, clear: 0, broken: 0, none: 0 }, broken = [];
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\/g, "/");
  let row = { level: rel, routes: [] };
  try {
    const L = readGdlvl(f), lv = GD.parseLevel(L.levelStr), w = GD.makeWorld(lv.objects, lv.header);
    const sol = SOL.get(L.levelStr, true);
    if (sol && sol.ok && sol.events) row.routes.push(Object.assign({ src: "saved", physics: sol.physics || null, n: sol.events.length }, clears(w, sol.events)));
    let pe = null; try { pe = PL.plannedEvents(L.name || "", f); } catch (e) { }
    if (pe) row.routes.push(Object.assign({ src: pe.length ? "planned" : "auto", n: pe.length }, clears(w, pe)));
  } catch (e) { row.error = String(e.message || e).slice(0, 200); }
  sum.levels++; sum.routes += row.routes.length; if (!row.routes.length) sum.none++;
  row.clear = row.routes.some(r => r.ok); if (row.clear) sum.clear++;
  // broken = it has a route and none of them clears any more
  if (row.routes.length && !row.clear) { sum.broken++; broken.push(row); }
  fs.appendFileSync(OUT, JSON.stringify(row) + "\n");
  console.log(`${row.clear ? "ok    " : row.routes.length ? "BROKEN" : "none  "} ${rel}  ${row.routes.map(r => `${r.src}${r.ok ? " clears" : " dies " + r.pct + "%"}`).join(", ")}${row.error ? " ERROR " + row.error : ""}`);
}
console.log(`\n${sum.levels} levels: ${sum.clear} clear, ${sum.broken} BROKEN, ${sum.none} with no route  -> ${path.relative(ROOT, OUT)}`);
for (const b of broken) console.log(`  BROKEN ${b.level}: ${b.routes.map(r => `${r.src} dies ${r.pct}% (${r.why || "?"})`).join(", ")}`);
