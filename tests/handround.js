#!/usr/bin/env node
// node tests/handround.js -- the hand's round on a built level (~15 s): steps that help are kept, one that kills the route is dropped,
// nothing is written without write.
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), HR = require("../tools/handround.js");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hrt-")), spec = path.join(dir, "s.json"), route = path.join(__dirname, "../levels/gdlm_110_hellgate_90.route.json");
fs.copyFileSync(path.join(__dirname, "../specs/110_hellgate_90.json"), spec); const before = fs.readFileSync(spec, "utf8");
const wall = path.join(dir, "wall.js");   // a step that shuts the way: a wall across the level
fs.writeFileSync(wall, `const f = require("fs"), p = process.argv[2], S = JSON.parse(f.readFileSync(p)); for (let r = -2; r < 30; r++) S.objects.push(["block", 300, r]); f.writeFileSync(p, JSON.stringify(S));`);
HR.STEPS.unshift(["a wall", s => [wall, s]]);
const only = ["a wall", "corners", "curved walls"], dry = HR.round(spec, route, { only });
assert(dry.ok && dry.steps[0].verdict === "dropped: the route dies", JSON.stringify(dry)); assert(dry.changed && dry.steps.slice(1).every(q => q.verdict === "kept"), JSON.stringify(dry.steps));
assert.strictEqual(fs.readFileSync(spec, "utf8"), before, "written without write");
const q = HR.round(spec, route, { only: ["corners"], write: true }); assert(q.changed && fs.readFileSync(spec, "utf8") !== before && HR.state(spec, route).done);
fs.rmSync(dir, { recursive: true }); console.log("handround ok");
