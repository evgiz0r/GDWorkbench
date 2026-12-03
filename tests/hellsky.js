// node tests/hellsky.js -- the hell ladder background (tools/hellsky.js): every piece behind the play, every channel it uses
// defined, colour fades between sections, embers drift (bob moves), no flashes (no pulse / alpha triggers)
"use strict";
const assert = require("assert"), H = require("../tools/hellsky.js");
const r = H.draw([{ x0: 0, x1: 3000, rung: 0 }, { x0: 3000, x1: 6000, rung: 2 }, { x0: 6000, x1: 9000, rung: 4 }]);
const deco = r.objects.filter(q => q.id !== 899 && q.id !== 901), trig = r.objects.filter(q => q.id === 899);
for (const q of deco) { const z = (q.props || {})[24]; assert(["-1", "-3", "1"].includes(String(z)) || z == null || +z < 0, "behind the play: " + JSON.stringify(q)); }
const used = new Set(deco.map(q => +(q.props || {})[21]).filter(Boolean));
for (const c of used) assert(r.defs[c], "channel " + c + " defined");
assert(trig.length >= 2 * 14, "colour fades at each later section");
assert(r.objects.some(q => q.id === 901), "embers drift");
assert(!r.objects.some(q => q.id === 1006 || q.id === 1007), "nothing flashes");
assert.deepStrictEqual([0, 1, 2, 3, 4, 3, 0], [["break"], ["entry"], ["groove"], ["build"], ["drop", "main"], ["drop", "big"], ["groove", null, true]].map(a => H.rungOf(...a)));
console.log(`ok hellsky: ${r.objects.length} pieces, ${used.size} channels, ${trig.length} colour fades`);
// its channels never overlap another background / props pass that shares the deco stage (2026-11-30: 860-869 met
// themeprops' 860-865 and Hellgate's first mountains took the props' peach)
{ const TP = require("../tools/themeprops.js"), mine = Object.values(H.draw([{ x0: 0, x1: 900, rung: 2 }]).channels);
  for (const c of Object.values(TP.CH)) assert(!mine.includes(c), "hellsky channel " + c + " is also a themeprops channel"); }
// every background scene draws behind the play on defined channels, and sky.bright lifts the colours (2026-12-03: the
// brighter scenes; a syntax slip in one scene once made structdeco skip the whole deco pass with only a quiet "skipped")
{ const dim = H.draw([{ x0: 0, x1: 4000, rung: 2 }], { continuous: true }), lum = c => c.reduce((a, b) => a + b, 0);
  for (const scene of Object.keys(H.SCENES)) { const b = H.draw([{ x0: 0, x1: 4000, rung: 2 }], { continuous: true, scene, bright: 0.35 });
    const d = b.objects.filter(q => q.id !== 899 && q.id !== 901 && q.id !== 1346);
    assert(d.length > 50, scene + ": draws");
    for (const q of d) { const z = +(q.props || {})[24]; assert(!(z > 1), scene + ": behind the play " + JSON.stringify(q)); assert(b.defs[+(q.props || {})[21]] || !(q.props || {})[21], scene + ": channel defined"); }
    assert(lum(b.defs[b.channels.mid].rgb) > lum(dim.defs[dim.channels.mid].rgb), scene + ": bright lifts the mid range"); }
  console.log(`ok hellsky scenes: ${Object.keys(H.SCENES).join(", ")} (bright lifts)`); }
