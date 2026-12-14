// node tests/bgart.js -- the background art kit (tools/bgart.js): every scene builds over a 60-block section under its
// object budget, channels / groups in GD's range, layers never hazard black, sky tiles edge to edge, no bare triangle seams.
const assert = require("assert");
const B = require("../tools/bgart.js"), TS = require("../tools/triseams.js"), HC = require("../tools/hazcontrast.js");
const luma = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
for (const name of Object.keys(B.SCENES)) {
  const r = B.scene(name, 3000, 3000 + 60 * 30, { seed: 5, xLock: 2100, fade: [3000, 4800] });
  assert(r.count > 200 && r.count < 4200, `${name}: ${r.count} objects`);
  for (const o of r.objects) { const p = o.props || {}; if (p[21]) assert(+p[21] >= 1 && +p[21] <= 999, `${name}: channel ${p[21]}`);
    for (const g of String(p[57] || "").split(".").filter(Boolean)) assert(+g >= 1 && +g <= 9999, `${name}: group ${g}`); }
  // every layer draws something (12-14: a building's first piece became its 3D side and the city row stopped after one building)
  B.SCENES[name].layers.forEach((L, i) => ["frame", "orb", "focal"].includes(L.row) || assert(r.objects.filter(o => String((o.props || {})[57] || "").split(".").includes(String(6100 + 1 + i))).length >= 6, `${name}: layer ${i} ${L.row} draws almost nothing`));
  for (const L of B.SCENES[name].layers) assert(luma(B.layerColour(B.SCENES[name].pal, L).map(q => Math.max(0, q - 38))) >= 54, `${name}: layer ${L.row} near black`);
  const sky = r.objects.filter(o => o.id === 1293 && +(o.props || {})[21] === r.sky).sort((a, b) => a.x - b.x);
  for (let i = 1; i < sky.length; i++) { const w = q => 15 * +((q.props || {})[128] || 1); assert(sky[i].x - w(sky[i]) >= sky[i - 1].x + w(sky[i - 1]) - 1, `${name}: sky tiles overlap`); }
  // nothing wider than 152 units but disks: GD culls an object by its centre, so a wide strip vanished whole and flashed (GD run 2026-12-13)
  for (const o of r.objects) if (o.id === 211 || o.id === 1293) { const p = o.props || {}, w = (o.id === 1293 ? 15 : 30) * +(p[128] || 1);
    if (!o.rot || Math.abs(o.rot) < 1) assert(w <= 152.5, `${name}: ${o.id} ${w.toFixed(0)} wide at x ${o.x}`); }
  // fully our own: opaque sky cover over the whole view height, so GD's background texture never shows
  assert(r.objects.some(o => o.id === 211 && o.y > 800 && (o.props || {})[24] === "-5"), `${name}: no sky cover`);
  // the sky is opaque short rows (GD culls by centre in y too: laptop run 4 lost a 150-tall cover row along the top)
  assert(r.objects.filter(o => o.id === 211 && (o.props || {})[57] === "6100").every(o => +o.props[129] * 30 <= 54), `${name}: a sky row taller than 54`);
  assert(!r.objects.some(o => o.id === 1293 && (o.props || {})[57] === "6100"), `${name}: a 1293 gradient in the sky`);
  const level = { header: {}, objects: r.objects };
  if (TS.check) { const t = TS.check(level); const bad = Array.isArray(t) ? t : (t.bare || t.spots || []); assert.strictEqual(bad.length, 0, `${name}: ${bad.length} bare triangle seams`); }
}
console.log("bgart ok:", Object.keys(B.SCENES).join(", "));
