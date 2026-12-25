// node tests/mains_quirks.js -- what tools/mainquirks.js counts as a quirk, on small made-up levels (5 s): two taps no hand can
// make, an upside-down climb that is no empty jump, a level's own tight timing, two orbs drawn as one, the flight room.
"use strict";
const { GD } = require("../tools/io.js"); Object.assign(GD, require("../lib/natural.js"));
const N = require("../lib/natural.js"), DF = require("../lib/difficulty.js"), T = require("../tools/tight.js"), O = require("../tools/orbskip.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const world = (objects, header) => GD.playWorld(GD.makeWorld(objects, header || {}));
const tap = (t, len = 6) => [{ type: "press", tick: t }, { type: "release", tick: t + len }];

// an upside-down cube on a roof that steps down: the jump onto the step climbs, it is no empty jump
{ const o = [{ id: 11, x: 45, y: 45 }];
  for (let c = 0; c < 60; c++) o.push({ id: 1, x: c * 30 + 15, y: 255 });
  for (let c = 24; c < 60; c++) o.push({ id: 1, x: c * 30 + 15, y: 225 });
  const w = world(o), free = GD.run(w, []).path.find(s => s.dead);
  ok(free && Math.abs(free.x - 705) < 40, `walking on dies at the step (block ${free && (free.x / 30).toFixed(1)})`);
  let ev = null; for (let t = free.tick - 90; t < free.tick - 4 && !ev; t += 2) if (GD.run(w, tap(t)).done) ev = tap(t);
  ok(!!ev, "one jump climbs the step"); ok(ev && !N.pointlessJumps(w, ev).length, "and is not called empty");
  const flat = world(o.filter(b => b.y !== 225)); ok(ev && N.pointlessJumps(flat, ev).length === 1, "the same jump under a flat roof is"); }

// two flaps 42 ms apart, a held flap before them and a cube portal after, so 150 ms do not fit: they still move as far as a
// hand needs (80 ms)
{ const o = [{ id: 12, x: 187, y: 45 }, { id: 12, x: 187, y: 135 }]; for (let c = 0; c < 50; c++) o.push({ id: 1, x: c * 30 + 15, y: -15 });
  const w = world(o, "kA2,3"), ev = [...tap(60, 24), ...tap(100), ...tap(110), ...tap(126)], path = GD.run(w, ev).path;
  const gap = e => { const p = e.filter(q => q.type === "press").map(q => q.tick); return p[2] - p[1]; };
  const got = gap(N.spaceTaps(w, ev, path));
  ok(path[110].mode === "ufo" && path[126].mode === "cube" && got >= 20 && got < 36, `two flaps 10 ticks apart move to what a hand can do (${got})`); }

// two orbs on the same spot: the press takes one, the other is not an orb the route passes by
{ const mk = extra => world([{ id: 36, x: 700, y: 80 }, ...extra, { id: 1, x: 1500, y: 15 }]);
  const jump = tap(490); let ev = null;
  for (let t = 500; t < 580 && !ev; t += 3) { const r = GD.run(mk([]), [...jump, ...tap(t)]); if (r.path.some(s => s.act === "yellow orb")) ev = [...jump, ...tap(t)]; }
  ok(!!ev, "the orb is taken");
  ok(ev && !O.check(mk([{ id: 1594, x: 700, y: 80 }]), ev, "Easy").orbs.length, "its twin is not passed by");
  ok(O.check(mk([]), [], "Easy").orbs.length === 1 || O.check(mk([]), jump, "Easy").orbs.length === 1, "an orb nobody takes is"); }

// the level's own timing holds only for the route it was found on
{ const ev = [...tap(100), ...tap(300)], key = require("../tools/tight.js").routeKey(ev);
  ok(T.ownOf({ events: ev, ownTight: { key, blocks: [12] } }).length === 1, "own timing known for its route");
  ok(!T.ownOf({ events: [...tap(101), ...tap(300)], ownTight: { key, blocks: [12] } }).length, "and forgotten when the route changes"); }

// the flight room: a bare roof to lean on is no danger, a spiked one is; one spike in a wide hall is not a whole second
{ const hall = roof => { const o = [{ id: 13, x: 45, y: 45 }]; for (let c = 3; c < 70; c++) { o.push({ id: 1, x: c * 30 + 15, y: 195 }); if (roof) o.push({ id: 8, x: c * 30 + 15, y: 165, rot: 180 }, { id: 8, x: c * 30 + 15, y: 15 }); } return world(o); };
  // a pilot who keeps to the middle
  const cost = w => { const s = GD.startState(w); let on = false; const ev = [];
    while (!s.dead && !s.done && s.tick < 1500) { const want = s.mode === "ship" && s.tick % 6 === 0 ? s.y + s.vy * 14 < 100 : on;
      if (want !== on) ev.push({ tick: s.tick, type: want ? "press" : "release" });
      GD.step(w, s, { press: want && !on, held: want }); on = want; }
    const f = DF.flyRoom(w, GD.run(w, ev).path).filter(x => x.t >= 1 && x.t < 5);
    return f.length < 3 ? NaN : f.reduce((n, x) => n + x.cost, 0) / f.length; };
  const bare = cost(hall(false)), spiked = cost(hall(true));
  ok(bare < 0.001, `bare walls cost nothing (${bare.toFixed(4)})`); ok(spiked > 0.002 && spiked > 5 * bare, `spiked ones do (${spiked.toFixed(4)})`); }
process.exit(bad ? 1 : 0);
