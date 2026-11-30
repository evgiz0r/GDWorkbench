// node tests/escape.js -- tools/escape.js: a ship in a sealed box stays in; the same box with a hole in its roof lets a player out
"use strict";
const { GD } = require("../tools/io.js"), E = require("../tools/escape.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const box = hole => { const o = []; for (let c = 0; c < 400; c++) { o.push({ id: 1, x: c * 30 + 15, y: -15, props: {} }); if (!(hole && c > 60 && c < 70)) o.push({ id: 1, x: c * 30 + 15, y: 8 * 30 + 15, props: {} }); }
  for (let r = 0; r < 8; r++) o.push({ id: 1, x: 400 * 30 + 15, y: r * 30 + 15, props: {} });
  o.push({ id: 13, x: 200, y: 60, props: {} }); return o; };
const ev = []; for (let t = 100; t < 2400; t += 60) ev.push({ tick: t, type: "press" }, { tick: t + 30, type: "release" });
const a = E.escapes(GD, box(false), "", ev, { every: 1, secs: 3 }), b = E.escapes(GD, box(true), "", ev, { every: 1, secs: 3 });
ok(a.length === 0, `sealed box: ${a.length} escapes`);
ok(b.length > 0, `roof with a hole: ${b.length} escape(s), first by ${b[0] && b[0].pattern}`);
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
