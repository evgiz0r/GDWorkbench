// node tests/sectionlook.js -- the section designer (tools/sectionlook.js) and its rules
"use strict";
const assert = require("assert"), SL = require("../tools/sectionlook.js"), B = require("../tools/blockdesigns.js");
const kinds = ["entry", "groove", "build", "drop", "break", "ride"];
// every change level gives one plan per section, signature items owned by one section each (but the shared ones)
for (const change of Object.keys(SL.CHANGE)) {
  const P = SL.plan({ theme: "hellgate", kinds, change, seed: 4, worlds: false });
  assert.strictEqual(P.sections.length, kinds.length, change);
  const own = {}; for (const s of P.sections) for (const x of [...s.props.map(p => "p" + p), ...s.extras.filter(e => e !== "fill" && e !== "light" && !e.startsWith("glow:") && !(s.matFx || []).includes(e) && !(e === "breathe" && (s.matFx || []).length)).map(e => "x" + e)]) (own[x] = own[x] || new Set()).add(s.i);
  assert.ok(Object.values(own).filter(v => v.size > 1).length <= 1, change + ": items are each section's own");
  for (const s of P.sections) if (!s.away) assert.ok(Math.abs(s.sky.hue) <= SL.CHANGE[change].hue, change + ": sky turn within the knob");
}
// new world: no design, spike or saw twice in four sections; the theme's palettes in turn
{ const P = SL.plan({ theme: "hellgate", kinds: ["drop", "break", "break", "drop"], change: "new", seed: 3 });
  for (const k of ["design", "spikes", "saws"]) assert.strictEqual(new Set(P.sections.map(s => s[k])).size, 4, "new world: every section its own " + k);
  assert.strictEqual(new Set(P.sections.map(s => s.material)).size, 4, "new world: every section its own material");
  assert.strictEqual(P.sections[0].material, "forge", "the theme's own material opens");
  assert.strictEqual(P.sections.filter(s => s.away).length, 0, "no playful section, nothing leaves the theme");
  const dim = P.sections.filter(s => s.dim); assert.ok(dim.length === 1 && dim[0].kind === "break" && dim[0].sky.value <= -0.35, "a break dims the mood (a third of the level at most)");
  assert.ok(SL.MATERIALS.hellgate[dim[0].material].dark, "a dim section takes a dark material"); }
// worlds (Evgeni 2026-12-01: "no effects like i saw in the deco"): every new-world section carries a showcase world's
// richness -- the light, a moving pattern, 2+ effects -- and grey materials (ash, bone) only where the plan dims
{ const P = SL.plan({ theme: "hellgate", kinds: ["entry", "groove", "break", "drop", "groove", "drop", "break", "ride"], change: "new", seed: 5 });
  for (const s of P.sections) { assert.ok(s.extras.includes("light") && s.motion && s.motion.style.length, "s" + s.i + ": light + motion");
    assert.ok(s.extras.filter(x => !["light", "fill"].includes(x) && !x.startsWith("glow:")).length >= 2, "s" + s.i + ": 2+ effects (" + s.extras + ")");
    if (SL.MATERIALS.hellgate[s.material].grey) assert.ok(s.dim, "s" + s.i + ": grey " + s.material + " only in a dim section"); }
  assert.deepStrictEqual(SL.offPalette(P.sections), []); }
// the level stays in its theme: only a small playful section goes away (Evgeni 2026-11-30)
{ const kinds = ["entry", "groove", "drop", "groove", "drop"], P = SL.plan({ theme: "hellgate", kinds, change: "new", seed: 2, lens: [60, 200, 80, 40, 80] });
  assert.deepStrictEqual(P.sections.map(s => !!s.away), [false, false, false, true, false], "the short groove, not the long one");
  for (const s of P.sections) if (!s.away) assert.ok(!SL.MATERIALS.hellgate[s.material].away && Math.abs(s.sky.hue) <= 20, "warm everywhere else"); }
// the away material goes to the most playful section, never a drop, and turns its sky
{ const P = SL.plan({ theme: "hellgate", kinds: ["entry", "drop", "groove", "drop"], change: "new", seed: 2 });
  assert.strictEqual(P.sections[2].material, "jade"); assert.ok(Math.abs(P.sections[2].sky.hue) > 90);
  assert.ok(!P.sections[2].extras.includes("lava") && !P.sections[2].props.includes("fire"), "no hell items in the away section"); }
// subtle keeps the hottest and calmest apart but shares looks within a band
{ const P = SL.plan({ theme: "hellgate", kinds: ["break", "break", "drop"], change: "subtle", seed: 1 });
  assert.strictEqual(P.sections[0].design, P.sections[1].design); }
// contrast: a sky brighter than the rims is stepped down
{ const c = SL.contrast({ bg: [240, 200, 180], ground: [100, 80, 60] }, B.PAL.fire); assert.ok(c.ok && c.steps > 0); }
// no pure black: a near-black role comes back in the palette's own hue
{ const d = B.colouredDark([10, 0, 0], B.PAL.fire); assert.ok(Math.max(...d) >= 45 && d[0] > d[2], "dark red, not black: " + d); }
// the sheet-order check runs and finds nothing in an empty level
assert.deepStrictEqual(require("../tools/sheetorder.js").check({ header: "", objects: [] }), []);
// sub-sections: a look every 4 / 2 bars, cuts snapped off structures, gameplay untouched
{ const sp = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../specs/44_hellgate_short.json"), "utf8")), n0 = sp.structures.sections.length, info = JSON.stringify(sp.sectionsInfo), objs = JSON.stringify(sp.objects);
  const r4 = SL.subsections(JSON.parse(JSON.stringify(sp)), 4), r2 = SL.subsections(sp, 2);
  assert(r4.sections > n0 && r2.sections > r4.sections, `sub-sections ${n0} -> ${r4.sections} (4 bars) -> ${r2.sections} (2 bars)`);
  assert.strictEqual(r2.kinds.length, r2.ranges.length); assert(r2.ranges.every(([a, b]) => b > a));
  assert.strictEqual(JSON.stringify(sp.sectionsInfo), info); assert.strictEqual(JSON.stringify(sp.objects), objs);
  const f = sp.structures.sections.map(q => q.from); assert(f.every((x, i) => !i || x > f[i - 1])); }
console.log("sectionlook: ok");
// every material's texture colour stands off its body (tools/blockpattern.js: faint textures read as no dressing)
{ const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; const y = 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };
  for (const [k, m] of Object.entries(SL.MATERIALS.hellgate)) if (m.pal) assert.ok(Math.abs(lum(m.pal.inline) - lum(m.pal.base)) >= 20, k + ": texture colour 20+ L* off the body (" + Math.abs(lum(m.pal.inline) - lum(m.pal.base)).toFixed(0) + ")");
  console.log("sectionlook materials: ok"); }
