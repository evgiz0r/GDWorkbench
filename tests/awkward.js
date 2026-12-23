// node tests/awkward.js -- tools/awkward.js on small levels made for it: a jump that dies on the block behind the spike is a trap and a
// plain spike is not; a click over nothing is useless; two clicks at once, a mode under a second and a turned ball are named.
const assert = require("assert"), A = require("../tools/awkward.js"), { GD } = require("../tools/io.js");
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props }), header = GD.DEFAULT_HEADER || "";
const base = [o(1, 4000, 900)], tap = (...t) => t.flatMap(k => [{ tick: k, type: "press" }, { tick: k + 4, type: "release" }]);
const run = (objects, events, only) => A.find(A.fromLevel(GD, { objects: base.concat(objects), header }, events), { only });
const per = (() => { const L = A.fromLevel(GD, { objects: base, header }, []); return L.path[200].x - L.path[199].x; })(), at = x => Math.round(x / per);
// one spike at x 1200, taken by one jump: fine. With a raised block where an early jump comes down: a trap
assert.deepStrictEqual(run([o(8, 1215, 15)], tap(at(1160)), ["trap", "useless", "fast"]).map(r => r.kind), []);
{ let n = 0; for (const wx of [1275, 1290, 1305]) { const wall = Array.from({ length: 8 }, (_, i) => o(1, wx + 30 * i, 15));   // landing on top of it needs a late jump
    for (let x = 1150; x < 1200; x += 5) { const L = A.fromLevel(GD, { objects: base.concat([o(8, 1215, 15)], wall), header }, tap(at(x))); if (L.path[L.path.length - 1].x > 3000 && A.find(L, { only: ["trap"] }).length) n++; } }
  assert(n > 0, "no trap seen"); }
assert.deepStrictEqual(run([], tap(at(1000)), ["useless"]).map(r => r.kind), ["useless"]);
assert.deepStrictEqual(run([o(8, 1215, 15)], tap(at(600), at(600) + 20, at(1160)), ["fast"]).map(r => r.kind), ["fast"]);
{ const r = run([o(47, 900, 15), o(12, 1000, 15), o(47, 2000, 15), o(11, 2300, 15)], [], ["double", "flip"]), k = r.map(q => q.kind); assert(k.includes("double"), k.join()); assert(k.includes("flip"), k.join()); }
// the kinds that need no bad play: a cube part of 8 s with no gravity turn, rolling on GD's own ground, clicks over nothing with all the time in the world
{ const L = [o(8, 1215, 15), o(1, 2600, 900)], k = run(L, tap(at(600), at(800), at(1160)), ["noflip", "bare", "free", "rush", "drop"]).map(r => r.kind); assert(k.includes("noflip"), k.join()); assert(!k.includes("rush") && !k.includes("drop"), k.join()); }
// a slope up to a ledge with a block right behind it kills whoever does not jump; the same slope with a long ledge does not
{ const ramp = n => [o(1338, 1215, 15), ...Array.from({ length: n }, (_, i) => o(1, 1245 + 30 * i, 15)), ...[45, 75, 105, 135].map(y => o(1, 1215 + 30 * n, y))], at2 = n => run(ramp(n), [], ["rush"]).length; assert.strictEqual(at2(2), 1); assert.strictEqual(at2(14), 0); }
// one hazard far over the route is dressing, four close together read as strewn about: one spot, not four
{ const air = n => run(Array.from({ length: n }, (_, i) => o(8, 1215 + 90 * i, 160)), [], ["idle"]); assert.strictEqual(air(1).length, 0); const r = air(4); assert.strictEqual(r.length, 1); assert(/^4 hazards/.test(r[0].text) && r[0].bad > 0 && r[0].bad <= 1); }
{ const r = run([o(12, 1000, 15), o(47, 2000, 15), o(8, 3400, 15)], [], ["wait", "short"]); assert(!r.some(q => q.t < 1), JSON.stringify(r)); }
// a flown corridor, its floor hanging in the air, flown down its middle: whole, there is no pit and no way out; with ten columns of the floor
// gone there is a pit, and a player who lets go falls through it and flies on under everything
{ const corridor = gap => [o(13, 60, 45), ...Array.from({ length: 90 }, (_, i) => [o(1, 615 + 30 * i, 285), ...(i >= gap && i < gap + 10 ? [] : [o(1, 615 + 30 * i, 75)])]).flat()];
  const flown = (objects, mid) => { const level = { objects: base.concat(objects), header }, w = GD.makeWorld(level.objects, header), s = GD.startState(w), ev = []; let held = false;
    while (!s.dead && !s.done && s.x < 3200) { const want = s.y + s.vy * 12 * 0.9 < mid, press = want && !held; if (want !== held) ev.push({ tick: s.tick, type: want ? "press" : "release" }); held = want; GD.step(w, s, { press, held }); }
    assert(!s.dead, "the test's own flight dies"); return A.fromLevel(GD, level, ev); };
  const kinds = gap => A.find(flown(corridor(gap), 180), { only: ["pit", "out"] }).filter(r => r.block > 20 && r.block < 100).map(r => r.kind);   // the ways in and out are open
  assert.deepStrictEqual(kinds(500), []); assert.deepStrictEqual([...new Set(kinds(40))].sort(), ["out", "pit"]); }
// a platform that comes down while the player is in the air over to it is a floor nobody can plan for; in place a second before the jump it is not
{ const g = 7, floor = Array.from({ length: 8 }, (_, i) => o(1, 1290 + 30 * i, 345, { 57: String(g) })), on = moveAt => run([...floor, o(901, moveAt, 600, { 51: String(g), 29: "-300", 10: "0.05" })], tap(at(1210)), ["lost"]);
  const late = on(1235), early = on(700); assert.strictEqual(late.length, 1, JSON.stringify(late)); assert(/in place only/.test(late[0].text)); assert.strictEqual(early.length, 0, JSON.stringify(early)); }
// a mirror portal with a needed click right behind it; with room before the click it is fine
{ const spike = x => run([o(45, 1000, 45), o(8, x, 15)], tap(at(x - 50)), ["lost"]).length; assert.strictEqual(spike(1130), 1); assert.strictEqual(spike(1500), 0); }
// a route that dies: no crash, only the part it plays
assert(Array.isArray(run([o(8, 1215, 15), o(8, 1500, 15)], tap(at(1160), at(1450) + 400), A.KINDS.filter(k => k !== "unseen"))));
console.log("ok awkward");
