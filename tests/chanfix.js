// node tests/chanfix.js -- channels past GD's range move under 1000, never onto a channel in use or one another pass reserves
"use strict";
const assert = require("assert"), CF = require("../tools/chanfix.js");
const objs = []; for (let c = 1150; c < 1200; c++) objs.push({ id: 211, props: { 1: "211", 21: String(c) } });
objs.push({ id: 211, props: { 1: "211", 21: "999" } });
const level = { header: "kS38,1_1_2_2_3_3_6_1150|1_1_2_2_3_3_6_998,kA2,0", objects: objs };
const r = CF.remap(level), to = Object.values(r.map);
assert.strictEqual(Object.keys(r.map).length, 50);
assert(to.every(c => c >= 1 && c <= 999 && c !== 999 && c !== 998), "a target collides with a channel in use");
assert(to.every(c => !CF.RESERVED.has(c)), "a target lands on a reserved channel (the jump marks' 960-970)");
assert.strictEqual(new Set(to).size, to.length, "two channels moved onto one");
assert.deepStrictEqual(CF.check(level), []);
console.log("ok: 50 channels moved under 1000, none onto 960-970 or a used one");
