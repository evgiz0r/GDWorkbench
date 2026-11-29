// node tests/depthprops.js -- the depth lab's props (tools/depthprops.js): the cat scene builds, stays off what the cube has to
// reach next, and lands where the cube was at the hand-over
"use strict";
const assert = require("assert"), path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, ".."), D3 = require("../tools/depth3d.js"), PR = require("../tools/depthprops.js"), FX = require("../tools/effects.js");
require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "depthlab.js")], { windowsHide: true });
const spec = JSON.parse(fs.readFileSync(path.join(ROOT, "specs", "lab_depth.json"), "utf8"));
const V1X = 311.58, xOfT = t => t * V1X, tOfX = x => x / V1X;
const objects = [];
for (const [type, col, row] of spec.objects) objects.push({ id: type === "spike" ? 8 : type === "block" ? 1 : type === "yellow pad" ? 35 : 36, x: col * 30 + 15, y: row * 30 + 15 });
const s = spec.depth.stations[0]; assert(s.props && s.props.cat, "station 1 has the cat");
const st = D3.station(Object.assign({ xOfT, tOfX, objects }, s));
const path0 = []; for (let i = 0; i < 25 * 240; i++) path0.push({ x: xOfT(i / 240), y: 15 });
const ctx = FX.context({ path: path0, group0: 4101, ch0: 600 });
const out = D3.build(st, ctx, s);
assert(out.length > 1000, "the scene draws: " + out.length);
assert(Array.isArray(st.propNotes), "the build ran the props check");
const fails = st.propNotes.filter(n => n.level === "FAIL");
assert.strictEqual(fails.length, 0, "the cat never covers what the cube reaches next: " + fails.map(n => n.what).join("; "));
// a cat put right on the lane in front of the cube is caught
const bad = Object.assign({}, s, { props: { cat: Object.assign({}, s.props.cat, { u: 300, v: 55 }) } });
const st2 = D3.station(Object.assign({ xOfT, tOfX, objects }, bad));
D3.build(st2, FX.context({ path: path0, group0: 4101, ch0: 600 }), bad);
assert(st2.propNotes.length > 0, "a cat on the lane ahead is flagged");
console.log(`ok depthprops: ${out.length} objects, ${st.propNotes.length} notes; a cat on the lane gives ${st2.propNotes.length}`);
