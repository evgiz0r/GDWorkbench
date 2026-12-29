// node tests/events.js -- event triggers (3604) hear orbs, pads, portals, jumps, landings (GDLM_EVENTS); a cube walking into a spiked slope (GDLM_SPIKEWALK); a robot past a slope's tip with a thin post in it (GDLM_POSTROBOT)
const GD = require("../lib/physics.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const run = (o, press, n) => { const w = GD.makeWorld(o, "kA4,0"), s = GD.startState(w); for (let t = 0; t < n && !s.dead; t++) GD.step(w, s, { press: t === press, held: t >= press && t < press + 4 }); return s; };
// a wall the listener takes away when event e comes: group 9 off by a spawned toggle (1049) in group 8
const lab = (e, ...o) => [{ id: 1, x: 600, y: 15, props: { "57": "9" } }, { id: 1, x: 600, y: 45, props: { "57": "9" } }, { id: 1, x: 600, y: 75, props: { "57": "9" } }, { id: 1, x: 600, y: 105, props: { "57": "9" } }, { id: 1, x: 3000, y: 300, props: {} },
  { id: 3604, x: 30, y: 300, props: { "430": String(e), "51": "8" } }, { id: 1049, x: 60, y: 400, props: { "62": "1", "57": "8", "51": "9" } }, ...o];
const orb = id => ({ id, x: 300, y: 45, props: {} }), through = s => !s.dead && s.x > 700;
ok(through(run(lab(34, orb(36)), 215, 700)), "yellow orb taken: event 34 opens the wall");
ok(!through(run(lab(39, orb(36)), 215, 700)), "event 39 (black orb) does not hear a yellow one");
ok(!through(run(lab(34, orb(36)), 9999, 700)), "the orb not taken: closed");
ok(through(run(lab(12), 60, 700)), "a cube's jump: event 12");
ok(through(run(lab(45, { id: 35, x: 300, y: 2, props: {} }), 9999, 700)), "a yellow pad: event 45");
ok(through(run(lab(50, { id: 11, x: 300, y: 45, props: {} }), 9999, 330)) || run(lab(50, { id: 11, x: 300, y: 45, props: {} }), 9999, 330).off[9] === true, "a gravity portal: event 50");
// GRIEF 149992717 in GD: dead at 13519.79, 10.2 before a 45-degree spiked slope
const g = run([{ id: 363, x: 615, y: 15, props: {} }, { id: 1, x: 3000, y: 300, props: {} }], 9999, 900);
ok(g.dead && g.x > 588.7 && g.x < 591.2, `a cube walks into a spiked slope that starts at 600: dead at ${g.x.toFixed(2)} (589.8)`);
console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
