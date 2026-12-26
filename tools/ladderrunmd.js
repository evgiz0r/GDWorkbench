// node tools/ladderrunmd.js run15 part15 [--out knowledge/ladder/run15.md] [--dry]   (PC only: reads local/ladder/)
//   One line per real-game play of those routes (local/ladder/plays.jsonl, written by tools/ladderplay.js): id, name, how GD ended (% and
//   tick), how the simulation ends, where the two first part. Copies the plays (inputs and our logged player positions, no level data) to
//   knowledge/ladder/gdruns/ so a cloud session can read them. Run it after every batch of plays, then commit both.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), LAD = path.join(ROOT, "local", "ladder"), K = path.join(ROOT, "knowledge", "ladder");
const A = process.argv.slice(2), dry = A.includes("--dry"), oi = A.indexOf("--out"), routes = A.filter((a, i) => /^\w+$/.test(a) && !(oi >= 0 && i === oi + 1));
if (!routes.length) { console.log("usage: node tools/ladderrunmd.js <route ...> [--out file.md] [--dry]"); process.exit(1); }
const OUT = path.resolve(ROOT, oi >= 0 ? A[oi + 1] : `knowledge/ladder/${routes[0]}.md`);

const all = fs.readFileSync(path.join(LAD, "plays.jsonl"), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
const line = r => {
  const cleared = r.outcome === "cleared", simClears = r.sim === "clears", simT = simClears ? null : +r.sim.split(" ")[1];
  const same = cleared === simClears && (cleared || Math.abs(simT - r.tick) <= 2);
  const f = r.first ? `tick ${r.first.t}, ${r.first.mode}, ${r.first.dx}, ${r.first.dy}` : "none";
  return `| ${r.id} | ${(r.name || "").replace(/\|/g, "/")} | ${cleared ? `cleared, tick ${r.tick}` : `died ${r.pct} %, tick ${r.tick}`} | ${simClears ? "clears" : "dies, tick " + simT} | ${f} | ${same ? "yes" : "NO"} |`;
};
let md = `# Community levels played in real GD: ${routes.join(", ")}\n\nWritten by \`tools/ladderrunmd.js\`. The plays, tick by tick: \`gdruns/<id>.<route>.tsv.gz\`. dx, dy = simulation minus game, in units.\nSame ending = both clear, or both die within 2 ticks. A gap that grows slowly is not a parting (\`tools/gdruns.js\` calls it a drift).\n`;
let copied = 0;
for (const route of routes) {
  const last = new Map(all.filter(r => r.route === route).map(r => [r.id, r])), rows = [...last.values()], n = rows.filter(r => r.outcome === "cleared").length;
  md += `\n## ${route}: ${rows.length} plays, ${n} cleared in GD, ${rows.length - n} died\n\n| id | name | GD | simulation | first parting (mode, dx, dy) | same ending |\n|---|---|---|---|---|---|\n${rows.map(line).join("\n")}\n`;
  for (const r of rows) {
    const f = `${r.id}.${route}.tsv.gz`, from = path.join(LAD, "gdruns", f), to = path.join(K, "gdruns", f);
    if (!fs.existsSync(from)) { console.log("no play file: " + f); continue; }
    if (!dry && !(fs.existsSync(to) && fs.readFileSync(from).equals(fs.readFileSync(to)))) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); copied++; }
  }
  console.log(`${route}: ${rows.length} plays, ${n} cleared`);
}
if (dry) console.log(md); else { fs.writeFileSync(OUT, md); console.log(`${path.relative(ROOT, OUT)} written, ${copied} plays copied`); }
