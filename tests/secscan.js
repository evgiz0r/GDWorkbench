// node tests/secscan.js -- tools/secscan.js knows each kind of secret and a risky workflow, and the repo has none today. SECURITY.md
const S = require("../tools/secscan.js"), assert = require("assert"), x = (c, n) => c.repeat(n);
// put together here, so that this file holds no line the scan itself would stop at
const samples = ["sk-" + "ant-api03-" + x("a", 24), "gh" + "p_" + x("A1", 18), "AI" + "za" + x("b", 35), "AK" + "IA" + x("Q", 16), "-----BEGIN RSA PRIV" + "ATE KEY-----", "gj" + `p2: "${x("c", 12)}"`,
  "https://docs.goo" + "gle.com/spreadsheets/d/" + x("d", 30), "some.one" + "@" + "gmail.com"];
for (const s of samples) assert.equal(S.kindsIn("x " + s).length, 1, "not caught: " + s.slice(0, 8));
for (const s of ["noreply@anthropic.com", "secret: KNOWN", "docs.google.com is a site"]) assert.deepEqual(S.kindsIn(s), []);
for (const f of [".env", "a/.env.local", "CCGameManager.dat", "x/key.pem"]) assert(S.BADFILE.test(f), f);
assert(!S.BADFILE.test("tools/environment.js"));
assert.equal(S.workflow("on: pull_request_target").length, 1);
assert.equal(S.workflow("run: echo ${{ github.event.issue.title }}").length, 1);
assert.equal(S.workflow("on: push\nif: github.event_name == 'workflow_dispatch'").length, 0);
const r = S.files(); assert(r.n > 1000); assert.deepEqual(r.hits, [], "found in the repo");
console.log(`ok: every kind is caught, nothing in ${r.n} files`);
