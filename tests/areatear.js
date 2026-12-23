// node tests/areatear.js -- drawings an area move (3006) tears apart in GD (tools/areatear.js), and the kit's whole-group answer
"use strict";
const { check } = require("../tools/areatear.js");
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL " + m); } };
const q = (x, y, g, s = 2) => ({ id: 693, x, y, rot: 0, props: { 57: String(g), 128: String(s), 129: String(s) } });
const area = (g, o) => ({ id: 3006, x: 0, y: 0, rot: 0, props: Object.assign({ 51: String(g), 222: "100", 241: "1", 237: "0", 239: "30" }, o) });
ok(check({ objects: [q(100, 100, 7), q(130, 140, 7), area(7)] }).length === 1, "a two-piece drawing under a radial area move is not flagged");
ok(check({ objects: [q(100, 100, 7), q(300, 100, 7), area(7)] }).length === 0, "single pieces far apart are flagged");
ok(check({ objects: [q(100, 100, 7), q(100, 140, 7), area(7, { 262: "1" })] }).length === 0, "pieces over one another under an x-only move go together, yet flagged");
ok(check({ objects: [q(100, 100, 7), q(130, 140, 7), { id: 901, x: 0, y: 0, props: { 51: "7", 29: "30" } }] }).length === 0, "an ordinary move is flagged");
console.log(fail ? fail + " failed" : "all ok"); process.exit(fail ? 1 : 0);
