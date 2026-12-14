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
// a scene switch never mixes two worlds' scenery (2026-12-14: underwater -> hell, both at half alpha for ~1.5 s): the outgoing
// scenery is out before the incoming scenery starts in; the incoming sky / under rows are in before the outgoing ones go
{ const v = 311.6, W = 820, A = B.scene("underwater", 0, 3000, { ch0: 520, g0: 6100, seed: 1, order: 0, fade: [0, 3000] }),
    Bs = B.scene("hell", 3000, 6000, { ch0: 540, g0: 6120, seed: 2, order: 1, fade: [3000, 1e7] });
  const fades = (r, to) => r.objects.filter(o => o.id === 1007 && +o.props[35] === to && o.x > 0);
  const span = (r, to, gs) => fades(r, to).filter(o => gs.includes(+o.props[51])).map(o => [o.x, o.x + +o.props[10] * v]);
  const baseA = [6100, ...B.SCENES.underwater.layers.map((L, i) => L.row === "under" ? 6101 + i : 0).filter(Boolean)];
  const baseB = [6120, ...B.SCENES.hell.layers.map((L, i) => L.row === "under" ? 6121 + i : 0).filter(Boolean)];
  const scA = A.groups.filter(g => !baseA.includes(g)), scB = Bs.groups.filter(g => !baseB.includes(g));
  const outEnd = Math.max(...span(A, 0, scA).map(q => q[1])), inStart = Math.min(...span(Bs, 1, scB).map(q => q[0]));
  assert(outEnd <= inStart + 1, `scene switch mixes scenery: out ends ${outEnd.toFixed(0)}, in starts ${inStart.toFixed(0)}`);
  const skyIn = Math.max(...span(Bs, 1, baseB).map(q => q[1])), skyOut = Math.min(...span(A, 0, baseA).map(q => q[0]));
  assert(skyIn <= skyOut + 1, `old sky gone before the new one is in: ${skyOut.toFixed(0)} < ${skyIn.toFixed(0)}`); }
console.log("bgart ok:", Object.keys(B.SCENES).join(", "));
