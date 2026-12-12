// node tests/outline_spikes.js -- GD 2.2's outline spikes (3034-3037, gdh_spike_01..04) are hazards in the sim, with boxes
// that shrink with the sprite (30 / 20 / 15 / 10), not decoration (they fell through to decoration until 2026-12-12).
// The boxes are guessed (sure:false); 3037's width 4 is measured (GDLM options lab, 2026-12-12: tests/options165.js).
const assert = require("assert");
const GD = Object.assign({}, require("../lib/objects.js"), require("../lib/physics.js"));
const sizes = { 3034: 12, 3035: 8, 3036: 6, 3037: 4 };
let prev = Infinity;
for (const id of [3034, 3035, 3036, 3037]) {
  const d = GD.objInfo(id);
  assert.strictEqual(d.kind, "hazard", id + " is a hazard");
  assert.strictEqual(d.sure, false, id + " stays unconfirmed");
  assert.strictEqual(d.hit.h, sizes[id], id + " box height");
  assert.ok(d.hit.h < prev, "smaller sprite, smaller box"); prev = d.hit.h;
  if (id === 3037) assert.strictEqual(d.hit.w, 4, "3037 width as measured in GD");
}
// a cube running along the ground into one dies; one beside its row lives
const lvl = (y) => ({ objects: [{ id: 3034, x: 300, y }], header: {} });
const run = L => { const w = GD.makeWorld(L.objects.map(o => Object.assign({ rot: 0, props: {} }, o)), L.header); const q = GD.run(w, []); return q.path[q.path.length - 1]; };
const hit = run(lvl(15)), miss = run(lvl(200));
assert.ok(hit.dead && hit.x < 320, "runs into an outline spike on the ground and dies: " + hit.x + " " + hit.why);
assert.ok(!(miss.dead && miss.x < 400), "one high above the ground is not in the way");
console.log("outline spikes: ok");
