#!/usr/bin/env node
// node tests/airfloor.js -- tools/airfloor.js: a solid platform nobody drew is found, one that shows up only as he lands is LATE, a drawn one is
// fine (Evgeni 2026-12-27: the two undrawn platforms of Clean Slate at 54 s).
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), A = require("../tools/airfloor.js"), SC = require("../lib/scene.js");
const O = (id, x, y, props) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: props || {} }), blocks = (a, b, props) => Array.from({ length: b - a }, (q, i) => O(1, (a + i) * 30 + 15, 15, props));
const press = [{ tick: 290, type: "press" }, { tick: 302, type: "release" }], run = extra => A.check(SC.prepare(GD.serializeLevel({ header: GD.DEFAULT_HEADER, objects: extra.concat(O(1, 1900, 400)) }), press));
assert.deepStrictEqual(run(blocks(15, 52)), [], "blocks one can see");
const hid = run(blocks(15, 52, { 135: "1" })); assert.ok(hid.length >= 1 && hid.every(q => q.kind === "MISSING"), "an undrawn floor is found"); assert.ok(hid[0].x > 440 && hid[0].x < 600);
const pic = props => O(211, 1005, 15, Object.assign({ 24: "1", 128: "37", 129: "1" }, props));
assert.deepStrictEqual(run(blocks(15, 52, { 135: "1" }).concat(pic())), [], "hidden blocks under a drawing are fine");
assert.ok(run(blocks(15, 52, { 135: "1" }).concat(pic({ 24: "-3" }))).some(q => q.kind === "MISSING"), "scenery behind the play is no floor");
console.log("ok airfloor");
