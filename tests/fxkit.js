// node tests/fxkit.js -- the effects kit (tools/fxkit.js): its lab plays the same with and without it, nothing in it can be touched,
// the viewer reads the player's jumps and landings, reactions leave nothing displaced; and the "alive" check tells them apart.
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const { GD, writeGdlvl } = require("../tools/io.js"), LAB = require("../tools/fxkitlab.js"), KIT = require("../tools/fxkit.js"), VFX = GD.VFX || require("../lib/vfx.js").VFX || require("../lib/vfx.js");
const b = LAB.build(), run = o => GD.run(GD.makeWorld(o, b.header), b.events), full = run(b.objects);
assert(full.done, "the dressed lab clears");
const plain = run(b.bare.concat(b.fx.filter(o => o.id !== 1913))).path;
assert(b.run.path.every((s, i) => s.x === plain[i].x && s.y === plain[i].y), "the effects (zooms aside) leave the run as it is, tick for tick");
for (const o of b.fx) { const i = GD.objInfo ? GD.objInfo(o.id) : require("../lib/objects.js").objInfo(o.id); assert(!i || !["solid", "hazard", "orb", "pad", "portal", "slope"].includes(i.kind), `effect object ${o.id} is ${i && i.kind}`); }
const own = new Set(b.bare.flatMap(o => String(o.props[57] || "").split(".").filter(Boolean)));
for (const o of b.fx) { const g = o.props[51]; if (g) assert(+g <= 9999 && !own.has(g), `trigger ${o.id} aims at group ${g}`); }
const ev = VFX.playEvents(b.run.path, b.objects), n = c => ev.filter(e => e.codes.includes(c)).length;
assert.strictEqual(n(12), 7, "seven jumps read"); assert.strictEqual(n(8), 1, "one orb used"); assert.strictEqual(n(4), 7, "seven landings read");
// what the first GD run (2026-12-23) taught: GD hides a layer's blending pieces under its plain ones, fades small pieces at the
// screen's sides unless told not to, and pulses some discs with the music; a robot's jump is event 13
assert(!require("../tools/blendlayer.js").check({ header: b.header, objects: b.fx.filter(o => o.props[24] === "5") }).covered, "no light hidden under a panel");
for (const o of b.fx) if ([211, 693, 1293, 1764].includes(o.id)) assert(o.props[64] === "1" && o.props[67] === "1", "drawn pieces do not fade at the screen's sides");
assert(!b.fx.some(o => [497, 236, 50, 148, 405].includes(o.id)), "no disc GD pulses by itself"); assert.deepStrictEqual(KIT.EV.jump, [12, 13]);
{ const M = require("../tools/fxmodeslab.js").build(), E = VFX.playEvents(M.run.path, M.objects), of = c => E.filter(e => e.codes.includes(c)).length;   // GD's own counts
  assert.deepStrictEqual([13, 15, 16, 17, 18, 19, 20, 21, 22].map(of), [3, 2, 21, 20, 3, 4, 3, 2, 3], "ship, wave and the rest read as GD fired them (ship: 20 in its room and the press at its gate; UFO: GD had 3)"); }
// a reaction's way out and way back add up to nothing
{ const FX = require("../tools/effects.js"), c = FX.context({ path: b.run.path, hue: 0, group0: 6000, ch0: 750 }), mv = KIT.react(c, { on: "land", x0: 30, x1: 300, group: 6500, dy: -9 }).filter(o => o.id === 901);
  assert.strictEqual(mv.length, 2); assert.strictEqual(mv.reduce((a, o) => a + +o.props[29], 0), 0); }
for (const k of Object.keys(KIT.doc)) assert.strictEqual(typeof KIT[k], "function", k);
// alive: the dressed lab beats the bare one
{ const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxkit")), put = (n, objects) => { const f = path.join(dir, n + ".gdlvl"); writeGdlvl(f, GD.newRecord(n, ""), { header: b.header, objects: objects.map(o => ({ ...o, props: { ...o.props } })) }); return f; };
  const A = require("../tools/alive.js"), low = f => A.check(f).issues.length, dressed = low(put("dressed", b.objects)), bare = low(put("bare", b.bare)); assert(dressed < bare, `alive: dressed ${dressed} low, bare ${bare}`); fs.rmSync(dir, { recursive: true }); }
console.log(`ok fxkit: ${Object.keys(KIT.doc).length} effects, ${b.fx.length} objects, run unchanged, ${ev.length} player events read`);
