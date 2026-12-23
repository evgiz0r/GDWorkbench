// node tests/fresheyes.js -- tools/fresheyes.js: a reviewer's lines are read (and only those), the score counts complaints within 2 s and
// what luck would give, and the trial of 2026-12-23 still scores what GAPS.md says.
const assert = require("assert"), fs = require("fs"), path = require("path"), cp = require("child_process"), F = require("../tools/fresheyes.js"), ROOT = path.join(__dirname, "..");
assert.deepStrictEqual(F.parse("Here you go:\n12.3 | trap | dies on the block\n\nnot a line\n4 | dull | nothing to do\n").map(m => [m.t, m.kind, m.text]), [[12.3, "trap", "dies on the block"], [4, "dull", "nothing to do"]]);
const r = F.hits([{ t: 10 }], [{ t: 11.9 }, { t: 12.1 }, { t: 50 }], 100); assert.strictEqual(r.hit, 1); assert(Math.abs(r.luck - 3 * 0.04) < 0.01, "luck " + r.luck);
assert.strictEqual(F.nameOf("levels/x/a_level.gdlvl"), "a_level"); assert.strictEqual(F.nameOf("levels/gdlm_1_a/20261223T121236__me.json.gz"), "gdlm_1_a_20261223T121236");
const out = cp.execFileSync(process.execPath, [path.join(ROOT, "tools/fresheyes.js"), "score", path.join(ROOT, "knowledge/fresheyes/trial_20261223")], { encoding: "utf8", windowsHide: true });
assert(/kept aside \| one per 10 s \| a\s+\d+ of \d+/.test(out) && !/\d+\.\d s/.test(out), "the score prints totals only");
assert(/fresheyes/.test(fs.readFileSync(path.join(ROOT, "GAPS.md"), "utf8")));
console.log("ok fresheyes");
