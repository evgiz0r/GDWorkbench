// node tests/phoneview.js -- tools/phoneview.js on a small level of its own: a figure switched off in the strip only a 20:9 phone shows, and a
// see-through sheet that ends inside the phone's picture, are found; the same figure in the middle and a sheet as wide as the phone are not. ~5 s.
"use strict";
process.env.GDLM_HEAVY = "off";
const path = require("path"), os = require("os"), io = require("../tools/io.js"), SV = require("../tools/sceneview.js"), PV = require("../tools/phoneview.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
const base = path.join(__dirname, "..", "levels/gdlm_130_three_flyers.gdlvl"), tmp = path.join(os.tmpdir(), "phoneview_test.gdlvl");
const G = 9990, P0 = SV.prepare(base), T = 3, v = P0.view(T, P0.state(T)), cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2, xT = P0.path[Math.round(T * 240)].x, h16 = (v.x1 - v.x0) / 2, z = 284.5 / h16;
const sq = (x, y, w, h, props) => ({ id: 211, x, y, rot: 0, flipX: false, flipY: false, scale: 1, props: Object.assign({ 1: "211", 2: String(x), 3: String(y), 21: "990", 57: String(G), 128: String(w / 30), 129: String(h / 30) }, props) });
const run = extra => { const L = io.readGdlvl(base), lvl = io.GD.parseLevel(L.levelStr), raw = io.GD.parseLevel(lvl.rawHeader || L.levelStr.split(";")[0] + ";" + extra.map(o => Object.entries(o).map(e => e.join(",")).join(",")).join(";") + ";").objects;
  io.writeGdlvl(tmp, L.rec, Object.assign(lvl, { objects: lvl.objects.concat(raw) })); return PV.check(SV.prepare(tmp), { from: T - 1, to: T + 1 }); };
const fig = off => [{ ...sq(cx + off, cy, 40, 80).props }, { ...sq(cx + off, cy + 70, 40, 60).props }, { 1: 1049, 2: xT, 3: -200, 51: G, 56: 0 }];
const n0 = run([]).length, gone = r => r.filter(q => q.kind === "GONE" && q.groups.has(G)).length, short = r => r.filter(q => q.kind === "SHORT").length;
const side = (h16 + 355.6 / z) / 2;
ok(gone(run(fig(side))) === 1, "a figure switched off in the right strip is found");
ok(gone(run(fig(0))) === 0, "the same figure in the middle of the picture is not (the other checks' business)");
const sheet = half => { const o = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const w = 2 * half / 8; o.push(sq(cx - half + (i + 0.5) * w, cy - 400 + (j + 0.5) * 133, w + 0.5, 134).props); }
  return o.concat([{ 1: 899, 2: 0, 3: -200, 23: 990, 7: 0, 8: 0, 9: 0, 10: 0, 35: 0.4 }]); };
ok(short(run(sheet(320 / z))) >= 1, "a see-through sheet that ends inside the phone's picture is found");
ok(short(run(sheet(1200 / z))) === 0, "one wider than the phone's picture is not");
ok(n0 >= 0, "the level itself: " + n0 + " finding(s) between " + (T - 1) + " and " + (T + 1) + " s");
process.exit(fail ? 1 : 0);
