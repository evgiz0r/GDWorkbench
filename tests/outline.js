// node tests/outline.js -- tools/outline.js: loops through slopes and steps, inlines join at every corner
const OL = require("../tools/outline.js"), assert = require("assert");
let ok = 0; const t = (name, f) => { f(); console.log("ok   " + name); ok++; };
// a step: two cells on row 0, one on row 1 at the right, a slope rising into it from the left
const cells = new Set(["0,0", "1,0", "2,0", "2,1"]), slopes = [{ c: 1, r: 1, flipX: false, flipY: false }];
const lps = OL.loops(cells, slopes);
t("one loop for one structure", () => assert.strictEqual(lps.length, 1));
t("the slope is part of the loop (a diagonal edge)", () => assert.ok(lps[0].some(e => e.a[0] !== e.b[0] && e.a[1] !== e.b[1])));
t("a pinch keeps two loops", () => assert.strictEqual(OL.loops(new Set(["0,0", "1,1"])).length, 2));
const segs = OL.inlines(lps, [[6, 2, "L"]], { solid: OL.solidAt(cells, new Map(slopes.map(s => [s.c + "," + s.r, s]))) });
t("every inline end touches the next one", () => {
  const ends = s => { const a = -s.rot * Math.PI / 180, u = [Math.cos(a), Math.sin(a)]; return [-1, 1].map(k => [s.x + k * u[0] * s.len * 15 / 15 / 2 * 1, s.y + k * u[1] * s.len / 2]); };
  for (const s of segs) for (const [x, y] of ends(s)) assert.ok(segs.some(o => o !== s && Math.hypot(o.x - x, o.y - y) <= o.len / 2 + 3), "loose end at " + x + "," + y); });
t("a thin piece drops a deep inline everywhere, never cuts it", () => {
  const c2 = new Set(["0,0", "1,0", "2,0", "0,1", "0,2"]), r = OL.inlines(OL.loops(c2), [[15, 2, "D"]], { solid: OL.solidAt(c2, new Map()) });
  assert.strictEqual(r.length, 0); });
console.log("all ok");
