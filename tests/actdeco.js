// node tests/actdeco.js -- the acts of the living forge (tools/actdeco.js), the waves made of motifs (tools/wavemotif.js) and the
// on-the-music check (tools/beatmarks.js). Evgeni 2026-12-23 on the full Hellgate: a level must feel its song's phases.
"use strict";
const assert = require("assert"), A = require("../tools/actdeco.js"), F = require("../tools/forgedeco.js"), SG = require("../tools/sectiongen.js"), { GD } = require("../tools/io.js");
const o = (id, c, r, x = {}) => ({ id, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {}, ...x }), objects = [];
for (let c = 0; c < 240; c++) for (let r = 0; r < 4; r++) objects.push(o(1, c, r));
for (let c = 70; c < 78; c++) for (let r = 9; r < 14; r++) objects.push(o(1, c, r));
for (let c = 90; c < 110; c++) objects.push(o(1, c, 9));
objects.push(o(8, 30, 4), o(8, 60, 4));
const level = { objects, header: "kA4,0" }, base = { grid: { bpm: 145, t0: 0 }, moments: [{ t: 4 }, { t: 12 }], sectionsInfo: [0, 60, 120, 180].map((f, i) => ({ from: f, to: f + 60, kind: "groove", mode: i % 2 ? "ball" : "cube" })) };
const acts = Object.keys(A.SKINS).slice(0, 4).map((skin, i) => ({ t: i * 5.8, look: Object.keys(A.LOOKS)[i * 3], skin, fx: Object.keys(A.FXS).slice(i * 2, i * 2 + 2) }));
const n = F.dress(level, F.optionsFor(GD, level, [], { ...base, dress: { style: "forge", acts, bang: { t: 12 } } })).objects;
assert(n.length > 1000, "acts draw: " + n.length);
const LOOKKIND = ["solid", "hazard", "slope", "orb", "pad", "mode", "gravity", "speed"]; assert(!n.some(q => LOOKKIND.includes((GD.objInfo(q.id) || {}).kind)), "deco only");
const ch = q => [21, 22, 23].map(k => +q.props[k] || 0); assert(n.every(q => ch(q).every(c => c <= 1014)), "channels GD has");
assert(n.every(q => String(q.props[57] || "").split(".").every(g => +g <= 9999)), "groups GD has");
assert(!n.some(q => [50, 236, 497, 148, 405].includes(q.id)), "nothing GD pulses by itself");
const sky = i => A.palette(A.LOOKS[acts[i].look]); assert.notDeepStrictEqual(sky(0), sky(1), "each act has its own colours");
// every skin, the names of the first version too, and a light behind the player ("tail", "slash": his 2026-12-23 "too crude") asked for by an old brief changes nothing
const names = Object.keys(A.SKINS), act2 = (l, fx) => F.dress(level, F.optionsFor(GD, level, [], { ...base, dress: { style: "forge", acts: l.map((k, i) => ({ t: i * 5.8, look: "war", skin: k, fx })) } })).objects;
const n2 = act2(names.slice(4), []); assert(n2.length > 1000 && n2.every(q => ch(q).every(c => c <= 1014) && String(q.props[57] || "").split(".").every(g => +g <= 9999)), "the other four skins");
for (const [old, now] of Object.entries(A.ALIAS)) assert.strictEqual(act2([old], []).length, act2([now], []).length, old + " is " + now);
assert.strictEqual(act2(["vein"], ["tail", "slash"]).length, act2(["vein"], []).length, "tail and slash draw nothing");
for (const [k, v] of Object.entries(A.HAZ)) assert(A.SKINS[k] && v.length === 2, "hazards for " + k);
// every group that is moved or turned holds something (triggers for nothing cost as much as an object)
{ const has = new Set(); for (const q of n) for (const g of String(q.props[57] || "").split(".")) has.add(+g); const idle = n.filter(q => (q.id === 901 || q.id === 1346) && !has.has(+q.props[51])); assert(idle.length < 20, "triggers with nothing to move: " + idle.length); }
// every palette is a night: the top of its sky stays dark
for (const [k, L] of Object.entries(A.LOOKS)) assert(Math.max(...L.AIR[0]) < 90, k + " has a dark sky at the top");
// motif waves: planned presses, 45-degree walls and D tiles only where it slides, the same piece for the same seed
const w = (seed, x = {}) => SG.make("motifwave", { verify: false, cols: 70, seed, tier: "normal", bpm: 145, ...x }), a = w(3), b = w(3); assert(a.presses.length >= 4 && JSON.stringify(a.map) === JSON.stringify(b.map), "same seed, same wave");
assert.notStrictEqual(JSON.stringify(a.map), JSON.stringify(w(4).map), "another seed, another wave");
// the light turns inside a part: spaced, never two alike running, on a hit of the song when one is near, and nothing the player reads changes colour
{ const P = 0.4138, r = A.breaths({ marks: [{ t: 0 }, { t: 48 * P }, { t: 96 * P }], period: P, every: 12, impacts: [[13.4 * P, 2], [60 * P, 1]] }), L = r.list; assert.strictEqual(L.length, 6); L.forEach((c, i) => { assert(A.LIGHTS[c.kind]); if (i) assert(c.kind !== L[i - 1].kind && c.t - L[i - 1].t > 4 * P); });
  assert(L[0].hit && Math.abs(L[0].t - 13.4 * P) < 1e-9, "snaps to a hit"); assert.strictEqual(A.breaths({ marks: [{ t: 0 }, { t: 10 * P }], period: P, every: 8 }).list.length, 0, "a short gap stays as it is");
  for (const k of Object.keys(A.LIGHTS)) for (const [n, l] of Object.entries(A.LOOKS)) for (const role of ["sky", "body", "skin"]) { const c = A.under(k, role, l.AIR[2], l); assert(c.length === 3 && c.every(v => v >= 0 && v <= 255 && Number.isInteger(v)), k + " " + n); if (role === "sky") assert(0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] < Math.max(150, 0.3 * l.AIR[2][0] + 0.59 * l.AIR[2][1] + 0.11 * l.AIR[2][2] + 1), "no glaring sky: " + k + " " + n); }
  const open = { header: level.header, objects: [...objects.filter(q => q.id !== 8 && q.y > 200), o(1, 239, 12)] };   // (a run along the ground to the end)
  const with_ = b => F.dress(open, F.optionsFor(GD, open, [], { ...base, sectionsInfo: [{ ...base.sectionsInfo[0], from: 0, to: 240 }], dress: { style: "forge", breath: b, acts: acts.slice(0, 1) } })), on = with_(6), off = with_(false), hues = (m, c) => m.objects.filter(q => q.id === 899 && +q.props[23] === c).length, C = F.CH;
  assert(/"dusk"/.test(on.notes.join(" ")) && !/"dusk"/.test(off.notes.join(" ")), "breath on / off"); assert(hues(on, C.BODY) > hues(off, C.BODY), "bodies change"); for (const c of [C.HB, C.HZ, C.HL, C.RIM, C.LIP, C.KILL, C.TEETH]) if (c) assert.strictEqual(hues(on, c), hues(off, c), "channel " + c + " is left alone"); }
