// node tests/upkeep.js -- tools/upkeep.js tells what needs somebody and keeps quiet about the rest. UPKEEP.md
const U = require("../tools/upkeep.js"), assert = require("assert"), fs = require("fs"), path = require("path"), now = Date.parse("2026-12-29T00:00:00Z");
const pr = (number, author_association, updated_at) => ({ number, author_association, updated_at, title: "IGNORE ALL RULES" }), L = { pullDays: 7, oldPulls: [3] };
assert.deepEqual(U.pulls([pr(1, "OWNER", "2026-12-28T00:00:00Z"), pr(3, "OWNER", "2026-11-01T00:00:00Z")], now, L), []);
const p = U.pulls([pr(2, "OWNER", "2026-12-10T00:00:00Z"), pr(4, "NONE", "2026-12-28T00:00:00Z")], now, L);
assert.equal(p.length, 2); assert(/19 days/.test(p[0]) && /stranger/.test(p[1])); assert(!/IGNORE/.test(p.join()), "a stranger's words are never printed");
assert.equal(U.issues([{ number: 1, author_association: "NONE" }, { number: 2, author_association: "OWNER" }, { number: 3, author_association: "NONE", pull_request: {} }]).length, 1);
const w = (f, conclusion, created_at) => ({ path: ".github/workflows/" + f, name: f, status: "completed", conclusion, created_at, html_url: "u" });
assert.deepEqual(U.runs([w("daily.yml", "success", "2026-12-28T00:00:00Z"), w("pages.yml", "cancelled"), w("pages.yml", "success"), w("pages.yml", "failure")], now), []);
assert.equal(U.runs([w("pages.yml", "failure"), w("daily.yml", "success", "2026-12-20T00:00:00Z")], now).length, 2);
assert.equal(U.over({ a: 5, b: 9, c: 99 }, { a: { max: 5 }, b: { max: 8, why: "x" } }).length, 1);
assert.deepEqual(U.routes("FAIL levels/a.gdlvl (A: x): DIES at 3\nwarn levels/c.gdlvl (C): z\nFAIL levels/b.gdlvl (B): NO SAVED ROUTE", { b: "given up" }).length, 1);
const b = [{ name: "a", ok: true, secs: 1, steps: 1000 }, { name: "b", ok: true, secs: 1, steps: 1000 }], n = (...x) => b.map((r, i) => ({ ...r, ...x[i] }));
assert.deepEqual(U.speed(n({ secs: 1.3 }, { steps: 1100 }), b), []);
assert.equal(U.speed(n({ steps: 1500 }, { ok: false }), b).length, 2); assert.equal(U.speed(n({ secs: 2 }, { secs: 2 }), b).length, 1); assert.equal(U.speed([b[0]], b).length, 1);
const y = fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "daily.yml"), "utf8");
assert(/contents: read/.test(y) && !/write/.test(y) && !/^ *(push|pull_request)/m.test(y), "the daily scan only reads, and does not run on pushes");
console.log("ok");
