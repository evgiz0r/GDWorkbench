// node tests/handtools.js -- the hand's tools on a built level (joinseal, mustplay, dashease, calmroute, camplan, gateopen, autoend,
// swapsection.load, playpic, sawblock --row), each on one small cube level made here: they find what is planted, their fix holds, the route still clears.
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const { GD } = require("../tools/io.js"), T = n => require("../tools/" + n + ".js");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "handtools-")), file = path.join(dir, "zz_hand.json"), TPS = 240;
const C = 30 / (10.3761348998 * 30);                                  // seconds a column at 1x
const objects = [["slope", 6, 0], ["slope", 7, 1], ["block", 7, 0]]; for (let c = 8; c < 90; c++) for (const r of [0, 1]) if (!(c >= 30 && c < 32)) objects.push(["block", c, r]);   // a two block hole
objects.push(["spike", 16, 2], ["spike", 45, 2]);
const at = c => c * C, spec = { name: "zz hand", start: { speed: "1x" }, objects, outro: false, signature: false, sectionsInfo: [{ i: 0, from: 0, to: 40, mode: "cube", type: "opencube", tier: "easy", speed: "1x", gen: { W: 40 } }, { i: 1, from: 40, to: 90, mode: "cube", type: "opencube", tier: "easy", speed: "1x", gen: { W: 50 } }] };
const save = p => { spec.seedPresses = p.map(c => ({ t: at(c), hold: 0.05 })); fs.writeFileSync(file, JSON.stringify(spec)); };
save([13.9, 28.9, 37, 43]); const SW = T("swapsection"); let S = SW.load(file);
assert(S.run.done, "the small level clears (dies at block " + (S.run.path[S.run.path.length - 1].x / 30).toFixed(1) + ")"); assert.strictEqual(S.spec.sectionsInfo.length, 2);
const again = rows => { const q = JSON.parse(JSON.stringify(spec)); q.objects.push(...rows); fs.writeFileSync(file, JSON.stringify(q)); const L = SW.load(file); save([13.9, 28.9, 37, 43]); return L; };

// joinseal: the hole between the two floors, level with them; the route is untouched by it
const holes = T("joinseal").seal(S.objs, S.run.path, 20, 40), cells = new Set(holes.map(r => r[1] + "," + r[2]));
for (const k of ["30,0", "31,0"]) assert(cells.has(k), "the hole at " + k + " is closed (kept off the route)"); assert(holes.every(r => r[1] >= 30 && r[1] < 32 && r[2] < 2), "nothing else is"); assert(again(holes).run.done, "clears with the hole closed");

// a LIP: a block sticking out of a step with a slot under it (GDLM 130, 2026-12-23) -> the slot filled
{ const M = T("make"), B = (c, r) => ["block", c, r], wall = []; for (let c = 34; c < 38; c++) for (let r = 0; r < 4; r++) wall.push(B(c, r)); for (let c = 24; c < 33; c++) for (let r = 0; r < 2; r++) wall.push(B(c, r)); wall.push(B(33, 3));
  const way = []; for (let x = 24 * 30; x < 38 * 30; x += 5) way.push({ x, y: 230, mode: "swing" });
  const got = T("joinseal").seal(wall.map(e => M.toObj(e)).flat(), way, 24, 38).filter(r => r[0] === "block").map(r => r[1] + "," + r[2]).sort().join(" "); assert.strictEqual(got, "33,0 33,1 33,2", "the slot under a lip is filled"); }

// mustplay: the hop on bare ground at 37 does nothing; it goes out of the route (or gets a hazard that asks for it)
const A = T("awkward"), L = A.fromLevel(GD, { objects: S.objs, header: S.header }, S.ev, { name: "hand" }), W = T("mustplay").world(L, []); assert(W.clears, "mustplay's world plays the route");
const useless = A.find(L, { only: ["useless"] }); assert(useless.some(f => Math.abs(f.t - at(37)) < 0.1), "the hop that does nothing is found: " + JSON.stringify(useless.map(f => f.t)));

// calmroute: a route that already has room is left as good as it was, and still clears
const CR = T("calmroute"), v = CR.deadly(L, at(43)); assert(v >= 0 && v <= 1); const r = CR.calm(S, L, at(43), { ms: 4000 }); assert(r.now <= r.was, "never worse"); assert(r.L.clears);

