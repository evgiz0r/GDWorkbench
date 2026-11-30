// node tests/holdstart.js -- tools/holdstart.js: a lock to player y fired with the player mid-jump is caught; one fired at the
// level start (HouseAdventure after the 2026-11-30 fix) is not
"use strict";
const assert = require("assert"), path = require("path"), fs = require("fs"), os = require("os");
const HS = require("../tools/holdstart.js"), { GD, readGdlvl, writeGdlvl } = require("../tools/io.js");
const K = require("../tools/scenekit.js"), FX = require("../tools/effects.js");
const R = readGdlvl(path.join(__dirname, "..", "levels", "gdlm_90_cat_and_tv.gdlvl"));
// a flat run: ground blocks, a drawn group locked to the player's y at x 374 (1.2 s in)
function level(lockX) {
  const objs = [];
  for (let x = 15; x < 3000; x += 30) objs.push(K.obj(1, x, -15, {}));
  objs.push(K.obj(211, 600, 200, { groups: [77] }));
  objs.push(FX.T.lockPlayer(lockX, 77, 6, { x: false, y: true, modY: 1.35 }));
  return { header: R.level.header, objects: objs };
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "holdstart-"));
for (const [lockX, bad] of [[374, true], [-15, false]]) {
  const f = path.join(tmp, `t${lockX}.gdlvl`); writeGdlvl(f, R.rec, level(lockX));
  const r = HS.check(f, { events: [{ type: "press", tick: 2000 }, { type: "release", tick: 2018 }] });
  const fail = r.issues.some(q => q.sev === "FAIL" && /lock to player y/.test(q.what));
  assert.strictEqual(fail, bad, `lock at x ${lockX}: ${JSON.stringify(r.issues)}`);
}
console.log("holdstart ok");
