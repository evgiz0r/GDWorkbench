// node tests/jumpin.js  -- portals by tier (Evgeni 2026-12-09, his pick "Mix by tier" on g095): Easy / Normal joins walk onto the
// mode portal over 2 flat blocks; from Hard up a small spike 2 columns before it, so the planned press jumps into the portal
"use strict";
const assert = require("assert"), TB = require("../tools/typebuild.js"), PF = require("../tools/portalflat.js");
assert.ok(!PF.jumpsIn("easy") && !PF.jumpsIn("Normal") && !PF.jumpsIn(null) && !PF.jumpsIn(0.35), "easy / normal / unknown walk");
assert.ok(PF.jumpsIn("hard") && PF.jumpsIn("Insane") && PF.jumpsIn(0.7) && PF.jumpsIn(1.4), "hard and up jump in");
const flat = (w, r, mode = "cube") => { const T = []; for (let c = 0; c < w; c++) for (let k = 0; k < r; k++) T.push({ t: "#", c, r: k }); return { T, w, h: 12, mode }; };
for (const from of ["cube", "robot"]) {
  const walk = TB.joinPad(flat(20, 2, from), flat(20, 2, "ship"), 0, null, 0, null, "normal");
  assert.ok(!walk.jumpIn && !walk.tiles.some(q => /[\^i]/.test(q.t) && q.c >= walk.portalAt - 2), `${from} normal: 2 flat blocks before the portal, no spike`);
  const jump = TB.joinPad(flat(20, 2, from), flat(20, 2, "ship"), 0, null, 0, null, "hard"), sp = jump.tiles.find(q => q.jumpIn);
  assert.ok(jump.jumpIn && sp && sp.t === "i" && sp.c === jump.portalAt - 2 && jump.pressAt === sp.c, `${from} hard: a small spike 2 columns before the portal (${JSON.stringify(sp)}, portal ${jump.portalAt})`);
}
// out of a flying mode nothing to jump: no spike at any tier
assert.ok(!TB.joinPad(flat(20, 2, "ship"), flat(20, 2, "cube"), 0, null, 0, null, "insane").jumpIn, "ship -> cube: no jump-in");
// the layout lab / layout stats joins (lib/scenejoin.js + lib/combo.js): the same rule, the jump's tap planned in the combo's events
const { GD } = require("../tools/io.js"), C = require("../lib/combo.js"), SJ = require("../lib/scenejoin.js"), PR = require("../lib/planreplay.js"), SG = require("../tools/sectiongen.js");
const q = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
for (const tier of ["normal", "hard"]) {
  const a = q(() => SG.make("opencube", { cols: 30, seed: 2, tier, window: false })), b = q(() => SG.make("fly", { cols: 30, seed: 2, tier, window: false })); a.tier = b.tier = tier;
  const Cb = q(() => C.buildN([a, b], { GD, SJ, PR })), r = q(() => C.play(Cb, GD)), j = Cb.joins[1];
  assert.ok(r.ok, `${tier} cube -> ship combo clears (${r.where})`);
  const p = GD.run(Cb.world, Cb.events).path, k = p.findIndex((s, i) => i > 1 && s.mode !== p[i - 1].mode && GD.worldXY(s)[0] > (Cb.secs[0].x1 - 1) * 30);
  if (tier === "normal") assert.ok(j.jump == null && !Cb.evJ.length, "normal: no jump-in spike, no join tap");
  else assert.ok(j.jump != null && j.jumpTick != null && !p[k - 2].grounded, "hard: a jump-in spike, its planned tap, the portal taken in the air");
}
console.log("ok jumpin: walk at easy / normal, a small spike to jump into the portal from hard up");