// camplan: camera keys only, wider than 1, and the route plays on
const cam = T("camplan"), P = cam.solve(S, { rounds: 1 }); assert(P && P.L.clears, "clears under the planned camera"); assert(P.keys.length > 0 && P.parts.every(p => p.z < 1 && p.z > 0.5), "a zoom out for the part");
assert(Array.isArray(P.roofs), "it says where he holds on to a band's invisible roof");
// camplan --edges: a camera that puts the player at the bottom of the picture is moved back to him, the route untouched
{ const low = again([[1913, 34, 0, { props: { 10: "0.2", 30: "2", 371: "1" } }], [1916, 34, 1, { props: { 10: "0.2", 28: "0", 29: "140", 30: "2", 85: "2" } }], [1916, 60, 1, { props: { 10: "0.2", 28: "0", 29: "0", 30: "2", 85: "2" } }]]);
  const L0 = T("awkward").fromLevel(GD, { objects: low.objs, header: low.header }, low.ev, { name: "edge" }), n0 = cam.near(L0).out; assert(n0.length > 0, "the planted camera leaves him at the edge");
  const E = cam.edges(low); assert(E.fixed.length > 0, "moved"); const worst = q => q.reduce((m, f) => Math.min(m, f.m), 99); assert(worst(E.left) > worst(n0), "further from the edge than before: " + worst(n0) + " -> " + worst(E.left)); }
assert(cam.isCam([1913, 3, 0]) && !cam.isCam(["block", 3, 0]));

// gateopen: a player who lets go / holds / taps, played from a moment of the route
const GO = T("gateopen"), D = GO.wrong(S.w, S, Math.round(at(60) * TPS)); assert.deepStrictEqual(D, [], "open ground: no input kills"); assert.strictEqual(GO.cost(D), 0);
const spiky = GO.wrong(S.w, S, Math.round(at(42) * TPS)); assert(spiky.some(d => d.kind === "let go"), "letting go before the spike at 45 kills"); assert(GO.dying(spiky) > 0 && GO.cost(spiky) <= GO.dying(spiky));

// autoend: the run-out after the last press plays itself on pads, each near a half beat, and the level still ends alive
const AE = T("autoend"), plan = AE.plan(S, { bpm: 145, t0: 0, until: at(88), tries: 3000, seed: 1 }); assert(plan.spots.length >= 2, "pads: " + plan.spots.length); assert(plan.best.err < 0.05, "on the beat");
const put = AE.put(S, plan, {}); assert(put.N.run.done, "the auto ending clears with nothing pressed after the last click");

// dashease: a dash orb over a pit, its three timings in ms either side; a route with none has no rows
const DE = T("dashease"); assert.deepStrictEqual(DE.dashes(GD, S.w, S.ev), []); assert.deepStrictEqual(DE.tightOf({ jump: [100, 100], press: [20, 90], release: [100, 100] }), ["press"]);

// playpic: a picture with the route in it
const pic = T("playpic").picture([{ objs: S.objs, header: S.header, w: S.w, events: S.ev, a: 10, b: 50 }], 12); assert(/<svg/.test(pic.svg || pic) && /path|polyline/.test(pic.svg || pic));

// sawblock: a big saw set into a ceiling's own row becomes a block with a spike hanging under it; one with air beside it stays
const roof = { objects: [["block", 9, 8], [1705, 10, 8], ["block", 11, 8], [1705, 20, 8]] }, did = T("sawblock").fix(roof);
assert.deepStrictEqual(did, [{ c: 10, r: 8, side: -1 }]); assert(roof.objects.some(r => r[0] === "spike" && r[2] === 7 && r[3].rot === 180) && roof.objects.some(r => r[0] === 1705 && r[1] === 20));

