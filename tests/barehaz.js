// node tests/barehaz.js -- tools/barehaz.js: a bare visible spike is flagged; spikes nobody sees are not
// (an alpha trigger hides their group for good, or the header sets their colour channel to opacity 0: GDLM 95's kill columns)
"use strict";
const assert = require("assert");
const B = require("../tools/barehaz.js");
const sp = (x, extra) => Object.assign({ id: 8, x, y: 15, rot: 0, props: {} }, extra || {});
const deco = x => ({ id: 1764, x, y: 15, rot: 0, props: {} });
const base = [];
for (let i = 0; i < 6; i++) base.push(sp(i * 60), deco(i * 60));
// one plain spike: flagged
let r = B.check(base.concat([sp(600)]));
assert.strictEqual(r.bare.length, 1, "a visible bare spike is flagged");
// hidden for good by an alpha trigger: not flagged
r = B.check(base.concat([sp(600, { props: { 57: "77" } }), { id: 1007, x: 0, y: 0, props: { 51: "77", 35: "0" } }]));
assert.strictEqual(r.bare.length, 0, "a spike hidden by alpha 0 is not flagged");
// faded out then shown again: flagged
r = B.check(base.concat([sp(600, { props: { 57: "77" } }), { id: 1007, x: 0, props: { 51: "77", 35: "0" } }, { id: 1007, x: 300, props: { 51: "77", 35: "1" } }]));
assert.strictEqual(r.bare.length, 1, "a spike that is shown later is flagged");
// on a channel the header sets to opacity 0: not flagged, unless a colour trigger changes that channel
const header = "kS38,1_255_2_0_3_0_6_626_7_0_8_1|1_255_2_255_3_255_6_1000_7_1,kA4,0";
const hid = sp(600, { props: { 21: "626" } });
assert.strictEqual(B.check(base.concat([hid]), header).bare.length, 0, "a spike on an opacity-0 channel is not flagged");
assert.strictEqual(B.check(base.concat([hid, { id: 899, x: 0, props: { 23: "626" } }]), header).bare.length, 1, "a colour trigger on that channel makes it count");
// dress() leaves hidden ones alone
const objs = base.concat([hid]); assert.strictEqual(B.dress(objs, header), 0, "dress() skips hidden spikes");
console.log("barehaz: ok");
