// node tests/joinparts.js  -- short joins (g110, Evgeni 2026-12-05: "a simple corridor connecting two sections, like 4 blocks length")
"use strict";
const assert = require("assert"), TB = require("../tools/typebuild.js");
// two flat cube pieces on the same floor: the join is its core + 1 lead + 2 tail columns, portal inside it
const flat = (w, r) => { const T = []; for (let c = 0; c < w; c++) for (let k = 0; k < r; k++) T.push({ t: "#", c, r: k }); return { T, w, h: 12, mode: "cube" }; };
const j = TB.joinPad(flat(20, 2), Object.assign(flat(20, 2), { mode: "ship" }));
assert.ok(j.n <= 6, `a same-floor join is short: ${j.n} columns`);
assert.ok(j.portalAt < j.n && j.portalAt >= j.n - 3, `the portal in the join's last columns: ${j.portalAt} of ${j.n}`);
assert.ok(TB.JOIN.LEAD <= 1 && TB.JOIN.FLEX <= 5 && TB.JOIN.PRE <= 8, "join constants stay short");
// the breakdown tool runs on a built level
const JP = require("../tools/joinparts.js"), fs = require("fs"), path = require("path"), lv = path.join(__dirname, "../levels/gdlm_110_hellgate_90.gdlvl");
if (fs.existsSync(lv)) { const r = JP.ofLevel(lv); assert.ok(Array.isArray(r.joins)); }
console.log(`ok joinparts: same-floor join ${j.n} columns, portal at ${j.portalAt}`);
// a ball that leaves hanging under its roof keeps the roof over it to the wall (g104)
{ const a = flat(20, 1); a.mode = "ball"; for (let c = 0; c < 20; c++) a.T.push({ t: "#", c, r: 8 });
  const jb = TB.joinPad(a, Object.assign(flat(20, 1), { mode: "robot" }), 0, null, 0, 7);
  const roof = new Set(jb.tiles.filter(q => q.r === 8 && q.t === "#").map(q => q.c));
  for (let c = 0; c < jb.portalAt; c++) assert.ok(roof.has(c), `roof over the ball at join column ${c}`);
  console.log(`ok joinparts: ball roof carried ${jb.portalAt} columns to the wall`); }
// g149: a spider HANGING under its roof into a ship whose floor is 5 rows higher: no floor ramp under it (the floor steps up
// far under the player), so the join is short; the same spider on its floor keeps that floor to the portal (rollIn, 2026-12-13), short too
{ const mk = (roof) => { const a = flat(20, 1); a.mode = "spider"; if (roof) for (let c = 0; c < 20; c++) a.T.push({ t: "#", c, r: 10 }); return a; };
  const ship = Object.assign(flat(20, 6), { mode: "ship" });
  const hang = TB.joinPad(mk(true), ship, 0, null, 0, 9, "insane"), floor = TB.joinPad(mk(false), ship, 0, null, 0, 1, "insane");
  assert.ok(!hang.tiles.some(q => /[\/\\]/.test(q.t)) && hang.portalAt <= 5 && floor.portalAt <= 5, `hanging: no ramp, portal at ${hang.portalAt} (on the floor: ${floor.portalAt})`);
  console.log(`ok joinparts: hanging spider -> ship portal at col ${hang.portalAt}, ${floor.portalAt} from the floor`); }
// g149 step 2: a ball / spider ON its floor into a higher flying floor ramps up with no flat run-up after the top (the +5 is the
// cube's / robot's): the portal right after the ramp's top, so the join is |rise| + 2 columns; a robot keeps its run-up
{ const ship = Object.assign(flat(20, 6), { mode: "ship" }), w = Object.assign(flat(20, 6), { mode: "wave" });
  for (const [m, nx] of [["ball", ship], ["spider", ship], ["ball", w]]) { const a = Object.assign(flat(20, 1), { mode: m }), jj = TB.joinPad(a, nx, 0, null, 0, 1, "normal");
    const SJ = require("../lib/scenejoin.js"), core = SJ.join(Object.assign({}, a, { exit: { floor: 1 } }), nx);
    assert.ok(core.n <= 5 + 2 || core.low, `${m} -> ${nx.mode}: join core ${core.n} columns (rise 5 + 2)`); }
  const rb = Object.assign(flat(20, 1), { mode: "robot" }), core = require("../lib/scenejoin.js").join(rb, ship);
  assert.ok(core.n >= 5 + 5, `robot keeps its run-up: ${core.n}`);
  console.log("ok joinparts: ball / spider on the floor -> a higher ship / wave, no flat run-up"); }
