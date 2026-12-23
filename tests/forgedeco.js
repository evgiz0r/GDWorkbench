// node tests/forgedeco.js -- the living forge (tools/forgedeco.js) and the looks Evgeni turned down (2026-12-21): deco only (the
// route plays the same), structures that move on the beats, nothing outside GD's channels / groups, no camera frame or
// popping rectangles picked by any chooser.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const F = require("../tools/forgedeco.js"), M = require("../tools/moments.js"), { GD } = require("../tools/io.js");

// a short layout: a floor with a step, a hanging roof piece, a floating island, two spikes, one saw
const o = (id, c, r, x = {}) => ({ id, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {}, ...x }), objects = [];
for (let c = 0; c < 120; c++) for (let r = 0; r < 4; r++) objects.push(o(1, c, r));
for (let c = 70; c < 78; c++) for (let r = 9; r < 14; r++) objects.push(o(1, c, r));
for (let c = 50; c < 54; c++) objects.push(o(1, c, 9));
objects.push(o(8, 30, 4), o(8, 60, 4), o(88, 90, 10));
const level = { objects, header: "kA4,0" };
const spec = { dress: "forge", grid: { bpm: 145, t0: 0 }, moments: [{ t: 4 }], sectionsInfo: [{ from: 0, to: 60, kind: "groove", mode: "cube" }, { from: 60, to: 120, kind: "drop", mode: "cube" }], scene: "x", areafx: true, structures: { sections: [] } };

// the spec keys of the old dressing come off, only for the forge
const b = F.bareSpec(spec); assert(b.structures === false && !b.scene && !b.areafx && b.dress === "forge"); assert.strictEqual(F.bareSpec({ scene: "x" }).scene, "x");
assert.deepStrictEqual(F.apply({ objects: [], header: "" }, [], { structures: true }), [], "a level without \"dress\": \"forge\" is left alone");

const r = F.dress(level, F.optionsFor(GD, level, [], spec)), n = r.objects;
assert(n.length > 200, "draws something: " + n.length);
// deco only: no object the physics can touch
const solid = n.filter(q => { const k = (GD.objInfo(q.id) || {}).kind; return ["solid", "hazard", "slope", "orb", "pad", "mode", "gravity", "speed"].includes(k); });
assert.deepStrictEqual([...new Set(solid.map(q => q.id))], [], "no gameplay object added");
const run = os => GD.run(GD.makeWorld(os, level.header), []).path.map(s => s.x.toFixed(2) + "," + s.y.toFixed(2)).join(" ");
assert.strictEqual(run(level.objects), run(level.objects.concat(n)), "plays the same");
// GD's limits
for (const q of n) { const p = q.props || {}; for (const k of [21, 22, 23]) if (p[k] != null) assert(+p[k] >= 1 && +p[k] <= 1014, "channel " + p[k]);
  for (const g of String(p[57] || "").split(".").concat(p[51] || [])) if (g !== "") assert(+g < 10000, "group " + g); }
// the structures move: move / rotate triggers on many different moments, most of them on a beat or half beat
const mv = n.filter(q => q.id === 901 || q.id === 1346); assert(mv.length >= 20, "motion triggers: " + mv.length);
assert(new Set(mv.map(q => Math.round(q.x / 30))).size >= 10, "spread over the level");

// two windows never run into each other, whatever run of the wall they sit in (g207): a stepped wall, openings 85 x 53 units
{ const st = []; for (let c = 0; c < 90; c++) { const h = 5 + [0, 1, 3, 2, 4, 1, 5, 3][Math.floor(c / 4) % 8]; for (let y = 0; y < h; y++) st.push(o(1, c, y)); }
  const L2 = { objects: st, header: "kA4,0" }, w2 = F.dress(L2, F.optionsFor(GD, L2, [], spec)).objects.filter(q => q.id === 211 && +q.props[21] === F.CH.FRAME && Math.abs(30 * (+q.props[128] || +q.props[32] || 1) - 85) < 1);
  let hit = 0; for (const a of w2) for (const z of w2) if (a.x < z.x && Math.abs(a.x - z.x) < 115 && Math.abs(a.y - z.y) < 75) hit++;
  assert(w2.length >= 4, "windows: " + w2.length); assert.strictEqual(hit, 0, hit + " pairs of windows overlap"); }

// the lake goes on past the level's end (Hellgate 1:34 v25: it stopped in the middle of the last view): nothing of it stands past
// the end in the file (GD ends a level at its furthest object), the last screen is moved into place as the level starts
{ const L3 = { objects: Array.from({ length: 160 }, (_, c) => o(1, c, 6)), header: "kA4,0" }, w3 = GD.makeWorld(L3.objects, L3.header), ex = GD.run(w3, []).path.pop().x;
  const d3 = F.dress(L3, F.optionsFor(GD, L3, [], spec)).objects, tail = d3.find(q => q.id === 901 && q.x < 5 && +q.props[28] === 1500);
  assert(tail, "a tail group moved in at the start"); const at = d3.filter(q => q.id === 211 && String(q.props[57] || "").split(".").includes(tail.props[51])).map(q => q.x + 1500);
  assert(Math.max(...at) > ex + 500, "lava to " + Math.max(...at) + ", end " + ex);
  assert(!d3.some(q => q.id === 211 && +q.props[21] === F.CH.LAVA && q.x > ex + 30), "no lava stands past the end"); }

