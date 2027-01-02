// node tools/ladderlab/clearcounts.js <level id> ... : what a cleared ladder level took: GD plays up to the clear, the time of the first play and of the clear, and the search minutes.
// Plays come from local/ladder/plays.jsonl, their times from "at" there or else the log file's date; minutes from local/timings.jsonl (a minimum: only jobs logged there with the level's id).
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..", "..");
const rows = f => { f = path.join(ROOT, f); return fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []; };
const utc = d => d ? new Date(d).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "unknown";
const main = require.main === module, ids = main ? process.argv.slice(2).filter(a => /^\d+$/.test(a)) : []; if (main && !ids.length) { console.log("usage: node tools/ladderlab/clearcounts.js <level id> ..."); process.exit(1); }
const P = rows("local/ladder/plays.jsonl"), T = rows("local/timings.jsonl");
for (const id of ids) {
  const when = p => { if (p.at) return +new Date(p.at); const f = path.join(ROOT, "local/ladder/logs", `${id}.${p.route}.jsonl`); return fs.existsSync(f) ? +fs.statSync(f).mtime : null; };
  const L = P.filter(p => String(p.id) === id).map(p => ({ ...p, when: when(p) })).sort((a, b) => (a.when || 0) - (b.when || 0)), k = L.findIndex(p => p.outcome === "cleared");
  const undated = L.filter(p => !p.when).length, first = L.find(p => p.when);
  console.log(`${id} ${(L[0] || {}).name || ""}: ${k < 0 ? L.length + " GD plays, no clear" : k + 1 + " GD plays up to the clear"}${undated ? ` (${undated} without a time)` : ""}; first ${utc(first && first.when)}${k < 0 ? "" : `; clear ${utc(L[k].when)} (${L[k].route})`}`);
  const by = {}; let all = 0;
  for (const t of T) { if (!new RegExp(`(^|\\D)${id}(\\D|$)`).test((t.cmd || "") + " " + (t.level || ""))) continue; const b = by[t.tool] = by[t.tool] || [0, 0]; b[0]++; b[1] += (t.secs || 0) / 60; all += (t.secs || 0) / 60; }
  console.log(`  logged jobs at least ${all.toFixed(0)} min: ${Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).map(([n, b]) => `${n} ${b[1].toFixed(0)} min (${b[0]})`).join(", ") || "none"}`);
}
// for other tools: { name, plays: GD plays up to the clear, searchMin: logged minutes (a minimum; null when nothing was logged) }
exports.counts = id => {
  const at = p => p.at ? +new Date(p.at) : (f => fs.existsSync(f) ? +fs.statSync(f).mtime : 0)(path.join(ROOT, "local/ladder/logs", `${id}.${p.route}.jsonl`)), is = new RegExp(`(^|\\D)${id}(\\D|$)`);
  const L = P.filter(p => String(p.id) === String(id)).sort((a, b) => at(a) - at(b)), k = L.findIndex(p => p.outcome === "cleared"), J = T.filter(t => is.test((t.cmd || "") + " " + (t.level || "")));
  return { name: (L.find(p => p.name) || {}).name || null, plays: k < 0 ? null : k + 1, searchMin: J.length ? Math.round(J.reduce((a, t) => a + (t.secs || 0) / 60, 0)) : null };
};
