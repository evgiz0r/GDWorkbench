// node tests/dualgen.js -- the dual cubes section type (tools/sectiongen.js GEN.dual): its planned taps clear it in
// lib/physics.js with two real players (player 2 alive on the roof through the section), every tap is needed (each left
// out dies), the held button dies, some taps are one-sided (split); round 2 (Evgeni: "no height changes on sides ... no
// different obsicles ... making them for now more distant"): each side steps on its own, 4+ obstacle kinds, 5+ open rows. ~4 min (sim replays; each piece's make ~30 s, most of it the hold-through fixes).
const SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js");
const { GD } = require("../tools/io.js"), { build } = require("../tools/make.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
let oneSided = 0, taps = 0, stepB = 0, stepT = 0, minGap = 99; const kinds = new Set();
for (const tier of ["easy", "normal", "harder"]) for (const seed of [1, 2]) {
  const z = SG.make("dual", { cols: 48, seed, tier }), H = z.map.length, top = z.map[1];
  ok(z.dual && z.mode === "cube" && z.map.join("").includes("X") && z.map.join("").includes("Z"), `${tier} ${seed}: a dual piece with its portals`);
  ok(z.planOk && z.presses.length >= 3, `${tier} ${seed}: ${z.presses.length} taps, the plan clears`);
  // two players for real: player 2 exists through most of the section
  const S = LC.specOf(z), lv = quiet(() => build(S.spec, "dualtest", {}).level), w = GD.makeWorld(lv.objects, lv.header);
  const p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x, T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9);
  const r = GD.run(w, z.presses.map(q => T0 + Math.round(q * 30 / dx))), in2 = r.path.filter(s => s.p2 && s.p2.y > 120).length;
  ok(r.done && !r.dead && in2 * dx > 30 * 30, `${tier} ${seed}: player 2 rides the roof (${(in2 * dx / 30).toFixed(0)} columns)`);
  ok(!quiet(() => LC.planCheck(z, { hold: true })).ok, `${tier} ${seed}: holding the button dies`);
  // no hold from any half column (the plan before it, then the button down: a jump on every landing) gets past 3 taps
  const W = z.map[0].length; let longHolds = 0;
  for (let a = 2; a < W - 8; a += 0.5) { const ps = z.presses.filter(p => p < a); ps.push([a, W + 2]); const c = quiet(() => LC.planCheck(Object.assign({}, z, { presses: ps })));
    if (z.presses.filter(p => p >= a - 0.3 && p < (c.ok ? W + 1 : c.dieCol) - 1).length >= 3) longHolds++; }
  ok(!longHolds, `${tier} ${seed}: no hold gets past 3 taps (${longHolds} starts do)`);
  const need = z.presses.filter((_, i) => !quiet(() => LC.planCheck(Object.assign({}, z, { presses: z.presses.filter((_, k) => k !== i) }))).ok).length;
  ok(need === z.presses.length, `${tier} ${seed}: ${need}/${z.presses.length} taps needed`);
  // one-sided taps: a column with a hazard on one side only
  let f = 0; while ("#".includes(z.map[H - 1 - f][0])) f++;
  // one-sided: a column with a hazard on one side only (the roof's hazards in its upper half, the floor's in the lower)
  for (let c = 0; c < top.length; c++) { let t = false, b = false; for (let y = 0; y < H; y++) { const ch = z.map[H - 1 - y][c]; if (ch === "v") t = true; if (ch === "^") b = true; } if (t !== b) oneSided++; if (t || b) taps++; }
  // each side's height per column, and the open rows between them
  const fb = c => { let k = 0; while (k < H && z.map[H - 1 - k][c] === "#") k++; return k; }, ft = c => { let k = 0; while (k < H && z.map[k][c] === "#") k++; return k; };
  const hb = new Set(), htt = new Set(); for (let c = 2; c < W - 4; c++) { if (fb(c)) hb.add(fb(c)); if (ft(c)) htt.add(ft(c)); if (fb(c) && ft(c)) minGap = Math.min(minGap, H - fb(c) - ft(c)); }
  if (hb.size > 1) stepB++; if (htt.size > 1) stepT++;
  for (const sd of ["bot", "top"]) for (const k of z.dualKinds[sd]) kinds.add(k.replace("drop+", ""));
}
ok(stepB >= 2 && stepT >= 2, `height changes on both sides (floor steps in ${stepB}/6 pieces, roof in ${stepT}/6)`);
ok(kinds.size >= 4, `${kinds.size} obstacle kinds: ${[...kinds].join(", ")}`);
ok(minGap >= 5, `at least 5 open rows between the floor and the roof (${minGap})`);
ok(oneSided > 0, `${oneSided} of ${taps} hazard columns are on one side only`);
console.log(bad ? bad + " FAILED" : "all ok"); process.exit(bad ? 1 : 0);
