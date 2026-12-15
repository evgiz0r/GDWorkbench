// node tests/tptarget.js -- tools/tptarget.js flags a teleport whose target group is shared or empty
"use strict";
const T = require("../tools/tptarget.js"), a = require("assert");
const o = (id, x, p) => ({ id, x, y: 0, props: p });
a.strictEqual(T.check({ objects: [o(2902, 20, { 51: "5" }), o(2064, 100, { 57: "5" })] }).issues.length, 0);
a.ok(/SHARED/.test(T.check({ objects: [o(2902, 20, { 51: "5" }), o(2064, 100, { 57: "5" }), o(1, 1400, { 57: "5.7" })] }).issues[0]));
a.ok(/EMPTY/.test(T.check({ objects: [o(2902, 20, { 51: "9" })] }).issues[0]));
console.log("tptarget ok");
