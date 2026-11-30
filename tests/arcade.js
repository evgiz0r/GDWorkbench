// node tests/arcade.js -- GDLM 93's builder (tools/arcade.js, ~15 s): the level builds, clears with no press, lands on its
// beat, keeps quick-trigger runs short and hides its machinery; the tetris planner fills lines.
process.env.GDLM_HEAVY = "off";
const assert = require("assert");
const FX = require("../tools/arcadefx.js");
const p = FX.plan({ cols: 10, rows: 8, pieces: 12, seed: 3 });
assert(p.moves && p.moves.length > 0, "tetris plan has moves");
assert(p.moves.some(m => m.clear.length), "tetris plan clears a line");
const B = require("../tools/arcade.js").build({}), r = B.report;
assert(!r.final.dead, "clears with no press: " + r.final.why);
assert(Math.abs(r.drop.landErrMs) < 60, "lands on beat 176: " + r.drop.landErrMs + " ms");
for (const [k, part] of Object.entries(r.parts)) assert(part.longestRun <= 4, k + ": longest quick run " + part.longestRun);
assert(r.hiddenPortals > 0 && r.cameras > 20, "machinery hidden, camera chain");
// v2 (Evgeni 2026-11-30): words GD can show (none under a same-layer block), the two start signs placed in view, the
// auto moving to the end (no flat floor in the last seconds), the blocks pulsing on the beats
assert.deepStrictEqual(require("../tools/textcover.js").check(B.level), [], "a word under a same-layer block");
assert(r.signs && r.signs.auto.y != null && r.signs.another.y != null, "start signs placed in view: " + JSON.stringify(r.signs));
{ const p = B.path; let last = 0; for (let t = 1; t < p.length; t++) if (Math.abs(p[t].y - p[t - 1].y) > 0.01 || p[t].mode !== p[t - 1].mode) last = t;
  assert(p.length - last < 1.5 * 240, "the auto moves to the end: still for " + ((p.length - last) / 240).toFixed(1) + " s"); }
assert(r.blockPulses > 100, "block pulses on the beats");
// v3 (Evgeni 2026-11-30, after dying at 97% of v2): no robot on a slope (GD moves it differently), no flat stretch over 3 s,
// the "ok ok i am done soon" sign, colours changing on the blocks, the camera joining in, the fake death near the end
{ const s = require("../tools/io.js").GD.serializeLevel(B.level), c = require("../tools/autocheck.js").check(s, { every: 1e9 });
  assert.strictEqual(c.robotSlopes.length, 0, "robot on a slope: " + JSON.stringify(c.robotSlopes));
  assert(c.flat.secs <= 3, "flat stretch " + JSON.stringify(c.flat)); }
assert(r.signs.done && r.signs.done.y != null, "done sign placed");
assert(r.recolours > 30 && r.camFx > 20, "block colours and camera effects: " + r.recolours + " / " + r.camFx);
assert(r.troll && r.troll.pct > 90, "fake death near the end: " + JSON.stringify(r.troll));
// v4 (Evgeni 2026-11-30 after playing v3: "the fotnt bit too small / and the boring letters mangled up / its still a bit dim in
// the end"; then "some pumping circle on our icon"): letters spaced for GD's font, no text too small on screen but the
// signature's small lines, the finale's lively parts (pump, ground, sky)
{ const TC = require("../tools/textcover.js");
  assert.deepStrictEqual(TC.letters(B.level), [], "letters overlapping in GD's font");
  const sm = TC.small(B.level).filter(q => !/Claude|GDWorkbench|EVGIZ0R/i.test(q.text));
  assert.deepStrictEqual(sm, [], "text too small on screen"); }
for (const k of ["sky", "pump", "ground"]) assert(r.finale && r.finale.includes(k), "finale has " + k);
// v5: the computed panels (tools/gridfx.js) in the level: life, snake on the beat, equalizer, waveform
assert(r.grid && r.grid.life && r.grid.life.gens > 8, "life sky: " + JSON.stringify(r.grid));
assert(r.grid.snake && r.grid.snake.eats === r.grid.snake.onBeat && r.grid.eq && r.grid.wave.bars > 100, "finale panels: " + JSON.stringify(r.grid));
// the pong score: 66 - 0, then 67 - 0 on the one point won (the right paddle misses): digits on T4
{ const tx = B.level.objects.filter(q => q.id === 914 && String(q.props[24]) === "11"); assert(tx.length >= 4, "score digits on T4: " + tx.length); }
console.log("arcade ok");
// the tetris ends empty on one 4-line clear (Evgeni 2026-11-30: "ends on a bit where all 4 rows do a bang")
{ const FXa = require("../tools/arcadefx.js");
  for (const sd of [1, 2, 3, 4, 5]) { const sc = FXa.perfectScript(10, sd); assert(sc, "perfect script seed " + sd);
    const p = FXa.plan({ cols: 10, rows: 8, script: sc }), cl = p.moves.map(m => m.clear.length);
    assert(cl.slice(0, -1).every(n => n === 0) && cl[cl.length - 1] === 40, "one 4-line clear, last: " + cl);
    assert(p.board.every(r => r.every(c => !c)), "board empty after seed " + sd); }
  console.log("tetris perfect clear ok"); }
// v6 rule spots: every mode change gives a held button its 0.5 s (transitions.js grace), the tetris bangs and empties
assert(r.grace && r.grace.left.length === 0, "grace left: " + JSON.stringify(r.grace && r.grace.left));
assert(r.tetris.empty && r.tetris.bang, "tetris ends empty on a bang");
console.log("v6 rule spots ok");
// v7 (Evgeni 2026-11-30: "the R in boring is cut"): no word is covered -- not even by the pong net riding in the same panel
{ const TC = require("../tools/textcover.js"), cv = TC.covered(B.level), lt = TC.letters(B.level);
  assert(!cv.length && !lt.length, "words covered / crowded: " + JSON.stringify(cv.concat(lt)));
  console.log("words clear ok"); }
// v7 (Evgeni 2026-11-30: "the tetris pops up too early and pieces fall only after a while"): pieces fall as the well lands
assert(Math.abs(r.tetris.first - r.tetris.down) < 0.6, "tetris idle: down " + r.tetris.down + " first " + r.tetris.first);
assert(require("../tools/idleprop.js").idle(require("path").join(__dirname, "../levels/gdlm_93_highscore_auto.gdlvl")).length === 0, "an idle prop in GDLM 93");
console.log("tetris starts at once ok");
