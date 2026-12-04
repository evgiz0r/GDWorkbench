// node tests/combo.js -- lib/combo.js (the layout lab's two-section builder, LAYOUTLAB.md) and tools/genlab.js's page build
"use strict";
const assert = require("assert"), path = require("path"), fs = require("fs"), os = require("os");
const SG = require("../tools/sectiongen.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), C = require("../lib/combo.js"), { GD } = require("../tools/io.js");
Object.assign(GD, require("../lib/difficulty.js"));
const log = console.log; console.log = () => {};
const rp = (z, o) => PR.replay(z, Object.assign({ GD, SJ }, o || {}));
const mk = (k, tier, seed) => SG.make(k, { cols: 40, seed, tier, verify: false, replayer: rp, pageSim: true, calib: false /* the page has no tier_calib.json */, window: false, blockers: 0.3, releaseWin: true });
const res = [];
try {
  // one piece alone (the live check's way)
  const z = mk("entrance", "normal", 1), c1 = C.build(z, null, { GD, SJ, PR }), r1 = C.play(c1, GD);
  assert.ok(r1.ok, "entrance alone clears"); const lz = C.lazy(c1, GD); assert.ok(!lz.noPress && !lz.held, "entrance is not lazy");
  // two pieces in different modes, joined: clears (with the join fix where needed), and every stat comes back
  for (const [a, b] of [["opencube", "flappy"], ["fly", "ball"], ["wave", "staircase"]]) {
    const c = C.build(mk(a, "normal", 3), mk(b, "normal", 5), { GD, SJ, PR }); let r = C.play(c, GD);
    if (!r.ok && r.where === "join") { const f = C.fixJoin(c, GD); if (f.events) { c.events = c.events.concat(f.events).sort((p, q) => p.tick - q.tick); r = C.play(c, GD); } }
    assert.ok(r.ok, `${a} + ${b} clears (${r.where} col ${r.dieCol})`);
    assert.ok(c.x0A < c.xJ1 && c.xJ1 <= c.x0B && c.x0B < c.xJ2, "pieces in order");
    const p = C.pace(c), bal = C.balance(c, GD), sk = C.skips(c, GD);
    assert.ok(p.A.presses > 0 && p.B.presses > 0, "presses on both sides");
    assert.ok(bal && bal.ratio >= 1 && (bal.ok === bal.ratio <= C.RATIO), "balance");
    assert.ok(Array.isArray(sk), "skips");
    res.push(`${a}+${b}: ${r.seconds.toFixed(1)} s, ${p.A.presses}+${p.B.presses} presses, ${sk.length} skips, ${bal.ratio}x`); }
  // three pieces (buildN): in order, clear with the join fix per join, stats per section and per join
  { const c = C.buildN([mk("opencube", "normal", 3), mk("fly", "normal", 4), mk("staircase", "normal", 5)], { GD, SJ, PR }); let r = C.play(c, GD);
    for (let g = 0; g < 3 && !r.ok && r.where === "join"; g++) { const f = C.fixJoin(c, GD, { join: r.join }); if (!f.events) break; c.events = c.events.concat(f.events).sort((p, q) => p.tick - q.tick); r = C.play(c, GD); }
    assert.strictEqual(c.secs.length, 3); assert.ok(c.secs.every((q, k) => !k || q.x0 >= c.secs[k - 1].x1), "sections in order");
    assert.ok(r.ok, `3 pieces clear (${r.where} col ${r.dieCol})`);
    const p = C.pace(c), bal = C.balance(c, GD);
    assert.strictEqual(p.secs.length, 3); assert.strictEqual(p.joins.length, 2); assert.strictEqual(bal.secs.length, 3); assert.strictEqual(bal.steps.length, 2);
    res.push(`3 pieces: ${r.seconds.toFixed(1)} s, presses ${p.secs.map(q => q.presses).join("+")}, across joins ${p.joins.map(q => q.across).join(" / ")} s, ${bal.ratio}x`); }
  // the page build
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "genlab-")), g = require("../tools/genlab.js").build({ out });
  const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
  for (const f of ["sectiongen.js", "data.json", "lib/combo.js", "lib/planreplay.js", "lib/scenejoin.js", "lib/layoutplayer.js", "lib/physics.js"]) { assert.ok(fs.existsSync(path.join(out, f)), f); assert.ok(g.pub.files[f], "published " + f); }
  assert.ok(html.includes('id="glGo"') && html.includes('src="lib/combo.js"') && html.includes('src="lib/layoutplayer.js"') && html.includes('id="glPlayer"') && !html.includes("<header>"), "the lab around the shared layout player, no viewer build");
  assert.ok(g.data.types.length >= 10 && g.data.types.every(t => g.data.health.per[t.key]), "types and their health");
  fs.rmSync(out, { recursive: true, force: true });
} finally { console.log = log; }
console.log(res.join("\n") + "\ncombo: all ok");