// works: machines in a big wall, whole inside it; none where there is no room
{ const WW = require("../tools/wallworks.js"), dig = (w, h) => { const out = []; let g = 5000; const r = WW.works({ put: (id, x, y, q) => { const v = { id, x, y, q }; out.push(v); return v; }, mark: q => q, tri: () => {}, T: new Proxy({}, { get: () => () => ({ props: {} }) }), grp: () => ++g, beats: Array.from({ length: 40 }, (_, i) => i * 0.4), xOfT: t => t * 311, P: 0.4, CH: F.CH, x0: 0, x1: w, inside: (x, y) => x > 0 && x < w && y > 0 && y < h, yAt: () => h / 2, kindsAt: () => ["carts", "press"], z: "T1", zo: 2, groups: new Map() }); return { r, out }; };
  const big = dig(1600, 260), thin = dig(1600, 40); assert(big.r.list.length >= 2 && big.out.length > 20, "works in a big wall"); assert(big.r.list.every((w, i) => !i || w.kind !== big.r.list[i - 1].kind), "neighbours differ"); assert.strictEqual(thin.r.list.length, 0, "no room, no works");
  // what travels stays inside its cut-away the whole way (2026-12-23: pieces showed on the wall one step outside the mouth)
  const beats = Array.from({ length: 30 }, (_, i) => i * 0.4), G = new Map(), out = [], ev = []; let g = 5000; const r = WW.works({ put: (id, x, y, q) => { const v = { id, x, y, q }; out.push(v); return v; }, mark: q => q, tri: () => {}, T: { move: (x, k, dx, dy) => { ev.push({ x, k, dx, dy }); return { props: {} }; } }, grp: () => ++g, beats, xOfT: t => t * 311, P: 0.4, CH: F.CH, x0: 0, x1: 3400, inside: (x, y) => x > 0 && x < 3400 && y > 0 && y < 300, yAt: () => 150, kindsAt: () => ["carts", "links", "hammers"], z: "T1", zo: 2, groups: G });
  WW.triggers(G, beats, t => t * 311); let seen = 0;
  for (const q of out) { const k = (q.q.groups || [])[0], M = ev.filter(e => e.k === k).sort((a, b) => a.x - b.x); if (!k || !M.some(e => Math.abs(e.dx) > 20)) continue; const w = r.list.find(w => Math.abs(q.y - w.y) < 32 && q.x > w.x0 - 60 && q.x < w.x1 + 60) || { d: 1 }; let at = q.x, lo = at, hi = at; for (const e of M) { at += e.dx; lo = Math.min(lo, at); hi = Math.max(hi, at); }
    if (w.d) continue; seen++; assert(lo >= w.x0 + 5 && hi <= w.x1 - 5, `a ${w.kind} piece leaves its cut-away: ${lo.toFixed(0)}..${hi.toFixed(0)} in ${w.x0}..${w.x1}`); } assert(seen > 10, "travelling pieces seen: " + seen); }