// one open column where the next piece's roof starts late (GDLM 130 at 32 s, 2026-12-23): closed level with its neighbour, 6 columns past the asked stretch too
{ const roof = []; for (let c = 20; c < 42; c++) for (let r = 0; r < 12; r++) if (c !== 34 && (r < 1 || r > 7)) roof.push(["block", c, r]);
  const way = []; for (let x = 20 * 30; x < 42 * 30; x += 3) way.push({ x, y: 4 * 30, mode: "ship" });
  const objs = roof.map(e => T("make").toObj(e)).flat(), got = T("joinseal").seal(objs, way, 22, 30).map(r => r[1] + "," + r[2]).sort();
  assert(got.includes("34,8") && got.includes("34,0") && got.every(k => k.startsWith("34,")), "one open column closed: " + got.join(" ")); }
// sealedhaz: a cell closed in by blocks with a spike in it becomes block; the open cells the route plays in stay open
const SH = T("sealedhaz"), ring = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (c !== 1 || r !== 1) ring.push(["block", 10 + c, 10 + r]);
const box = { objects: [...ring, ["spike", 11, 11], ["spike", 20, 5]] }, asObjs = box.objects.filter(r => r[0] === "block").map(r => ({ id: 1, x: r[1] * 30 + 15, y: r[2] * 30 + 15 }));
assert.deepStrictEqual(SH.fillBuilt(box, asObjs, [{ x: 15, y: 15 }, { x: 900, y: 15 }]), { cells: 1, out: 1 }); assert(box.objects.some(r => r[0] === "block" && r[1] === 11 && r[2] === 11) && box.objects.some(r => r[0] === "spike" && r[1] === 20));
// cornerpinch: a ceiling that steps down at a corner is filled behind it, up to the next block; a corner the play goes through stays
const CP = T("cornerpinch"), roofs = new Set([...Array(5)].map((_, i) => i + ",9").concat([...Array(4)].map((_, i) => (i + 5) + ",8"), [...Array(4)].map((_, i) => (i + 9) + ",9")));
const none = new Set(), pin = CP.pinches(roofs, none, none, () => [60, 90]); assert.deepStrictEqual(pin.flatMap(p => p.cells).map(c => c.join()).sort(), ["5,9", "6,9", "7,9", "8,9"]);
assert.deepStrictEqual(CP.pinches(roofs, none, none, () => [60, 280]), [], "a route by the corner keeps it open"); assert.deepStrictEqual(CP.pinches(roofs, none, new Set(["5,9"]), () => [60, 90]).flatMap(p => p.cells).filter(c => c[0] === 5), [], "never on a hazard");

// curvejoin: a curved ceiling that stops two columns short of a block gets a pillar there; a stub of its line in the air goes out
const CJ = T("curvejoin"), wall = (c, r) => [-10, 0, 10].flatMap(dx => [[211, c, r, { dx, dy: 6, props: { 21: "890", 128: "0.4", 129: "0.8" } }], [211, c, r, { dx, dy: -5, props: { 21: "891", 128: "0.4", 129: "0.167" } }]]);
const cv = { objects: [...[1, 2, 3, 4].flatMap(c => wall(c, 8)), ...wall(20, 8).slice(0, 2), ...[7, 8, 9, 10].map(r => ["block", 7, r])] }, cvSolid = () => new Set(cv.objects.filter(o => o[0] === "block").map(o => o[1] + "," + o[2]));
assert.deepStrictEqual(CJ.repair(cv, () => true, cvSolid, () => [60, 90]), { stubs: 1, gaps: 1, left: 0 }); assert(cvSolid().has("5,8") && cvSolid().has("6,8") && !cv.objects.some(o => o[1] === 20));

// slidefix: a spike on a pointed top (two slopes meeting) crowns the point, on a flat top or a lone ramp it stays in its cell
const tip = (...a) => T("slidefix").tip(...a)[0], sl = (c, flipX) => ({ id: 1338, x: c * 30 + 15, y: 195, rot: 0, flipX, flipY: false, props: {} }), spire = [sl(10, false), sl(11, true)];
assert.deepStrictEqual([tip(spire, 10, 7, 0), tip(spire, 11, 7, 0), tip([sl(10, false)], 10, 7, 0), tip([], 10, 7, 0)], [{ c: 10.5, r: 6.5 }, { c: 10.5, r: 6.5 }, { c: 10, r: 7 }, { c: 10, r: 7 }]);

fs.rmSync(dir, { recursive: true }); console.log("handtools ok");
