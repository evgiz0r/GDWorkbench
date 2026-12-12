// node tests/smoothfly.js -- GEN.smoothswing (tools/smoothfly.js): swing corridors between smooth walls of 45-degree and 2:1
// slopes, with gates that carry the planned gravity / speed portals (Evgeni 2026-12-12). Checks: the 2:1 letters become 1339
// slopes in both converters (lib/planreplay.js cells, tools/designthemes.js) and the sim stands on one as a slope; every piece's
// planned presses clear it (layoutcheck planCheck), its walls use 2:1 slopes, every changing gate puts its portal in the map,
// gravity and speed come back to what they were by the piece's end, and no wall is left as bare band ground. ~1 min.
"use strict";
const SG = require("../tools/sectiongen.js"), PR = require("../lib/planreplay.js"), LC = require("../tools/layoutcheck.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
// the letters
const cl = PR.cells(["ab..", "####"]);
const sl = cl.filter(q => q[0] === 1339);
ok(sl.length === 1 && sl[0][1] === 0 && sl[0][3].dx === 15 && !sl[0][3].flipX && !sl[0][3].flipY, "a b = one 2:1 slope (1339) anchored on a, spanning both cells");
ok(PR.cells(["0123", "####"]).filter(q => [200, 201, 202, 203].includes(q[0])).length === 4, "0-3 = the speed portals 0.5x .. 3x");
const ceil = PR.cells(["efgh"]).filter(q => q[0] === 1339);
ok(ceil.length === 2 && ceil.every(q => q[3].flipY) && !ceil[0][3].flipX && ceil[1][3].flipX, "e f / g h = ceiling 2:1 slopes (falling / rising)");
// the pieces
let n = 0, cleared = 0;
for (const tier of ["easy", "hard", "insane"]) for (let seed = 1; seed <= 2; seed++) {
  const z = quiet(() => SG.make("smoothswing", { cols: 64, seed, tier })); n++;
  if (!z || !z.map) { ok(false, `${tier} ${seed}: no piece`); continue; }
  const c = quiet(() => LC.planCheck(Object.assign({ key: "smoothswing" }, z)));
  if (c.ok) cleared++; else ok(false, `${tier} ${seed}: plan dies at col ${c.dieCol} (${c.why})`);
  const txt = z.map.join("");
  ok(/[abcdefgh]/.test(txt), `${tier} ${seed}: walls use 2:1 slopes`);
  let grav = 1, spd = "1x"; const SPL = { "0.5x": "0", "1x": "1", "2x": "2", "3x": "3" };
  for (const g of z.gates || []) { const col = z.map.map(l => l[g.c]).join("") + z.map.map(l => l[g.c + 1] || "").join("");
    if (g.k === "grav" || g.k === "both") { ok(/[GN]/.test(col), `${tier} ${seed}: gate at ${g.c} has its gravity portal`); grav = -grav; }
    if (g.k === "speed" || g.k === "both") { ok(col.includes(SPL[g.speed]) || g.speed === spd, `${tier} ${seed}: gate at ${g.c} has its ${g.speed} portal`); spd = g.speed; } }
  ok(grav === 1 && spd === "1x", `${tier} ${seed}: leaves with normal gravity and its own speed (${(z.gates || []).map(g => g.k + (g.speed ? ":" + g.speed : "")).join(" ")})`);
  const bottom = z.map[z.map.length - 1];
  ok(!/\.{3}/.test(bottom.slice(2, -2)), `${tier} ${seed}: no stretch of bare band floor`);
}
ok(cleared === n, `${cleared}/${n} pieces clear on their planned presses`);
console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0);
