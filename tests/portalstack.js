#!/usr/bin/env node
// node tests/portalstack.js -- portals on top of each other at a gate (~5 s): a gravity portal that changes nothing is hidden, a mode portal
// moves off the speed portal when the play stays the same, a speed portal never moves.
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), PS = require("../tools/portalstack.js");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pst-")), f = path.join(dir, "s.json"), r = path.join(dir, "r.json");
const spec = { name: "portal stack test", length: 60, objects: [["1x speed", 20, 1, {}], ["ball portal", 20, 1, { dx: 1.4 }], [10, 20, 1, { dx: -5 }], ["block", 60, 6]] };
assert.strictEqual(PS.find(spec).length, 3); fs.writeFileSync(f, JSON.stringify(spec)); fs.writeFileSync(r, JSON.stringify({ events: [] }));
const q = cp.spawnSync(process.execPath, [path.join(__dirname, "../tools/portalstack.js"), f, "--route", r, "--write"], { encoding: "utf8", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }) });
const out = JSON.parse(fs.readFileSync(f, "utf8")); fs.rmSync(dir, { recursive: true });
assert.strictEqual(PS.find(out).length, 0, q.stdout + q.stderr); assert.strictEqual(out.objects[2][3].props["135"], "1", "the gravity portal is still drawn");
assert.deepStrictEqual(out.objects[0], spec.objects[0], "the speed portal moved"); assert(Math.abs(out.objects[1][3].dx) > 20, "the ball portal did not move"); console.log("portalstack ok");
