// node tests/gaps.js -- tools/gaps.js: every gap has a goal or says it has no measure, every measure feeds a listed gap, his cases name
// listed gaps, the ranking puts a worse and a more often named gap higher and closes one under its goal, GAPS.md has its table.
const assert = require("assert"), fs = require("fs"), path = require("path"), G = require("../tools/gaps.js"), R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const gaps = JSON.parse(R("knowledge/gaps/gaps.json")), cases = JSON.parse(R("knowledge/gaps/cases.json")), ids = gaps.map(g => g.id);
assert.strictEqual(new Set(ids).size, ids.length);
for (const g of gaps) assert(g.title && g.words && g.said > 0 && (g.unit === null || typeof g.goal === "number"), g.id);
for (const [k, m] of Object.entries(G.MEASURES)) for (const g of m.gaps) assert(ids.includes(g), `${k} measures ${g}, which is not in gaps.json`);
for (const c of cases) for (const g of c.gaps) assert(ids.includes(g), `case ${c.t}: ${g}`);
const mk = (id, said, goal, x) => ({ id, said, goal, unit: "rate", area: "gameplay", title: id, words: id, ...x }), rd = v => ({ level: "a", at: "2026-01-01T00:00:00Z", values: v });
const L = G.rank([mk("a", 1, 1), mk("b", 4, 1), mk("c", 9, 1), mk("d", 4, 0.8, { better: "more" })], [rd({ a: 2, b: 5, c: 3, d: 0.9 }), rd({ a: 2, b: 2, c: 1, d: 0.9 })]);
assert.deepStrictEqual(L.map(g => g.id).slice(0, 2), ["b", "a"]); assert(L.find(g => g.id === "c").closed && L.find(g => g.id === "d").closed); assert(/open, better/.test(G.table(L)));
assert(G.judge({ t: 10, gaps: ["x"] }, { dur: 100, spots: [{ gap: "x", t: 11 }] }).hit && !G.judge({ t: 10, gaps: ["x"] }, { dur: 100, spots: [{ gap: "x", t: 13 }, { gap: "y", t: 10 }] }).hit);
{ const m = G.moments([{ gap: "x", t: 10, bad: 0.5 }, { gap: "y", t: 11, bad: 0.4 }, { gap: "x", t: 10.5, bad: 0.4 }, { gap: "z", t: 40, bad: 0.6 }, { gap: "w", t: 80 }, { gap: "dull", t: 5, bad: 1 }], 2);   // two kinds at one moment beat one worse kind alone
  assert.deepStrictEqual(m.map(q => [q.t, q.bad, q.spots.length]), [[10, 0.7, 2], [40, 0.6, 1]]); }
assert(/<!-- ranked -->[\s\S]*\| # \| area[\s\S]*<!-- \/ranked -->/.test(R("GAPS.md")));
console.log("ok gaps");
