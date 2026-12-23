// node tests/rules_parallel.js [level.gdlvl] -- tools/rules.js three ways on one level: on one core, on several, and on a stretch
// (--from / --to). Several cores find the same as one; no rule changes the level the others read; a stretch finds what the whole
// level's findings have there (rules that compare with the whole level's own median or count are judged on the stretch alone: SHARE).
// ~1 min, heavy (takes the heavy-job lock).
require("../tools/heavy.js").claim();
const path = require("path"), { GD, ONE, readGdlvl } = require("../tools/io.js"), R = require("../tools/rules.js"), S = require("../tools/solutions.js");
const FILE = process.argv[2] || path.join(__dirname, "..", "levels", "gdlm_80_hellgate_chase.gdlvl");
const SHARE = new Set(["empty views", "blockers", "text"]);
let failed = 0; const ok = (name, bad, note) => { if (bad.length) failed++; console.log(`${bad.length ? "FAIL" : "ok  "} ${name}${note ? " (" + note + ")" : ""}${bad.length ? ": " + bad.slice(0, 5).join(" | ") : ""}`); };
const differ = (a, b, skip = new Set()) => Object.keys({ ...a, ...b }).filter(k => !skip.has(k) && JSON.stringify(a[k] || []) !== JSON.stringify(b[k] || []));

const one = R.rulesOf(FILE, { jobs: 1 }), L = ONE.level, now = GD.serializeLevel(L.level);
ONE.on = false; const fresh = readGdlvl(FILE);
ok("the shared level is as it was read", now === GD.serializeLevel(fresh.level) ? [] : ["a rule changed it"]);
const many = R.rulesOf(FILE, { jobs: 3 }), count = r => Object.values(r).flat().length;
ok("several cores find what one finds", differ(one.rules, many.rules), `${Object.keys(one.rules).length} rules, ${count(one.rules)} spots`);

const sol = S.clearing(readGdlvl(FILE), FILE), p = GD.run(GD.makeWorld(fresh.level.objects, fresh.level.header), sol.events.filter(e => typeof e === "object")).path;
const at = s => GD.worldXY(p[Math.max(0, Math.min(p.length - 1, Math.round(s * 240)))])[0] / 30, end = at(1e9);
for (const [a, b] of [[0.3, 0.45], [0.7, 0.9]].map(q => q.map(v => Math.round(v * end)))) {
  const part = R.rulesOf(FILE, { ranges: [[a, b]], jobs: 3 }), want = {};
  for (const [k, v] of Object.entries(one.rules)) want[k] = v.filter(q => { const w = R.placesOf(q, at); return w && w.some(([x, y]) => x <= b && y >= a); });
  ok(`blocks ${a}-${b}: the whole level's findings there`, differ(want, part.rules, SHARE), `${count(want)} spots`);
}
process.exit(failed ? 1 : 0);
