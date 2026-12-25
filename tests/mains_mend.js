// node tests/mains_mend.js -- the main levels' upkeep on made-up levels: an orb the route goes past is taken where that is easier
// and kept as bait where it is not (lib/difficulty.js easierRoute opts.orbs), and a run that a physics change broke is mended from
// its own presses (tools/routefix.js seedsOf + tools/seedsolve.js, what `mains.js mend` runs)
require("../tools/io.js");
const GD = Object.assign({}, require("../lib/physics.js"), require("../lib/difficulty.js"));
const { solveSeeded } = require("../tools/seedsolve.js"), { seedsOf } = require("../tools/routefix.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const presses = ev => ev.filter(e => e.type === "press").length;

// a run broken by later spikes: its presses are kept, only the dead spots are searched
{ const objs = [{ id: 1, x: 6000, y: 15 }]; for (const x of [600, 1300, 2000, 2700, 3400, 4100, 4800]) objs.push({ id: 8, x, y: 15 });
  const w = GD.makeWorld(objs, {}), first = solveSeeded(w, []);
  ok(first.ok, `seven spikes solved (${presses(first.events)} presses)`);
  // the fourth press 0.25 s late: the run dies there
  const P = first.events.filter(e => e.type === "press").map(e => e.tick), at = P[3];
  const broken = first.events.map(e => e.tick >= at && e.tick < at + 60 ? Object.assign({}, e, { tick: e.tick + 60 }) : e);
  ok(!GD.run(w, broken).done, "one press 0.25 s late kills it");
  const m = solveSeeded(w, seedsOf(broken)), kept = m.ok ? m.events.filter(e => e.type === "press" && P.some(t => Math.abs(t - e.tick) <= 2)).length : 0;
  ok(m.ok && kept >= P.length - 1, `mended: ${m.repairs} repair(s), ${kept} of ${P.length} presses where they were`); }

// a route changed over a long stretch when one press had to move goes back to its own presses, all but that one
{ const { comeBack } = require("../tools/seedsolve.js"), objs = [{ id: 1, x: 6000, y: 15 }]; for (const x of [600, 1300, 2000, 2700, 3400, 4100, 4800]) objs.push({ id: 8, x, y: 15 });
  const w = GD.makeWorld(objs, {}), good = solveSeeded(w, []).events, P = good.filter(e => e.type === "press").map(e => e.tick), near = (t, a) => t >= a && t < a + 60;
  const old = good.map(e => near(e.tick, P[2]) ? { ...e, tick: e.tick + 60 } : e);           // its third press is broken
  const now = good.map(e => e.tick > P[2] + 60 ? { ...e, tick: e.tick - 4 } : e);             // the repair moved every later one too
  const b = comeBack(w, now, old), q = GD.run(w, b.events), later = b.events.filter(e => e.type === "press" && e.tick > P[2] + 60).map(e => e.tick);
  ok(GD.run(w, now).done && !GD.run(w, old).done, "the changed route clears, the old one does not");
  ok(q.done && later.join() === P.slice(3).join(), `back on the old presses after the broken one (${Math.round(100 * b.back)}% given back)`); }

// an orb past a pit's edge that nothing needs, and leads nowhere better: tried, kept as bait, the route unchanged
{ const objs = [{ id: 1, x: 2400, y: 15 }, { id: 8, x: 900, y: 15 }, { id: 36, x: 900, y: 130 }];
  const w = GD.makeWorld(objs, {}), r = solveSeeded(w, []), acts = GD.measureWindows(w, r.events);
  const i = w.items.find(b => b.kind === "orb").i, q = GD.run(w, r.events).path, tick = q.findIndex(s => s.x >= 890);
  const e = GD.easierRoute(w, r.events, acts, { below: 0, lenient: true, orbs: [{ i, tick }] });
  ok(!e.changed && e.decoys && e.decoys.length === 1 && e.decoys[0].i === i, "an orb that makes nothing easier is kept as bait"); }

// three spikes too wide for one easy jump (25 ms) with an orb over them: the route takes the orb
{ const objs = [{ id: 1, x: 2400, y: 15 }, { id: 36, x: 990, y: 100 }]; for (let k = 0; k < 3; k++) objs.push({ id: 8, x: 900 + 34 * k, y: 15 });
  const w = GD.makeWorld(objs, {}), r = solveSeeded(GD.makeWorld(objs.filter(o => o.id !== 36), {}), []), acts = GD.measureWindows(w, r.events), ms = a => Math.min(...a.map(x => x.ms));
  const i = w.items.find(b => b.kind === "orb").i, tick = GD.run(w, r.events).path.findIndex(s => s.x >= 990);
  const e = GD.easierRoute(w, r.events, acts, { below: 0, lenient: true, orbs: [{ i, tick }] }), q = GD.run(w, e.events);
  ok(e.changed && q.done && q.path.some(s => (s.used || []).includes(i)) && ms(e.acts) > 2 * ms(acts), `an orb that makes a ${Math.round(ms(acts))} ms jump easier is taken (tightest now ${Math.round(ms(e.acts))} ms)`); }
process.exit(bad ? 1 : 0);
