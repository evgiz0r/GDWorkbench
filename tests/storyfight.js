// node tests/storyfight.js -- the interaction kit (tools/storyfight.js, STORYFIGHT.md) in the sim:
//   a skeleton: no press -> it reaches the family (its hidden column) -> the player dies; a jump into it -> it dies, the level clears; the solver
//   finds that jump; with hp 2 one hit is not enough; v5 bosses (hp 3 skeleton, hp 5 wraith) are cut down too. A wraith in the ship part: no shot -> death, a shot at its height -> clear.
"use strict";
const { GD } = require("../tools/io.js"), FX = require("../tools/effects.js"), SF = require("../tools/storyfight.js"), K = require("../tools/scenekit.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const V = SF.V, xOfT = t => t * V;
function level(build) {
  const path = []; for (let i = 0; i <= 12 * 240; i++) path.push({ x: xOfT(i / 240), y: 15 });
  const ctx = FX.context({ path, group0: 6001, ch0: 860 }), k = SF.kit({ xOfT, ctx });
  k.base({ end: 12 }); k.family({ arrive: [0.1, 0.5] }); build(k);
  return GD.makeWorld(k.objects().concat([K.obj(1, xOfT(9), 300)]), ctx.header(""));
}
const tap = t => [{ tick: t, type: "press" }, { tick: t + 1, type: "release" }];
// 1. a skeleton meeting the player at 3 s
{ const w = () => level(k => k.skeleton({ tHit: 3 }));
  const none = GD.run(w(), []);
  ok(none.dead, "skeleton, no press: it reaches the family, the player dies at " + (none.end.x / V).toFixed(2) + " s");
  const hit = [];
  for (let t = 2.2; t <= 3.2; t += 0.05) { const r = GD.run(w(), tap(Math.round(t * 240))); if (r.done && !r.dead) hit.push(t.toFixed(2)); }
  ok(hit.length >= 4, `skeleton, one jump: clears when pressed at ${hit[0]}-${hit[hit.length - 1]} s (${hit.length} of 21 tries)`);
  const s = GD.solve(w()); ok(s.ok && s.clicks.length === 1, "the solver finds the one jump: " + (s.clicks || []).map(c => (c.tick / 240).toFixed(2) + " s").join(" "));
  const w2 = () => level(k => k.skeleton({ tHit: 3, hp: 2 }));
  const t1 = Math.round((+hit[Math.floor(hit.length / 2)]) * 240);
  ok(GD.run(w2(), tap(t1)).dead, "hp 2: one hit is not enough");
  const s2 = GD.solve(w2()); ok(s2.ok && s2.clicks.length >= 2, "hp 2: the solver hits it twice (" + (s2.clicks || []).length + " presses)"); }
// 2. a wraith in the ship part (a ship portal at 0.5 s), at height 120, 180 ahead at 3 s
{ const w = () => level(k => { k.add(K.obj(13, xOfT(0.5), 45, {}), ...Array.from({ length: 40 }, (_, i) => K.obj(1, 300 + i * 30, 315, {})));
    k.laser({ t0: 0.6 }); k.wraith({ tMid: 3, y: 120 }); });
  const none = GD.run(w(), []); ok(none.dead, "wraith, no shot: it reaches the family, death at " + (none.end.x / V).toFixed(2) + " s");
  const s = GD.solveAny(w()); ok(s.ok, "wraith: the solver flies to it and shoots (" + (s.clicks || []).length + " inputs)"); }
// 3. v5 bosses: a big skeleton with 3 hits, a big wraith with 5
{ const w = () => level(k => k.skeleton({ tHit: 3, hp: 3, h: 170, boss: true }));
  ok(GD.run(w(), []).dead, "boss skeleton, no press: death");
  const s = GD.solve(w()); ok(s.ok && s.clicks.length >= 3, "boss skeleton (hp 3): the solver hits it " + (s.clicks || []).length + " times"); }
{ const w = () => level(k => { k.add(K.obj(13, xOfT(0.5), 45, {}), ...Array.from({ length: 40 }, (_, i) => K.obj(1, 300 + i * 30, 315, {})));
    k.laser({ t0: 0.6 }); k.wraith({ tMid: 3, y: 150, hp: 5, size: 170, kb: 160, boss: true }); });
  ok(GD.run(w(), []).dead, "boss wraith, no shot: death");
  const s = GD.solveAny(w()); ok(s.ok, "boss wraith (hp 5): the solver shoots it down (" + (s.clicks || []).length + " inputs)"); }
// 4. v6 HP bars (Evgeni 2026-11-30: "can we add like "hp bar" on top of them?"): a monster with more than one hit carries
//    one segment per hit, each switched off by its own hit; a one-hit monster has none
{ let one, boss, wb; const objs = [];
  level(k => { one = k.skeleton({ tHit: 3 }); boss = k.skeleton({ tHit: 6, hp: 3, h: 170, boss: true }); k.laser({ t0: 7 }); wb = k.wraith({ tMid: 9, y: 150, hp: 3, size: 150, boss: true }); objs.push(...k.objects()); });
  const inG = g => objs.filter(o => String((o.props || {})[57] || "").split(".").includes(String(g)));
  const offs = g => objs.filter(o => o.id === 1049 && String(o.props[51]) === String(g) && String(o.props[56] || "0") !== "1");
  ok(one.bar.length === 0, "one-hit skeleton: no HP bar");
  ok(boss.bar.length === 3 && boss.bar.every(g => inG(g).length === 2 && inG(g).every(o => inG(boss.g).includes(o))), "boss skeleton: 3 bar segments riding with it");
  ok(boss.bar.every(g => offs(g).length === 1), "boss skeleton: each segment switched off by one hit");
  ok(wb.bar.length === 3 && wb.bar.every(g => offs(g).length === 1), "boss wraith (hp 3): 3 segments, one off per hit"); }
console.log(fails ? `${fails} FAILED` : "all ok"); process.exit(fails ? 1 : 0);
