// node tests/signature_text.js -- the end signature's words pass the text checks on any level that has it
// (the coordinator 2026-11-30: textcover COVERED flagged older signs drawn under blocks, loosetext LOOSE flagged "with Claude"
// / "GDWorkbench" with no plate). A flat 60-block level with blocks right where the sign hangs, the quiet overlay and the stage
// sign; textcover's same-layer, COVERED and SMALL tests and loosetext's LOOSE (signature not exempt) must find nothing.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert");
const { readGdlvl, writeGdlvl } = require("../tools/io.js");
const S = require("../tools/signature.js"), TC = require("../tools/textcover.js"), LT = require("../tools/loosetext.js");
const R = readGdlvl(path.join(__dirname, "..", "levels", "gdlm_95_the_family.gdlvl"));
const v = 311.58, endX = 60 * 30, tOfX = x => x / v, xOfT = t => t * v;
const floor = []; for (let c = 0; c < 64; c++) floor.push({ id: 1, x: c * 30 + 15, y: -15, rot: 0, flipX: false, flipY: false, props: {} });
// blocks in the air at the sign's height, under it on T1 (block default): they must not cover the words
for (let c = 40; c < 64; c++) floor.push({ id: 1, x: c * 30 + 15, y: 195, rot: 0, flipX: false, flipY: false, props: {} });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sigtext-"));
for (const [name, objs] of [["overlay", S.overlay({ endX, xOfT, tOfX, secs: 5 })], ["stage", S.signature({ col: 50, floorY: 0 })]]) {
  const level = { header: S.header(R.level.header.replace(/kA13,[^,]*,?/, "")), objects: floor.concat(objs) };
  const f = path.join(tmp, name + ".gdlvl"); writeGdlvl(f, R.rec, level);
  const L = readGdlvl(f).level, texts = L.objects.filter(o => o.id === 914);
  assert.ok(texts.length >= 2, name + ": MADE BY + GDWorkbench lines");
  for (const t of texts) assert.strictEqual(String(t.props[24]), "11", name + ": words on T4");
  assert.deepStrictEqual(TC.check(L), [], name + ": a block on the words' layer");
  assert.deepStrictEqual(TC.covered(L), [], name + ": covered");
  assert.deepStrictEqual(TC.small(L), [], name + ": small on screen");
  const r = LT.check(f, { events: [] }), loose = r.issues.filter(s => s.startsWith("LOOSE"));
  assert.deepStrictEqual(loose, [], name + ": loose");
  console.log(`ok ${name}: ${texts.length} lines on T4 over a plate`);
}
console.log("all passed");
