// node tests/spikedesign.js -- the spike / saw designs (tools/spikedesign.js): every design dresses a standing, a hanging and a
// side-turned hazard with decoration only, keeps the readability rules, turns with the hazard, and the gallery level clears
// with no press and the same run with or without its designs.
const assert = require("assert");
const SD = require("../tools/spikedesign.js"), { GD } = require("../tools/io.js");

const spike = (o = {}) => Object.assign({ id: 8, x: 300, y: 15, rot: 0, flipX: false, flipY: false, props: { 21: "933" } }, o);
const saw = { id: 89, x: 300, y: 120, rot: 0, flipX: false, flipY: false, props: { 21: "933" } };
let n = 0;
for (const [name, d] of Object.entries(SD.DESIGNS)) {
  const hs = d.kind === "spike" ? [spike(), spike({ flipY: true, y: 285 }), spike({ rot: 90 })] : [saw];
  for (const h of hs) {
    const parts = SD.dress(h, name);
    assert(parts.length > 0, name + ": no parts");
    for (const p of parts) assert.strictEqual(GD.objInfo(p.id).kind, "decoration", `${name}: part ${p.id} is not decoration`);
    const bad = SD.check(parts); assert.strictEqual(bad.length, 0, `${name}: ${bad.map(b => b.why).join("; ")}`);
    // parts stay on the hazard (within 1.5 of its size; a design with faces -- 3D sides, flank spikes -- within 3)
    for (const p of parts) assert(Math.hypot(p.x - h.x, p.y - h.y) <= (d.faces ? 3 : 1.5) * 15 * (d.kind === "saw" ? 2 : 1), `${name}: part ${p.id} strays`);
    n++;
  }
  // the wrong kind gets nothing
  assert.strictEqual(SD.dress(d.kind === "spike" ? saw : spike(), name).length, 0, name + ": dressed the wrong kind");
}
// a hanging spike's inner copy hangs too, and sits on the same side as its base
const up = SD.dress(spike(), "inner")[0], down = SD.dress(spike({ flipY: true, y: 285 }), "inner")[0];
assert(up.y < 15 && !up.flipY, "inner: the standing copy sits low, upright");
assert(down.y > 285 && down.flipY, "inner: the hanging copy sits high, flipped");
// a turned spike's inner copy is turned with it and moved along its base direction (rot 90: base to the left)
const side = SD.dress(spike({ rot: 90 }), "inner")[0];
assert(side.rot === 90 && side.x < 300 && Math.abs(side.y - 15) < 1e-6, "inner: turns with the spike");
// the check catches a part that covers the spike's edge
const big = SD.dress(spike(), "inner")[0]; big._part = Object.assign({}, big._part, { rel: 1 });
assert(SD.check([big]).length > 0, "check: a front part at 1x must be flagged");
// dressAll weights its pick by the design votes (a liked design comes up more often, a disliked one still can)
{ const many = Array.from({ length: 400 }, (_, i) => spike({ x: 300 + 30 * i }));
  // (glow now gets an inner spike in front too, so count the hazards WITHOUT glow's gradient 503)
  const count = w => { const g = SD.dressAll(many, { seed: 3, designs: ["inner", "glow"], weight: w }).filter(p => p.id === 503).length; return many.length - g; };
  const liked = count((k, n) => n === "inner" ? 3 : 1), disliked = count((k, n) => n === "inner" ? 0.25 : 1);
  assert(liked > 250 && disliked > 0 && disliked < 120, `dressAll weights: liked ${liked}, disliked ${disliked} of 400`); }
// every dressed hazard has a front part (GD draws a spike's body black: glow / halo alone read naked, ThroughHell v5.17)
for (const n of Object.keys(SD.DESIGNS)) { const h = SD.DESIGNS[n].kind === "saw" ? { id: 1706, x: 300, y: 45, props: {} } : spike();
  const p = SD.dress(h, n); assert(!p.length || p.some(o => o._part.front), `${n}: no part in front of the hazard`); }
// a saved level's parts are only decoration centred on the hazard on a layer near it: BoringAuto's tetris cells at B3 and a
// square 14 units off a plain spike are not its parts
{ const { GD } = require("../tools/io.js"), h = spike({ x: 600, y: 15 });
  const sq = (x, y, z) => ({ id: 211, x, y, props: { 24: String(z) } });
  const line = Object.assign(sq(606, 12, 3), {}); line.props[128] = "0.07"; line.props[129] = "1.2";
  assert.strictEqual(SD.partsOf([h, sq(600, 15, -1), sq(614, 15, 3), line], GD).length, 0, "partsOf: unrelated squares / a stretched line counted as parts");
  const dressed = SD.partsOf([h, ...SD.strip(SD.dress(h, "glow"))], GD);
  assert(dressed.length >= 2 && dressed.some(q => q._part.front), "partsOf: a glow spike's own parts (behind + the inner spike in front)"); }
// the gallery
const b = SD.gallery({});
assert(b.measures.clears, "gallery dies: " + b.measures.why);
assert(!b.measures.decoChangesRun, "the designs change the run");
assert.strictEqual(b.measures.readability, 0);
console.log(`ok -- ${Object.keys(SD.DESIGNS).length} designs on ${n} hazards (standing, hanging, side-turned, saws); gallery ${b.measures.secs} s, ${b.measures.parts} parts, clears`);
