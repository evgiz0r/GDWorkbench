// node tests/glyphs.js -- tools/glyphs.js: every letter, digit and sign a level writes is in the font, words are centred, the
// stencil style cuts its joints, groups and the shadow land on every bar, the prison speech bubble uses it (not GD's text)
"use strict";
const assert = require("assert"), GL = require("../tools/glyphs.js"), PK = require("../tools/prisonkit.js");
assert.deepStrictEqual(GL.missing(), [], "missing glyphs");
const t = GL.text(100, 50, "RUN FORWARD,", { h: 18, style: "clean" });
assert(t.length > 20 && t.every(o => o.id === 211), "bars only");
const xs = t.map(o => o.x), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
assert(Math.abs(mid - 100) < 12, "centred, got " + mid);
const sz = GL.size("RUN FORWARD,", { h: 18 }); assert(sz.w > 150 && sz.w < 220, "width " + sz.w);
const g = GL.text(0, 0, "OK", { g: [7, 9], shadow: 5 }); assert(g.every(o => o.props[57] === "7.9"), "groups");
assert(g.filter(o => o.props[21] === "5").length * 2 === g.length, "shadow under every bar");
const st = GL.text(0, 0, "E", { h: 30, style: "stencil" }), cl = GL.text(0, 0, "E", { h: 30, style: "clean" });
const len = a => a.reduce((s, o) => s + +o.props[128], 0); assert(len(st) < len(cl), "stencil cuts the joints");
assert.strictEqual(GL.styleFor("prison", "sign"), "stencil");
const sp = PK.speech(0, 0, ["DON'T GO!"], 40, { sc: 0.42 }); assert(!sp.some(o => o.id === 914), "speech bubble draws glyphs, not GD text");
console.log("glyphs ok");
