// node tests/loosehaz.js -- a hazard in a portal's ring goes out, a spike on nothing gets its block (tools/loosehaz.js), the route plays exactly on
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), LH = require("../tools/loosehaz.js"), M = require("../tools/make.js"), header = { kA2: "0", kA4: "0" };
const rows = [["block", 60, 12], [101, 20, 1, {}], [1707, 20, 2, {}], [8, 30, 7, {}], ["block", 30, 5], [8, 40, 6, {}], ["block", 40, 5]], objs = rows.flatMap(e => [].concat(M.toObj(e))), w = GD.makeWorld(objs, header), spec = { objects: JSON.parse(JSON.stringify(rows)) };
const f = LH.find(objs).map(q => q.kind + " " + Math.floor(q.x / 30)).sort(); assert.deepStrictEqual(f, ["hazard on a portal 20", "spike on nothing 30"], f.join());
const L = { objs, header, w, ev: [] }, r = LH.fix(spec, L); assert(r.clears && r.done === 2, r.lines.join("; ")); assert(!LH.find(L.objs).length, "none left"); assert(!spec.objects.some(e => e[0] === 1707) && spec.objects.some(e => e[0] === "block" && e[1] === 30 && e[2] === 6));
console.log("loosehaz ok");
