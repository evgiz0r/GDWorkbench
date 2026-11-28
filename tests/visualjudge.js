// node tests/visualjudge.js -- the visual judge's parser and its warning-only place in the report (no render, no model)
"use strict";
const assert = require("assert"), VJ = require("../tools/visualjudge.js");
const r = VJ.parse("6s | 3d | flat bars.\n- 29.5 s | Portal | three rings stacked.\njunk line\n47-48s | join | stub.\nOVERALL: mostly fine.");
assert.deepStrictEqual(r.notes.map(n => [n.t, n.cat]), [[6, "3d"], [29.5, "portal"], [47, "join"]]);
assert.strictEqual(r.overall, "mostly fine.");
assert.ok(/portal or a section change/.test(VJ.PROMPT("x", 10, 2)));
// report.js keeps visual notes out of the scores: its layout never reads them
const src = require("fs").readFileSync(require("path").join(__dirname, "..", "tools", "report.js"), "utf8");
assert.ok(/out\.visual = /.test(src) && !/layout[^\n]*visual/.test(src), "visual notes must stay warnings");
// the deco sheet: two times per section, in order, inside each section (blocks -> level time through speed portals)
{ const { GD } = require("../tools/io.js"); const L = { level: { header: {}, objects: [{ id: 1, x: 15, y: 15 }, { id: 1, x: 3000, y: 15 }] } };
  const st = VJ.sectionTimes(GD, L, [{ from: 0, to: 40, type: "a" }, { from: 40, to: 100, type: "b" }]);
  assert.strictEqual(st.length, 4); assert.ok(st.every((x, i) => i === 0 || x.t > st[i - 1].t), "times in order");
  assert.deepStrictEqual(st.map(x => x.sec), [0, 0, 1, 1]); assert.ok(/DECORATION/.test(VJ.PROMPT_DECO("x", 10, 2))); }
console.log("visualjudge ok");
