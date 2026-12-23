// node tests/objopt.js -- tools/objopt.js keeps the look and the play: what it may drop / merge / join, and what it must leave
"use strict";
const assert = require("assert"), OO = require("../tools/objopt.js");
const sq = (x, y, p = {}) => ({ id: 211, x, y, props: Object.assign({ 1: "211", 2: String(x), 3: String(y), 21: "700", 24: "5", 25: "4" }, p) });
const run = objs => { const L = { header: "kA2,0", objects: objs }; const r = OO.opt(L); return { r, L }; };

// a far object holds the level's end and the sky line: nothing at the extremes is touched
const far = () => ({ id: 1, x: 9000, y: 9000, props: { 1: "1", 2: "9000", 3: "9000" } });

// duplicates: two identical squares -> one; a trigger copy stays
{ const { r } = run([sq(0, 0), sq(0, 0), { id: 901, x: 0, y: 0, props: { 1: "901", 51: "5" } }, { id: 901, x: 0, y: 0, props: { 1: "901", 51: "5" } }, far()]);
  assert.strictEqual(r.dup, 1); }

// merge: three touching squares in a row -> one stretched square of 3 blocks
{ const { r, L } = run([sq(15, 15), sq(45, 15), sq(75, 15), far()]);
  assert.strictEqual(r.merged, 2); const m = L.objects.find(o => o.id === 211);
  assert.strictEqual(+m.props[128], 3); assert.strictEqual(m.x, 45); }
// ... but not past the span cap (GD culls by the centre: a long strip vanishes at the screen edge)
{ const a = []; for (let i = 0; i < 20; i++) a.push(sq(15 + 30 * i, 15)); a.push(far());
  const { L } = run(a); assert(L.objects.filter(o => o.id === 211).every(o => 30 * +(o.props[128] || 1) <= 150 + 1e-6)); }
// ... not across another object of the same layer and order between them (its draw order would change)
{ const { r } = run([sq(15, 15), { id: 1764, x: 30, y: 15, props: { 1: "1764", 2: "30", 3: "15", 24: "5", 25: "4" } }, sq(45, 15), far()]);
  assert.strictEqual(r.merged, 0); }
// ... translucent overlapping squares stay apart (an overlap of two half-faded squares draws darker)
{ const { r } = run([sq(15, 15, { 35: "0.5" }), sq(30, 15, { 35: "0.5" }), far()]); assert.strictEqual(r.merged, 0); }
// ... a group a rotate trigger turns stays (it turns each object about its own centre)
{ const { r } = run([sq(15, 15, { 57: "9" }), sq(45, 15, { 57: "9" }), { id: 1346, x: 0, y: 0, props: { 1: "1346", 51: "9" } }, far()]);
  assert.strictEqual(r.merged, 0); }

// covered: a deco square under an opaque square on a higher layer goes; one with a group, or only partly under, stays
{ const { r } = run([sq(15, 15, { 24: "3", 25: "1", 128: "0.5", 129: "0.5" }), sq(15, 15, { 24: "5" }), sq(200, 15, { 24: "3", 25: "1", 57: "4" }),
    sq(200, 15, { 24: "5" }), sq(400, 15, { 24: "3", 25: "1" }), sq(420, 15, { 24: "5" }), far()]);
  assert.strictEqual(r.covered, 1); }
// ... not when the layer is not written on both (GD's per-object default and the viewer's 0 disagree)
{ const a = sq(15, 15, { 128: "0.5", 129: "0.5" }); delete a.props[24]; const { r } = run([a, sq(15, 15, { 24: "9" }), far()]); assert.strictEqual(r.covered, 0); }
// ... not under a cover on a translucent channel
{ const { r } = run([sq(15, 15, { 24: "3", 25: "1", 128: "0.5", 129: "0.5" }), sq(15, 15, { 24: "5", 21: "800" }),
    { id: 899, x: 0, y: 0, props: { 1: "899", 23: "800", 35: "0.5" } }, far()]); assert.strictEqual(r.covered, 0); }

// groups: two groups moved by the very same trigger copies become one, the copies go
{ const mv = g => ({ id: 901, x: 100, y: 0, props: { 1: "901", 51: g, 10: "1", 28: "30" } });
  const { r, L } = run([sq(15, 15, { 57: "11" }), sq(300, 300, { 57: "12" }), mv("11"), mv("12"), far()]);
  assert.strictEqual(r.groups, 1); assert.strictEqual(r.triggers, 1);
  assert.strictEqual(new Set(L.objects.filter(o => o.id === 211).map(o => o.props[57])).size, 1); }
// ... not when the triggers differ, or a spawn trigger names one of them
{ const mv = (g, t) => ({ id: 901, x: 100, y: 0, props: { 1: "901", 51: g, 10: t } });
  assert.strictEqual(run([sq(15, 15, { 57: "11" }), sq(300, 300, { 57: "12" }), mv("11", "1"), mv("12", "2"), far()]).r.groups, 0);
  assert.strictEqual(run([sq(15, 15, { 57: "11" }), sq(300, 300, { 57: "12" }), mv("11", "1"), mv("12", "1"),
    { id: 1268, x: 0, y: 0, props: { 1: "1268", 51: "12" } }, far()]).r.groups, 0); }

// turned pieces as a builder makes them (rot in the field, no key 6 yet): slanted stripes in a row never become one bar, and the
// two bars of an X are not duplicates (Hellgate 1:34 v25's first make, 2026-12-21); a square turned by 90 merges straight
{ const t = (x, rot, e) => Object.assign(sq(x, 15, e), { rot });
  assert.strictEqual(run([t(15, 45), t(45, 45), t(75, 45), far()]).r.merged, 0);
  assert.strictEqual(run([t(15, 45, { 129: "0.3" }), t(15, -45, { 129: "0.3" }), far()]).r.dup, 0);
  const { r, L } = run([t(15, 90), t(45, 90), far()]); assert.strictEqual(r.merged, 1);
  const q = L.objects.find(o => o.id === 211 && o.x === 30); assert(q && !q.rot && q.props[128] === "2", JSON.stringify(q)); }
// objects a builder has just made carry their turn in o.rot, not in key 6: turned apart they are no copies, a turned bar merges
// as it stands, and the two sides of a notch stay two lines
{ const T = (x, y, rot, p) => Object.assign(sq(x, y, p), { rot, flipX: false, flipY: false });
  assert.strictEqual(run([T(15, 15, 90, { 128: "2" }), T(15, 15, 0, { 128: "2" }), far()]).r.dup, 0);
  const n = run([T(28.2, 60, -90, { 128: "2", 129: "0.12" }), T(61.8, 60, 90, { 128: "2", 129: "0.12" }), far()]);
  assert.strictEqual(n.r.merged, 0); assert.strictEqual(n.r.dup, 0);
  const { r, L } = run([T(15, 30, 90, { 128: "2", 129: "0.12" }), T(15, 90, -90, { 128: "2", 129: "0.12" }), far()]), m = L.objects.find(o => o.id === 211);
  assert.strictEqual(r.merged, 1); assert.strictEqual(m.rot, 0); assert(Math.abs(+m.props[128] - 0.12) < 1e-6 && Math.abs(+m.props[129] - 4) < 1e-6); }

// nothing to do: the level comes back the same
{ const a = [sq(15, 15), sq(200, 200, { 21: "701" }), far()], s = JSON.stringify(a); const { r, L } = run(a);
  assert.strictEqual(r.before, r.after); assert.strictEqual(JSON.stringify(L.objects), s); }
console.log("ok: objopt drops duplicates, covered deco and twin groups, merges squares within the span cap, and leaves every unsafe case");
