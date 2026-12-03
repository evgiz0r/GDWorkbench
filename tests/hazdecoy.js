// node tests/hazdecoy.js -- tools/hazdecoy.js: a bright fake spike beside a hazard is a DECOY, a dim pebble is not,
// and a spike dressed by spikedesign.js has a bright part (no WEAK).
"use strict";
const assert = require("assert"), D = require("../tools/hazdecoy.js");
const hdr = "kS38,1_255_2_255_3_255_6_5|1_40_2_20_3_10_6_6";
const spike = { id: 8, x: 300, y: 15, props: {} };
const fake = { id: 1889, x: 340, y: 15, props: { 21: 5 } }, pebble = { id: 1764, x: 340, y: 10, props: { 21: 6 } };
assert.strictEqual(D.check({ header: hdr, objects: [spike, fake] }).decoy.length, 1, "bright fake spike = decoy");
assert.strictEqual(D.check({ header: hdr, objects: [spike, pebble] }).decoy.length, 0, "dim pebble is fine");
const dim = { id: 1764, x: 300, y: 15, props: { 21: 6 } }, lit = { id: 1764, x: 300, y: 12, props: { 21: 5 } };
assert.strictEqual(D.check({ header: hdr, objects: [spike, dim] }).weak.length, 1, "only dark parts = weak");
assert.strictEqual(D.check({ header: hdr, objects: [spike, dim, lit] }).weak.length, 0, "a lit part = ok");
console.log("hazdecoy ok");
