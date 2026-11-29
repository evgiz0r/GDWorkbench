// node tests/dualgen.js -- duals (tools/sectiongen.js GEN.dual). Evgeni 2026-11-28: "the whole point of duals is to reuse
// the other sections (until we start mixing)": the dual of each base type in DUAL_BASES -- the piece on the floor half, the
// same piece upside down on the roof half -- clears in lib/physics.js with two real players (player 2 alive on the roof
// half through it), every planned press is needed, and over the set some hazard runs came off one side (dualThin), so the
// halves differ. Plus the demoted own-terrain dual cubes (base "cubes") still clear. ~1-2 min.
const SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js");
const { GD } = require("../tools/io.js"), { build } = require("../tools/make.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
let thinned = 0;
const ev = (z, S, dx, T0) => { const tk = c => T0 + Math.round(c * 30 / dx), E = []; for (const q of z.presses) if (Array.isArray(q)) { const a = tk(q[0]); E.push({ tick: a, type: "press" }, { tick: Math.max(a + 1, tk(q[1])), type: "release" }); } else E.push(tk(q)); return E; };
for (const base of ["entrance", "opencube", "staircase", "fly", "wave", "flappy", "cubes"]) {
  const z = SG.make("dual", { cols: 48, seed: 1, tier: "normal", base }), H = z.map.length, tag = base;
  ok(z.dual && z.map.join("").includes("X") && z.map.join("").includes("Z"), `${tag}: a dual piece (${z.dualBase || "dual cubes"}, ${z.mode}) with its portals`);
  ok(z.planOk && z.presses.length >= 2, `${tag}: ${z.presses.length} presses, the plan clears`);
  const S = LC.specOf(z), lv = quiet(() => build(S.spec, "dualtest", {}).level), w = GD.makeWorld(lv.objects, lv.header);
  const p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x, T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9);
  const r = GD.run(w, ev(z, S, dx, T0)), in2 = r.path.filter(s => s.p2 && s.p2.y > (H / 2) * 30).length;
  ok(r.done && !r.dead && in2 * dx > 25 * 30, `${tag}: player 2 rides the roof half (${(in2 * dx / 30).toFixed(0)} columns)`);
  const need = z.presses.filter((_, i) => !quiet(() => LC.planCheck(Object.assign({}, z, { presses: z.presses.filter((_, k) => k !== i) }))).ok).length;
  // cube types: every tap; flying: most inputs (one that nothing forces may stay: it shapes the path, as in the plain types)
  const fly = ["ship", "wave", "ufo", "swing"].includes(z.mode);
  ok(fly ? need >= Math.ceil(z.presses.length * 0.6) : need === z.presses.length, `${tag}: ${need}/${z.presses.length} presses needed`);
  if (z.dualBase) { thinned += z.thinned || 0;
    // the halves: a plain mirror, except for the runs taken off one side
    let diff = 0; for (let i = 0; i < H; i++) for (let c = 0; c < z.map[0].length; c++) { const a = z.map[i][c], b = z.map[H - 1 - i][c]; if ((a === ".") !== (b === ".")) diff++; }
    ok(!z.thinned || diff > 0, `${tag}: ${z.thinned || 0} hazard runs off one side (${diff} cells differ)`); }
}
ok(thinned >= 3, `${thinned} hazard runs taken off one side over the set`);
// dual styles 2 / 4 (Evgeni 2026-11-28): the roof in another mode on the same clicks, its mode portal in the way in
for (const [base, top] of [["opencube", "ship"], ["staircase", "wave"], ["flappy", "cube"]]) {
  const z = SG.make("dual", { cols: 48, seed: 1, tier: "normal", base, top, dualStyle: 1 }), all = z.map.join("");
  ok(z.dualTop === top && z.planOk, `${base} + ${top}: two modes, the plan clears both (${z.presses.length} presses)`);
  ok(all.includes({ cube: "C", ship: "H", wave: "A", ufo: "U" }[top]), `${base} + ${top}: the roof's mode portal`);
  ok(!z.thinned, `${base} + ${top}: symmetric + a picked top takes nothing off`); }
{ const z = SG.make("dual", { cols: 48, seed: 1, tier: "normal", base: "opencube", dualStyle: 1 });
  let diff = 0; const H = z.map.length; for (let i = 0; i < H; i++) for (let c = 0; c < z.map[0].length; c++) if (c > 1 && c < z.map[0].length - 1 && (z.map[i][c] === ".") !== (z.map[H - 1 - i][c] === ".")) diff++;
  ok(!z.dualTop && !z.thinned && diff === 0, `style 1: a plain mirror (${diff} cells differ)`); }
// RESET SPOTS (Evgeni 2026-11-29: flying duals "need to reset both sides on ground/roof, to create the full symmetry"): a long
// flying dual has a press-free lane mid-way, both players come out of it mirrored (floor / roof), and it still clears
for (const base of ["fly", "wave"]) { const z = SG.make("dual", { cols: 60, seed: 2, tier: "normal", base, dualStyle: 1 });
  ok(z.dualReset && z.planOk, `${base} 60 cols: a reset lane at column ${z.dualReset && z.dualReset[0]}, the plan clears`);
  if (!z.dualReset) continue;
  const S = LC.specOf(z), lv = quiet(() => build(S.spec, "dualtest", {}).level), w = GD.makeWorld(lv.objects, lv.header);
  const p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x, T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9);
  const r = GD.run(w, ev(z, S, dx, T0)), xe = (S.x0 + z.dualReset[1] - 0.5) * 30, s = r.path.find(q => q.x >= xe && q.p2);
  const err = s ? Math.abs((s.y - s.floorY) - (s.ceilY - s.p2.y)) : 999;
  ok(r.done && !r.dead && err < 3, `${base}: clears with both players, mirrored at the lane's end (off by ${err.toFixed(1)})`); }
console.log(bad ? bad + " FAILED" : "all ok"); process.exit(bad ? 1 : 0);
