// node tools/gdruns_cmp.js <old.txt> <new.txt>   two outputs of tools/gdruns.js (--ladder) side by side: how many plays end as in the
//   real game (same ending, within 2 ticks), how many never part, and every play that got better or worse between the two
const fs = require("fs");
const read = f => new Map(fs.readFileSync(f, "utf8").split("\n").map(l => /^(\S+)\s+game (\w+)(?: (\d+))?, sim (?:dies (\d+)|(clears)); (?:(\d+) partings, first at tick (\d+)|no parting)/.exec(l)).filter(Boolean).map(m => {
  const gd = m[2] === "died" ? +m[3] : Infinity, sim = m[4] ? +m[4] : Infinity;
  return [m[1], { gd, sim, same: gd === sim || Math.abs(gd - sim) <= 2, parts: +(m[6] || 0), first: m[7] ? +m[7] : Infinity }]; }));
const [A, B] = process.argv.slice(2, 4).map(read), n = (M, f) => [...M.values()].filter(f).length, t = v => v === Infinity ? "clear" : v, p = v => v === Infinity ? "never" : v;
for (const [k, M] of [["old", A], ["new", B]]) console.log(`${k}: ${M.size} plays, same ending ${n(M, r => r.same)}, never part ${n(M, r => r.first === Infinity)}`);
for (const [id, b] of B) { const a = A.get(id); if (!a) { console.log(`only in new: ${id}`); continue; }
  const d = (b.same - a.same) || Math.sign((b.first === a.first ? 0 : b.first - a.first)); if (!d && a.sim === b.sim) continue;
  console.log(`${d > 0 ? "better" : d < 0 ? "WORSE " : "moved "} ${id}  game ${t(b.gd)}  sim ${t(a.sim)} -> ${t(b.sim)}  first parting ${p(a.first)} -> ${p(b.first)}`); }
