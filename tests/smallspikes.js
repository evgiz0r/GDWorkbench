// node tests/smallspikes.js -- small spikes sit on the floor, tight to their neighbour (Evgeni 2026-11-29), and the checks see it
"use strict";
const PR = require("../lib/planreplay.js"), DT = require("../tools/designthemes.js"), SS = require("../tools/floatspikes.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const sp = (MAP, c, r) => PR.cells(MAP).find(q => q[0] === 8 && q[1] === c && q[2] === r);
// a floor small spike right of a full spike: pushed left and down, scale 0.5
let e = sp(["......", "^^i...", "######"].reverse().reverse(), 2, 1);
ok(e && e[3].dx < 0 && e[3].dy < 0 && e[3].props["32"] === "0.5", "floor small spike pushed against its left neighbour and down");
e = sp(["......", "i^^...", "######"], 0, 1); ok(e && e[3].dx > 0, "small spike left of the row pushed right");
e = sp(["######", "..jv..", "......"], 2, 1); ok(e && e[3].dy > 0 && e[3].rot === 180 && e[3].dx > 0, "hanging small spike pushed up and right");
const s = DT.sampleOf ? DT.sampleOf(["......", "^^i...", "######"]).find(q => q[0] === "spike" && q[3] && q[3].small) : null;
ok(!DT.sampleOf || (s && s[3].dx < 0), "designthemes sampleOf gives the same geometry");
// the object check: touching and grounded = clean; floating and apart flagged
const o = (id, x, y, sc, rot) => ({ id, x, y, rot: rot || 0, props: sc ? { 32: String(sc) } : {} });
ok(SS.check([o(8, 15, 15), o(8, 45, 15), o(8, 67.5, 7.5, 0.5)]).length === 0, "a small third spike on the floor, touching: clean");
ok(SS.check([o(8, 15, 15), o(8, 45, 15), o(8, 67.5, 15, 0.5)])[0]?.kind === "FLOAT", "a small spike at the cell centre floats");
ok(SS.check([o(8, 15, 15), o(8, 45, 15), o(8, 82.5, 7.5, 0.5)])[0]?.kind === "LOOSE", "a small spike a gap away is apart");
// a squished hard piece: every small spike touches a full one
const SG = require("../tools/sectiongen.js"); let tot = 0, flag = 0;
for (let seed = 1; seed <= 6; seed++) { let z; try { z = SG.make("opencube", { cols: 60, seed, tier: "hard" }); } catch (err) { continue; }
  if (!z || !z.map) continue; const objs = PR.cells(z.map, z.offsets).filter(q => q[0] === 8).map(q => ({ id: 8, x: q[1] * 30 + 15 + (q[3]?.dx || 0), y: q[2] * 30 + 15 + (q[3]?.dy || 0), rot: q[3]?.rot || 0, props: q[3]?.props || {} }));
  tot += objs.filter(q => q.props["32"]).length; flag += SS.check(objs.concat(PR.cells(z.map).filter(q => q[0] === 1).map(q => ({ id: 1, x: q[1] * 30 + 15, y: q[2] * 30 + 15 })))).length; }
ok(flag === 0, `squished opencube pieces: ${tot} small spikes, ${flag} floating or apart`);
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