// wave surfaces: the face a D tile reaches is a slide, the one without kills, the far side of a block is neither
{ const WS = require("../tools/wavesurf.js"), OL = require("../tools/outline.js"), cells = new Set(); for (let c = 0; c < 20; c++) cells.add(c + ",0"); cells.add("9,1"); const path = Array.from({ length: 300 }, (_, i) => ({ mode: "wave", x: 20 + i * 2, y: 75 })), objs = [2, 3, 4].map(c => ({ id: 1755, x: c * 30 + 15, y: 15, props: {} }));
  const f = WS.faces({ path, objs, lps: OL.loops(cells, []), solidAt: OL.solidAt(cells, new Map()) }), top = (x, y) => (f.find(p => Math.abs(p.n[1]) > 0.9 && p.n[1] < 0 && Math.abs(p.a[1] - y) < 1 && Math.min(p.a[0], p.b[0]) <= x && Math.max(p.a[0], p.b[0]) >= x) || {}).cls;
  assert.strictEqual(top(100, 30), "slide"); assert.strictEqual(top(220, 30), "kill"); const side = f.filter(p => Math.abs(p.n[0]) > 0.9 && p.cls && p.a[0] > 60 && p.a[0] < 540).map(p => p.cls).sort(); assert.deepStrictEqual(side, ["back", "kill"], "a block's front kills, its back does not matter: " + side); }
console.log(`actdeco: ok (${n.length} objects, ${Object.keys(A.LOOKS).length} looks, ${Object.keys(A.SKINS).length} skins)`);
