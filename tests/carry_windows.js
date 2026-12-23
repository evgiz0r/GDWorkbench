// node tests/carry_windows.js -- lib/difficulty.js carryWindowCache: windows carried from a level to an edited copy
// (a spike moved; a decoration inserted at index 0, shifting every index; a spike taken out) must equal a fresh
// measuring, and the shift must lose none of them. Then the same through tools/solutions.js warmRoute, which finds the last
// version of a level by its name (what tools/rules.js uses after an edit). ~1 min, heavy (takes the heavy-job lock).
require("../tools/heavy.js").claim();
const { GD, readGdlvl } = require("../tools/io.js");
const DF = require("../lib/difficulty.js"), S = require("../tools/solutions.js");
const FILE = require("path").join(__dirname, "..", "levels", "gdlm_80_hellgate_chase.gdlvl"), L = readGdlvl(FILE);
const ev = S.clearing(L, FILE).events.filter(e => typeof e === "object");
const objs = L.level.objects;
const wOld = GD.makeWorld(objs, L.level.header);
let t = Date.now(); DF.measureWindows(wOld, ev); console.log("old level measured", Date.now() - t, "ms");
const all = DF.exportWindowCache(wOld).entries.length;
let failed = false;
const cmp = (name, objsNew, ranges, aToB, least) => {
  const wNew = GD.makeWorld(objsNew, L.level.header);
  const n = DF.carryWindowCache(wOld, wNew, ranges, aToB);
  t = Date.now(); const a = DF.measureWindows(wNew, ev); const tc = Date.now() - t;
  const wRef = GD.makeWorld(objsNew, L.level.header);
  t = Date.now(); const b = DF.measureWindows(wRef, ev, { cache: false }); const tr = Date.now() - t;
  let diff = 0; for (const x of a) { const y = b.find(q => q.tick === x.tick && q.type === x.type); if (!y || y.lo !== x.lo || y.hi !== x.hi) diff++; }
  const bad = diff || n < (least || 1);
  if (bad) failed = true;
  console.log(`${bad ? "FAIL " : "ok   "}${name}: carried ${n} of ${all}, with carry ${tc} ms, fresh ${tr} ms, inputs ${a.length}, differing ${diff}`);
};
// 1: move a hazard in the middle 30 units right
const hz = objs.map((o, i) => [o, i]).filter(([o]) => GD.objInfo(o.id).kind === "hazard");
const [h, hi] = hz[Math.floor(hz.length / 2)];
const moved = objs.map((o, i) => i === hi ? Object.assign({}, o, { x: o.x + 30 }) : o);
cmp("spike moved at x " + Math.round(h.x), moved, [[h.x - 60, h.x + 90]], null);
// 2: a decoration inserted at index 0 (every index shifts by one), at x 15
const ins = [{ id: 1764, x: 15, y: 300, rot: 0, flipX: false, flipY: false, props: { 1: "1764", 2: "15", 3: "300" } }].concat(objs);
cmp("deco inserted at index 0", ins, [], objs.map((_, i) => i + 1), all);
// 3: a spike taken out
cmp("spike taken out at x " + Math.round(h.x), objs.filter((o, i) => i !== hi), [[h.x - 60, h.x + 60]], objs.map((_, i) => i === hi ? -1 : i > hi ? i - 1 : i));
// 4: warmRoute on the level, then on its next version under the same name (a decoration at a height of its own, so no earlier
// run of this test measured it): nothing is measured again
{
  const v = objects => { const levelStr = GD.serializeLevel({ header: L.level.header, objects }); return { level: GD.parseLevel(levelStr), levelStr, name: "carry windows test" }; };
  S.warmRoute(v(objs), ev);
  const y = 300 + process.pid / 1000 + Math.random(), next = v([Object.assign({}, ins[0], { y, props: { 1: "1764", 2: "15", 3: String(y) } })].concat(objs));
  t = Date.now(); S.warmRoute(next, ev); const ms = Date.now() - t; if (ms > 2500) failed = true;
  console.log(`${ms > 2500 ? "FAIL " : "ok   "}warmRoute, the next version with one decoration more: ${ms} ms`);
}
process.exit(failed ? 1 : 0);
