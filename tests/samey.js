// node tests/samey.js      clicks that do nothing (tools/leastclicks.js) and "all the same" (tools/samey.js) on small made-up levels, and that the judge asks both
"use strict";
const { GD } = require("../tools/io.js"), LC = require("../tools/leastclicks.js"), SM = require("../tools/samey.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const O = (id, x, y, p = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: !!p.flipY, props: {} }), H = { kA4: "0", kA39: "1", kA32: "1" };
const ev = ts => ts.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 12, type: "release" }]);
const world = objs => GD.playWorld(GD.makeWorld(objs, H)), run = (objs, e) => GD.run(world(objs), e);
// 1. a cube on flat ground: one spike, three jumps. One is enough; the two others come as a pair
{ const objs = [O(8, 1200, 15), O(1, 2700, 400)], e = ev([300, 820, 980].map(t => t)); let t0 = 0; for (let t = 600; t < 1100 && !t0; t += 8) { const r = run(objs, ev([t])); if (!r.path[r.path.length - 1].dead) t0 = t; }
  const E = ev([300, t0, t0 + 260]), r = run(objs, E); ok(!r.path[r.path.length - 1].dead, "the made-up run lives"); const q = LC.least(world(objs), E, [{ t0: 1, t1: Math.min(r.path.length - 20, t0 + 400) }], { cap: 200 })[0]; ok(q.clicks === 3 && q.least === 1 && q.void === 2, `of three jumps two do nothing (${q.least} of ${q.clicks} enough)`); ok(LC.tooMany(q), "and that is too many");
  const one = LC.least(world(objs), ev([t0]), [{ t0: 1, t1: t0 + 300 }], { cap: 200 })[0]; ok(one.void === 0 && !LC.tooMany(one), "the one that is needed is not counted"); }
// 2. how alike
{ const p = { mode: "ship", gap: 12, cps: 1, even: 0.1, tall: 6, orbs: 0, speed: 10, turns: 2, amp: 0.16 }; ok(SM.dist(p, { ...p }) === 0, "a part is like itself"); ok(SM.dist(p, { ...p, gap: 4, cps: 2, tall: 14, turns: 0.8 }) > SM.LIM.alike, "a pipe with quick clicks is not like a wide flight");
  const part = (t, o) => ({ ...p, t0: t, t1: t + 6, ...o }), m = o => ({ secs: 60, gap: Array.from({ length: 200 }, (_, i) => ({ t: i, g: o.gap(i) })), parts: o.parts, blocks: Array.from({ length: 20 }, (_, i) => ({ t: i, tall: o.tall(i), long: 5 })), gates: [{ t: 9, mode: "ball", bare: o.bare }] });
  const kinds = r => new Set(SM.notes(r).map(q => q.kind)), dull = kinds(m({ gap: () => 10, parts: [0, 1, 2, 3].map(i => part(i * 10, {})), tall: () => 3, bare: 4 })), good = kinds(m({ gap: i => i % 40 < 12 ? 4 : i % 40 < 25 ? 8 : 18, parts: [part(0, { amp: 0.6 }), part(10, { gap: 4, cps: 2, tall: 14, turns: 0.8 }), part(20, { gap: 20, cps: 0.5, tall: 25, amp: 0.7, speed: 16 })], tall: i => i % 3 ? 3 : 10, bare: 0.5 }));
  for (const k of ["all open", "all one height", "small blocks", "plays alike", "flies the middle", "portal looks skippable"]) ok(dull.has(k), "the dull one: " + k); ok(!good.size, "nothing against the varied one" + (good.size ? ": " + [...good].join(", ") : "")); }
{ const s = require("fs").readFileSync(require("path").join(__dirname, "../tools/judge.js"), "utf8"); ok(/samey\.js/.test(s) && /leastclicks\.js/.test(s), "the judge asks both, for every level"); }
process.exit(bad ? 1 : 0);
