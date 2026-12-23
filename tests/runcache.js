// node tests/runcache.js  -- lib/runcache.js gives exactly GD.run's answer (~1 min; no solving, replays only)
// On repo levels with a saved route (tools/solutions.js cache: cube, ship/wave, dual GDLM 79), runs the route and
// many edits of it (a press dropped, a tap moved a few ticks, a tap added, a hold cut), in an order that keeps the
// cache warm, cached and plain, and compares end, death, killer and every state of the path.
const assert = require("assert"), path = require("path");
const GD = require("../lib/physics.js"), { readGdlvl } = require("../tools/io.js"), sols = require("../tools/solutions.js");
require("../lib/runcache.js").installRunCache(GD);
const plain = GD.run.plain;
const LEVELS = ["gdlm_79_dual_lab", "gdlm_44_hellgate", "gdlm_110_hellgate_90"];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let rng = 12345; const rnd = n => { rng = (rng * 1103515245 + 12345) & 0x7fffffff; return rng % n; };
let tested = 0, levels = 0, plainMs = 0, cachedMs = 0;
for (const name of LEVELS) {
  const file = ["levels", "levels/archive"].map(d => path.join(__dirname, "..", d, name + ".gdlvl")).find(f => require("fs").existsSync(f));
  const lv = readGdlvl(file), sol = sols.clearing(lv, file);
  if (!sol || !sol.events || !sol.events.length) { console.log("skip", name, "(no route)"); continue; }
  levels++;
  const L = GD.parseLevel ? GD.parseLevel(lv.levelStr) : require("../lib/gd.js").parseLevel(lv.levelStr);
  const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), base = sol.events.map(e => ({ ...e }));
  const variants = [base];
  for (let k = 0; k < 8; k++) {
    const ev = base.map(e => ({ ...e })), i = rnd(ev.length), kind = k % 4;
    if (kind === 0) ev.splice(i, 1);
    else if (kind === 1) ev[i].tick += rnd(7) - 3;
    else if (kind === 2) { const t = ev[i].tick + 20 + rnd(30); ev.push({ tick: t, type: "press" }, { tick: t + 14, type: "release" }); ev.sort((a, b) => a.tick - b.tick); }
    else { const j = ev.findIndex((e, n) => n >= i && e.type === "release"); if (j > 0) ev[j].tick = Math.max(ev[j - 1].tick + 1, ev[j].tick - 5); }
    variants.push(ev, base);   // back to the route between edits: the cache's usual pattern
  }
  // inputs GD.run never reads (score.js's moved inputs: fractional ticks; a negative one; a string tick)
  const odd = base.map(e => ({ ...e })); if (odd.length > 2) { odd[1].tick += 0.5; odd[2].tick = String(odd[2].tick); }
  variants.push(odd, base, [{ tick: -3, type: "press" }].concat(base), [{ tick: 50.5, type: "press" }, { tick: 51.5, type: "release" }]);
  for (const ev of variants) {
    let t0 = Date.now(); const p = plain(w, ev); plainMs += Date.now() - t0;
    t0 = Date.now(); const c = GD.run(w, ev); cachedMs += Date.now() - t0;
    assert.strictEqual(c.dead, p.dead, name); assert.strictEqual(c.done, p.done, name); assert.strictEqual(c.why, p.why, name);
    assert.strictEqual(c.killer, p.killer, name + ": killer");
    assert(same(c.end, p.end), name + ": end state");
    assert.strictEqual(c.path.length, p.path.length, name + ": path length");
    for (let t = 0; t < p.path.length; t += 10) if (!same(c.path[t], p.path[t])) assert.fail(`${name}: state at tick ${t} differs`);
    // { until }: the same run cut at that tick, both ways, unless it ended (or joined a whole cached run) before
    // { from }: the same path without its first ticks
    const from = rnd(p.path.length + 50), ff = plain(w, ev, { from }), cf = GD.run(w, ev, { from });
    for (const f of [ff, cf]) assert(f.path.length === Math.max(0, p.path.length - from) && f.dead === p.dead && f.done === p.done && same(f.path[0], p.path[from]) && same(f.end, p.end), name + ": from " + from);
    const until = 1 + rnd(p.path.length + 50), pu = plain(w, ev, { until }), cu = GD.run(w, ev, { until }), cut = GD.run(w, ev, { from, until });
    assert(cut.path.length === Math.max(0, cu.path.length - from) && same(cut.path[0], cu.path[from]) && same(cut.end, cu.end), name + `: from ${from} until ${until}`);
    // { verdict }: the same end without the path
    for (const v of [plain(w, ev, { verdict: true }), GD.run(w, ev, { verdict: true })])
      assert(!v.path && v.ticks === p.path.length && v.dead === p.dead && v.done === p.done && v.why === p.why && v.killer === p.killer && same(v.end, p.end), name + ": verdict");
    for (const u of [pu, cu]) {
      assert(u.partial ? u.path.length === until + 1 && until < p.path.length : u.dead === p.dead && u.done === p.done && u.path.length === p.path.length, name + ": until " + until);
      for (const t of [0, u.path.length >> 1, u.path.length - 1]) assert(same(u.path[t], p.path[t]), `${name}: until ${until}, state at tick ${t}`);
    }
    tested++;
  }
  // a world never run whole, asked about one spot after another (tools/transitions.js on a moved portal): exact, and not from the start each time
  const w2 = GD.playWorld(GD.makeWorld(L.objects, L.header)), ref = plain(w2, base).path, w3 = GD.playWorld(GD.makeWorld(L.objects, L.header));
  const step = GD.step; let steps = 0; GD.step = function () { steps++; return step.apply(this, arguments); };
  for (let t = ref.length >> 1; t < ref.length - 200; t += 1597) for (const off of [0, 9, 23]) {
    const ev = base.filter(e => e.tick < t).concat(off ? [{ tick: t + off, type: "press" }, { tick: t + off + 12, type: "release" }] : []), n0 = steps, c = GD.run(w3, ev, { until: t + 120 }), n = steps - n0;
    const p = plain(w2, ev, { until: t + 120 });
    assert(c.path.length === p.path.length && c.dead === p.dead && c.why === p.why && same(c.end, p.end), `${name}: part, tick ${t} + ${off}`);
    for (const k of [0, t >> 1, t, Math.min(t + 60, c.path.length - 1)]) assert(same(c.path[k], p.path[k]), `${name}: part, tick ${t} + ${off}, state ${k}`);
    assert(n < 1900 || (t === ref.length >> 1 && !off), `${name}: part, tick ${t} + ${off}: ${n} steps played for one spot`); }
  GD.step = step;
}
assert(levels >= 1, "no level with a saved route to test on");
console.log(`runcache: ok (${tested} runs on ${levels} levels; plain ${plainMs} ms, cached ${cachedMs} ms)`);