// the places behind the play (tools/hellscenes.js; Evgeni 2026-12-22: "need more background deco variation"): every scene builds
// and moves, no discs or rings, nothing past the end, and a long level is somewhere else in each part
{ const H = require("../tools/hellscenes.js"), LONG = 9000, L4 = { objects: Array.from({ length: LONG / 30 }, (_, c) => o(1, c, 1)), header: "kA4,0" };
  const S6 = Array.from({ length: 6 }, (_, i) => ({ i, from: i * 50, to: (i + 1) * 50, kind: "break" })), d4 = F.dress(L4, F.optionsFor(GD, L4, [], Object.assign({}, spec, { sectionsInfo: S6 })));
  const line = d4.notes.find(x => /^places/.test(x)), pl = line.replace(/^places: /, "").split(", ").map(x => (/ s (\w+) \//.exec(x) || [])[1]).filter(Boolean);
  assert(new Set(pl).size >= 5, line); pl.forEach((q, i) => assert(!i || q !== pl[i - 1], "the same place twice: " + line));
  for (const name of Object.keys(H.SCENES)) { assert(H.DOC[name] && H.ORDER.includes(name), name + " has no line in DOC / ORDER");
    const q = F.dress(L4, Object.assign(F.optionsFor(GD, L4, [], Object.assign({}, spec, { sectionsInfo: S6 })), { scenes: [name, name === "city" ? "castle" : "city"] })).objects;
    assert(Math.max(...q.filter(v => v.id === 211 || v.id === 693).map(v => v.x)) < LONG + 60, name + ": something stands past the level's end");
    assert(!q.some(v => [1764, 1765, 497, 236, 725].includes(v.id)), name + ": a disc or ring behind the play"); } }

// its lights show in GD (blending adds the opacity squared): no channel under dimglow's floor
{ const L5 = { objects: Array.from({ length: 160 }, (_, c) => o(1, c, 1)), header: "kA4,0" }, d5 = F.dress(L5, F.optionsFor(GD, L5, [], spec));
  assert.deepStrictEqual(require("../tools/dimglow.js").of({ objects: [...L5.objects, ...d5.objects], header: d5.header }), [], "a light GD hides"); }

// WHAT HE TURNED DOWN: "i dont like that rectangular deco that pops up between background and strcutures its bad, same for the
// "camera: deco" -- never in the orchestrator's sets nor typebuild's effect lists
for (const e of [...M.SETS.flat(), ...M.BIG]) assert(!M.PLAIN.includes(e), e + " is picked again");
const tb = fs.readFileSync(path.join(__dirname, "..", "tools", "typebuild.js"), "utf8"), fx = /const FX_OF = (.*)/.exec(tb)[1];
for (const e of ["screenFrame", ...M.PLAIN]) assert(!fx.includes('"' + e + '"'), e + " in typebuild FX_OF");
// nothing that moves looks like a mistake while in view (GD pictures, 2026-12-23): a structure falls only over open lava, never onto the
// floor under it; one that carries a pad does not ride in without it
{ const num = (r2, w) => +new RegExp("(\\d+) " + w).exec(r2.notes.join(" "))[1], dress = (floor, extra) => { const v = []; for (let c = 0; c < 160; c++) if (floor(c)) for (let r = 0; r < 4; r++) v.push(o(1, c, r));
    for (let c = 60; c < 68; c++) v.push(o(1, c, 5)); for (let c = 100; c < 105; c++) v.push(o(1, c, 12), o(1, c, 13)); const L = { objects: [...v, ...extra], header: "kA4,0" }; const op = F.optionsFor(GD, L, [], spec); op.path = Array.from({ length: 1600 }, (_, i) => Object.assign({}, op.path[0], { x: i * 3, y: 135 })); return F.dress(L, op); };
  const lava = dress(c => c < 57 || c > 70, []), low = dress(() => true, []), rise = num(lava, "rise ahead"), padded = num(dress(c => c < 57 || c > 70, [o(35, 102, 11, { rot: 180, y: 357 })]), "rise ahead");
  assert(rise > padded, `a structure with a pad waits in its place (${rise} -> ${padded})`); assert(num(lava, "collapse behind") > 0, "it falls into open lava"); assert.strictEqual(num(low, "collapse behind"), 0, "no fall onto a floor"); }
console.log(`forgedeco: ok (${n.length} objects, ${mv.length} motion triggers)`);
