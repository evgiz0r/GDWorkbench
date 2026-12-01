#!/usr/bin/env node
// Usage: node tools/genissues.js [rank]            -- what the generator gets wrong most, play-test issues + thrown seeds
//        node tools/genissues.js add '<json>'      -- one play-test issue (fields below); prints its id
//        node tools/genissues.js fixed <id> <generator|deco|joins|make|check|patch> "how"
//        node tools/genissues.js write             -- the ranked list into GENERATOR_ISSUES.md (between its RANK marks)
// Evgeni 2026-12-01: "we need to store all those issues and come back to the generator" -- "same for throwing things due to
// quality". Two committed logs (merge=union), read together:
//   knowledge/genissues/issues.jsonl  -- every issue he finds playing a level: {id, at, level, where, seen (his words), cause,
//      rule, family, source (generator | joins | deco | make | fixer), fixedAt (generator | joins | deco | make = fixed where it
//      is made; check | patch = only caught or bolted on afterwards; open), check (the tool that catches it)}
//   knowledge/genissues/rejects.jsonl -- every seed typebuild scored down, every reroll, every patch (tools/genreject.js record)
// rank: families by weight -- an issue fixed at the source counts 1, caught by a check only 2, patched 3, open 4 (it comes
// back); each reject reason by its share of seeds and each patch / reroll reason by count. The top rows are the next
// generator work. Test: node tests/genissues.js.
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const ISSUES = path.join(ROOT, "knowledge", "genissues", "issues.jsonl"), MD = path.join(ROOT, "GENERATOR_ISSUES.md");
const W = { generator: 1, joins: 1, deco: 1, make: 1, check: 2, patch: 3, open: 4 };
function issues(file = ISSUES) {
  const byId = new Map();   // a later line with the same id updates it (fixed ...)
  if (fs.existsSync(file)) for (const l of fs.readFileSync(file, "utf8").split("\n")) { if (!l.trim()) continue; try { const q = JSON.parse(l); byId.set(q.id, Object.assign(byId.get(q.id) || {}, q)); } catch (e) {} }
  return [...byId.values()];
}
function add(q, file = ISSUES) {
  // ids carry a random tail (2026-12-01: several threads adding at once gave three g011 / two g012 after union merges)
  const all = issues(file), top = Math.max(0, ...all.map(x => +(String(x.id).match(/^g(\d+)/) || [0, 0])[1])), id = q.id || "g" + String(top + 1).padStart(3, "0") + "-" + Math.random().toString(36).slice(2, 5);
  const row = Object.assign({ id, at: new Date().toISOString().slice(0, 10), fixedAt: "open" }, q, { id });
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.appendFileSync(file, JSON.stringify(row) + "\n"); return row;
}
function rank(iss = issues(), rejRows = null) {
  const GR = require("./genreject.js"), rows = rejRows || GR.load([GR.COMMITTED]), out = [];
  const fam = {}; for (const q of iss) { const f = fam[q.family || q.id] = fam[q.family || q.id] || { family: q.family || q.id, n: 0, w: 0, open: 0, ids: [], levels: new Set() };
    f.n++; f.w += W[q.fixedAt] || 4; if (!W[q.fixedAt] || W[q.fixedAt] > 1) f.open++; f.ids.push(q.id); if (q.level) f.levels.add(q.level); }
  for (const f of Object.values(fam)) out.push({ kind: "play-test", what: f.family, score: f.w, detail: `${f.n} report(s) (${f.ids.join(", ")}), ${f.open} not fixed at the source; ${[...f.levels].join(", ")}` });
  const T = GR.tally(rows), seeds = Object.values(T).reduce((x, t) => x + t.seeds, 0), terms = {};
  for (const [type, t] of Object.entries(T)) for (const [k, v] of Object.entries(t.terms)) { const e = terms[k] = terms[k] || { n: 0, types: {} }; e.n += v; e.types[type] = v; }
  // a reason that hits a share s of all seeds scores 10 s (every seed it hits is a generation thrown or scored down)
  for (const [k, e] of Object.entries(terms)) out.push({ kind: "thrown", what: k, score: +(10 * e.n / Math.max(1, seeds)).toFixed(1),
    detail: `${Math.round(100 * e.n / Math.max(1, seeds))}% of ${seeds} seeds; ` + Object.entries(e.types).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, v]) => `${t} ${Math.round(100 * v / T[t].seeds)}%`).join(", ") });
  for (const [k, e] of Object.entries(GR.events(rows))) out.push({ kind: k.split(":")[0], what: k.replace(/^[a-z]+: /, ""), score: +(Math.min(10, e.sum / 2)).toFixed(1),
    detail: `${e.n} time(s), ${e.sum} in all; ` + Object.entries(e.types).sort((a, b) => b[1] - a[1]).map(([t, v]) => `${t} ${v}`).join(", ") });
  return out.sort((a, b) => b.score - a.score);
}
const lines = R => R.map((r, i) => `${String(i + 1).padStart(2)}. [${r.kind}] ${r.what} -- ${r.score}: ${r.detail}`);
module.exports = { issues, add, rank, ISSUES, W };
if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0] || "rank";
  if (cmd === "add") { const r = add(JSON.parse(a[1])); console.log("added " + r.id); }
  else if (cmd === "fixed") { const q = issues().find(x => x.id === a[1]); if (!q) { console.log("no issue " + a[1]); process.exit(1); }
    fs.appendFileSync(ISSUES, JSON.stringify({ id: a[1], fixedAt: a[2], fix: a[3] || q.fix, fixedOn: new Date().toISOString().slice(0, 10) }) + "\n"); console.log(a[1] + " -> " + a[2]); }
  else if (cmd === "write") { const md = fs.readFileSync(MD, "utf8"), body = "```\n" + lines(rank()).join("\n") + "\n```\n(" + new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC, `node tools/genissues.js write`)\n";
    fs.writeFileSync(MD, md.replace(/(<!-- RANK -->\n)[\s\S]*?(<!-- \/RANK -->)/, `$1${body}$2`)); console.log("GENERATOR_ISSUES.md: ranked list written"); }
  else console.log(lines(rank()).join("\n"));
}
