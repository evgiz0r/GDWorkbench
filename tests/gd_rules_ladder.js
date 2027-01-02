// node tests/gd_rules_ladder.js -- rules read off community levels played in real GD (2026-12-25, DIFFICULTY.md "Run 13"), each on a small made-up
// level of its own (other people's levels are not in git). PHYSICS.md "What the main levels played in GD showed", the table's last rows
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js");
const o = (id, x, y, p, f) => Object.assign({ id, x, y, rot: 0, flipX: false, flipY: false, props: p || {} }, f);
const end = o(1, 3300, 615), run = (objs, ev = [], hdr = {}) => GD.run(GD.makeWorld([...objs, end], hdr), ev);
const near = (a, b, e, m) => assert(Math.abs(a - b) <= e, `${m}: ${a}, wanted ${b}`);
const tap = (t, len = 2) => [{ tick: t, type: "press" }, { tick: t + len, type: "release" }];

{ // a jump off a block that sinks starts from where the cube stood: the first tick up is the whole jump (Mechanical Showdown 27786218, 7128)
  const first = sinks => { const objs = [o(35, 60, 2)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
    if (sinks) objs.push(o(901, 250, 300, { 51: "5", 28: "0", 29: "-90", 10: "1", 30: "0" }));
    const p = run(objs, tap(262)).path, i = p.findIndex((s, k) => k > 255 && s.vy > 5); return { up: p[i].y - p[i - 1].y, before: p[i - 1].y - p[i - 2].y }; };
  const still = first(false), sink = first(true);
  near(still.before, 0, 1e-6, "the cube stands"); near(sink.before, -0.375, 1e-6, "the block takes it down 0.375 a tick");
  near(sink.up, still.up, 1e-3, "the jump goes as far as off a block that stands still"); }

{ // a ship thrown past its up cap (a red pad) and held comes back at 0.069 a tick, not pulled further up (Astro III 144922805, ticks 116-122)
  const p = run([o(13, 150, 45), o(1332, 300, 2)], tap(209, 700)).path, i = p.findIndex(s => s.mode === "ship" && s.vy > 9);
  assert(i > 0, "the red pad throws the ship over its cap");
  for (let k = i + 2; k < i + 7; k++) near(p[k].vy - p[k - 1].vy, -0.069, 0.002, "held over the cap, tick " + k); }

{ // an upside-down cube thrown at a ceiling slope that climbs away is on it as soon as the line is nearer than its step (Half Past Twelve 40937291, 5331)
  let landed = 0; const step = [1.046, 1.2983], line = (x, X, Y) => Y + (x - X) - 15 * Math.SQRT2;   // the line its centre stands on, 45 degrees
  for (const slow of [true, false]) for (let dy = 0; dy < 60; dy += 4) {
    const X = 215, Y = 110 + dy, objs = [o(11, 200, 45)]; if (slow) objs.push(o(200, 100, 45));
    for (let i = 0; i < 12; i++) objs.push(o(1338, X + 15 + 30 * i, Y + 15 + 30 * i, {}, { rot: 180 }));
    const p = run(objs).path, i = p.findIndex(s => s.grav === -1 && s.x > X && Math.abs(s.y - line(s.x, X, Y)) < 0.01);
    if (i < 1 || p[i - 1].x < X || p[i - 1].vy <= 0) continue;
    // the foot point just into a tile the box is still under: not touched yet, whatever the line says
    const tile = Math.floor((p[i - 1].x - 15 * Math.tan(Math.PI / 8) - X) / 30); if (p[i - 1].y + 15 <= Y + 30 * tile) continue;
    landed++; const gap = line(p[i - 1].x, X, Y) - p[i - 1].y;
    assert(gap > step[slow ? 0 : 1] - 1e-3, `it was not left flying ${gap.toFixed(2)} short of the line (dy ${dy})`);
    const own = line(p[i].x, X, Y) - (p[i - 1].y + p[i - 1].vy * 0.225);
    assert(own < step[slow ? 0 : 1] + 0.1, `it was not caught ${own.toFixed(2)} short of the line, over a tick too early (dy ${dy})`); }
  assert(landed > 20, "landings seen: " + landed); }

{ // the ball rolls: 2.5 degrees a tick on the ground at 1x, 1 / sqrt 2 of that from a flip to the landing, the other way round upside down
  const objs = [o(47, 150, 45)]; for (let x = 315; x < 900; x += 30) objs.push(o(1, x, 165));
  const p = run(objs, tap(260)).path, turn = k => p[k].rot - p[k - 1].rot;
  near(turn(200), 2.5, 1e-6, "rolling on the floor");
  const f = p.findIndex(s => s.grav === -1), l = p.findIndex((s, k) => k > f && s.grounded);
  assert(l > f + 5, "it flies to the ceiling"); near(turn(f + 3), 2.5 * 0.85 / 1.2, 1e-6, "on its way up"); near(turn(l + 2), -2.5, 1e-6, "rolling along the ceiling"); }

// Run 13, 2026-12-25, the second lot (PHYSICS.md "What the main levels played in GD showed"); each number is GD's own rule, the old way named beside it

{ // an upside-down mini cube stays 9 / cos(45) under the falling ceiling slope it landed on (Future demoness 9229228, ticks 556-559; GDLM_RIDE3)
  const p = run([o(101, 60, 45), o(11, 200, 45), o(343, 320.5, 195, {}, { flipX: true, flipY: true, rot: 90 }), o(343, 350.5, 195, {}, { flipX: true, flipY: true, rot: 270 })]).path;
  const i = p.findIndex(s => s.grav === -1 && s.vy === 0 && s.x > 290);
  assert(i > 0, "it lands under the slope");
  for (let k = i + 1; k < i + 20; k++) { near(p[k].y - p[k - 1].y, -(p[k].x - p[k - 1].x), 0.01, "down the line, tick " + k); near(p[k].vy, 0, 1e-6, "vy, tick " + k); } }

{ // a held ship is thrown off on the tick its own step passes the top (Jawbreaker 6939821, tick 2528), one let up to the very point is held there first (GDLM_RIDE3)
  const p = run([o(13, 60, 45), ...[0, 1, 2, 3].map(i => o(1338, 300 + 30 * i, 15 + 30 * i))], [{ tick: 240, type: "press" }]).path;
  const i = p.findIndex((s, k) => k > 5 && p[k - 1].onSlope && !s.onSlope && s.y > 100);
  assert(i > 0, "it leaves the slope"); near(p[i].y - p[i - 1].y, p[i - 1].vy * 0.225, 0.03, "its own step, not the slope's top");
  assert(p[i].vy < p[i - 1].vy, "the launch is on that tick"); }

{ // a mini cube's jump off a slope at 0.5x has the launch's quarter on top (152895958, tick 4389: 9.093 = 8.496 + 0.597; GDLM_RIDE3)
  const p = run([o(200, 30, 45), o(101, 60, 45), ...[0, 1, 2, 3, 4, 5].map(i => o(1338, 300 + 30 * i, 15 + 30 * i))], tap(330)).path, j = p.find(s => s.act === "jump");
  assert(j && j.vy > 8.6, "more than a flat jump's 8.496: " + (j && j.vy)); }

{ // a pad thrown off a sinking block: the block's move of that tick is not added (Force #2 68048356, tick 2996; GDLM_RIDE3)
  const at = sinks => { const objs = [o(35, 60, 2)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" })); objs.push(o(35, 520, 92, { 57: "5" }));
    if (sinks) objs.push(o(901, 250, 300, { 51: "5", 28: "0", 29: "-90", 10: "1", 30: "0" }));
    const p = run(objs).path, i = p.findIndex((s, k) => k > 255 && s.vy > 10); assert(i > 0, "the pad throws it"); return p[i].y - p[i - 1].y; };
  near(at(false), 0, 0.06, "off a block that stands"); near(at(true), at(false), 1e-6, "off one that sinks"); }

{ // a pad turned off the grid is met by its turned box, not by the box around it (Spectral Mansion 151331147; GDLM_PADOBB)
  const at = rot => run([o(35, 200, 2, {}, { rot })]).path.findIndex(s => s.vy > 10);
  assert(at(-20) > at(0), `turned 20 degrees it is reached later: ${at(-20)}, ${at(0)}`); }

{ // the cube turns 1.7308 degrees a tick in the air, a mini one 2.25, and back to square by 0.13125 x the speed's factor of the rest (GDLM_AIRSPIN, GDLM_LANDEASE)
  for (const [mini, spin] of [[false, 1.7308], [true, 2.25]]) for (const [id, f] of [[200, 0.7], [201, 0.9], [202, 1.1], [203, 1.3]]) {
    const p = run([...(mini ? [o(101, 60, 45)] : []), o(id, 90, 30)], tap(200)).path, j = p.findIndex((s, k) => k > 100 && !s.grounded), l = p.findIndex((s, k) => k > j && s.grounded);
    near(p[j + 5].rot - p[j + 4].rot, spin, 1e-6, "in the air");
    const q = Math.round(p[l].rot / 90) * 90; near((q - p[l + 3].rot) / (q - p[l + 2].rot), 1 - 0.13125 * f, 1e-6, "on the ground, factor " + f); } }

{ // a button held into a toggle orb is not spent there: the orb behind it still takes it (Dash, tick 9967; GDLM_TOGGLEKEEP)
  const p = run([o(35, 150, 2), o(1594, 270, 130, { 51: "9", 504: "1", 128: "1.6", 129: "1.6" }), o(36, 285, 130)], [{ tick: 130, type: "press" }]).path;
  assert(p.some(s => /yellow orb/.test(s.act || "")), "the yellow orb is taken"); }
{ // two thin lines 6 apart on one spot: a cube 4 to 10 under the lower top stands on the upper one the same tick, whatever their order in the level (151071450, 3555; GDLM_STACKLAND)
  let seen = 0;
  for (const low1st of [true, false]) for (let Y = 48; Y < 59; Y++) {
    const objs = [o(35, 90, 2)];
    for (let i = 0; i < 6; i++) { const two = [o(468, 262 + 30 * i, Y + 7.25), o(1202, 262 + 30 * i, Y + 12.5)]; objs.push(...(low1st ? two : two.reverse())); }
    const p = run(objs).path, i = p.findIndex((s, k) => k > 100 && s.x + 15 >= 247); assert(p[i].grounded, "it lands, Y " + Y);
    seen++; near(p[i].y - 15, Y + 14, 1e-6, "on the upper line, Y " + Y); }
  assert.strictEqual(seen, 22); }

{ // a blue pad under a block that is already a little into the cube's head: he hangs on it on the pad's own tick (151071450, 1053; GDLM_PADFLIPLAND)
  let seen = 0;
  for (let dx = 0; dx < 40; dx += 2) {
    const p = run([o(67, 250 + dx, 63), ...Array.from({ length: 12 }, (_, i) => o(1, 250 + dx + 30 * i, 103))], tap(120)).path;
    const i = p.findIndex(s => s.grav === -1), over = i > 0 ? p[i - 1].y + 15 - 88 : 0; if (over < 1 || over > 9) continue;
    seen++; assert(p[i].grounded && p[i].vy === 0, "it stands at once"); near(p[i].y, 73, 1e-6, "under the block"); }
  assert(seen > 0, "a cube with its head in the block"); }

{ // an orb turns the spin on the tick it turns the speed (GDLM_ORBSPIN below), as a pad does; robot, spider and ufo come in level (120 orbs, 2026-12-25; GDLM_ENTRYROT)
  const at = objs => run(objs, [...tap(200), ...tap(258)]).path, turn = (p, k) => Math.sign(p[k].rot - p[k - 1].rot);
  const p = at([o(11, 300, 60), o(36, 335, 145)]), i = p.findIndex(s => /yellow orb/.test(s.act || ""));
  assert(i > 0 && p[i].grav === -1, "the orb is taken upside down"); const before = turn(p, i - 1);
  assert.strictEqual(before, 1, "a gravity portal leaves the turn alone"); assert.strictEqual(turn(p, i), -before, "the other way from the orb's tick");
  for (const id of [745, 1331, 111]) { const q = run([o(id, 200, 45)], tap(100)).path, i = q.findIndex((s, k) => k && s.mode !== "cube"); assert(i > 0 && q[i - 1].rot !== 0, "it goes in turned"); const e = id === 111 ? 1.5 : 1e-9; near(q[i].rot, 0, e, "level on the entry tick"); near(q[i + 5].rot, 0, e, "and after"); } }
{ // a dash holds the dash's angle; at its end the cube shows the turn it made unseen, 16 degrees a drawn frame by its gravity, and spins on (Dash 9757; GDLM_DASHTURN, GDLM_DASHFRAME)
  const p = run([o(35, 150, 2), o(1704, 270, 130)], [{ tick: 130, type: "press" }, { tick: 230, type: "release" }]).path, i = p.findIndex(s => s.dashing), j = p.findIndex((s, k) => k > i && !s.dashing);
  assert(i > 0 && j - i > 20, "a dash"); for (let k = i; k < j; k++) assert.strictEqual(p[k].rot, 0, "level through the dash");
  near(p[j].rot % 16, 0, 1e-6, "whole frames"); near(p[j].rot, 4 * (j - i) - 16, 4.01, "the turn shown at its end"); near(p[j + 1].rot - p[j].rot, 1.7308, 1e-6, "and on from there"); }

{ // in a level with kA40 off a toggle orb takes a held button first: a dash orb on the same spot acts after that tick's move, not before it (Dash 9966); kA40 on, or another orb (75603568, 10970; GDLM_TOGGLEALL), before
  const at = (h, id = 1704) => { const objs = [o(35, 150, 2), o(1594, 270, 130, { 51: "9", 504: "1" }), o(id, 270, 130)], w = GD.makeWorld(objs, h); const p = GD.run(w, [{ tick: 130, type: "press" }]).path, i = p.findIndex(s => /yellow orb|dash orb/.test(s.act || "")); assert(i > 0, "taken"); return [i, p[i].y - p[i - 1].y, p[i - 1].y - p[i - 2].y]; };
  const ye = ["1", "0"].map(k => at("kA4,0,kA40," + k, 36)); for (const v of ye) assert(v[1] > v[2] + 0.5, "the yellow orb's own speed at once " + v);
  const on = at("kA4,0,kA40,1"), off = at("kA4,0,kA40,0"); assert(Math.abs(on[1] - on[2]) > 0.3, "the dash at once " + on); assert(Math.abs(off[1] - off[2]) < 0.3, "still the old flight on that tick " + off); }
{ // a ball that comes up into a block from its side is not set under it when its head is already deep in; its middle dies there (39853981, 5348; GDLM_BALLSIDE)
  let bumps = 0, sides = 0;
  for (let dx = 0; dx < 90; dx += 3) {
    const q = GD.run(GD.makeWorld([o(47, 100, 45), o(35, 300, 2), o(1, 330 + dx, 105)], "kA4,0,kA40,1"), []), p = q.path, i = p.findIndex(s => s.vy > 5); assert(i > 0, "the pad throws it");
    for (let k = i + 1; k < p.length && p[k].x < 380 + dx; k++) if (p[k - 1].vy > 0 && p[k].y < p[k - 1].y - 1) { bumps++; assert(p[k - 1].y + 15 - 90 <= 10 + 4, "only a shallow head is stopped: " + (p[k - 1].y - 75)); }
    if (q.end && /block/.test(q.why || q.end.why || "")) sides++; }
  assert(bumps > 0, "from below it bumps"); assert(sides > 0, "from the side it dies"); }


// the third lot of 2026-12-25: hazards' edges, what a teleport's exit does, holds that are taken away
{ // a hazard's box only touched kills: the cube's top exactly at a spike's lowest edge (393159; GDLM_HAZEDGE)
  const at = y => run([o(8, 300, y)], []); const hit = at(36), miss = at(36.01);
  assert(hit.path.some(s => s.dead) && !miss.path.some(s => s.dead), "touched it dies, a hair off it lives"); }

{ // a spiked slope on the floor side kills from behind its upright side as soon as the box is there, one on the head side only once the centre is past (8660411, 23262780; GDLM_SPIKEBACK)
  const dies = (y, f) => { const p = run([o(1717, 300, y, {}, f)]).path, s = p[p.length - 1]; assert(s.dead, "it kills"); return s.x; };
  near(dies(15, { flipX: true }), 285 - 15, 1.4, "from the floor side at its box"); assert(dies(39, { rot: 180 }) > 280, "from the head side not before the centre is there"); }

{ // a speed portal at a teleport's exit, earlier in the level's list, slows the player on the tick after (35280911, 582; GDLM_TPWAIT)
  const p = run([o(200, 305, 200), o(747, 300, 45, { 54: "155" })]).path, i = p.findIndex(s => /teleport/.test(s.act || "")); assert(i > 0, "it teleports");
  const d = k => p[k].x - p[k - 1].x; near(d(i + 1), d(i - 1), 1e-3, "still 1x on the tick after the teleport's"); near(d(i + 3), d(i - 1) * 251.16 / 311.58, 0.01, "then 0.5x"); }

{ // a hold that "no auto jump" dropped reads as let go in a ship too: it does not climb (37188385, 2173: a hold an orb or a jump had used up; GDLM_NAJFLY)
  const objs = []; for (let x = 225; x < 420; x += 30) objs.push(o(1, x, 15), o(1813, x, 45)); objs.push(o(13, 440, 60));
  const p = run(objs, [{ tick: 110, type: "press" }]).path, i = p.findIndex(s => s.mode === "ship"); assert(i > 0, "it gets to the ship");
  assert(p[i + 10].y <= p[i].y, `it does not climb, held or not: ${p[i].y} -> ${p[i + 10].y}`); }

{ // controls switched off: a held ship falls from the tick the trigger fires in (113410989, 3137; GDLM_CTLNOW)
  const p = run([o(13, 100, 45), o(2899, 170, 300, { 165: "1" })], tap(80, 2000)).path, i = p.findIndex(s => s.noCtl); assert(i > 0, "the trigger fires");
  assert(p[i - 1].vy > p[i - 2].vy && p[i].vy < p[i - 1].vy, `up until then, down from that tick: ${[p[i - 2].vy, p[i - 1].vy, p[i].vy]}`); }

{ // a held ship that comes in falling faster than its cap off a yellow orb is not caught there, it climbs back at its held pull; let go it is caught (40937291, 6921: the orb 80 ticks before; GDLM_FALLHELD)
  const at = ev => { const p = GD.run(GD.makeWorld([o(747, 300, 15, { 54: "600" }), o(36, 330, 590), o(13, 445, 520), o(1, 4000, 1200)], {}), [{ tick: 236, type: "press" }, { tick: 240, type: "release" }, ...ev], { maxTicks: 420 }).path, i = p.findIndex(s => s.mode === "ship"); assert(i > 0 && p[i - 1].vy < -12.8, "it falls in fast"); return [1, 2, 3].map(k => p[i + k].vy); };
  const up = at([{ tick: 300, type: "press" }]), off = at([]); assert(up[0] < -6.4 && up[1] > up[0] && up[2] > up[1], "climbing back " + up); assert(off.every(v => v >= -6.4), "caught " + off); }

// the fourth lot of 2026-12-25: falling slopes, a pad at a slope's side, a block that lifts, a head block met with its block
{ // falling 45-degree slope at 1x, its speed down -5.77: a cube falling slower is not caught by it yet (32614529; GDLM_SLOPESLOW), a faster one is on the line
  // as soon as its own step ends less than a unit over it (GDLM_SLOPENEAR)
  let short = 0, seen = 0;
  for (let up = 0; up <= 60; up += 1.5) {
    const q = []; for (let i = 0; i < 9; i++) q.push(o(1338, 315 + 30 * i, 345 - 30 * i, {}, { flipX: true }));
    const p = run([o(747, 330, 45, { 54: String(300 + up) }), ...q]).path, i = p.findIndex(s => s.onSlope); assert(i > 0, "it lands on the slope");
    const a = p[i - 1], line = p[i + 3].x + p[i + 3].y, gap = a.y + a.vy * 0.225 + p[i].x - line; seen++;
    assert(a.vy < -5.77, `caught while falling at ${a.vy.toFixed(2)}, slower than the slope`); assert(gap < 1.1, `caught ${gap.toFixed(2)} over the line`); if (gap > 0.3) short++; }
  assert(seen > 30 && short > 10, `caught just over the line: ${short} of ${seen}`); }

{ // landed level on a falling slope's high end the cube stands there until its middle is past it (25886024; GDLM_DESCHOLD)
  const p = run([o(747, 250, 45, { 54: "124" }), ...[0, 1, 2, 3].map(i => o(1338, 315 + 30 * i, 105 - 30 * i, {}, { flipX: true }))]).path, g = p.findIndex(s => s.x > 270 && s.y === 135);
  assert(g > 0 && p[g].x < 290, "it lands on the end"); let e = g; while (p[e].y === 135) e++; assert(p[e - 1].x > 298.6 && p[e].x < 303, "level up to the end, down after it: " + p[e].x); }

{ // an H block touched on the same tick as its block already saves the head (152755949; GDLM_HARMNOW), if it is up to 10 over the underside; a head that comes in 14.6 over it is
  // not stopped, and dies on the block's front (Firework 75206202, 1152: 14.5; GDLM_HDEEP)
  const dies = (b, t) => run([o(1, 300, 90), ...(b ? [o(1859, 300, 90)] : [])], tap(t)).path.some(s => s.dead);
  assert(dies(false, 176), "without it the block's front kills"); assert(!dies(true, 176), "with it the cube goes on"); assert(dies(true, 170), "too deep in: not stopped"); }

{ // a rising cube is lifted by a block that comes up under it faster than it flies (GDLM_CUBERISE) and stands on it, speed 0 (Power #5 76421638, 4574-4640; GDLM_OVERTAKEN); one it is faster than leaves it its speed (75191065, 1540: 0.004 a tick, in the recorded plays)
  const objs = [o(35, 60, 2), o(901, 342, 300, { 51: "5", 28: "0", 29: "90", 10: "0.15", 30: "0" })]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
  const p = run(objs, tap(262)).path; assert(!p.some(s => s.dead), "the block does not kill it");
  assert(p.some((s, i) => i > 264 && i < 330 && p[i - 1].vy > 1 && s.vy === 0 && s.grounded && s.y - p[i - 1].y > p[i - 1].vy * 0.225 + 0.3), "it is put on the block's top on its way up"); }

{ // a pad taken while riding down a slope starts from where gravity alone left the cube on that tick, not from the slope's step (28794068, 1774; GDLM_PADSLOPE)
  const objs = [o(747, 40, 45, { 54: "160" }), o(35, 450, 107), ...[0, 1, 2, 3].map(i => o(1339, 330 + 60 * i, 165 - 30 * i, {}, { flipX: true }))]; for (let x = 15; x < 300; x += 30) objs.push(o(1, x, 165));
  const p = run(objs).path, i = p.findIndex(s => s.vy > 12); assert(i > 0 && p[i - 1].onSlope, "it rides onto the pad");
  near(p[i - 1].y - p[i - 2].y, -0.649, 0.002, "the slope's step"); near(p[i].y - p[i - 1].y, -0.049, 0.002, "one tick of gravity from rest"); }
// the fifth lot of 2026-12-25: what a size portal, a gate, an orb or a slope's end does to each mode
{ // a standing mini cube that grows stands at its new height the same tick; a pad only the grown cube reaches is taken a tick later (151575889, 1654; GDLM_GROWSTAND, GDLM_GROWPAD)
  const p = run([o(747, 40, 45, { 54: "60" }), ...Array.from({ length: 12 }, (_, k) => o(1, 105 + 30 * k, 15)), o(101, 180, 75), o(99, 330, 75), o(140, 330, 32)]).path, i = p.findIndex((s, k) => k > 100 && !s.mini && p[k - 1].mini); assert(i > 0, "it grows");
  near(p[i - 1].y, 39, 1e-6, "mini on the blocks"); near(p[i].y, 45, 1e-6, "stood up at once"); near(p[i].vy, 0, 1e-6, "not on the pad yet"); assert(p[i + 1].vy > 9, "the pad a tick later: " + p[i + 1].vy); }

{ // a spider on a block that turns into a cube stands at the cube's height the same tick, on GD's ground a tick later (152343286, 5867; 152430888, 15020; GDLM_CUBESTAND)
  const at = objs => { const p = run(objs).path, i = p.findIndex((s, k) => k > 60 && s.mode === "cube" && p[k - 1].mode === "spider"); assert(i > 0, "it turns"); return p[i].y - p[i - 1].y; };
  const objs = [o(747, 40, 45, { 54: "170" }), o(1331, 150, 210), o(12, 400, 210)]; for (let x = 15; x < 600; x += 30) objs.push(o(1, x, 165));
  near(at(objs), 1.5, 1e-6, "on a block: at once"); near(at([o(1331, 60, 45), o(12, 400, 45)]), 0, 1e-6, "on the ground: a tick later"); }

{ // floor strips 360 wide: one with its centre right on a 100-unit line is lost a section sooner (152803582, 7749; GDLM_SECEDGE)
  const lost = c => { const p = run([o(747, 40, 45, { 54: "120" }), o(1, 105, 105, { 128: "5", 129: "1" }), o(468, c, 119.25, { 128: "12", 129: "1" })]).path; const i = p.findIndex(s => s.x > c && s.y < 134.999); return p[i].x; };
  const on = lost(300), past = lost(301); assert(on > 400 && on < 400 + 1.299, "centre on the line: lost on the very tick he passes 400 (GDLM_SECAFTER=0 = a tick later): " + on); assert(past > 480, "centre past it: kept to its end, " + past); }

{ // a spider that rides a slope into a teleport portal comes out at rest (28794068, 4435; GDLM_TPSLOPE)
  const objs = [o(747, 40, 45, { 54: "170" }), o(1331, 150, 220), ...[0, 1, 2, 3].map(i => o(1339, 330 + 60 * i, 165 - 30 * i, {}, { flipX: true })), o(747, 440, 105, { 54: "200" })]; for (let x = 15; x < 300; x += 30) objs.push(o(1, x, 165));
  const p = run(objs).path, i = p.findIndex((s, k) => s.x > 400 && /teleport/.test(s.act || "")); assert(i > 0 && p[i - 1].onSlope, "it rides in");
  near(p[i].vy, 0, 1e-6, "vy at the exit"); assert(p[i + 1].vy <= 0 && p[i + 1].vy > -0.3, "then it only falls: " + p[i + 1].vy); }

{ // a UFO's press on a toggle orb goes on to the red orb on the same spot, kA40 off or on (75191065, 3841); a cube's too (GDLM_UFOTOGGLE, GDLM_TOGGLEALL)
  const vy = (id, hdr) => { const p = run([o(id, 100, 45), o(1594, 300, 30, { 51: "9" }), o(1333, 300, 30)], tap(228), hdr).path; return Math.max(...p.slice(227, 232).map(s => s.vy)); };
  near(vy(111, {}), 11.275, 0.01, "the UFO takes the red orb (a flap is 6.871)"); assert(vy(12, {}) > 13, "the cube takes it too: " + vy(12, {}));
  const low = (robot, hdr) => { const p = run([o(robot ? 745 : 12, 100, 45), o(1594, 300, 60, { 51: "9" }), o(1330, 300, 60)], [...tap(150, 30), ...tap(212)], hdr).path; return Math.min(...p.slice(212, 216).map(s => s.vy)); };
  near(low(true, {}), -15, 0.2, "a robot's press goes on to the black orb (75191065, 8119)"); }

{ // a UFO's flap off a rising slope has a quarter of the slope's launch on top (75191065, 3361; GDLM_UFOSLOPEFLAP)
  const flap = slope => { const p = run([o(111, 60, 45), ...(slope ? [0, 1, 2, 3].map(i => o(1339, 315 + 60 * i, 15 + 30 * i)) : [])], tap(300)).path, i = p.findIndex(s => s.act === "flap"); assert(i > 0, "it flaps"); return p[i].vy; };
  const flat = flap(false), up = flap(true); assert(up > flat + 0.5 && up <= 8 + 1e-9, `flat ${flat}, off the slope ${up}`); }

{ // a UFO let go under a falling ceiling slope follows it from vy -2, and is thrown down off its low end (75191065, 3522-3525; GDLM_UFOCEIL2)
  const fly = t => run([o(111, 60, 45), o(747, 305, 45, { 54: "225" }), o(1339, 330, 250, {}, { rot: 180, flipX: true })], tap(t)).path;
  const p = fly(240), i = p.findIndex((s, k) => k > 235 && s.act === "flap"); near(p[i + 2].vy, -2, 1e-6, "from -2"); near(p[i + 10].y - p[i + 9].y, -0.649, 0.002, "along the line");
  const q = run([o(111, 60, 45), o(747, 305, 45, { 54: "219" }), o(1339, 315.6, 260, {}, { rot: 270 })]).path, e = q.findIndex((s, k) => k > 5 && s.x > 320 && s.vy < q[k - 1].vy - 1);
  assert(e > 0, "thrown off the low end"); near(q[e].x, 323.3, 1.5, "at the low end"); near(q[e].vy, -6.567, 0.01, "with the slope's launch"); }

{ // a ball falling beside a 2:1 falling ceiling slope is pushed down along its line and keeps its own speed (114044570, 4429; GDLM_BALLDOWN)
  const p = run([o(47, 60, 45), o(747, 270, 45, { 54: "215" }), ...[0, 1].map(i => o(1339, 315 + 30 * i, 240 - 60 * i, {}, { rot: 270 }))]).path, i = p.findIndex(s => s.x > 336);
  for (const k of [i, i + 2, i + 5]) { near(p[k + 1].y - p[k].y, -2.597, 0.003, "down the line"); near(p[k + 1].vy - p[k].vy, -0.129, 0.002, "its own fall"); }
  near(p[i].y + 2 * p[i].x, p[i + 5].y + 2 * p[i + 5].x, 0.01, "on the line"); }

{ // an upside-down robot goes over from a flat ceiling to a falling slope at its foot point, not at its box's corner (28794068, 6488; GDLM_UDROBOT)
  const ceil = []; for (let x = 105; x < 400; x += 30) ceil.push(o(1, x, 195)); ceil.push(...[0, 1, 2].map(i => o(1339, 420 + 60 * i, 165 - 30 * i, {}, { rot: 180, flipX: true })), ...[0, 1, 2].map(i => o(1, 405 + 30 * i, 195)));
  const p = run([o(745, 60, 45), o(11, 100, 45), ...ceil]).path, i = p.findIndex(s => s.x > 300 && s.y < 164.9); near(p[i - 1].y, 165, 0.1, "flat before"); near(p[i].x, 386.9, 1, "pushed down from its foot point on"); }

{ // an upside-down mini cube passes the point where a falling and a rising ceiling slope meet (9229228, 595; GDLM_UDVTIP)
  const p = run([o(101, 60, 45), o(11, 100, 45), ...[0, 1, 2].map(i => o(1338, 315 + 30 * i, 195 - 30 * i, {}, { rot: 180, flipX: true })), ...[0, 1, 2].map(i => o(1338, 405 + 30 * i, 135 + 30 * i, {}, { rot: 180 })), ...[...Array(10)].map((_, i) => o(1, 15 + 30 * i, 225))]).path;
  const a = p.find(s => s.x > 340), b = p.find(s => s.x > 385); near(b.y - a.y, a.x - b.x, 0.02, "down the falling slope's line right to the point, not held off by the rising one"); assert(!p.some(s => s.dead && s.x < 440), "alive"); }

{ // a portal shut in behind a spike row is a picture, not a requirement of the route; one a gap leads to is (Honeycrisp; GDLM_FENCED)
  const row = gap => { const a = [o(13, 60, 45)]; for (let x = 180; x < 400; x += 30) if (!gap || x < 270 || x > 330) a.push(o(667, x, 7)); a.push(o(47, 300, -15, {}, { rot: 90 })); return a; };
  const shut = gap => { const w = GD.makeWorld(row(gap), {}); return GD.fenced(w, w.items.find(b => b.d.mode === "ball"), { mini: false, floorY: 0, ceilY: 300 }); };
  assert(shut(false), "behind the row: shut in"); assert(!shut(true), "a gap in the row: it can be taken");
  assert(GD.solveSweep(GD.makeWorld(row(false), {}), {}).ok, "the ship flies on past the picture"); }

{ // a spider orb or pad sends the way it points, not against the player's gravity (Mirage 7215, 142831332, 151872047; GDLM_SPIDERARROW)
  const roof = []; for (let x = 15; x < 600; x += 30) roof.push(o(1, x, 165));
  const jump = (up, ex) => { const p = run([...roof, ...(up ? [] : [o(11, 60, 45)]), o(3004, 230, up ? 40 : 110, {}, ex)], tap(175)).path; let m = 0; for (let k = 170; k < 185; k++) { const d = p[k + 1].y - p[k].y; if (Math.abs(d) > Math.abs(m)) m = d; } return m; };
  assert(jump(true, {}) > 100, "on the floor, orb up: up"); assert(jump(false, { flipY: true }) < -100, "on the roof, orb down (key 5): down");
  assert(jump(false, { rot: 180 }) < -100, "on the roof, orb down (turned): down"); assert(!(jump(false, {}) < -20), "on the roof, orb up: not down " + jump(false, {}));
}

{ // three object kinds the import had as killers: the half plank 1911 is stood on, heart / potion / skull are walked through (Nullspace 146888885, 2026-12-25)
  const row = []; for (let x = 195; x < 700; x += 30) row.push(o(1911, x, 26));
  const p = run(row, tap(120)).path; assert(p.some(s => s.x > 300 && s.x < 600 && s.grounded && s.y > 40), "the cube stands on the planks"); assert(!p.some(s => s.dead && s.x < 600), "and lives");
  for (const id of [1587, 1589, 1598]) assert(!run([o(id, 200, 15)]).path.some(s => s.dead && s.x < 400), id + " kills nobody"); }

{ // an area move centred on an edge of the screen moves what is near that edge, not what is near (0, 0) (Buzz Wave 152894176; GDLM_AREAEDGE)
  const lift = c => { const w = GD.makeWorld([o(3006, 30, 300, { 51: "5", 538: String(c), 222: "100", 241: "1", 237: "0", 239: "90" }), o(1, 700, 115, { 57: "5" }), end], {}), p = GD.run(w, []).path;
    const at = x => { const s = p.find(q => q.x >= x), b = GD.posedObjects(w, s).find(q => Math.abs(q.o.x - 700) < 1); return Math.abs((b ? b.o.y : 115) - 115); }; return { right: at(700 - 75 - 284.5), left: at(700 - 75 + 284.5), mid: at(625) }; };
  const R = lift(-10), L = lift(-5); assert(R.right > 60 && R.left < 1 && R.mid < 1, "right edge " + JSON.stringify(R)); assert(L.left > 60 && L.right < 1 && L.mid < 1, "left edge " + JSON.stringify(L)); }

{ // a solid marked "Passable" (key 134) is gone through from the front and from below, and stood on from the side the player falls to (SAMMAN 152688999; GDLM_PASSLAND)
  const w = GD.makeWorld([o(1, 300, 15, { 134: "1" }), o(1, 330, 15, { 134: "1" }), o(1, 360, 15, { 134: "1" }), end], {});
  const walk = GD.run(w, []).path; assert(!walk.some(s => s.dead && s.x < 600), "walks through the front"); assert(!walk.some(s => s.x > 300 && s.x < 360 && s.y > 16), "and stays on the ground");
  const p = GD.run(w, tap(Math.round(200 / 1.298))).path; assert(p.some(s => s.x > 280 && s.x < 380 && s.grounded && s.y > 44), "a jump lands on top"); }

{ // a platform a trigger raised and another then starts to grow keeps its rider (Leisure 149517742, tick 4611: the cube fell the whole raise in one tick; GDLM_SCALERIDE)
  const objs = [o(35, 60, 2), o(901, 10, 300, { 51: "5", 28: "0", 29: "60", 10: "0", 30: "0" }), o(2067, 500, 300, { 51: "5", 150: "1.1", 151: "1.1", 10: "2", 30: "0" })];
  for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 15, { 57: "5" }));
  const p = run(objs).path.filter(s => s.x > 300 && s.x < 1000); assert(p.length > 400, "rides on"); for (const s of p) near(s.y, 106, 2, "stays on top at x " + Math.round(s.x)); }

{ // a teleport's force goes the way its exit faces, the flip counted: a 747 turned -90 throws up, flipped as well it throws down;
  // a 2902 throws along its TARGET, whatever way it is turned itself (Crystal drops 152750722: the ball thrown into the spikes; GDLM_TPEXIT)
  const vy = objs => { const p = run([...objs, o(1, 900, 1200)]).path, i = p.findIndex(s => s.y > 200); assert(i > 0, "it teleports"); return p[i].vy; };
  const F = { 54: "400", 345: "1", 346: "6" };
  assert(vy([o(747, 300, 20, F, { rot: -90 })]) > 5, "turned -90: up"); assert(vy([o(747, 300, 20, F, { rot: -90, flipX: true })]) < -5, "flipped too: down");
  const to = x => [o(2902, 300, 45, { 51: "7", 345: "1", 346: "6" }), o(2064, 330, 445, { 57: "7" }, x)];
  assert(vy(to({ rot: 90 })) > 5, "a target turned 90: up"); assert(vy(to({ rot: -90 })) < -5, "a target turned -90: down"); }

{ // a rising ship is put up on a block's top just over its feet not when the block sinks 0.2 a tick or more (Fire #5 27448202, 2940; GDLM_RISEUP)
  const lift = (dy, dur = "1", up = 0.7) => { let m = 0; for (let y = 60; y < 160; y += 2) {
    const p = run([o(13, 60, 45), o(747, 270, 45, { 54: String(y) }), o(901, 100, 300, { 51: "5", 28: "0", 29: dy, 10: dur, 30: "0" }), o(1, 330, 150 - up * dy, { 57: "5" })], tap(180, 400)).path;
    for (let k = 1; k < p.length; k++) if (p[k].x > 300 && p[k].x < 360 && p[k].mode === "ship" && p[k - 1].vy > 0 && p[k].vy > 0 && !p[k].dead) m = Math.max(m, p[k].y - p[k - 1].y - p[k].vy * 0.225); } return m; };
  assert(lift("90") > 1, "a block on its way up lifts it: " + lift("90")); assert(lift("-90") < 0.5, "a sinking one does not: " + lift("-90"));
  assert(lift("-15") < 0.5, "0.06 a tick does not either (Strange #3 99230232, 7533: 0.025; GDLM_SINKCUT): " + lift("-15")); assert(lift("-36") < 0.5, "0.15 does not (152554545, 5366: 0.112; GDLM_SINKSNAP): " + lift("-36"));
  assert(lift("90", "0.05", 1) < 0.5, "nor one that has come to rest (Sakupen Egg 58002670, 8374; GDLM_RISEREST): " + lift("90", "0.05", 1)); }

{ // a block that comes up fast under a player and stops throws him on at its own speed, the right way for both gravities (Nine Circles XII 13703326, 1194 and 1198; GDLM_BLOCKTHROW)
  const thrown = (d, t) => { const objs = d > 0 ? [o(35, 60, 2)] : [o(11, 60, 45), o(1, 15, 165), o(1, 45, 165), o(1, 75, 165)];
    objs.push(o(901, 250, 300, { 51: "5", 28: "0", 29: String(d), 10: t, 30: "0" })); for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, d > 0 ? 15 : 165, { 57: "5" }));
    const s = run(objs).path.find(q => q.x > 249 && q.x < 700 && Math.abs(q.vy) > 1); return s ? s.vy : 0; };
  near(thrown(90, "0.1"), 15, 1e-3, "3.75 a tick up"); near(thrown(-90, "0.1"), -15, 1e-3, "upside down, 3.75 a tick down"); near(thrown(90, "0.5"), 0, 1e-6, "0.75 a tick: too slow to throw"); }

{ // a ball falling past the top of a rising 45-degree slope is held there a tick and thrown off at 2.222 (Grave #1 75214901, 5008-5010 and 5075-5077; GDLM_BALLTIP)
  const p = run([o(47, 60, 45), o(747, 250, 45, { 54: "60" }), o(1338, 306, 15)]).path, i = p.findIndex(s => s.x > 300 && s.y === 45 && s.vy === 0); assert(i > 0, "held on the top");
  assert(p[i - 1].vy < -5, "it was falling"); near(p[i + 1].vy, 2.222, 1e-3, "thrown off"); assert(p[i + 2].y > 45.2, "and up"); }

{ // a wave meets a portal turned off the grid with its plain box first, not with the wider box round its turned square (3013070, 12188; GDLM_WAVEPBOX)
  const w = GD.makeWorld([o(660, 60, 45), o(11, 420, 100, {}, { rot: 1 }), end], {}), b = w.items.find(q => q.o.x === 420), p = GD.run(w, tap(255, 400)).path;
  const i = p.findIndex(s => s.x > 200 && s.grav < 0); assert(i > 0, "it takes the portal"); assert(p[i].x + 5 >= b.x0 - 1e-6, "not before its box is there: " + (b.x0 - p[i].x)); }

{ // a level with "dynamic level height" (kA37) is cut into cells 100 high too: an object two cells away does nothing (152430888, 8389; GDLM_YSEC)
  const wall = (hdr, y, ex) => run([o(1, 300, y, { 128: "1", 129: "20", ...ex })], [], hdr).path.some(s => s.dead && s.x < 400);
  assert(wall({}, 300), "off: a tall wall kills"); assert(!wall("kA37,1", 300), "on: its centre is two cells up, walked through");
  assert(wall("kA37,1", 200), "one cell up: it kills"); assert(wall("kA37,1", 300, { 511: "1" }), "key 511: it kills from anywhere"); }

{ // two sizes off the plays: the green gravity portal is narrower than the others (152765343, 814; 152343286, 8681), the spider pad bigger than the other pads (114044570, 7247)
  const box = id => { const b = GD.makeWorld([o(id, 600, 105), end], {}).items.find(q => q.o.id === id); return [(b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2]; };
  const [gw] = box(2926), [pw, ph] = box(3005), [sw] = box(1933);   // and the swing portal narrower too (152685340, 9152)
  assert(gw >= 11.78 && gw < 12, "green gravity portal: " + gw); assert(pw >= 14.21 && pw < 15.5 && ph >= 5.06 && ph < 5.4, "spider pad: " + pw + " x " + ph); assert(sw > 16.3 && sw < 17, "swing portal: " + sw); }

// Run 14, 2026-12-25: three rules off the second lot of plays (PHYSICS.md, the same table)
{ // a press let go in the tick before the ball lands is no tap: it rolls on (76000416, 20105 and 341613, 16961; GDLM_BALLKEEP=1 flipped it)
  const objs = [o(47, 150, 45)]; for (let x = 315; x < 1500; x += 30) objs.push(o(1, x, 165));
  const land = run(objs, tap(260)).path.findIndex((s, k) => k > 262 && s.grav === -1 && s.grounded);
  const flips = rel => run(objs, [...tap(260), { tick: land - 8, type: "press" }, { tick: land + rel, type: "release" }]).path.slice(land, land + 6).some(s => s.grav === 1);
  assert(land > 270, "it lands on the ceiling");
  for (const rel of [-2, -1, 0]) assert(!flips(rel), `let go before it is down (${rel}): it rolls on`);
  assert(flips(1), "held through the landing: it flips"); }

{ // a robot's jump off a rising 45 degree slope takes a quarter of the slope's launch on top, not halved (27929950, 6400; 28270854, 2240; GDLM_ROBOTSLOPE=0 = none)
  const objs = [o(745, 90, 45)]; for (let i = 0; i < 8; i++) { objs.push(o(1338, 315 + 30 * i, 15 + 30 * i)); for (let j = 0; j < i; j++) objs.push(o(1, 315 + 30 * i, 15 + 30 * j)); }
  const top = t => Math.max(...run(objs, tap(t, 1)).path.slice(t - 1, t + 3).map(s => s.vy)), flat = top(150), off = top(290);
  assert(run(objs).path[288].onSlope, "it walks up the slope"); near(flat, 5.59, 0.02, "a flat jump"); assert(off > flat + 0.8, `off the slope ${off}, flat ${flat}`); }

{ // a mini ship resting on the floor that grows is stood up on it in that tick (75379535, 19945; 76661488, 11514; GDLM_GROWSHIP=0 left it 6 deep)
  const p = run([o(13, 150, 45), o(101, 250, 45), o(99, 600, 45)]).path, i = p.findIndex((s, k) => k > 0 && p[k - 1].mini && !s.mini);
  assert(i > 0 && p[i - 1].mode === "ship", "a mini ship grows"); near(p[i - 1].y, 9, 0.05, "it rested on the floor"); near(p[i].y, 15, 1e-6, "stood up at once"); near(p[i].vy, 0, 1e-6, "at rest"); }

{ // the spin is set when it starts (82 plays, the logged turn of every air tick; GDLM_SPINKEEP=0, GDLM_LEVEL0=0 = as before)
  const turn = (p, k) => p[k].rot - p[k - 1].rot;
  // a cube that shrinks in the air keeps 1.7308
  let p = run([o(101, 260, 105)], tap(180)).path, i = p.findIndex(s => s.mini);
  assert(i > 0 && !p[i].grounded, "it shrinks in the air"); near(turn(p, i + 5), 1.7308, 1e-6, "a shrunk cube's spin");
  // a cube thrown off the end of a rising slope turns backwards at half speed
  const ramp = [0, 1, 2].map(k => o(1338, 315 + 30 * k, 15 + 30 * k));
  p = run(ramp).path; i = p.findIndex((s, k) => k > 0 && p[k - 1].onSlope && !s.onSlope && !s.grounded && s.vy > 1);
  assert(i > 0, "the slope throws it"); near(turn(p, i + 4), -1.7308 / 2, 1e-6, "thrown off a slope");
  // a ball thrown by a yellow pad keeps its roll, by a yellow orb it turns the other way at 1 / sqrt 2
  p = run([o(47, 150, 45), o(35, 400, 2)]).path; i = p.findIndex(s => s.act === "yellow pad"); assert(i > 0, "the pad"); near(turn(p, i + 4), 2.5, 1e-6, "off a pad");
  p = run([o(47, 150, 45), o(35, 400, 2), o(36, 520, 100)], [{ tick: 330, type: "press" }, { tick: 600, type: "release" }]).path; i = p.findIndex(s => s.act === "yellow orb");
  if (i > 0) near(turn(p, i + 4), -2.5 * 0.85 / 1.2, 1e-6, "off an orb"); else assert(false, "the orb");
  // on a 45 degree slope the ball rolls sqrt 2 as fast
  p = run([o(47, 150, 45), ...ramp]).path; i = p.findIndex(s => s.onSlope); assert(i > 0, "the ball on the slope"); near(turn(p, i + 5), 2.5 * Math.SQRT2, 1e-6, "on a slope");
  // a ship that becomes a ball starts level
  p = run([o(13, 150, 45), o(47, 400, 100)], tap(150, 60)).path; i = p.findIndex(s => s.mode === "ball"); assert(i > 0 && p[i - 1].mode === "ship" && Math.abs(p[i - 1].rot) > 1, "a tilted ship"); near(p[i].rot, 0, 1e-6, "level as a ball"); }

{ // a force block pushes past the fall cap: 15 + its push (143490003, 9759; Dash, 21514; GDLM_FORCECAP=0 = capped at 15)
  const force = f => run([o(35, 105, 2), o(1330, 195, 105), o(2069, 215, 75, { 149: f }, { rot: 180 })], [{ tick: 125, type: "press" }, { tick: 300, type: "release" }]).path;
  const low = p => Math.min(...p.map(s => s.vy)), none = low(force("0")), push = low(force("4"));
  near(none, -15, 1e-6, "no push: the cap"); near(push, -15.9, 1e-3, "pushed past the cap"); }

{ // a spider on the ground teleports before that tick's blocks are looked at (152430888, 10304): a recorded play (asGame) is spared a wall
  // a plan still dies on, and is at the same spot from the press on (GDLM_SPIDERNOW=0 = both die)
  const objs = [o(1331, 150, 45), o(1, 615, 15)]; for (let x = 315; x < 1200; x += 30) objs.push(o(1, x, 165));
  const w = GD.makeWorld([...objs, end], {}), go = (ev, asGame) => GD.run(w, ev, { asGame }).path;
  const free = go([], false), d = free.length - 1; assert(free[d].dead && free[d].mode === "spider", "it runs into the wall");
  const plan = go(tap(d, 4), false), game = go(tap(d, 4), true);
  assert(plan[plan.length - 1].dead && plan.length === free.length, "the plan dies on the wall"); assert(game.length > d + 100 && game[d].grav === -1, "GD's is on the ceiling already");
  const a = go(tap(d - 40, 4), false), b = go(tap(d - 40, 4), true); assert(b[d - 40].grav === -1 && a[d - 40].grav === 1, "one tick apart");
  for (const k of [d - 39, d - 20, d + 60]) near(a[k].y, b[k].y, 1e-6, "the same from the press on"); }

// Run 14, the fourth lot: 152685340 matches GD to its death with these
{ // a swing's orb throws it at 0.6 of the cube's, a red one keeps its speed over the swing's own cap of 8 (152685340, 10100 and 11200; the orb lab; GDLM_SWINGORB)
  const vy = id => { const p = run([o(1933, 150, 45), o(id, 400, 30)], [{ tick: 285, type: "press" }, { tick: 288, type: "release" }]).path, i = p.findIndex(s => / orb$/.test(s.act || "")); assert(i > 0, "it takes the orb " + id); return Math.max(...p.slice(i, i + 3).map(s => Math.abs(s.vy))); };
  near(vy(36), 11.18 * 0.6, 0.3, "yellow"); assert(vy(1333) > 8.5, "red: " + vy(1333)); assert(vy(141) < vy(36) - 1, "pink is the weakest"); }

{ // controls that come back on with the button still down count from that same tick (113410989, 3230; GDLM_CTLBACK)
  const p = run([o(13, 100, 45), o(2899, 170, 300, { 165: "1" }), o(2899, 230, 300, { 165: "-1" })], tap(80, 2000)).path, a = p.findIndex(s => s.noCtl), i = p.findIndex((s, k) => k > a && !s.noCtl);
  assert(a > 0 && i > a, "off, then on"); assert(p[i - 1].vy < p[i - 2].vy && p[i].vy > p[i - 1].vy, `down until then, up from that tick: ${[p[i - 2].vy, p[i - 1].vy, p[i].vy]}`); }

{ // a rising robot is lifted by a block that comes up under it, as the cube is (152685340, 11583; GDLM_ROBOTRISE)
  const objs = [o(745, 60, 45), o(35, 105, 2), o(901, 342, 300, { 51: "5", 28: "0", 29: "90", 10: "0.15", 30: "0" })]; for (let x = 150; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
  const p = run(objs, tap(262, 30)).path;
  assert(p.some((s, i) => i > 264 && i < 330 && s.mode === "robot" && p[i - 1].vy > 1 && s.vy > 1 && s.y - p[i - 1].y > s.vy * 0.225 + 1), "it is put on the block's top on its way up"); }

{ // a gravity portal ends a robot's hover: one more tick of it, then gravity pulls (152685340, 12200-12202; GDLM_HOVERFLIP)
  const p = run([o(745, 60, 45), o(11, 330, 75)], [{ tick: 225, type: "press" }, { tick: 400, type: "release" }]).path, i = p.findIndex(s => s.grav === -1);
  assert(i > 0 && p[i - 1].vy === p[i - 2].vy && p[i - 1].vy > 5, "it is hovering when it turns over"); near(p[i + 1].vy, p[i].vy, 1e-6, "one more tick of hover"); near(p[i + 2].vy - p[i].vy, 0.195, 0.025, "then gravity"); }

{ // a cube that lands on level blocks with its box still over the tip of the slope before them is thrown off the tip (25969464, 4049; GDLM_CUBETIPFLAT)
  let thrown = 0; for (let y = 90; y < 150; y += 3) { const objs = [o(747, 312, 45, { 54: String(y) }), o(1339, 330, 45)]; for (let x = 375; x < 900; x += 30) objs.push(o(1, x, 45));
    const p = run(objs).path, i = p.findIndex(s => s.y === 75 && s.vy === 0); if (i > 0 && p[i].x > 354 && p[i].x < 374 && p[i + 1].vy > 1) thrown++; }
  assert(thrown > 0, "thrown off the tip"); }

{ // an upside-down ship lands on a floor slope, 15 / cos(angle) over its line, its fall gone (4259126 P2, 27083; GDLM_FLIPSHIP=0 = through it)
  const S = [];for (let k = 0; k < 6; k++) S.push(o(333, 420 + 60 * k, 165 - 30 * k, {}, { flipX: true }));
  const p = run([o(13, 150, 45), o(11, 300, 255), o(1, 3000, 900)].concat(S), [{ tick: 60, type: "press" }]).path;
  let hit = 0; p.forEach((q, k) => { if (q.grav === -1 && q.mode === "ship" && q.x > 400 && q.x < 660) { const line = 180 - (q.x - 390) / 2; assert(q.y >= line + 15 * Math.hypot(1, 0.5) - 0.01, "not in the slope at " + k + ": " + (q.y - line)); if (p[k - 1].vy < -1 && q.vy === 0) hit++; } });
  assert(hit > 0, "it met the slope"); }

{ // a cube's and a ball's band in dual is 270 high (7 of 7 stretches in GD; GDLM_DUAL270=0 = 300 / 240)
  const roof = pre => { const p = run([o(286, 200, 45)].concat(pre), []).path; const q = p.find(z => z.p2 && z.x > 230); assert(q, "in dual"); return q.ceilY - q.floorY; };
  assert.equal(roof([]), 270, "cube"); assert.equal(roof([o(47, 100, 45)]), 270, "ball"); assert.equal(roof([o(13, 100, 45)]), 300, "ship"); }
{ // ... a robot's too (38655495, 9376, and four more; GDLM_ROBOT270=0 = 300)
  const p = run([o(745, 100, 45), o(286, 200, 45)], []).path, q = p.find(z => z.p2 && z.x > 230); assert(q && q.mode === "robot" && q.p2.mode === "robot", "two robots"); assert.equal(q.ceilY - q.floorY, 270, "a robot's dual band"); }
{ // ...and a ball's floor comes from that height too: a dual portal at y 420 gives 270..540 (27786218 played for it: the camera rests at 405)
  const q = run([o(47, 100, 45), o(747, 170, 45, { 54: "375" }), o(286, 190, 420)]).path.find(z => z.p2); assert(q, "in dual, high up"); assert.equal(q.floorY, 270, "the ball's dual floor"); }

{ // a standing robot that turns into a cube with the button held jumps on the next tick, at full speed (141079854, 2341; GDLM_ROBOTCUBE)
  const p = run([o(745, 100, 45), o(12, 900, 45)], tap(140, 2000)).path, i = p.findIndex((s, k) => k > 200 && s.mode === "cube");
  assert(i > 0 && p[i - 1].grounded && p[i - 1].mode === "robot", "the robot stands before the portal");
  assert(p[i + 1].vy > 11.17, "jumps next tick, full speed: vy " + p[i + 1].vy); }

{ // a pad under the edge of a block the cube lands on throws it from where it had fallen to, it never lands (Nullspace 146888885, 13016; GDLM_PADFIRST)
  const p = run([o(35, 60, 2), o(1, 233, 45), o(1, 263, 45), o(140, 205, 50)]).path, i = p.findIndex(s => /pink pad/.test(s.act || ""));
  assert(i > 0, "the pad under the edge is taken"); assert(p[i].y < 70 && p[i].vy > 0, "thrown from below the block's top: y " + p[i].y); }

{ // linked tiles (key 108) move by the leftmost one's distance that an area move takes along, marked as area parent (279) or group parent (34) (SAMMAN 152688999,
  // 883; Celebration Station 143564993, 3018; GDLM_AREAPARENT, GDLM_AREALINK)
  const tile = (x, y, p) => o(1, x, y, { 57: "9", ...p });
  const area = o(3006, 45, 405, { 51: "9", 218: "450", 222: "390", 242: "0", 243: "2", 262: "1", 263: "1", 264: "1", 276: "0", 283: "1", 538: "-1" });
  const at = (link, left = link) => { const w = GD.makeWorld([area, tile(300, 300, link), tile(240, 300, left), end], {}), p = GD.run(w, []).path;
    const q = GD.posedObjects(w, p[100]); const y = x => q.find(e => w.objects[e.i].x === x).o.y; return [y(300), y(240)]; };
  const own = at({}), par = at({ 108: "2" }, { 108: "2", 279: "1" }), linked = at({ 108: "2", 34: "1" });
  assert(Math.abs(own[0] - own[1]) > 5, "each by its own place when not linked"); near(linked[0], own[1], 1e-6, "linked: the left one's place counts for both"); near(par[0], par[1], 1e-6, "both by the parent"); near(par[1], own[1], 1e-6, "the parent by its own"); }

{ // a rising cube / robot whose feet are less than 10 under the top of a tile an area move lifts is put on it, its speed kept (Not water 142831332,
  // 2103; robot 152688999, 3236, 26618473, 3260; GDLM_AREARISE, GDLM_ROBOTRISE)
  const area = o(3006, 15, 405, { 51: "9", 218: "60", 222: "480", 242: "12", 243: "2", 262: "1", 263: "1", 264: "1", 276: "1", 283: "0", 538: "-1" });
  const lifted = (pre, still) => { let n = 0; for (let x = 330; x < 420; x += 4) { const p = run([area, ...pre, o(1, x, 45, still ? {} : { 57: "9" })], tap(220, 40)).path;
    for (let k = 225; k < 330 && p[k]; k++) if (p[k].vy > 1 && p[k - 1].vy > 1 && p[k].y - p[k - 1].y - p[k].vy * 0.225 > 1) { n++; break; } } return n; };
  assert.equal(lifted([], true), 0, "a still block lifts nobody"); assert(lifted([], false) > 0, "the cube is lifted"); assert(lifted([o(745, 100, 45)], false) > 0, "the robot is lifted"); }

{ // a held jump down the steep side of a slope: the slope sets his height, his own speed goes on under gravity (27483789, 2905; GDLM_JUMPPIN=0 = the slope's speed)
  const S = []; for (let k = 0; k < 4; k++) S.push(o(666, 345 + 30 * k, 345 - 60 * k, {}, { rot: 90, flipX: true, flipY: true }), o(1, 345 + 30 * k, 405 - 60 * k), o(1, 345 + 30 * k, 435 - 60 * k));
  let pinned = 0;
  for (let x = 190; x < 290; x += 6) { const p = run([o(202, 60, 45), o(101, 100, 45), o(11, x, 45), o(1, 3000, 900)].concat(S), tap(60, 2000)).path;
    for (let k = 1; k + 5 < p.length; k++) if (p[k].grav === -1 && p[k].vy < -8 && p[k - 1].vy > -1 && Math.abs(p[k + 4].y - p[k].y + 4 * 3.2286) < 0.02) {
      near(p[k + 4].vy - p[k].vy, 0.86, 0.01, "gravity goes on"); pinned++; break; } }
  assert(pinned > 0, "a cube slid down the steep side");
}

{ // a cube rolling down a slope onto the ground goes on down its line, then stands up on it (39853981, 490-498; GDLM_SLOPEGROUND=0 = the ground stops it at once)
  let seen = 0; const end = 420;
  for (let k = 170; k < 205; k += 5) { const p = run([o(1, 345, 15), o(666, 390, 15, {}, { flipX: true })], tap(k)).path, i = p.findIndex(q => q.x > end - 8);
    if (i < 0 || !(p[i].y > 15.5 && p[i].y < 25 && p[i].vy < -2)) continue;   // on the slope's line
    const low = p.filter(q => q.y < 14.99 && q.x > end - 5), up = p.find(q => q.x > end + 11.46); seen++;
    assert(low.length >= 4, "it goes below the ground: " + low.length);
    near(low[low.length - 1].x, end + 11.46 - 0.65, 0.66, "until the foot point is past the end"); near(up.y, 15, 0.001, "then up on the ground"); near(up.vy, -2.597, 0.002, "with the slope's speed for a tick"); }
  assert(seen > 0, "the cube rode down the slope");
}

{ // a mini upside-down cube holds on to a ceiling slope that climbs away over it, up to the level ceiling (9229228; GDLM_UDSTICK=0 = it lets go)
  const objs = [o(101, 60, 45), o(11, 120, 45), o(1339, 360, 165, {}, { flipX: true, flipY: true }), o(1339, 420, 195, {}, { flipX: true, flipY: true })];
  for (let x = 105; x < 330; x += 30) objs.push(o(1, x, 165)); for (let x = 465; x < 900; x += 30) objs.push(o(1, x, 225));
  const p = run(objs).path, on = p.filter(s => s.x > 384 && s.x < 446); assert(on.length > 10, "it gets there");
  for (const s of on) near(s.y, 150 + (s.x - 330) / 2 - 9 * Math.hypot(1, 0.5), 0.05, "on the slope's line at x " + s.x.toFixed(1)); }

{ // a wave that turns into a cube with its new feet in a block's top stands on it the same tick (152803582, 9498; 3325797, 11489; GDLM_WAVELAND=0 = a tick later)
  let stood = 0;
  for (let k = 0; k < 40; k++) { const objs = [o(660, 60, 45), o(12, 370 + 2 * k, 60)]; for (let x = 315; x < 900; x += 30) objs.push(o(1, x, 15));
    const p = run(objs, tap(60, 135)).path, i = p.findIndex((s, j) => j > 90 && s.mode === "cube" && p[j - 1].mode === "wave"); if (i < 0 || p[i].dead) continue;
    if (p[i - 1].y < 44 && p[i - 1].y > 36 && p[i].y - p[i - 1].y > -1.5 && p[i - 1].vy < 0) { near(p[i].y, 45, 1e-6, "stands on the block"); assert(p[i].grounded && p[i].vy === 0, "landed"); stood++; } }
  assert(stood > 0, "a wave met the portal just over the block"); }

{ // at 0.5x a jump off a slope takes a quarter of the slope's launch on top as at every speed (25886024, 10150: 11.217 off 45 degrees; GDLM_HALFJUMP=0 = +0.21)
  const objs = [o(200, 60, 45), o(1338, 405, 15), o(1338, 435, 45), o(1338, 465, 75)]; let n = 0;
  for (let k = 350; k < 380; k++) { const p = run(objs, tap(k, 5)).path, i = p.findIndex((s, j) => j && s.vy > 5); if (i > 0 && p[i - 1].onSlope && p[i - 1].slT <= 1) { near(p[i].vy, 11.217 - 0.212, 0.003, "the jump, a tick of gravity gone"); n++; } }
  assert(n > 0, "it jumped off the slope"); }

{ // where two rising slopes meet, a cube landing on the first is put on the higher of their lines and jumps by that slope (114044570, 9328; GDLM_TWOSLOPES=0 = by the first)
  const objs = [o(1338, 405, 15), o(1339, 450, 45), o(1, 435, 15), o(1, 465, 15)], p = run(objs, tap(113, 2000)).path, i = p.findIndex(s => s.onSlope);
  near(p[i].x, 405.05, 0.01, "lands on the steep one"); near(p[i].y, 30 + (p[i].x - 420) / 2 + 7.5 * Math.sqrt(5), 0.01, "on the gentle one's line drawn on before its foot");
  near(p[i + 1].vy, 11.58, 0.002, "jumps by the gentle one"); }

{ // two blocks landed on at once: the one the jump snap has moved him off is not the one remembered for the next snap (3325797, 15331 and 15444; GDLM_SNAPOFF=0 = it is)
  const objs = [o(200, 30, 45), o(747, 90, 45, { 54: "345" })]; for (let x = 15; x < 470; x += 30) objs.push(o(1, x, 345));
  for (let c = 0; c < 8; c++) objs.push(o(1, 525 + 90 * c, 315 - 30 * c), o(1, 555 + 90 * c, 315 - 30 * c));
  const p = run(objs, tap(188, 2000)).path, at = y => p.findIndex((s, i) => i > 188 && s.grounded && !p[i - 1].grounded && s.y === y), a = at(315), b = at(285);
  near(p[a].x - p[a - 1].x, 2.047, 0.01, "the first landing is snapped a unit on"); near(p[a].x, 645.898, 0.01, "off the block at 615");
  assert.equal(p[a].snapCx, 645, "the block under him is remembered"); near(p[b].x - p[b - 1].x, 1.047, 0.01, "the next landing is not snapped"); }

{ // an upside-down robot sliding down ceiling slopes: turned upright there it goes on down the slope's line, off at -2 (28794068, 6494; GDLM_ROBOTDOWN=0 = let through)
  const lid = n => { const objs = [o(745, 60, 45), o(11, 120, 45)]; for (let x = 105; x < 330; x += 30) objs.push(o(1, x, 165));
    for (let i = 0; i < n; i++) objs.push(o(1339, 360 + 60 * i, 135 - 30 * i, {}, { flipY: true })); return objs; };
  const p = run(lid(3).concat(o(10, 420, 100))).path, i = p.findIndex(s => s.x > 330 && s.grav === 1); assert(i > 0 && p[i].x < 480, "turned upright on the slopes");
  const line = s => 150 - (s.x - 330) / 2 - 15 * Math.hypot(1, 0.5);
  near(p[i].vy, -2, 0.001, "sets off at -2 the tick he is turned, as GD's row 6494"); near(p[i + 1].vy, -2.194, 0.002, "then gravity");
  for (let k = i; k < i + 4; k++) near(p[k].y, line(p[k]), 0.02, "still on the slope's line, tick " + (k - i));
  // and a thin block hidden behind the low end of a slope does not catch it (25886024, 13395; GDLM_BEHINDSLOPE=0 = it does)
  const q = run(lid(2).concat(o(1202, 448.5, 105, { 6: "90" }, { rot: 90 }))).path.filter(s => s.x > 400 && s.x < 446); assert(q.length > 20, "it gets there");
  for (const s of q) near(s.y, line(s), 0.05, "on the line past the hidden block at x " + s.x.toFixed(1)); }

{ // a plank hidden in the high end of a falling slope does not catch a robot who falls past it: he lands on the slope (152803582, 10260; GDLM_SLOPEHIDES=0 = he stands on the plank)
  const at = up => { const p = run([o(745, 60, 45), o(747, 100, 45, { 54: String(up) }), o(1339, 330, 165, {}, { flipX: true }), o(468, 300.8, 100, { 6: "90", 128: "5.24" }, { rot: 90, sx: 5.24 })]).path;
    const i = p.findIndex((s, k) => s.x > 250 && (s.grounded || s.onSlope)); return i < 0 ? null : p[i]; };
  const s = at(614); assert(s && s.onSlope, "on the slope, not on the plank"); near(s.y, 180 - (s.x - 300) / 2 + 15 * Math.hypot(1, 0.5), 0.05, "on its line"); }

{ // two tops he comes down on in one tick: once he stands on the higher, the lower is not the one remembered for the jump snap (151575889, 1504; GDLM_LOWLAND=0 = it is)
  const objs = [o(747, 90, 45, { 54: "300" })]; for (let x = 30; x < 900; x += 30) objs.push(o(1, x, 134.9)); for (let x = 15; x < 900; x += 30) objs.push(o(468, x, 149.25));
  const s = run(objs).path.find((q, i) => i > 75 && q.grounded && q.y > 100); assert.equal(s.y, 165, "stands on the higher top"); assert.equal(s.snapCx, 165, "and it is the one remembered"); }

{ // a "no auto jump" block set into the ceiling he lands on, edge on edge, drops the held button, one a blue orb had used, as in that play (151575889, 1848-1855; GDLM_NAJEDGE=0 = he jumps off again)
  const objs = [o(84, 160, 45)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 165), o(1813, x, 165));
  const p = run(objs, tap(115, 585)).path, i = p.findIndex(s => s.grav === -1 && s.grounded); assert(i > 0 && p.slice(0, i).some(s => /blue orb/.test(s.act || "")), "the orb takes the press, he lands under the ceiling, held");
  for (let k = i; k < i + 200; k++) assert(p[k].grounded && p[k].y === 135, "and stays there, tick " + (k - i)); }

{ // a touch trigger turned off the grid fires where its turned box is met (152803582, 11990-12000; GDLM_TURNTOUCH=0 = by the box as if not turned)
  const at = rot => { const p = run([o(901, 400, 45, { 11: "1", 51: "5", 28: "0", 29: "90", 10: "0.1", 30: "0", 128: "4.6", 129: "0.33" }, { rot, sx: 4.6, sy: 0.33 }), o(1, 900, 15, { 57: "5" })]).path;
    const s = p.find(q => q.fired && Object.keys(q.fired).length); return s ? s.x : null; };
  near(at(-45), 334.95, 0.01, "rising to the right: its low end first"); near(at(45), 394.67, 0.01, "falling to the right: not before its middle"); assert.equal(at(0), null, "lying flat it is over his head");
  // standing on its side it is a plain box with its sides swapped, 9.9 wide here: met when his box, not turned, reaches it, in the air and spinning too (Dash, 6781)
  const side = ev => { const p = run([o(901, 400, 45, { 11: "1", 51: "5", 28: "0", 29: "90", 10: "0.1", 30: "0", 128: "4.6", 129: "0.33" }, { rot: 90, sx: 4.6, sy: 0.33 }), o(1, 900, 15, { 57: "5" })], ev).path; return p.find(q => q.fired && Object.keys(q.fired).length).x; };
  near(side(), 400 - 15 - 4.95 + 1.3, 1.31, "on its side, from the ground"); near(side(tap(270)), side(), 1e-9, "and from a jump, half turned"); }

{ // a slope a trigger takes down takes the cube climbing it with it, on its line every tick (152803582, 12000-12016; GDLM_SINKSLOPE=0 = he comes off it)
  const objs = [o(901, 345, 300, { 51: "5", 28: "0", 29: "-90", 10: "1", 30: "0" })]; for (let i = 0; i < 8; i++) objs.push(o(1339, 360 + 60 * i, 15 + 30 * i, { 57: "5" }));
  const p = run(objs).path, i = p.findIndex(s => s.x > 348); for (let k = i; k < i + 60; k++) { assert(p[k].onSlope, "on it, tick " + (k - i)); near(p[k].y - p[k - 1].y, 0.6491 - 0.375, 0.001, "up the line, less what the slope sinks"); } }

{ // a UFO going up a floor slope has 2 while the button is down and 0 without, and keeps the slope's line (75191065, 3951-3964; GDLM_UFORIDE=0 = the slope's speed)
  const objs = [o(111, 60, 45)]; for (let i = 0; i < 12; i++) objs.push(o(1338, 315 + 30 * i, 15 + 30 * i));
  const flap = run([...objs, o(1, 285, 15)], tap(170, 120)).path, i = flap.findIndex((s, k) => k > 175 && s.onSlope), let0 = flap.findIndex((s, k) => k > 292 && s.onSlope && s.vy === 0);
  assert(i > 0 && i < 270, "comes down on it with the button down"); assert.equal(flap[i + 3].vy, 2, "held"); assert(let0 > 0, "let go"); near(flap[i + 3].y - flap[i + 2].y, flap[i + 3].x - flap[i + 2].x, 0.01, "on its line"); }

{ // an upside-down mini ball flying up past the foot of a rising floor slope is lifted out of it and flies on (28179535, 12292; GDLM_HEADPUSH=0 = it goes by)
  const objs = [o(200, 30, 45), o(101, 60, 45), o(47, 90, 45), o(11, 200, 45)], free = run(objs).path.find(s => s.grav === -1 && s.y > 120), foot = free.x + 8.5, y0 = Math.ceil(free.y - 3);
  const p = run([...objs, o(1338, foot + 15, y0 + 15)]).path, i = p.findIndex((s, k) => k > 100 && s.grav === -1 && s.y - p[k - 1].y > s.vy * 0.225 + 0.05);
  assert(i > 0, "lifted"); const s = p[i]; near(s.y, y0 + (s.x - foot) + 9 * Math.SQRT2, 0.001, "onto the line carried on past the foot");
  assert(s.x < foot && !s.grounded, "before the foot"); near(p[i + 1].y - s.y, p[i + 1].vy * 0.225, 0.001, "and flies on"); }

{ // a pad taken on the tick a slope would launch the player wins (ball 34851342, 8367; cube 57871639, 6894, 34447420, 14509; GDLM_PADEDGE)
  let n = 0; for (let x = 370; x < 410; x += 0.5) { const p = run([o(1339, 330, 15), o(35, x, 32)]).path, i = p.findIndex(s => /yellow pad/.test(s.act || ""));
    if (i > 0) { near(p[i].vy, 16, 0.3, "the pad's own throw, pad at " + x); if (p[i - 1].slopeEdge) n++; } }
  assert(n > 0, "some pad is taken on the launch tick"); }

{ // an upside-down cube on a ceiling slope that climbs away stays on it (43537990, 6813; 9229228, 968; 44063088, 806; GDLM_UDSTICK)
  const objs = [o(11, 100, 45)]; for (let i = 0; i < 4; i++) objs.push(o(1339, 330 + 60 * i, 165 + 30 * i, {}, { rot: 180 })); for (let x = 15; x < 300; x += 30) objs.push(o(1, x, 165));
  const p = run(objs).path.filter(s => s.x > 360 && s.x < 480); assert(p.length > 40, "it gets there");
  for (let i = 1; i < p.length; i++) near(p[i].y - p[i - 1].y, 0.649, 0.01, "up along the 2:1 slope at x " + p[i].x); }
{ // an upside-down cube sliding down a ceiling slope into a steeper one takes the steeper line as soon as that is the lower of the two
  // (28794068, 1166-1169; GDLM_UDSTEEP)
  const objs = [o(11, 100, 45), o(1339, 330, 135, {}, { rot: 180, flipX: true }), o(1338, 375, 105, {}, { flipY: true })]; for (let x = 15; x < 300; x += 30) objs.push(o(1, x, 165));
  const p = run(objs).path.filter(s => s.x > 325 && s.x < 375); assert(p.length > 30, "it gets there"); let steep = 0;
  for (const s of p) { const a = 150 - (s.x - 300) / 2 - 15 * Math.hypot(1, 0.5), b = 120 - (s.x - 360) - 15 * Math.SQRT2; if (b < a) steep++; near(s.y, Math.min(a, b), 0.001, "on the lower line at x " + s.x); }
  assert(steep > 10, "some of it on the steep one before its foot point is there"); }
{ // ...past its high end it is carried on until its centre is level with the slope's top, held there a tick, then thrown on at 0.9 of its climbing
  // speed (43537990, 6842-6889; 44063088, 812; GDLM_UDEXT)
  const objs = [o(11, 100, 45), o(1339, 390, 165, {}, { rot: 180 })]; for (let x = 15; x < 360; x += 30) objs.push(o(1, x, 165));
  const p = run(objs).path, i = p.findIndex(s => s.x > 420 && Math.abs(s.y - 180) < 1e-6 && s.vy === 0); assert(i > 0, "level with the top, past the end");
  near(p[i - 1].y - p[i - 2].y, 0.649, 0.01, "carried on along the line"); near(p[i + 1].vy, 2.597, 0.002, "thrown on"); near(p[i + 1].y - p[i].y, 0.0486, 0.001, "its step that tick"); }

{ // a ball a pad throws off its ceiling cannot tap on the next tick (player 2 of 27786218, 6937; GDLM_PADOG)
  const objs = [o(47, 60, 45), o(11, 120, 45), o(35, 420, 163, {}, { flipY: true })]; for (let x = 15; x < 900; x += 30) objs.push(o(1, x, 180));
  const at = run(objs).path.findIndex(s => /yellow pad/.test(s.act || "")); assert(at > 0, "the ceiling pad is taken");
  for (const d of [0, 1, 2]) { const p = run(objs, tap(at + d, 30)).path, i = p.findIndex(s => /yellow pad/.test(s.act || "")); if (i > 0) assert.equal(p[i + 2].grav, -1, "no flip after the pad, press " + d); } }

{ // a spawn loop keeps the part of a tick its delay leaves over, hop after hop: 0.144425 s is 34.662 ticks, not 35 (152554545, 46-1375; GDLM_SPAWNCARRY)
  const objs = [o(1, 900, 75, { 57: "5" }), o(1268, 60, 300, { 51: "15" }), o(1268, 60, 330, { 57: "15", 51: "15", 62: "1", 87: "1", 63: "0.144425" }),
    o(901, 60, 360, { 57: "15", 51: "5", 62: "1", 87: "1", 28: "1", 29: "0", 10: "0" })];
  const f = Object.values(GD.firedAll(run(objs).path.pop().fired)), at = [...new Set(f)].filter(Number.isInteger).sort((a, b) => a - b); assert(at.length > 20, "it loops: " + at.length);
  for (let i = 1; i < 21; i++) near(at[i] - at[0], 34.662 * i, 1.01, "lap " + i); }

{ // a cube near the top of its jump that a block lifts from under its feet stands on it: a held button jumps again (152554545, 1375; GDLM_LIFTJUMP)
  let again = 0; for (let x = 270; x < 420; x += 6) {   // (2 a tick: slower than a jump, 2.5; off one as fast as Power #5's, 2.62, no jump gets away: 76421638, 4572-4636)
    const objs = [o(35, 60, 2), o(901, x, 300, { 51: "5", 28: "0", 29: "120", 10: "0.25", 30: "0" })]; for (let q = 105; q < 1200; q += 30) objs.push(o(1, q, 75, { 57: "5" }));
    const go = len => { const p = run(objs, tap(262, len)).path; return p.findIndex((s, i) => i > 270 && p[i - 1].vy < 4 && p[i - 2].vy > 0.5 && p[i - 2].vy < 5 && Math.abs(s.vy - 11.18) < 0.01); };
    if (go(200) > 0) { again++; assert(go(4) < 0, "not with the button up"); } }
  assert(again > 0, "it jumps off the block that lifts it"); }

{ // a recorded play may go up to node y 2790, a search only to 300 above the highest object (Time #2 32614529, 4260; GDLM_SKYGD)
  const w = GD.makeWorld([o(1, 9000, 75), o(11, 60, 45)], {}), hi = r => r.path[r.path.length - 1].y;
  const g = GD.run(w, [], { asGame: true }), n = GD.run(w, []); assert.equal(g.why, "sky"); assert.equal(n.why, "sky");
  assert(hi(g) > 2700 && hi(g) < 2704, "as GD: " + hi(g)); assert(hi(n) < 600, "a search: " + hi(n)); }

{ // a cube a ship portal has just changed meets the next portals as a ship, by its straight box: a turned speed portal on the same spot counts on
  // the same tick (37187779, 6578; GDLM_SHIPFRESH)
  for (const [y, d, rot] of [[38, 60, -24], [44, 55, 24], [68, 50, -24]]) {
    const objs = [o(200, 60, 45), o(101, 90, 45), o(13, 260, y, {}, { rot }), o(201, 260, y, {}, { rot })], p = run(objs, tap(249 - d, 4)).path;
    const a = p.findIndex(s => s.mode === "ship"), b = p.findIndex((s, i) => i > 60 && s.x - p[i - 1].x > 1.29);   // (the first step at the new speed)
    assert(a > 0, "it takes the ship portal"); assert.equal(b, a + 1, "both on one tick, y " + y); } }

{ // a black orb throws a spider down at 16.5; the first tick passes the fall cap when it was rising faster than twice its gravity (37187779, 8564, at 2.97),
  // a slower rise counts as falling: 16.5, then 15 at once, the button down or not (152755949, 8521, at 0.90; 152430888, 13560; GDLM_SPIDERDROP)
  const seen = { fast: 0, slow: 0 };
  for (const x of [150, 220]) for (let t = 70; t < 200; t += 3) for (const len of [2, 6]) { const p = run([o(1331, 45, 15), o(35, 100, 2), o(1330, x, 90)], tap(t, len)).path, i = p.findIndex(s => /black/.test(s.act || "")); if (i < 0) continue;
    const v = p[i - 1].vy; if (Math.abs(v - 1.916) < 0.2) continue; const fast = v > 1.916; seen[fast ? "fast" : "slow"]++;
    near(p[i].vy, fast ? -16.629 : -15, 1e-3, "came at " + v); near(p[i + 1].vy, -15, 1e-6, "then the cap"); }
  assert(seen.fast && seen.slow, "both ways: " + JSON.stringify(seen)); }

{ // a wave turned ship or UFO takes a TURNED portal beside its gate the same tick by its new, bigger box, an upright one by the wave's own small one (23262780, 4652; GDLM_WAVEOUT); turned cube, always by the small one
  // (Geometrical Dominator 19321, Deadlocked 4283; 152803582, 9498; GDLM_WAVELAND=0 = the bigger box for the cube too)
  const lag = (gate, dx, rot = 0) => { const p = run([o(660, 60, 45), o(gate, 270, 45), o(202, 270 + dx, 45, {}, { rot })]).path;   // (270: off the 100-unit line, GDLM_SECEDGE)
    const a = p.findIndex((s, i) => i > 80 && s.mode !== "wave"), b = p.findIndex((s, i) => i > 80 && s.x - p[i - 1].x > 1.4); return b - a; };
  assert.equal(lag(13, 14, 10), 1, "ship: the faster step comes right after"); assert.equal(lag(111, 14, 10), 1, "UFO too"); assert.equal(lag(13, 14), 2, "upright: a tick later"); assert.equal(lag(111, 14), 2, "UFO, upright"); assert.equal(lag(12, 14), 2, "cube: a tick later"); }

{ // a ship held under a falling ceiling slope keeps the fall it came with, and one that falls away at the low end is thrown off that very tick
  // (75191065, 8210-8213; GDLM_SHIPKEEP)
  const p = run([o(13, 90, 45), o(1339, 560, 255, {}, { rot: -90 })], [{ tick: 60, type: "press" }, { tick: 410, type: "release" }, { tick: 418, type: "press" }]).path;
  const i = p.findIndex((s, k) => k > 3 && s.x > 550 && p[k - 1].cslXe !== undefined && s.cslXe === undefined), a = p[i - 1], b = p[i];
  assert(i > 0 && a.vy < -0.3, "held on the slope it still falls"); near(a.vy - p[i - 2].vy, 0.108, 0.002, "the button takes its share off the fall");
  assert(b.vy < -3, "thrown off, not held: " + b.vy); near(b.y - a.y, (a.vy + 0.108) * 0.225, 0.02, "its own fall on that tick"); }

{ // a cube held from the very first tick does not jump on it: a ship portal there finds it standing (75214901, tick 1; GDLM_FIRSTHOLD)
  const p = run([o(13, 0, 15)], [{ tick: 0, type: "press" }, { tick: 30, type: "release" }]).path;
  assert.equal(p[1].mode, "ship"); near(p[1].vy, 0, 1e-9, "no jump in it"); near(p[2].vy, 0.108, 1e-6, "then the button's share");
  const c = run([], [{ tick: 0, type: "press" }, { tick: 30, type: "release" }]).path; near(c[1].y, 15, 1e-9, "a tick on the ground"); assert(c[2].vy > 10, "then its jump"); }

{ // a rotate about a group of several objects with no parent has no centre: each turns in place (37187779, tick 18061; GDLM_CENTREONE)
  const turn = o(1346, 60, 300, { 10: "0", 51: "5", 68: "90", 71: "5" }, {}), two = extra => [o(8, 200, 200, { 57: "5" }), o(8, 260, 200, { 57: "5", ...extra })];
  const at = extra => { const w = GD.makeWorld([turn, ...two(extra)], {}), p = GD.run(w, [], { until: 200, keepStates: true }).path; return GD.posedObjects(w, p[150]).filter(q => q.o.id === 8).map(q => [q.o.x, q.o.y]); };
  const many = at({}), parent = at({ 274: "5" });
  near(many[0][0], 200, 1e-6); near(many[1][0], 260, 1e-6, "no centre: the second stays where it is"); near(many[1][1], 200, 1e-6);
  near(parent[1][0], 260, 1e-6, "a parent is the centre"); near(parent[0][0], 260, 1e-6, "the other goes round it"); assert(Math.abs(Math.abs(parent[0][1] - 200) - 60) < 1e-6); }

{ // an orb with "multi activate" (key 99) works for each new press, one without it once (GDLM_MULTIACT)
  const two = props => { const p = run([o(200, 60, 45), o(35, 100, 2), o(36, 190, 95, props)], [...tap(188, 2), ...tap(194, 2)]).path; return p.filter(s => /yellow orb/.test(s.act || "")).length; };
  assert.equal(two({}), 1, "once"); assert.equal(two({ 99: "1" }), 2, "each press"); }

{ // a level that starts inside a ramp: the player is put on it (Rever Au Fond 108855943; GDLM_STARTRAMP)
  const p = run([o(1338, -5, 15), o(1338, 25, 45), o(1, 55, 45), o(1, 85, 45)]).path;
  near(p[0].y, 20 + 15 * Math.SQRT2, 1.5, "on the ramp's line"); near(run([]).path[0].y, 15, 1e-9, "no ramp, on the ground"); }

{ // a wave with a D block on a floor that rises faster than a unit a tick goes up with it (Just Stuff Happening 137750763, block 144; GDLM_WAVELIFT)
  const objs = [o(660, 60, 45), o(901, 480, 300, { 51: "5", 28: "0", 29: "120", 10: "0.12", 30: "2" })];
  for (let x = 195; x < 1500; x += 30) objs.push(o(1, x, 15, { 57: "5" }), o(1755, x, 45, { 57: "5" }));
  const p = run(objs, tap(50, 90)).path, last = p[p.length - 1]; assert(last.x > 700, "it lives: " + last.x + " " + last.why); near(p.find(s => s.x > 690).y, 155, 1, "on the floor, 120 up"); }

{ // a teleport portal that puts a player outside the flying band leaves him there (Rever Au Fond 108855943, block 319, a camera brings the band
  // after him; keep it moving 152388952, block 17, a spider falls back into it; GDLM_TPBAND)
  const tp = o(747, 400, 45, { 54: "1000" }), up = p => { const i = p.findIndex(s => s.y > 900); assert(i > 0, "lifted"); return p[i + 1].y; };
  assert(up(run([o(13, 60, 45), tp, o(8, 400, 1200, { 57: "9" }), o(1914, 386, 300, { 71: "9", 101: "2", 10: "0" }), o(1, 900, 1500)]).path) > 900, "the ship stays up");
  const p = run([o(13, 60, 45), o(747, 400, 45, { 54: "480" }), o(1, 900, 1500)]).path, i = p.findIndex(s => s.y > 450); assert(p[i + 1].y > 450, "no camera: not pressed down");
  const low = p.slice(i).findIndex(s => s.y + 15 <= s.ceilY); assert(low > 0, "it falls back in"); }

{ // a camera mode trigger (2925) with free mode on opens the band a flying mode is in; one without it brings no band back (Strange #3 99230232 in GD, 16852, FREESTAY) (LiniX Land 151872047,
  // x 16335; GDLM_CAMMODE)
  const fly = cams => run([o(13, 60, 45), ...cams, o(1, 1500, 1500)], tap(50, 500)).path.filter(s => s.mode === "ship"), top = p => Math.max(...p.map(s => s.y));
  const free = { 111: "1" }, closed = top(fly([])); assert(closed < 300, "the band holds it: " + closed);
  assert(top(fly([o(2925, 200, 300, free)])) > closed + 100, "open: it flies on up");
  const back = fly([o(2925, 200, 300, free), o(2925, 210, 300)]); assert(top(back) > closed + 100, "stays open: " + top(back)); }

{ // the options trigger's key 199 is player 2's button, 165 only player 1's: player 2 is not locked by what player 1 had before the dual portal
  // (Crystal drops 152750722, block 401; GDLM_CTL2)
  const opt = (x, p) => o(2899, x, 600, p), both = (opts, t) => { const p = run([o(286, 200, 45), ...opts], tap(t, 4)).path, a = p[t], b = p[t + 20];
    assert(a.p2 && b.p2, "two players"); return [Math.abs(b.y - a.y) > 20, Math.abs(b.p2.y - a.p2.y) > 20]; };
  assert.deepEqual(both([], 420), [true, true], "both jump");
  assert.deepEqual(both([opt(100, { 165: "1" })], 420), [false, true], "165 is player 1's alone");
  assert.deepEqual(both([opt(100, { 165: "1" }), opt(300, { 165: "-1" })], 420), [true, true], "both again");
  assert.deepEqual(both([opt(300, { 199: "1" })], 420), [true, false], "199 is player 2's alone");
  assert.deepEqual(both([opt(300, { 199: "1" }), opt(350, { 199: "-1" })], 420), [true, true], "and back on");
  assert.deepEqual(both([opt(100, { 199: "1" })], 420), [true, true], "set before he is there it is gone when he comes (Haunted #2 110398067, 14370-14382; GDLM_LOCK2DROP)"); }

{ // a teleport that puts him inside the band, right against its edge too, leaves the band as it was (Project Muse 31912642, player 2 put exactly at
  // the roof on tick 33; GDLM_TPEDGE)
  const ys = up => run([o(13, 60, 45), o(747, 400, 45, { 54: String(up) }), o(1, 1500, 1500)], tap(280, 300)).path, p = ys(240), i = p.findIndex(s => s.y > 280);
  assert(i > 0, "lifted"); near(p[i].y, 285, 1e-6, "put at the roof"); assert(Math.max(...p.slice(i).map(s => s.y)) <= 285.01, "and held there: " + Math.max(...p.slice(i).map(s => s.y))); }

{ // a safe head (an H block) hits a block from below: the touch trigger that fills the block is met, though he is put back under it (CHAOTIC 151677971,
  // block 178: the second one takes the spike ahead away; GDLM_BUMPTOUCH)
  const objs = [o(1, 300, 105), o(1859, 300, 105), o(1049, 300, 105, { 51: "5", 56: "0", 11: "1" }), o(8, 700, 15, { 57: "5" })];
  assert(run(objs).dead, "walked under: the spike stands"); const r = run(objs, tap(190)), top = Math.max(...r.path.map(s => s.y));
  near(top, 75, 1e-6, "his head stops at the block"); assert(r.path.some(s => s.x > 900), "the spike is gone: " + r.path[r.path.length - 1].x); }

{ // things to collect: a pixel item with 381 (2.1's key 1275 with 79 = 1) adds one to its item, a heart with 79 = 2 (382) switches its group, each once
  // (Spectral Mansion 151331147, Project Muse 31912642; GDLM_COLLECT)
  const past = objs => run([o(8, 700, 15, { 57: "5" }), ...objs]).path.some(s => s.x > 900), count = n => o(1811, 500, 300, { 80: "1", 77: String(n), 88: "0", 51: "5", 56: "0" });
  assert(!past([count(1)]), "nothing taken"); assert(past([o(4440, 300, 15, { 80: "1", 381: "1" }), count(1)]), "one item"); assert(!past([o(4440, 300, 15, { 80: "1" }), count(1)]), "no pickup item");
  assert(past([o(1275, 300, 15, { 80: "1", 79: "1" }), o(4440, 340, 15, { 80: "1", 381: "1" }), count(2)]), "two");
  assert(past([o(1587, 300, 15, { 51: "5", 79: "2" })]), "a heart switches off"); assert(!past([o(1587, 300, 15, { 51: "5", 56: "1", 382: "1" })]), "or on"); }

{ // an orb turns the cube's spin on the very tick it throws him; held into the orb, one tick earlier (Golden Haze 151575889, 3021; GDLM_ORBSPIN)
  const turns = ev => { const p = run([o(35, 60, 2), o(1022, 150, 95)], ev).path, i = p.findIndex(s => /green/.test(s.act || "")); assert(i > 0, "the green orb");
    return [-1, 0, 1].map(k => p[i + k].rot - p[i + k - 1].rot); };
  const [before, now, after] = turns(tap(134, 4)); assert(before > 1.5, "it rolls over"); near(now, -before, 1e-6, "back from the orb's tick"); near(after, -before, 1e-6, "and on");
  near(turns(tap(95, 60))[1], -3 * before, 1e-6, "held into it: the tick before is taken back too"); }

{ // an upside-down ball flying up past the low end of a lone ceiling slope is held there a tick and thrown off, the level block behind does not take it
  // (snow 137210453, 260-262; GDLM_UDBALLTIP)
  const p = run([o(47, 60, 45), o(1338, 392, 129, {}, { rot: 180, flipX: true }), ...[0, 1, 2, 3, 4].map(i => o(1, 422 + 30 * i, 129))], tap(270)).path;
  const i = p.findIndex((s, k) => k > 280 && s.vy === 0 && p[k - 1].vy > 2); assert(i > 0, "it is held"); near(p[i].y, 99, 1e-6, "at the tip");
  near(p[i + 1].vy, -2.222, 1e-3, "thrown off"); near(p[i + 1].y, 99, 1e-6, "from there"); assert(p[i + 2].y < 98.6, "and away"); }

{ // a UFO with its feet far under a rising slope's foot flies on under it, a little under it is lifted on (snow 137210453, 8160; GDLM_UFODEEP)
  // (its feet are 60 - 16.6 the tick before its box meets the slope with tap 284, 60 - 24 with tap 258; the foot's height sets the depth)
  const lifted = (t, foot) => run([o(111, 60, 45), o(1338, 480, foot + 15)], tap(t)).path.some((s, i, p) => i && s.y - p[i - 1].y > 2);
  assert(lifted(284, 54.8), "11.4 under: lifted (Geometrical Dominator, 14916)"); assert(!lifted(284, 60), "16.6 under: it dies in GD (snow, 8165; GDLM_UFOCUT)"); assert(!lifted(258, 60), "24 under: not caught"); }

{ // a block a trigger lifts onto a jumping cube's feet does not put it on its top on the tick a pad there throws it (Demon #3 27786218, 1793; GDLM_PADLIFT; GDLM_LIFTJUMP and GDLM_OVERTAKEN cover it too, so no switch fails this test: it guards the behaviour only. The play itself, tools/gdruns.js, parts by 9.87 with PADLIFT and LIFTJUMP both off)
  const objs = [o(35, 60, 2), o(901, 342, 300, { 51: "5", 28: "0", 29: "90", 10: "0.15", 30: "0" }), o(35, 368, 88, { 57: "5" })]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
  const p = run(objs, tap(262)).path, i = p.findIndex((s, k) => k > 264 && s.vy > 15.5); assert(i > 0 && p[i - 1].vy > 5, "the pad throws it on its way up");
  near(p[i].y - p[i - 1].y, (p[i - 1].vy - 0.216) * 0.225, 0.02, "its own step, not the block's 2.5"); }

{ // an upside-down cube dies on the ground however slowly it touches it (149027, 8121: vy -2.54, 0.04 deep; GDLM_FLIP_SOFT)
  const dead = []; for (let x = 238; x < 247; x += 0.5) { const p = run([o(35, 60, 2), o(11, x, 45)]), e = p.path[p.path.length - 1]; if (p.dead && /ground, upside down/.test(p.why)) dead.push(e.vy); }
  assert(dead.some(v => v > -4 && v < 0), "a soft touch kills too: " + dead); }

{ // a black orb throws a UFO down at 11.2, 0.8 of the ship's 14 (PASSING BY 150599400, 2893; GDLM_UFODROP)
  const p = run([o(111, 60, 45), o(1330, 300, 60)], [...tap(190), ...tap(230)]).path, v = (p.find(s => s.vy < -8) || {}).vy; near(v, -11.286, 1e-3, "thrown at"); }

{ // H blocks (1859) in the ground make it safe for an upside-down cube's head (Swaggy 152702190, 1289 and 1460; GDLM_HGROUND)
  const p = safe => { const q = [o(35, 60, 2), o(11, 242, 45)]; if (safe) for (let x = 255; x < 900; x += 30) q.push(o(1859, x, -15)); return run(q); };
  const a = p(false), b = p(true), i = b.path.findIndex((s, k) => k && s.grav === -1 && s.y === 15 && b.path[k - 1].vy < 0);
  assert(a.dead && /upside down/.test(a.why), "dies without them"); assert(i > 0, "lands with them"); assert(b.path.length > i + 5, "and goes on");
}

{ // a cube a spider pad put on the floor with the button down since before does not jump from that press (Happy Land 151163186, 1692; GDLM_SPPADHOLD)
  const q = [o(35, 60, 2)]; for (let x = 105; x < 1200; x += 30) { q.push(o(1, x, 75)); q.push(o(1, x, 255)); } q.push(o(3005, 450, 92));
  const r = run(q, [{ tick: 100, type: "press" }, { tick: 900, type: "release" }]).path;
  const on = r.filter(s => s.grav === -1 && s.tick > 350 && s.tick < 880); assert(on.length > 400 && on.every(s => s.y === 225), "stays on the roof while the button is down"); }

{ // a spider's teleport puts it at the new surface still moving (1 a tick step), it lands the tick after: a pad or a gravity portal met on that tick takes it
  // from its own step, not from the surface (Golden Haze 151575889, 3576; 152755949, 5664; GDLM_SPIDERFLY)
  const objs = [o(1331, 150, 45)]; for (let x = 315; x < 1200; x += 30) objs.push(o(1, x, 165));
  const at = ex => GD.run(GD.makeWorld([...objs, ex, end], {}), tap(300, 4), { asGame: true }).path[301];
  const pad = at(o(35, 396, 148, {}, { flipY: true })), flip = at(o(10, 405, 135));
  assert(/yellow pad/.test(pad.act), "the pad"); near(pad.y, 136.754, 1e-3, "thrown from its own step"); near(pad.vy, -9.6, 1e-3, "at the pad's speed");
  assert.equal(flip.grav, 1); near(flip.y, 136.754, 1e-3, "turned over from its own step"); near(flip.vy, 0.564, 1e-3, "and keeps half its speed"); }

{ // the green gravity portal's box is a little taller than the others': a centre 51.244 away touches it, x just inside (151331147, 4137)
  const grav = d => run([o(2926, 300, 15 + d)]).path.some(s => s.grav === -1); assert(grav(52.7), "52.7 away, standing"); assert(!grav(52.9), "52.9 away (Haunted #2 110398067, 18901: 76 was a tick too soon)"); }

{ // a player standing on a sinking block when a portal changes his mode stays on it (Dreams 141079854, 5946; GDLM_CARRYMODE)
  const objs = [o(35, 60, 2), o(901, 250, 300, { 51: "5", 28: "0", 29: "-300", 10: "2.5", 30: "2", 85: "2" }), o(13, 420, 70)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
  const p = run(objs).path, i = p.findIndex(s => s.mode === "ship"); assert(i > 0, "the portal"); assert(p[i - 1].grounded, "stood on it");
  for (let k = i + 1; k < i + 20; k++) { near(p[k].vy, 0, 1e-6, "on the block, tick " + k); assert(p[k].y < p[k - 1].y - 0.05, "and down with it"); } }
{ // a ship landing on a block meets a pad there from where its own step took it, not from the block's top (PASSING BY 150599400, 6908; GDLM_PADSHIP)
  const objs = [o(35, 60, 2), o(13, 300, 130)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75));
  const ev = tap(330, 40), free = run(objs, ev).path, i = free.findIndex((s, k) => k > 400 && s.mode === "ship" && s.grounded); assert(i > 0, "it lands");
  const q = free[i - 1], step = q.y + (q.vy - 0.069) * 0.225; assert(step < 104, "its step ends 1 under the block's 105: " + step);
  const thrown = y => run([...objs, o(35, free[i].x + 20, y)], ev).path[i].vy > 5;
  assert(thrown(87), "a pad only the step reaches throws it"); assert(!thrown(86), "one under both does not"); }
{ // under a still camera a flying part's floor slides in for 120 ticks: a ship meeting it is pushed up along with it, its fall kept, until the floor stands
  // (137706235, 5735-5757; GDLM_BANDSLIDE)
  const objs = [o(35, 60, 2), o(1914, 30, 600, { 71: "9", 10: "0" }), o(1764, 500, 230, { 57: "9" }), o(13, 330, 120)]; for (let x = 105; x < 330; x += 30) objs.push(o(1, x, 75));
  const p = run(objs).path, i = p.findIndex(s => s.mode === "ship"), at = k => p[i + k]; assert(i > 0, "the portal"); assert.equal(at(100).floorY, 80, "the floor's place");
  for (const k of [80, 100, 110]) { near(at(k).y, 95 - 22 * (1 - k / 120) ** 2, 1e-6, "on the sliding floor, tick " + k); assert(at(k).vy < -3 && !at(k).grounded, "still falling"); }
  near(at(121).y, 95, 1e-6, "it stands"); assert(at(121).vy === 0 && at(121).grounded, "and holds him"); }
{ // an orb an area turn (3007) has turned is asked by the turned boxes, also back at 0 degrees: a rolling ball reaches it on another tick (145352194, 708; GDLM_AREATURNORB)
  const area = o(3007, 80, 200, { 51: "7", 270: "45", 220: "150", 222: "60", 538: "-1", 262: "1", 263: "1", 264: "1", 276: "1", 283: "1" }), objs = [o(47, 60, 45), o(36, 400, 47, { 57: "7" })];
  const first = l => { for (let t = 260; t < 300; t++) if (run(l, tap(t, 4)).path.some(s => /orb/.test(s.act || ""))) return t; };
  assert(first([...objs, area]) - first(objs) >= 2, "a square on its corner has none where the ball comes in"); }
{ // under a still camera an area trigger about the view's centre goes by the object the camera looks at, not 75 ahead of the player; a camera that holds the
  // height only leaves x alone (142831332, 2925-3270; 139832800, 1856; GDLM_AREACAM)
  const at = ex => { const objs = [o(35, 60, 2), o(1914, 20, 600, { 71: "9", 10: "0", ...ex }), o(1764, 30, 230, { 57: "9" }), o(901, 0, 300, { 51: "9", 28: "0", 29: "0", 10: "60", 58: "1" }),
      o(3006, 90, 300, { 51: "5", 222: "300", 239: "-60", 241: "1", 262: "1", 263: "1", 264: "1", 276: "1", 283: "1", 538: "-3" })];
    for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
    const p = GD.posedObjects, w = GD.makeWorld([...objs, end], {}), s = GD.run(w, []).path.find(s => s.x > 300);
    const tile = p(w, s).find(q => q.o.x === 405); return (75 - tile.o.y) / 60 * 300; };   // how far this tile is from the centre
  near(at({}), 405 - 330, 3, "30 ahead"); near(at({ 101: "2" }), 405 - 375, 3, "75 ahead"); }
{ // scaling by less than a hundredth counts as a hundredth: a block shrunk by 0.001 and grown a hundredfold is its own size again (137750763, 833; GDLM_SCALEMIN)
  const by = (x, k) => o(2067, x, 300, { 51: "5", 150: String(k), 151: String(k), 10: "0" });
  const objs = [o(35, 60, 2), by(100, 0.001), by(150, 100)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, x > 400 ? { 57: "5" } : {}));
  const w = GD.makeWorld([...objs, end], {}), s = GD.run(w, []).path.find(q => q.x > 300), b = GD.posedObjects(w, s).find(q => Math.abs(q.o.x - 615) < 60 && q.o.id === 1);
  near(+b.o.props["128"], 1, 1e-6, "full size again"); }
{ // a spike turned by less than a whole degree has an upright box (PASSING BY 151035232, 13401; GDLM_INTROT)
  assert(!GD.hitbox(o(8, 0, 0, {}, { rot: -0.68 })).obb, "-0.68 is upright"); assert(GD.hitbox(o(8, 0, 0, {}, { rot: -1.2 })).obb, "-1.2 is turned"); }
{ // a robot standing on blocks at an upside-down gravity portal keeps that tick's gravity step, as the cube does (152685340, 12203; GDLM_FLIPROBOT)
  const objs = [o(35, 60, 2), o(745, 300, 120), o(11, 600, 120)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75));
  const p = run(objs).path, i = p.findIndex(q => q.grav === -1); assert(p[i - 1].grounded && p[i - 1].mode === "robot", "it stood");
  near(p[i].y, p[i - 1].y - 0.044, 0.02, "a step down first"); near(p[i].vy, -0.098, 0.03, "at half its speed"); }
{ // the swing portal takes a player 0.27 inside a box 34 wide, not yet 0.23 inside (152685340, 9154 and 9152 of two plays): 33.5 wide
  const h = GD.hitbox(o(1933, 0, 0)); near(h.x1 - h.x0, 33.5, 1e-6, "swing portal"); }
{ // a spider pad's teleport lands on the same tick, on the first block the box still meets on the way (152750722, 4956 and 4963; GDLM_SPPADLAND)
  const objs = [o(35, 60, 2), o(3005, 300, 95)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75), o(1, x, 225, {}));
  const p = run(objs).path, i = p.findIndex(q => q.grav === -1); assert(i > 0, "up it goes"); near(p[i].y, 195, 1e-6, "under the roof"); assert(p[i].vy === 0, "already landed"); }
{ // ...but not one a teleport moved on that very tick: he stays where it put him (main level 20, 8130, 88 lower)
  const objs = [o(35, 60, 2), o(745, 100, 120), o(747, 300, 105, { 54: "60" }), o(11, 306, 165)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75));
  const p = run(objs).path, i = p.findIndex(q => q.grav === -1); assert(i > 0, "turned"); near(p[i].y, 165, 0.01, "where the teleport put him"); near(p[i].vy, -0.097, 0.002, "that tick's gravity, halved"); }
{ // a touch trigger's box is turned once in turned gameplay, not twice (main level 22, 6642 and 6781)
  const w = GD.makeWorld([o(901, 400, 45, { 11: "1", 51: "5", 28: "0", 29: "90", 10: "0.1", 30: "0", 128: "4", 129: "0.5" }), o(2900, 200, 45, {}), o(1, 900, 15, { 57: "5" }), end], {});
  const box = hd => { const t = GD.frameWorld(w, hd).trig.touch.find(q => q.kind === "move"); return [t.hw, t.hh]; };
  assert.deepEqual(box(0), [60, 7.5]); assert.deepEqual(box(1), [60, 7.5], "mirrored"); assert.deepEqual(box(2), [7.5, 60], "played downwards"); assert.deepEqual(box(3), [7.5, 60], "upwards"); }
{ // a spider's own teleport comes before the tick's collisions, and those ask the 100-high cell he is in now: a tall portal two cells over the floor takes him
  // on the same tick (143490003, 1061; 152826956, 3201; GDLM_TPROWS)
  const objs = [o(35, 60, 2), o(1331, 60, 105), o(12, 400, 315, { 32: "2.2" })]; for (let x = 105; x < 1500; x += 30) objs.push(o(1, x, 75), o(1, x, 285));
  const p = run(objs, tap(300, 4), "kA37,1").path, i = p.findIndex((q, k) => k > 298 && q.y > 150); assert(p[i - 1].grounded, "from the floor");
  assert(/cube/.test(p[i].act || ""), "the portal at once, not a tick later: " + p[i].act + ", then " + p[i + 1].act); }
{ // a spider's press on the ground goes to an orb it touches, in a recorded play too (143490003, 2276; GDLM_ORBFIRST)
  const objs = [o(35, 60, 2), o(1331, 60, 105), o(36, 400, 110)]; for (let x = 105; x < 1500; x += 30) objs.push(o(1, x, 75), o(1, x, 405));
  const w = GD.makeWorld([...objs, end], {}), at = asGame => { const p = GD.run(w, tap(300, 4), { asGame }).path; return p.slice(295, 310).map(q => q.act).filter(Boolean); };
  assert(at(false).some(a => /orb/.test(a)), "planned: " + at(false)); assert.deepEqual(at(true).filter(a => /teleport/.test(a)), [], "recorded"); assert(at(true).some(a => /orb/.test(a)), "recorded: " + at(true)); }
// Run 16 (2026-12-26): each on one or two recorded plays
{ // a rising spider is lifted by a block that comes up under it, as the cube is (152755949, 8602; GDLM_SPIDERRISE)
  const objs = [o(747, 60, 45, { 54: "60" }), o(1331, 60, 105), o(35, 330, 92)]; for (let x = 45; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
  const p = run([...objs, o(901, 310, 300, { 51: "5", 28: "0", 29: "90", 10: "0.15", 30: "0" })]).path;
  assert(p.some((q, i) => i > 250 && p[i - 1].vy > 1 && q.vy > 1 && !q.act && q.y - p[i - 1].y > q.vy * 0.225 + 0.5), "it is put on the block's top on its way up"); }
{ // a block that drops faster than 1.25 a tick leaves the cube that stood on it in the air, falling from rest (152602754, 7968; 151247337, 453; GDLM_CARRYMAX)
  const fall = by => { const objs = [o(35, 60, 2), o(901, 250, 300, { 51: "5", 28: "0", 29: String(-by), 10: "1", 30: "0" })]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 405, { 57: "5" }));
    objs[0] = o(747, 90, 45, { 54: "390" }); const p = run(objs).path, i = p.findIndex((q, k) => k > 60 && q.x > 251 && q.y < p[k - 1].y - 0.01); return p[i].y - p[i - 1].y; };
  near(fall(276), -1.15, 0.01, "1.15 a tick: it goes with the block"); near(fall(360), -0.049, 0.01, "1.5 a tick: left behind"); }
{ // a cube falling beside a steep falling ceiling slope is pushed down along its line and keeps its own speed (151677971, 3006; GDLM_CUBEDOWN)
  const objs = [o(747, 285, 45, { 54: "225" }), ...[0, 1].map(i => o(1339, 315 + 30 * i, 240 - 60 * i, {}, { rot: 270 }))], hs = []; for (let y = 60; y < 300; y += 20) hs.push(o(1859, 305, y), o(1859, 325, y), o(1859, 345, y));
  const p = run([...objs, ...hs]).path, i = p.findIndex(q => q.x > 312);
  for (const k of [i, i + 5, i + 15]) { near(p[k + 1].y - p[k].y, -2.597, 0.003, "down the line"); near(p[k + 1].vy - p[k].vy, -0.216, 0.002, "its own fall"); }
  const r = run(objs); assert(r.dead && r.why === "slope", "with no H block the slope kills him (38655495, 11446; GDLM_FALLHEAD)"); }
{ // a plank set flush with a falling slope's high end, .05 out of its side, does not catch a robot either (151267978, 9152; GDLM_PLANKSLACK)
  const p = run([o(745, 60, 45), o(747, 100, 45, { 54: "614" }), o(1339, 330, 165, {}, { flipX: true }), o(468, 300.7, 165, {}, { rot: 90 })]).path, i = p.findIndex((q, k) => q.x > 250 && (q.grounded || q.onSlope));
  assert(i > 0 && p[i].onSlope, "on the slope"); near(p[i].y, 180 - (p[i].x - 300) / 2 + 15 * Math.hypot(1, 0.5), 0.05, "on its line"); }
{ // a cube that lands on a slope and touches a pad on that tick is thrown from the slope's line (104679338, 371; GDLM_PADONSLOPE)
  let seen = 0; for (let h = 300; h < 640; h += 20) { const slope = [0, 1, 2, 3].map(i => o(1339, 330 + 60 * i, 165 - 30 * i, {}, { flipX: true }));
    const free = run([o(747, 200, 45, { 54: String(h) }), ...slope]).path, i = free.findIndex(q => q.onSlope); if (i < 0 || free[i].x > 480) continue;
    const p = run([o(747, 200, 45, { 54: String(h) }), ...slope, o(35, free[i].x, free[i].y - 16)]).path; if (p[i].vy < 12 || p[i - 1].vy > 0) continue;
    seen++; near(p[i].y, free[i].y, 0.01, "thrown from the slope's line, " + h); }
  assert(seen, "a pad on the tick of the landing"); }
{ // a spider pad 28.5 wide: a cube .14 and .18 inside a 29 wide one was not taken (137210453, 1930; 152499624, 140), .71 inside it was (152343286, 5067)
  const h = GD.hitbox(o(3005, 0, 0)); near(h.x1 - h.x0, 28.5, 1e-6, "spider pad"); }
{ // a force block pushes a ship past its fall limit and lets it come back 0.086 a tick; it is not cut to the limit (143490003, 9768-9800; GDLM_FORCEFLY)
  const force = []; for (let y = 840; y < 880; y += 30) force.push(o(2069, 240, y, { 149: "4", 530: "1" }, { rot: 180 }));
  const p = run([o(747, 90, 45, { 54: "900" }), o(13, 90, 945), ...force]).path, low = p.reduce((a, q, i) => (q.mode === "ship" && q.vy < p[a].vy ? i : a), 0);
  assert(p[low].vy < -8, "pushed past the limit: " + p[low].vy); near(p[low + 3].vy - p[low + 2].vy, 0.086, 0.003, "comes back slowly"); }
{ // a cube rising past the low end of a floor slope that itself goes up is put on its line, his speed kept (149517742, 451; GDLM_SLOPERISE)
  const p = run([o(901, 60, 300, { 51: "5", 28: "0", 29: "30", 10: "4", 30: "0" }), ...[0, 1, 2].map(i => o(1338, 330 + 30 * i, 60 + 30 * i, { 57: "5" }))], tap(214)).path;
  const i = p.findIndex((q, k) => k > 218 && q.y - p[k - 1].y > q.vy * 0.225 + 0.5); assert(i > 0, "put on the line on his way up"); near(p[i].vy, p[i - 1].vy - 0.216, 0.002, "with his own speed"); }
{ // a cube standing on a block that enters a spider portal keeps that tick's gravity step (141079854, 3057; 151677971, 2309; GDLM_SHRINKCUBE)
  const objs = [o(35, 60, 2), o(1331, 400, 105)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75));
  const p = run(objs).path, i = p.findIndex(q => q.mode === "spider"); assert(p[i - 1].grounded, "it stood"); near(p[i].y - p[i - 1].y, -0.049, 0.001, "a step down"); near(p[i].vy, -0.216, 0.002, "falling"); }
{ // a rising cube is lifted by a block that rises 0.0012 a tick, not by one at 0.0008 (142831332; 143564993, 2136; GDLM_LIFTMIN). 240 ticks a second, `by` units in 10 s
  const lifted = by => { const objs = [o(35, 60, 2), o(901, 60, 300, { 51: "5", 28: "0", 29: String(by), 10: "10", 30: "0" })]; for (let x = 330; x < 700; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
    for (let px = 190; px < 330; px += 4) { const p = run([o(747, 60, 45, { 54: "0" }), ...objs.slice(1), o(35, px, 2)]).path; if (p.some((q, i) => i > 20 && q.vy > 1 && p[i - 1].vy > 1 && q.y - p[i - 1].y > q.vy * 0.225 + 0.3 && !q.act)) return true; } return false; };
  assert(lifted(2.88 * 3), "a rising block lifts him"); assert(!lifted(1.92), "one that hardly moves does not"); }
{ // a dual portal in free mode (key 111) sets no floor: the player falls on past it (116662608, 486; 151297066, 5532; GDLM_DUALFREE)
  const low = k => Math.min(...run([o(747, 60, 45, { 54: "600" }), o(286, 120, 600, k), o(1, 900, 6000)]).path.slice(60, 160).map(q => q.y));
  near(low({}), 465, 1, "a dual portal's floor: 450"); assert(low({ 111: "1" }) < 440, "no floor in free mode: " + low({ 111: "1" })); }
{ // a pad that GD's loop meets after the slope the cube rides throws him from the slope's step of that tick; up a slope it always does (91446593, 176; 75214901, 216; GDLM_PADORDER)
  const step = (down, last) => { const S = [0, 1, 2, 3].map(i => o(1339, 330 + 60 * i, down ? 165 - 30 * i : 15 + 30 * i, {}, down ? { flipX: true } : {})), pad = down ? o(35, 450, 107) : o(35, 420, 68), F = [];
    for (let x = 15; x < 300; x += 30) F.push(o(1, x, down ? 165 : -15));
    const p = run([...(down ? [o(747, 40, 45, { 54: "160" })] : []), ...(last ? S : [pad]), ...(last ? [pad] : S), ...F]).path, i = p.findIndex(s => s.vy > 12);
    assert(i > 0 && p[i - 1].onSlope, "it rides onto the pad"); return p[i].y - p[i - 1].y; };
  near(step(true, true), -0.649, 0.002, "down, the slope first"); near(step(false, true), 0.649, 0.002, "up, the slope first"); near(step(false, false), 0.649, 0.002, "up, the pad first"); }
{ // a static camera starts from where the cube's camera stands, not at its target, and the band's ground slides in with it: a ball falls on in the
  // view and meets the sprites of the band where the view has them (113352688, 3185-3258; GDLM_CAMSTART)
  const F = []; for (let x = 15; x < 600; x += 30) F.push(o(1, x, 885));
  const p = run([o(747, 40, 45, { 54: "915" }), ...F, o(47, 690, 700), o(3801, 900, 300, { 57: "9" }), o(1914, 695, 300, { 71: "9", 10: "0.5", 30: "13" })]).path;
  const i = p.findIndex(s => s.mode === "ball"); assert(i > 0, "ball"); near(p[i + 1].y - p[i].y, -3.375, 0.001, "falls on, not thrown to the target's band");
  near(p[i + 70].y - p[i + 69].y, -5.93, 0.2, "the roof's sprites, coming down with the view, push him faster than he falls");
}
{ // a move on "exponential in" stops 0.001 of its way short, as cocos2d's own easing does (63521554, 1694 and 5 plays more; GDLM_EXPIN)
  const objs = [o(901, 30, 300, { 51: "5", 28: "0", 29: "300", 10: "0.5", 30: "11" })]; for (let x = 15; x < 900; x += 30) objs.push(o(1, x, 315, { 57: "5" }));
  const p = run([...objs, o(747, 300, 15, { 54: "700" })]).path, r = p.find((s, i) => i > 280 && s.grounded && s.y > 600); assert(r, "stands on it"); near(r.y, 644.7, 1e-3, "300 units less 0.3"); }
{ // an upside-down UFO that rises onto the tip of a ceiling slope from past its low end is on it once it is a unit deep (112995381, 5652-5654; GDLM_UFOTIP)
  const half = { 128: "0.5", 129: "0.5", 32: "0.5" };
  const p = run([o(747, 40, 45, { 54: "180" }), o(111, 60, 180), o(11, 100, 180), o(1338, 187.5, 307.5, half, { flipY: true }), o(1338, 202.5, 307.5, half, { flipY: true, flipX: true })]).path;
  const i = p.findIndex(q => q.grav === -1 && q.y > 284.9); near(p[i].y, 285.22, 0.01, "0.2 in the tip: still rising"); near(p[i + 1].y, 285, 1e-6, "1.7 in: on it"); }
{ // a mini cube that falls onto a rising slope before its foot, its feet under the foot's level, is set 10 over the foot, at rest (76421638, 853; GDLM_MINIFOOT)
  let seen = 0; for (let h = 170; h < 210; h++) { const p = run([o(101, 30, 45), o(747, 100, 45, { 54: String(h) }), o(1744, 230, 105, {})]).path;
    const i = p.findIndex((q, k) => k > 80 && p[k - 1].vy < -1 && q.vy >= 0); if (i < 0 || p[i].x >= 200 || p[i].y < 90) continue;
    if (p[i - 1].y + p[i - 1].vy * 0.225 - 9 > 84.99) continue; seen++; near(p[i].y, 100, 1e-6, "10 over the foot, " + h); near(p[i].vy, 0, 1e-6, "at rest"); near(p[i + 1].vy, -0.216, 0.002, "falls on"); }
  assert(seen, "it meets the foot"); }
{ // a random trigger with a branch of nine chances in ten or more takes it, whatever the seed (124602136, 2219; GDLM_RANDSURE)
  for (let k = 0; k < 40; k++) { const p = run([...Array.from({ length: k }, (_, j) => o(1, 2000 + 30 * j, 900)), o(2068, 60, 300, { 152: "7.10.8.90" }), o(1049, 0, 500, { 51: "9", 57: "7", 62: "1" }), o(1, 400, 15, { 57: "9" })]).path;
    assert(p[p.length - 1].x < 420, "the block stays, " + k); } }
{ // a mini wave flying up along a 2:1 slope keeps its own speed (GDLM_WAVEALONG), and turned into a full-size UFO in there it is pushed out onto the slope's
  // top, however deep it was (GDLM_FLIPDEEP); upside down both (91791295, second player, 5811-5818: 1.614, up 24 at 2, off at 3.919)
  const big = { 32: "6", 128: "6", 129: "6" };
  const p = run([o(747, 40, 45, { 54: "90" }), o(202, 60, 100), o(101, 60, 100), o(660, 60, 100), o(11, 60, 100), o(1755, 160, 200, big), o(1744, 160, 200, {}, { rot: 90, flipY: true }), o(111, 185, 220), o(99, 182, 220)], tap(69, 21)).path;
  const i = p.findIndex(q => q.mode === "ufo"); near(p[i].vy, 1.614, 0.001, "a quarter of the wave's own speed"); near(p[i + 1].y, 245, 1e-6, "out of the slope, on its top"); near(p[i + 1].vy, 2, 1e-6, "going up"); near(p[i + 2].vy, 3.919, 0.001, "thrown on"); }
{ // a cube on a slope is turned square to the slope (91446593, 62-177; 104679338, 355; GDLM_SLOPETURN)
  const p = run([0, 1, 2, 3, 4, 5].map(i => o(1339, 330 + 60 * i, 15 + 30 * i))).path, on = p.filter(q => q.onSlope), a = Math.atan(0.5) * 180 / Math.PI;
  assert(on.length > 100, "it rides"); near(on[1].rot - on[0].rot, -a * (1 - 0.0772) * 0.0772, 0.02, "0.0772 of the way a tick"); near(on[on.length - 1].rot, -a, 0.5, "square to the slope"); }
{ // the flat top of a ceiling slope is a floor for an upright cube, within a landing's 10 of it (76421638, 1295 and 1457; GDLM_SLOPEOVER)
  const p = run([o(747, 100, 45, { 54: "120" }), o(1744, 185, 90, {}, { rot: -180 }), o(1, 1000, 15)]).path, on = p.filter(q => q.x > 175 && q.x < 210);
  assert(on.length > 20 && on.every(q => Math.abs(q.y - 120) < 1e-6 && q.vy === 0), "it stands on the top"); }
{ // a robot's held press that took a toggle orb is spent: he lands and stays (63521554, 13651; GDLM_TOGGLEROBOT); a cube's is not
  const go = robot => { const p = run([...(robot ? [o(745, 60, 45)] : []), o(747, 200, 45, { 54: "250" }), o(1594, 270, 200, { 51: "9", 128: "3", 129: "3" })], tap(170, 400)).path, i = p.findIndex((q, k) => k > 200 && q.grounded && !p[k - 1].grounded); assert(i > 0, "it lands"); return Math.max(...p.slice(i, i + 20).map(q => q.vy)); };
  near(go(true), 0, 1e-6, "the robot stays"); assert(go(false) > 9, "the cube jumps"); }
{ // a pad on a floor that comes up under him throws him from the floor's top (63521554, 2097; GDLM_PADRISE)
  const up = [o(1, 300, 45, { 57: "5" }), o(1, 330, 45, { 57: "5" }), o(1, 360, 45, { 57: "5" }), o(1, 390, 45, { 57: "5" })];
  const p = run([o(747, 280, 15, { 54: "65" }), ...up, o(901, 310, 400, { 51: "5", 29: "40", 10: "0.5", 30: "0" }), o(35, 360, 62, { 57: "5" })]).path;
  const i = p.findIndex(q => q.vy > 12); assert(i > 0, "the pad throws"); const a = p[i - 1].y - p[i - 2].y; assert(a > 0.1, "the floor rises"); near(p[i].y - p[i - 1].y, a, 0.01, "with the floor"); }
{ // a cube that lands on a slope meets a turned portal at the height it fell to, before the slope lifts it (104679338, 355; GDLM_PORTALSLOPE)
  const p = run([o(747, 200, 45, { 54: "147" }), ...[0, 1, 2].map(i => o(1339, 330 + 60 * i, 45 + 30 * i)), o(202, 315.5, 2, {}, { rot: -26 })]).path, l = p.findIndex(q => q.onSlope);
  assert(l > 0, "it lands"); assert.strictEqual(p.findIndex((q, k) => k > 1 && q.sp !== p[k - 1].sp), l, "the portal under the line is met on the landing tick"); }
{ // "spawn ordered" starts each trigger of the group its x distance later, at 1x speed: 45 units are 34.66 ticks (116662608, 493-690; GDLM_SPAWNDELAY)
  const objs = [o(747, 40, 45, { 54: "80" }), o(1268, 300, 400, { 51: "15", 441: "1" }), ...[[600, 6], [645, -6]].map(([x, dy]) => o(901, x, 400, { 57: "15", 62: "1", 87: "1", 51: "5", 28: "0", 29: String(dy), 10: "0.3" }))];
  for (let x = 15; x < 900; x += 30) objs.push(o(1, x, 45, { 57: "5" }));
  const p = run(objs).path, i = p.findIndex(q => q.x > 250 && q.y > 75.01), top = Math.max(...p.slice(i).map(q => q.y)); assert(i > 0, "the floor moves");
  near(top, 75 + 6 * 34.66 / 72, 0.1, "up 34.66 ticks alone, then held level by the way back"); }
{ // a mini cube that falls past a rising slope's peak is set level on it once its feet are a unit under it, and its jump has the slope's launch on top
  // (76421638, 998-1000; GDLM_PEAKTOP)
  let seen = 0; for (let h = 100; h < 300; h++) { const p = run([o(200, 30, 45), o(101, 30, 45), o(747, 100, 45, { 54: String(h) }), o(1744, 170, 90)], tap(80, 600)).path;
    const i = p.findIndex((q, k) => k > 80 && p[k - 1].vy < -1 && q.vy === 0 && q.y > 60); if (i < 0 || p[i - 1].x < 200) continue;   // (over 60: not the ground)
    seen++; near(p[i].y, 114, 1e-6, "level on the peak, " + h); assert(p[i - 1].y - 9 > 104, "not before it is a unit under"); near(p[i + 1].vy, 8.818, 0.002, "8.496 and a quarter of the launch"); }
  assert(seen > 5, "it meets the peak: " + seen); }
{ // a cube that leaves a slope's end as it goes through a portal spins back at half speed, as without the portal (76421638, 742; GDLM_SPINPORTAL)
  let seen = 0; for (let x = 330; x < 420; x += 1) { const p = run([0, 1].map(i => o(1339, 270 + 60 * i, 15 + 30 * i)).concat(o(747, x, 75, { 54: "200" }))).path;
    const i = p.findIndex((q, k) => k > 1 && p[k - 1].onSlope && !q.onSlope && / portal$/.test(q.act || "") && q.vy > 1); if (i < 0) continue; seen++; assert(p[i + 1].rot < p[i].rot, "back, portal at " + x); }
  assert(seen, "a portal at the slope's end"); }
{ // a cube that comes down just short of a peak, less than a unit under it, falls on and stands on it the tick after (91446593, 1021-1022; GDLM_TIPNEAR)
  let seen = 0; for (let x = 165; x < 171; x += 0.5) for (let h = 170; h < 190; h++) { const p = run([o(747, 100, 45, { 54: String(h) }), o(1338, x, 75), o(1338, x + 30, 75, {}, { rot: 90 })]).path;
    const i = p.findIndex((q, k) => k > 80 && q.grounded && q.y > 60); if (i < 0) continue; const k = 15 * Math.tan(Math.PI / 8), foot = p[i - 1].x + k - x - 15, y = p[i - 1].y; if (foot < -0.9 || foot > -0.01 || y - 15 > 90 + foot - 0.01 || p[i - 1].vy > -3) continue;
    seen++; near(p[i].y, 105, 1e-6, "level on the peak"); }
  assert(seen, "it comes down just short of it"); }
{ // a stop trigger ends an endless lock to the player's x: the floor that ran along with him stays behind (116662608, 2138; GDLM_LOCKSTOP)
  const p = run([o(747, 40, 45, { 54: "75" }), o(901, 100, 400, { 51: "5", 58: "1", 10: "-1", 57: "13" }), o(1616, 500, 400, { 51: "13" }), o(1, 100, 45, { 57: "5", 128: "5", 32: "5", 129: "1" })]).path;
  const at = x => p.find(q => q.x > x); near(at(480).y, 75, 1e-6, "the floor runs along"); assert(at(700) && at(700).y < 60, "he runs off it once it has stopped"); }
{ // a UFO held at the top of a slope it rides with the button down keeps its climbing speed 2 (75603568, 4976-4977; GDLM_UFOTOP)
  const lv = [o(111, 40, 45), o(1338, 315, 15), o(1338, 345, 45), o(1, 345, 15)], p = GD.run(GD.makeWorld(lv.map(q => q), {}), [{ type: "press", tick: 200 }]).path;
  const i = p.findIndex(q => q.x > 300 && Math.abs(q.y - 75) < 1e-6); assert(i > 0, "it is held at the top"); near(p[i].vy, 2, 1e-6, "at its climbing speed"); }
{ // a cube that walks off an edge starts to spin on the second tick in the air (every play; GDLM_EDGESPIN)
  const objs = [o(747, 40, 45, { 54: "60" })]; for (let x = 75; x < 330; x += 30) objs.push(o(1, x, 75)); const p = run(objs).path;
  const i = p.findIndex((q, k) => k > 60 && !q.grounded && p[k - 1].grounded && q.y > 80); assert(i > 0, "it walks off"); near(p[i].rot, p[i - 1].rot, 0.01, "no spin yet"); assert(Math.abs(p[i + 1].rot - p[i].rot) > 1, "then it spins"); }
{ // which way a landing cube turns square: its turn cut to whole degrees, a tie toward 0 (27732941, 1944: 45.6 goes back; -135.9 goes on; GDLM_LANDINT)
  let back = 0, on = 0; for (let y = 60; y < 420; y += 1.5) { const objs = [o(747, 40, 45, { 54: String(y) }), o(1, 105, y - 30), o(1, 135, y - 30)].map(q => q);
    const p = run(objs).path, i = p.findIndex((q, k) => k > 120 && q.grounded && !p[k - 1].grounded && q.y < 16); if (i < 0) continue; const r = p[i - 1].rot, m = ((r % 90) + 90) % 90, d = p[i + 1].rot - p[i].rot;
    if (r > 0 && m > 45.0002 && m < 45.95) { assert(d < 0, `turn ${r} goes back`); back++; } if (m > 46.1 && m < 80) { assert(d > 0, `turn ${r} goes on`); on++; } }
  assert(back && on, `both kinds met (${back}, ${on})`); }
{ // a touch trigger touched only edge to edge is met: a toggle under the ground's line takes the spike ahead away (Acid #3, 124602136, 2385; GDLM_TOUCHEDGE)
  const p = run([o(1049, 105, -15, { 11: "1", 51: "5" }), o(8, 225, 15, { 57: "5" }), o(1, 600, 15)]).path; assert(p[p.length - 1].x > 300, "past the spike"); }
{ // an upside-down ball's tap under a ceiling slope that falls ahead of it takes a quarter of the slope's launch too (75191065, 6304: 3.579 at 1x, 1:2; GDLM_UDBALLTAP)
  const lv = [o(47, 40, 45), o(11, 80, 45)]; for (let x = 15; x < 400; x += 30) lv.push(o(1, x, 175)); lv.push(o(1339, 430, 175, {}, { rot: 180, flipX: true }));
  let hit = 0; for (let t = 250; t < 420; t += 5) { const p = run(lv, tap(t)).path, i = p.findIndex(q => q.act === "tap"); if (i > 0 && p[i - 1].cslXe > 0 && p[i - 1].cslRise === 0.5 && !p[i - 1].cslEdge) { near(p[i].vy, -3.579 - 0.129, 0.002, "the tap's speed"); hit++; } }
  assert(hit > 2, `tapped on the slope (${hit})`); }
{ // a UFO off the end of a 2:1 ceiling slope, its box already at a 1:2 one that falls on from there, goes on that one's line (75603568, 5008; GDLM_NEXTCEIL)
  const S = { cslXe: 9375, cslRise: 2, x: 9368.32, y: 551.5, vy: -3.29, mode: "ufo", grav: 1 };
  assert(GD.nextCeil, "nextCeil is there"); near(GD.nextCeil(S, { x0: 9382.5, x1: 9442.5, y0: 525, y1: 555, rise: 0.5, down: 1 }, 15, "ufo") - 15, 545.319, 0.01, "on the second line"); }
{ // a robot leans on a slope to the slope's angle and straightens in the air by 0.021878 x the speed's factor a tick (28794068; GDLM_LEAN)
  const lv = [o(745, 40, 45), o(1339, 330, 15)]; for (let x = 375; x < 700; x += 30) lv.push(o(1, x, 15)); const p = run(lv, []).path, m = Math.min(...p.map(q => q.rot || 0));
  assert(m < -15 && m > -26.6, `leans up the slope (${m})`); }
{ // an unarmed wave flies through a breakable block (28794068, 7768; GDLM_WAVE143)
  const lv = [o(660, 40, 45), o(747, 60, 45, { 54: "240" })]; for (let y = 105; y < 200; y += 30) for (let x = 105; x < 400; x += 30) lv.push(o(143, x, y));
  const p = run(lv, []).path; assert(p.some(q => q.x > 150 && q.x < 400 && q.y < 80), "through all rows"); }
{ // a robot landing on a block's pad is thrown from where it fell to, not from the block's top (28794068, 6748; GDLM_ROBOTPAD)
  let n = 0; for (let y = 200; y < 215; y += 0.5) { const lv = [o(745, 40, 45), o(747, 60, 45, { 54: String(y - 45) })]; for (let x = 15; x < 400; x += 30) lv.push(o(1, x + 60, 45), o(35, x + 60, 60));
    const p = run(lv, []).path, i = p.findIndex((q, k) => k > 20 && /pad/.test(q.act || "")); if (i > 0 && p[i].y < 74.9) n++; } assert(n > 0, `thrown from under the top (${n})`); }
{ // a portal is met from where the step took the cube, before a block that moves up lifts it into the portal (37456092, 1271; GDLM_PORTALLIFT)
  const lv = [o(747, 40, 15, { 54: "60" }), o(901, 300, 400, { 51: "5", 28: "0", 29: "4", 10: "0" }), o(200, 308, 84)]; for (let x = 105; x < 900; x += 30) lv.push(o(1, x, 15, { 57: "5" }));
  const p = run(lv).path, i = p.findIndex((q, k) => k > 100 && q.y - p[k - 1].y > 1), j = p.findIndex((q, k) => k > 100 && q.sp !== p[k - 1].sp); assert(i > 0, "it is lifted"); assert.strictEqual(j, i + 1, "the speed a tick after the lift"); }
{ // a ball tapping off a slope that climbs faster than its tap is carried along the slope and keeps the tap's speed (75603568, 10066-10071; GDLM_TAPSTAY)
  const lv = [o(47, 40, 45), o(203, 60, 45), o(101, 50, 45)]; for (let i = 0; i < 8; i++) lv.push(o(1339, 415 + 30 * i, 30 + 60 * i, {}, { rot: 90, flipY: true }));
  const t = run(lv).path.findIndex(q => q.x > 470), p = run(lv, tap(t)).path, i = p.findIndex(q => q.act === "tap"); assert(i > 0, "it taps");
  for (let k = i; k < i + 5; k++) { near(p[k].y - p[k - 1].y, 3.9, 0.01, "up the line"); if (k > i) near(p[k].vy - p[k - 1].vy, 0.129, 0.002, "at its own speed"); }
  // ... into a block over it, inner box and all, it dies there (10072, 10088; GDLM_CRUSH = it lands on the block)
  for (let x = 495; x < 700; x += 30) lv.push(o(1, x, 220)); const e = run(lv, tap(t)).path.pop(); assert(e.why === "block" && e.x < 495, "crushed: " + e.why + " at " + e.x); }
{ // while the picture turns after a mirror portal the jump snap pushes its whole step forward (72540, 1016; 199761, 3048; GDLM_MIRRORSNAP), later it is as ever
  const x = m => { const lv = [o(1, 285, 45), o(1, 435, 15)]; if (m) lv.push(o(45, m, 90));
    for (let T = 90; T < 200; T++) { const p = run(lv, tap(T, 300)).path, i = p.findIndex((q, k) => q.snapCx === 435 && p[k - 1].snapCx !== 435); if (i > 0 && p[i - 1].snapCx === 285) return p[i].x - p[i - 1].x - 1.29825; } return null; };
  assert(x(0) !== null && x(0) < 0, "no mirror: pulled back, " + x(0)); near(x(400), 1, 0.01, "just past a mirror portal"); near(x(100), x(0), 1e-3, "long past it"); }
{ // a wave just past a rising slope's top dies with the back corner of its box over 1 deep in the slope (Stalemate Redux 37398911, 5136; GDLM_WAVEBACK)
  let n = 0; for (let T = 60; T < 330; T++) for (const L of [60, 90]) for (const s of run([o(660, 60, 45), o(1338, 480, 15), o(1338, 510, 15, {}, { rot: 90 })], tap(T, L)).path)
    if (s.mode === "wave" && s.vy < 0 && s.x > 495 && s.x < 500) { n++; assert(s.dead || 30 - (500 - s.x) - (s.y - 5) < 1.001, "alive that deep at " + s.x + ", " + s.y); }
  assert(n > 20, "waves go over the top: " + n); }
{ // a mini UFO rising under a ceiling slope that climbs away dies once the line is under 15 over its middle (Sakupen Hell 23262780, 9367 and 9403; GDLM_MINIUFOHEAD)
  let n = 0; for (let T = 150; T < 330; T++) { const lv = [o(111, 60, 45), o(101, 90, 45)]; for (let i = 0; i < 6; i++) lv.push(o(1338, 400 + 30 * i, 75 + 30 * i, {}, { rot: 180 }));
    for (const s of run(lv, [...tap(T), ...tap(T + 25)]).path) if (s.mode === "ufo" && s.vy > 0 && s.y > 51 && s.x > 385 && s.x < 414) { n++; assert(s.dead || s.y + 15 < 60.01 + (s.x - 385), "alive at " + s.x + ", " + s.y); } }
  assert(n > 5, "it gets there: " + n); }
{ // a cube under a thin flat ceiling goes on up the slope that climbs from its end once its foot point is past, under a full block at the block's end (Erebus 31462941, 11898; GDLM_CEILRAMP)
  const rises = id => { const lv = [o(101, 60, 45), o(11, 120, 45), o(1339, 360, 165, {}, { flipX: true, flipY: true }), o(1339, 420, 195, {}, { flipX: true, flipY: true })];
    for (let x = 105; x < 330; x += 30) lv.push(o(id, x, id === 1 ? 165 : 150.75)); return run(lv).path.find(s => s.x > 300 && s.y > 141.01).x; };
  assert(rises(468) < 334 && rises(1) > 339, `thin ${rises(468)}, full ${rises(1)}`); }
{ // a ship squeezed down between a falling ceiling slope and a falling floor slope keeps its own speed (Fexty 25449475, 3777-3790; GDLM_SHIPTUNNEL)
  const lv = [o(13, 60, 45)]; for (let i = 0; i < 4; i++) lv.push(o(317, 415 + 30 * i, 300 - 60 * i, {}, { rot: -270 }), o(317, 415 + 30 * i, 360 - 60 * i, {}, { rot: -90 }));
  const w = GD.makeWorld([...lv, end], {}), s0 = Object.assign(GD.startState(w), { x: 405, y: 350, vy: -4, mode: "ship", grounded: false }), on = []; while (!s0.dead && s0.x < 490) { GD.step(w, s0, { press: false, held: false }); if (s0.onSlope) on.push({ vy: s0.vy }); }
  assert(!s0.dead && on.length > 40, "it goes down the tunnel"); for (const s of on) assert(s.vy > -8, "at the slope's speed: " + s.vy); }
{ // an orb player 2 takes as the button goes down turns player 1 before either moves (Erebus 31462941, 10865; GDLM_LINKPRESS)
  let n = 0; for (let T = 150; T < 260; T += 4) { const p = run([o(286, 100, 45), o(84, 330, 200)], [...tap(T), ...tap(T + 30)]).path, i = p.findIndex((s, k) => k && s.p2 && p[k - 1].p2 && s.act !== "blue orb" && s.p2.act === "blue orb" && p[k - 1].p2.act !== "blue orb" && s.grav !== p[k - 1].grav && !p[k - 1].grounded);
    if (i > 0 && i === T + 31) { n++; near((p[i].y - p[i - 1].y) / 0.225, p[i].vy, 0.01, "player 1 moves at its turned speed"); } }
  assert(n > 0, "player 2 takes the orb"); }
{ // the solo portal is 41 wide, as the dual portal, and player 2 is gone before it moves when player 1 meets it (30 of 30 duals ending in recorded plays; GDLM_SOLO41)
  const p = run([o(286, 100, 45), o(287, 600, 45)]).path, i = p.findIndex((s, k) => k && !s.p2 && p[k - 1].p2); assert(i > 0, "the dual ends");
  assert(p[i].x > 600 - 35.5 && p[i - 1].x <= 600 - 35.5, "at 20.5 from its middle: " + p[i].x); }
{ // a gravity portal met in the same tick as the solo portal turns player 1 once: player 2 does not turn it back (Sakupen Circles 76962930, 7084; GDLM_SOLOFIRST)
  const big = { 32: "4" }, p = run([o(286, 100, 45), o(287, 600, 150, big), o(11, 568, 150, big)]).path, i = p.findIndex((s, k) => k && !s.p2 && p[k - 1].p2);
  assert(i > 0 && p[i - 1].grav === 1 && p[i].grav === -1, `turned as the dual ends: ${p[i - 1].grav} ${p[i].grav} at ${p[i].x}`); }
{ // each object of a group that follows the player's y goes by its own height: a speed portal drawn 900 over the lead one comes to him as well (Abyss of Darkness 49896559, 5602; GDLM_PFEACH)
  const p = run([o(1814, 0, 300, { 51: "80", 10: "-1", 90: "1" }), o(1, 1500, 75, { 57: "80" }), o(200, 600, 945, { 57: "80" })]).path;
  assert(p.some((s, k) => k && s.x < 700 && s.x - p[k - 1].x < 1.1), "the portal reaches him"); }
{ // what a trigger locks to the player's x goes with him on the same tick, not one behind (Yatagarasu 28220417, 324; 37187779, 18061; GDLM_LOCKNOW)
  const p = run([o(901, 30, 300, { 51: "5", 28: "0", 29: "0", 10: "20", 30: "0", 58: "1" }), o(901, 330, 300, { 51: "5", 28: "-300", 29: "0", 10: "5", 30: "0" }), o(8, 300, 15, { 57: "5" })]).path;
  assert.strictEqual(p[p.length - 1].tick, 1260, "a spike that comes back at him from ahead"); }
{ // a ball that comes up a slope to a block rising a little is lifted onto it, stands a tick, and leaves with the slope's launch (Digital Descent 37456092, 3565; GDLM_BALLRISE)
  const g = { 57: "5" }, p = run([o(47, 100, 45), o(1339, 430, 15, g), o(1, 475, 15, g), o(901, 200, 300, { 51: "5", 28: "0", 29: "9", 10: "3", 30: "0" })]).path;
  const i = p.findIndex((s, k) => k > 9 && p[k - 1].onSlope && s.y - p[k - 1].y > 3); assert(i > 0, "lifted"); near(p[i].vy, 0, 1e-6, "it stands"); near(p[i + 1].vy, 2.999, 0.002, "the launch"); assert(!p[i + 1].grounded); }
{ // held level with the high end of a sinking slope, a ball sinks with the block beside it (the same level, 3437-3449; GDLM_TOPCARRY)
  let n = 0; for (let X = 480; X < 560; X += 1) { const g = { 57: "5" }, objs = [o(47, 100, 45), o(12, 700, 45), o(901, 200, 300, { 51: "5", 28: "0", 29: "-60", 10: "2", 30: "0" })];
    for (let x = 15; x < 400; x += 30) objs.push(o(1, x, -15)); objs.push(o(1339, X + 30, 45, g, { flipX: true }), o(1, X - 15, 45, g), o(1, X - 45, 45, g));
    const p = run([o(35, 380, 2), ...objs]).path;
    for (let k = 1; k < p.length - 1; k++) if (p[k].grounded && !p[k - 1].grounded && p[k].x < X && p[k].x > X - 14 && p[k].y > 40 ) { n++; for (let j = k; p[j].x < X + 8; j++) assert(p[j].grounded, "on the block still, X " + X); } }
  assert(n > 0, "it lands there"); }
{ // a ship's press on a multi-activate toggle orb and a blue orb on one spot works both: the toggle orb takes it once, the blue orb turns the ship on the same tick (Avernus 89496627, 418; GDLM_TOGGLEONCE, GDLM_SHIPTOGGLE)
  const big = { 32: "4" }, p = run([o(13, 150, 45), o(1594, 400, 60, { ...big, 51: "9", 99: "1" }), o(84, 400, 60, big)], tap(280)).path, i = p.findIndex(s => s.grav === -1);
  assert.strictEqual(i > 0 && p[i].tick, 281, "turned on the press's own tick"); }
{ // a force block pushes a UFO 0.6 of what it pushes a cube: 0.013 a tick where the cube's is 0.022 (Amethyst 119550490, 2551-2580; GDLM_FORCEUFO)
  const push = first => { const at = f => run([...first, o(2069, 700, 180, { 128: "12", 129: "12", 149: f }, { rot: -180 })], tap(300)).path, a = at("0.1"), b = at("0"), i = a.findIndex((s, k) => k > 305 && s.vy !== b[k].vy);
    assert(i > 0, "pushed"); return Math.abs((a[i + 4].vy - b[i + 4].vy) - (a[i + 3].vy - b[i + 3].vy)); };
  near(push([o(111, 100, 45)]), 0.6 * push([]), 0.0015, "a UFO's push"); }
{ // when player 2 meets the solo portal, player 1 goes on from its place with its own turn (Bloodlust 42584142, 11381; GDLM_SOLOTURN)
  let n = 0; for (let T = 300; T < 356; T += 8) { const p = run([o(286, 100, 45), o(287, 500, 255)], tap(T)).path, i = p.findIndex((s, k) => k && !s.p2 && p[k - 1].p2); if (i < 0) continue;
    const a = p[i - 1], d = x => Math.abs(((p[i].rot - x) % 360 + 540) % 360 - 180); if (Math.abs(p[i].y - a.p2.y) > 5 || Math.abs(p[i].y - a.y) < 20) continue; n++; assert(d(a.rot) < 4, `its own turn: ${a.rot} -> ${p[i].rot}, player 2 at ${a.p2.rot}`); }
  assert(n > 0, "player 2 meets it"); }
{ // a flyer pressed to a ceiling that rises goes up with it, at 4 times its step, and flies on from there when let go (The Golden 60978746, 4338-4366; GDLM_CEILAWAY)
  const objs = [o(13, 60, 45), o(901, 90, 400, { 51: "5", 28: "0", 29: "90", 10: "6", 30: "0" })]; for (let x = 105; x < 1500; x += 30) objs.push(o(1, x, 135, { 57: "5" }));
  const p = run(objs, tap(60, 400)).path, on = p.filter((s, k) => k > 1 && s.mode === "ship" && s.vy > 0 && Math.abs(s.vy - p[k - 1].vy) < 1e-6 && Math.abs(s.y - p[k - 1].y - s.vy / 4) < 0.002);
  assert(on.length > 20, "it goes up with the ceiling: " + on.length); }
{ // a held button takes the orb GD's walk meets after the portal that ends the wave, the same tick; one it met before the portal waits a tick (Abyss of Darkness 49896559, 6825; Acheron 73667628, 9569; GDLM_PORTALORB)
  const at = objs => { const p = run([o(660, 60, 45), ...objs], [{ tick: 60, type: "press" }]).path, i = p.findIndex((s, k) => k > 60 && s.mode === "cube"); assert(i > 0, "a cube again"); for (let k = i; k < i + 4; k++) if (/orb/.test(p[k].act || "")) return k - i; return -1; };
  const gate = o(12, 420, 200, { 32: "4" }), orb = o(36, 420, 200, { 32: "6" });
  assert.strictEqual(at([gate, orb]), 0, "after the portal"); assert.strictEqual(at([orb, gate]), 1, "before it"); }
{ // a held button takes an orb the walk meets before a mode portal on the same tick still as a cube, and the ship portal halves that throw; one it meets after the portal is left to the ship, which takes none held (Abyss of Darkness 49896559, 28528; GDLM_ORBBEFORE)
  const go = objs => { const w = GD.playWorld(GD.makeWorld([...objs, end], {})), s = Object.assign(GD.startState(w), { mode: "cube", grounded: false, x: 380, y: 200, vy: -5, ring: true, ringKeep: 0, wasHeld: true }); let n = 0;
    while (s.mode === "cube" && n++ < 60) GD.step(w, s, { press: false, held: true }); assert.strictEqual(s.mode, "ship"); return s.vy; };
  const gate = o(13, 420, 200), orb = o(1333, 421.5, 200); const red = go([orb, gate]), none = go([gate, orb]);
  assert(red > 5 && red < 8.1, "thrown as a cube, halved: " + red); assert(none < 0, "left to the ship: " + none); }
{ // a teleport a toggle orb switches on takes the cube in the orb's own tick, after its move (Haunted #2 110398067, 9859; GDLM_RINGTELE)
  const w = GD.playWorld(GD.makeWorld([o(1049, -300, 900, { 51: "17" }), o(1594, 100, 300, { 36: "1", 51: "17", 56: "1" }), o(747, 100, 300, { 36: "1", 54: "-180", 57: "17", 350: "1" }), end], {}));
  const s = Object.assign(GD.startState(w), { mode: "cube", grounded: false, x: 90, y: 300, vy: 5 }); s.off = { 17: true }; const ring = w.items.find(b => b.o.id === 1594).i; let at = null; for (let n = 0; n < 8 && at === null; n++) { GD.step(w, s, { press: n === 1, held: n > 0 }); if (s.used.includes(ring)) at = [n, s.y]; }
  assert(at && Math.abs(at[1] - 120) < 0.01, "in the tick it takes the orb: " + JSON.stringify(at)); }
{ // ... and a gravity portal at its exit, after it in the level's order, turns him on that same tick (Plasma Pulse Finale 38655495, 19233; GDLM_RINGTELEGRAV)
  const w = GD.playWorld(GD.makeWorld([o(1049, -300, 900, { 51: "17" }), o(1594, 100, 300, { 36: "1", 51: "17", 56: "1" }), o(747, 100, 300, { 36: "1", 54: "-180", 57: "17", 350: "1" }), o(11, 100, 120), end], {}));
  const s = Object.assign(GD.startState(w), { mode: "cube", grounded: false, x: 90, y: 300, vy: 5 }); s.off = { 17: true }; const ring = w.items.find(b => b.o.id === 1594).i; let at = null; for (let n = 0; n < 8 && at === null; n++) { GD.step(w, s, { press: n === 1, held: n > 0 }); if (s.used.includes(ring)) at = [s.y, s.grav]; }
  assert(at && Math.abs(at[0] - 120) < 0.01 && at[1] === -1, "turned in the tick of the teleport: " + JSON.stringify(at)); }
{ // ... and a size portal there makes him big on that tick (Amethyst 119550490 in GD, play 384, 9231; GDLM_RINGTELESIZE)
  const w = GD.playWorld(GD.makeWorld([o(1049, -300, 900, { 51: "17" }), o(1594, 100, 300, { 36: "1", 51: "17", 56: "1" }), o(747, 100, 300, { 36: "1", 54: "-180", 57: "17", 350: "1" }), o(99, 100, 120), end], {}));
  const s = Object.assign(GD.startState(w), { mode: "cube", mini: true, grounded: false, x: 90, y: 300, vy: 5 }); s.off = { 17: true }; const ring = w.items.find(b => b.o.id === 1594).i; let at = null; for (let n = 0; n < 8 && at === null; n++) { GD.step(w, s, { press: n === 1, held: n > 0 }); if (s.used.includes(ring)) at = [s.y, !!s.mini]; }
  assert(at && Math.abs(at[0] - 120) < 0.01 && at[1] === false, "big in the tick of the teleport: " + JSON.stringify(at)); }
{ // a cube coming up under the low end of a ceiling slope that falls the way it runs dies there (Haunted #2 110398067, 11051; GDLM_HEADEND)
  const w = GD.playWorld(GD.makeWorld([o(1744, 100, 315, {}, { flipY: true }), o(1, 145, 315), end], {})), b = w.items.find(b => b.kind === "slope"); assert(b.ceil && b.down > 0 && b.x1 === 130);
  const s = Object.assign(GD.startState(w), { mode: "cube", grounded: false, x: 134, y: 280, vy: 8 }); for (let n = 0; n < 6 && !s.dead; n++) GD.step(w, s, { press: false, held: false }); assert(s.dead && s.why === "slope", "dead: " + s.why);
  const q = Object.assign(GD.startState(w), { mode: "cube", grounded: false, x: 142.4, y: 285.6, vy: 2.3 }); for (let n = 0; n < 4; n++) GD.step(w, q, { press: false, held: false }); assert(!q.dead, "alive with next to nothing of it left under the slope (GDLM 79's saved route in GD)"); }
{ // a spider that comes into a free-mode dual portal stays where it is: no band at the level's ground from an earlier camera offset (Haunted #2 110398067, x 17835; GDLM_DUALFREEIN)
  const w = GD.playWorld(GD.makeWorld([o(1916, 30, 0, { 28: "0", 29: "20", 10: "0" }), o(1331, 100, 1905), o(286, 300, 1800, { 111: "1" }), o(1, 500, 1700), end], {})); const s = Object.assign(GD.startState(w), { mode: "cube", grounded: false, x: 75, y: 1905, vy: 8 });
  for (let n = 0; n < 175 && !s.dead; n++) GD.step(w, s, { press: false, held: false }); assert(s.p2 && s.y > 1700, "still up there, both: " + s.y); }
{ // a mini wave meets an upright orb with its own 6 x 6 box, a full-size one with 10 x 10 (Thinking Space II 119544028, 14904: 3.0004 off, not taken; GDLM_MINIORBBOX)
  const b = GD.makeWorld([o(84, 300, 300, { 36: "1" }), end], {}).items.find(b => b.kind === "orb"), hit = (mini, gap) => GD.orbTouch(300, b.y1 + gap, 0, { mode: "wave", mini, vy: 5 }, b);
  assert(hit(true, 2.9) && !hit(true, 3.1) && hit(false, 4.9) && !hit(false, 5.1)); }
{ // a full-size wave over a 1:2 spiked slope of the 17xx kind dies at 9.649 over its line and lives at 9.66 (Thinking Space II 119544028, 13513; Stalemate Redux 37398911, 6673; GDLM_SPIKYDIVE)
  const w = GD.playWorld(GD.makeWorld([o(1718, 420, 200, {}, { flipX: true }), end], {})), b = w.items.find(b => b.kind === "slope"); assert(b.up < 0 && b.rise === 0.5);
  const after = d => { const s = Object.assign(GD.startState(w), { mode: "wave", grounded: false, x: 415, y: 0, vy: -5.193, floorY: 0, ceilY: 600 }), q = { ...s, y: 400 }; GD.step(w, q, { press: false, held: false }); s.y = b.y0 + b.rise * (b.x1 - q.x) + d + (400 - q.y); GD.step(w, s, { press: false, held: false }); return s.why; };
  assert.strictEqual(after(9.64), "slope"); assert.strictEqual(after(9.67), ""); }
{ // an upside-down ship held down along a falling ceiling slope at its own speed is thrown off its low end the tick its point passes it (Gauntlet of Water #3 81764520, 13787: -4.505; GDLM_UDSHIPOFF)
  const w = GD.playWorld(GD.makeWorld([o(1339, 430, 270, {}, { flipY: true }), o(1339, 370, 300, {}, { flipY: true }), end], {})), b = w.items.find(b => b.kind === "slope" && b.x1 > 450); assert(b.ceil && b.down > 0 && b.rise === 0.5);
  const s = Object.assign(GD.startState(w), { mode: "ship", grav: -1, grounded: false, x: 342, y: 296, vy: 0, sp: 3, floorY: 0, ceilY: 600 }), at = []; for (let n = 0; n < 75 && !s.dead; n++) { GD.step(w, s, { press: false, held: s.x > 425 }); at.push([s.x, s.y, s.vy]); }
  const i = at.findIndex(q => q[0] > b.x1 - 15 * Math.tan(Math.atan(0.5) / 2)); assert(i > 0 && !s.dead); assert(at[i - 1][2] < -1 && at[i - 1][2] > -4.3, "its own speed on the slope: " + at[i - 1][2]); near(at[i][2], -4.505, 0.002, "the slope's throw"); }
{ // a ship on a 45-degree slope with a flatter one at the same place is held at the steep one's top and thrown off it (76962930, 8156-8157; GDLM_RODEFIRST)
  const fly = objs => { const w = GD.playWorld(GD.makeWorld([...objs, end], {})), s = Object.assign(GD.startState(w), { mode: "ship", grounded: false, x: 396.49, y: 296, vy: 0, sp: 3, floorY: 0, ceilY: 900 }), at = []; for (let n = 0; n < 20 && !s.dead; n++) { GD.step(w, s, { press: false, held: false }); at.push([s.x, s.y, s.vy]); } return at; };
  const steep = o(1338, 404.8, 285), at = fly([o(1339, 390, 285), steep]), i = at.findIndex(q => Math.abs(q[1] - 315) < 1e-6);
  assert(i > 0, "held at the steep one's top"); assert.strictEqual(at[i][2], 0); near(at[i + 1][2], 3.337, 0.002, "its throw, 0.4 of it after a few ticks"); }
{ // a wave over the flat back of a ceiling slope dies as over a block's face, not 4.5 over it (76962930, 8552; GDLM_WAVEOVER)
  const w = GD.playWorld(GD.makeWorld([o(326, 315, 255, { 6: "-90" }, { rot: -90 }), end], {})), b = w.items.find(b => b.kind === "slope"); assert(b.ceil && b.y1 === 270);
  const after = y => { const s = Object.assign(GD.startState(w), { mode: "wave", grounded: false, x: 312, y: y + 1.95, vy: -7.8, sp: 3, floorY: 0, ceilY: 600 }); GD.step(w, s, { press: false, held: false }); near(s.y, y, 0.02, "there"); return s.dead; };
  assert(!after(274.3), "4.3 over it: alive"); assert(after(272), "2 over it: dead"); }
{ // a ship a rising floor slope carries stays on it when a gravity portal turns it over, and the slope's end throws it by the whole ride (76962930, 8302-8311; GDLM_TURNSHIP)
  const objs = []; for (let i = 0; i < 6; i++) objs.push(o(1339, 330 + 60 * i, 15 + 30 * i)); objs.push(o(11, 665, 195)); const w = GD.playWorld(GD.makeWorld([...objs, end], {}));
  const s = Object.assign(GD.startState(w), { mode: "ship", grounded: false, x: 396, y: 66, vy: 0, sp: 3, floorY: 0, ceilY: 900 }), at = []; for (let n = 0; n < 160 && !s.dead; n++) { GD.step(w, s, { press: false, held: false }); at.push([s.x, s.y, s.vy, s.grav]); }
  const i = at.findIndex(q => q[3] === -1), j = at.findIndex(q => q[2] > 4); assert(i > 24 && j > i + 2 && Math.abs(at[j][0] - 657) < 8, "turned while on the slope: " + [i, j]);
  near(at[i][1] - at[i - 1][1], 0.975, 0.002, "carried on"); assert.strictEqual(at[i][2], 0); near(at[j][2], 4.505, 0.002, "the full throw at the end"); }
{ // held off the low end of a falling ceiling slope, an upside-down ship is thrown down, not up (Gauntlet of Water #3 81764520, 13787; GDLM_CEILDOWN)
  const w = GD.playWorld(GD.makeWorld([o(1339, 430, 270, {}, { flipY: true }), o(1339, 370, 300, {}, { flipY: true }), o(1339, 310, 330, {}, { flipY: true }), end], {}));
  for (const at of [453, 455, 457]) { const s = Object.assign(GD.startState(w), { mode: "ship", grav: -1, grounded: false, x: 312, y: 311, vy: 0, sp: 3, floorY: 0, ceilY: 600 }), v = []; for (let n = 0; n < 78 && !s.dead; n++) { GD.step(w, s, { press: false, held: s.x > at }); v.push([s.x, s.vy]); }
    const near456 = v.filter(q => q[0] > 454 && q[0] < 463).map(q => q[1]); assert(!s.dead && Math.min(...near456) < -4.4 && Math.max(...near456) < 1, `held from ${at}: thrown down: ${near456}`); } }
{ // thrown onto the band's floor under a ceiling slope's low end, an upside-down ship lifts off by itself until it is over a unit in that end (the same play's player 2, 12784-12793; GDLM_UDSHIPTIP)
  const w = GD.playWorld(GD.makeWorld([o(1339, 435, 120, { 6: "-90" }, { rot: -90 }), end], {})), b = w.items.find(b => b.kind === "slope"), F = b.y0 - 15;
  const s = Object.assign(GD.startState(w), { mode: "ship", grav: -1, grounded: false, x: b.x0 - 6, y: b.y1 - 33, vy: -2, sp: 3, floorY: b.y0 - 30, ceilY: b.y0 + 270 }), at = []; for (let n = 0; n < 30 && !s.dead; n++) { GD.step(w, s, { press: false, held: false }); at.push([+(s.y - F).toFixed(3), s.vy]); }
  const i = at.findIndex(q => q[1] < -4); assert(i > 0, "thrown"); assert.deepStrictEqual(at.slice(i + 1, i + 5).map(q => q[0]), [0, 0.023, 0.07, 0.139]); assert.deepStrictEqual(at.slice(i + 1, i + 5).map(q => q[1]), [0, 0.103, 0.206, 0.309]); }
{ // a ball falling past a block a trigger has moved before, now at rest, is not pushed out of its underside; past one that sinks it is (Gauntlet of Water #3 81764520, 5516; Digital Descent 37456092, 2883; GDLM_BALLREST)
  const deep = secs => { const w = GD.playWorld(GD.makeWorld([o(1, 420, 315, { 57: "5" }), o(901, 60, 900, { 51: "5", 28: "0", 29: "-10", 10: secs, 30: "0" }), end], {})), s = Object.assign(GD.startState(w), { mode: "ball", grounded: false, x: 55, y: 700, vy: 0, floorY: 0, ceilY: 900 });
    for (let n = 0; n < 260 && s.x < 402; n++) { s.y = 700; s.vy = 0; GD.step(w, s, { press: false, held: false }); }
    for (let y = 295; y > 240; y -= 0.25) { const q = GD.cloneState(s); q.y = y; q.vy = -10; GD.step(w, q, { press: false, held: false }); if (!q.dead && Math.abs(q.y - y - q.vy * 0.225) > 0.05) return true; } return false; };
  assert(!deep("0.1"), "at rest: falls on by itself"); assert(deep("3"), "sinking: pushed under it"); }
{ // a zoom met after a flying portal is the band's zoom, at once or long after (Gauntlet of Haunted #2 110398067, 11203 and 13253; GDLM_ZOOMSOON, GDLM_ZOOMFOLLOW); of a band on the ground only the first (RainbowRoad v10)
  const floorAt = (zx, dur = "0.1", Y = 1035) => { const w = GD.playWorld(GD.makeWorld([o(111, 400, Y, {}), o(1913, zx, 1500, { 371: "0.8", 10: dur }), o(1916, 50, 1500, { 28: "0", 29: "0", 10: "0" }), end], {})), s = Object.assign(GD.startState(w), { x: 300, y: Y, vy: 0, grounded: false });
    for (let n = 0; n < 200 && s.mode === "cube" && !s.dead; n++) { s.y = Y; s.vy = 0; GD.step(w, s, { press: false, held: false }); } const x = s.x; for (let n = 0; n < 30 && !s.dead; n++) { s.vy = 0; GD.step(w, s, { press: false, held: false }); } return { mode: s.mode, H: s.ceilY - s.floorY, x }; };
  const p = floorAt(2000); assert(p.mode === "ufo"); near(p.H, 300, 1e-6, "no zoom"); near(floorAt(p.x + 2.6).H, 375, 1e-6, "two ticks after the portal"); near(floorAt(p.x + 20, "0.02").H, 375, 1e-6, "long after"); near(floorAt(p.x + 20, "0.02", 135).H, 300, 1e-6, "long after, on the ground");
  const H = floorAt(p.x + 2.6, "0.25").H; assert(H > 310 && H < 370, `it goes with the zoom as that eases (GDLM_ZOOMGLIDE): ${H}`); }
{ // a zoom and a camera offset from one x lift a UFO off the ground tick by tick as in GD, and he keeps his fall on the moving floor (our GDLM 44 hellgate gameplay full, 3280 on; GDLM_OFFTICKS, GDLM_EDGEKEEP)
  const w = GD.playWorld(GD.makeWorld([o(1913, 4255.66, 555, { 371: "0.856", 10: "0.35" }), o(1916, 4255.66, 615, { 28: "0", 29: "40.5", 10: "0.35", 30: "3" }), o(1, 5200, 600), o(1, 5230, 600)], {})), s = Object.assign(GD.startState(w), { mode: "ufo", x: 4250.6, y: 15, vy: 0, grounded: true, sp: 1, floorY: 0, ceilY: 300 });
  const v = []; for (let n = 0; n < 90 && !s.dead; n++) { GD.step(w, s, { press: false, held: false }); if (s.y > 15.001) v.push([s.y, s.vy]); }
  [19.161, 20.733, 21.878, 22.802, 23.584].forEach((y, i) => near(v[i][0], y, 0.002, "lifted, tick " + i)); near(v[4][1], -0.43, 0.002, "falling on"); near(v[60][1], -0.086 * 61, 0.01, "all the way"); }
{ // a zoom that starts while the one before it still runs goes on from where that had got to, not from its target (110679874, 2015; GDLM_ZOOMFROM)
  const w = GD.playWorld(GD.makeWorld([o(111, 400, 1035, {}), o(1913, 440, 1500, { 371: "0.5", 10: "0.2" }), o(1913, 466, 1500, { 371: "1", 10: "100" }), o(1916, 50, 1500, { 28: "0", 29: "0", 10: "0" }), end], {})), s = Object.assign(GD.startState(w), { x: 300, y: 1035, vy: 0, grounded: false });
  for (let n = 0; n < 300 && s.x < 480 && !s.dead; n++) { s.y = 1035; s.vy = 0; GD.step(w, s, { press: false, held: false }); } const H = s.ceilY - s.floorY; assert.equal(s.mode, "ufo"); assert(H > 340 && H < 500, `half way to 600: ${H}`); }
{ // an upside-down ship held down along a falling ceiling slope is thrown by it as soon as it outruns it, half way too (Gauntlet of Water #3 81764520, 13778: -4.322, then -4.505; GDLM_UDSHIPRUN)
  const w = GD.playWorld(GD.makeWorld([o(1339, 430, 270, {}, { flipY: true }), o(1339, 370, 300, {}, { flipY: true }), o(1339, 310, 330, {}, { flipY: true }), end], {}));
  const s = Object.assign(GD.startState(w), { mode: "ship", grav: -1, grounded: false, x: 312, y: 311, vy: 0, sp: 3, floorY: 0, ceilY: 600 }), v = []; for (let n = 0; n < 72 && !s.dead; n++) { GD.step(w, s, { press: false, held: s.x > 335 }); v.push([s.x, s.vy]); }
  const i = v.findIndex((q, n) => n && v[n - 1][1] < -4 && q[1] < v[n - 1][1] - 0.1); assert(i > 0 && v[i][0] < 445, `leaves half way: ${v[i]}`); near(v[i][1], -4.505, 1e-3, "with the slope's throw"); }
{ // a mini ship falling past a rising slope's peak is set on it once it is over a unit under it, as the full-size one (Gauntlet of Water #3 81764520, 14833-14835; GDLM_MINISHIPTIP)
  const w = GD.playWorld(GD.makeWorld([o(1339, 430, 165, {}), end], {})), b = w.items.find(q => q.kind === "slope"), go = deep => { const s = Object.assign(GD.startState(w), { mode: "ship", mini: true, grounded: false, x: b.x1 - 0.5, y: b.y1 + 9 - deep + 0.7, vy: -3, sp: 3, floorY: 0, ceilY: 300 }), v = []; for (let n = 0; n < 2; n++) { GD.step(w, s, { press: false, held: false }); v.push([+(s.y - b.y1).toFixed(3), s.vy]); } return v; };
  const at = go(1.7); assert.deepStrictEqual(at[0], [9, 0], "set on the peak"); assert(at[1][1] > 1.7, `thrown: ${at[1]}`); assert(go(0.7)[0][1] < -3, "under a unit deep it falls on"); }
{ // an upside-down ship a steep ceiling slope pushes down to its band's floor lies there at 0 until its box is past the slope (Gauntlet of Water #3 81764520, 12784-12795; GDLM_EDGESTAY)
  const w = GD.playWorld(GD.makeWorld([o(1339, 435, 120, { 6: "-90" }, { rot: -90 }), end], {})), b = w.items.find(b => b.kind === "slope"); assert(b.ceil && b.down > 0 && b.rise === 2, "a steep falling ceiling slope");
  const s = Object.assign(GD.startState(w), { mode: "ship", grav: -1, grounded: false, x: b.x0 - 6, y: b.y1 - 33, vy: -2, sp: 3, floorY: b.y0 - 30, ceilY: b.y0 + 270 }), at = [];
  for (let n = 0; n < 40 && !s.dead; n++) { GD.step(w, s, { press: false, held: true }); at.push([s.y, s.vy]); }
  const i = at.findIndex(q => q[0] <= b.y0 - 15 + 0.01); assert(!s.dead && i > 0 && i < 30, "it reaches the band's floor: " + i); assert(at.slice(i + 1, i + 8).every(q => Math.abs(q[0] - (b.y0 - 15)) < 0.01 && q[1] === 0), "it lies there: " + JSON.stringify(at.slice(i, i + 5))); }
{ // a toggle orb calls a time warp and a gravity trigger: gravity counts from the orb's tick, the warp from the next; a slowed fall is rounded once (Haunted #2 110398067, 7162; GDLM_WARPCALL, GDLM_RINGGRAV, GDLM_WARPROUND)
  const w = GD.playWorld(GD.makeWorld([o(1594, 100, 60, { 36: "1", 51: "15", 56: "1" }), o(2066, 100, 900, { 57: "15", 62: "1", 148: "0.3" }), o(1935, 100, 930, { 57: "15", 62: "1", 120: "0.75" }), o(1935, 160, 930, { 120: "1" }), end], {}));
  const s = Object.assign(GD.startState(w), { mode: "robot", grounded: false, x: 90, y: 60, vy: 10 }), at = []; for (let n = 0; n < 80 && !s.dead; n++) { const a = [s.x, s.vy]; GD.step(w, s, { press: n === 1, held: n > 0 && n < 4 }); at.push([+(s.x - a[0]).toFixed(3), +(s.vy - a[1]).toFixed(3), s.act, s.x]); }
  const i = at.findIndex(q => q[1] > -0.1); assert(i > 0 && i < 6, "the gravity trigger acts"); assert.strictEqual(at[i][1], -0.058); assert(Math.abs(at[i][0] - 1.298) < 0.002, "still full speed on the orb's tick: " + at[i][0]);
  assert.deepStrictEqual(at[i + 1].slice(0, 2), [0.974, -0.044]); const j = at.findIndex(q => q[3] > 162); assert(Math.abs(at[j][0] - 1.298) < 0.002, "the next warp passed ends it"); }
{ // player 1 goes on from player 2's place after the solo portal with its own memory: a teleport portal only player 2 had met takes him again the tick after (Thinking Space II 119544028, 13022; GDLM_SOLOUSED)
  const p = run([o(286, 100, 45), o(287, 500, 195), o(747, 475, 235, { 54: "-35" })], tap(300)).path, i = p.findIndex((s, k) => k && !s.p2 && p[k - 1].p2);
  assert(p[i - 4].p2.act === "teleport portal", "player 2 is taken first"); assert.strictEqual(p[i + 1].act, "teleport portal", "and he again, alone"); near(p[i + 1].y, 200, 1e-6, "at its exit"); assert(p[i + 2].act !== "teleport portal", "once"); }
{ // a cube's head that runs into a block within a moment of its last gravity change is stopped there; later on it dies (Thinking Space II 119544028, 12496; GDLM_FLIPSAFE)
  const go = ago => { const w = GD.playWorld(GD.makeWorld([o(1, 420, 200), end], {})), s = Object.assign(GD.startState(w), { mode: "cube", grounded: false, grav: -1, gvS: -1, x: 415, y: 224, vy: -5 }); s.gvT = s.tick - ago; let n = 0;
    while (!s.dead && s.vy !== 0 && n++ < 20) GD.step(w, s, { press: false, held: false }); return s; };
  const soon = go(10), late = go(100); assert(!soon.dead, "soon after: it lives"); near(soon.y, 230, 1e-6, "level with the block"); assert.strictEqual(late.why, "block", "long after: it dies"); }
{ // a cube going down a falling slope whose foot hangs in the air goes on down its line until its middle is level with the foot, then falls on at the slope's speed (Abyss of Darkness 49896559, 9953-9977; GDLM_DNEXT)
  const p = run([o(747, 250, 45, { 54: "124" }), ...[0, 1, 2, 3].map(i => o(1, 270 + 30 * i, 105)), o(1339, 405, 105, {}, { flipX: true })]).path, i = p.findIndex((s, k) => k && s.x > 400 && !s.grounded && p[k - 1].grounded);
  assert(i > 0 && p[i].x > 465 && p[i].x < 472, "34 past the foot at 435: " + (i > 0 && p[i].x)); near(p[i - 1].y, 90, 1e-6, "level with the foot"); near(p[i].vy, -2.596, 0.02, "the slope's speed"); }
{ // a gravity portal met on the tick a flyer is pressed to a ceiling that moves away leaves him standing on it (The Golden 60978746, 5066; GDLM_CEILAWAY)
  const at = X => { const objs = [o(13, 60, 45), o(901, 90, 400, { 51: "5", 28: "0", 29: "90", 10: "6", 30: "0" }), o(11, X, 105, { 32: "3" })]; for (let x = 105; x < 1500; x += 30) objs.push(o(1, x, 135, { 57: "5" }));
    const p = run(objs, tap(60, 900)).path, i = p.findIndex(s => s.grav === -1); return p[i]; };
  const s = at(400); assert(s.grounded, "it stands"); near(s.vy, 0, 1e-9, "at rest"); }
{ // a ball flipped off a 1:2 slope rolls in the air as one flipped off flat ground (Sonic Wave 26681070, 6926-6935; 20 flips in the plays; GDLM_FLIPROLL)
  const at = (objs, T) => { const p = run([o(47, 100, 45), ...objs], tap(T)).path, i = p.findIndex(s => s.grav === -1); assert(i > 0 && (T < 280 || p[i - 2].onSlope), "it flips"); return Math.abs(p[i + 6].rot - p[i + 5].rot); };
  near(at([o(1339, 430, 15), o(1339, 490, 45)], 330), at([], 200), 1e-6, "the turn a tick"); }
{ // the dual portal is 90 tall, as the size portals: a cube falling on its top meets it 45 over its middle (Plasma Pulse 38655495, 4180: under 90 the second player comes a tick late; GDLM_DUAL90)
  const far = id => { const w = GD.makeWorld([o(id, 600, 300), end], {}), b = w.items.find(b => b.o.id === id); return b.y1 - b.y0; };
  assert.strictEqual(far(286), 90); }
{ // a mini wave that flies into the tall upright end of a slope dies there, not once its middle is over it (Sonic Wave 26681070, 11085; GDLM_WAVEWALL)
  const p = run([o(101, 60, 45), o(660, 100, 45), o(1339, 330, 60, {}, { rot: 90 })], tap(150, 900)).path, w = GD.makeWorld([o(1339, 330, 60, {}, { rot: 90 }), end], {}).items.find(b => b.kind === "slope");
  assert(!w.ceil && w.up < 0 && w.rise > 1.9, "a falling 2:1 slope"); let hit = 0;
  for (let T = 150; T < 330; T += 6) { const q = run([o(101, 60, 45), o(660, 100, 45), o(1339, 330, 60, {}, { rot: 90 })], tap(T, 900)).path, e = q[q.length - 1]; if (e.dead && e.x < w.x0 && e.x + 3 > w.x0) hit++; }
  assert(hit > 0, "dead at its side, before its middle is in"); }
{ // a wave flying along a 45-degree thorn slope of the newer kind (1717) dies up to 12.1 from its face (GRIEF 149992717, 1413: 11.72 dead; GDLM_SPIKYWAVE)
  let far = 0; for (let y = 60; y < 160; y += 0.5) { const tile = o(1717, 330, y, {}, { rot: 180 }), b = GD.makeWorld([tile, end], {}).items.find(b => b.kind === "slope"), p = run([o(660, 100, 45), tile], tap(200, 900)).path, e = p[p.length - 1];
    assert(b.ceil && b.down < 0, "a ceiling climbing with it"); if (e.dead && e.vy > 0 && e.x > b.x0 && e.x < b.x1) far = Math.max(far, b.y0 + e.x - b.x0 - e.y); }
  assert(far > 11.5 && far < 12.2, "furthest death from the face: " + far); }
{ // two toggles of one group on one tick: the one fired last has the last word, not the later one in the level's list (Society 127323087's start; GDLM_TOGORDER)
  const wall = o(8, 60, 15, { 57: "15" }), tg = (x, p) => o(1049, x, 300, p);
  const p = run([tg(-45, { 51: "15", 56: "1", 57: "14", 62: "1" }), o(1268, -105, 300, { 51: "14" }), tg(-165, { 51: "15" }), wall], []).path, e = p[p.length - 1];
  assert(e.dead && e.x < 80, "the spike is on again: " + e.why + " at " + e.x); }
{ // a robot that lands with the button down and meets a pad in the same tick: the pad's throw falls off at once, the button holds nothing (150410719, 8806; GDLM_PADROBOT)
  const w = GD.makeWorld([o(140, 298.4, 2), end], {}), s = Object.assign(GD.startState(w), { x: 265, y: 22, vy: -15, mode: "robot", grounded: false, sp: 2 }), v = [];
  for (let i = 0; i < 30 && !s.dead; i++) { GD.step(w, s, { press: i === 0, held: true }); if (s.vy > 9.5) v.push(s.vy); }
  assert(Math.abs(v[0] - 10.4) < 0.01 && v[2] < v[1] && v[1] < v[0], "the pad's throw loses speed with the button held: " + v.slice(0, 4)); }
{ // ... but one that stands on the ground and jumps on the tick it meets the pad keeps the pad's speed while the button is down (38655495, 10357-10382; GDLM_PADHOVER)
  const w = GD.makeWorld([o(35, 300, 2), end], {}), s = Object.assign(GD.startState(w), { x: 271, y: 15, mode: "robot", grounded: true, sp: 2 }), v = [];
  for (let i = 0; i < 20 && !s.dead; i++) { GD.step(w, s, { press: i === 0, held: true }); v.push(s.vy); }
  assert(v[0] > 15.9 && v[10] === v[0], "the hover holds the pad's speed: " + v.slice(0, 4)); }
{ // a spike whose group only a touch trigger (1595) switches: gone after the press, deadly without one (40937291, 8739; GDLM_TOUCHDYN)
  const objs = [o(1595, 90, 100, { 51: "52", 82: "2" }), o(8, 700, 15, { 57: "52" })], play = tap => { const w = GD.makeWorld([...objs, end], {}), s = GD.startState(w); for (let i = 0; i < 700 && !s.dead; i++) GD.step(w, s, { press: tap && i === 120, held: tap && i === 120 }); return s; };
  assert(!play(true).dead, "the press switches the spike off"); assert(play(false).dead, "no press: the spike kills"); }
{ // an H block does not save a cube that falls past the side of a thin line (Spike #3 34851342, 11621; GDLM_HFALL), and a small wave dies in a falling 2:1 slope's base
  // (Sonic Wave 26681070, 11083; GDLM_WAVEIN)
  const go = (objs, p, n, held) => { const w = GD.makeWorld([...objs, end], {}), s = Object.assign(GD.startState(w), { sp: 2, grounded: false }, p); for (let i = 0; i < n && !s.dead; i++) GD.step(w, s, { press: false, held }); return s; };
  const h = go([o(468, 650, 402), o(1859, 650, 417.75)], { x: 613, y: 410, vy: -3, mode: "cube" }, 14, false); assert(h.dead && h.why === "block", "the falling cube dies on the line's side");
  const v = go([o(351, 935, 360, {}, { rot: -270 })], { x: 939.15625, y: 318.30007, vy: 7.8000026, mode: "wave", mini: true, sp: 3, floorY: 0, ceilY: 900 }, 4, true); assert(v.dead && v.why === "slope", "the wave dies in the slope's base"); }
{ // three rules from the plays of 2026-12-28, on made-up spots
  const sum = GD.makeWorld, at = (objs, p) => { const w = sum([...objs, end], {}), s = Object.assign(GD.startState(w), p); return { w, s }; };
  // a hold used up before the controls go off comes back without the orb: a ball flies through a pink orb; a fresh one takes it (Dreams 141079854, 14961; GDLM_CTLDEAD)
  const orb = spent => { const { w, s } = at([o(141, 640, 300)], { x: 600, y: 300, vy: 0, mode: "ball", grounded: false, sp: 1, floorY: 0, ceilY: 900, noCtl: true, hDead: spent });
    let took = false; for (let i = 0; i < 40; i++) { if (i === 6) s.noCtl = false; GD.step(w, s, { press: false, held: true }); if (/pink orb/.test(s.act)) took = true; } return took; };
  assert.strictEqual(orb(true), false, "a used-up hold takes no orb"); assert.strictEqual(orb(false), true, "a live one does");
  // the tick a spider teleports in does not kill: the spike it ends in counts from the next one (Spooky #1 75191065, 9996; GDLM_SPIDERSAFE)
  const { w, s } = at([o(1, 600, 285), o(1, 630, 285), o(8, 615, 309)], { x: 611, y: 496.5, vy: 0, mode: "spider", grav: -1, grounded: true, wasG: true, sp: 1, floorY: 0, ceilY: 510 });
  GD.step(w, s, { press: false, held: false, spNow: true }); assert.strictEqual(s.act, "teleport", "it teleports"); assert(!s.dead, "alive on that tick"); GD.step(w, s, { press: true, held: true }); GD.step(w, s, { press: false, held: true }); assert(s.dead, "dead on the spike after it");
  // with a moving object near, GD walks portals and pads in object order too: a wave turned UFO meets the tilted gravity portal listed before the UFO portal as the wave still, a tick
  // later (Demon #1 18025697, 6111; GDLM_DYNWALK); one left of x 0 is in the first hundred units (WORLDWIDE 145352194, 2)
  const G = o(11, 6611.93, 82.4824, {}, { rot: 60 }), U = o(111, 6610.52, 84.932, {}, { rot: 60 }), mv = [o(1, 6640, 300, { 57: "5" }), o(901, 6000, 600, { 51: "5", 28: "0", 29: "30", 10: "9" })];
  const flip = L => { const z = at([...L, ...mv], { x: 6589.7856, y: 97.424, vy: -7.8, mode: "wave", mini: true, sp: 3, grounded: false, rot: 58.9, floorY: 0, ceilY: 900 });
    for (let i = 1; i < 6; i++) { GD.step(z.w, z.s, { press: false, held: false }); if (z.s.grav === -1) return i; } return 0; };
  assert.strictEqual(flip([U, G]), 1, "after it: at once"); assert.strictEqual(flip([G, U]), 2, "before it: a tick later");
  const first = run([o(47, 15, 15), o(140, -2, 15, {}, { rot: -90 }), ...mv.map(q => ({ ...q, x: q.x - 6600 }))]).path[1]; near(first.vy, 6.72, 0.01, "a ball by then: the pad throws it as one"); }
{ // rules from the plays of 2026-12-28, evening, that need a moving block
  const at = (objs, p, h) => { const w = GD.makeWorld([...objs, end], h || {}), s = Object.assign(GD.startState(w), p); return { w, s }; };
  // an axis locked to the player has no move of its own: a block with 60 written beside the lock goes with him only (Portal #3 93878047, 1711; GDLM_LOCKONLY)
  { const { w, s } = at([o(1, 700, 15, { 57: "86" }), o(901, 400, 300, { 51: "86", 58: "1", 28: "60", 29: "0", 10: "0.28" })], { x: 398, y: 15, grounded: true, sp: 0 }); let x0 = 0;
    for (let i = 0; i < 100; i++) { GD.step(w, s, { press: false, held: false }); if (!x0 && s.x >= 400) x0 = s.x; }
    const d = w.dyn.find(b => b.o.id === 1), m = GD.poseOf(w, s, d.o, d.groups, d.rots, new GD.PoseCache(new Map())); near(m[0] - 700, 0.28 * 251.16, 3, "the block goes the player's way only"); }
  // a yellow pad on a floor that comes up throws a cube that does not turn till he falls; on one that stands still he turns at once (Lava #5 28677296, 15566; GDLM_RISEWAIT)
  const thrown = up => { const { w, s } = at([...[0, 1, 2, 3, 4, 5].map(k => o(1, 510 + 30 * k, 85, { 57: "5" })), o(35, 652, 122), o(901, 520, 600, { 51: "5", 28: "0", 29: up, 10: "0.6" })], { x: 515, y: 115, grounded: true, sp: 0, rot: 0 });
    for (let i = 0; i < 260; i++) { GD.step(w, s, { press: false, held: false }); if (s.act === "yellow pad") { for (let k = 0; k < 20; k++) GD.step(w, s, { press: false, held: false }); return Math.abs(s.rot); } } return null; };
  near(thrown("20"), 0, 0.1, "level while he rises"); assert(thrown("0") > 30, "off a still floor he turns at once");
  // a ship under a block with a falling ceiling slope hung below it is caught by the slope's line, not by the block (Chaos #3 26897899, 3324 on; GDLM_HUNGSLOPE)
  const ship = L => { const { w, s } = at(L, { x: 4004.78, y: 380.077, vy: 1.561, mode: "ship", grounded: false, sp: 1, floorY: 0, ceilY: 900 }); for (let i = 0; i < 6; i++) GD.step(w, s, { press: false, held: false }); return s; };
  const block = o(469, 4035, 405), hung = o(666, 4050, 375, {}, { rot: -180, flipX: true }); near(ship([block, hung]).y, ship([hung]).y, 0.01, "on the slope's line"); assert(ship([block]).y < 375.1, "the block alone holds him");
  // ... and the mirror: an upside-down ship coming down on a post with a floor slope standing on it is caught by the slope's line (Water #3 81764520, 18939; GDLM_POSTSLOPE)
  const down = L => { const { w, s } = at(L, { x: 4000.49, y: 155.392, vy: -7.904, mode: "ship", grounded: false, mini: true, grav: -1, sp: 3, floorY: 0, ceilY: 900 }); GD.step(w, s, { press: false, held: true }); return s; };
  const post = o(1202, 4009.5, 135, {}, { rot: 90 }), upSlope = o(1338, 4023, 165);
  { const alone = down([post]), both = down([post, upSlope]), x0 = 4008; assert(alone.y > 155, "the post is met"); near(both.y, 150 + both.x - x0 + 9 * Math.SQRT2, 0.05, "on the slope's line"); assert(both.y < alone.y - 1, "not on the post"); near(both.vy, 0, 0.001, "at rest"); }
  // an area trigger that names a centre group and the player goes by the player (Celebration Station 143564993, 7693; GDLM_AREASPEC)
  const area = p => { const { w, s } = at([o(1, 700, 100, { 57: "7" }), o(1, 4000, 600, { 57: "8" }), o(3006, 100, 300, { 51: "7", 71: "8", 218: "60", 220: "0", 222: "300", 10: "0.5", 36: "1", 242: "0", 249: "2", 263: "1", 264: "1", ...p })], { x: 690, y: 15, grounded: true, sp: 0 });
    s.x = 90; for (let i = 0; i < 560; i++) GD.step(w, s, { press: false, held: false }); const d = w.dyn.find(b => b.o.x === 700); return GD.poseOf(w, s, d.o, d.groups, d.rots, new GD.PoseCache(new Map()))[1] - 100; };
  near(area({}), 0, 0.01, "by the group, far off: still"); assert(area({ 538: "-1" }) < -20, "by the player, near: moved");
  // a ball turned cube upside down turns once he falls faster than 0.25 in a level with GD's "fix gravity bug" on, 2.1 in one without (152685340, 13198; GDLM_WAITFIX)
  const wait = h => { const w = GD.makeWorld([o(12, 640, 300), end], h), s = Object.assign(GD.startState(w), { x: 600, y: 300, mode: "ball", grav: -1, grounded: false, sp: 1, floorY: 0, ceilY: 900, vy: -3 });
    for (let i = 0; i < 80; i++) { GD.step(w, s, { press: false, held: false }); if (s.mode === "cube" && Math.abs(s.rot - 180) > 1) return s.vy; } return null; };
  assert(wait("kA32,1") < 0.5, "fixed: at once"); assert(wait("kA32,0") > 2.1, "not fixed: late"); }
{ // an object turned by the two axis keys 131 / 132 instead of key 6 (Cougar Ambush 145226559, 12176: a pink pad with 270 / -90; GDLM_WARPROT)
  const G = require("../lib/gd.js"), P = G.parseLevel ? G : require("../tools/io.js").GD, read = s => P.parseLevel("h;" + s + ";");
  assert.strictEqual(read("1,140,2,100,3,50,131,270,132,-90").objects[0].rot, 270); assert.strictEqual(read("1,8,2,100,3,50,6,90").objects[0].rot, 90); assert.strictEqual(read("1,8,2,100,3,50").objects[0].rot, 0);
  assert.strictEqual(P.serializeLevel(read("1,140,2,100,3,50,131,270,132,-90")), "h;1,140,2,100,3,50,131,270,132,-90;", "written back as it was");
  const L = read("1,140,2,100,3,50,131,270,132,-90"); L.objects[0].rot = 0; assert.strictEqual(P.parseLevel(P.serializeLevel(L)).objects[0].rot, 0, "turned back by a tool: stays so"); }
{ // a two-player level (header kA10): player 2 has a button of his own, and starts turned against player 1 as in any dual (GRIEF 149992717, 22344; GDLM_TWOSTART), alike only while an options trigger has unlinked them (sky highway 150404577, 529; GDLM_TWOPLAYER)
  const P = require("../lib/gd.js"), L = h => { const l = P.parseLevel(h + ";1,2899,2,40,3,300,160,1;1,13,2,45,3,45;1,286,2,200,3,45;1,1,2,3000,3,15;"); return GD.playWorld(GD.makeWorld(l.objects, h)); };
  const at = (h, alone) => { const w = L(h); w.alone2 = alone; const r = GD.run(w, [{ tick: 200, type: "press" }, { tick: 260, type: "release" }]), i = r.path.findIndex(s => s.p2); assert(i > 0 && i < 200, "dual starts before the press"); return r.path[235]; };
  const plain = P.parseLevel("kA4,0,kA10,1;1,13,2,45,3,45;1,286,2,200,3,45;1,1,2,3000,3,15;").objects, turn = GD.run(GD.playWorld(GD.makeWorld(plain, "kA4,0,kA10,1")), []).path.find(s => s.p2);
  assert.deepEqual([turn.grav, turn.p2.grav], [1, -1], "a plain dual portal turns player 2");
  { // a button held from before the dual counts for player 2 from its next press only (GRIEF, 22344-22428; GDLM_BTNLATE)
    const p = GD.run(GD.playWorld(GD.makeWorld(P.parseLevel("kA4,0,kA10,1;1,660,2,45,3,45;1,286,2,200,3,105;1,1,2,3000,3,15;").objects, "kA4,0,kA10,1")), [{ tick: 125, type: "press" }, { tick: 190, type: "release" }, { tick: 200, type: "press" }]).path, i = p.findIndex(s => s.p2);
    assert(i > 126 && i < 180, "the dual starts while the button is down: " + i); assert(p[i + 5].vy > 0 && p[i + 5].p2.vy > 0, "player 1 held: up; player 2, turned, as let go: up too");
    assert(p[204].vy * p[204].p2.vy < 0, "both pressed after it: each its own way"); }
  const one = at("kA4,0,kA10,0"), two = at("kA4,0,kA10,1"), alone = at("kA4,0,kA10,1", true);
  assert.strictEqual(one.p2.grav, 1); assert.strictEqual(two.p2.grav, 1); assert(Math.abs(two.p2.y - two.y) < 1e-6, "both buttons: both alike"); assert(alone.y > alone.p2.y, "player 1's button lifts only him"); }
{ // an upright spider in free mode (key 111) with nothing above it goes 3000 up (BIZARRO 152602754, 8029: 1183.5 -> 4170; GDLM_SPIDERFAR)
  const p = run([o(1331, 150, 45, { 111: "1" })], tap(200)).path, i = p.findIndex((s, k) => k && s.y - p[k - 1].y > 1000);
  assert(i > 0, "it teleports up"); near(p[i].y - p[i - 1].y, 3000 - 13.5, 1.5, "3000 less half of it"); }
{ // a cube walking into the tall side of a falling slope, 15 under its top, dies as its small box meets it (Vertical Collab 2 152895958, 9905; GDLM_SLOPESIDE)
  const objs = [o(1744, 600, 0, {}, { flipX: true })], b = GD.makeWorld(objs, {}).items.find(q => q.kind === "slope"); assert(b.up < 0 && Math.abs(b.y1 - 15) < 1e-6, "falls, top at 15");
  const r = run(objs), s = r.path[r.path.length - 1]; assert(s.dead && s.why === "slope", "dies there: " + s.why); near(s.x, b.x0 - 4.5, 1.5, "at its side"); }
{ // a rising ship is put on the line of a hanging slope that falls ahead of it as its box reaches the slope, before its own point does (Chaos #3 26897899, 3324; GDLM_SHIPFOREUP)
  const go = L => run([o(13, 60, 45), ...L], [{ tick: 100, type: "press" }, { tick: 190, type: "release" }]).path, s = go([])[205], x0 = s.x + 14.5, y1 = s.y + 15 * Math.hypot(1, 0.5) - 0.3 - (x0 - s.x) * 0.5;
  assert(s.mode === "ship" && s.vy > 5, "rising"); const p = go([o(666, x0 + 30, y1 - 15, {}, { rot: 180, flipX: true })])[205];
  near(p.y, s.y - 0.3, 0.01, "on the line drawn on before the slope"); near(p.vy, -2, 1e-6, "let go: down at 2"); }
{ // a move trigger takes a speed portal up and down, not sideways; the mode portal goes with the group (BIRTHDAY 152554545, 6205; GDLM_SPEEDX)
  const at = (id, dx, dy) => { const p = run([o(901, 30, 300, { 51: "5", 28: String(dx), 29: String(dy), 10: "0.1", 30: "0" }), o(id, 400, 45, { 57: "5" })]).path; const i = p.findIndex((s, k) => k && (id === 13 ? s.mode === "ship" : s.x - p[k - 1].x > 1.4)); return i < 0 ? null : p[i].x; };
  near(at(202, 40, 0), at(202, 0, 0), 1e-6, "taken where it was"); assert(at(13, 40, 0) > at(13, 0, 0) + 30, "the mode portal has gone 40 on"); assert.strictEqual(at(202, 0, 120), null, "up it goes, out of reach"); }
{ // linked objects (108) under an area move: all by the leftmost marked one's distance (group parent 34 or area parent 279), unmarked each by its own (Artificial level 139168426, 7913; GDLM_AREAMARK)
  const dies = mark => { const m = mark ? { 34: "1" } : {}, r = run([o(3006, 15, 300, { 51: "9", 222: "300", 239: "-60", 241: "1", 243: "2", 242: "1", 262: "1", 263: "1", 264: "1", 283: "1", 538: "-1" }), o(8, 200, 400, { 57: "9", 108: "4", ...m }), o(8, 900, 90, { 57: "9", 108: "4", ...m })]); return r.path[r.path.length - 1].dead; };
  assert.strictEqual(dies(false), true, "each by its own: the spike comes down on him"); assert.strictEqual(dies(true), false, "by the far one's distance: it stays up"); }
{ // a UFO on a rising slope that a trigger lifts is put on the peak and thrown as its box's front passes it; on a slope standing still it rides on (snow 137210453, 7733; GDLM_UFOPEAK)
  const go = lift => run([o(901, 240, 400, { 51: "5", 28: "0", 29: String(lift), 10: "3", 30: "0" }), o(111, 60, 45), o(289, 315, 15, { 57: "5" }), o(289, 345, 15, { 57: "5" }, { flipX: true })]).path;
  const p = go(20), i = p.findIndex(s => s.x + 15 > 330); assert(p[i].y - p[i - 1].y > 8, "put on the peak"); near(p[i].vy, 3.934, 0.001, "the slope's launch after 17 ticks"); const q = go(0); assert(q[i].onSlope && q[i].vy === 0, "still: rides on"); }
{ // a block that sets a rising UFO higher than the slope it rides: thrown with the slope's launch the tick after (snow 137210453, 7717; GDLM_UFOLIFT)
  const p = run([o(901, 240, 400, { 51: "5", 28: "0", 29: "20", 10: "3", 30: "0" }), o(111, 60, 45), ...[0, 1, 2].map(k => o(289, 255 + 30 * k, 15 + 30 * k, { 57: "5" })), o(1, 345, 73, { 57: "5" })], [{ tick: 198, type: "press" }]).path;
  assert(p[244].onSlope && p[244].y - p[243].y > 5, "set on the block"); near(p[245].vy, 3.008, 0.001, "thrown after 13 ticks"); }
{ // a spike in a size portal's cell, met after it on the same tick, meets the box he came with (Vertical Collab 2 152895958, 2109; GDLM_SIZECELL)
  const p = run([o(101, 350, 60), o(8, 338, 30)]).path, e = p[p.length - 1]; assert(e.dead && e.mini && !p[p.length - 2].mini, "turned mini and dead on one tick"); }
{ // an upside-down ball that meets a floor slope from the side, its middle under the flat underside, is held under it as under a block (Spectral Mansion 151331147, 15420; GDLM_HEADUNDER)
  const B = [o(47, 60, 45), o(11, 200, 45)], s = run(B).path.find(s => s.grav === -1 && s.y > 120), x0 = s.x + 14.5, y0 = s.y + 10;
  const p = run([...B, o(289, x0 + 15, y0 + 15)]).path[s.tick]; near(p.y, y0 - 15, 0.01, "15 under it"); assert.strictEqual(p.vy, 0, "stopped"); }
{ // a spawn loop goes on as long as the level: no count at which it stops (BIRTHDAY 152554545, 9185; GDLM_LOOPCAP)
  const m = { 62: "1", 87: "1" }, p = run([o(1268, 15, 300, { 51: "7", 63: "0" }), o(1268, 60, 300, { 51: "7", 63: "0.1", 57: "7", ...m }), o(901, 60, 330, { 51: "5", 28: "3", 29: "0", 10: "0.05", 30: "0", 57: "7", ...m }), o(1, 600, 600, { 57: "5" })]).path;
  const n = Math.max(...Object.values(p[p.length - 1].nfire)); assert(n > 90, "laps to the end: " + n); }
{ // a ship riding a falling ceiling slope is set under the flat block at its low end as soon as his front reaches it, while a trigger moves the two; standing still, the slope takes him on (Artificial level 139168426, 8589; GDLM_CEILFLAT)
  const lay = dy => [o(13, 60, 45), o(901, 30, 400, { 51: "7", 28: "0", 29: String(dy), 10: "3", 30: "0" }), o(1338, 300, 210, { 6: "270", 57: "7" }, { rot: 270 }), ...[330, 360].map(x => o(468, x, 195.75, { 57: "7" }))];
  const hold = [{ tick: 70, type: "press" }, { tick: 600, type: "release" }], drop = dy => { const p = run(lay(dy), hold).path; return Math.max(...p.slice(1).map((s, k) => p[k].cslXe !== undefined ? p[k].y - s.y : 0)); };
  assert(drop(-15) > 7, "moving: put under the block at once, " + drop(-15)); assert(drop(0) < 4, "still: down the slope, " + drop(0)); }
{ // a cube jumping up past the foot of a rising slope is lifted onto the line carried on past it, his speed kept, once his middle is over the foot (Vertical Collab 2 152895958, 9346; GDLM_JUMPFOOT)
  const free = run([], tap(100)).path, s = free[free.findIndex(s => s.vy > 5) + 10], x0 = s.x + 8, y0 = s.y - 1, p = run([o(1338, x0 + 15, y0 + 15)], tap(100)).path[s.tick];
  near(p.y, y0 - 8 + 15 * Math.SQRT2, 0.01, "on the line"); near(p.vy, s.vy, 0.001, "speed kept"); }
{ // an upside-down ball flying up past the foot of a slope of thorns dies there, a plain slope lifts it (Spectral Mansion 151331147, 15420; GDLM_THORNHEAD)
  const B = [o(47, 60, 45), o(11, 200, 45)], s = run(B).path.find(s => s.grav === -1 && s.y > 120), go = id => run([...B, o(id, s.x + 13 + 30, s.y - 3 + 15)]).path;
  assert(go(1339).length > s.tick + 5, "plain: lives"); const p = go(1718), e = p[p.length - 1]; assert(e.dead && e.tick <= s.tick + 1, "thorns: dead at " + e.tick + ", met at " + s.tick); }
{ // a pad before the size portal in the level's order, met on the tick the portal makes him big, throws him as the mini; after it, as the big one (Artificial level 139168426, 9333; Chaos #3 26897899, 7681; GDLM_PADSIZE)
  const go = (...L) => { const p = run([o(101, 60, 45), ...L]).path, i = p.findIndex((s, k) => k && p[k - 1].mini && !s.mini); assert(i > 0, "grows"); return p.slice(i, i + 2).find(s => s.vy > 5); };
  const pad = o(35, 330, 2), big = o(99, 330 + 3, 45), a = go(pad, big), b = go(big, pad); assert(a && b, "both thrown"); near(a.vy / b.vy, 0.8, 0.03, "the mini's speed"); }
{ // falling past a falling slope's low end with his box still in the slope, the block under it does not hold his back edge; the block alone does (Vertical Collab 2 152895958, 12646; GDLM_PASTEND)
  const J = tap(100), free = run([], J).path, k = free.findIndex((s, i) => i > 110 && s.vy < -9.5), s = free[k], top = s.y - 15 + 0.3, bx = s.x - 15 + 1.2;   // 0.3 deep, 1.2 of him left over the block
  const blk = o(1, bx - 15, top - 15), sl = o(1339, bx + 1.8 - 30, top + 15, { 4: "1" }, { flipX: true });
  const on = run([blk], J).path[k], off = run([blk, sl], J).path[k]; near(on.y, top + 15, 0.01, "the block alone: lands"); near(off.y, s.y, 0.01, "with the slope: falls on"); }
{ // a thin upright post at a rising slope's high end is no floor for a cube falling past it: the tip has him a tick later, and his jump takes the slope's part (Time #2 32614529, 12717-12719; GDLM_POSTTIP)
  const J = tap(100), free = run([], J).path, k = free.findIndex((s, i) => i > 110 && s.vy < -9.5), s = free[k], top = s.y - 15 + 0.3, x1 = s.x - 15 + 1.8;
  const p = run([o(1339, x1 - 30, top - 15), o(468, x1 - 0.8, top - 15, { 6: "90" }, { rot: 90 })], J).path[k]; near(p.y, s.y, 0.01, "not on the post"); }
{ // a robot's jump on a slope steeper than the jump goes up along the line at the jump's own speed and leaves with that, no launch on top (Vertical Collab 2 152895958, 12222-12229; GDLM_ROBOTPIN)
  const objs = [o(745, 100, 45)]; for (let i = 0; i < 6; i++) objs.push(o(1338, 400 + 30 * i, 15 + 30 * i));
  const free = run(objs, [], "kA4,3").path, on = free.findIndex(s => s.onSlope), p = run(objs, tap(on + 5, 200), "kA4,3").path, j = p.findIndex(s => s.act === "jump"), v = p[j].vy;
  assert(j > 0 && v < 8.6, "the jump is slower than the slope climbs: " + v); near(p[j + 6].vy, v, 1e-6, "on the line at the jump's speed"); near(p[j + 6].y - p[j + 5].y, p[j + 6].x - p[j + 5].x, 0.01, "along the line");
  assert(Math.max(...p.slice(j).map(s => s.vy)) < v + 1e-6, "no launch on top"); }
{ // the slope's share of a robot's jump is 0.4 of the jump at most: 0.7 of the full jump at 3x after a long ride (Vertical Collab 2 152895958, 12222: 7.861; GDLM_ROBOTCAP)
  const objs = [o(745, 100, 45)]; for (let i = 0; i < 9; i++) objs.push(o(1338, 400 + 30 * i, 15 + 30 * i));
  const on = run(objs, [], "kA4,3").path.findIndex(s => s.onSlope), j = run(objs, tap(on + 40, 200), "kA4,3").path.find(s => s.act === "jump"); near(j.vy, 0.7 * 11.230032, 0.002, "capped"); }
{ // a spider going up a slope is put on a piece that starts before the slope's end and stands over it, once its own box meets it, and thrown the tick after; one level with the end does not
  // (139168426, 3315; 28794068, 1996; GDLM_SPIDERPOST)
  const at = over => { const p = run([o(1331, 100, 45), ...[0, 1].map(i => o(1338, 400 + 30 * i, 15 + 30 * i)), o(1, 456.5, 45 + over)], []).path, i = p.findIndex(s => s.x + 13.5 > 441.5); return p.slice(i, i + 2); };
  const set = at(0.15), past = at(0); assert(set[0].mode === "spider", "a spider"); near(set[0].y, 73.65, 0.02, "on the piece at once"); near(set[1].vy, 7.405, 0.3, "thrown the tick after"); assert(past[0].y < 65, "level with the end: on up the slope " + past[0].y); }
{ // a mini cube pinned to a 2:1 slope by its own jump goes on to the slope's very end and off it at the jump's speed (Vertical Collab 2 152895958, 15996-15998; GDLM_PINTIP)
  const objs = [o(101, 60, 45), o(1339, 415, 30, {}, { rot: 270, flipX: true }), o(1339, 445, 90, {}, { rot: 270, flipX: true })], P = run(objs).path, on = P.findIndex(s => s.onSlope && s.slopeRise > 1);
  assert(on > 0, "it rides the 2:1 slope"); const p = run(objs, tap(on + 18, 200)).path, j = p.findIndex((s, i) => i >= on + 14 && s.act === "jump"); assert(j > 0, "it jumps on the slope");
  let k = j; while (p[k + 1].y - p[k].y > 2.4) k++; assert(k > j + 3, "pinned to the line after the jump"); assert(!p.slice(j + 1, k + 6).some(s => s.act === "jump" || s.vy === 0), "no landing at the tip"); }
{ // a falling spider is held at a rising slope's tip a tick and thrown off, as the ball is (139168426, 10008; GDLM_SPIDERTIP)
  const sl = o(1338, 400, 15), f = [o(1331, 100, 45), o(35, 330, 2)], free = run(f).path, i = free.findIndex((s, n) => n > 200 && s.vy < -2 && s.y < 140 && s.x > 330); assert(i > 0, "a fall to use " + i);
  const s = free[i], x1 = s.x - 3, top = s.y - 13.5 + 1.2, p = run([...f, o(1338, x1 - 15, top - 15)]).path; const k = p.findIndex((q, n) => n > i - 3 && Math.abs(q.y - top - 13.5) < 0.001 && q.vy === 0); assert(k > 0 && k < i + 3, "held at the tip " + k); assert(p[k + 1].vy > 1, "thrown the tick after " + p[k + 1].vy); }
{ // a UFO that flaps on a rising slope and gets over its top by its own step flies on at the flap's speed (snow 137210453, 7867; GDLM_UFOTOPOFF)
  const objs = [o(111, 60, 45), o(1339, 415, 30, {}, { rot: 270, flipX: true })], on = run(objs).path.findIndex(s => s.onSlope && s.slopeRise > 1); assert(on > 0, "it rides the 2:1 slope");
  const over = d => { const p = run(objs, tap(on + d)).path, j = p.findIndex((s, i) => i >= on + d - 1 && s.act === "flap"); return j > 0 ? p.slice(j, j + 9) : null; };
  let seen = 0; for (let d = 14; d < 30; d++) { const q = over(d); if (!q) continue; const e = q.findIndex((s, i) => i > 0 && !s.onSlope && q[i - 1].onSlope); if (e < 1 || !(q[e - 1].vy > 2)) continue; seen++; near(q[e].vy, q[e - 1].vy - 0.129, 0.02, "on at its own speed, tap " + d); }
  assert(seen > 0, "the flap takes it over the top"); }
{ // a flying portal with "disable grid snap" (key 370) centres its band on itself, any other takes the floor down to the grid (Vertical Collab 2 152895958, 18684; GDLM_NOGRIDSNAP)
  const band = props => { const s = run([o(747, 40, 45, { 54: "170" }), o(13, 110, 195, props)]).path.find(q => q.mode === "ship"); return [s.floorY, s.ceilY]; };
  near(band({})[0], 30, 1e-6, "down to the grid"); near(band({ 370: "1" })[0], 45, 1e-6, "centred: the floor"); near(band({ 370: "1" })[1], 345, 1e-6, "centred: the roof"); }
{ // a thin line hanging from the low point of a ceiling slope is no ceiling: a UFO flapping into it goes as if only the slope were there (Cursed #5 8660411, 14955; GDLM_HEADPOST)
  const objs = [o(111, 60, 45), o(1745, 400, 75, {}, { flipY: true })], post = o(468, 414.25, 75, {}, { rot: 90 }); let met = 0;
  for (let t = 290; t < 326; t += 2) { const ev = tap(t), a = run(objs, ev).path, b = run([...objs, post], ev).path;
    for (let i = t; i < t + 32 && a[i] && b[i] && a[i].y < 48; i++) { if (a[i].y + 15 > 60 && a[i].x > 415) met++; near(b[i].y, a[i].y, 1e-6, "tap " + t + " tick " + i); } }
  assert(met > 0, "its head goes past the low point"); }
{ // a falling UFO that meets a ceiling slope's flat top from the side is set on it from 5 under it, not from 9 (Cursed #5 8660411, 15014; GDLM_FLATREACH)
  const f = [o(747, 40, 45, { 54: "170" }), o(111, 110, 195)], p = run(f).path, i = p.findIndex((s, k) => k > 60 && s.mode === "ufo" && s.vy < -5 && s.y < 150); assert(i > 0, "it falls");
  const at = d => run([...f, o(1745, p[i].x + 15 + 0.5 + 15, p[i + 1].y - 15 + d - 15, {}, { flipX: true, flipY: true })]).path[i + 1];
  near(at(5).vy, 0, 1e-6, "5 under: on it"); near(at(5).y - p[i + 1].y, 5, 1e-6, "lifted"); assert(at(9).vy < -5, "9 under: it falls on"); }
{ // a force block over a ceiling's lower face is touched where the ship's step took its head, before the ceiling pushes it back (Artificial level 139168426, 10012; GDLM_FORCEMOVED)
  const roof = []; for (let x = 105; x < 1200; x += 30) roof.push(o(1, x, 165)); const go = f => run([o(13, 60, 45), ...roof, ...roof.map(b => o(2069, b.x, 165, { 149: f }, { rot: 180 }))], tap(100, 400)).path;
  const a = go("5"), b = go("0"), i = b.findIndex(s => s.mode === "ship" && s.y + 15 >= 150 - 1e-6 && s.vy === 0); assert(i > 0, "it meets the roof"); near(a[i].y, b[i].y, 1e-6, "the same till then"); assert(a[i + 1].vy < b[i + 1].vy - 0.5, "pushed down the tick after: " + a[i + 1].vy + " " + b[i + 1].vy); }
{ // a force block turned off the grid is met by its turned square, not by the box round it (Artificial level 139168426, 10707 and 10709; GDLM_FORCEOBB)
  const go = f => run([o(2069, 400, 65, { 128: "2", 129: "2", 149: f }, { rot: 45 })]).path, a = go("3"), b = go("0"), i = a.findIndex((s, k) => s.vy !== b[k].vy || s.y !== b[k].y);
  assert(i > 0, "it pushes"); near(400 - a[i].x, 21, 4, "from where the diamond meets the cube's corner"); }
{ // a spider pad lands the cube on the same tick on a block in the 100-unit rows round where it stood, a tick later on one further off (152688999, 4023; 151872047, 14168; GDLM_SPPADROW)
  const at = y => { const p = run([o(3005, 300, 5), ...[0, 1, 2, 3, 4].map(k => o(1, 270 + 30 * k, y)), o(1, 330, 2000)], [], "kA37,1").path, i = p.findIndex((s, k) => k && s.y - p[k - 1].y > 30); assert(i > 0, "sent off"); return p.slice(i, i + 2).map(s => s.vy); };
  assert.strictEqual(at(165)[0], 0, "one row up: at once"); assert.notStrictEqual(at(465)[0], 0, "four rows up: not yet"); }
{ // a teleport orb's target: the pad standing there throws the player on the next tick, not one later (oSiriS 147921736, 1449; GDLM_TPORBNOW)
  const p = run([o(3027, 300, 45, { 51: "7" }), o(1, 900, 255, { 57: "7" }), o(35, 900, 245)].map(q => q.id === 1 ? { ...q, id: 1329 } : q), tap(215)).path, i = p.findIndex((s, k) => k && s.y - p[k - 1].y > 100);
  assert(i > 0, "it teleports"); assert(p[i].vy > 14, "the pad throws it on that same tick: " + p[i].vy); }
{ // the turn a dash hides: 16 degrees a drawn frame, the first left out, so 4 a tick - 16 over whole frames; the ball does not roll in it and shows the same turn (29394058, 4960; GDLM_DASHFRAME, GDLM_BALLDASH)
  const cube = n => { const p = run([o(1704, 400, 45)], [{ tick: 297, type: "press" }, { tick: 297 + n, type: "release" }]).path, a = p.findIndex(s => s.dashing), b = p.findIndex((s, i) => i > a && !s.dashing); assert(a > 0 && b > a + 30, "the cube dashes"); near(p[b - 1].rot, 0, 1e-6, "drawn level"); return p[b].rot; };
  near(cube(36), 128, 0.01, "cube, 9 frames"); near(cube(64), 240, 0.01, "cube, 16 frames");
  const f = [o(47, 60, 45)], up = tap(200), q = run(f, up).path, i = q.findIndex(s => s.x > 330); assert(q[i].mode === "ball" && !q[i].grounded, "a ball in the air");
  const p = run([...f, o(1704, q[i].x + 10, q[i].y)], [...up, { tick: i, type: "press" }, { tick: i + 60, type: "release" }]).path, a = p.findIndex(s => s.dashing), b = p.findIndex((s, k) => k > a && !s.dashing);
  assert(a > 0 && b > a + 30, "the ball dashes"); near(p[b - 1].rot, 0, 1e-6, "it does not roll"); const roll = p[b + 1].rot - p[b].rot, full = (Math.abs(p[b].rot) - 2.5) % 16; assert(Math.abs(Math.abs(roll) - 2.5) < 0.01, "then its ground roll: " + roll);
  assert(Math.min(full, 16 - full) < 0.01, "whole frames of 16 degrees: " + p[b].rot); }
{ // a move made after a turn is over stays straight, one made before it is turned with the rest (Force #2 68048356, 8611: a door turned 45 degrees, then opened by (-9, 9); GDLM_TURNLEFT)
  const go = (x1, x2) => { const objs = [o(8, 1000, 300, { 57: "5" }), o(1, 980, 330, { 57: "6" }), o(1346, x1, 300, { 51: "5", 71: "6", 68: "-45", 10: "0.2", 20: "0" }), o(901, x2, 300, { 51: "5", 28: "-9", 29: "9", 10: "0.2", 30: "0" })];
    const p = run(objs).path, w = GD.makeWorld(objs, {}), at = x => { const q = GD.posedObjects(w, p.find(s => s.x > x)).find(e => e.o.id === 8); return q ? [q.o.x, q.o.y] : [1000, 300]; }; return [at(390), at(600)]; };
  const [a, b] = go(100, 400); near(b[0] - a[0], -9, 1e-6, "after the turn: straight, x"); near(b[1] - a[1], 9, 1e-6, "y");
  const c = go(400, 100)[1]; near(c[0] - a[0], -9 * Math.SQRT2, 1e-6, "before it: turned with the rest, x"); near(c[1] - a[1], 0, 1e-6, "y"); }
{ // a UFO takes 0.58 of a force block's push, and is not cut to its speed limit by it (apokalipszis 143490003, 12462-12478; GDLM_FORCEUFO2)
  const go = f => run([o(111, 60, 45), o(2069, 330, 45, { 128: "14", 129: "30", 149: f })]).path, a = go("2.569"), b = go("0"), i = a.findIndex((s, k) => k > 60 && s.mode === "ufo" && !s.grounded && s.vy !== b[k].vy);
  assert(i > 0, "the push is felt"); const top = Math.max(...a.map(s => s.mode === "ufo" ? s.vy : 0)); let n = 0;
  for (let k = i + 2; k < a.length && a[k].mode === "ufo" && a[k].vy > a[k - 1].vy && a[k].x < 500; k++) { const d = +(a[k].vy - a[k - 1].vy).toFixed(3); assert([0.206, 0.249].some(v => Math.abs(d - v) < 0.0015), "0.335 less its own fall, tick " + k + ": " + d); n++; }
  assert(n > 20, "for a while: " + n); assert(top > 8.4, "past its limit: " + top); }
{ // a falling swing meets a steep falling ceiling slope on GD's line, 15 / cos under it, not when its box's corner is over it (apokalipszis 143490003, 15359-15363; GDLM_SWINGDOWN)
  const f = [o(747, 40, 45, { 54: "270" }), o(1933, 110, 285)], free = run(f).path, i = free.findIndex((s, k) => k > 60 && s.mode === "swing" && s.vy < -2.5); assert(i > 0, "a falling swing");
  const x0 = free[i].x + 15 - 0.5, top = free[i + 4].y + 15 * Math.sqrt(5) + 2 * (free[i + 4].x - x0) + 0.3, p = run([...f, o(1744, x0 + 15, top - 30, {}, { rot: -90 })]).path;
  const line = s => top - 2 * (s.x - x0) - 15 * Math.sqrt(5), k = p.findIndex((s, j) => j >= i && Math.abs(s.y - free[j].y) > 1e-6); assert(k > 0, "the slope is met");
  assert(free[k].y > line(free[k]) && free[k - 1].y <= line(free[k - 1]) + 0.01, "only past the line, tick " + (k - i)); near(p[k].y, line(p[k]), 0.01, "set on it"); }
{ // what a rotate trigger turns is met where the turn is by then, with no lag of two ticks (Acid #2 127028328, 961; 68048356, 3262; 63521554, 5204; GDLM_ROTNOW)
  const w = GD.makeWorld([o(1346, 30, 300, { 51: "5", 71: "6", 68: "90", 10: "1", 30: "0" }), o(1, 400, 45, { 57: "6" }), o(8, 500, 45, { 57: "5" }), o(1, 9000, 15)], {}), r = GD.run(w, [], { maxTicks: 200 }).path;
  const q = w.dyn.find(b => b.o.id === 8), at = t => GD.poseOf(w, r[t], q.o, q.groups, q.rots, new GD.PoseCache(new Map())), i = r.findIndex((s, k) => k < 200 && Math.abs(at(k)[1] - 45) > 1e-6);
  const f = Math.min(...Object.values(r[i].fired)); assert.strictEqual(i - f, 1, "it has turned one tick after it fired, not three: " + (i - f));
  near(Math.abs(at(f + 24)[1] - 45), 100 * Math.sin(9 * Math.PI / 180), 0.01, "a tenth of the turn after a tenth of the time"); }
{ // a rotate or scale trigger saved without a duration acts at once, and the upright orb it turns is met by its turned box: a corner's worth later than by the box around it
  // (Acid #2 127028328, 2269 and 2325: an orb at 5 degrees, never between; GDLM_NODUR, GDLM_ORBSPUN)
  const w = GD.makeWorld([o(1346, 30, 300, { 51: "5", 68: "5" }), o(141, 500, 95, { 57: "5" }), o(1, 9000, 15)], {}), r = GD.run(w, [], { maxTicks: 60 }).path, q = w.dyn.find(b => b.o.id === 141);
  const turn = t => Math.round(GD.poseOf(w, r[t], q.o, q.groups, q.rots, new GD.PoseCache(new Map()))[2] * 100) / 100, seen = new Set(r.map((s, t) => turn(t)));
  assert.deepStrictEqual([...seen].map(Math.abs).sort(), [0, 5], "it stands at 0, then at 5: " + [...seen]); }
{ // a spike met on the very tick of a spider's press kills it where it stood, the teleport comes too late; pressed a tick sooner it is away (Crimson Planet 45866767, 10244; GDLM_SPIKEFIRST)
  const roof = []; for (let x = 315; x < 1500; x += 30) roof.push(o(1, x, 195)); const L = sp => [o(1331, 150, 45), ...roof, ...(sp ? [o(8, 600, 15)] : [])], play = (sp, ev) => GD.run(GD.makeWorld([...L(sp), end], {}), ev, { asGame: true });
  const T = play(true, []).path.length - 1; assert(play(true, []).why === "spike", "untouched it dies on the spike");
  const go = t => play(true, tap(t)).path; assert.strictEqual(go(T).length - 1, T, "pressed on that tick: dead there"); assert(go(T - 1).length - 1 > T + 20, "a tick sooner: on the roof"); }
{ // the solo portal's box is 90 high, as the dual portal's (Athanatos 75455747, 13338: a wave 6.71 over the 86; a mini one 4.28 over it, 6939821, 12649; GDLM_SOLO90)
  for (const id of [286, 287]) { const b = GD.makeWorld([o(id, 300, 100), end], {}).items.find(q => q.o.id === id); assert.deepStrictEqual([b.x1 - b.x0, b.y1 - b.y0], [41, 90], "portal " + id); } }
{ // a spider that walks off its block on the tick of the press is in the air by then: no teleport; pressed a tick sooner it is on the roof (Crimson Planet 45866767, 10264; GDLM_SPEDGE)
  const L = [o(747, 30, 15, { 54: "120" }), o(1331, 60, 135)]; for (let x = 75; x < 1500; x += 30) { L.push(o(1, x, 345)); if (x < 600) L.push(o(1, x, 90)); }   // the right way up on a floor which ends at 600; a roof over it
  const play = ev => GD.run(GD.makeWorld([...L, end], {}), ev, { asGame: true, maxTicks: 900 }).path, T = play([]).findIndex((s, k) => k > 200 && s.mode === "spider" && !s.grounded); assert(T > 300, "it walks off: " + T);
  const up = t => { const p = play(tap(t)); return p[Math.min(p.length - 1, t + 3)].grav === -1; }; assert(up(T - 1), "a tick sooner: teleported"); assert(!up(T), "on that tick: falls on"); }
{ // a count trigger (1611) switches its group off when the item reaches the count, not before (Crimson Planet 45866767: 44 small coins, 42 open the wall; GDLM_COUNTTRIG)
  const go = n => { const L = [o(1611, 15, 525, { 51: "7", 77: "2", 80: "1" }), o(1, 900, 15, { 57: "7" })]; for (let i = 0; i < n; i++) L.push(o(1614, 200 + 100 * i, 15, { 79: "1", 80: "1" })); return run(L); };
  assert(go(1).dead, "one coin: the wall stands"); assert(!go(2).dead, "two: it is gone"); }
{ // across a teleport a ship turns towards the way it came, nearly straight up: 3.75 % of it, as on any tick (Avernus 89496627, 11908 on; GDLM_TPTURN)
  const p = run([o(13, 150, 45), o(747, 420, 45, { 54: "150" })]).path, i = p.findIndex((s, k) => k && s.y - p[k - 1].y > 100), a = p[i - 1], b = p[i]; assert(i > 0, "teleported");
  near(b.rot, a.rot + (-Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI - a.rot) * 0.0375, 0.01, "the turn on that tick"); }
{ // a touch trigger (1595) that a stop trigger stopped switches nothing any more (Project Muse 31912642, its hold notes; GDLM_TOUCHSTOP)
  const w = GD.makeWorld([o(1595, 60, 400, { 51: "5", 57: "8", 81: "1" }), o(1616, 200, 400, { 51: "8" }), o(1, 1500, 15, { 57: "5" }), end], {}), s = GD.startState(w), isOff = () => !!(s.off && s.off["5"]);
  const tap = () => { GD.step(w, s, { press: true, held: true }); const r = isOff(); GD.step(w, s, { press: false, held: false }); return [r, isOff()]; }, to = x => { while (s.x < x) GD.step(w, s, { press: false, held: false }); };
  to(100); assert.deepStrictEqual(tap(), [true, false], "held: off, let go: on"); to(260); assert.deepStrictEqual(tap(), [false, false], "stopped: nothing"); }
{ // a touch trigger (1595) in hold mode whose group holds a pickup counts one per tap, a count trigger then opens the wall (Thinking Space II 119544028: six taps; GDLM_PRESSSPAWN)
  const L = [o(1595, 60, 400, { 51: "5", 81: "1" }), o(1817, 60, -45, { 57: "5", 62: "1", 77: "1", 80: "9", 87: "1", 449: "1" }), o(1611, 75, 400, { 51: "7", 77: "3", 80: "9" }), o(1, 1500, 15, { 57: "7" })];
  const go = n => run(L, Array.from({ length: n }, (_, i) => tap(100 + 120 * i, 20)).flat()); assert(go(2).dead, "two taps: the wall stands"); assert(!go(3).dead, "three: it is gone"); }
{ // a switch (1049) that a touch trigger's press sets off works in the tick of the press (Gauntlet of Water #3 81764520, 15652; GDLM_PRESSNOW)
  const spikes = Array.from({ length: 14 }, (_, i) => o(8, 150 + 30 * i, 15, { 57: "7" })), L = [o(1049, 30, 400, { 51: "7" }), o(1595, 60, 400, { 51: "5", 82: "1" }), o(1049, 60, 430, { 51: "7", 56: "1", 57: "5", 62: "1" }), ...spikes];
  const r = run(L, tap(200, 20)); assert(r.dead, "the press puts the spikes there"); assert.strictEqual(r.path.length, 202, "in its own tick: " + r.path.length); assert(!run(L, []).dead, "no press, no spikes"); }
{ // with kA40 on a fresh press on a toggle orb is still there for an orb met later while it is held (Cougar Ambush 145226559, 12904-12913; GDLM_FRESHKEEP)
  const L = [o(1594, 200, 60, { 51: "9" }), o(36, 245, 60)], go = kA40 => run(L, [...tap(110, 20), ...tap(150, 100)], "kA4,0,kA40," + kA40).path.map(s => s.act).filter(a => /orb/.test(a || ""));
  assert.deepStrictEqual(go("1"), ["toggle orb", "yellow orb"]); assert.deepStrictEqual(go("0"), ["toggle orb"], "with kA40 off it is spent"); }
{ // an upside-down ball sliding down a ceiling slope onto a thin line at its end is squeezed there, by no object (SAMMAN 152688999, 5713; GDLM_LINESQUASH)
  const go = line => { const w = GD.makeWorld([o(1744, 285, 300, {}, { rot: 90, flipX: true, flipY: true }), ...(line ? [o(1202, 315, 271.5), o(1202, 345, 271.5)] : []), end], {}), s = Object.assign(GD.startState(w), { x: 256, y: 324.3, mode: "ball", grav: -1, grounded: true, wasG: true, cslXe: 300, cslY0: 270, cslRise: 2 });
    for (let i = 0; i < 60 && !s.dead; i++) GD.step(w, s, { press: false, held: false }); return s; };
  assert(/squeezed/.test(go(true).why), "with the line: " + go(true).why + " " + go(true).x); assert(!/squeezed/.test(go(false).why), "without it it goes on"); }
{ // an upside-down ball that comes up from the air into a gap just its own height is squeezed; in a gap 3 higher, or between blocks on the grid, it rolls on (lost in a dream 146197533, 1387; GDLM_BALLSQUEEZE)
  const go = (low, up = 0.022) => { const w = GD.makeWorld([o(1, 330, 300 + up), o(1, 330, 240 + up - low), end], {}), s = Object.assign(GD.startState(w), { x: 300.4, y: 277, vy: 6.5, mode: "ball", grav: -1, grounded: false });
    for (let i = 0; i < 6 && !s.dead; i++) GD.step(w, s, { press: false, held: false }); return s.why; };
  assert.strictEqual(go(0), "squeezed"); assert.notStrictEqual(go(3), "squeezed"); assert.notStrictEqual(go(0, 0), "squeezed", "on the grid it lives"); }
{ // a mini wave made a ball meets a turned speed portal of the same cell only a tick later when its wave's upright box is not in that one's yet; deep in it, at once (Thinking Space II 119544028, 3804; GDLM_EARLYCELL)
  const go = y => { const w = GD.makeWorld([o(47, 299, 108.5, { 128: "0.25", 129: "0.25" }, { rot: -5 }), o(200, 299, y, { 128: "0.52", 129: "0.52" }, { rot: -6 }), end], {}), s = Object.assign(GD.startState(w), { x: 289.97, y: 117.7, vy: -5.77, sp: 1, mode: "wave", mini: true, grav: 1, rot: 63 });
    const at = {}; for (let t = 1; t < 9; t++) { GD.step(w, s, { press: false, held: false }); if (s.mode === "ball") at.ball = at.ball || t; if (s.sp === 0) at.slow = at.slow || t; } return at; };
  const a = go(99), b = go(108); assert(a.ball && a.slow === a.ball + 1, "a tick later: " + JSON.stringify(a)); assert(b.slow <= b.ball, "at once: " + JSON.stringify(b)); }
{ // spots of recorded plays cut down to the few objects that matter (tools/spottest.js): each tick is GD's, and is not with the rule's switch at 0
  const S = require("../tools/spottest.js"), all = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "gd_rules_spots.json"), "utf8"));
  for (const q of all) { if (process.env[q.rule] === "0") console.log("(off: " + q.rule + ")"); const at = S.off(GD, q); assert.strictEqual(at, null, `${q.rule}, ${q.play}: not as GD at tick ${at}`); }
  // a wave past a 45-degree peak dies up to 8.07 over the falling line, higher it lives (GRIEF 149992717, 582 and 581; GDLM_PEAKCUT)
  const wp = all.find(q => q.rule === "GDLM_WAVEPEAK"), up = dy => S.off(GD, { ...wp, state: { ...wp.state, y: wp.state.y + dy }, want: wp.want.map(([t, y]) => [t, y + dy]) });   // 7.61 over it as played
  assert.strictEqual(up(0.45), null, "8.06 over the line: dead"); assert.notStrictEqual(up(0.48), null, "8.09 over it: alive");
  assert(all.length >= 145, "all spots there: " + all.length); }
{ // over the peak of two 45-degree thorn slopes a falling cube dies once it is 1.5 into the far face and over 1.06 deep (GRIEF 149992717, 11321-11322, 11551-11552; GDLM_SPIKY45)
  const w = GD.makeWorld([o(363, 285, 115), o(363, 315, 115, {}, { rot: 90 }), end], {});
  const at = (x, y) => { const s = Object.assign(GD.startState(w), { x, y, vy: -4.014, mode: "cube", grounded: false }); GD.step(w, s, { press: false, held: false }); const u = y - 0.951; return { dead: s.dead, deep: 130 - (u - 15), over: u - (130 - (s.x - 300)) }; };   // u: where the fall takes him, before the peak sets him on top
  let alive = 0, dead = 99; for (let y = 146; y > 142; y -= 0.02) { const r = at(311.6, y); if (r.over < 27.7 && r.deep > 0) { if (r.dead) dead = Math.min(dead, r.deep); else alive = Math.max(alive, r.deep); } }
  assert(dead >= 1.06 && dead <= 1.24, "dead from " + dead); assert(alive < dead + 0.05, "alive down to " + alive); }
{ // a mini wave falling along a 2:1 thorn slope: dead 11.74 over its line, alive at 12.44 (GRIEF 149992717, 12256, 8335; GDLM_SPIKYMINI). Two pink orbs met on one tick: the earlier in the
  // level is spent, not the left one (11496; GDLM_ORBWALK)
  const w = GD.makeWorld([o(1718, 315, 130, {}, { rot: 90 }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(b.rise > 1.9 && !b.ceil && b.up < 0, "a 2:1 slope that falls: " + b.rise + " " + b.up);
  const at = over => { const x = b.x0 + 6, s = Object.assign(GD.startState(w), { x: x - 1.298, vy: -5.193, mode: "wave", mini: true, grounded: false }); s.y = b.y1 - 2 * (s.x - b.x0) + over; for (let k = 0; k < 4 && !s.dead; k++) GD.step(w, s, { press: false, held: false }); return s.dead; };
  assert(at(11.74), "dead at 11.74"); assert(!at(12.44), "alive at 12.44");
  const v = GD.makeWorld([o(141, 230, 15), o(141, 205, 15), end], {}), s = Object.assign(GD.startState(v), { x: 217, y: 49, vy: -8, mode: "cube", grounded: false }), r = v.items.filter(q => q.kind === "orb");
  GD.step(v, s, { press: false, held: false }); GD.step(v, s, { press: true, held: true }); assert(/pink/.test(s.act), "an orb taken"); const u = r.find(q => s.used.includes(q.i)); assert(u && u.x0 > 205, "the right one, first in the list"); }
{ // a wave that turns ship with its new box in a block is set on that block the same tick (GRIEF 149992717, 13566; GDLM_WAVESHIP)
  const w = GD.makeWorld([o(1, 315, 15), o(1, 345, 15), o(13, 345, 60), end], {}), s = Object.assign(GD.startState(w), { x: 326, y: 38, vy: -5.193, mode: "wave", grounded: false });
  for (let k = 0; k < 4 && s.mode === "wave"; k++) GD.step(w, s, { press: false, held: false });
  assert.strictEqual(s.mode, "ship"); assert(Math.abs(s.y - 45) < 0.01, "on the block at once: " + s.y); }
{ // ... and dies that tick with the box in a thorn slope's solid half on its feet's side, not on its head's side nor in the slope's empty half (GRIEF, 13566 dead, 1119 alive; GDLM_SHIPTHORN)
  const dead = (grav, x) => { const w = GD.makeWorld([o(1718, x, 60, {}, { rot: 90 }), o(13, 345, 100), end], {}), s = Object.assign(GD.startState(w), { x: 326, y: 98, vy: 0.01, grav, mode: "wave", grounded: false });
    for (let k = 0; k < 4 && s.mode === "wave"; k++) GD.step(w, s, { press: false, held: false }); assert.strictEqual(s.mode, "ship"); return s.dead; };
  assert(dead(1, 325), "in the solid half"); assert(!dead(1, 315), "in the empty half"); assert(!dead(-1, 325), "on the head's side"); }
{ // a ship that rises slower than the slope, past a floor peak and two units under it, is held on the peak, then thrown (Power #5 76421638, 12761; GDLM_SHIPTIPUP)
  const w = GD.makeWorld([o(1338, 480, 15), end], {}), s = Object.assign(GD.startState(w), { x: 489, y: 42.6, vy: 0.46, mode: "ship", grounded: false }); GD.step(w, s, { press: false, held: false });
  assert(Math.abs(s.y - 45) < 0.01 && s.vy === 0, "on the peak: " + s.y + " " + s.vy); GD.step(w, s, { press: false, held: false }); GD.step(w, s, { press: false, held: false }); assert(s.vy > 1.5, "thrown: " + s.vy); }
{ // an upside-down UFO under a ceiling slope that climbs away: put on it from under a unit short, kept on it (Power #5 76421638, 7408-7421; GDLM_UDUFO)
  const w = GD.makeWorld([o(1338, 480, 200, {}, { rot: 180, flipX: false, flipY: false }), end], {}), b = w.items.find(q => q.kind === "slope"); 
  assert(b.ceil && b.down < 0, "a ceiling that climbs away"); const s = Object.assign(GD.startState(w), { x: 476, grav: -1, vy: 6.4, mode: "ufo", grounded: false }), line = x => b.y0 + (x + 15 * Math.tan(Math.PI / 8) * -1 - b.x0) - 15; s.y = line(s.x + 1.298) - 1.44 - 0.6;
  GD.step(w, s, { press: false, held: false }); assert(s.vy === 0 && Math.abs(s.y - line(s.x)) < 0.05, "on it: " + s.y + " " + line(s.x)); for (let k = 0; k < 4; k++) GD.step(w, s, { press: false, held: false }); assert(Math.abs(s.y - line(s.x)) < 0.05, "still on it: " + (s.y - line(s.x))); }
{ // an upside-down ship's feet on the tip of a thorn slope above: alive half a unit deep and not set on it, dead a unit deep (GRIEF 149992717, 13871-13872; GDLM_THORNTIP)
  const w = GD.makeWorld([o(1717, 480, 200, {}, { rot: 270 }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(b.ceil, "a ceiling thorn");
  const s = Object.assign(GD.startState(w), { x: 494.8, y: 169.87, grav: -1, vy: 2.86, mode: "ship", grounded: false }); GD.step(w, s, { press: false, held: false }); assert(!s.dead && s.vy > 2, "half a unit: alive, not set on it: " + s.y + " " + s.vy);
  GD.step(w, s, { press: false, held: false }); assert(s.dead, "a unit deep: " + s.y); }
{ // a ship a rising platform throws when it slows down keeps that speed, over its cap of 8 (Power #5 76421638, 9396, 10820; GDLM_LIFTSHIP)
  const objs = [o(13, 60, 45), o(901, 150, 300, { 51: "5", 28: "0", 29: "150", 10: "0.2", 30: "0" })]; for (let x = 15; x < 900; x += 30) objs.push(o(1, x, -15, { 57: "5" }));
  const p = run(objs, []).path, fast = p.filter(s => s.mode === "ship" && s.y > 170 && s.vy > 9), top = Math.max(...p.map(s => s.y)); assert(fast.length > 20 && top > 200, "it flies on: " + fast.length + " ticks over the cap, up to " + top); }
{ // ... a UFO too, a mini one over its cap of 9.4 (Strange #3 99230232, 9208; GDLM_LIFTUFO)
  const objs = [o(111, 60, 45), o(101, 75, 45), o(901, 150, 300, { 51: "5", 28: "0", 29: "150", 10: "0.2", 30: "0" })]; for (let x = 15; x < 900; x += 30) objs.push(o(1, x, -15, { 57: "5" }));
  const p = run(objs, []).path, fast = p.filter((s, i) => i && s.mode === "ufo" && s.mini && s.vy > 10 && s.vy < p[i - 1].vy && p[i - 1].vy - s.vy < 0.2); assert(fast.length > 5, "it slows by its own fall only: " + fast.length); }
{ // ... and a cube takes it with him into a ship portal (Death #3 43537990, 20205-20215; GDLM_LIFTCUBE)
  const objs = [o(13, 240, 388), o(901, 150, 300, { 51: "5", 28: "0", 29: "300", 10: "0.2", 30: "0" })]; for (let x = 15; x < 900; x += 30) objs.push(o(1, x, -15, { 57: "5" }));
  const p = run(objs, []).path, i = p.findIndex(s => s.mode === "ship"); assert(i > 0 && p[i].vy > 8.3, "in over the cap: " + (i > 0 && p[i].vy)); near(p[i + 1].vy - p[i].vy, -0.103, 0.002, "slower by its own fall only"); }
{ // a spider pad that takes a spider whose button is still down (its press long spent) lets that hold turn it once more at its next real landing; with no pad it stays (CHAOTIC 151677971, 22188-22339; GDLM_PADAGAIN)
  const go = pad => { const objs = [o(1331, 60, 45)]; for (let x = 315; x < 800; x += 30) objs.push(o(1, x, 105)); for (let x = 795; x < 1800; x += 30) objs.push(o(1, x, 165));
    objs.push(pad ? o(3005, 600, 2) : o(11, 600, 45));   // the pad, or a gravity portal, takes it up from the ground
    const p = run(objs, [...tap(330), { tick: 400, type: "press" }, { tick: 1300, type: "release" }]).path, i = p.findIndex(s => s.x > 640 && s.x < 700 && s.grav === -1 && s.grounded), j = p.findIndex((s, k) => k > i && s.y > 130 && s.grounded);
    assert(i > 0 && j > i, "up, then off the ledge: " + i + " " + j); return p.slice(j, j + 4).some(s => s.act === "teleport"); };
  assert(go(true), "turned once more"); assert(!go(false), "no pad: it stays"); }
{ // a mini UFO takes 1.25 times a UFO's share of a force block (GRIEF 149992717, 20949-20974; GDLM_FORCEMINI)
  const go = mini => { const at = f => run([o(111, 60, 45), ...(mini ? [o(101, 75, 45)] : []), o(2069, 330, 45, { 128: "14", 129: "30", 149: f })]).path, a = at("20"), b = at("0"), i = a.findIndex((s, k) => k > 60 && !s.grounded && s.vy !== b[k].vy); return a[i].vy - b[i].vy; };
  near(go(true) / go(false), 1.25, 0.01, "mini against full size"); }
{ // a mini cube on a slope that grows into a ship past the slope's end is set level with the peak, its speed kept, no throw (Spooky #5 84330334, 10068; GDLM_GROWTIP)
  const w = GD.makeWorld([o(1339, 480, 200, {}, { rot: 90, flipY: true }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(!b.ceil && b.up > 0 && b.rise === 2, "a 2:1 floor slope that rises");
  const s = Object.assign(GD.startState(w), { x: b.x1 - 9.1, y: b.y1 + 1.9, vy: 3.925, mode: "ship", grounded: true, onSlope: true, slopeRise: 2, slopeI: b.i }); GD.step(w, s, { press: false, held: true });
  assert(Math.abs(s.y - b.y1 - 15) < 0.01 && s.vy > 3.9 && s.vy < 4.2, "level with the peak at its own speed: " + (s.y - b.y1) + " " + s.vy); }
{ // the tall side of a falling slope is a wall for a ship: dead as its small box meets it, 35 under the peak (Power #5 76421638, 13305; GDLM_SHIPSIDE)
  const w = GD.makeWorld([o(1339, 510, 200, {}, { flipX: true }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(!b.ceil && b.up < 0, "a floor slope that falls");
  const s = Object.assign(GD.startState(w), { x: b.x0 - 9, y: b.y1 - 20, vy: 0, mode: "ship", grounded: false }); while (!s.dead && s.x < b.x0 + 5) GD.step(w, s, { press: false, held: s.vy < 0 });
  assert(s.dead && s.x + 4.5 > b.x0 && s.x + 4.5 < b.x0 + 1.5, "dead at its side: x " + (s.x - b.x0) + " " + s.why); }
{ // an upside-down ball rolls on along a climbing ceiling slope's line past its high end, level with its top, then off at 0.9 of its climb (Force #3 110772842, 9757-9773; GDLM_UDBALLEXT)
  const w = GD.makeWorld([o(1339, 510, 300, {}, { flipX: true, flipY: true }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(b.ceil && b.down < 0, "a ceiling slope that climbs");
  const s = Object.assign(GD.startState(w), { x: b.x0 + 12, y: b.y0 - 12, vy: 3, mode: "ball", grav: -1, grounded: false }); let top = null;
  while (!s.dead && s.x < b.x1 + 60) { const g = s.grounded; GD.step(w, s, { press: false, held: false }); if (g && !s.grounded && s.x > b.x1 && top === null) top = [s.x - b.x1, s.y - b.y1, s.vy]; }
  assert(top && top[0] > 15 && Math.abs(top[1]) < 1 && top[2] > 1, "off at the top: " + top); }
{ // a mode portal met before a teleport portal on the same tick, touched only from where he was, is taken as well (GRIEF 149992717, 15607; GDLM_TPOLD)
  const w = GD.makeWorld([o(1, 315, 15), o(13, 346.6, 165), o(747, 330, 165, { 54: "-120" }), end], {}), s = Object.assign(GD.startState(w), { x: 290, y: 150, vy: 0, mode: "wave", grounded: false });
  let y0 = 150, n = 0; while (!s.dead && n++ < 60 && Math.abs(s.y - y0) < 50) { y0 = s.y; GD.step(w, s, { press: false, held: n % 2 > 0 }); }
  assert(Math.abs(s.y - y0) > 50 && s.mode === "ship", "a ship out of the teleport: " + s.mode + " " + s.y); }
{ // a mini wave at 3x slides on a D-tiled roof to the last tick its box is under it (GRIEF 149992717, 15671; GDLM_WAVEEND)
  const lv = []; for (let x = 15; x < 400; x += 30) lv.push(o(2, x, 107), o(1755, x, 107)); const w = GD.makeWorld([...lv, end], {}), s = Object.assign(GD.startState(w), { x: 300, y: 89, vy: 0, mode: "wave", mini: true, sp: 3, grounded: false }); let last = 0;
  while (!s.dead && s.x < 420) { GD.step(w, s, { press: false, held: true }); if (s.y < 89.01) last = s.x; } const x1 = lv[lv.length - 1].x + 15; assert(last > x1 + 1 && last < x1 + 3, "flat to " + (last - x1) + " past the end"); }
{ // ...and the tall side of a falling slope stops a ship 15 under the peak as well (Power #5 76421638, 13422; GDLM_SIDEDEEP)
  const w = GD.makeWorld([o(1339, 510, 200, {}, { flipX: true }), end], {}), b = w.items.find(q => q.kind === "slope"), s = Object.assign(GD.startState(w), { x: b.x0 - 6.5, y: b.y1 - 0.5, vy: 0, mode: "ship", grounded: false });
  while (!s.dead && s.x < b.x0 + 5) GD.step(w, s, { press: false, held: s.vy < 0 }); assert(s.dead && s.x < b.x0, "dead at its side: x " + (s.x - b.x0) + " " + s.why); }
{ // a 2902 whose target is its own group pushes the player all the same (Acid #3 124602136, 9158: 3.15 added; GDLM_TPSELF)
  const w = GD.makeWorld([o(2902, 330, 15, { 51: "10", 57: "10", 345: "1", 346: "3.15", 350: "1", 352: "1", 443: "1" }, { rot: -270 }), end], {}), s = Object.assign(GD.startState(w), { x: 200, y: 15 }); let v = 0;
  while (!s.dead && s.x < 400) { GD.step(w, s, { press: false, held: false }); v = Math.max(v, s.vy); } assert(v > 2.5 && v < 3.2, "pushed up: " + v); }
{ // a ship that falls off a ceiling slope by its own speed, near its low end, is thrown off it as well (Power #5 76421638, 12866; GDLM_DROPNEAR)
  const w = GD.makeWorld([o(1339, 330, 250, {}, { rot: 180, flipX: true }), end], {}), b = w.items.find(q => q.kind === "slope"), s = Object.assign(GD.startState(w), { x: b.x0 + 20, y: b.y1 - 28.5, vy: -1, mode: "ship", grounded: false }); let v = 0, on = 0;
  while (!s.dead && s.x < b.x1 + 10 && !v) { GD.step(w, s, { press: false, held: s.x < b.x0 + 38 }); if (s.cslXe) on = 1; else if (on) v = s.vy; } near(v, -3, 0.005, "off with the slope's launch"); }
{ // a dash along a block that sinks goes down with it (Magic #4 39853981, 5802-5850; GDLM_CARRYDASH)
  const w = GD.makeWorld([...Array.from({ length: 12 }, (_, i) => o(1, 60 + 30 * i, 45, { 57: "5" })), o(1704, 240, 75), o(901, 150, 300, { 51: "5", 10: "2", 28: "0", 29: "-40" }), end], {}), s = Object.assign(GD.startState(w), { x: 100, y: 75 }); let pr = false;
  while (!s.dead && s.x < 290) { const h = s.x > 222; GD.step(w, s, { press: h && !pr, held: h }); pr = h; } assert(s.dashing, "dashing"); near(s.y, 66.25, 0.4, "down with the block"); }
{ // a green orb taken by each dual player in one tick turns each once: neither turns the other where an options trigger has unlinked them, as in that level (Monday October 26th 151297066, 6420 and player 2's death at 6517; GDLM_UNLINK)
  const w = GD.makeWorld([o(286, 60, 60), o(2899, 120, 300, { 160: "1" }), o(1022, 200, 45), o(1022, 200, 205), end], {}), s = GD.startState(w); let set = false, pr = false;
  while (!s.dead && s.x < 185) { if (s.x > 170 && !set) { set = true; s.y = 60; s.vy = -3; Object.assign(s.p2, { y: 190, vy: 3, grav: -1 }); } const h = s.x > 172; GD.step(w, s, { press: h && !pr, held: h }); pr = h; }
  assert(s.grav === -1 && s.p2.grav === 1, "each turned once: " + s.grav + " " + s.p2.grav); }
{ // a wave safe on D tiles that rides or comes down over a rising slope's tip is held on it for a tick, off it the next (29416734, 19104-19107; GRIEF 149992717, 16464-16467; GDLM_WAVEDTIP)
  const w = GD.makeWorld([o(1338, 300, 100), o(1755, 300, 100), o(1755, 330, 110), o(1755, 300, 130), end], {}), b = w.items.find(q => q.kind === "slope"), s = Object.assign(GD.startState(w), { x: b.x1 - 6, y: b.y1 + 14, vy: -5.77, mode: "wave", grounded: false }); let on = 0;
  while (!s.dead && s.x < b.x1 + 8) { GD.step(w, s, { press: false, held: false }); if (Math.abs(s.y - b.y1 - 5) < 1e-6 && s.vy === 0) on++; } assert(on === 1, "held on the tip: " + on); }
{ // the play world keeps a count (1611) that calls a spawned toggle: a door that opens at a pickup is open in it too (Force #3 110772842, x 23010; GDLM_COUNTLIVE)
  const w = GD.makeWorld([o(1614, 200, 15, { 79: "1", 80: "2" }), o(1611, 60, 300, { 80: "2", 77: "1", 51: "8", 56: "1" }), o(1049, 60, 330, { 51: "9", 57: "8", 62: "1", 87: "1" }), ...[15, 45, 75, 105].map(y => o(1, 500, y, { 57: "9" })), end], {});
  const go = q => { const s = GD.startState(q); while (!s.dead && s.x < 700) GD.step(q, s, { press: false, held: false }); return s; };
  assert(!go(w).dead, "open in the whole world"); assert(!go(GD.playWorld(w)).dead, "and in the play world"); }
{ // the flat underside of a floor slope kills a cube that rises into it past the slope's high end (Power #5 76421638, 14495; GDLM_SLOPEHEAD)
  const w = GD.makeWorld([o(1743, 600, 215), end], {}), b = w.items.find(q => q.kind === "slope"); assert(!b.ceil && b.up > 0, "a floor slope that rises");
  const s = Object.assign(GD.startState(w), { x: b.x1 - 3, y: b.y0 - 6, vy: 5, mode: "cube", grounded: false }); for (let i = 0; i < 4 && !s.dead; i++) GD.step(w, s, { press: false, held: false });
  assert(s.dead && s.why === "slope", "dead under it: " + s.y); }
{ // a UFO sliding down a 2:1 ceiling slope is set under the post at its low end at once, thrown down the tick after (Death #2 43923301, 5291; GDLM_UFOPOST), and a speed portal of a later cell sees him where
  // the slope has put him (5286; GDLM_PUSHCELL)
  const w = GD.makeWorld([o(1339, 685, 180, {}, { rot: -90 }), o(468, 699.25, 165, {}, { rot: -270 }), o(1334, 715, 135), end], {}), b = w.items.find(q => q.kind === "slope"); assert(b.ceil && b.down > 0 && b.rise > 1.9, "comes down");
  const s = Object.assign(GD.startState(w), { x: 656, y: 179, vy: 5, mode: "ufo", grounded: false }); const P = []; while (!s.dead && s.x < 700) { GD.step(w, s, { press: false, held: false }); P.push({ x: s.x, y: s.y, vy: s.vy, sp: s.sp }); }
  const i = P.findIndex(q => Math.abs(q.y - 135) < 1e-6 && q.vy === 0); assert(i > 0 && P[i - 1].y - P[i].y > 6, "set under the post at once: " + (i > 0 && P[i - 1].y)); assert(P[i + 1].vy < -3, "then thrown down");
  const j = P.findIndex(q => q.sp === 4); assert(j >= 0, "fast"); assert(P[j].y - 15 < 163 && P[j].x + 15 > 680.5, "in the portal as the slope left him"); if (process.env.SHOWJ) console.log(j, P[j], P[j - 1]);
  assert(P[j - 1].y - 15 > 163 || P[j - 1].x + 15 < 680.5, "and not a tick late"); }
{ // a ship going up a 2:1 floor slope is set on the post at its far end though that is level with the slope's top (Death #2 43923301, 3904; GDLM_POSTLEVEL)
  const w = GD.makeWorld([o(1339, 585, 180, {}, { rot: -270, flipY: true }), o(468, 599.25, 195, {}, { rot: -270 }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(!b.ceil && b.up > 0 && b.rise > 1.9, "rises: " + b.up + " " + b.rise);
  const s = Object.assign(GD.startState(w), { x: 560, y: 178, vy: 3, mode: "ship", grounded: false }); let best = 0, p = s.y; while (!s.dead && s.x < 606) { GD.step(w, s, { press: false, held: true }); best = Math.max(best, s.y - p); p = s.y; if (s.y === b.y1 + 15) break; }
  assert(s.y === b.y1 + 15 && best > 7, "up at once: " + best + " " + s.y); }
{ // the random part of an area move is the same on every first attempt: Buzz Wave 152894176 in GD, 2026-12-29, group 5's own trigger and the place of its objects in the draw (GDLM_AREAVAR), about the
  // camera's centre, 115 up on low ground (camFollow). Here: two objects alike are shifted by different amounts, the same in each new world, and none without the random part
  const mk = v => GD.makeWorld([o(3006, -225, 105, { 51: "5", 222: "300", 220: "-60", 238: v, 240: v, 241: "1", 242: "1", 243: "2", 263: "1", 264: "1", 538: "-3" }), o(1, 260, 115, { 57: "5" }), o(10, 100, 400), o(1, 260, 115, { 57: "5" }), end], {});
  const at = v => { const w = mk(v), s = GD.startState(w); GD.step(w, s, { press: false, held: false }); return GD.posedObjects(w, s).map(q => [q.o.x - 260, q.o.y - 115]); };
  const a = at("12"), b = at("12"); assert(a.length === 2 && JSON.stringify(a) === JSON.stringify(b), "the same each time"); assert(Math.abs(a[0][0] - a[1][0]) + Math.abs(a[0][1] - a[1][1]) > 0.1, "each its own");
  // GD's generator by hand: object k takes draw n + 7 + (portals made twice) + k, its x and y are table entries 8 and 9 on
  const lcg = s => (Math.imul(s, 214013) + 2531011) >>> 0, V = []; let s = 0; for (let i = 0; i < 2000; i++) { s = lcg(s); V.push((s >>> 16 & 32767) / 32767 * 2 - 1); }
  s = 0; const I = []; for (let i = 0; i < 40; i++) { s = lcg(s); I.push(Math.trunc((s >>> 16 & 32767) / 32767 * 1900)); }
  const n = 5 + 1, c = [I[7 + n + 1], I[7 + n + 4]]; a.forEach((q, k) => near(q[0] / q[1], V[c[k] + 8] / V[c[k] + 9], 1e-3, "object " + k + "'s own direction"));
  assert(at("0").every(q => !q[0] && !q[1]), "and none without it"); }
{ // a ship climbing a 2:1 floor slope that a portal makes mini is thrown off it, by as much as it has ridden (Buzz Wave 152894176, 7303; GDLM_SHRINKFLOOR)
  const w = GD.makeWorld([o(1339, 585, 180, {}, { rot: -270, flipY: true }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(!b.ceil && b.up > 0 && b.rise > 1.9);
  const s = Object.assign(GD.startState(w), { x: 560, y: 178, vy: 0, mode: "ship", grounded: false }); let on = 0, was = false; for (let i = 0; i < 24 && !s.dead; i++) { GD.step(w, s, { press: false, held: false }); if (s.onSlope && ++on === 4) { s.mini = true; was = true; GD.step(w, s, { press: false, held: false }); break; } }
  assert(was && !s.onSlope && s.vy > 2, "thrown off: " + on + " " + s.vy); }
{ // a spider pad that sets a ball down in the air, its gravity the same, turns its roll about for that tick (CHAOTIC 151677971, 20597; GDLM_PADAIRSPIN)
  const w = GD.makeWorld([o(3005, 230, 517, {}, { flipY: true }), o(1, 225, 75), o(1, 255, 75), end], "kA37,1"), s = Object.assign(GD.startState(w), { x: 195, y: 503, vy: -1, mode: "ball", spin: 2.5, rot: 0, floorY: 0, ceilY: Infinity }); let was = 0, met = 0;
  while (!s.dead && s.x < 260 && !met) { was = s.rot; GD.step(w, s, { press: false, held: false }); if (s.act === "spider pad") met = s.rot - was; }
  assert(s.act === "spider pad" && s.vy === -1 && s.grav === 1, "set down in the air: " + s.y + " " + s.vy); near(met, -1.768, 0.02, "turned about"); }
{ // a time warp that waits for a spawn or a touch does nothing to a player who only passes its x (Strange #3 99230232, 16; GDLM_WARPSPAWN)
  const at = p => { const w = GD.makeWorld([o(1935, 100, 100, Object.assign({ 120: "0.5" }, p)), end], {}); return GD.run(w, []).path[200].x; }, plain = GD.run(GD.makeWorld([end], {}), []).path[200].x;
  assert(at({}) < plain - 50, "one met by x slows him"); near(at({ 62: "1" }), plain, 1e-6, "spawn triggered"); near(at({ 11: "1" }), plain, 1e-6, "touch triggered"); }
{ // a 2:1 slope of thorns kills a small flier 15.25 over his half size from its face: a mini UFO at 24.1 dead, at 24.5 alive (GRIEF 149992717, 18743; GDLM_SPIKY21)
  const w = GD.makeWorld([o(1718, 585, 180, {}, { rot: 270, flipX: true }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(!b.ceil && b.up > 0 && b.rise > 1.9);
  const at = d => { const s = Object.assign(GD.startState(w), { x: b.x0 + 14, y: b.y0 + 14 * b.rise + d, vy: 7.529, mode: "ufo", mini: true, grav: -1, grounded: false, floorY: 0, ceilY: Infinity }); s.y += 0.4; GD.step(w, s, { press: false, held: false }); return s; };
  assert(at(23.5).dead, "dead near it"); assert(!at(26.5).dead, "alive further off"); }
{ // batch eight (2026-12-29): two players, a sinking roof, stopped loops, a spider's longest reach ...
  const L = {
  STOPWAIT() { // a stop trigger on a spawn loop's group ends the wait it is in too (Project Muse 31912642; GDLM_STOPWAIT)
    const p = run([o(1268, 60, 300, { 51: "5", 63: "0" }), o(1268, 0, 400, { 51: "5", 63: "0.1", 57: "5", 62: "1", 87: "1" }), o(1817, 0, 450, { 80: "1", 77: "1", 57: "5", 62: "1", 87: "1" }), o(1616, 500, 300, { 51: "5" })]).path;
    const at = x => ((p.find(q => q.x > x) || {}).it || {})[1] || 0; assert(at(480) > 5, "the loop counts: " + at(480)); assert(at(1200) - at(520) <= 0, "and stands still after the stop: " + at(520) + " -> " + at(1200)); },
  DUALITEMS() { // points player 2 picks up count for the level (Project Muse 31912642, 877; GDLM_DUALITEMS)
    const p = run([o(286, 200, 45), o(1817, 500, 255, { 80: "1", 77: "-1000", 11: "1" })]).path, q = p.find(z => z.x > 560); assert(q && q.p2, "in dual"); assert.equal((q.it || {})[1], -1000, "player 2 at " + q.p2.y); },
  SPIDERFAR3() { // a spider goes 3000 up at most, also with a block further up (CHAOTIC 151677971, 23712: 13.5 -> 3000; GDLM_SPIDERFAR3)
    const objs = [o(1331, 100, 45, { 111: "1" })]; for (let x = 15; x < 1500; x += 30) objs.push(o(1, x, 3600));
    const p = run(objs, tap(200)).path; near(Math.max(...p.slice(200, 206).map(q => q.y)), 3001.5, 0.1, "3000 up, his box under that line"); },
  P2FRESHTP() { // player 2 starts with every portal unused: a teleport player 1 has been through takes him too (Power #1 91791295, 7128; GDLM_P2FRESHTP)
    const p = run([o(747, 178, 45, { 54: "60" }), o(286, 225, 75)]).path, i = p.findIndex(q => q.p2); assert(i > 0, "in dual"); assert(p[i].y < 104, "player 1 has been through and falls: " + p[i].y);
    const y = p.slice(i, i + 5).map(q => q.p2.y); assert(y.some((v, k) => k ? v - y[k - 1] > 3 : v - p[i].y > 6), "player 2 goes through on his own: " + p[i].y.toFixed(1) + " / " + y.map(v => v.toFixed(1))); },
  P2FRESHORB() { // ... and every orb unused, one player 1 took a moment before as well: the next press gives it to player 2 (Tartarus 59075347, 8987-8990; GDLM_P2FRESHORB)
    const p = run([o(36, 300, 40), o(286, 310, 75)], [...tap(190, 3), ...tap(205, 3), ...tap(222, 3)]).path, i = p.findIndex(q => q.p2), a = p.findIndex(q => /orb/.test(q.act || ""));
    assert(a > 0 && i > 0 && i < 222, "player 1 takes the orb, then the dual: " + a + " " + i); const L = p.slice(222, 228); assert(L.some(q => q.p2 && /orb/.test(q.p2.act || "")), "player 2 takes it too"); assert(!L.some(q => /orb/.test(q.act || "")), "player 1 not again"); },
  HEADPRESSON() { // a roof that sinks faster than he falls stays on his head (Mystery #4 56026863, 7459; GDLM_HEADPRESSON)
    const objs = [o(901, 60, 400, { 51: "7", 28: "0", 29: "-120", 10: "1.2", 30: "0" })]; for (let x = 15; x < 900; x += 30) objs.push(o(1, x, 45 + 90, { 57: "7" }), o(1859, x, 45 + 90, { 57: "7" }));
    let n = 0; for (let t = 60; t < 200; t += 4) { const p = run(objs, tap(t)).path; for (let i = t + 2; i < p.length - 1 && i < t + 80; i++) { const a = p[i - 1], b = p[i], c = p[i + 1]; if (b.vy < -1.3 && b.vy > -4 && Math.abs(b.y - a.y - (c.y - b.y)) < 1e-6 && Math.abs(b.y - a.y) > 0.3) n++; } }
    assert(n > 0, "pressed on at falling speed"); },
  FLAPCARRY() { // a UFO's flap off a block that sinks is a whole flap (Demon #4 27728679, 6170; GDLM_FLAPCARRY)
    const up = sinks => { const objs = [o(35, 60, 2), o(111, 150, 105)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" })); if (sinks) objs.push(o(901, 350, 300, { 51: "5", 28: "0", 29: "-90", 10: "1", 30: "0" }));
      const p = run(objs, tap(342)).path, i = p.findIndex((s, k) => k > 335 && s.vy > 3); assert(i > 0 && p[i].mode === "ufo", "flaps"); return [p[i].y - p[i - 1].y, p[i - 1].y - p[i - 2].y]; };
    const still = up(false), sink = up(true); near(sink[1], -0.375, 1e-3, "the block takes it down"); near(sink[0], still[0], 1e-3, "the flap goes as far as off a block that stands still"); },
  PUSHUNDER() { // a cube that jumps up against the flat underside of a slope is not put on top of it (Discord #1 89521875, 20157; GDLM_PUSHUNDER)
    let most = 0, met = 0; for (const flip of [false, true]) for (let h = 0; h < 35; h += 5) for (let t = 180; t < 230; t += 4) { const p = run([o(1338, 300, 60 + h, {}, { flipX: flip })], tap(t)).path; if (p[p.length - 1].dead) met++; for (let i = 1; i < p.length; i++) most = Math.max(most, p[i].y - p[i - 1].y); }
    assert(met > 0, "met"); assert(most < 30, "never set up onto it: " + most); },
  WAVEORBOBB() { // a wave takes an orb turned off the grid only where it meets its turned box (GRIEF 149992717, 21246: a toggle orb at -135; GDLM_WAVEORBOBB)
    const taken = rot => [430, 435, 440, 445, 450, 455, 460, 465, 470, 475, 480, 485, 490].map(T => { const p = run([o(660, 100, 45), o(1594, 600, 32, { 51: "9" }, { rot }), o(1, 1500, 900, { 57: "9" })], tap(T, 3)).path, q = p[T + 1]; return [q.x - 600, !!(p[T + 40].off && p[T + 40].off[9])]; });
    const far = L => L.filter(([d, on]) => on && Math.abs(d) > 13 && Math.abs(d) < 20).length; assert(far(taken(0)) > 0, "straight: taken 13 to 20 beside it: " + JSON.stringify(taken(0))); assert.equal(far(taken(-135)), 0, "turned: not from there"); },
  GAPSNAP() { // in a gap his own height it is the floor's block the next jump snap goes by, not the roof's (Mystery #4 56026863, 7957 -> 8049; GDLM_GAPSNAP)
    let n = 0; for (let s = 0; s < 30; s += 3) { const objs = [o(747, 75, 45, { 54: "45" })]; for (let x = 105 + s; x < 620; x += 30) { objs.push(o(1, x, 15)); if (x > 300) objs.push(o(1, x, 75), o(1859, x, 75)); }
      const last = objs[objs.length - 1].x; objs.push(o(200, last + 10, 45)); objs.push(o(1, last + 120, 45));
      const p = run(objs, [{ tick: 280, type: "press" }]).path, i = p.findIndex((q, k) => k && q.x > last + 60 && q.grounded); if (i < 2 || Math.abs(p[i].y - 75) > 1) continue; n++; near(p[i].x - p[i - 1].x, p[i - 1].x - p[i - 2].x, 1e-3, "no snap"); }
    assert(n > 3, "lands on the step: " + n); },
  DUALOWNX() { // each player has his own x: a jump snap moves only the one that lands (Power #1 91791295, 7171; 9787477, 13018; GDLM_DUALOWNX)
    let n = 0; for (let s = 0; s < 30; s += 6) for (let t = 300; t < 330; t += 5) { const objs = [o(286, 100, 45)]; for (let x = 105; x < 420; x += 30) objs.push(o(1, x, 255)); for (const d of [120, 150]) objs.push(o(1, 400 + s + d, 255 + (d === 120 ? -30 : 30)));
      const p = run(objs, tap(t)).path; const off = q => !!(q && q.p2 && q.p2.x !== undefined && Math.abs(q.p2.x - q.x) > 0.3); if (p.some((q, i) => off(q) && off(p[i + 10]) && off(p[i + 20]))) n++; } assert(n > 0, "player 2 alone is moved on: " + n); },
  RISEJOINT() { // a cube that only reaches the corner where a ramp starts on a ceiling slope's flat top is on the ramp's line (Power #5 76421638, 16099; GDLM_RISEJOINT)
    let n = 0; for (let y = 40; y < 110; y += 3) for (let X = 270; X < 300; X += 4) { const p = run([o(747, 220, 45, { 54: String(y) }), o(1338, X, 45, {}, { rot: -90 }), o(1338, X, 75)]).path;
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (b.x < X - 15 && b.x > X - 31 && b.y > a.y + 3) assert.fail("set up on the flat top: " + a.y.toFixed(1) + " -> " + b.y.toFixed(1)); if (b.x > X - 15 && b.onSlope) n++; } } assert(n > 0, "met: " + n); },
  WARPSWING() { // a time warp slows gravity, not the 0.8 a swing keeps when it turns round (Strange #3 99230232, 14593; GDLM_WARPSWING)
    const p = run([o(1933, 100, 45), o(747, 150, 45, { 54: "300" }), o(1935, 200, 300, { 120: "0.5" })], tap(180)).path, i = p.findIndex((q, k) => k > 175 && q.act === "swing"); assert(i > 0, "turns round");
    const g = Math.abs(p[i - 1].vy - p[i - 2].vy); near(Math.abs(p[i].vy), Math.abs(p[i - 1].vy) * 0.8 - g, 0.003, "0.8 of " + p[i - 1].vy + " and a tick of gravity, " + g); },
  };
  for (const k in L) L[k]();
}

{ // batch nine (2026-12-29)
  const L = {
  FREESTAY() { // a camera mode trigger that turns free flight off gives no band back (Strange #3 99230232, 16852; GDLM_FREESTAY)
    const p = run([o(1933, 100, 45), o(2925, 200, 600, { 111: "1", 36: "1" }), o(747, 260, 45, { 54: "600" }), o(2925, 400, 600, { 36: "1" })], [{ tick: 330, type: "press" }]).path;
    const i = p.findIndex(q => q.x > 400), a = p[i - 2], b = p[i + 3]; assert(a.y > 400, "up there: " + a.y); assert(Math.abs(b.y - a.y) < 30, "stays there: " + a.y + " -> " + b.y); },
  MINIDOWN() { // a mini cube carried down two steep ceiling slopes in one line after a jump, and turned upright by a blue orb there, is thrown off with the speed of its whole ride (Bloodlust 42584142, 33494; GDLM_MINIDOWN)
    const p = run([o(101, 60, 45), o(747, 160, 45, { 54: "320" }), o(11, 200, 320), o(666, 280, 390, {}, { rot: -90 }), o(666, 310, 330, {}, { rot: -90 }), o(84, 310, 300)], [{ tick: 190, type: "press" }, { tick: 216, type: "release" }, { tick: 218, type: "press" }]).path;
    const q = p.find(z => z.act === "blue orb"); assert(q, "takes the orb"); near(q.vy, -10.507, 0.01, "the launch of the whole ride"); },
  ONLINE() { // carried on along the next slope of one line he does not land on it by a rounding's worth (Bloodlust 42584142, 33479; GDLM_ONLINE)
    for (let k = 0; k < 8; k++) { const X = 1500 + (k % 4) * 0.3, Y = 389.973 + (k >> 2) * 0.123, p = run([o(101, 60, 45), o(747, X - 120, 15, { 54: "320" }), o(11, X - 80, 320), o(666, X, Y, {}, { rot: -90 }), o(666, X + 30, Y - 60, {}, { rot: -90 })], [{ tick: 1086, type: "press" }]).path;
      assert.equal(p.filter(q => q.act === "jump" && q.x > X - 80 && q.x < X + 50).length, 1, "jumps once"); } },
  };
  for (const k in L) L[k]();
}

{ // batch ten (2026-12-29)
  const L = {
  CAPNEAR() { // a cube that would reach its falling limit in the tick of a ship portal comes in at the ship's cap also when held (Bloodlust 42584142, 37078; GDLM_CAPNEAR)
    let n = 0; for (let Y = 460; Y < 500; Y += 1) { const p = run([o(747, 200, 45, { 54: "600" }), o(13, 280, Y)], [{ tick: 190, type: "press" }]).path, i = p.findIndex(q => q.mode === "ship"); if (i < 0) continue;
      const c = p[i - 1].vy; if (c < -14.6 && c > -14.784) { n++; near(p[i + 1].vy, -6.4, 0.2, "caught at once, came in at " + c); } } assert(n > 0, "met: " + n); },
  SHIPFLAT() { // a ship climbing a slope is set on the flat top of the ceiling slope beside it, thrown there, and only carried along by the next slope (Bloodlust 42584142, 30409-30419; GDLM_SHIPFLAT)
    const X = 300, Y = 130, p = run([o(202, 40, 45), o(13, 60, 45), o(101, 100, 45), o(747, X - 60, 45, { 54: "60" }), o(311, X, Y, {}, { rot: 90, flipY: true }), o(337, X, Y + 45, {}, { rot: 180 }), o(311, X + 30, Y, {}, { rot: 90, flipX: true }), o(311, X + 30, Y + 60, {}, { rot: 90, flipY: true })], [{ tick: 60, type: "press" }]).path;
    const i = p.findIndex((q, k) => k && q.x > X + 10 && q.x < X + 30 && q.y - p[k - 1].y > 4); assert(i > 0, "set on the flat top"); near(p[i].y, Y + 69, 0.01, "on it"); assert(p[i].vy > p[i - 1].vy + 0.5, "thrown: " + p[i - 1].vy + " -> " + p[i].vy);
    near(p[i + 5].vy - p[i + 4].vy, p[i + 1].vy - p[i].vy, 0.002, "and its own speed from there"); },
  WALLFIRST() { // a spider that runs into a wall on the tick of the press dies there (Mystery #4 56026863, 9096; GDLM_WALLFIRST)
    const objs = [o(1331, 60, 45), o(1, 300, 15), o(1, 300, 45), ...Array.from({ length: 12 }, (_, i) => o(1, 150 + i * 30, 255))]; const w = GD.makeWorld([...objs, end], {});
    const plain = GD.run(w, [], { asGame: true }).path, T = plain[plain.length - 1].tick; assert(plain[plain.length - 1].dead, "the wall kills");
    assert(GD.run(w, [{ tick: T, type: "press" }], { asGame: true }).path.slice(-1)[0].tick === T, "too late in that tick"); assert(GD.run(w, [{ tick: T - 1, type: "press" }], { asGame: true }).path.slice(-1)[0].tick > T + 5, "two ticks sooner saves"); },
  };
  for (const k in L) L[k]();
}

{ // in a dual each spider by himself: player 2 walks off his floor on the tick of the press and falls, player 1 teleports (Force #3 110772842, 11837, a level with the gravity bug fixed; GDLM_SPEDGE2)
  const L = [o(1331, 60, 45), o(286, 300, 180)]; for (let x = 75; x < 1500; x += 30) { if (x < 700) L.push(o(1, x, 195)); if (x > 240 && x < 600) L.push(o(1, x, 45)); }
  const go = ev => GD.run(GD.makeWorld([...L, end], "kA32,1"), [...tap(120), ...ev], { asGame: true, maxTicks: 900 }).path, p0 = go([]), i = p0.findIndex((s, k) => k > 250 && s.p2 && s.p2.grav === 1 && !s.p2.grounded && p0[k - 1].p2 && p0[k - 1].p2.grounded); assert(i > 0, "player 2 walks off");
  const T = p0[i].tick, q = go([{ tick: T, type: "press" }])[i + 1]; assert.equal(q.p2.grav, 1, "player 2 only falls"); assert.notEqual(q.grav, p0[i].grav, "player 1 is off his roof"); }

{ // rotate triggers (2026-12-29)
  const L = {
  ROTCUT() { // the turn a newer rotate trigger ends has made its last step the tick before that one starts (Fantasy #4 89465157, 5656; 91446593, 1644-1686; GDLM_ROTCUT)
    const rt = (x, deg, sec) => o(1346, x, 525, { 51: "7", 71: "8", 68: String(deg), 10: String(sec), 70: "0" });
    const go = L => GD.makeWorld([...L, o(1, 300, 15, { 57: "7" }), o(1, 200, 15, { 57: "8" }), end], {});
    const w = go([rt(30, 60, 1), rt(100, 30, 1)]), p = GD.run(w, []).path, b = w.dyn.find(d => d.o.x === 300), turn = s => GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[2];
    const s = p[p.length - 1], [f1, f2] = w.trig.list.map(t => s.fired[t.k]), q = p.find(z => z.tick === f2 + 40); assert(f2 > f1 + 20, "both fired");
    near(turn(q), 0.25 * (f2 - 1 - f1) + 0.125 * 40, 1e-6, "the first a tick short"); },
  TURNEDSLOPE() { // a slope a trigger turns keeps its steepness, only its place goes along (93878047 run17m, 17691-17742; GDLM_TURNEDSLOPE)
    const L = [o(1346, 15, 525, { 51: "7", 71: "7", 68: "10", 10: "0", 70: "0" }), o(291, 330, 15, { 57: "7" })]; const p = run(L).path, k = p.findIndex(s => s.onSlope); assert(k > 0, "on it");
    const a = p[k + 4], b = p[k + 9]; near((b.y - a.y) / (b.x - a.x), 0.5, 0.01, "2:1 as built"); near(a.y, 15 + (a.x + 3.54 - 300) / 2, 0.05, "and where it was built"); },
  };
  for (const k in L) L[k]();
}

{ // an upside-down cube flying up past the low end of a falling ceiling slope: let be until it is a unit in, then held, then thrown with that tick's step (Bloodlust 42584142, 37867-37869; GDLM_PASTTIP)
  const L = [o(11, 60, 45), o(665, 430, 300, {}, { rot: -90 }), o(475, 444.2, 300, {}, { rot: -90 })]; for (let x = 30; x < 380; x += 30) L.push(o(1, x, 255));
  const p = run(L).path, i = p.findIndex(s => s.x > 370 && s.y + 15 > 284.99); near(p[i].y + 15, 285.976, 0.01, "0.98 in: flies on"); assert(!p[i].grounded, "not held yet");
  near(p[i + 1].y + 15, 285, 0.001, "held"); near(p[i + 2].y + 15, 285.0486, 0.001, "thrown with the step"); assert(p[i + 2].vy < -2, "thrown"); }

{ // an area trigger's turn swings linked objects around their area parent, the whole piece as one (Astro 139882519, 4965-5220; GDLM_AREASWING)
  const area = o(3007, 80, 30, { 11: "1", 51: "7", 222: "450", 225: "9", 262: "1", 263: "1", 264: "1", 270: "-90", 276: "1", 538: "-1" });
  const w = GD.makeWorld([o(11, 60, 45), area, o(217, 855, 324, { 57: "7", 108: "5" }), o(3802, 900, 360, { 57: "7", 108: "5", 279: "1" }), end], {}), p = GD.run(w, [], { maxTicks: 60 }).path, s = p[p.length - 1];
  const b = w.dyn.find(d => d.o.id === 217), [x, y, turn] = GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()));
  near(turn, -90, 0.001, "a quarter turn, all of it 900 away"); near(x, 936, 0.001, "swung around the parent"); near(y, 315, 0.001, "swung around the parent"); }

{ // ... also when only the parent is in the turn's group (Force #3 110772842, 17359; GDLM_AREAPIECE)
  const area = o(3007, 80, 30, { 11: "1", 51: "7", 222: "450", 225: "9", 262: "1", 263: "1", 264: "1", 270: "-90", 276: "1", 538: "-1" });
  const w = GD.makeWorld([o(11, 60, 45), area, o(217, 855, 324, { 108: "5" }), o(3802, 900, 360, { 57: "7", 108: "5", 279: "1" }), end], {}), p = GD.run(w, [], { maxTicks: 60 }).path, s = p[p.length - 1];
  const b = w.dyn.find(d => d.o.id === 217); assert(b, "it can move"); const [x, y] = GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map())); near(x, 936, 0.001, "swung with its parent"); near(y, 315, 0.001, "swung with its parent"); }

{ // the screen's edge an area trigger goes by is 209.5 / zoom behind the player (Force #3 110772842, camera logged at 0.9 and 0.8; GDLM_EDGEZOOM)
  const at = z => { const area = o(3006, 15, 405, { 51: "7", 222: "300", 241: "1", 237: "0", 239: "300", 262: "1", 263: "1", 264: "1", 276: "1", 283: "1", 538: "-5" });
    const w = GD.makeWorld([area, ...(z ? [o(1913, 30, 300, { 371: z, 10: "0" })] : []), o(1, 700, 900, { 57: "7" }), end], {}), p = GD.run(w, []).path, s = p.find(q => q.x > 700), b = w.dyn.find(d => d.o.x === 700);
    return GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[1]; };
  near(at("0.8") - at(""), 209.5 / 0.8 - 209.5, 0.01, "the edge is further back, zoomed out"); }

{ // a check whose wait ends on the tick a pickup is touched sees it, also when the next tick gives it back (Project Muse 31912642, 6147; GDLM_WAITLAST)
  const seen = d => { const p = run([o(1268, 10, 300, { 51: "9" }), o(1268, 30, 300, { 51: "9", 63: String(d / 240) }), o(1811, 0, 900, { 51: "7", 56: "1", 57: "9", 62: "1", 77: "0", 80: "1", 87: "1", 88: "2" }), o(1049, -20, 900, { 51: "7" }),
    o(1817, 330, 15, { 11: "1", 77: "-1", 80: "1" }), o(1817, 331.2982567, 15, { 11: "1", 77: "1", 80: "1" }), o(1, 700, 900, { 57: "7" })]).path, i = p.findIndex(s => s.it && s.it[1] === -1), s = p[p.length - 1];
    assert(i > 0 && p[i + 1].it[1] === 0, "gone for one tick only"); return { i, start: p.findIndex(q => q.x >= 30), on: !!s.off && s.off[7] === false }; };
  const hit = []; for (let d = 190; d < 230; d++) { const q = seen(d); if (q.on) hit.push([d, q.i - q.start]); }
  assert.equal(hit.length, 1, "one wait ends on that tick: " + JSON.stringify(hit)); assert.equal(hit[0][0], hit[0][1] - 1, "the wait that ends on the very tick, not a tick later: " + hit[0]); }

{ // a teleport portal with "redirect force" (347) turns the speed to where its exit points: right, so nothing is left up or down (GRIEF 149992717, 28333; GDLM_TPREDIRECT)
  const out = k => { const p = run([o(747, 260, 60, { 54: "300", ...k })], tap(180)).path, i = p.findIndex(s => /teleport/.test(s.act || "")); assert(i > 0, "taken"); return p[i].vy; };
  assert(Math.abs(out({})) > 1, "without the key the speed is kept: " + out({})); near(out({ 347: "1" }), 0, 1e-6, "with it none is left"); }

{ // a mini wave a floor slope lifts into a speed portal of the next 100-unit column has the speed at once (GRIEF 149992717, 28450; GDLM_WAVEPUSH)
  const at = (X, sx) => { const L = [o(660, 40, 45), o(101, 40, 45), o(1744, sx, 15), o(1334, X, 53)]; for (let x = sx - 45; x <= sx + 45; x += 30) L.push(o(1755, x, 15)); const p = run(L).path, i = p.findIndex(s => s.sp === 4); assert(i > 0, "taken"); return p[i].y + 3; };
  near(at(305, 270), 25.27, 0.05, "next column: as soon as his box is 25 up"); near(at(295, 260), 28.32, 0.05, "the slope's own column: from where he was before the lift"); }

{ // a pad with key 117 turns the one who takes it back, from the tick after; a second one on again (Astro 139882519, 10606 and 10635; GDLM_PADREVERSE)
  const X = k => { const p = run([o(140, 200, 2, k)]).path, i = p.findIndex(s => /pad/.test(s.act || "")); assert(i > 0, "taken"); return [p[i].x - p[i - 1].x, p[i + 1].x - p[i].x, p[i + 20].x - p[i + 19].x]; };
  for (const d of X({})) near(d, 1.2983, 0.001, "a plain pad: on"); const [a, b, c] = X({ 117: "1" }); near(a, 1.2983, 0.001, "its own tick: still on"); near(b, -1.2983, 0.001, "then back"); near(c, -1.2983, 0.001, "and on so"); }

{ // a gravity trigger from before the dual is player 1's alone; one with key 200 player 2's (Astro 139882519, 10032: 0.106 and 0.129 a tick; GDLM_GRAV2)
  const fall = (...pre) => { const p = run([...pre, o(47, 60, 45), o(286, 200, 45)], [...tap(230), ...tap(330)]).path; const g = f => { const n = {}; for (let i = 180; i < p.length - 1 && i < 700; i++) { const a = f(p[i - 1]), b = f(p[i]); if (a && b && !a.grounded && !b.grounded && a.grav === b.grav) { const d = Math.abs(b.vy - a.vy).toFixed(3); n[d] = (n[d] || 0) + 1; } } return +Object.entries(n).sort((x, y) => y[1] - x[1])[0][0]; }; return [g(s => s), g(s => s.p2)]; };
  assert.deepEqual([fall(), fall(o(2066, 30, 300, { 148: "0.5" })), fall(o(2066, 230, 300, { 148: "0.5", 200: "1" })), fall(o(2066, 230, 300, { 148: "0.5", 138: "1" }))], [[0.129, 0.129], [0.065, 0.129], [0.129, 0.065], [0.065, 0.129]]); }

{ // a wave made a ball or a UFO with the new box in the block it goes up to is under it on the portal's own tick (GRIEF 149992717, 29869; 14116476; 89496627; GDLM_WAVEBALL)
  for (const [id, m] of [[47, "ball"], [111, "ufo"], [13, "ship"]]) { const roof = []; for (let x = 165; x < 700; x += 30) roof.push(o(1, x, 165));
    let n = 0; for (let X = 180; X < 230; X += 3) { const p = run([o(660, 40, 45), ...roof, o(id, X, 130)], [{ tick: 20, type: "press" }]).path, i = p.findIndex((s, k) => k && s.mode === m && p[k - 1].mode === "wave"); if (i < 0 || p[i - 1].y + 15 <= 146 || p[i - 1].y > 143) continue; n++; near(p[i].y, 135, 0.01, m + " under the block"); near(p[i].vy, 0, 1e-6, m + " stopped"); }
    assert(n > 0, m + " tried"); } }

{ // a stop trigger that pauses (580 = 1) holds a lock to the player's y (Astro 139882519, 10833; GDLM_LOCKPAUSE)
  const w = GD.makeWorld([o(901, 60, 300, { 51: "5", 28: "0", 29: "0", 10: "10", 30: "0", 59: "1", 57: "7" }), o(1616, 120, 300, { 51: "7", 580: "1" }), o(1, 900, 15, { 57: "5" }), end], {}), s = Object.assign(GD.startState(w), { x: 50, y: 400, vy: 0, grounded: false });
  const b = w.dyn.find(q => q.o.id === 1), at = () => GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[1]; let y1; for (let k = 0; k < 90 && s.x < 160; k++) { GD.step(w, s, { press: false, held: false }); if (s.x < 130) y1 = at(); }
  assert(s.y < 385, "he falls on: " + s.y); near(at(), y1, 0.3, "the block stays"); }
{ // a ball in a moving floor slope and the block of its group under it is set on the slope, not killed (Astro 139882519, 10838; GDLM_RAMPSAVES)
  // also with its middle 5 under the block's top (GDLM_RAMPDEEP); it stops there and the tick after is thrown off with the smallest launch (GDLM_RAMPPOP)
  const w = GD.makeWorld([o(901, 5000, 300, { 51: "5", 28: "30", 29: "0", 10: "1", 30: "0" }), o(1, 315, 315, { 57: "5" }), o(1743, 316.5, 323, { 57: "5" }, { flipX: true }), end], {});
  for (const [y, vy] of [[333.9, -9.6], [328.3, -15]]) { const s = Object.assign(GD.startState(w), { x: 315, y, vy, mode: "ball", grounded: false }), go = () => GD.step(w, s, { press: false, held: false });
    go(); assert(!s.dead, "alive"); assert(s.onSlope && s.y > 344, "on the slope: " + s.y); assert.strictEqual(s.vy, 0, "stopped: " + s.vy); go(); assert(!s.grounded, "off it"); near(s.vy, 7.405 * 0.4 * 0.75, 0.01, "the smallest launch of a ball"); }
  // what is locked to its height is left behind by the whole tick of the set-up (GDLM_RAMPLOCK)
  const w2 = GD.makeWorld([o(901, 5000, 300, { 51: "5", 28: "30", 29: "0", 10: "1", 30: "0" }), o(901, 300, 600, { 51: "9", 28: "0", 29: "0", 30: "0", 10: "10", 59: "1" }), o(1, 315, 315, { 57: "5" }), o(1743, 316.5, 323, { 57: "5" }, { flipX: true }), o(35, 900, 200, { 57: "9" }), end], {});
  const lk = w2.trig.lock[0].k, s = Object.assign(GD.startState(w2), { x: 315, y: 328.3, vy: -15, mode: "ball", grounded: false, lockAt: { [lk]: [315, 328.3] }, fired: { [lk]: 0 } });   // the lock is on already
  const pad = w2.dyn.find(d => d.o.id === 35), at = () => GD.poseOf(w2, s, pad.o, pad.groups, pad.rots, new GD.PoseCache(new Map()))[1];
  near(at(), 200, 0.01, "the pad"); GD.step(w2, s, { press: false, held: false }); assert(s.onSlope && s.y > 344, "caught: " + s.y); near(at(), 200, 0.01, "the pad stays"); }
{ // a ship a blue pad throws off a roof on the move is set under it, the pad's speed kept (Force #3 110772842, 19485; GDLM_ROOFPUSH)
  const w = GD.makeWorld([o(901, 60, 300, { 51: "5", 28: "0", 29: "-6", 10: "5", 30: "0" }), o(1, 315, 315, { 57: "5" }), o(67, 315, 297, { 57: "5" }, { flipY: true }), end], {}), s = Object.assign(GD.startState(w), { x: 58, y: 200, grounded: false });
  for (let k = 0; k < 40; k++) GD.step(w, s, { press: false, held: false }); const b = w.dyn.find(q => q.o.id === 1), roof = () => GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[1] - 15;
  Object.assign(s, { x: 314, y: roof() - 9, vy: 1, grav: -1, mode: "ship", mini: true, grounded: false, prev: undefined }); GD.step(w, s, { press: false, held: false }); assert(s.grav === 1 && s.vy < -2, "thrown: " + s.vy); near(s.y, roof() - 9, 0.05, "under the roof"); }
{ // a mini wave meets a turned orb with its own box of 6 x 6, turned as it flies, an upright one with 10 x 10 (Force #3, 20056; GDLM_WAVEMINIORB)
  const b = GD.makeWorld([o(1751, 300, 100, {}, { rot: 45 }), end], {}).items.find(q => q.kind === "orb"), u = GD.makeWorld([o(1751, 300, 100), end], {}).items.find(q => q.kind === "orb"), s = { mode: "wave", mini: true, vy: -9.6 }, d = g => (18 + g) * Math.SQRT2;
  assert(!GD.orbTouch(308 - d(3.9), 92, 0, s, b), "3.9 off: not taken"); assert(GD.orbTouch(308 - d(3.6), 92, 0, s, b), "3.6 off: taken"); assert(!(GD.orbTouch(300 - 22.8, 100, 0, s, u)), "upright, 4.8 off: not taken by a mini one (GDLM_MINIORBBOX)"); }

{ // an orb that follows the player's height is met where it was before the tick's step (Force #3, 20056; GDLM_ORBLAG): a wave dives beside it, the button goes down on each tick in turn, and the first one that takes it is later than for an orb level with him
  const w = GD.makeWorld([o(1814, 60, 300, { 51: "5", 57: "7", 90: "400", 10: "50" }), o(1751, 400, 200, { 57: "5" }, { rot: 45 }), end], {});
  const first = () => { for (let T = 1; T < 60; T++) { const s = Object.assign(GD.startState(w), { x: 330, y: 500, vy: -5.193, mode: "wave", mini: true, grounded: false }); s.fired = { [w.trig.list.find(t => t.kind === "pfollow").k]: 0 }; for (let k = 0; k <= T; k++) GD.step(w, s, { press: k === T, held: k === T }); if (/dash/.test(s.act || "")) return s.x; } return null; };
  const x = first(); assert(x > 373.5, "a tick later: " + x); }

{ // a touch trigger counts player 2's own button too, unless 198 names one player (GRIEF 149992717, 33830: the sixth press of either arms a hidden spike; GDLM_TOUCHP2)
  const its = (only, ev) => { const L = "kA4,0,kA10,1", w = GD.playWorld(GD.makeWorld(require("../lib/gd.js").parseLevel(L + ";1,1595,2,60,3,300,36,1,51,7,82,1" + (only ? ",198," + only : "") + ";1,1817,2,60,3,400,36,1,57,7,62,1,87,1,77,1,80,2,449,1;1,1,2,3000,3,15;").objects, L));
    const p = GD.run(w, ev, { asGame: true }).path, s = p[Math.min(400, p.length - 1)]; return (s.it && s.it[2]) || 0; }, tap = (t, p2) => [{ tick: t, type: "press", p2 }, { tick: t + 10, type: "release", p2 }], ev = [...tap(150), ...tap(250, true), ...tap(300, true)].map(e => e.p2 ? e : { tick: e.tick, type: e.type });
  assert.strictEqual(its(0, ev), 3, "both players' presses"); assert.strictEqual(its(1, ev), 1, "player 1's only"); assert.strictEqual(its(2, ev), 2, "player 2's only"); }

{ // a teleport portal (747) is no step of the player's: a block locked to his height stays (Astro 139882519, 10780; GDLM_LOCKTP)
  const w = GD.makeWorld([o(901, 60, 300, { 51: "5", 28: "0", 29: "0", 10: "10", 30: "0", 59: "1" }), o(747, 150, 320, { 54: "-200" }), o(1, 900, 15, { 57: "5" }), end], {}), s = Object.assign(GD.startState(w), { x: 50, y: 450, vy: 0, grounded: false });
  const b = w.dyn.find(q => q.o.id === 1), at = () => GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[1]; let y0 = 450, b0 = 15, jump = null;
  for (let k = 0; k < 160 && jump === null; k++) { y0 = s.y; b0 = at(); GD.step(w, s, { press: false, held: false }); if (/teleport/.test(s.act || "")) jump = [s.y - y0, at() - b0]; }
  assert(jump && jump[0] < -100, "he jumps: " + jump); assert(Math.abs(jump[1]) < 5, "the block does not: " + jump[1]); }
{ // a wave with a D block slides under a falling ceiling slope half / cos(angle) under its line, vy 0 (Force #3 110772842, 20966; GDLM_WAVECEILROUND)
  const w = GD.makeWorld([o(1339, 315, 330, {}, { rot: -90 }), o(1755, 315, 330, {}, { sx: 8, sy: 8 }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(b.ceil && b.down > 0 && b.rise > 1.9, "falls 2:1");
  const s = Object.assign(GD.startState(w), { x: b.x0 + 5, y: b.y1 - 17, vy: 5, mode: "wave", mini: true, grounded: false }); for (let k = 0; k < 4; k++) GD.step(w, s, { press: false, held: true });
  assert(!s.dead, "alive"); near(b.y1 - (s.x - b.x0) * 2 - s.y, 3 * Math.sqrt(5), 0.05, "under the line"); assert.strictEqual(s.vy, 0); }
{ // a mini swing falling under one is pushed down 9 / cos under the line, then thrown off its low end by the launch's rule (Force #3, 20988-20991; GDLM_SWINGDOWNMINI, GDLM_SWINGDOWNOFF)
  const w = GD.makeWorld([o(1339, 315, 330, {}, { rot: -90 }), end], {}), b = w.items.find(q => q.kind === "slope"), s = Object.assign(GD.startState(w), { x: b.x1 - 12, y: b.y0 + 2, vy: -2, mode: "swing", mini: true, sp: 3, grounded: false });
  GD.step(w, s, { press: false, held: false }); near(b.y1 - (s.x - b.x0) * 2 - s.y, 9 * Math.sqrt(5), 0.05, "under the line"); let v = 0; for (let k = 0; k < 6; k++) { GD.step(w, s, { press: false, held: false }); v = Math.min(v, s.vy); } assert(v < -4.7, "thrown: " + v); }
{ // a force block gives a mini swing 0.616 of its push a tick and does not cut it to its limit (Force #3, 20994-21016; GDLM_FORCESWING)
  const go = f => { const w = GD.makeWorld([o(2069, 200, 600, { 149: f, 128: "9", 129: "30" }, { sx: 9, sy: 30, flipY: true }), end], {}), s = Object.assign(GD.startState(w), { x: 180, y: 600, vy: -5, mode: "swing", mini: true, grounded: false }), v = []; for (let k = 0; k < 20; k++) { GD.step(w, s, { press: false, held: false }); v.push(s.vy); } return v; };
  const v = go("2"), u = go("0"); near((v[4] - v[3]) - (u[4] - u[3]), -0.277, 0.0015, "a tick"); assert(v[19] < -10, "past its limit: " + v[19]); }
{ // an upright swing falls to half / cos(angle) over a rising floor slope and rides it at vy 0, past a thin line at its end, and is thrown off the top (Force #3, 21017-21053; GDLM_SWINGFOOT)
  const w = GD.makeWorld([o(1338, 315, 315), o(1338, 345, 345), o(1338, 375, 375), o(475, 389.2, 375, {}, { rot: -90 }), end], {}), s = Object.assign(GD.startState(w), { x: 312, y: 335, vy: -8, mode: "swing", mini: true, grounded: false }); let rode = 0, off = 0;
  for (let k = 0; k < 120 && !s.dead && s.x < 400; k++) { GD.step(w, s, { press: false, held: false }); const d = s.y - (s.x); if (s.vy === 0 && Math.abs(d - 9 * Math.SQRT2) < 0.06) rode++; if (!off && rode && s.vy > 0) off = s.vy; } assert(rode > 30, "rides: " + rode); assert(off > 4, "thrown: " + off); }

{ // in free flight the view's centre goes 1 / (4 x easing) of the way to 2 / zoom short of the player a tick, and a lock to the camera's height (142) moves a group by its rise (Force #3 110772842, 20000-22211; GDLM_FREECAM, GDLM_CAMLOCKY)
  const w = GD.makeWorld([o(13, 60, 300, { 111: "1", 112: "1", 113: "15" }), o(901, 90, 300, { 51: "5", 28: "0", 29: "0", 10: "10", 30: "0", 142: "1", 144: "0.5" }), o(1, 2000, 15, { 57: "5" }), end], {}), s = Object.assign(GD.startState(w), { x: 40, y: 300, vy: 0, grounded: false });
  const b = w.dyn.find(q => q.o.id === 1), at = () => GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[1]; let n = 0, c0 = null, rise = 0;
  for (let k = 0; k < 300 && !s.dead; k++) { const c = s.cyv; GD.step(w, s, { press: false, held: k > 60 && k % 40 < 24 }); if (s.freeMode && s.x > 100) { if (c0 === null) { c0 = [c, at()]; } const d = s.y - c; near(s.cyv - c, (Math.abs(d) > 2 ? d - 2 * Math.sign(d) : 0) / 60, 1e-6, "a tick"); n++; rise = Math.max(rise, Math.abs(s.cyv - c0[0])); near(at() - c0[1], (s.cyv - c0[0]) / 2, 0.6, "half the camera's way"); } }
  assert(n > 100 && rise > 8, "flew " + n + ", moved " + rise); }
{ // a swing meets a turned portal with its own turned box (Force #3, 21274-21275; GDLM_SWINGLEAN)
  const go = () => { const w = GD.makeWorld([o(99, 300, 300, { 129: "2.89" }, { rot: 45, sy: 2.89 }), end], {}), s = Object.assign(GD.startState(w), { x: 226, y: 276, vy: -2.6, mode: "swing", mini: true, sp: 3, rot: 25, mode0: "swing", grounded: false }); s.floorY = 0; s.ceilY = Infinity; let t = 0; while (s.mini && t < 80 && !s.dead) { GD.step(w, s, { press: false, held: false }); t++; } return [t, s.x, s.y, s.rot]; };
  assert.strictEqual(go()[0], 5, "upright it is 4"); }

{ // a static camera (1914) holds the view at its target, so a lock to the camera's height (142) stays; and the view of a player on foot goes through a teleport with him (150599400, 9225-9353; GDLM_STATICMID, GDLM_CAMTP)
  const go = still => { const w = GD.makeWorld([...(still ? [o(1914, 10, 300, { 71: "7", 10: "0" }), o(1, 500, 435, { 57: "7" })] : []), o(747, 100, 300, { 54: "600" }), o(901, 200, 300, { 51: "5", 28: "0", 29: "0", 10: "30", 142: "1" }), o(1, 2000, 15, { 57: "5" }), end], {}), s = Object.assign(GD.startState(w), { x: 40, y: 320, vy: 0, grounded: false }), b = w.dyn.find(q => q.o.x === 2000), v = [];
    for (let k = 0; k < 160 && !s.dead; k++) { const y = s.y; GD.step(w, s, { press: false, held: false }); if (s.y - y > 200) v.push(s.y - s.cyv); } v.push(GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[1], s.cyv); return v; };
  const a = go(true), b = go(false); near(a[2], 435, 1e-6, "the still view"); near(a[1], 15, 1e-6, "its block"); near(b[0], 70, 1e-6, "70 under him at once"); }

{ // a block locked to the camera's x (141) stops when a static camera holds the view, though the player runs on (146197533, 14270-14540; GDLM_CAMLOCKX)
  const w = GD.makeWorld([o(901, 660, 300, { 51: "5", 28: "0", 29: "0", 10: "30", 141: "1" }), o(1914, 900, 300, { 71: "7", 10: "0" }), o(1, 1100, 435, { 57: "7" }), o(1, 1500, 615, { 57: "5" }), end], {}), s = Object.assign(GD.startState(w), { x: 640 }), b = w.dyn.find(q => q.o.x === 1500);
  const at = () => GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[0]; while (s.x < 880) GD.step(w, s, { press: false, held: false }); const p0 = at(); near(p0 - 1500, s.x - 660, 3, "it goes with the player first");
  while (s.x < 920) GD.step(w, s, { press: false, held: false }); const p1 = at(); while (s.x < 1300) GD.step(w, s, { press: false, held: false }); near(at(), p1, 0.01, "the view stands, so does it"); }

{ // the glide to a flying band's middle is one glide while a zoom moves the view's own offset (146197533, 12600; GDLM_BANDMID): there after 120 ticks
  const w = GD.makeWorld([o(13, 100, 435), o(1913, 110, 700, { 371: "1.6", 10: "3" }), o(901, 60, 700, { 51: "5", 28: "0", 29: "0", 10: "30", 142: "1" }), o(1, 3000, 15, { 57: "5" }), end], {}), s = Object.assign(GD.startState(w), { x: 80, y: 435, vy: 0, grounded: false }); let k = 0;
  while (s.floorY === 0 || s.mode !== "ship") { GD.step(w, s, { press: false, held: false }); if (++k > 200) break; } for (k = 0; k < 130; k++) GD.step(w, s, { press: false, held: k % 40 < 20 }); near(s.cyv, 433.199, 0.01, "its middle, 420, less the zoom's own offset"); }

{ // portals at a 2902 teleport's exit that stand before it in the level string wait a tick, those after it do not (GRIEF 149992717, 33944; GDLM_TP2WAIT)
  const go = first => { const P = [o(200, 325, 75, {}), o(200, 325, 105, {})], T = [o(2902, 332, 900, { 51: "6" }), o(2064, 332, 85, { 57: "6" })], w = GD.makeWorld([o(1, 0, 15), ...(first ? [...P, ...T] : [...T, ...P]), end], {}), s = Object.assign(GD.startState(w), { x: 300, y: 900, vy: 0, grounded: false }); let k = -1;
    for (let q = 0; q < 60 && !s.dead; q++) { GD.step(w, s, { press: false, held: false }); if (k < 0 && s.y < 200) k = 0; else if (k >= 0) k++; if (k >= 0 && s.sp === 0) return k; } return "never"; };
  assert.strictEqual(go(true), 1, "met a tick after he comes out"); assert.strictEqual(go(false), 0, "met as he comes out"); }

{ // a ball's roll after it turns over goes by the strength a gravity trigger has set by then; a change later leaves it (Force #3 110772842, 15853; GDLM_ROLLGRAV)
  const turn = (g, g2) => { const p = run([o(47, 60, 15), o(2066, 100, 300, { 148: String(g) }), ...(g2 ? [o(2066, 345, 300, { 148: String(g2) })] : [])], tap(255)).path, i = p.findIndex((s, k) => k > 250 && s.grav === -1); assert(i > 0 && !p[i + 12].grounded, "turned over, in the air"); return Math.abs(p[i + 12].rot - p[i + 11].rot); };
  const one = turn(1); near(turn(0.6), one * 0.6, 1e-3, "at 0.6"); near(turn(0.6, 1), one * 0.6, 1e-3, "back at 1 in the air: the roll stays"); }

{ // in a dual a cube portal's free mode (key 111) leaves no band, without it the band is there (Astro 139882519, 11835; GDLM_DUALCUBEFREE)
  const go = free => { const w = GD.makeWorld([o(1, 0, 15), o(286, 200, 300), o(47, 230, 300), ...[180, 255, 330].map(y => o(12, 300, y, free ? { 111: "1" } : {})), end], {}), s = Object.assign(GD.startState(w), { x: 150, y: 300, vy: 0, grounded: false }); for (let k = 0; k < 160 && !s.dead && s.x < 330; k++) GD.step(w, s, { press: false, held: false }); return [!!s.p2, s.mode, s.ceilY === Infinity].join(); };
  assert.strictEqual(go(true), "true,cube,true"); assert.strictEqual(go(false), "true,cube,false"); }

{ // a strip that starts just inside the 100-unit line still waits for the player's middle to cross it (Astro 139882519, 10800; GDLM_SECNEAR)
  const e = run([o(3610, 355, 15, { 128: "10", 129: "0.2" })]).path.pop(); assert(e.dead && e.x >= 200 && e.x < 201.3, "dies as he passes 200, not at 190: " + e.x); }

{ // a ship or wave far over its flying band for a second tick dies; a little over it lives (GRIEF 149992717, 28345; Artificial Ascent 27122654, 12198; GDLM_FAROUT)
  const fly = (gate, up) => { const p = run([o(gate, 60, 45), o(747, 400, 45, { 54: String(up) }), o(1, 900, 1500)]).path, i = p.findIndex(s => s.y > 440); assert(i > 0, "lifted"); return p.slice(i, i + 3).findIndex(s => s.dead); };
  for (const gate of [13, 660]) { assert.equal(fly(gate, 1000), 1, "far over: the tick after"); assert.equal(fly(gate, 480), -1, "a little over: lives"); } }

{ // a big wave coming down onto a 45-degree peak just past it dies at once, on the rising side (Mystery #4 56026863, 13970; GDLM_WAVECREST)
  const X = 421.8, p = run([o(660, 60, 45), o(289, X - 15, 15), o(289, X + 15, 15, {}, { flipX: true })], [{ tick: 80, type: "press" }, { tick: 212, type: "release" }]).path, e = p[p.length - 1];
  assert(e.dead, "dies"); near(e.x - X, 0.13, 0.05, "on the first tick past the peak"); }

{ // an upside-down ship sliding down a falling ceiling slope, turned into a cube just before its end with speed left: held on it, then thrown as any rider (152895958, 11405-11406; GDLM_RODEDOWN)
  const L = [o(11, 60, 45), o(13, 75, 60), o(12, 636, 190)]; for (let x = 120; x <= 480; x += 30) L.push(o(1, x, 315));
  for (let i = 0; i < 4; i++) L.push(o(665, 510 + 30 * i, 285 - 30 * i, {}, { rot: -90 }), o(1, 510 + 30 * i, 315 - 30 * i));
  const p = run(L, [{ tick: 463, type: "press" }, { tick: 466, type: "release" }]).path, i = p.findIndex(s => s.x > 590 && s.mode === "cube" && s.y <= 165);
  near(p[i].y, 165, 0.001, "held at the low end"); near(p[i + 1].vy, -7.41, 0.02, "thrown the tick after"); }

{ // the place on a turning tile that the jump snap remembers is taken from where the tile was last drawn, a frame every 4 ticks (Fantasy #4 89465157, 5656 -> 5730; GDLM_TURNLAG)
  let seen = 0;
  for (let k = 0; k < 6; k++) {
    const w = GD.makeWorld([o(1346, 15, 525, { 51: "7", 71: "8", 68: "20", 10: "4", 70: "0" }), o(8, 1000, 525), o(1, 330 + 1.3 * k, 15, { 57: "7" }), o(1, 330 + 1.3 * k, -485, { 57: "8" }), end], {});
    const b = w.dyn.find(d => d.o.groups ? d.o.y === 15 : d.groups && d.o.y === 15), p = GD.run(w, [{ tick: 175, type: "press" }, { tick: 178, type: "release" }], { maxTicks: 330 }).path;
    const cx = s => GD.poseOf(w, s, b.o, b.groups, b.rots, new GD.PoseCache(new Map()))[0], t = p.findIndex(s => s.snapI === b.i); if (t < 0) continue;
    const from = 4 * Math.floor((t - 1) / 4) - 1; near(p[t].snapD, p[t].x - cx(p[from]), 0.02, "from the last drawn place, landing at " + t); assert(Math.abs(cx(p[t]) - cx(p[from])) > 0.05, "it moves sideways"); seen++; }
  assert(seen > 2, "landed on it"); }
{ // a flipped mini UFO whose middle is just under a block's top as it runs into its side: rising it is set on it, sinking it dies (Demon #4 27728679, 7564; GDLM_LIFTUP)
  const L = y => { const q = [o(11, 60, 45), o(111, 90, 60), o(101, 90, 60), o(1, 600, y)]; for (let x = 0; x < 900; x += 30) q.push(o(1, x, 345)); return q; };
  const go = (y, t) => { const r = GD.run(GD.makeWorld([...L(y), end], {}), [{ tick: t, type: "press" }, { tick: t + 4, type: "release" }], { maxTicks: 520 }); return r.path[r.path.length - 1]; };
  assert(!go(245, 396).dead, "rising: set on it"); const d = go(251, 424); assert(d.dead && d.why === "block", "sinking: dead"); }

{ // a mini wave diving past the peak of a falling 2:1 slope dies on it whether the slope stands still or belongs to a moved group (Demon #4 27728679, 9135; GDLM_WAVEFALLDYN)
  const go = moved => { const p = GD.run(GD.makeWorld([o(660, 60, 45), o(101, 90, 45), o(666, 900, 120, moved ? { 57: "5" } : {}, { rot: 90 }), o(901, 15, 900, { 51: "5", 28: "0", 29: "0", 10: "0" }), o(1, 2000, 900)], {}), [{ tick: 560, type: "press" }, { tick: 650, type: "release" }], { maxTicks: 760 }).path; return p[p.length - 1]; };
  const a = go(false), b = go(true); assert(a.dead && a.why === "slope", "still: dead"); assert(b.dead && b.tick === a.tick, "moved group: dead on the same tick"); }

{ // under an H block a cube that lands, and is moved on by the jump snap, meets the blocks after that one at its new place: its head is pushed off a step and the next roof catches it on the same tick
  // (Power #1 91791295, 7215-7295: a corridor 30.25 high that rises half a unit a block; GDLM_HEADLATE)
  const go = H => { const F = [o(200, 90, 15)], L = [o(11, 60, 15)]; for (let x = 0; x < 300; x += 30) L.push(o(1, x + 15, 113));
    for (let k = 0; k < 14; k++) { const x = 315 + 30 * k, b = 98 + 0.5 * k; F.push(o(1, x, b - 45.25)); L.push(o(1, x, b + 15), o(1, x - 60, b + 75, { 32: "5" }, { scale: 5 })); }
    if (H) for (let k = 0; k < 5; k++) L.push(o(1859, 330 + 90 * k, 75, { 32: "3" }, { scale: 3 })); const p = GD.run(GD.makeWorld([...F, ...L, o(1, 3000, 900)], {}), [], { maxTicks: 460 }).path;
    return p.filter((s, i) => i && s.x > 340 && s.x < 640 && s.y - p[i - 1].y > 0.4).length; };
  assert(go(true) > 0, "up a whole step in one tick"); assert(go(false) === 0, "without the H block it falls up to it"); }
{ // a ship that comes in faster than its fall limit with the button held is caught at the limit the tick after, unless a jump orb or pad threw it since it last stood (Demon #4 27728679, 5397 and
  // 13826; 75603568, 15112; an orb: 40937291, 6921; 19862531, 7992; GDLM_CAPTHROW)
  const go = (L, X, Y, ev) => { const p = GD.run(GD.makeWorld([o(747, 300, 15, { 54: "600" }), ...L, o(13, X, Y), o(1, 4000, 1200)], {}), ev, { maxTicks: 420 }).path, i = p.findIndex(s => s.mode === "ship"); return [p[i].vy, p[i + 1].vy]; };
  const a = go([], 360, 460, [{ tick: 270, type: "press" }]), b = go([o(36, 330, 590)], 445, 520, [{ tick: 236, type: "press" }, { tick: 240, type: "release" }, { tick: 300, type: "press" }]);
  assert(a[0] < -6.5, "too fast"); near(a[1], -6.4, 1e-6, "caught"); assert(b[0] < -6.5, "too fast off the orb"); near(b[1], b[0] + 0.108, 1e-6, "climbs back"); }

{ // Power #1 91791295, 2026-12-29: spiders, and blocks that ride with the player
  const G = (L, ev, n = 700) => GD.run(GD.makeWorld([...L, end], {}), ev, { asGame: true, maxTicks: n });
  const L = {
  SPIDERCOYOTE() { // an upside-down spider just off a ledge still teleports until it falls faster than 2g (8248, 9 ticks off; GDLM_SPIDERCOYOTE)
    const L = [o(1331, 60, 45)]; for (let x = 105; x <= 585; x += 30) L.push(o(1, x, 195)); const p = G(L, tap(150)).path, i = p.findIndex((s, k) => k > 200 && !s.grounded); assert(i > 0 && p[i].grav === -1, "off the ledge upside down");
    const at = k => G(L, [...tap(150), ...tap(p[i].tick + k)]).path[i + k + 2].grav; assert.equal(at(9), 1, "9 ticks off: down"); assert.equal(at(18), -1, "too fast: falls on"); },
  SPSHRINK() { // a spider a mini portal made smaller the tick before has not walked off its ground: it teleports on the press's tick (8249, player 2; GDLM_SPSHRINK)
    const L = [o(1331, 60, 45), o(286, 150, 45)]; for (let x = 165; x < 1500; x += 30) L.push(o(1, x, 345)); L.push(o(101, 500, 45));
    const p = G(L, []).path, i = p.findIndex(s => s.act === "mini portal"); assert(i > 0, "through the portal"); assert.equal(G(L, tap(p[i + 1].tick)).path[i + 1].p2.grav, -p[i].p2.grav, "up on that tick"); },
  SAWFIRST() { // a saw met on the very tick of the press kills the spider where it stood, as a spike does (7832; GDLM_SAWFIRST)
    const L = [o(1331, 150, 45), o(1705, 600, 15)]; for (let x = 315; x < 1500; x += 30) L.push(o(1, x, 195)); const n = ev => G(L, ev, 3000).path.length - 1, T = n([]);
    assert.equal(n(tap(T)), T, "pressed on that tick: dead there"); assert(n(tap(T - 1)) > T + 20, "a tick sooner: away"); },
  LOCKP1() { // a spike locked to the player's x rides with player 1, also for player 2, who is ahead after a teleport of his own (7817: a roof block; GDLM_LOCKP1)
    const dual = o(286, 60, 45), Y = G([dual], []).path[250].p2.y, L = [dual, o(2902, 300, Y, { 51: "9" }), o(2064, 420, Y, { 57: "9" }), o(901, 20, 600, { 51: "7", 58: "1", 10: "60", 28: "0", 29: "0" })];
    const p = G(L, []).path, k = p.findIndex(z => z.p2 && z.p2.x - z.x > 50); assert(k > 0, "player 2 is ahead"); const d = p[k].p2.x - p[k].x;
    assert.equal(G([...L, o(8, 20 + d, Y, { 57: "7" })], []).why, "player 2: spike", "as far ahead of player 1 as he is: met"); },
  };
  for (const k in L) L[k]();
}

{ // two players and one orb / one portal (2026-12-29)
  const go = (L, ev) => GD.run(GD.makeWorld([...L, end], {}), ev, { asGame: true, maxTicks: 300 }).path;
  { // one pink dash orb taken by both players turns each twice: both stay as they were (Power #4 112995381, 11141; GDLM_DASHPAIR)
    const L = [o(286, 60, 45), o(1751, 310, 52.5)]; for (let x = 105; x <= 900; x += 30) L.push(o(1, x, 120));
    const s = go(L, [...tap(200), { tick: 230, type: "press" }, { tick: 300, type: "release" }])[231]; assert(s.act === "pink dash orb" && s.p2.act === s.act, "both take it"); assert.deepEqual([s.grav, s.p2.grav], [1, -1], "both as before"); }
  { // a gravity portal player 1 meets on the very tick the dual starts counts for player 2 too; one met before it does not (Power #1 91791295, 8597; 25449475, 8591; GDLM_P2SAMETICK)
    const p = go([o(747, 300, 15, { 54: "200" }), o(286, 300, 215), o(10, 300, 215)], []), i = p.findIndex(s => s.p2); assert(i > 0, "in the dual"); assert.equal(p[i + 4].p2.grav, -1, "player 2 stays upside down"); }
}

{ // a dual that starts while "unlink dual gravity" (options trigger, key 160) is on gives player 2 player 1's gravity; at -1 or without it he is turned (Force #3 110772842, 14003; GDLM_DSTART)
  const p2 = v => { const p = GD.run(GD.makeWorld([o(286, 200, 45), ...(v ? [o(2899, 60, 300, { 160: v })] : []), end], {}), [], { asGame: true, maxTicks: 300 }).path; return p.find(s => s.p2).p2.grav; };
  assert.deepEqual([p2("1"), p2("-1"), p2("")], [1, -1, -1], "player 2's gravity: unlinked, linked, no trigger"); }
{ // a solo portal in free mode (key 111) leaves no band: a ship flies on up past where its roof would be (Force #3 110772842, 12048; GDLM_SOLOFREE)
  const hi = k => Math.max(...run([o(13, 40, 45), o(286, 120, 45), o(287, 260, 45, k), o(1, 2000, 3000)], [{ tick: 260, type: "press" }]).path.slice(0, 900).map(q => q.y));
  near(hi({}), 285, 1, "a solo portal's roof: 300"); assert(hi({ 111: "1" }) > 400, "no roof in free mode: " + hi({ 111: "1" })); }
{ // a green orb's throw is rounded as it is given: a mini ship at 2x is at -6.496 a tick later, not -6.497 (Artificial Ascent 27122654, 29578; GDLM_ORBROUND)
  const p = run([o(202, 60, 45), o(101, 90, 45), o(13, 120, 45), o(747, 200, 45, { 54: "200" }), o(1022, 300, 200)], [{ tick: 180, type: "press" }]).path, i = p.findIndex(s => /green/.test(s.act || ""));
  assert(i > 0 && p[i].mode === "ship" && p[i].mini, "a mini ship takes it"); near(p[i].vy, -6.496, 1e-4, "thrown at 6.395, a tick's pull later"); }
{ // split into two on a block: player 2 leaves it that very tick, the first step still towards the block, then up; on the level's own ground a tick later from rest (12 splits in GD, Artificial Ascent 27122654, 8489; GDLM_DUALDROP)
  const go = (y, more) => { const objs = [...more, o(286, 300, y + 30)]; if (y > 15) { objs.push(o(747, 60, 15, { 54: String(y - 15) })); for (let x = 75; x < 1200; x += 30) objs.push(o(1, x, y - 30)); } const p = run(objs, []).path, i = p.findIndex(s => s.p2); assert(i > 5 && p[i - 1].grounded, "split while standing"); return [p[i].p2, p[i + 1].p2]; };
  const [a, b] = go(135, []); near(a.y, 134.952, 2e-3, "first step into the block"); near(a.vy, 0.215, 2e-3, "already falling up"); near(b.y, 135.048, 2e-3, "then away");
  const [c, d] = go(15, []); near(c.y, 15, 1e-6, "on the ground: at rest"); near(d.y, 15.048, 2e-3, "a tick later"); }
{ // a ball falling slower than a falling slope goes down is not caught by it (Cursed #3 69487890, 10927; GDLM_SLOWBALL), and once past the slope's end is set back on the block under it for one tick, stopped but
  // not standing: a held button does not turn it (10928; GDLM_SLOWLAND)
  const slopes = n => { const q = []; for (let i = 0; i < n; i++) q.push(o(1338, 315 + 30 * i, 345 - 30 * i, {}, { flipX: true }), o(1, 315 + 30 * i, 315 - 30 * i)); return q; };
  const go = (up, n, ev) => run([o(47, 60, 45, { 111: "1" }), o(747, 330, 45, { 54: String(270 + up) }), ...slopes(n)], ev).path; let seen = 0;
  for (let up = 40; up <= 80; up += 2) { const p = go(up, 9), i = p.findIndex((s, k) => k > 1 && s.onSlope && !p[k - 1].onSlope); if (i < 0) continue; seen++; assert(p[i - 1].vy < -5.5, `caught while falling at ${p[i - 1].vy.toFixed(2)}, slower than the slope`); }
  assert(seen > 10, "a faster ball is caught: " + seen);
  for (const ev of [[], [{ tick: 250, type: "press" }]]) { const p = go(33, 1, ev), i = p.findIndex((s, k) => s.x > 330 && k > 2 && s.vy === 0 && p[k - 1].vy < -0.2);
    assert(i > 0, "stopped on the block"); near(p[i].y, 345, 1e-6, "on the block's top"); assert(!p[i].grounded && p[i + 1].grav === 1 && p[i + 1].vy < 0 && p[i + 1].vy > -0.3, "it falls on from rest, unturned"); } }
{ // a held ship that rises off a sinking block leaves from where it stood, not from where the block went that tick (Astro 139882519, 5079; GDLM_SHIPLEAVE)
  const objs = [o(747, 60, 45, { 54: "100" }), o(13, 150, 105)]; for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
  objs.push(o(901, 400, 300, { 51: "5", 28: "0", 29: "-60", 10: "1", 30: "0" }));
  const p = run(objs, [{ tick: 330, type: "press" }]).path, i = p.findIndex((s, k) => k > 325 && s.vy > 0 && p[k - 1].vy === 0);
  assert(i > 0 && p[i - 2].y > p[i - 1].y, "it sinks with the block, then rises off it"); near(p[i].y - p[i - 1].y, p[i].vy * 0.225, 1e-3, "its first tick is its own speed"); }
{ // a robot a teleport puts on the ground jumps on a held button a tick later than a cube (Abyss of Darkness 49896559, 11556; GDLM_ROBOTTP)
  const wait = m => { const objs = [o(m, 60, 45), o(747, 60, 45, { 54: "700" }), o(747, 330, 173, { 54: "300" })]; for (let x = 315; x < 900; x += 30) objs.push(o(1, x, 447));
    const p = run(objs, [{ tick: 200, type: "press" }]).path, i = p.findIndex((s, k) => k > 150 && /teleport/.test(s.act || "")); assert(i > 0 && p[i].grounded, "the teleport puts him on the ground"); return p.findIndex((s, k) => k > i && s.vy > 1) - i; };
  assert.deepEqual([wait(745), wait(12)], [2, 1], "ticks to the jump: robot, cube"); }

{ // the same way in under a zoom of 1.2: all of it is 1.2 times smaller, and the floor goes to the still camera's middle less half the zoomed band, also from under the ground (Clubslide
  // 104679338, 7659-7686; GDLM_BANDSLIDEZ); a press on the floor that still slides stops the ship's fall at once (7687; GDLM_SLIDEPRESS)
  const objs = [o(1914, 30, 600, { 71: "9", 10: "0" }), o(1913, 40, 600, { 371: "1.2", 10: "0" }), o(1764, 500, 140, { 57: "9" }), o(13, 330, 45)];
  const go = ev => { const p = run(objs, ev).path, i = p.findIndex(s => s.mode === "ship"); assert(i > 0, "the portal"); return { at: k => p[i + k], i }; }, { at, i } = go([]);
  near(at(100).floorY, 15, 1e-6, "140 - 125"); for (const k of [80, 100, 110]) near(at(k).y, 30 - 22 / 1.2 * (1 - k / 120) ** 2, 1e-6, "on the sliding floor, tick " + k);
  const q = go([{ tick: i + 95, type: "press" }]), z = [94, 95, 96, 97, 98, 99].map(k => q.at(k).vy), j = z.indexOf(0); assert(at(94).vy < -3 && j > 0, "stopped by the press: " + z); near(z[j + 1], 0.127, 0.03, "then up"); }

{ // a mini ship a portal turns into a UFO on a slope is thrown off and taken back, so its ride starts again: off the slope's end a moment later with the smallest share, 0.4; a full-size one
  // rides on and gets the whole throw (Sakupen Egg 58002670, 8867-8875; 28200611, 5403; GDLM_SHIPUFO)
  const off = mini => { const objs = [o(13, 60, 45), ...(mini ? [o(101, 120, 45)] : []), o(111, 495, 185)]; for (let i = 0; i < 6; i++) objs.push(o(1338, 315 + 30 * i, 15 + 30 * i));
    const p = run(objs).path, i = p.findIndex(s => s.mode === "ufo"), j = p.findIndex((s, k) => k > i + 1 && s.vy > 0.5 && !s.onSlope); assert(i > 0 && p[i - 2].onSlope && j > i && j < i + 10, `rides, UFO at ${i}, off at ${j}`); return p[j].vy; };
  const a = off(true), b = off(false); assert(a < 0.55 * b, `thrown off the end: mini ${a}, full size ${b}`); }

{ // a two-player level and a route with presses of player 2's own (p2: true): each button moves its own player (Project Muse 31912642; GDLM_OWN2), and only there
  const go = (h, ev) => { const l = require("../lib/gd.js").parseLevel(h + ";1,111,2,60,3,45;1,286,2,150,3,45;1,1,2,3000,3,15;"); return GD.run(GD.playWorld(GD.makeWorld(l.objects, h)), ev).path; }, tap = (t, p2) => [{ tick: t, type: "press", p2 }, { tick: t + 4, type: "release", p2 }];
  const up = (h, ev) => { const s = go(h, ev)[206]; assert(s.p2, "a dual"); return [s.vy > 1, Math.abs(s.p2.vy) > 1 && s.p2.vy * s.p2.grav > 0]; };
  assert.deepEqual([up("kA4,0,kA10,1", tap(200, true)), up("kA4,0,kA10,1", [...tap(200), ...tap(100, true)]), up("kA4,0,kA10,1", tap(200))], [[false, true], [true, false], [true, true]], "player 2's tap, player 1's, a one-button route"); }

{ // two buttons: a dual ends with player 1 taking player 2's place, and player 2's button with it: up, though his own is still down, till his next press (GRIEF 149992717, 28340-28342; GDLM_BTNSOLO)
  const h = "kA4,0,kA10,1", l = require("../lib/gd.js").parseLevel(h + ";1,13,2,60,3,45;1,286,2,150,3,45;1,287,2,330,3,195;1,1,2,3000,3,15;"), w = GD.playWorld(GD.makeWorld(l.objects, h));
  const p2 = [{ tick: 200, type: "press", p2: true }, { tick: 204, type: "release", p2: true }], go = ev => GD.run(w, ev).path, p = go([{ tick: 120, type: "press" }, ...p2]), i = p.findIndex((s, k) => k > 150 && !s.p2);
  assert(i > 0 && p[i - 1].grav === 1 && p[i].grav === -1, "player 1 goes on from player 2's place"); assert(p[i + 20].vy > 6.3, "flies on as let go: " + p[i + 20].vy);
  const q = go([{ tick: 120, type: "press" }, ...p2, { tick: i + 5, type: "release" }, { tick: i + 6, type: "press" }]); assert(q[i + 20].vy < 5.5, "his next press counts: " + q[i + 20].vy); }
{ // a group is scaled tick by tick about where its centre is in that tick, its first step a tick after the trigger fires (Astro 139882519, 11700; GDLM_SCALESTEP, GDLM_SCALELAG)
  const w = GD.makeWorld([o(2067, 30, 300, { 51: "5", 71: "6", 150: "2", 151: "2", 10: "1", 30: "0" }), o(901, 30, 330, { 51: "6", 28: "100", 29: "0", 10: "1", 30: "0" }), o(1, 400, 45, { 57: "6" }), o(8, 700, 45, { 57: "5" }), o(1, 9000, 15)], {}), r = GD.run(w, [], { maxTicks: 400 }).path;
  const q = w.dyn.find(b => b.o.id === 8), at = t => GD.poseOf(w, r[t], q.o, q.groups, q.rots, new GD.PoseCache(new Map())), i = r.findIndex((s, k) => k < 390 && at(k)[3] !== 1), f = Math.min(...Object.values(r[i].fired));
  assert.strictEqual(i - f, 2, "grown two ticks after it fired: " + (i - f)); const C = w.dyn.find(b => b.o.id === 1), dx = GD.poseOf(w, r[380], C.o, C.groups, C.rots, new GD.PoseCache(new Map()))[0] - 400; near(at(380)[3], 2, 1e-9, "twice as big");
  near(at(380)[0], 1000 - 2 * dx * (Math.log(2) - 0.5), 1, "not 1000 - " + dx + ", the centre of now"); }
{ // a button let go in the tick the controls come back on still counts as down, one let go a tick before does not (Astro 139882519, 11665; GDLM_CTLLATE)
  const objs = [o(47, 50, 45), o(2899, 100, 300, { 165: "1" }), o(2899, 200, 300, { 165: "-1" }), end]; for (let x = 15; x < 900; x += 30) objs.push(o(1, x, 165));
  const w = GD.makeWorld(objs, {}), go = up => GD.run(w, [{ tick: 90, type: "press" }, { tick: up, type: "release" }], { maxTicks: 260 }).path, on = go(400).findIndex((s, i) => i > 100 && !s.noCtl), turned = up => go(up).some((s, i) => i >= on && s.grav === -1);
  assert(turned(400), "held through: turns over"); const last = [3, 2, 1, 0, -1].map(d => on - d).find(turned); assert.strictEqual(on - last, 1, "let go in the very tick: " + (on - last));
  const w2 = GD.makeWorld([o(1933, 50, 200), ...objs.slice(1)], {}), sw = up => { const s = Object.assign(GD.startState(w2), { x: 80, y: 100, mode: "swing", grounded: false, vy: 0 }); for (let k = 0; k < 130 && !s.dead; k++) { const was = s.noCtl; GD.step(w2, s, { press: k === 30, held: k >= 30 && k < up }); if (was && !s.noCtl) return [k, s.grav]; } }, k0 = sw(400)[0]; assert.strictEqual(sw(k0)[1], 1, "a swing in the air does not turn over so"); }
{ // a block a trigger moves pushes a flyer that already falls away from it only as it comes at him (GRIEF 149992717, 34661; GDLM_PUSHTO)
  const go = dy => { const w = GD.makeWorld([o(901, 30, 600, { 51: "5", 28: "0", 29: String(dy), 10: "10", 30: "0" }), o(1, 400, 105, { 57: "5" }), end], {}), s = Object.assign(GD.startState(w), { x: 10, y: 200, mode: "ufo", mini: true, grav: -1, grounded: false, vy: 0 });
    for (let k = 0; k < 40; k++) { s.y = 200; s.vy = 0; GD.step(w, s, { press: false, held: false }); } const f = GD.poseOf(w, s, w.dyn[0].o, w.dyn[0].groups, w.dyn[0].rots, new GD.PoseCache(new Map()))[1] + 15; Object.assign(s, { x: 376, y: f + 6, vy: 4, grounded: false }); if (s.prev) s.prev = undefined; let up = 0;
    for (let k = 0; k < 4 && !s.dead; k++) { const y = s.y; GD.step(w, s, { press: false, held: false }); up = Math.max(up, s.y - y); } return up; };
  assert(go(60) > 1.5, "rising: pushed, " + go(60)); assert(go(-60) < 1.2, "sinking: left alone, " + go(-60)); }
{ // an upside-down ball that comes against a floor slope from the side, its middle still under the slope's flat underside, is held under it also when its head is more than 10 in it (Astro 139882519, 11691; GDLM_HEADDEEP)
  const w = GD.makeWorld([o(1338, 400, 200), end], {}), go = deep => { const s = Object.assign(GD.startState(w), { x: 371, y: 170 + deep, mode: "ball", grav: -1, grounded: false, vy: 0.5 }); for (let k = 0; k < 6; k++) { GD.step(w, s, { press: false, held: false }); if (s.grounded) return s.y; } return null; };
  for (const d of [6, 10.7]) near(go(d) || 0, 170, 1e-6, d + " deep: set under it"); }
{ // five meetings with slopes, and a hold note missed (GDLM_DNFLAT, VSTAND, ROBOTHEAD, MINIJOINT, PRESSSEEN)
  const X = { flipX: true }, Y = { flipY: true }, XY = { flipX: true, flipY: true }, go = (objs, st, n) => { const w = GD.makeWorld([...objs, end], {}), s = Object.assign(GD.startState(w), { grounded: false, vy: 0 }, st), r = [];
    for (let k = 0; k < n && !s.dead; k++) { GD.step(w, s, { press: false, held: false }); r.push({ x: s.x, y: s.y, on: s.grounded, dead: s.dead }); } return r; };
  // a cube down a 45-degree slope that goes on 1:2: on the flatter line as soon as it is the higher (Crystal #5 36792656, 20656)
  let p = go([o(1338, 385, 115, {}, X), o(1339, 430, 85, {}, X)], { x: 372, y: 155, vy: -8, mode: "cube" }, 50)[33]; near(p.y, 100 - (p.x - 400) / 2 + 15 * Math.hypot(1, 0.5), 0.02, "on the 1:2 line");
  // an upside-down cube stands level with the lowest point of a ceiling, then falls free past the slope that climbs from it (Artificial Ascent 27122654, 31657; Crystal #5, 20456)
  const v = go([o(1338, 415, 215, {}, XY)], { x: 380, y: 180, vy: 3, mode: "cube", grav: -1 }, 32); near(v.find(q => q.on).y, 185, 1e-6, "stands under the point"); near(v[14].y, 185, 1e-6, "till his middle is past"); assert(v.slice(16).every(q => !q.on), "then falls free");
  // an upside-down robot flying off head-first into a wedge's point dies (Artificial Ascent, 32989)
  assert(go([o(1338, 415, 215), o(1338, 415, 185, {}, Y)], { x: 376, y: 203, vy: -2, mode: "robot", grav: -1 }, 12).pop().dead, "the wedge kills the robot");
  // a mini cube rides from one climbing ceiling slope to the next in its line, floor slopes above them or not (Artificial Ascent, 31701)
  for (const f of [[], [o(1339, 430, 245), o(1339, 490, 275)]]) assert(go([o(1339, 430, 215, {}, XY), o(1339, 490, 245, {}, XY), o(1339, 550, 275, {}, XY), ...f], { x: 402, y: 180, vy: 4, mode: "cube", mini: true, grav: -1 }, 108).slice(20).every(q => q.on), "on over the joints");
  // a hold-mode touch trigger met with the button already down lets the release go by; one that saw the press acts on both (Project Muse 31912642, 9052 and 9095)
  const off = down => { const w = GD.makeWorld([o(1595, 100, 400, { 51: "5", 81: "1" }), o(1, 1500, 15, { 57: "5" }), end], {}), s = GD.startState(w), r = []; for (let k = 0; k < 300; k++) { GD.step(w, s, { press: k === down, held: k >= down && k < 200 }); if (k === 198 || k === 210) r.push(!!(s.off && s.off["5"])); } return r; };
  assert.deepEqual([off(20), off(150)], [[false, false], [true, false]], "pressed before it, after it"); }
{ // an upside-down robot on a falling ceiling slope, and an upside-down ship at a peak (Artificial Ascent 27122654, 32994-33009 and 33099; GDLM_ROBOTSLOW, ROBOTCARRYON, FARPEAK)
  const X = { flipX: true }, Y = { flipY: true }, go = (objs, st, n, at) => { const w = GD.makeWorld([...objs, end], {}), s = Object.assign(GD.startState(w), { grounded: false, vy: 0 }, st), r = []; for (let k = 0; k < n && !s.dead; k++) { GD.step(w, s, { press: k === at, held: k >= at }); r.push({ x: s.x, y: s.y, vy: s.vy, on: s.grounded }); } return r; };
  const R = go([o(1338, 415, 215, {}, Y), o(1, 445, 215)], { x: 391, y: 216.5, vy: -1, mode: "robot", grav: -1, sp: 3 }, 22, 8), line = x => 230 - (x - 400) - 15 * Math.SQRT2;
  assert(R[0].on && Math.abs(R[0].y - line(R[0].x)) < 1e-6, "falling slower than the slope: held by its line at once, a little before its high end too"); assert(R[8].vy < -5 && !R[8].on, "jumps off it");
  assert(R.slice(8).every(q => q.vy === R[8].vy), "goes on with the jump's speed, not set under the block at the low end");
  const S = go([o(1338, 385, 115), o(1338, 415, 115, {}, X)], { x: 384, y: 137, vy: -1, mode: "ship", grav: -1 }, 8, 99); assert(S[0].y < 137, "the peak's far slope does not lift it"); near(S[4].y, 100 + (S[4].x - 370) + 15 * Math.SQRT2, 0.6, "on the near one's line"); }
{ // a portal turned all the way round by a rotate trigger is met by the player's turned box, also when it stands upright again (Treasure #3 116662608, 4017-4021; GDLM_FULLTURN)
  const rot = o(1346, 30, 300, { "51": "7", "69": "1", "10": "0.05" }), run = turned => { const P = o(203, 400, 75, { "57": "7" }), w = GD.makeWorld(turned ? [rot, P, end] : [P, end], {}), s = Object.assign(GD.startState(w), { x: 200, y: 114, vy: 0, mode: "ball", grav: 1, grounded: false }); w.trig && w.trig.list.length; let was = s.sp; for (let k = 0; k < 200 && !s.dead; k++) { s.y = 114; s.vy = 0; s.rot = 45; if (turned && s.fired) for (const t of w.trig.list) s.fired[t.k] = 0; GD.step(w, s, { press: false, held: false }); if (s.sp !== was) return s.x; } return null; };
  const a = run(false), b = run(true); assert(a !== null && b !== null, "both take the portal"); assert(b - a > 4, "the turned one later: " + a + " " + b); }
{ // a state block (3640) spawns group 51 as he comes to touch it, its edge counting, and group 71 as he leaves (Treasure #3 116662608, 6126-6160; GDLM_STATEBLOCK)
  const mv = (g, dy) => o(901, 0, 900, { "10": "0", "28": "0", "29": String(dy), "51": "7", "57": g, "62": "1", "87": "1" });
  const w = GD.makeWorld([o(1, 100, 75, { "57": "7" }), o(1, 130, 75, { "57": "7" }), o(1, 160, 75, { "57": "7" }), o(1, 190, 75, { "57": "7" }), o(3640, 130, 75, { "11": "1", "51": "8", "71": "9", "87": "1" }), mv("8", -6), mv("9", 6), end], {}), s = Object.assign(GD.startState(w), { x: 85, y: 105, vy: 0, grounded: true }), r = [];
  while (s.x < 185 && !s.dead) { GD.step(w, s, { press: false, held: false }); r.push([s.x, s.y]); }
  const at = x => r.find(q => q[0] > x)[1]; near(at(95), 105, 0.01, "not in it yet"); near(at(120), 99, 0.3, "his box is level with its top: the block sinks"); near(at(175), 105, 0.3, "back up once he has left"); }
{ // the spider's search goes past a hazard block (3610) to the block behind it, not back to a roof only his back is under (Treasure #3 116662608, 19684; GDLM_SPIDERDMG)
  const w = GD.makeWorld([o(1, 85, 165), o(1, 100, 405), o(3610, 100, 375), end], {}), s = Object.assign(GD.startState(w), { x: 106, y: 13.5, vy: 0, mode: "spider", grav: 1, grounded: true });
  GD.step(w, s, { press: true, held: true }); near(s.y, 390 - 13.5, 0.6, "under the block at 390, into the hazard"); }
{ // ... nor is a landing on the band's own roof inside such a block given up for a roof only his back is under (Imagine a place 143563955, 17334; GDLM_SPIDERDMGBAND)
  const w = GD.makeWorld([o(1, 85, 165), o(3610, 100, 255), end], {}), s = Object.assign(GD.startState(w), { x: 106, y: 13.5, vy: 0, mode: "spider", grav: 1, grounded: true, floorY: 0, ceilY: 270 });
  GD.step(w, s, { press: true, held: true }); near(s.y, 270 - 13.5, 0.6, "to the band's roof, into the hazard"); }
{ // Treasure #3's two pointed roofs (116662608 in GD, 20757-20824), a mini ball at 4x: set level with a peak he comes 3.25 under and thrown off (GDLM_BALLTIPMINI); onto a roof from before its
  // tip, not under it (GDLM_ONROOF); turned over on it he starts from rest and is thrown off the end by the whole ride (GDLM_BALLTURN)
  const sl = (x, y, rot) => o(1744, x, y, {}, { rot }), w = GD.makeWorld([sl(410, 345.17, 0), sl(455, 330.17, 90), sl(395, 300.17, 270), sl(560, 375.17, 0), sl(605, 360.17, 90), sl(545, 330.17, 270),
    o(11, 588.5, 419.65, { "128": "0.57", "129": "0.57" }), end], {});
  const go = (x, y, vy, n) => { const s = Object.assign(GD.startState(w), { x, y, vy, mode: "ball", mini: true, sp: 4, grounded: false, floorY: -1e5, ceilY: 1e9 }), r = []; while (r.length < n && !s.dead) { GD.step(w, s, { press: false, held: false }); r.push([s.y, s.vy]); } return r; };
  const a = go(433.25, 371.51, -12.242, 6); near(a[1][0], 369.17, 0.03, "level with the peak"); near(a[2][1], 2.218, 0.01, "thrown off it");
  const b = go(519.59, 369.33, -2.039, 32); near(b[2][0], 368.62, 0.03, "on the roof, not under it"); near(b[22][1], 0, 0.14, "turned over: from rest"); near(b[29][1], 5.6, 0.2, "thrown by the whole ride"); }
{ // an upside-down mini UFO coming down over the rising side of a peak is taken by that side's line, not lifted to the peak by the far side; then thrown off (Treasure #3 116662608, 21244-21248; GDLM_FARPEAKUFO)
  const sl = (x, y, rot) => o(1744, x, y, {}, { rot }), w = GD.makeWorld([sl(480, 345.17, 0), sl(525, 330.17, 90), end], {});
  const s = Object.assign(GD.startState(w), { x: 496.49, y: 374.36, vy: -14.468, mode: "ufo", mini: true, grav: -1, sp: 4, grounded: false, floorY: -1e5, ceilY: 1e9 }), r = [];
  for (let k = 0; k < 7; k++) { GD.step(w, s, { press: false, held: false }); r.push([s.y, s.vy]); }
  near(r[2][0], 368.11, 0.05, "still over the line"); near(r[3][0], 368.28, 0.05, "on the line, not at the peak"); near(Math.max(...r.map(q => q[1])), 2.3, 0.15, "thrown off the peak"); }
{ // an upside-down mini UFO: held at a peak its flap goes at top speed, 2.11 down (GDLM_UFOPEAKFLAP); slid down a steep ceiling slope it is thrown on at more than its top speed and keeps it
  // (GDLM_UFODOWNOVER): Treasure #3 116662608, 21251-21252 and 21798-21805
  const sl = (x, y, rot) => o(1744, x, y, {}, { rot }), w = GD.makeWorld([sl(480, 345.17, 0), sl(525, 330.17, 90), end], {}), S = (w, p) => Object.assign(GD.startState(w), { mode: "ufo", mini: true, grav: -1, sp: 4, grounded: false, floorY: -1e5, ceilY: 1e9 }, p);
  let s = S(w, { x: 513.28, y: 371.6, vy: -13.051, act: "x" }); const r = []; for (let k = 0; k < 5; k++) { GD.step(w, s, { press: r.length > 0 && r[r.length - 1] === 369.17, held: r.length > 1 }); r.push(+s.y.toFixed(2)); }
  const i = r.indexOf(369.17); assert(i >= 0, "held at the peak: " + r); near(r[i + 1], 367.06, 0.06, "flap at top speed");
  const v = GD.makeWorld([sl(385, 430.17, 270), sl(415, 370.17, 270), sl(445, 310.17, 270), end], {}); s = S(v, { x: 385, y: 420, vy: 0 }); let low = 0, after = 0;
  for (let k = 0; k < 60 && s.x < 490 && !s.dead; k++) { GD.step(v, s, { press: false, held: false }); if (low < -14 && !after) after = s.vy; low = Math.min(low, s.vy); }
  near(low, -14.567, 0.05, "thrown on"); near(after, -14.415, 0.05, "and keeps it"); }
{ // the same UFO flapping on its way down that slope: it stays on it with its own speed, and is thrown on at the end all the same (Treasure #3 116662608, 21799-21803; GDLM_UDUFOFLAP)
  const sl = (x, y, rot) => o(1744, x, y, {}, { rot }), w = GD.makeWorld([sl(385, 430.17, 270), sl(415, 370.17, 270), sl(445, 310.17, 270), end], {});
  const s = Object.assign(GD.startState(w), { mode: "ufo", mini: true, grav: -1, sp: 4, grounded: false, floorY: -1e5, ceilY: 1e9, x: 400, y: 395, vy: 0 }), r = [];
  for (let k = 0; k < 26 && !s.dead; k++) { GD.step(w, s, { press: k === 10, held: k >= 10 }); r.push([s.y, s.vy]); }
  near(r[10][1], -6.648, 0.01, "the flap's speed kept"); near(r[12][0], 317.65, 0.05, "still on the slope"); near(Math.min(...r.map(q => q[1])), -13.96, 0.05, "thrown on at the end (23 ticks of 24)"); }
{ // a full-size upside-down UFO still held from its flap meets a 45-degree ceiling slope: held at -2 on it, and thrown on though its own speed takes it past the end (our own GDLM 99 ThumperJumper, 6605-6632; GDLM_UDUFOFLAP, GDLM_UDUFOOFF)
  const w = GD.makeWorld([o(1338, 8595, 165, {}, { flipY: true }), o(1, 12000, 615)], {});
  const s = Object.assign(GD.startState(w), { mode: "ufo", mini: false, grav: -1, sp: 1, grounded: false, floorY: 0, ceilY: 300, x: 8574.935546875, y: 161.5111, vy: -1.496, held: true }), r = [];
  for (let k = 0; k < 28 && !s.dead; k++) { GD.step(w, s, { press: false, held: true }); r.push([s.y, s.vy]); }
  near(r[10][1], -2, 0.001, "held at 2 on the slope"); near(Math.min(...r.map(q => q[1])), -4.628, 0.002, "thrown on past the end"); near(r[22][0], 134.877, 0.01, "moved by its own speed on that tick"); }
{ // with two players on screen a press of player 2's is counted once: a touch trigger in hold mode switches its group off while he holds, on again after (Project Muse 31912642, its hold notes; GDLM_TOUCHONCE)
  const h = "kA4,0,kA10,1", l = require("../lib/gd.js").parseLevel(h + ";1,13,2,60,3,45;1,286,2,150,3,45;1,1595,2,60,3,400,36,1,51,5,81,1;1,1,2,1500,3,615,57,5;1,1,2,3000,3,15;"), w = GD.playWorld(GD.makeWorld(l.objects, h));
  const p = GD.run(w, [{ tick: 200, type: "press", p2: true }, { tick: 230, type: "release", p2: true }], { asGame: true }).path, off = t => !!(p[t].off && p[t].off["5"]);
  assert(p[199].p2, "two players"); assert.deepStrictEqual([off(198), off(215), off(240)], [false, true, false], "off only while held"); }
{ // a mini UFO coming down on a steep falling floor slope slides down it with the line's speed, not held to a UFO's top speed, and on down the line past its low end to the block (Thinking Space II 119544028, 10829-10841; GDLM_UFOSLIDE, GDLM_DNMINI)
  const w = GD.makeWorld([o(1339, 13695.5, 334.09, {}, { rot: -270 }), o(1, 13730, 282.02), o(1, 15000, 615)], {});
  const s = Object.assign(GD.startState(w), { mode: "ufo", mini: true, grav: 1, sp: 3, grounded: false, floorY: 180, ceilY: 480, x: 13699.05859375, y: 337.2117919921875, vy: -1.95 }), r = [];
  for (let k = 0; k < 14 && !s.dead; k++) { GD.step(w, s, { press: false, held: false }); r.push(s.y); }
  near(r[1], 339.29, 0.06, "on the line a tick on"); near(r[7], 315.89, 0.06, "still on it at the slope's end"); near(r[9], 308.1, 0.4, "and past it"); near(r[13], 306.02, 0.01, "on the block");
  const v = GD.makeWorld([o(1339, 13695.5, 334.09, {}, { rot: -270 }), o(1, 15000, 615)], {}), q = Object.assign(GD.startState(v), { mode: "ufo", mini: true, grav: 1, sp: 3, grounded: false, floorY: 180, ceilY: 480, x: 13699.05859375, y: 337.2117919921875, vy: -1.95 }); let low = 0;
  for (let k = 0; k < 18; k++) { GD.step(v, q, { press: false, held: false }); if (k > 11) low = Math.min(low, q.vy); } near(low, -15.6, 0.01, "thrown at 0.9 of the slope's speed once level with its end"); }
{ // a rising UFO is put up on a line that rises itself from 6 plus the line's own rise of the tick under its top, on one that hardly moves from 6 (Thinking Space II 119544028, 10985: 6.11 deep, 0.147 a tick; GDLM_RISEREACH)
  const lift = (rise, deep) => {
    const w = GD.playWorld(GD.makeWorld([o(901, 60, 300, { 51: "5", 28: "0", 29: String(rise), 10: "1", 30: "0" }), o(468, 300, 100, { 57: "5" }), o(1, 3000, 615)], {}));
    const s = Object.assign(GD.startState(w), { mode: "ufo", mini: false, grav: 1, sp: 1, grounded: false, floorY: 0, ceilY: 600, x: 50, y: 400, vy: 0 });
    for (let k = 0; k < 40; k++) GD.step(w, s, {});
    const top = 100.75 + rise * 32 / 240; s.x = 284 - 15; s.vy = 7.097; s.prev = undefined; s.y = top - deep + 15 - 1.6; GD.step(w, s, {}); return Math.abs(s.y - top - 15) < 0.01; };
  assert.deepStrictEqual([lift(35, 6.08), lift(35, 6.4), lift(2, 6.08), lift(2, 5.5)], [true, false, false, true], "6.1 deep: only when the line itself rises that much"); }
{ // an upside-down mini ball rolls down a ceiling slope past a block hidden over the low point where the next slope climbs away; it is not set on that block's underside (Thinking Space II 119544028, 12403-12419, player 2; GDLM_VALLEYHIDE)
  const w = GD.makeWorld([o(673, 425.5, 675.76, {}, { rot: -90 }), o(673, 455.5, 645.76, {}, { rot: -90 }), o(673, 485.5, 645.76, {}, { rot: 180 }), o(1202, 471.5, 649.51), o(1, 3000, 615)], {});
  const s = Object.assign(GD.startState(w), { mode: "ball", mini: true, grav: -1, sp: 3, grounded: true, floorY: 450, ceilY: 720, x: 420, y: 668.5, vy: 0 }), r = [];
  for (let k = 0; k < 22 && !s.dead; k++) { GD.step(w, s, { press: k === 18, held: k >= 18 }); r.push(s.y); }
  near(r[13], 641.23, 0.03, "on the slope"); near(r[14], 639.28, 0.03, "past the block, still on the slope's line"); near(r[15], 637.33, 0.03, "and on"); }
{ // a spider on the ground meets a cube portal on the very tick the button goes down: he is a cube first, still on the ground, and jumps at once instead of teleporting past it (Portal #2 62995779, 12266-12268; GDLM_MODEHERE, GDLM_CUBESTANDS)
  const w = GD.playWorld(GD.makeWorld([o(12, 300, 75), ...[240, 270, 300, 330].flatMap(x => [o(1, x, 15), o(1, x, 255)]), end], {}));
  const start = () => Object.assign(GD.startState(w), { mode: "spider", grav: 1, grounded: true, x: 262, y: 43.5, vy: 0 });
  let s = start(), t = 0; while (s.mode === "spider" && t < 60) { GD.step(w, s, { press: false, held: false }); t++; } assert(t > 3 && t < 60 && s.grounded, "a cube on the ground: " + t);
  s = start(); for (let k = 0; k < t - 1; k++) GD.step(w, s, { press: false, held: false });
  GD.step(w, s, { press: false, held: false, spNow: true }); assert.strictEqual(s.mode, "cube", "the portal first");
  GD.step(w, s, { press: true, held: true }); near(s.vy, 10.964, 0.01, "and the press jumps at once (1x)"); near(s.y, 45 + 2.467, 0.03, "from the ground"); }
{ // a mini cube that lands on the very tick a portal turns it into a ball, its button down, turns over on the next (Abyss of Darkness 49896559, 13178-13179; GDLM_BALLSTANDS)
  const w = GD.playWorld(GD.makeWorld([o(47, 300, 75), ...[270, 300, 330].map(x => o(1, x, 15)), end], {}));
  const s = Object.assign(GD.startState(w), { mode: "cube", mini: true, grav: 1, grounded: false, x: 262, y: 70, vy: -15, held: true }); let was = null, t = 0;
  while (s.mode === "cube" && t++ < 20) { was = s.y; GD.step(w, s, { press: false, held: true }); }
  assert(was > 39.5 && s.y === 39, "lands as the portal takes it: " + was + " " + s.y); GD.step(w, s, { press: false, held: true }); near(s.vy, 2.683, 0.01, "turned over at once"); assert.strictEqual(s.grav, -1); }
{ // an upside-down mini UFO sliding down a ceiling slope has a turned size portal only where its own flight takes it into the portal's plain box too, a tick later than where the slope puts it (Tartarus 59075347, 6779-6783; GDLM_UFOOWNBOX)
  const w = GD.playWorld(GD.makeWorld([o(666, 9855, 390, {}, { rot: -90 }), o(99, 9857, 337, { 128: "0.65", 129: "0.65" }, { rot: 14 }), o(1, 12000, 615)], {}));
  const s = Object.assign(GD.startState(w), { mode: "ufo", mini: true, grav: -1, sp: 3, grounded: false, floorY: 180, ceilY: 480, x: 9846.81, y: 386.25, vy: -2, held: true }), r = [];
  for (let k = 0; k < 9; k++) { GD.step(w, s, { press: k === 0, held: true }); r.push([s.x, s.y, s.mini, s.vy]); }
  assert.deepStrictEqual([r[2][2], r[3][2]], [true, false], "grown a tick later"); near(r[3][1], 370.65, 0.02, "still where the slope puts the mini one"); near(r[4][1], 353.34, 0.02, "then under the line full size");
  near(r[7][3], -5.676, 0.002, "off the end at its own speed, faster than the throw (GDLM_UFOOFFMAX)"); near(r[7][1], 344.26, 0.03, "moved by it"); }
{ // a mini spider on the ground meets a normal size portal on the very tick the button goes down: he teleports big and stands under the roof at the big one's height at once (Abyss of Darkness 49896559, 15808; GDLM_SIZEHERE)
  const w = GD.playWorld(GD.makeWorld([o(99, 300, 75), ...[240, 270, 300, 330].flatMap(x => [o(1, x, 15), o(1, x, 255)]), end], {}));
  const start = () => Object.assign(GD.startState(w), { mode: "spider", mini: true, grav: 1, grounded: true, x: 262, y: 38.1, vy: 0 });
  let s = start(), t = 0; while (s.mini && t < 80) { GD.step(w, s, { press: false, held: false }); t++; } assert(t > 3 && t < 80, "it grows on the ground: " + t);
  s = start(); for (let k = 0; k < t - 1; k++) GD.step(w, s, { press: false, held: false });
  GD.step(w, s, { press: false, held: false, spNow: true }); assert.strictEqual(s.grav, -1, "teleported"); assert.strictEqual(!!s.mini, false, "big already"); near(s.y, 240 - 13.5, 0.01, "at the big spider's height"); }
{ // in a dual, an orb met with the button already down (Tartarus 59075347, 8991 and 9023)
  const dual = (orbY, a, b) => { const w = GD.playWorld(GD.makeWorld([o(84, 400, orbY), o(286, 3000, 45), end], {})), s = Object.assign(GD.startState(w), { mode: "cube", grav: 1, grounded: false, x: 330, y: 560, vy: -2, dualBand: true, floorY: 0, ceilY: 900, dualY: 450 }, a);
    s.p2 = Object.assign(GD.cloneState(s), { grav: -1, y: 340, vy: 2, p2: null }, b); const r = [GD.cloneState(s)]; for (let k = 0; k < 90 && !s.dead; k++) { GD.step(w, s, { press: k === 5, held: k >= 5 }); r.push(GD.cloneState(s)); } return r; };
  // player 1's turns player 2 before he moves in that same step, a step before the simulation shows the orb taken (GDLM_LINKHOLD)
  let r = dual(515, {}, {}), k = r.findIndex(q => q.act === "blue orb"); assert(k > 8, "player 1 takes it: " + k); assert.strictEqual(r[k - 2].p2.grav, -1); assert.strictEqual(r[k - 1].p2.grav, 1, "player 2 turned already"); assert.strictEqual(r[k + 1].p2.grav, 1, "once"); assert.strictEqual(r[k + 1].grav, -1);
  // player 2's turns player 1 before his next move (GDLM_LINKHOLD2)
  r = dual(385, {}, {}); k = r.findIndex(q => q.p2 && q.p2.act === "blue orb"); assert(k > 8, "player 2 takes it: " + k); assert.strictEqual(r[k].grav, -1); near((r[k].y - r[k - 1].y) / 0.225, r[k].vy, 0.01, "player 1 moves at his turned speed"); }
{ // a ball stopped by its band's edge head first: a press on that tick or the next turns it as a tap, later it does nothing (Tartarus 59075347, 9098-9100; GDLM_HEADEDGE)
  const w = GD.makeWorld([o(47, 60, 45), end], {}), go = d => { const s = GD.startState(w); while (s.mode !== "ball") GD.step(w, s, { press: false, held: false }); while (s.vy || !s.grounded) GD.step(w, s, { press: false, held: false }); Object.assign(s, { y: s.ceilY - 15.4, vy: 3, grounded: false }); GD.step(w, s, { press: false, held: false }); assert.strictEqual(s.y, s.ceilY - 15, "at the roof"); for (let k = 0; k < d; k++) GD.step(w, s, { press: false, held: false }); GD.step(w, s, { press: true, held: true }); return s.grav; };
  assert.deepEqual([1, 2, 5].map(go), [-1, -1, 1], "turned, turned, too late"); }
{ // in a dual, player 1's own tap a little off a ledge comes before the orb player 2 takes with the same press: turned once, at the tap's speed (Tartarus 59075347, 12261; GDLM_LINKTAP)
  const w = GD.playWorld(GD.makeWorld([o(84, 400, 340), o(286, 3000, 45), end], {})), s = Object.assign(GD.startState(w), { mode: "ball", grav: 1, grounded: false, og: true, x: 400, y: 500, vy: -0.2, dualBand: true, floorY: 0, ceilY: 900, dualY: 450 });
  s.p2 = Object.assign(GD.cloneState(s), { grav: -1, y: 340, vy: 0, og: false, p2: null }); GD.step(w, s, { press: true, held: true }); GD.step(w, s, { press: false, held: true });
  assert.strictEqual(s.grav, -1, "turned once"); assert.strictEqual(s.p2.grav, 1, "player 2 by his orb"); assert(s.vy > 3, "the tap's speed: " + s.vy); }
{ // an upside-down wave on D tiles flying up a steep slope is set on its tip as soon as its contact point is past it (Abyss of Darkness 49896559, 17338; GDLM_WAVEUDTOP)
  const w = GD.makeWorld([o(1339, 415, 278, {}, { rot: 90, flipY: true }), ...[255, 285, 315, 345].flatMap(y => [o(1755, 415, y), o(1755, 445, y)]), end], {}), b = w.items.find(q => q.kind === "slope"); assert(!b.ceil && b.up > 0 && b.y1 === 308, "climbs 2:1");
  const s = Object.assign(GD.startState(w), { x: 418.3027, y: 297.6, vy: 5, mode: "wave", grav: -1, grounded: false }), r = []; for (let k = 0; k < 10; k++) { GD.step(w, s, { press: false, held: false }); r.push(s.y); }
  assert(!s.dead, "alive"); const k = r.findIndex(y => Math.abs(y - 313) < 1e-6); assert(k > 2, "on the tip: " + r.map(y => y.toFixed(2))); near(r[k + 1] - r[k], 1.298, 0.01, "and flies on"); }
{ // ... at the level's own ground it does nothing (23262780, 9005; GDLM_HEADEDGE is for a band's edge only)
  const w = GD.playWorld(GD.makeWorld([o(286, 3000, 45), end], {})), s = Object.assign(GD.startState(w), { mode: "ball", grav: -1, grounded: false, og: false, x: 400, y: 15.5, vy: -3, dualBand: true, floorY: 0, ceilY: 900, dualY: 450 });
  s.p2 = Object.assign(GD.cloneState(s), { grav: 1, y: 500, vy: 0, p2: null }); GD.step(w, s, { press: false, held: false }); assert.strictEqual(s.y, 15, "on the ground"); GD.step(w, s, { press: true, held: true }); assert.strictEqual(s.grav, -1, "not turned"); }
{ // a portal's edge is met as 32-bit numbers: the wave's front at 18589.59961, the portal built at 18615.1 - 25.5 (Tartarus 59075347, 13430; GDLM_EDGE32)
  const w = GD.makeWorld([o(202, 18615.1, 317), { ...end, x: 30000 }], {}), at = x => { const s = Object.assign(GD.startState(w), { mode: "wave", grounded: false, x, y: 320, vy: 0 }); GD.step(w, s, { press: false, held: false }); return s; };
  const dx = at(18000).x - 18000, s = at(18584.599609375 - dx); near(s.x, 18584.599609375, 1e-9, "its middle"); assert.notStrictEqual(s.sp, GD.startState(w).sp, "taken"); }
{ // a spider that jumps down beside a falling ramp, his box over it and his middle not, lands on the blocks before it (Abyss of Darkness 49896559, 17838; GDLM_RAMPEND)
  const w = GD.makeWorld([...[325, 355, 385].map(x => o(1, x, 345)), o(1338, 415, 345, {}, { flipX: true }), ...[325, 355, 385, 415, 445].map(x => o(1, x, 465)), end], {});
  const s = Object.assign(GD.startState(w), { mode: "spider", grav: -1, grounded: true, x: 393, y: 436.5, vy: 0 }); GD.step(w, s, { press: true, held: true }); assert.strictEqual(s.grav, 1, "jumped"); near(s.y, 373.5, 0.01, "on the blocks"); }
{ // the angle an old dash ended at does not come back when a wave turns ball in the air: 0, and no spin (Abyss of Darkness 49896559, 21315; GDLM_DASHSTALE)
  const w = GD.makeWorld([o(47, 460, 200), end], {}), s = Object.assign(GD.startState(w), { mode: "wave", grounded: false, x: 400, y: 200, vy: 0, rot: -18, dashTurn: 208 }); let n = 0;
  while (s.mode !== "ball" && n++ < 90) GD.step(w, s, { press: false, held: n % 8 < 4 }); assert.strictEqual(s.mode, "ball"); near(s.rot, 0, 1e-9, "level"); for (let k = 0; k < 3; k++) GD.step(w, s, { press: false, held: false }); near(s.rot, 0, 1e-9, "not spinning"); }
{ // a press on the tick a slope's end throws an upside-down ball off is no tap, the one of a ball that only rolled off is (Abyss of Darkness 49896559, 21764; GDLM_THROWN)
  const w = GD.playWorld(GD.makeWorld([o(1, 1500, 315), end], {})), go = vy => { const s = Object.assign(GD.startState(w), { mode: "ball", grav: -1, grounded: false, og: true, x: 400, y: 200, vy }); GD.step(w, s, { press: true, held: true }); return s.grav; };
  assert.strictEqual(go(-2.417), -1, "thrown off: no tap"); assert.strictEqual(go(0.129), 1, "rolled off: a tap"); }
{ // the point between two ceiling slopes, upside down (Abyss of Darkness 49896559, 17306 and 17316-17345; GDLM_VLINE, WAVEUDTIP, WAVEUDROUND)
  const V = [o(1338, 415, 215, {}, { flipY: true }), o(1338, 445, 215, {}, { flipX: true, flipY: true }), o(1338, 475, 245, {}, { flipX: true, flipY: true }), o(1, 415, 245), o(1, 445, 245)], go = (more, st, n) => { const w = GD.makeWorld([...V, ...more, end], {}), s = Object.assign(GD.startState(w), { grounded: false, grav: -1 }, st), r = []; for (let k = 0; k < n && !s.dead; k++) { GD.step(w, s, { press: false, held: false }); r.push({ x: s.x, y: s.y, vy: s.vy }); } return r; };
  // a cube flown into the falling one is on its line, not level with the point
  const c = go([], { x: 416, y: 190, vy: 8, mode: "cube" }, 2).find(q => q.vy === 0); assert(c, "stopped"); near(c.y, 200 + 430 - (c.x + 15 * Math.tan(Math.PI / 8)) - 15, 0.01, "on the falling one's line");
  // a wave on D tiles: level with the point every other tick, then up the climbing ones 5 / cos under the line, over the joint and past the block behind it
  const v = go([[415, 185], [415, 215], [445, 215], [445, 185], [475, 215], [475, 245], [505, 245]].map(q => o(1755, ...q)), { x: 426.2227, y: 192.83, vy: 5, mode: "wave" }, 45), set = v.map(q => q.y === 195), a = set.indexOf(true); assert.strictEqual(v.length, 45, "alive"); assert(a >= 0 && !set[a + 1] && set[a + 2] && !set[a + 3], "every other tick");
  const u = v.filter(q => q.x > 437); assert(u.length > 25, "rides on"); for (const q of u) near(q.y, 200 + q.x - 430 - 5 * Math.SQRT2, 0.01, "up the line"); }
{ // a ship a teleport puts over its band's roof is out of the band for one tick and set under the roof on the next (Tartarus 59075347, 9026 and 9018-9028, the balls of a dual; GDLM_TPTWO)
  const p = run([o(13, 60, 45), o(747, 200, 45, { 54: "270" })]).path, i = p.findIndex(q => q.y > 300); assert(i > 0, "outside the band"); assert(p[i + 1].y > 300, "free for a tick"); near(p[i + 2].y, 285, 0.01, "set under the roof the tick after"); }
{ // a spider's tap in the tick his move crosses a trigger that switches the controls off is lost (Gauntlet of Spider #3 133405788, 2496; GDLM_SPCTL)
  const roof = Array.from({ length: 40 }, (_, i) => o(1, 15 + 30 * i, 135)), go = at => { const p = GD.run(GD.playWorld(GD.makeWorld([o(1331, 40, 45), ...roof, o(2899, 300, 300, { 165: "1" }), end], {})), [{ tick: at, type: "press" }, { tick: at + 3, type: "release" }], { asGame: true, maxTicks: 320 }).path; return p; };
  const q = go(5000), c = q.findIndex(t => t.x >= 300); assert(q[c].mode === "spider" && q[c].grav === 1, "a spider on the floor");
  const up = at => go(at).some(t => t.grav === -1); assert(up(c - 1), "the tick before: up"); assert(!up(c), "the crossing tick: the tap is lost"); assert(!up(c + 6), "and any after it"); }
{ // a spawn loop with a wait under a tick goes round once a tick: the teleport in it holds the player (Gauntlet of Spider #3 133405788, 2656 on; GDLM_TICKLOOP)
  const w = GD.playWorld(GD.makeWorld([o(1268, 200, 300, { 51: "8" }), o(3022, 200, 330, { 51: "32", 57: "8", 62: "1", 87: "1", 345: "1", 346: "0" }), o(1268, 200, 360, { 51: "8", 57: "8", 62: "1", 87: "1", 63: "0.0001" }), o(3807, 230, 400, { 57: "32" }), end], {}));
  const p = GD.run(w, [], { asGame: true, maxTicks: 400 }).path, n = p.findIndex(t => t.y > 300); assert(n > 0, "teleported"); for (const t of p.slice(n + 2)) assert(Math.abs(t.y - 400) < 3, "held there: " + t.y); assert(p.length > n + 200, "goes on"); }
{ // the tall side of a falling slope stops a mini ship too, the tick its small box touches it (Gauntlet of Water #3 81764520, 27029: 18 under the peak; GDLM_MINISIDE)
  const w = GD.makeWorld([o(1338, 510, 200, {}, { flipX: true }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(!b.ceil && b.up < 0, "a floor slope that falls");
  const s = Object.assign(GD.startState(w), { x: b.x0 - 12, y: b.y1 - 9, vy: 0, mode: "ship", mini: true, grounded: false }); while (!s.dead && s.x < b.x0 + 12) GD.step(w, s, { press: false, held: s.vy < 0 });
  assert(s.dead && s.x + 4.5 >= b.x0 - 1e-3 && s.x + 4.5 < b.x0 + 1.5, "dead at its side: x " + (s.x - b.x0) + " " + s.why); }
{ // a mini cube that jumps on the tick a portal makes it big turns as after any jump, at the mini cube's pace (Gauntlet of World #1 83313115, 11470; GDLM_JUMPPORTAL)
  const w = GD.playWorld(GD.makeWorld([o(99, 330, 15), end], {})), go = (n, j) => { const s = Object.assign(GD.startState(w), { x: 250, y: 9, mini: true }), v = []; for (let k = 0; k < n; k++) { GD.step(w, s, { press: k === j, held: k >= j }); v.push({ ...s }); } return v; };
  let c = -1, v; for (let j = 20; j < 90 && c < 0; j++) { const q = go(60, j), k = q.findIndex(t => !t.mini); if (k > 0 && q[k].vy > 5 && q[k - 1].vy === 0) { c = k; v = q; } } assert(c > 0, "jumps and grows on one tick"); near(v[c].rot - v[c - 1].rot, 2.25, 0.01, "its first turn"); near(v[c + 9].rot - v[c + 8].rot, 2.25, 0.01, "and on"); }
{ // a spider a portal makes a cube in the air turns from the tick after the portal's; a UFO on the portal's own (Plasma Pulse Finale 38655495, 2448; GDLM_WALKCUBE)
  const go = m => { const w = GD.playWorld(GD.makeWorld([o(12, 330, 200), end], {})), s = Object.assign(GD.startState(w), { x: 290, y: 200, vy: -2, mode: m, grounded: false }), v = []; for (let k = 0; k < 40; k++) { GD.step(w, s, { press: false, held: false }); v.push({ ...s }); } const c = v.findIndex(q => q.mode === "cube"); return [v[c].rot, v[c + 1].rot]; };
  const a = go("spider"), b = go("ufo"); near(a[0], 0, 1e-6, "no turn on the portal's tick"); near(Math.abs(a[1]), 1.7308, 0.001, "then the cube's"); near(Math.abs(b[0]), 1.7308, 0.001, "a UFO at once"); }
{ // an upside-down cube a steep ceiling slope carries along eases towards the slope's angle (Plasma Pulse Finale 38655495, 1039-1050; GDLM_CARRYTURN)
  const w = GD.makeWorld([o(327, 330, 250, {}, { rot: -90 }), end], {}), b = w.items.find(q => q.kind === "slope"); assert(b.ceil && b.down > 0, "a ceiling slope that falls: " + b.down);
  const s = Object.assign(GD.startState(w), { x: b.x0 - 5, y: b.y1 - 23.8, vy: -11.4, sp: 1, mode: "cube", grav: -1, grounded: false, rot: 77, spin: -1.7308 }), A = Math.atan(b.rise) * 180 / Math.PI; let n = 0, r = s.rot;
  while (!s.dead && s.x < b.x1) { GD.step(w, s, { press: false, held: false }); if (s.udC === s.tick - 1) { n++; near(s.rot - A, (r - A) * (1 - 1 / (11.42 / 0.9 + 0.262)), 0.01, "eased"); } r = s.rot; } assert(n > 3, "carried: " + n); }
{ // a teleport's target in a group that follows player 2 (3016, key 200) by its parent (key 274), straight or through a second follow: player 1 is carried along beside him, and player 2 keeps his own x
  // (how Gauntlet of Spider #3 133405788 is built, 2656 on; UNMEASURED in GD but for the x: Haunted #2 110398067, 14588. GDLM_AFP2, GDLM_AFPARENT, GDLM_TPAF, GDLM_KEEPX2)
  const loop = [o(1268, 400, 300, { 51: "8" }), o(3022, 400, 330, { 51: "32", 57: "8", 62: "1", 87: "1", 345: "1", 346: "0" }), o(1268, 400, 360, { 51: "8", 57: "8", 62: "1", 87: "1", 63: "0.0001" })];
  const go = more => { const p = GD.run(GD.playWorld(GD.makeWorld([o(286, 200, 45, { 111: "1" }), ...loop, ...more, end], {})), [], { asGame: true, maxTicks: 500 }).path, n = p.findIndex(t => t.y > 200); assert(n > 0 && p[n].p2, "player 1 teleported in the dual"); return p.slice(n + 2); };
  const at = (v, dx, dy) => { assert(v.length > 100, "goes on: " + v.length); const X = t => t.p2.x !== undefined ? t.p2.x : t.x; for (const t of v) { assert(t.p2, "two players"); near(t.x - X(t), dx, 4, "beside player 2"); near(t.y - t.p2.y, dy, 12, "over him (a tick or two behind)"); } assert(X(v[99]) - X(v[0]) > 100, "player 2 flies on"); };
  at(go([o(3807, 260, 1000, { 57: "32.54" }), o(3807, 250, 700, { 57: "54", 274: "54" }), o(3016, 300, 600, { 51: "54", 200: "1" })]), 10, 300);
  at(go([o(3807, 260, 1000, { 57: "32.10" }), o(3807, 250, 700, { 57: "10", 274: "10" }), o(3807, 350, 800, { 57: "53.54" }), o(3807, 350, 750, { 57: "54", 274: "54" }), o(3016, 300, 600, { 51: "54", 200: "1" }), o(3016, 300, 630, { 51: "10", 71: "53" })]), 10, 350); }
{ // ... 5 under its peak too (run18zr, 27168; GDLM_MINISIDEDEEP=15)
  const w = GD.makeWorld([o(1338, 510, 200, {}, { flipX: true }), end], {}), b = w.items.find(q => q.kind === "slope"), s = Object.assign(GD.startState(w), { x: b.x0 - 12, y: b.y1 - 5, vy: 0, mode: "ship", mini: true, grounded: false });
  while (!s.dead && s.x < b.x0 + 12) GD.step(w, s, { press: false, held: s.vy < 0 }); assert(s.dead && s.x < b.x0, "dead at its side: " + (s.x - b.x0) + " " + (s.y - b.y1)); }
{ // a mini cube a portal makes big on the ground, or on a block in a lower cell than the portal's, is lifted onto its new size the tick after; on a block in the portal's own cell at once (Gauntlet of World #1 83313115, 13257; GDLM_GROWLATE)
  const go = (by, py) => { const w = GD.playWorld(GD.makeWorld([...(by ? [270, 300, 330, 360, 390].map(x => o(1, x, by)) : []), o(99, 330, py), end], {})), y0 = by ? by + 24 : 9, s = Object.assign(GD.startState(w), { x: 290, y: y0, mini: true, grounded: true, og: !by }), v = []; for (let k = 0; k < 30; k++) { GD.step(w, s, { press: false, held: false }); v.push({ ...s }); } const c = v.findIndex(q => !q.mini); assert(c > 1, "grows"); return [v[c].y - y0, v[c + 1].y - y0]; };
  assert.deepStrictEqual(go(0, 15), [0, 6], "on the ground"); assert.deepStrictEqual(go(195, 225), [0, 6], "on a block a cell lower"); assert.deepStrictEqual(go(225, 255), [6, 6], "in one cell: at once"); }
{ // a button down since before player 2 came, player 1 locked at that time, is not player 2's until the next press (Gauntlet of Spider #3 133405788, 3450; GDLM_P2OLDHOLD)
  const go = ev => GD.run(GD.playWorld(GD.makeWorld([o(2899, 45, 300, { 165: "1" }), o(13, 180, 45), o(286, 300, 45, { 111: "1" }), end], {})), ev, { asGame: true, maxTicks: 420 }).path.filter(s => s.p2).map(s => s.p2.vy * s.p2.grav);
  const old = go([{ tick: 20, type: "press" }]), none = go([{ tick: 20, type: "press" }, { tick: 180, type: "release" }]), again = go([{ tick: 20, type: "press" }, { tick: 250, type: "release" }, { tick: 255, type: "press" }]);
  assert(old.length > 60, "player 2 is there"); assert(old.slice(0, 25).every((v, i) => Math.abs(v - none[i]) < 1e-9), "the old hold does nothing"); assert(again.some((v, i) => Math.abs(v - none[i]) > 0.5), "a new press does"); }
{ // a falling UFO is set on the line of a hanging slope that falls ahead of it as its box reaches the slope, its speed kept (World #1 83313115, 15745; GDLM_FOREDOWN); pressed by it into a floor slope
  // that climbs ahead it goes on so and dies with its middle at that one's line (15757-15762; GDLM_UFOPINCH)
  const go = L => run([o(111, 60, 45), ...L], [90, 110, 130, 150].flatMap(k => [{ tick: k, type: "press" }, { tick: k + 3, type: "release" }])), T = 240, f = go([]).path, s = f[T], R = 15 * Math.SQRT2, x0 = s.x + 14.5, y1 = s.y + R - 4 - (x0 - s.x);
  assert(s.mode === "ufo" && s.vy < -2 && s.y > 95, "falling, high up"); const top = o(305, x0 + 15, y1 - 15, {}, { rot: -90 }), p = go([top]).path;
  near(p[T].y, s.y - 4, 0.01, "on the line drawn on before the slope"); near(p[T].vy, s.vy, 1e-6, "its own speed");
  const q = go([top, o(305, x0, y1 - 60, { 32: "2", 128: "2", 129: "2" })]), e = q.path[q.path.length - 1]; assert(e.dead && e.why === "slope", "squeezed: " + e.why); near(q.path[q.path.length - 3].vy, f[q.path.length - 3].vy, 1e-6, "falling at its own speed to the end"); }
{ // a spider up on a hanging slope's foot, thrown down by the pad there, is stopped by the block beside it the tick after (World #1 83313115, 18719-18722; GDLM_PADSLOPELAND)
  const X = 600, D = -284.75;
  const go = (T, pad) => run([o(1331, 60, 60), ...(pad ? [o(35, X, 402.75 + D, {}, { rot: 180 })] : []), o(1, X - 30, 419.75 + D), o(1, X, 419.75 + D), o(1744, X - 30.4, 464.57 + D, {}, { rot: -90, flipX: true }), o(1744, X + 27.6, 434.57 + D, {}, { rot: -270, flipX: true })], T ? [{ tick: T, type: "press" }] : []).path;
  const T = go(0, true).findIndex(s => s.x > X + 21.5), a = go(T, true), i = a.findIndex(s => s.act === "yellow pad"); assert(i > 0 && a[i].mode === "spider" && a[i].grav === -1, "thrown off the slope: " + (a[i] || a[a.length - 1]).act);
  near(a[i].vy, -9.6, 1e-6, "down"); near(a[i + 1].vy, 0, 1e-6, "and stopped"); near(a[i + 1].y, 404.75 + D - 13.5, 0.01, "under the block"); assert(a[i + 8].y < a[i + 1].y + 6, "not back on the slope"); }
{ // a hopping cube's head on a roof block counts for the jump snap: in a gap just his height, held at half speed, the roof's block 60 on and 60 over the floor's moves him 1 on (Haunted #2 110398067,
  // 20453; GDLM_HEADSHIFT); a portal that makes him a spider there lets him up to the roof, still (20486; GDLM_SHRINKROOF)
  const gap = ex => { const L = [...ex], v = []; for (let x = 15; x < 1500; x += 30) L.push(o(1, x, 15), o(1, x, 75), o(1859, x, 75));
    const w = GD.makeWorld([...L, end], {}), s = Object.assign(GD.startState(w), { x: 205, y: 45, vy: 0, sp: 0, grounded: true, mode: "cube" }); for (let k = 0; k < 90 && !s.dead; k++) { GD.step(w, s, { press: k === 20, held: k >= 20 }); v.push({ ...s }); } return v; };
  const p = gap([]), i = p.findIndex((s, k) => k && s.x - p[k - 1].x > 1.9); assert(i > 20, "moved on by the snap"); near(p[i].x - 2 * p[i - 1].x + p[i - 2].x, 1, 1e-3, "by 1"); near(p[i].x, 255, 2, "where the roof's block 60 on begins");
  const q = gap([o(1331, 290, 45)]), k = q.findIndex(s => s.mode === "spider"); assert(k > 20, "a spider, hopping"); near(q[k].y, 60 - 13.5, 1e-6, "up at the roof"); near(q[k].vy, 0, 1e-9, "still"); assert(q[k + 1].y < q[k].y && q[k + 1].y > q[k].y - 0.1, "then he falls"); }
{ // a spider a spider orb puts down on a block with a blue pad on it is thrown from its own step, not from the block's top (Haunted #2 110398067, 20642; GDLM_ORBSAT)
  const L = [o(1331, 60, 260), o(3004, 420, 200, {}, { flipY: true })]; for (let x = 15; x < 360; x += 30) L.push(o(1, x, 215)); for (let x = 345; x < 700; x += 30) L.push(o(1, x, 45), o(67, x, 63));
  const w = GD.makeWorld([...L, end], {}), s = Object.assign(GD.startState(w), { x: 300, y: 243.5, vy: 0, grounded: true, mode: "spider", grav: 1 }); let press = -1, was = null, hit = null;
  for (let t = 0; t < 200 && !hit && !s.dead; t++) { const on = s.x + 13.5 > 405; if (on && press < 0) press = t; was = { y: s.y, vy: s.vy }; GD.step(w, s, { press: on && press === t, held: on }); if (s.act === "blue pad") hit = s; }
  assert(hit, "the orb, then the pad"); near(hit.y, 73.5 - 1.129 * 0.225, 1e-3, "a step under where it stood"); }
{ // a mini ship whose box meets a falling slope's tall side with its foot 5.5 under the peak is set on the peak; the tall side of the ceiling slope over it is a wall to the small box
  // (Water #3 81764520, 27166 and 27167; GDLM_MINIPEAK, GDLM_CEILSIDE)
  const base = [o(13, 60, 60), o(101, 90, 60)], fly = L => run([...base, ...L], [{ tick: 100, type: "press" }, { tick: 190, type: "release" }]), f = fly([]).path, T = f.findIndex((s, i) => i > 200 && s.vy < -0.6), s = f[T];
  assert(s.mode === "ship" && s.mini, "a mini ship, falling"); const x0 = s.x + 8.9, y1 = s.y - 9 + 5.5, low = o(1339, x0 + 15, y1 - 30, {}, { rot: 90 }), high = o(1338, x0 + 15, y1 + 15, {}, { rot: 180 });
  const p = fly([low]).path; near(p[T].y, y1 + 9, 1e-6, "on the peak"); near(p[T].vy, 0, 1e-9, "still");
  const r = fly([o(1338, x0 + 15, s.y - 3.3 + 15, {}, { rot: 180 })]).path, e = r[r.length - 1]; assert(e.dead && e.why === "slope", "dead at the wall: " + e.why); near(e.x + 4.5, x0, 1.4, "as its small box meets it");
  assert(fly([low, high]).path.length < T + 9, "no way through where the two meet"); }
{ // a stop trigger that pauses a spawn loop's group (580 = 1) ends the wait it is in too, where nothing resumes it (Spider #3 133405788, 6519; GDLM_PAUSEWAIT)
  const p = run([o(1268, 60, 300, { 51: "5", 63: "0" }), o(1268, 0, 400, { 51: "5", 63: "0.1", 57: "5", 62: "1", 87: "1" }), o(1817, 0, 450, { 80: "1", 77: "1", 57: "5", 62: "1", 87: "1" }), o(1616, 500, 300, { 51: "5", 580: "1" })]).path;
  const at = x => ((p.find(q => q.x > x) || {}).it || {})[1] || 0; assert(at(480) > 5, "the loop counts: " + at(480)); assert(at(1200) - at(520) <= 0, "and stands still after the pause: " + at(520) + " -> " + at(1200)); }
{ // a teleport loop onto an object that follows player 2 puts player 1 where it was two ticks before (Spider #3 133405788, 3087 to 6518; GDLM_RIDELAG)
  const go = lag => { const L = [o(286, 200, 45, { 111: "1" }), o(1268, 400, 300, { 51: "8" }), o(3022, 400, 330, { 51: "32", 57: "8", 62: "1", 87: "1", 345: "1", 346: "0" }), o(1268, 400, 360, { 51: "8", 57: "8", 62: "1", 87: "1", 63: "0.0001" }), o(3807, 260, 1000, { 57: "32.54" }), o(3807, 250, 700, { 57: "54", 274: "54" }), o(3016, 300, 600, { 51: "54", 200: "1" })];
    const p = GD.run(GD.playWorld(GD.makeWorld([...L, end], {})), [], { asGame: true, maxTicks: 500 }).path, n = p.findIndex(t => t.y > 200), t = p[n + 60]; return t.x - t.p2.x; };
  near(go(), 10 - 2 * 1.29825 + 1.29825, 1.31, "two ticks behind the object 10 ahead"); assert(go() < 9, "behind it: " + go()); }
{ // in a level with trigger channels the triggers go by player 1's x too, not by player 2's who is ahead (Spider #3 133405788, 6537; GDLM_QUEUEP1)
  const w = GD.playWorld(GD.makeWorld([o(13, 60, 45), o(286, 100, 45, { 111: "1" }), o(1049, 700, 300, { 51: "5", 56: "0" }), o(1049, 20, 900, { 51: "6", 56: "0", 170: "3" }), o(1, 1500, 15, { 57: "5" }), end], {})), s = GD.startState(w); assert(w.trig.queue, "a level with channels");
  while (!s.p2 && !s.dead) GD.step(w, s, { press: false, held: false }); s.p2.x = s.x + 30; let n = 0; while (!(s.off && s.off["5"]) && !s.dead && n++ < 900) GD.step(w, s, { press: false, held: false });
  assert(s.off && s.off["5"], "fired"); assert(s.x >= 700, "by player 1: " + s.x); }
{ // such a ride goes by player 2's place a tick ago, two where the target follows a group that follows him; a block on the same chain is one tick less behind; and player 2's own touch on the loop's spawn
  // trigger starts it for player 1 (Spider #3 133405788 in GD, run18zy: 3083 to 6519 and 10299 to its death at 10770, each tick; GDLM_RIDELAG, GDLM_RIDEP2)
  const tp = { 51: "32", 57: "8", 62: "1", 87: "1", 345: "1", 346: "0" }, rest = [o(3022, 900, 330, tp), o(1268, 900, 360, { 51: "8", 57: "8", 62: "1", 87: "1", 63: "0.0001" })], A = { asGame: true, maxTicks: 260 };
  const two = [o(3807, 260, 1000, { 57: "32.10" }), o(3807, 250, 700, { 57: "10", 274: "10" }), o(3807, 350, 800, { 57: "53.54" }), o(3807, 350, 750, { 57: "54", 274: "54" }), o(3016, 100, 600, { 51: "54", 200: "1" }), o(3016, 100, 630, { 51: "10", 71: "53" })];
  const one = [o(3807, 260, 1000, { 57: "32.54" }), o(3807, 250, 700, { 57: "54", 274: "54" }), o(3016, 100, 600, { 51: "54", 200: "1" })], HX = t => t.p2.x !== undefined ? t.p2.x : t.x;
  const ride = (L, n) => { const w = GD.playWorld(GD.makeWorld([o(13, 60, 45), o(286, 200, 45, { 111: "1" }), o(1268, 400, 300, { 51: "8" }), ...rest, ...L, end], {})), p = GD.run(w, [], A).path, i = p.findIndex(t => t.p2 && t.y > 200); assert(i > 0, "rides"); const k = i + 12, v = 1.29825;
    near(p[k].x - v, HX(p[k - 1 - n]) + 10, 0.01, n + " behind across"); };
  ride(one, 1); ride(two, 2);
  // a mini player 1 who is not at the trigger yet, player 2 is: player 1 rides, player 2 flies on
  const w = GD.playWorld(GD.makeWorld([o(13, 60, 45), o(286, 200, 45, { 111: "1" }), o(1268, 500, 100, { 11: "1", 51: "8", 87: "1", 129: "20" }), ...rest, ...one, end], {})), s = GD.startState(w); while (!s.p2 && !s.dead) GD.step(w, s, { press: false, held: false });
  s.mini = true; s.p2.mini = false; const d = []; for (let k = 0; k < 300 && !s.dead; k++) { const was = s.p2.y; GD.step(w, s, { press: false, held: false }); d.push(Math.abs(s.p2.y - was)); if (s.y > 200) break; }
  assert(s.y > 500 && s.p2.y < 400 && d.every(v => v < 5), "player 1 is taken along, player 2 is not: " + s.y + " " + s.p2.y); }
{ // the gravity a teleport sets (354) is that player's alone: two robots in a dual, player 2 upside down, its 2902 sets it upright, player 1 stays as he is (Haunted #2 110398067 in GD, 22654; GDLM_TPALONE)
  const w = GD.playWorld(GD.makeWorld([o(745, 60, 45), o(286, 200, 45, { 111: "1" }), o(2902, 500, 300, { 51: "7", 354: "1" }), o(2064, 520, 600, { 57: "7" }), end], {})), s = GD.startState(w), go = () => GD.step(w, s, { press: false, held: false });
  while (!s.p2 && !s.dead) go(); while (s.x < 470) go(); assert(s.grounded && s.grav === 1 && s.p2.mode === "robot", "player 1 stands"); s.p2.y = 300; s.p2.vy = 0; s.p2.grav = -1; s.p2.grounded = false;
  for (let k = 0; k < 40 && s.p2.grav === -1; k++) go(); assert(s.p2.grav === 1 && s.p2.y > 500, "player 2 is teleported and turned upright"); for (let k = 0; k < 5; k++) go(); assert(s.grav === 1 && s.grounded, "player 1 is not turned"); }

{ // a time warp player 1 passes slows both, player 2 behind it in the same tick (the same play, 22946; GDLM_WARPDUAL)
  const w = GD.playWorld(GD.makeWorld([o(13, 60, 45), o(286, 200, 45, { 111: "1" }), o(1935, 600, 300, { 120: "0.5" }), end], {})), s = GD.startState(w); while (!s.p2 && !s.dead) GD.step(w, s, { press: false, held: false });
  s.p2.x = s.x - 100; let slow = 0; for (let k = 0; k < 400 && !s.dead; k++) { const a = s.x, b = s.p2.x; GD.step(w, s, { press: false, held: false }); near(s.p2.x - b, s.x - a, 0.002, "both as fast at " + a); if (s.x - a < 0.7) slow++; } assert(slow > 50, "slowed"); }

{ // ... and a lift under a player slows in the same tick as he does, not the one after (the same play; GDLM_WARPLIFT)
  const L = [o(901, 250, 300, { 51: "5", 28: "0", 29: "90", 10: "3", 30: "0" }), o(1935, 400, 300, { 120: "0.5" })]; for (let x = 105; x < 1200; x += 30) L.push(o(1, x, 15, { 57: "5" }));
  const p = run([o(35, 60, 2), ...L]).path, i = p.findIndex((s, k) => k > 50 && s.x - p[k - 1].x < 0.7); assert(i > 0 && p[i - 1].grounded, "on the lift as the warp comes"); const up = k => p[k].y - p[k - 1].y; assert(up(i - 1) > 0.05, "it rises");
  near(up(i), up(i - 1) / 2, 0.003, "half in the first slow tick"); near(up(i + 1), up(i - 1) / 2, 0.003, "and after it"); }

{ // a robot's held rise is a time: under a warp of 0.5 it lasts twice the ticks (the same play, 23252-23395; GDLM_WARPHOVER)
  const n = W => { const p = run([o(745, 60, 45), ...W], [{ tick: 150, type: "press" }]).path; let c = 0; for (let k = 155; k < 420 && p[k] && Math.abs(p[k].vy - p[154].vy) < 1e-6; k++) c++; return c; };
  const a = n([]), b = n([o(1935, 100, 300, { 120: "0.5" })]); assert(a > 55 && a < 70, "67 ticks: " + a); near(b - 4, 2 * a, 8, "twice as long"); }

{ // a ball whose press goes to a toggle orb turns from the button held: no gravity on that tick (Firework 75206202 in GD, run18aa2, 1730: -3.369, then -3.498; GDLM_BALLHELDT)
  const v = L => { const p = run([o(47, 60, 45), ...L], tap(200, 30)).path, i = p.findIndex(s => s.grav === -1); assert(i > 0, "turns"); return [p[i].vy, p[i + 1].vy - p[i].vy]; };
  const [a, g] = v([]), [b] = v([o(1594, 275, 30, { 51: "9" })]); near(a - b, g, 0.002, "a tick of gravity less"); assert(g > 0.05, "gravity"); }

{ // an area effect centred on player 1 stands by him in player 2's step too: a spike that is gone 90 behind player 1 lets player 2 through, 145 behind him (Haunted #2 110398067, 23764; GDLM_AREAWHO)
  const die = dx => { const w = GD.playWorld(GD.makeWorld([o(13, 60, 45), o(286, 200, 45, { 111: "1" }), o(3006, 150, 300, { 51: "47", 538: "-1", 220: "-60", 222: "30", 239: "600", 241: "1", 262: "1" }), o(8, 620, 105, { 57: "47" }), end], {})), s = GD.startState(w);
    while (!s.p2 && !s.dead) GD.step(w, s, { press: false, held: false }); s.p2.x = s.x + dx; for (let k = 0; k < 500 && !s.dead; k++) { s.y = 200; s.p2.y = 105; s.vy = s.p2.vy = 0; GD.step(w, s, { press: false, held: false }); } return s.dead ? s.why : "lives"; };
  assert.equal(die(-145), "lives", "gone as player 2 comes"); assert.equal(die(-20), "player 2: spike", "20 behind it still stands"); }

{ // a saw that is scaled and flipped both ways has a negative radius: harmless straight on, it kills past a corner of his box; flipped one way, or not scaled, it kills always (Firework 75206202, run18ac 3140-3146, run18ah 3134; GDLM_SAWFLIP2)
  const go = (p, y = 15) => { const w = GD.playWorld(GD.makeWorld([o(184, 400, y, p), end], {})), s = GD.startState(w); while (!s.dead && !s.done && s.x < 700) GD.step(w, s, { press: false, held: false }); return s.dead; };
  assert(go({ 128: "1.5", 129: "1.5" })); assert(go({ 4: "1", 128: "1.5", 129: "1.5" })); assert(go({ 4: "1", 5: "1" })); { const w = GD.playWorld(GD.makeWorld([o(184, 400, 15, { 4: "1", 5: "1", 128: "1.5", 129: "1.5" }), end], {})), s = GD.startState(w); while (!s.dead && !s.done && s.x < 700) GD.step(w, s, { press: false, held: false }); assert(s.dead && s.x > 384, "straight on only once its middle is in his box (GDLM_RNEGIN): " + s.x); } assert(go({ 4: "1", 5: "1", 128: "1.5", 129: "1.5" }, 45), "but at his corner"); }
{ // a seat that turns with player 2: a rotate trigger in follow mode gives it his drawn rotation, a second one 180 more once his gravity turns (events 10 and 11 hear him too); the one who rides it stands round him at that
  // angle, and its throw goes that way (Spider #3 133405788 in GD, run18ab, 10318-12065; GDLM_SEATTURN, GDLM_EVENTP2)
  const turn = { 51: "54", 71: "54", 10: "-1", 200: "1", 394: "1", 397: "1" };
  const L = [o(12, 60, 45), o(111, 90, 45), o(286, 200, 45, { 111: "1" }), o(3016, 100, 600, { 51: "54", 200: "1" }), o(3807, 250, 700, { 57: "54", 274: "54" }), o(3821, 250, 1000, { 57: "32.54" }), o(1346, 300, 900, turn),
    o(1268, 400, 300, { 51: "8" }), o(3022, 900, 330, { 51: "32", 57: "8", 62: "1", 87: "1", 345: "1", 346: "-8" }), o(1268, 900, 360, { 51: "8", 57: "8", 62: "1", 87: "1", 63: "0.0001" }),
    o(3604, 310, 900, { 51: "9", 430: "11" }), o(1346, 900, 900, { ...turn, 57: "9", 62: "1", 87: "1", 402: "180" }), o(10, 600, 500), end];
  const w = GD.playWorld(GD.makeWorld(L, {})), s = GD.startState(w), old = []; let n = 0, over = 0, under = 0;
  while (!s.dead && s.x < 700) { GD.step(w, s, { press: false, held: false }); const q = s.p2; if (!q) continue; q.y = 500; q.vy = 0; q.rot = -20; old.push([q.y, q.rot || 0]); if (!/teleport/.test(s.act || "") || old.length < 4) continue; n++;
    const [y, r] = old[old.length - 2], up = Math.cos(r * Math.PI / 180) * 300; if (s.y > y + 200) { over++; near(s.y - y, up, 9, "over him"); assert(s.vy < 0, "thrown down onto him"); } else { under++; near(s.y - y, -up, 9, "under him"); assert(s.vy > 0, "thrown up"); } }
  assert(n > 50 && over > 20 && under > 10, "over " + over + ", then under " + under); }
{ // a saw stretched one way reaches its larger scale all round (purple guy 152693010, 3650; GDLM_SAWROUND)
  const go = p => { const w = GD.playWorld(GD.makeWorld([o(1705, 400, 100, p), end], {})), s = GD.startState(w); while (!s.dead && !s.done && s.x < 700) GD.step(w, s, { press: false, held: false }); return s.dead; };
  assert(!go({}), "out of reach"); assert(go({ 128: "2.45", 129: "2.45" })); assert(go({ 128: "2.45", 129: "1" }), "its circle"); }
{ // 351 on a 747 = save offset: his place measured from the portal is added to the exit, in x too (Society 127323087, 3193; GDLM_TPSAVE)
  const go = p => { const w = GD.playWorld(GD.makeWorld([o(747, 400, 60, Object.assign({ 54: "300" }, p)), end], {})), s = GD.startState(w); let x, y; while (!s.dead && !s.done && s.x < 700) { x = s.x; y = s.y; GD.step(w, s, { press: false, held: false }); if (s.y > 200) return [s.x - x, s.y, y, x]; } };
  const [dx, y] = go({}), [dx1, y1, y0, x0] = go({ 351: "1" });
  assert(Math.abs(y - 360) < 1 && dx < 2, "his own x, the exit's height"); assert(Math.abs(y1 - (360 + y0 - 60)) < 1, "the height he had from the portal"); assert(Math.abs(dx1 - dx - (x0 + dx - 400)) < 0.01, "and the x"); }
{ // a UFO squeezed down between two parallel slopes too close for it sinks into the lower one, is thrown off the upper one's low end, held to the lower one from then on, its ride counted anew (Society 127323087 in GD, run18aj, 6117-6144; GDLM_UFOTUNNEL)
  const w = GD.playWorld(GD.makeWorld([o(111, 60, 45), o(1744, 165, 90, {}, { rot: 90 }), o(1744, 165, 150, {}, { rot: 90, flipX: true, flipY: true }), o(1744, 195, 90, {}, { rot: 90, flipY: true }), end], {})), s = GD.startState(w);
  while (s.mode !== "ufo") GD.step(w, s, { press: false, held: false }); Object.assign(s, { sp: 3, x: 150.026, y: 142.903, vy: 10.956, boost: true, grounded: false, wasHeld: true }); const at = {};
  for (let t = 1; t <= 27; t++) { GD.step(w, s, { press: false, held: true }); at[t] = [s.y, s.vy]; }
  const near = (t, y) => assert(Math.abs(at[t][0] - y) < 0.02, `tick ${t}: ${at[t]} for ${y}`);
  near(1, 142.506); near(5, 126.904); near(11, 105); near(12, 104.787); assert.strictEqual(at[12][1], -5.425); near(13, 102.783); near(15, 94.982); near(26, 135); assert.strictEqual(at[27][1], 6.904); }

{ // a lock to the player lasts its time by the warped clock: 1 s at half speed is 480 ticks (Haunted Gauntlet #2 110398067 in GD, run18ai, 22916-25896; GDLM_WARPLOCK)
  const far = x => { const w = GD.playWorld(GD.makeWorld([o(1, 900, 315, { 57: "5" }), o(901, 60, 400, { 51: "5", 10: "1", 58: "1" }), ...(x ? [o(1935, x, 400, { 120: "0.5" })] : []), end], {})), s = GD.startState(w); let n = 0;
    for (let t = 0, was = null; t < 900; t++) { GD.step(w, s, { press: false, held: false }); const q = GD.posedObjects(w, s).find(z => z.o.id === 1); const X = q ? q.o.x : 900; if (was !== null && X > was + 0.1) n++; was = X; } return n; };
  const a = far(0), b = far(65); assert(Math.abs(a - 240) <= 2, `${a} ticks at full speed`); assert(b >= 470 && b <= 482, `${b} ticks at half speed`); }

{ // a ship goes up through a passable block (key 134) from below, as the cube does; the breakable 143 stops it (Society 127323087, 33465,405; GDLM_PASSFLY)
  const top = (id, p) => { const w = GD.playWorld(GD.makeWorld([...[0, 1, 2, 3, 4, 5].map(i => o(id, 165 + 30 * i, 165, p)), end], { startMode: "ship" })), s = GD.startState(w); Object.assign(s, { mode: "ship", x: 150, y: 110, vy: 6, grounded: false }); let y = 0;
    for (let t = 0; t < 110; t++) { GD.step(w, s, { press: false, held: true }); if (s.x < 330) y = Math.max(y, s.y); } return y; };
  assert(top(1, { 134: "1" }) > 200, "passable: " + top(1, { 134: "1" })); assert(top(1, {}) <= 135.01, "plain: " + top(1, {})); assert(top(143, {}) <= 135.01, "breakable: " + top(143, {})); }

{ // the upright back of a falling slope kills a spider walking into it (Water #3 81764520 in GD, run18ak, 24020; GDLM_SLOPEBACK)
  const w = GD.playWorld(GD.makeWorld([o(1, 90, 15), o(1, 120, 15), o(1, 150, 15), o(1, 180, 15), o(1, 210, 15), o(1339, 255, 45, {}, { flipX: true }), end], { startMode: "spider" })), s = GD.startState(w); Object.assign(s, { mode: "spider", x: 100, y: 43.5, vy: 0, grounded: true });
  let n = 0; while (!s.dead && n++ < 200) GD.step(w, s, { press: false, held: false }); assert(s.dead && s.why === "slope" && s.x + 4.5 > 225 && s.x < 223, `${s.dead} ${s.why} ${s.x}`); }

{ // ... and an upside-down one under a roof flush with the peak (Plasma Pulse Finale 38655495 in GD, play 379, 19279; GDLM_SLOPEBACKUD)
  const w = GD.playWorld(GD.makeWorld([o(1, 90, 105), o(1, 120, 105), o(1, 150, 105), o(1, 180, 105), o(1, 210, 105), o(1, 240, 105), o(1, 270, 105), o(1, 300, 105), o(1339, 240, 60, {}, { rot: 90 }), end], { startMode: "spider" })), s = GD.startState(w);
  Object.assign(s, { mode: "spider", mini: true, grav: -1, x: 100, y: 81.9, vy: 0, grounded: true }); let n = 0; while (!s.dead && n++ < 200) GD.step(w, s, { press: false, held: false }); assert(s.dead && s.why === "slope" && s.x + 4.5 > 225 && s.x < 223, `${s.dead} ${s.why} ${s.x} ${s.y}`); }
{ // a press let go on the tick a portal takes him out of the wave takes no orb on the next, as one still held takes none (Amethyst 119550490 in GD, play 380, 6422-6423; GDLM_WAVEKEEP)
  const w = GD.playWorld(GD.makeWorld([o(111, 200, 105), o(141, 200, 115), end], { startMode: "wave" }));
  const go = late => { const s = GD.startState(w); Object.assign(s, { mode: "wave", x: 150, y: 90, vy: 0 }); let held = false, n = 0, was = "wave", left = -1;
    while (n++ < 60 && !s.dead) { const press = !held && left < 0 && s.x > 165; if (press) held = true; if (s.mode !== "wave" && left < 0) left = late; else if (left > 0) left--; if (left === 0) held = false; GD.step(w, s, { press, held }); if (/orb/.test(s.act || "")) return true; } return false; };
  assert(!go(0) && !go(9), "orb taken"); }
{ // a thin block standing out before a ceiling slope's low end catches the upside-down cube riding down it (Plasma Pulse Finale 38655495 in GD, play 388, 28367; GDLM_LOWBLOCK)
  const w = GD.playWorld(GD.makeWorld([o(1, 15, 225), o(1, 45, 225), o(1, 75, 225), { ...o(666, 105, 180), rot: -90 }, { ...o(475, 119.3, 165), rot: -90 }, end], {})), b = w.items.find(b => b.kind === "slope"), q = w.items.find(q => q.o.id === 475);
  assert(b.ceil && b.down > 0 && q.x0 < b.x1 - 1 && q.y0 === b.y0, JSON.stringify([b.ceil, b.down, b.x0, b.x1, b.y0, b.y1, q.x0, q.x1, q.y0]));
  const s = Object.assign(GD.startState(w), { mode: "cube", grav: -1, grounded: true, x: 60, y: 195, vy: 0 }); let last = s.y, at = null; for (let n = 0; n < 60 && !s.dead && at === null; n++) { last = s.y; GD.step(w, s, { press: false, held: false }); if (s.y === b.y0 - 15) at = [s.x, last - s.y]; }
  assert(at && at[1] > 8, "caught at once: " + JSON.stringify([at, s.y, s.why])); }
{ // a lock to the player's x gives the group his last step: a step further where his speed halves (Haunted #2 110398067 in GD, 22946; GDLM_LOCKSTEPX)
  const w = GD.playWorld(GD.makeWorld([o(1, 300, 15, { 57: "7" }), o(901, 60, 400, { 51: "7", 10: "10", 58: "1", 28: "0", 29: "0" }), o(1935, 120, 400, { 120: "0.5" }), end], {})), s = GD.startState(w); let n = 0, a = null, x1 = 0;
  while (n++ < 260 && !s.dead) { const x = s.x; GD.step(w, s, { press: false, held: false }); if (a === null && s.lockAt && Object.keys(s.lockAt).length) a = x1; x1 = x; }
  assert(a !== null, "no lock"); const L = Object.values(s.lockAt)[0]; assert(Math.abs(L[0] - a) < 0.01, `${L[0]} ${a}`); }
{ // the first tick of a robot's held rise counts at the time warp too (Haunted #2 110398067 in GD, 25598-25731: 134 ticks at half speed; GDLM_HOVERWARP1)
  const w = GD.playWorld(GD.makeWorld([o(1935, 30, 900, { 120: "0.5" }), end], { startMode: "robot" })), s = GD.startState(w); Object.assign(s, { mode: "robot", x: 100, y: 15, vy: 0, grounded: true });
  for (let i = 0; i < 5; i++) GD.step(w, s, { press: false, held: false }); GD.step(w, s, { press: true, held: true }); let k = 1, v = s.vy; while (k < 400) { GD.step(w, s, { press: false, held: true }); if (s.vy !== v) break; k++; }
  assert(k === 134, String(k)); }
{ // a 2902 in an area effect's group takes him 13.2 before its middle, not 15.5 (Haunted #2 110398067 in GD, 25949; GDLM_TPAREA)
  const run = area => { const w = GD.playWorld(GD.makeWorld([o(2902, 300, 45, { 51: "9", 57: "7" }), o(2064, 900, 45, { 57: "9" }), ...(area ? [o(3006, 2000, 400, { 51: "7", 71: "8", 222: "10", 28: "0", 29: "0" })] : []), end], {})), s = GD.startState(w); let x = 0, n = 0; while (s.x < 600 && n++ < 600) { x = s.x; GD.step(w, s, { press: false, held: false }); } return 300 - x; };
  const a = run(false), b = run(true); assert(a > 13.5 && b <= 14.6 && b < a, `${a} ${b}`); }

{ // on the tick a portal makes a wave a ship, a force block in the portal's cell is met with the wave's small box: the push comes a tick later (Society 127323087 in GD, 15901; GDLM_FORCEOLD)
  const go = () => { const w = GD.playWorld(GD.makeWorld([o(13, 304, 75), o(2069, 310, 75, { 149: "2.75" }), end], { startMode: "wave" })), s = GD.startState(w); Object.assign(s, { mode: "wave", x: 284, y: 75, vy: 0, grounded: false }); const V = []; let n = 0, on = false; while (n++ < 40 && V.length < 3) { GD.step(w, s, { press: false, held: false }); if (s.mode === "ship") V.push(+(s.fPend || 0).toFixed(3)); } return V; };
  const v = go(); assert(v[0] === 0 && v.some(z => z !== 0), v.join()); }

{ // a mini ship takes 1.25 times a ship's share of a force block, as the mini UFO (Society 127323087 in GD, 17553; GDLM_FORCEMINISHIP)
  const go = mini => { const at = f => run([o(13, 60, 45), ...(mini ? [o(101, 75, 45)] : []), o(2069, 330, 45, { 128: "14", 129: "30", 149: f })]).path, a = at("20"), b = at("0"), i = a.findIndex((s, k) => k > 60 && b[k] && s.vy !== b[k].vy); return a[i].vy - b[i].vy; };
  near(go(true) / go(false), 1.25, 0.02, "mini against full size"); }

{ // a lock to the player's x that fires on the level's first tick goes with him as a later one does, from where he stands then (Amethyst 119550490, watched in GD 2027-01-02; 142831332, 9215; GDLM_LOCKSTEPX, GDLM_LOCKFIRST)
  const off = x => { const w = GD.makeWorld([o(901, x, 300, { 51: "5", 28: "0", 29: "0", 10: "60", 58: "1" }), o(1, x + 400, 500, { 57: "5" }), end], {}), s = GD.run(w, []).path.find(q => q.x > 300); return GD.posedObjects(w, s).find(q => q.o.y === 500).o.x - x - 400 - s.x; };
  const a = off(0), t = off(150); assert(Math.abs(a - (t + 150)) < 1.4 && Math.abs(a) < 1e-6, "carried from the first tick: " + a + ", later: " + (t + 150)); }
{ // the press of a toggle orb that calls a stop trigger stops a lock to his x before that tick's step (Amethyst 119550490, 4764; GDLM_ORBSTOP)
  const go = orb => { const w = GD.playWorld(GD.makeWorld([o(901, -40, 300, { 51: "5", 57: "6", 28: "0", 29: "0", 10: "60", 58: "1" }), o(1616, -20, 320, { 51: "6", 57: "7", 62: "1" }), o(1594, 300, 40, { 51: "7", 56: "1" }), o(1, 400, 500, { 57: "5" }), end], {}));
    const p = GD.run(w, [{ tick: 225, type: "press" }, { tick: 230, type: "release" }]).path, i = p.findIndex(q => q.stopped), last = p[i + 20]; assert(i > 0, "the orb stops it"); return [GD.posedObjects(w, last).find(q => q.o.y === 500).o.x - 400, p[i - 1].x, p[i - 1].x - p[i - 2].x]; };
  const [at, x, st] = go(); near(at, x - 2 * st, 0.01, "left where he was before the tick of the press"); }

{ // a robot does not jump on a press let go in the air before he lands, as a ball, spider and UFO do not (Water #3 81764520 in GD, 28275; GDLM_ROBOTLET)
  const land = run([o(745, 90, 45), o(1, 300, 75), o(1, 330, 75), o(1, 360, 75)], [{ tick: 120, type: "press" }, { tick: 150, type: "release" }]).path, t = land.findIndex((s, i) => i > 160 && s.grounded && !land[i - 1].grounded) + 1; assert(t > 160, "he lands");
  const q = run([o(745, 90, 45), o(1, 300, 75), o(1, 330, 75), o(1, 360, 75)], [{ tick: 120, type: "press" }, { tick: 150, type: "release" }, { tick: t - 2, type: "press" }, { tick: t - 1, type: "release" }]).path;
  assert(!q.slice(t - 1, t + 20).some(s => s.act === "jump"), "the press let go before landing makes no jump"); }
{ // a spider that teleports on the tick he reaches a speed portal at his old place has its speed from the next tick (Water #3 81764520 in GD, 25692; GDLM_SPEEDHERE)
  const ob = [o(1331, 60, 45), o(1, 300, 195), o(1, 330, 195), o(1, 360, 195), o(1, 390, 195), o(200, 345, 30)], p0 = run(ob).path, t = p0.findIndex(s => s.sp === 0) + 1; assert(t > 100, "he reaches it");
  const w = GD.makeWorld([...ob, end], {}), slow = k => { const p = GD.run(w, [{ tick: k, type: "press" }, { tick: k + 3, type: "release" }], { path: true, asGame: true }).path, i = p.findIndex(s => s.act === "teleport"); assert(i > 0 && p[i].y > 100, "he teleports"); return p[i + 30].sp === 0 && i + 1; };
  const first = [-4, -3, -2, -1, 0, 1, 2, 3].map(d => slow(t + d)).find(Boolean); assert.equal(first, t, "the first teleport that still takes the speed is the one on the tick he reaches it"); }

{ // slopes as Digital Descent and Rever Au Fond showed them (2027-01-01), each from the recorded state
  const go = (objs, st, n, held) => { const w = GD.makeWorld([...objs, end], {}), s = Object.assign(GD.startState(w), { grounded: false, floorY: 0, ceilY: 900, grav: 1 }, st), P = []; for (let i = 0; i < n; i++) { GD.step(w, s, { press: false, held: !!(held && held(i)) }); P.push([s.x, s.y, s.vy, s.grounded]); } return P; };
  { // a ball past a ceiling slope's low end without a tick level with it is thrown down with its whole ride (37456092, 9385; GDLM_BALLPAST)
    const P = go([o(1746, 560, 259.03, {}, { flipY: true })], { mode: "ball", sp: 4, x: 542.298, y: 249.492, vy: 1.663 }, 24), i = P.findIndex((p, k) => k > 2 && p[2] < P[k - 1][2] - 0.5); assert(i > 0, "thrown"); near(P[i][2], -3.927, 0.35, "17 of 24 of the launch"); }
  { // a UFO dashing down over a block's end is the falling slope's there, and let go it slides on down, over the joint to the next slope too (108855943, 3407-3430; GDLM_DASHDOWN, GDLM_DASHDOWNON)
    const b = { 57: "2" }, P = go([o(1, 265, 345, b), o(371, 295, 345, {}, { flipX: true }), o(1, 295, 315, b), o(372, 340, 315, {}, { flipX: true })], { mode: "ufo", sp: 3, x: 288.944, y: 378.309, vy: -23.811, dashing: true, dashDeg: 76.09, dashAngle: -1.1967, wasHeld: true, buffered: true }, 20, i => i < 3);
    near(P[1][1], 368.369, 0.05, "on the slope's line"); near(P[10][1], 350.819, 0.05, "on down it"); near(P[16][1], 340.724, 1.1, "and down the next"); }
  { // a UFO a ceiling slope's low end throws down is thrown though a flat block is under him (108855943, 4800; GDLM_HELDFLAT)
    const P = go([o(372, 480, 255), o(1744, 495, 330, { 57: "2" }, { rot: 270 }), o(1, 525, 255, { 57: "2" })], { mode: "ufo", sp: 3, x: 503.578, y: 285.971, vy: 5.884 }, 4);
    near(P[1][2], -4.734, 0.002, "thrown"); near(P[1][1], 284.531, 0.02, "moved by his own speed"); near(P[2][1], 285, 0.01, "on the block a tick later"); } }

{ // two opposite gravity portals on one spot, met as a cube portal turns a spider into a cube there: the bigger box meets both a tick later, in the level string's order (Firework 75206202, 5799; GDLM_SPIDERBOX)
  const h = { 128: "0.5", 129: "0.5" }, objs = [o(10, 500, 375, h), o(12, 500, 375, h), o(11, 500, 375, h), end], w = GD.makeWorld(objs, {});
  const s = Object.assign(GD.startState(w), { mode: "spider", grounded: false, grav: -1, sp: 2, x: 476.17, y: 373.04, vy: 2.31 }); let n = 0; while (!s.dead && s.x < 494 && n++ < 60) GD.step(w, s, { press: false, held: false });
  assert.equal(s.mode, "cube"); assert.equal(s.grav, -1, "the later one has the last word"); }

{ // a mini ship upside down riding up a slope is not lifted by a thin block that begins 0.5 short of the slope's end (Water #3 81764520, 34070; GDLM_SHIPNEAREND)
  const w = GD.makeWorld([o(1338, 45, 285), o(1202, 75, 298.5), o(475, 74.5, 299.25, {}, { flipX: true, flipY: true }), end], {}), s = Object.assign(GD.startState(w), { mode: "ship", mini: true, grav: -1, grounded: false, sp: 3, x: 45.73, y: 298.458, vy: 0, slT: 2, cslRise: 1, cslY0: -300, cslXe: 60, slopeRise: -0.5, pin: 0, wasHeld: true });
  const ys = [s.y]; for (let i = 0; i < 4 && !s.dead; i++) { GD.step(w, s, { press: false, held: true }); ys.push(s.y); }
  assert.ok(!s.dead && ys.every((y, i) => !i || y - ys[i - 1] < 2.1), "up the line, never lifted: " + ys.map(y => y.toFixed(1))); }
{ // a yellow pad under a ceiling slope begins a UFO's ride anew: off the end he has the shortest ride's speed (Rever Au Fond 108855943, 5291-5293; GDLM_PADANEW)
  const S = x => o(371, x, 405, { 6: "180" }, { rot: 180, flipX: true }), w = GD.makeWorld([S(55), o(35, 70, 373, { 6: "180" }, { rot: 180 }), end], {}), s = Object.assign(GD.startState(w), { mode: "ufo", grounded: false, sp: 3, x: 61.1235, y: 377.663, vy: -2.43, slT: 30, cslRise: 1, cslY0: 390, cslXe: 70, pin: 0 });
  const v = []; for (let i = 0; i < 5 && !s.dead; i++) { GD.step(w, s, { press: false, held: false }); v.push(s.vy); }
  assert.ok(v.includes(16) && Math.min(...v) > -4, "no long ride's throw: " + v); }
{ // a UFO that flaps up into a slope's low end, its middle past it, is stopped and not thrown (the same play, 5294-5295; GDLM_PASTTOUCH)
  const w = GD.makeWorld([o(371, 55, 405, { 6: "180" }, { rot: 180, flipX: true }), end], {}), s = Object.assign(GD.startState(w), { mode: "ufo", grounded: false, sp: 3, x: 70.3, y: 374.531, vy: -3.337 });
  GD.step(w, s, { press: true, held: true }); assert.equal(s.vy, 0); GD.step(w, s, { press: false, held: true }); assert.ok(s.vy > -0.5, "not thrown: " + s.vy); }

{ // a mini ship upside down is thrown off a falling ceiling slope's low end as a big one (Water #3 81764520, 34397; GDLM_MINITIPUD)
  const w = GD.makeWorld([o(1338, 75, 525, { 6: "-90" }, { rot: -90 }), o(1338, 45, 555, { 6: "-90" }, { rot: -90 }), end], {}), s = Object.assign(GD.startState(w), { mode: "ship", mini: true, grav: -1, grounded: true, sp: 3, x: 79.227, y: 508.046, vy: -3.818, slT: 28, cslRise: 1, cslY0: 510, cslXe: 90, pin: 0, wasHeld: true });
  const v = []; for (let i = 0; i < 6 && !s.dead; i++) { GD.step(w, s, { press: false, held: true }); v.push(s.vy); }
  assert.ok(Math.min(...v) < -7, "thrown down: " + v); }
{ // a UFO that flaps on the tick a slope's end throws him down keeps the flap's way up (Rever Au Fond 108855943, 5293; GDLM_FLAPEND)
  const S = { rot: 180, flipX: true }, w = GD.makeWorld([o(371, 55, 405, { 6: "180" }, S), o(371, 55, 405, { 6: "180" }, S), end], {}), s = Object.assign(GD.startState(w), { mode: "ufo", grounded: false, sp: 3, x: 66.974, y: 375, vy: -2, slT: 1, cslRise: 1, cslY0: 390, cslXe: 70, cslEdge: 0, pin: 0 });
  GD.step(w, s, { press: true, held: true }); near(s.y, 376.546, 0.01, "the flap's way up"); near(s.vy, -3.337, 0.01, "and thrown"); }
{ // "controls on" with the button down turns a swing over though they were never off (the same level, 6503; GDLM_CTLAGAIN)
  const w = GD.makeWorld([o(2899, 30, 900, { 165: "-1", 199: "-1" }), end], {}), s = Object.assign(GD.startState(w), { mode: "swing", grounded: false, sp: 3, x: 26, y: 300, vy: -1.3, ring: false, wasHeld: true });
  for (let i = 0; i < 6; i++) GD.step(w, s, { press: false, held: true }); assert.equal(s.grav, -1); }

{ // a big wave coming down behind a 45 degree peak dies once its box is under the peak (126113673, 21382; 59075347, 6562; GDLM_CRESTBOX)
  const w = GD.makeWorld([o(1338, 45, 285), end], {}), s = Object.assign(GD.startState(w), { mode: "wave", grounded: false, sp: 3, x: 59.76, y: 307.85, vy: -7.8 });
  let n = 0; while (!s.dead && n++ < 12) GD.step(w, s, { press: false, held: false }); assert.ok(s.dead && s.x < 64.5, "dead just past the peak: " + s.dead + " " + s.x); }

{ // ... nor is he set up under a thin ceiling block that begins 0.5 short of a falling ceiling slope's end (the same level, 34393; GDLM_SHIPNEAREND)
  const w = GD.makeWorld([o(1338, 75, 525, { 6: "-90" }, { rot: -90 }), o(1338, 45, 555, { 6: "-90" }, { rot: -90 }), o(475, 104.5, 510.75, {}, {}), end], {}), s = Object.assign(GD.startState(w), { mode: "ship", mini: true, grav: -1, grounded: true, sp: 3, x: 77.277, y: 509.995, vy: 0, slT: 27, cslRise: 1, cslY0: 510, cslXe: 90, pin: 0 });
  const ys = [s.y]; for (let i = 0; i < 4 && !s.dead; i++) { GD.step(w, s, { press: false, held: false }); ys.push(s.y); }
  assert.ok(!s.dead && ys.every((y, i) => !i || ys[i - 1] - y < 2.1), "down the line, never set on: " + ys.map(y => y.toFixed(1))); }

{ // cut out of the play of 86407629.run18bb, tick 21549 on (GDLM_UDPASTHIGH)
  const w = GD.makeWorld([o(1339, 30, 59, {"6":"-180"}, {"rot":-180}), end], {}), s = Object.assign(GD.startState(w), {"mode":"cube","mini":true,"grav":-1,"sp":4,"vy":9.564,"x":62.098,"y":63.527});
  const ys = []; for (const [press, held] of [[0,0],[0,0],[0,0]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [66.186,67.385,68.584].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 86407629.run18bb, tick 16902 on (GDLM_WAVEUDFALL)
  const w = GD.makeWorld([o(1338, 75, 105, {"6":"-90"}, {"rot":-90}), o(1755, 75, 105, {"128":"1.25","129":"1.25"}, {}), end], {}), s = Object.assign(GD.startState(w), {"mode":"wave","grav":-1,"sp":0,"x":77.918,"y":89.242});
  const ys = []; for (const [press, held] of [[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [90.289,91.335,91.87,90.823,89.777,88.73,87.683].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 108855943.run18ba, tick 11022 on (GDLM_DASHBACK)
  const w = GD.makeWorld([o(1339, 75, 30, {"5":"1","6":"90"}, {"rot":90,"flipY":true}), o(1339, 105, 30, {"6":"90"}, {"rot":90}), end], {}), s = Object.assign(GD.startState(w), {"mode":"ball","mini":true,"sp":3,"dashing":true,"dashDeg":78.57,"x":83.484,"y":67.093});
  const ys = []; for (const [press, held] of [[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [69,63.642,69,63.642,69,63.642,69,63.642].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 108855943.run18ba, tick 10926 on (GDLM_DASHNOTAP)
  const w = GD.makeWorld([o(1339, 75, 57.627, {"5":"1","6":"90","57":"5"}, {"rot":90,"flipY":true}), o(1339, 105, 57.627, {"6":"90","57":"5"}, {"rot":90}), o(901, 56.359, 300, {"10":"10","28":"0","29":"149.673","30":"0","51":"5"}, {}), end], {}), s = Object.assign(GD.startState(w), {"mode":"ball","mini":true,"sp":3,"dashing":true,"x":76.359,"y":80.407});
  const ys = []; for (const [press, held] of [[0,1],[0,1],[0,1],[0,1],[0,1]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [84.369,88.33,96.751,96.812,96.871].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 108855943.run18ba, tick 9349 on (GDLM_DASHNEXT)
  const w = GD.makeWorld([o(1339, 75, 53.246, {"5":"1","6":"90","57":"5"}, {"rot":90,"flipY":true}), o(1339, 120, 98.246, {"4":"1","5":"1","6":"180","57":"5"}, {"rot":180,"flipX":true,"flipY":true}), o(901, 53.1, 300, {"10":"10","28":"0","29":"221.029","30":"0","51":"5"}, {}), end], {}), s = Object.assign(GD.startState(w), {"mode":"ball","grav":-1,"dashing":true,"x":73.1,"y":82.894});
  const ys = []; for (const [press, held] of [[0,1],[0,1],[0,1],[0,1],[0,1],[0,1]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [85.582,92.956,93.697,94.436,96.328,98.698].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 108855943.run18ba, tick 9441 on (GDLM_DASHNEXT)
  const w = GD.makeWorld([o(1339, 60, 43.683, {"4":"1","5":"1","6":"180","57":"5"}, {"rot":180,"flipX":true,"flipY":true}), o(1339, 120, 43.683, {"5":"1","6":"180","57":"5"}, {"rot":180,"flipY":true}), o(901, 52.502, 300, {"10":"10","28":"0","29":"74.085","30":"0","51":"5"}, {}), end], {}), s = Object.assign(GD.startState(w), {"mode":"ball","dashing":true,"x":72.502,"y":66.673});
  const ys = []; for (const [press, held] of [[0,1],[0,1],[0,1],[0,1],[0,1],[0,1]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [67.353,73.714,73.744,73.774,73.803,73.832].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 108855943.run18ba, tick 9344 on (GDLM_BALLPUSHED)
  const w = GD.makeWorld([o(201, 103, 144, {"128":"2","129":"2"}, {}), o(1339, 75, 52.773, {"5":"1","6":"90","57":"5"}, {"rot":90,"flipY":true}), o(901, 45.978, 300, {"10":"10","28":"0","29":"231.261","30":"0","51":"5"}, {}), end], {}), s = Object.assign(GD.startState(w), {"mode":"ball","grav":-1,"sp":2,"dashing":true,"x":65.978,"y":68.172});
  const ys = []; for (const [press, held] of [[0,1],[0,1],[0,1],[0,1]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [71.498,74.822,77.514,80.204].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 108855943.run18ba, tick 8739 on (GDLM_WAVEHEAD)
  const w = GD.makeWorld([o(47, 105, 15, {}, {}), o(1, 105, 78.342, {"57":"5"}, {}), o(101, 105, 15, {}, {}), end], {}), s = Object.assign(GD.startState(w), {"mode":"wave","sp":2,"x":81.941,"y":64.6});
  const ys = []; for (const [press, held] of [[0,0],[0,0],[0,0]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [48.342,47.586,46.801].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 19862531.run15, tick 4487 on (GDLM_WAVEBIGPUSH)
  const w = GD.makeWorld([o(12, 75, 15, {"6":"13"}, {"rot":13}), o(309, 75, 75, {"4":"1","6":"180"}, {"rot":180,"flipX":true}), end], {}), s = Object.assign(GD.startState(w), {"mode":"wave","sp":3,"x":64.683,"y":68.3});
  const ys = []; for (const [press, held] of [[0,0],[0,0],[0,0],[0,0]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [66.35,60.203,58.253,56.303].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 59075347.run18h, tick 6777 on (GDLM_WAVEBIGPUSH)
  const w = GD.makeWorld([o(111, 75, 15, {}, {}), o(666, 75, 60, {"6":"-90"}, {"rot":-90}), end], {}), s = Object.assign(GD.startState(w), {"mode":"wave","mini":true,"grav":-1,"sp":3,"x":62.91,"y":66.846});
  const ys = []; for (const [press, held] of [[0,1],[0,1],[0,1],[0,1]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [62.946,56.254,52.354,48.454].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }

{ // cut out of the play of 81764520.run18bc, tick 34394 on (GDLM_UDMINIOFF)
  const w = GD.makeWorld([o(1338, 75, 105, {"6":"-90"}, {"rot":-90}), end], {}), s = Object.assign(GD.startState(w), {"mode":"ship","mini":true,"grav":-1,"sp":3,"vy":-5.332,"slT":25,"x":83.125,"y":84.147});
  const ys = []; for (const [press, held] of [[0,1],[0,1],[0,0],[0,0]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [82.198,80.953,79.103,77.281].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // cut out of the play of 81764520.run18bc, tick 19079 on (GDLM_TOPOWN)
  const w = GD.makeWorld([o(1338, 75, 45, {}, {}), end], {}), s = Object.assign(GD.startState(w), {"mode":"ship","mini":true,"sp":3,"vy":3.313,"slT":14,"x":83.355,"y":66.083});
  const ys = []; for (const [press, held] of [[0,1],[0,1],[0,0],[0,0],[0,0]]) { if (s.dead) break; GD.step(w, s, { press: !!press, held: !!held }); ys.push(s.y); }
  [68.033,69,69.763,70.987,72.184].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }

{ // cut out of the play of our rated 142 (900000142.rated), tick 4308 on (GDLM_SHIPTIPFLAT)
  const w = GD.makeWorld([o(1338, 45, 45), o(1, 75, 45), end], {}), s = Object.assign(GD.startState(w), { mode: "ship", vy: -6.4, x: 65.625, y: 80.766 });
  const ys = []; for (let i = 0; i < 12; i++) { GD.step(w, s, { press: false, held: false }); ys.push(s.y); }
  [79.326,77.886,76.446,75.006,75,74.984,75.461,75.915,76.345,76.76,77.16,77.543].forEach((y, i) => near(ys[i], y, 0.03, "tick " + i)); assert(!s.dead); }
{ // a dual and a mode portal on one tick: player 2 is made in the old mode at the whole speed turned round, and takes the mode portal himself (GDLM_OLDMODE2)
  const two = () => { const w = GD.playWorld(GD.makeWorld([o(286, 200, 345), o(13, 196.5, 345), end], {})), s = Object.assign(GD.startState(w), { x: 155, y: 360, vy: -5, grounded: false });
    for (let i = 0; i < 60 && !s.p2; i++) GD.step(w, s, { press: false, held: false }); const v = s.p2.vy, m = s.p2.mode, a = s.vy; GD.step(w, s, { press: false, held: false }); return { m, v, a, m2: s.p2.mode, v2: s.p2.vy }; };
  const A = two(); assert.equal(A.m, "cube", "player 2 in the old mode"); assert.equal(A.m2, "ship", "in the new one a tick later"); near(A.v, -2 * A.a, 0.02, "the whole speed"); assert(A.v2 > A.v / 2, "halved after his own first step"); }
{ // a dual portal met in the middle of player 1's dash: player 2 does not dash along (GDLM_P2NODASH)
  const w = GD.playWorld(GD.makeWorld([o(286, 200, 345), end], {})), s = Object.assign(GD.startState(w), { x: 155, y: 360, vy: 0, grounded: false, dashing: true, dashAngle: 0, dashDeg: 0, buffered: true, wasHeld: true });
  for (let i = 0; i < 60 && !s.p2; i++) GD.step(w, s, { press: false, held: true }); assert(s.p2 && s.dashing, "split while dashing"); const y = s.p2.y; for (let i = 0; i < 6; i++) GD.step(w, s, { press: false, held: true });
  near(s.y, 360, 0.01, "player 1 dashes on"); assert(s.p2.y > y + 0.3, "player 2 falls: " + s.p2.y); }
{ // the ground under a zoom that eases: a ship let go is held there and falls faster on, one with the button down is set 1 over it, stopped (our rated 140 in GD, 5645-5675; GDLM_GROUNDEDGE)
  const fly = held => { const w = GD.playWorld(GD.makeWorld([o(1913, 400, 15, { 371: "0.8", 10: "0.5" }), o(1916, 10, 1500, { 28: "0", 29: "0", 10: "0" }), end], {})), s = Object.assign(GD.startState(w), { mode: "ship", x: 405, y: 15.5, vy: -3, grounded: false, sp: 1, floorY: 0, ceilY: 300, portalY: 45 });
    const out = []; for (let i = 0; i < 12; i++) { GD.step(w, s, { press: false, held }); out.push([s.y, s.vy]); } return out; };
  const a = fly(false), b = fly(true); near(a[11][0], 15, 0.001, "held at the ground"); assert(a[11][1] < -3.5, "falling faster on: " + a[11][1]); assert(b.some(q => q[0] === 16 && q[1] === 0), "set 1 over it: " + JSON.stringify(b.slice(0, 4))); }

{ // the roof of a band on the ground comes down with a later zoom in, 300 / zoom over the ground (our rated 141 in GD, 11065 on; GDLM_ROOFZOOM)
  const w = GD.playWorld(GD.makeWorld([o(1913, 100, 15, { 371: "0.8", 10: "0" }), o(1933, 300, 45), o(1913, 600, 15, { 371: "1", 10: "4" }), o(1916, 50, 1500, { 28: "0", 29: "0", 10: "0" }), o(1, 5200, 600), end], {})), s = Object.assign(GD.startState(w), { x: 200 });
  const roofs = []; for (let i = 0; i < 900 && !s.dead; i++) { GD.step(w, s, { press: false, held: false }); if (s.x > 500 && s.x < 590) roofs[0] = s.ceilY; if (s.x > 690 && s.x < 700) roofs[1] = s.ceilY; if (s.x > 690 && s.floorY > 0) break; }
  near(roofs[0], 375, 0.01, "as laid at zoom 0.8"); assert(roofs[1] < 374.5 && roofs[1] > 360, "on its way down with the floor still on the ground: " + roofs[1]); }
{ // an upside-down mini cube standing under blocks, level with a speed portal's lower half's edge: not in it; a hundredth matters (Firework 75206202, 13695; GDLM_LIFTMIN)
  const w = GD.makeWorld([o(1, 75, 91), o(1, 105, 91), o(1, 135, 91), o(1, 165, 91), o(203, 104.5, 44, { 128: "0.5", 129: "0.5" }), end], {}), s = Object.assign(GD.startState(w), { mode: "cube", mini: true, grav: -1, sp: 1, vy: 0, grounded: true, x: 78, y: 67 });
  for (let i = 0; i < 25; i++) GD.step(w, s, { press: false, held: false }); assert(!s.dead && s.x > 100, "under the blocks"); near(s.y, 67, 0.001, "level"); assert.equal(s.sp, 1, "the portal's edge is not met"); }

{ // an upside-down mini cube going off a level block's end where a ceiling slope climbs away, its line already past him: level to the block's end, then falls on freely (Tidal Wave 86407629, 21525; GDLM_LEVELFIRST)
  const w = GD.makeWorld([o(468, 170, 244.75), o(468, 200, 244.75), o(1339, 245, 259, {}, { rot: 180 }), o(1, 245, 450), end], {}), s = Object.assign(GD.startState(w), { mode: "cube", mini: true, grav: -1, sp: 4, vy: 0, grounded: true, x: 195.54, y: 235 });
  let off = null, y217 = null; for (let i = 0; i < 20 && !s.dead; i++) { GD.step(w, s, { press: false, held: false }); if (off === null && s.y > 235.001) off = s.x; if (y217 === null && s.x > 226) y217 = s.y; }
  assert(off > 224, "level till his back is off the block: left at " + off); assert(y217 < 236, "falls freely, not up the slope: " + y217); }

{ // an upside-down mini cube a ceiling slope's low end has just thrown down does not jump on the next tick's press (Tidal Wave 86407629, 21737; GDLM_LATETHROWN)
  const w = GD.makeWorld([o(1339, 240, 259), o(1, 5200, 600), end], {}), s = Object.assign(GD.startState(w), { mode: "cube", mini: true, grav: -1, sp: 4, vy: -7.392, grounded: false, og: true, tick: 100, x: 330, y: 200 });
  GD.step(w, s, { press: true, held: true }); assert(s.vy > -7.4 && s.vy < -7, "no jump: " + s.vy); }

{ // a cube rising with its front at the high end of a ceiling slope that falls the way it runs, its middle under that end and close to the line: dead as its box meets it (Firework 75206202, 16096; GDLM_HIGHTIP)
  const w = GD.makeWorld([o(1339, 330, 213, {}, { rot: 180, flipX: true }), end], {}), q = w.items.find(b => b.kind === "slope"), s = Object.assign(GD.startState(w), { mode: "cube", sp: 0, vy: 3.8, grounded: false, x: q.x0 - 15.5, y: q.y1 - 1.5 });
  assert(q.ceil && q.down > 0, "the slope lies as meant"); GD.step(w, s, { press: false, held: false }); assert(s.dead, "dead on touching"); }

{ // player 2 made while player 1, an upside-down mini spider, has just been teleported onto a ceiling: from the teleport's 1 on, turned round (Firework 75206202, 15859; GDLM_DROPLAND)
  const w = GD.makeWorld([o(1, 200, 495), o(1, 230, 495), o(286, 231.5, 460), end], {}), s = Object.assign(GD.startState(w), { mode: "spider", mini: true, grav: -1, sp: 4, vy: 1, grounded: false, tick: 100, x: 208.3, y: 471.9 });
  (GD.dualStep || GD.step)(w, s, { press: false, held: false }); assert(s.p2, "player 2 is there"); assert(s.grounded && s.p2.vy < -1.1 && s.p2.vy > -1.16, "player 2 leaves at once: " + s.p2.vy); }

{ // ... and as he teleports and stands within the very tick player 2 is made (Firework 75206202, 15860; GDLM_DROPLAND)
  const w = GD.makeWorld([o(1, 200, 315), o(1, 230, 315), o(1, 200, 285), o(1, 230, 285), o(1, 200, 495), o(1, 230, 495), o(286, 238, 460), end], {}), s = Object.assign(GD.startState(w), { mode: "spider", mini: true, grav: 1, sp: 4, vy: 0, grounded: true, wasG: true, tick: 100, x: 205, y: 338.1 });
  for (let i = 0; i < 6 && !s.p2; i++) (GD.dualStep || GD.step)(w, s, { press: i === 1, held: i === 1 }); assert(s.p2, "player 2 is there"); assert(s.y > 460 && s.p2.y > 460 && s.p2.vy < -1.1 && s.p2.vy > -1.16, "player 2 leaves the ceiling at once: " + s.p2.y + ", " + s.p2.vy); }

{ // a big wave flying down over a steep falling slope dies with the peak in its box, less than 5.71 straight across from its line (Digital Descent 37456092, 10325; GDLM_WAVEFALLBIG)
  const w = GD.makeWorld([o(1339, 330, 105, {}, { rot: 90 }), end], {}), q = w.items.find(b => b.kind === "slope"), s = Object.assign(GD.startState(w), { mode: "wave", sp: 4, vy: -9.6, grounded: false, tick: 100, x: q.x0 + 1.87, y: q.y1 + 5.13 });
  assert(!q.ceil && q.up < 0 && Math.abs(q.rise - 2) < 0.01, "the slope lies as meant"); GD.step(w, s, { press: false, held: false }); assert(s.dead, "dead on the peak: " + s.x + ", " + s.y); }

{ // a saw scaled and flipped both ways: nothing beside him, dead once its middle is inside his box (Tidal Wave 86407629, 25578; GDLM_RNEGIN)
  const w = GD.makeWorld([o(1703, 300, 300, { 4: "1", 5: "1", 128: "0.4", 129: "0.4" }, { rot: 45, flipX: true, flipY: true }), o(1, 300, 600), end], {}), s = Object.assign(GD.startState(w), { mode: "wave", sp: 4, vy: -9.6, grounded: false, tick: 100, x: 291.72, y: 303.53 });
  GD.step(w, s, { press: false, held: false }); assert(!s.dead, "5.9 beside it: alive"); GD.step(w, s, { press: false, held: false }); assert(s.dead, "its middle in his box: dead"); }

{ // a UFO thrown up beside a block its group moved long ago is not set on it, nor is a falling ball left in the side of one that sinks: 10 deep or less it is set under it at its own speed (Firework 75206202, 16176, 16267; GDLM_RISERESTUFO, GDLM_PUSHTEN)
  const go = (mode, y, vy, secs, want) => { const w = GD.playWorld(GD.makeWorld([o(901, 30, 15, { 28: "0", 29: "-10", 10: secs, 30: "0", 51: "7" }), o(1, 400, 300, { 57: "7" }), o(1, 400, 900), end], {})), s = GD.startState(w);
    while (s.x < 371.5 && !s.dead) { s.y = 500; s.vy = 0; s.mode = "ufo"; s.floorY = 0; s.ceilY = 800; GD.step(w, s, { press: false, held: false }); }
    const q = GD.posedObjects(w, s).find(e => e.o.id === 1 && e.o.y < 600).o; Object.assign(s, { mode, vy, y: want(q.y), grounded: false }); GD.step(w, s, { press: false, held: false }); return [s.y, s.vy, q.y, s.why]; };
  const u = go("ufo", 0, 6.27, "0.2", y => y + 30 - 2.2); assert(u[0] > u[2] + 28.5 && u[0] < u[2] + 29.9 && !u[3], "flies on beside it: " + u);
  const b = go("ball", 0, -3.4, "4", y => y - 15 - 15 + 9.9); assert(Math.abs(b[0] - (b[2] - 30)) < 0.6, "set under the sinking block: " + b); }

{ // a flipped mini wave on D tiles diving at the point a 2:1 floor slope and a 2:1 ceiling slope share, its middle over it: carried up the floor one, 3 / cos over its line, dead two ticks after the last tile (Digital Descent 37456092, player 2, 11138-11142; GDLM_WEDGEOVER, GDLM_DKEEP)
  const w = GD.makeWorld([o(1339, 315, 270, { 4: "1", 5: "1" }, { rot: -270, flipX: true, flipY: true }), o(1339, 315, 330, { 5: "1" }, { rot: -270, flipY: true }), o(1755, 315, 285), o(1, 400, 900), end], {});
  const s = Object.assign(GD.startState(w), { mode: "wave", mini: true, grav: -1, sp: 3, vy: -7.8, grounded: false, tick: 100, x: 296.525, y: 306.075, buffered: true, wasHeld: true, ring: true, floorY: 120, ceilY: 420 }), ys = [];
  for (let i = 0; i < 4 && !s.dead; i++) { GD.step(w, s, { press: false, held: true }); ys.push(s.dead ? "dead" : +s.y.toFixed(2)); }
  assert(Math.abs(ys[0] - 303.66) < 0.05 && Math.abs(ys[1] - 307.56) < 0.05 && Math.abs(ys[2] - 311.45) < 0.05 && ys[3] === "dead", "up the floor slope: " + ys); }

{ // a wave sliding down a 45-degree ceiling slope on D tiles for 26 ticks, made an upside-down ship at its end, is thrown off by the whole ride; between that end and a floor slope's, 30 lower, it lifts off freely (Tidal Wave 86407629, 31224-31232; GDLM_WAVECOUNT, GDLM_UNDERIT)
  const w = GD.makeWorld([o(1338, 315, 285), o(1338, 315, 345, {}, { rot: -90 }), o(1755, 315, 345), o(1755, 315, 285), o(13, 341, 315, { 32: "0.5" }), o(11, 341, 313, { 32: "0.65" }), o(1903, 345, 337), o(1, 600, 900), end], {});
  const q = w.items.find(b => b.o.y === 345 && b.o.id === 1338); assert(q.ceil && q.down > 0, "the slope lies as meant");
  const s = Object.assign(GD.startState(w), { mode: "wave", sp: 0, vy: 0, grounded: false, tick: 100, x: 301, y: 351.9, buffered: true, wasHeld: true, ring: true, floorY: 180, ceilY: 480 }), L = [];
  while (!s.dead && s.x < 352) { const held = s.mode === "wave"; GD.step(w, s, { press: false, held }); L.push([s.mode, +s.y.toFixed(3), +s.vy.toFixed(3)]); }
  const k = L.findIndex(a => a[0] === "ship"); assert(!s.dead && k > 0, "a ship by then: " + s.why);
  assert(L.slice(k, k + 4).some(a => a[2] === -4.477), "the whole throw: " + JSON.stringify(L.slice(k, k + 8))); const e = L.findIndex(a => a[2] === 2); assert(e > k && !L.slice(e).some(a => a[2] < 0), "up off the lower end, not thrown to and fro: " + JSON.stringify(L.slice(k, k + 9))); }

{ // an upside-down wave rising at the end of a level block with a D tile, a steep ceiling slope climbing away behind it: the block stops him 5 under it and he flies on freely (Digital Descent 37456092, 11080-11082, player 2; GDLM_WAVEBLOCKEND)
  const w = GD.makeWorld([o(207, 105, 344.875), o(1755, 105, 344.875), o(1339, 135, 359.875, {}, { rot: -270, flipX: true }), o(1, 600, 900), end], {});
  const s = Object.assign(GD.startState(w), { mode: "wave", grav: -1, sp: 3, vy: 7.8, grounded: false, tick: 100, x: 121.521, y: 323.326, floorY: 150, ceilY: 450 }), ys = [];
  for (let i = 0; i < 3; i++) { GD.step(w, s, { press: false, held: false }); ys.push(s.y); } assert(!s.dead);
  [324.875, 326.825, 328.775].forEach((y, i) => near(ys[i], y, 0.02, "stopped by the block, then free: " + ys)); }

{ // the same place as two above with the button kept down: the ceiling slope's end had the ship the tick before, and it is still let be 0.47 into the floor slope's tip (Tidal Wave 86407629, 31226-31228; GDLM_UNDERIT)
  const w = GD.makeWorld([o(1338, 315, 285), o(1338, 315, 345, {}, { rot: -90 }), o(1755, 315, 345), o(1755, 315, 285), o(13, 341, 315, { 32: "0.5" }), o(11, 341, 313, { 32: "0.65" }), o(1903, 345, 337), o(1, 600, 900), end], {});
  const s = Object.assign(GD.startState(w), { mode: "wave", sp: 0, vy: 0, grounded: false, tick: 100, x: 301, y: 351.9, buffered: true, wasHeld: true, ring: true, floorY: 180, ceilY: 480 }), L = [];
  while (!s.dead && s.x < 352) { GD.step(w, s, { press: false, held: true }); L.push([s.mode, +s.y.toFixed(3), +s.vy.toFixed(3)]); }
  const k = L.findIndex(a => a[0] === "ship"); assert(!s.dead && k > 0); const d = L.slice(k).findIndex(a => a[2] === -4.477); assert(d > 0 && Math.abs(L[k + d][1] - L[k + d - 1][1] + 0.469) < 0.01, "pressed into the tip and let be: " + JSON.stringify(L.slice(k, k + 8))); }

{ // the turn a dash hides keeps the way the dash began through a gravity portal, and a dash without a drawn frame has turned nothing (Tidal Wave 86407629, 30509-30558 and 22900; 29094196, 3314; GDLM_DASHSTART)
  const dash = (n, tick, objs) => { const w = GD.makeWorld([...objs, o(1, 900, 900), end], {}), s = Object.assign(GD.startState(w), { mode: "cube", grav: 1, sp: 0, y: 300, x: 100, vy: 0, grounded: false, dashing: true, dashDeg: 0, dashAngle: 0, tick, wasHeld: true, buffered: false });
    for (let i = 0; i < n; i++) GD.step(w, s, { press: false, held: true }); const g = s.grav; GD.step(w, s, { press: false, held: false }); assert(!s.dead && !s.dashing, "the dash is over"); return [g, s.rot]; };
  const plain = dash(60, 100, []), turned = dash(60, 100, [o(11, 130, 300)]); assert(plain[0] === 1 && turned[0] === -1, "the portal took him"); near(plain[1], 224, 0.01, "15 frames, the first left out"); near(turned[1], plain[1], 0.01, "the same way round");
  near(dash(1, 100, [])[1], 0, 0.01, "no drawn frame, no turn"); }

{ // a flipped wave on D tiles that leaves a thin line while its box comes in under the side of a lower block is set under that one, the slope ending there does not lift it (Digital Descent 37456092, player 2, 11152-11154; GDLM_WAVEINUNDER)
  const w = GD.makeWorld([o(1339, 105, 299.875, {}, { rot: -90 }), o(1755, 105, 284.875), o(468, 133, 274.625, {}, { rot: -180 }), o(1, 135, 285), o(1755, 135, 284.875), o(1, 600, 900), end], {});
  const sl = w.items.find(q => q.o.id === 1339); assert(sl.ceil && sl.down > 0, "the slope lies as meant: " + sl.down);
  const s = Object.assign(GD.startState(w), { mode: "wave", grav: -1, sp: 3, vy: 7.8, grounded: false, tick: 100, x: 111.865, y: 267.825, floorY: 150, ceilY: 450, wasHeld: false }), ys = [];
  for (let i = 0; i < 3; i++) { GD.step(w, s, { press: i === 1, held: i >= 1 }); ys.push(s.y); } assert(!s.dead, s.why);
  [268.875, 264.875, 262.925].forEach((y, i) => near(ys[i], y, 0.13, "under the next block: " + ys)); }

{ // thrown off a floor slope's end, an upside-down ship pushed under it by a pink orb stays 0.9 in, a whole unit is let be (Tidal Wave 86407629, 31238-31242; GDLM_EDGEDEEP)
  const w = GD.makeWorld([o(1338, 315, 285), o(1338, 315, 345, {}, { rot: -90 }), o(1755, 315, 345), o(1755, 315, 285), o(13, 341, 315, { 32: "0.5" }), o(11, 341, 313, { 32: "0.65" }), o(141, 345, 315), o(1, 600, 900), end], {});
  const s = Object.assign(GD.startState(w), { mode: "ship", grav: -1, sp: 0, vy: -0.774, grounded: false, tick: 100, x: 342.609, y: 314.129, buffered: false, wasHeld: true, ring: false, floorY: 180, ceilY: 480 }), L = [];
  for (const [press, held] of [[0, 0], [1, 1], [0, 1]]) { GD.step(w, s, { press: !!press, held: !!held }); L.push(+s.y.toFixed(3)); } assert(!s.dead, s.why);
  near(L[0], 315, 0.01, "set on the end: " + L); near(L[1], 314.097, 0.01, "0.9 in, let be: " + L); }

{ // a big wave just past a rising slope's peak dies with its back corner 0.87 deep in the slope, upside down too, and lives 0.69 deep (Digital Descent 37456092, 11625; GDLM_WAVEBACKLOW)
  const go = (id, grav, deep) => { const w = GD.makeWorld([o(id, 330, 105), end], {}), q = w.items.find(b => b.kind === "slope"), at = (x, y) => Object.assign(GD.startState(w), { mode: "wave", grav, vy: -6.457, grounded: false, tick: 100, x, y });
    assert(!q.ceil && q.up > 0, "the slope lies as meant"); const held = grav === -1, far = at(900, 500); GD.step(w, far, { press: false, held });
    assert(far.vy < 0, "it flies down"); const X = q.x1 + 4.56, Y = q.y1 - 0.44 * q.rise - deep + 5, s = at(X - (far.x - 900), Y - (far.y - 500)); GD.step(w, s, { press: false, held }); return s.dead; };
  assert(go(1339, -1, 0.87) && go(1339, 1, 0.87), "0.87 deep: dead"); assert(!go(1339, -1, 0.69) && !go(1338, 1, 0.69), "0.69 deep: alive"); }

{ // an orb a mini wave passed by on its last tick is not in a cube's reach two ticks later; a cube that was there takes it (Digital Descent 37456092, 12472; GDLM_WAVEWAS)
  const go = was => { const w = GD.makeWorld([o(1333, 330, 269.5), end], {}), s = Object.assign(GD.startState(w), { mode: was, mini: true, mini0: true, mode0: was, sp: 3, vy: -7.8, grounded: false, tick: 100, x: 310, y: 245.7, floorY: 0, ceilY: 600 });
    GD.step(w, s, { press: false, held: false }); Object.assign(s, { mode: "cube", mode0: was, x: 311.95, y: 241.8, vy: -3.9 }); GD.step(w, s, { press: true, held: true }); return s.vy; };
  assert(go("cube") > 5, "the cube's own touch counts: " + go("cube")); assert(go("wave") < 0, "the wave's does not: " + go("wave")); }

{ // a cube whose head a block stops right after a gravity turn does not turn until it falls faster than 2 x gravity (Digital Descent 37456092, 15199-15209; GDLM_FLIPSTILL)
  const w = GD.playWorld(GD.makeWorld([o(1, 420, 200), o(1, 450, 200), end], {})), s = Object.assign(GD.startState(w), { mode: "cube", grounded: false, grav: -1, gvS: -1, x: 415, y: 224, vy: -5, rot: 20 }); s.gvT = s.tick - 10;
  const R = []; for (let k = 0; k < 18; k++) { const r = s.rot; GD.step(w, s, { press: false, held: false }); R.push([s.vy, Math.abs(s.rot - r) > 0.01]); } assert(!s.dead);
  const i = R.findIndex(r => r[0] === 0), n = R.slice(i + 1).findIndex(r => r[1]); assert(i > 0 && R[i - 1][1], "turning, then stopped"); assert.strictEqual(n, 9, "nine ticks still"); }

{ // a flipped full-size cube coming down on the high end of a falling 2:1 slope dies as its rear corner goes under the line; on a 1:1 slope it lives (Digital Descent 37456092, 15467; GDLM_STEEPREAR)
  const go = (id, rot, flipX) => { const w = GD.makeWorld([o(id, 400, 300, {}, { rot, flipX }), end], {}), q = w.items.find(z => z.kind === "slope"); assert(q.up < 0 && !q.ceil, "a floor falling ahead");
    const at = (c, d) => { const s = Object.assign(GD.startState(w), { mode: "cube", grav: -1, sp: 1, vy: -3.9, grounded: false, tick: 100, x: q.x0 + 15 + c, y: q.y1 + 15 - q.rise * 0.8 - d }); GD.step(w, s, { press: false, held: false }); return s.dead; };
    return [at(-0.8, 0.4), at(-0.8, -3)]; };
  const steep = go(1339, 90), even = go(1338, 90); assert(steep[0], "2:1, under the line: dead"); assert(!steep[1], "over it: alive"); assert(!even[0], "1:1: alive"); }

{ // an upright mini cube falling slower than the 2:1 ceiling slope that comes down ahead is set 9 / cos under its line, its speed kept (Digital Descent 37456092, 16203; GDLM_MINIPUSH); a speed portal
  // of the next 100-unit column has it on that very tick (16204; GDLM_DOWNCELL)
  const go = portal => { const w = GD.playWorld(GD.makeWorld([o(1339, 394.4, 509, {}, { rot: -90 }), ...(portal ? [o(201, 412.4, 434)] : []), end], {})), q = w.items.find(z => z.kind === "slope"); assert(q.ceil && q.down > 0 && q.rise === 2, "a ceiling falling ahead");
    const s = Object.assign(GD.startState(w), { mode: "cube", mini: true, mini0: true, mode0: "cube", sp: 3, grounded: false, tick: 100, x: 401.86, y: 473.95, vy: -5.628 }); GD.step(w, s, { press: false, held: false });
    assert(!s.dead, s.why); near(s.y, q.y1 - (s.x - q.x0) * 2 - 9 * Math.sqrt(5), 0.01, "9 / cos under the line: " + s.y); near(s.vy, -5.844, 0.001, "its speed kept"); return s; };
  const a = go(false), b = go(true); assert.strictEqual(a.sp, 3); assert(b.sp !== 3, "the portal has it at once"); }

{ // a flipped mini wave diving along a 2:1 falling slope 12.1 over its line flies on, 7.15 over it it dies (Digital Descent 37456092, 16522; Acheron 73667628, 4627; GDLM_SIDECUT)
  const go = d => { const w = GD.playWorld(GD.makeWorld([o(1339, 415, 299, {}, { rot: 90 }), end], {})), q = w.items.find(z => z.kind === "slope"); assert(q.up < 0 && q.rise === 2);
    const s = Object.assign(GD.startState(w), { mode: "wave", mode0: "wave", mini: true, mini0: true, grav: -1, sp: 3, grounded: false, tick: 100, x: q.x0 + 8, y: q.y1 - 16 + d, vy: -9.6 }); let n = 0; while (!s.dead && n++ < 5) GD.step(w, s, { press: false, held: true }); return s; };
  assert(!go(12.1).dead, "12.1 over: alive"); assert(go(7).dead, "7 over: dead"); }

{ // upside down soon after a gravity change: of two blocks his head is in the farther stops him, and squeezed into the block at his feet he stands at once; with the first block alone he falls, and in a gap just
  // his own height he stands a tick later (upright at once) (Digital Descent 37456092, 20579, 20582, 20368, 20271; GDLM_TWOHEADS)
  const go = (objs, set) => { const w = GD.playWorld(GD.makeWorld([...objs, end], {})), s = Object.assign(GD.startState(w), { mode: "cube", mode0: "cube", grav: -1, gvS: -1, sp: 3, grounded: false }, set); s.gvT = s.tick - 5; GD.step(w, s, { press: false, held: true }); assert(!s.dead, s.why); return s; };
  const mini = { mini: true, mini0: true, x: 413, y: 471.1, vy: -8.552 }, a = o(1, 415, 450), roof = o(1, 415, 499), b = o(1, 414, 451.16);
  let s = go([roof, a, b], mini); near(s.y, 475, 1e-3, "on the roof: " + s.y); assert(s.grounded, "stands"); s = go([roof, a], mini); near(s.y, 474, 1e-3, "on the first block: " + s.y); assert(!s.grounded, "in the air");
  const gap = grav => go([o(1, 415, 436), o(1, 415, 496)], { grav, gvS: grav, x: 410, y: 466 + grav * 9.6, vy: grav * 10.6 }); s = gap(-1); near(s.y, 466, 1e-3); assert(!s.grounded, "upside down a tick later"); s = gap(1); near(s.y, 466, 1e-3); assert(s.grounded, "upright at once"); }

{ // a mini wave diving past a 45-degree falling slope dies with its back corner 1.27 deep in it, 0.9 deep it lives (Digital Descent 37456092, 23859; GDLM_FALLCUT)
  const go = deep => { const w = GD.playWorld(GD.makeWorld([o(1338, 415, 675.5, {}, { rot: 90 }), end], {})), q = w.items.find(z => z.kind === "slope"); assert(!q.ceil && q.up < 0 && q.rise === 1); const x = q.x1 + 0.53, y = q.y0 + 2.47 - deep + 3;
    const s = Object.assign(GD.startState(w), { mode: "wave", mode0: "wave", mini: true, mini0: true, grav: -1, sp: 4, grounded: false, tick: 100, x: x - 2.398, y: y + 4.8, vy: -9.6 }); GD.step(w, s, { press: false, held: true }); near(s.y, y, 0.01); return s.dead; };
  assert(go(1.27), "1.27 deep: dead"); assert(!go(0.9), "0.9 deep: alive"); }

{ // of two teleport portals on one spot the first in the level's order takes him, though its group is switched or moved (Digital Descent 37456092, 24424; GDLM_TPWALK)
  const go = swap => { const a = o(747, 415, 105, { 54: "310", 57: "359" }, { rot: 90, groups: [359] }), b = o(747, 415, 105, { 54: "370" }, { rot: 90 });
    const w = GD.playWorld(GD.makeWorld([...(swap ? [b, a] : [a, b]), { id: 1049, x: 5000, y: 15, props: { 51: "359" } }, end], {}));
    const s = Object.assign(GD.startState(w), { mode: "cube", mode0: "cube", mini: true, mini0: true, grav: 1, sp: 3, grounded: false, tick: 100, x: 413, y: 116, vy: -15 }); GD.step(w, s, { press: false, held: false }); return s.y; };
  near(go(false), 415, 1e-3, "the switched one first: " + go(false)); near(go(true), 475, 1e-3, "the plain one first"); }

{ // a saw beside him is measured to the corner of his box, level with him too: a small one does nothing from the side until its middle is at his edge; under or over him it has its whole radius (our sawlab, saw 188; GDLM_SAWCORNER)
  const go = (sx, sy) => { const w = GD.playWorld(GD.makeWorld([o(188, 600, 200), end], {})), s = Object.assign(GD.startState(w), { mode: "ship", mode0: "ship", grav: 1, sp: 1, grounded: false, tick: 100, x: 600 - sx - 1.298, y: 200 - sy, vy: 0 }); GD.step(w, s, { press: false, held: false }); return s.dead; };
  assert(!go(15.8, 0), "15.8 straight ahead: alive"); assert(go(14.5, 0), "14.5: dead"); assert(go(0, 27.3), "27.3 above him: dead"); assert(!go(0, 28.5), "28.5: alive"); assert(go(22, 22), "past the corner: dead"); assert(!go(22, 3), "as far beside him, level: alive"); }
{ // a saw that circles a saw that itself circles a third one stays as far from it as it was drawn (Digital Descent 37456092, 26446; GDLM_CENTRETURN)
  const w = GD.playWorld(GD.makeWorld([o(187, 2000, 300, { 57: "3" }), o(187, 2100, 300, { 57: "1.2" }), o(188, 2160, 300, { 57: "1.4" }), { id: 1346, x: 40, y: 900, props: { 51: "1", 71: "3", 10: "10", 69: "5" } }, { id: 1346, x: 40, y: 930, props: { 51: "4", 71: "2", 10: "10", 69: "20" } }, end], {})), p = GD.run(w, [], {}).path, s = p[300];
  const m = new Map(GD.posedObjects(w, s).map(z => [z.o.id + "/" + (z.o.props[57] || ""), z.o])), a = m.get("187/1.2"), b = m.get("188/1.4"); assert(a && b && Math.hypot(a.x - 2100, a.y - 300) > 20, "it turns");
  near(Math.hypot(a.x - b.x, a.y - b.y), 60, 1e-6, "its distance: " + Math.hypot(a.x - b.x, a.y - b.y)); near(Math.hypot(a.x - 2000, a.y - 300), 100, 1e-6); }

{ // a falling cube whose front has just reached the high end of a ceiling slope that falls ahead, his middle just under that end, dies as a rising one does (Leisure 149517742, 1352; GDLM_HIGHTIPFALL)
  const go = y => { const w = GD.playWorld(GD.makeWorld([o(1746, 1800, 195, {}, { flipY: true }), end], {})), q = w.items.find(z => z.kind === "slope"); assert(q.ceil && q.down > 0 && q.rise === 0.5 && q.x0 === 1770 && q.y1 === 210);
    const s = Object.assign(GD.startState(w), { mode: "cube", mode0: "cube", grav: 1, sp: 1, grounded: false, tick: 100, x: 1753.93, y, vy: -6.1 }); GD.step(w, s, { press: false, held: false }); return s.dead; };
  assert(go(211.314), "0.1 under the end: dead"); assert(!go(213), "over it: alive"); }

{ // an upside-down mini wave flying up past a little 2:1 floor slope, a D block on it: left alone with its middle under the slope's box, then set on its top + 3, its speed kept (Slaughterhouse 27690100, 9878; GDLM_UDWAVEUP)
  const w = GD.playWorld(GD.makeWorld([o(1744, 14147.7, 104.77, { 128: "0.2", 129: "0.2" }, { rot: 90, flipY: true }), o(1755, 14147.7, 101.77, { 128: "0.2", 129: "0.2" }), o(1755, 14147.7, 107.77, { 128: "0.2", 129: "0.2" }), end], {})), q = w.items.find(z => z.kind === "slope"); assert(!q.ceil && q.up > 0 && q.rise === 2, "a rising floor slope");
  const s = Object.assign(GD.startState(w), { mode: "wave", mode0: "wave", mini: true, mini0: true, grav: -1, sp: 4, grounded: false, tick: 100, x: q.x0 + 0.74, y: q.y0 - 5.37, vy: 9.6, dArm: 2 }), y = s.y; GD.step(w, s, { press: false, held: false }); assert(!s.dead, s.why);
  near(s.y, y + 4.8, 1e-3, "left alone: " + s.y); GD.step(w, s, { press: false, held: false }); near(s.y, q.y1 + 3, 1e-3, "its top + 3: " + s.y); const y1 = s.y; GD.step(w, s, { press: false, held: false }); near(s.y, y1 + 4.8, 1e-3, "flies on: " + s.y); }

{ // an upside-down UFO whose head is in the high end of a floor slope a trigger moves towards him is set level with it and sent off at 1, a still one leaves him (Crystal drops 152750722, 2758; neon 137210453, 8941; GDLM_PEAKPUSH)
  const go = dy => { const w = GD.playWorld(GD.makeWorld([{ id: 901, x: 300, y: 900, props: { 51: "5", 28: "0", 29: String(dy), 10: "10", 30: "0" } }, o(1338, 415, 285, { 57: "5" }, { rot: 90 }), o(1338, 385, 285, { 57: "5" }), end], {})), q = w.items.find(z => z.kind === "slope" && z.up < 0); assert(q && !q.ceil);
    const s = Object.assign(GD.startState(w), { mode: "ufo", mode0: "ufo", grav: -1, sp: 1, grounded: false, tick: 100, x: 299.5, y: 340, vy: 0 }); GD.step(w, s, { press: false, held: false }); GD.step(w, s, { press: false, held: false });
    Object.assign(s, { x: 398, y: 314.8, vy: -2, grounded: false }); GD.step(w, s, { press: false, held: false }); const b = GD.posedObjects(w, s).map(z => z.o).find(z => z.id === 1338); return { s, top: b ? b.y + 15 : q.y1 }; };
  const a = go(20), b = go(0); near(a.s.y, a.top + 15, 0.01, "level with it: " + a.s.y + " " + a.top); near(a.s.vy, 1, 1e-6); assert(a.top > 300.005, "it moves: " + a.top); assert(b.s.y < 314.8 && b.s.vy < 0, "a still one: " + b.s.y); }

{ // a cube that rides a slope from a block to its end and is thrown off there is snapped, where he lands, against the block from before the slope (Death #3 43537990, 1549; GDLM_SLOPEMEM)
  const go = () => { const w = GD.playWorld(GD.makeWorld([o(1, 1815, 585), o(1, 1845, 585), o(1748, 1890, 615), o(1, 1935, 615), o(1, 1965, 615), end], {})), q = w.items.find(z => z.kind === "slope"); assert(!q.ceil && q.up > 0 && q.x1 === 1920 && q.y1 === 630);
    const s = Object.assign(GD.startState(w), { mode: "cube", mode0: "cube", grav: 1, sp: 1, grounded: false, tick: 100, x: 1835.6, y: 616, vy: -2 }); let most = 0, n = 0, slope = false;
    while (s.x < 1970 && n++ < 200) { const x = s.x; GD.step(w, s, { press: false, held: false }); assert(!s.dead, s.why); slope = slope || s.onSlope; if (s.x - x > most) most = s.x - x; } assert(slope, "it rides the slope"); return most; };
  near(go(), 2.298, 0.01, "1 further on landing"); }

{ // a cube grown past the end of the slope it has just come off is set level with the peak, its speed kept; one from another slope is left alone (Zodiac 52374843, 4304; GDLM_GROWTIPCUBE)
  const go = mine => { const w = GD.playWorld(GD.makeWorld([o(1339, 4935, 240, {}, { rot: 90, flipY: true }), end], {})), q = w.items.find(z => z.kind === "slope"); assert(!q.ceil && q.up > 0 && q.rise === 2 && q.y1 === 270);
    const s = Object.assign(GD.startState(w), { mode: "cube", mode0: "cube", grav: 1, sp: 1, grounded: false, tick: 100, x: 4940.73, y: 271.589, vy: 8.944, slopeI: mine ? q.i : -5 }); GD.step(w, s, { press: false, held: true }); assert(!s.dead, s.why); return s; };
  const a = go(true), b = go(false); near(a.y, 285, 1e-3, "level with the peak: " + a.y); assert(a.vy > 8, "its speed kept: " + a.vy); assert(b.y < 275, "another slope: " + b.y); }

{ // the angle an old dash ended at does not come back when a robot is made a cube (Zodiac 52374843, 4302; GDLM_DASHSTALELEG)
  const w = GD.playWorld(GD.makeWorld([...[0, 1, 2, 3].map(k => o(1, 385 + 30 * k, 85)), o(12, 430, 130), end], {})), s = Object.assign(GD.startState(w), { mode: "robot", mode0: "robot", grav: 1, sp: 1, grounded: true, tick: 100, x: 385, y: 115, vy: 0, rot: 0, dashTurn: 400.000001 }); let n = 0;
  while (s.mode !== "cube" && n++ < 60) GD.step(w, s, { press: false, held: false }); assert.strictEqual(s.mode, "cube"); assert(Math.abs(s.rot) < 5, "level: " + s.rot); }

{ // a cube on the ground whose press goes to a toggle orb jumps at the full speed of a held button, and the pads that orb switches on by the trigger it calls throw him on that very tick (Amethyst 119550490, 4771; GDLM_CUBEHELDT, GDLM_RINGPAD)
  const go = pads => { const objs = []; for (let x = 15; x < 900; x += 30) objs.push(o(1, x, 75));
    const w = GD.playWorld(GD.makeWorld([...objs, o(1594, 400, 105, { 51: "172", 504: "1" }), { id: 1049, x: 30, y: 600, props: { 51: "171", 56: "0" } }, { id: 1049, x: 5000, y: 600, props: { 51: "171", 56: "1", 57: "172", 62: "1" } }, ...(pads ? [o(140, 400, 93, { 57: "171", 32: "2" })] : []), end], {}));
    const s = Object.assign(GD.startState(w), { mode: "cube", mode0: "cube", grav: 1, sp: 1, grounded: true, x: 20, y: 105, vy: 0 }); while (s.x < 398) GD.step(w, s, { press: false, held: false }); assert(!s.dead, s.why); const y = s.y; GD.step(w, s, { press: true, held: true }); return { s, up: s.y - y }; };
  const a = go(false), b = go(true); near(a.up, a.s.vy * 0.225, 1e-3, "the full jump: " + a.up); assert(a.s.vy > 11.1, "no gravity yet: " + a.s.vy); near(b.up, a.up, 1e-3, "the same step: " + b.up); assert(b.s.act.includes("pad") && b.s.vy < a.s.vy - 0.5, "the pad at once: " + b.s.act + " " + b.s.vy); }

{ // a ship a teleport portal puts 10 deep in a roof, clear of it where it came from, is set under the roof in the same tick (Slaughterhouse 27690100, 8300; GDLM_TPROOF)
  const w = GD.playWorld(GD.makeWorld([o(747, 420, 200, { 54: "35" }), ...[375, 405, 435, 465].map(x => o(1, x, 255)), end], {})), s = Object.assign(GD.startState(w), { mode: "ship", mode0: "ship", grav: 1, sp: 1, grounded: false, tick: 100, x: 398, y: 197, vy: 0.6 }); let n = 0;
  while (!/teleport/.test(s.act || "") && n++ < 60) GD.step(w, s, { press: false, held: true }); assert(n < 60, "teleported"); near(s.y, 225, 1e-3, "under the roof: " + s.y); near(s.vy, 0, 1e-3, "stopped: " + s.vy); }

{ // a full-size wave on D blocks riding down a 2:1 slope stays on its line, steeper than its own way (Slaughterhouse 27690100, 16543; GDLM_WAVESTEEP)
  const w = GD.playWorld(GD.makeWorld([o(1748, 415, 200, {}, { rot: 90 }), o(1755, 415, 215), o(1755, 415, 185), end], {})), q = w.items.find(z => z.kind === "slope"); assert(!q.ceil && q.up < 0 && q.rise === 2, "a falling 2:1: " + [q.ceil, q.up, q.rise]);
  const off = 5 * Math.sqrt(5), line = x => q.y1 - 2 * (x - q.x0) + off, s = Object.assign(GD.startState(w), { mode: "wave", mode0: "wave", grav: 1, sp: 1, tick: 100, x: 404, y: line(404), vy: -5.77, grounded: true, onSlope: true, slopeRise: -2, slopeI: q.i, dArm: 2 });
  for (let n = 0; n < 8; n++) { GD.step(w, s, { press: false, held: false }); assert(!s.dead, s.why); near(s.y, line(s.x), 0.02, "on the line: " + s.y); } }

{ // ... and one a portal makes a spider on that line is set level with the foot on the next tick, then falls on at the slope's speed (Plasma Pulse Finale 38655495, 4165; GDLM_DNSPIDER)
  const w = GD.playWorld(GD.makeWorld([o(1339, 230, 135, {}, { flipX: true }), o(1331, 308, 120), end], {})), q = w.items.find(z => z.kind === "slope");
  const s = Object.assign(GD.startState(w), { mode: "cube", mode0: "cube", grav: 1, sp: 1, tick: 100, x: 215, y: q.y1 - (215 - q.x0) * 0.5 + 15 * Math.hypot(1, 0.5) + 1, vy: -3 }); let n = 0; const go = () => GD.step(w, s, { press: false, held: false });
  while (s.mode !== "spider" && n++ < 90) go(); assert(s.mode === "spider" && s.x > q.x1 && s.y > q.y0 + 0.5, "past the slope's end: " + [s.mode, s.x, s.y]); go(); near(s.y, q.y0, 1e-6, "level with the foot: " + s.y); near(s.vy, 0, 1e-6, "held"); go(); near(s.vy, -2.597, 0.02, "the slope's speed: " + s.vy); }

{ // a ship let go that still flies up keeps its own speed up a steeper climbing slope and moves on by it past the top (Slaughterhouse 27690100, 11844-11863; GDLM_SHIPCOAST)
  const w = GD.playWorld(GD.makeWorld([o(1339, 400, 130, {}, { rot: 90, flipY: true }), end], {})), q = w.items.find(z => z.kind === "slope"); assert(!q.ceil && q.up > 0 && q.rise === 2, "a climbing 2:1: " + [q.ceil, q.up, q.rise]);
  const s = Object.assign(GD.startState(w), { mode: "ship", mode0: "ship", grav: 1, sp: 1, tick: 100, x: q.x0 + 12, y: q.y0 + 2 * 3 + 20, vy: 7.5 }); let on = 0, top = 0, last = 0, n = 0;
  while (n++ < 40 && !s.dead) { const y = s.y; GD.step(w, s, { press: false, held: false }); if (s.onSlope) { on++; last = s.vy; assert(s.vy > 5, "its own speed: " + s.vy); } else if (on) { top = s.y - y; break; } }
  assert(on > 3, "rode it: " + on); assert(!s.dead, s.why); near(top, (last - 0.1) * 0.225, 0.02, "moved on by it: " + top); assert(s.vy >= last - 0.2, "not slowed: " + s.vy); }

{ // an upright swing is set on a block from 9 deep, as a cube is; its head is not (Happy Land 151163186, 6058; GDLM_SWINGSNAP)
  const w = GD.playWorld(GD.makeWorld([o(1, 415, 105), end], {})), at = (y, vy) => { const s = Object.assign(GD.startState(w), { mode: "swing", mode0: "swing", grav: 1, sp: 1, tick: 100, x: 385.2, y, vy }); GD.step(w, s, { press: false, held: false }); return s; };
  near(at(120 - 9 + 15, -0.1).y, 135, 0.01, "on the block"); assert(at(90 + 9 - 15, 0.5).y > 83.9, "not under it"); }

{ // a mini cube turned upright by a gravity portal the tick before goes down a 2:1 ceiling slope, not up the floor slope that starts at the same corner (Yatagarasu 28220417, 2143; GDLM_MINITURNDOWN)
  const w = GD.playWorld(GD.makeWorld([o(1339, 430, 150, {}, { rot: 90, flipX: true, flipY: true }), end], {})), q = w.items.find(z => z.kind === "slope"); assert(q.ceil && q.down > 0 && q.rise === 2, "a ceiling 2:1 that falls: " + [q.ceil, q.down, q.rise]);
  const s = Object.assign(GD.startState(w), { mode: "cube", mode0: "cube", grav: 1, mini: true, sp: 1, tick: 100, x: q.x0 - 9.1, y: q.y1 - 1.4, vy: 2.656, act: "gravity portal (normal)" }); const y = []; let on = true;
  for (let n = 0; n < 4; n++) { GD.step(w, s, { press: false, held: false }); y.push(s.y); } assert(!s.dead, s.why); const px = s.x; near(s.y, q.y1 - 2 * (px - q.x0) - 9 * Math.sqrt(5), 0.05, "9 / cos under its line: " + y); assert(s.vy < -2, "going down: " + s.vy); }

{ // a still camera whose object never moves is the centre of an area trigger about the camera too (Swaggy 152702190, 7818; GDLM_AREASTILL)
  const objs = [o(35, 60, 2), o(1914, 20, 600, { 71: "9", 10: "0" }), o(1764, 500, 230, { 57: "9" }), o(3006, 90, 300, { 51: "5", 222: "300", 239: "-60", 241: "1", 262: "1", 263: "1", 264: "1", 276: "1", 283: "1", 538: "-3" })];
  for (let x = 105; x < 1200; x += 30) objs.push(o(1, x, 75, { 57: "5" }));
  const w = GD.makeWorld([...objs, end], {}), s = GD.run(w, []).path.find(s => s.x > 300), tile = GD.posedObjects(w, s).find(q => q.o.x === 405); near((75 - tile.o.y) / 60 * 300, 95, 3, "from 500, where the camera looks"); }

{ // a cube split in two under a still camera has no floor or roof of its own (Swaggy 152702190, 8171; GDLM_DUALSTILL)
  const low = c => Math.min(...run([...(c ? [o(1914, 20, 300, { 71: "9", 10: "0" }), o(1764, 90, 600, { 57: "9" })] : []), o(747, 60, 45, { 54: "600" }), o(286, 120, 600), o(1, 900, 6000)]).path.slice(60, 160).map(q => q.y));
  near(low(false), 465, 1, "the dual's floor: 450"); assert(low(true) < 440, "no floor: " + low(true)); }

{ // a falling swing just under two slopes' peak and past it is set level with it for a tick, then thrown off (TurnOmori 151247337, 2482; GDLM_SWINGTIP)
  const w = GD.playWorld(GD.makeWorld([o(1338, 405, 45), o(1338, 435, 45, {}, { flipX: true }), end], {})), s = Object.assign(GD.startState(w), { mode: "swing", mode0: "swing", grav: 1, sp: 1, tick: 100, x: 432.2, y: 75.4, vy: -7.95 }); GD.step(w, s, { press: false, held: false });
  near(s.y, 75, 0.01, "level with the peak"); assert(s.vy === 0, "at rest: " + s.vy); GD.step(w, s, { press: false, held: false }); assert(s.vy > 1.5, "thrown: " + s.vy); }

{ // an upright swing meets a falling ceiling slope 15 / cos under its line while it still rises, and goes down it at -2; it turns to the slope's angle as it goes (TurnOmori 151247337, 2515-2530; GDLM_SWINGUNDER, GDLM_SHIPSLOPETURN)
  const w = GD.playWorld(GD.makeWorld([...[0, 1, 2].map(k => o(1338, 405 + 30 * k, 285 - 30 * k, {}, { rot: 0, flipY: true })), end], {})), q = w.items.find(z => z.kind === "slope"); assert(q.ceil && q.down > 0 && q.rise === 1, "it falls ahead");
  const line = x => q.y1 - (x - q.x0), s = Object.assign(GD.startState(w), { mode: "swing", mode0: "swing", grav: 1, sp: 1, tick: 100, x: 396, y: line(396) - 21.21 - 6, vy: 1 }); let on = 0, rot = 0, vy = 0;
  for (let n = 0; n < 24; n++) { const r = s.rot; GD.step(w, s, { press: false, held: false }); const d = line(s.x) - s.y; assert(d > 21.2, "not nearer than 15 / cos: " + d); if (d < 21.22) { if (!on) vy = s.vy; else rot = (s.rot - r) / (45 - r); on++; } }
  assert(on > 10, "on it: " + on); near(vy, -2, 0.1, "at -2"); near(rot, 0.0772, 0.001, "its share of the turn"); }

{ // an upside-down swing that moves away more slowly than a ceiling slope falls is on it at vy 0; as a cube it starts level, at 180 (TurnOmori 151247337, 2619, 2921; GDLM_SWINGUDHOLD, GDLM_SWINGLEVEL)
  const w = GD.playWorld(GD.makeWorld([...[0, 1, 2].map(k => o(1338, 405 + 30 * k, 285 - 30 * k, {}, { rot: 0, flipY: true })), o(12, 440, 200), end], {})), q = w.items.find(z => z.kind === "slope"), line = x => q.y1 - (x - q.x0);
  const s = Object.assign(GD.startState(w), { mode: "swing", mode0: "swing", grav: -1, sp: 1, tick: 100, x: 410, y: line(410) - 21.21, vy: -1.2, rot: 45 }); for (let n = 0; n < 3; n++) GD.step(w, s, { press: false, held: false }); assert(s.vy === 0, "vy 0 on it: " + s.vy); near(line(s.x) - s.y, 21.21, 0.02, "on it");
  let n = 0; while (s.mode !== "cube" && n++ < 60) GD.step(w, s, { press: false, held: false }); assert(s.mode === "cube" && Math.abs(s.rot - 180) < 8, "level: " + s.mode + " " + s.rot); }

{ // an upside-down cube on a ceiling slope that falls ahead, turned upright by a gravity portal, stays on the line that tick, leaves at the slope's launch and turns slowly the other way (TurnOmori 151247337, 2923; GDLM_PORTALOFF)
  const w = GD.playWorld(GD.makeWorld([...[0, 1, 2, 3].map(k => o(1338, 405 + 30 * k, 285 - 30 * k, {}, { rot: 0, flipY: true })), o(10, 470, 200), end], {})), q = w.items.find(z => z.kind === "slope"), line = x => q.y1 - (x - q.x0);
  const s = Object.assign(GD.startState(w), { grav: -1, sp: 1, tick: 100, x: 410, y: line(410) - 21.21, vy: 0 }); let n = 0; while (s.grav < 0 && n++ < 80) GD.step(w, s, { press: false, held: false });
  assert(s.grav === 1, "turned"); near(line(s.x) - s.y, 21.21, 0.03, "on the line"); assert(s.vy < -6, "launched: " + s.vy); const r = s.rot; GD.step(w, s, { press: false, held: false }); near(s.rot - r, -0.8654, 0.001, "half a turn's pace back"); }

{ // a cube's turn in the air goes by the strength a gravity trigger has set (152554545, 151677971; GDLM_SPINGRAV)
  const w = GD.playWorld(GD.makeWorld([end], {})), s = Object.assign(GD.startState(w), { sp: 1, tick: 100, x: 400, y: 300, vy: 0.5, gmod: 0.5 }); GD.step(w, s, { press: false, held: false }); const r = s.rot; GD.step(w, s, { press: false, held: false }); near(Math.abs(s.rot - r), 0.8654, 0.001, "half the gravity, half the turn"); }

{ // a teleport trigger (3022) takes a wave out of its flying band into a ship portal far over it (keep it moving 152388952, x 16695; GDLM_TRIGBAND)
  const w = GD.playWorld(GD.makeWorld([o(3022, 400, 50, { 51: "7", 36: "1" }), o(1764, 400, 1500, { 57: "7" }), o(13, 400, 1520), o(1, 400, 1900), end], {})), s = Object.assign(GD.startState(w), { mode: "wave", mode0: "wave", sp: 1, tick: 100, x: 396, y: 100, vy: 0, floorY: 0, ceilY: 300 });
  for (let n = 0; n < 6; n++) GD.step(w, s, { press: false, held: false }); assert(!s.dead && s.mode === "ship" && s.y > 1400, "a ship up there: " + s.mode + " " + s.y + " " + s.why); }

{ // ...and a cube on the ground jumps, let go in the very tick the controls come back (Swaggy 152702190, 9831; GDLM_CTLLATECUBE)
  const objs = [o(2899, 100, 300, { 165: "1" }), o(2899, 200, 300, { 165: "-1" }), end], w = GD.makeWorld(objs, {}), go = up => GD.run(w, [{ tick: 90, type: "press" }, { tick: up, type: "release" }], { maxTicks: 260 }).path, on = go(400).findIndex((s, i) => i > 100 && !s.noCtl),
    jumped = up => go(up).slice(on - 2, on + 12).some(s => s.y > 20), a = [2, 1, 0].map(d => jumped(on - d));
  assert(on > 0 && a[1] && !a[0], "let go in the very tick: a jump; one before: none: " + a); }

{ // a ball reaching a block's front edge with a 1:2 slope's foot on that corner falls on to the slope's line, drawn on before its foot (Happy Land 151163186, 1881; GDLM_BALLFOOTLOW)
  const w = GD.playWorld(GD.makeWorld([o(1, 235, 75), o(1339, 250, 105), end], {})), s = Object.assign(GD.startState(w), { mode: "ball", mode0: "ball", sp: 1, tick: 100, x: 205.4, y: 105.249, vy: -6.567, grounded: false, floorY: 0, ceilY: 300 });
  const Y = []; for (let n = 0; n < 4; n++) { GD.step(w, s, { press: false, held: false }); Y.push(s.y - (90 + (s.x - 220) * 0.5 + 15 * Math.hypot(1, 0.5))); } assert(!s.dead && Math.abs(Y[3]) < 0.02, "on the line: " + Y.map(v => v.toFixed(2))); }
{ // a falling swing by a steep slope's foot: not set on the thin block's top at the foot, but on the slope's line, 0 and then 2 up (Happy Land 151163186, 5333-5335; GDLM_SWINGTOFOOT)
  const w = GD.playWorld(GD.makeWorld([o(1, 235, 75), o(1220, 235, 87, { 129: "1" }), o(1339, 235, 120, {}, { rot: 90, flipY: true }), end], {})), s = Object.assign(GD.startState(w), { mode: "swing", mode0: "swing", sp: 1, grav: -1, tick: 100, x: 204.0, y: 97.112, vy: -6.4, grounded: false, floorY: 0, ceilY: 600 });
  const V = [], D = []; for (let n = 0; n < 4; n++) { GD.step(w, s, { press: false, held: false }); V.push(+s.vy.toFixed(2)); D.push(+(s.y - (90 + (s.x - 220) * 2 + 15 * Math.hypot(1, 2))).toFixed(2)); } assert(!s.dead && V.includes(0) && V[V.indexOf(0) + 1] === 2 && Math.abs(D[V.indexOf(0)]) < 0.02, "on the line: " + V + " / " + D); }

{ // ...and player 2, whose controls (key 199) come back before his own step of that tick (Swaggy 152702190, 9942; GDLM_CTLLATE2)
  const w = GD.makeWorld([o(286, 200, 45), o(2899, 300, 600, { 199: "1" }), o(2899, 400, 600, { 199: "-1" }), end], {}), go = up => GD.run(w, [{ tick: 270, type: "press" }, { tick: up, type: "release" }], { maxTicks: 420 }).path, on = go(400).findIndex((s, i) => i > 275 && s.p2 && !s.noCtl2),
    jumped = up => { const p = go(up); return p.slice(on - 2, on + 12).some(s => Math.abs(s.p2.y - p[on - 3].p2.y) > 5); }; assert(on > 275, "his controls come back: " + on); const a = [2, 1].map(d => jumped(on - d));
  assert.deepEqual(a, [false, true], "let go in the very tick: player 2 jumps; one before: not"); }

{ // an upright robot dies with the low corner of a ceiling slope that climbs away ahead nearer its middle than 0.86 of its half; a cube does not (Plasma Pulse Finale 38655495, 9674; GDLM_ROBOTCORNER)
  const w = GD.playWorld(GD.makeWorld([o(1747, 235, 265, {}, { rot: 180 }), o(1, 900, 615), end], {})), go = (mode, y) => { const s = Object.assign(GD.startState(w), { mode, mode0: mode, sp: 1, tick: 100, x: 212, y, vy: -0.4, grounded: false }); for (let n = 0; n < 5; n++) GD.step(w, s, { press: false, held: false }); return !!s.dead; };
  assert.deepEqual([go("robot", 241), go("robot", 232), go("cube", 241)], [true, false, false], "the robot, near: " + [go("robot", 241), go("robot", 232), go("cube", 241)]); }

{ // a room (floor, roof, H blocks) a toggle orb starts downwards has gone its first step by the tick after the press, and its roof takes the cube down with it however fast it comes; where the room vanishes under a
  // held button he falls and does not jump (Swaggy 152702190, 11728, 12707, 12950; GDLM_RINGSOON, GDLM_HEADPRESSMAX, GDLM_ROOMGONE)
  const room = []; for (let x = 15; x < 900; x += 30) room.push(o(207, x, 765, { 57: "4" }), o(207, x, 825, { 57: "4" }), o(1859, x, 765, { 57: "4" }), o(1859, x, 825, { 57: "4" }));
  const go = (gone, hold) => { const w = GD.playWorld(GD.makeWorld([...room, o(1594, 330, 795, { 36: "1", 51: "9", 56: "1" }), o(901, 330, 15, { 57: "9", 62: "1", 51: "4", 28: "0", 29: "-150", 10: "1", 30: "12", 85: "2" }), ...(gone ? [o(1049, 420, 900, { 51: "4" })] : []), end], {}));
    const s = Object.assign(GD.startState(w), { sp: 1, tick: 100, x: 310, y: 795, vy: 0, grounded: true }), r = []; for (let n = 0; n < 160; n++) { GD.step(w, s, { press: n === 2, held: n >= 2 && n < 2 + hold }); r.push({ x: s.x, y: s.y, vy: s.vy }); } return r; };
  const a = go(false, 1); assert(a[2].y === 795 && a[1].y === 795, "the tick of the press: still there"); near(a[3].y, 795 - 4.270, 0.01, "the tick after: down with the roof");
  const b = go(true, 999), i = b.findIndex(q => q.x >= 420); const top = Math.max(...b.slice(i, i + 20).map(q => q.vy)); assert(top <= 0, "no jump as the room goes: " + top); assert(b[i + 20].y < b[i].y - 5, "he falls"); }

{ // an area scale (3008) that names no width squeezes its blocks to lines near the player: one 20 ahead is passed by, where a width of 1 written out leaves it whole (Swaggy 152702190, 13370; GDLM_ASCALEZERO)
  const go = more => { const w = GD.playWorld(GD.makeWorld([o(1, 420, 15, { 57: "5" }), o(3008, 60, 300, { 51: "5", 222: "450", 235: "1", 243: "1", 263: "1", 264: "1", 538: "-1", ...more }), o(1, 900, 615), end], {})); return GD.run(w, [], { maxTicks: 420 }); };
  const a = go({}), b = go({ 233: "1" }); const xa = a.path[a.path.length - 1].x, xb = b.path[b.path.length - 1].x; assert(xa > xb + 5, "the squeezed one is met later, or not at all: " + xa + " / " + xb); }

{ // a mini wave a portal turns into a ball 16.5 under the face of a spiked slope dies in that very tick, its new box in the spikes; without the spikes it lives (Yatagarasu 28220417, 6780; GDLM_THORNMODE)
  const go = id => { const w = GD.playWorld(GD.makeWorld([o(id, 9552 - 9300, 495, {}, { rot: 180 }), o(47, 9585 - 9300, 481), end], {})), s = Object.assign(GD.startState(w), { mode: "wave", mode0: "wave", mini: true, mini0: true, sp: 2, tick: 100, x: 9564.4824 - 9300, y: 489.372, vy: 6.457, grounded: false, floorY: 300, ceilY: 700 });
    GD.step(w, s, { press: false, held: true }); return [s.mode, !!s.dead]; };
  assert.deepEqual([go(363), go(289)], [["ball", true], ["ball", false]], "spiked and plain: " + JSON.stringify([go(363), go(289)])); }

{ // an upside-down UFO coming down faster than a 45-degree floor slope falls away is put on its line from a unit short, 1.486 is too far; the button down, it follows the line over the joint to the next slope
  // (Yatagarasu 28220417, 31197-31204; GDLM_UFONEAR, GDLM_UFOJOINT)
  const w = GD.playWorld(GD.makeWorld([o(665, 228.8, 74.12, {}, { flipX: true }), o(665, 258.8, 44.12, {}, { flipX: true }), o(1, 900, 615), end], {})), s = Object.assign(GD.startState(w), { mode: "ufo", mode0: "ufo", sp: 0, grav: -1, tick: 100, x: 245.01, y: 80.611, vy: -6.613, grounded: false, floorY: 0, ceilY: 300 });
  const D = [], V = []; for (let n = 0; n < 7; n++) { GD.step(w, s, { press: n === 0, held: true }); D.push(+(s.y - (59.12 - (s.x - 243.8)) - 15 * Math.SQRT2).toFixed(2)); V.push(s.vy); }
  assert(!s.dead && V[0] === 0 && D.every(d => Math.abs(d) < 0.03), "on the line from the flap on, over the joint: " + D + " / " + V); }

{ // a saw scaled and flipped both ways is an ordinary circle in a level with "Fix Radius Collision" (Imagine a place 143563955, 16465; GDLM_RNEGFIX)
  const go = fix => { const w = GD.playWorld(GD.makeWorld([o(3611, 400, 60, { 4: "1", 5: "1", 128: "2.5", 129: "2.5" }, { flipX: true, flipY: true }), end], fix ? "kA39,1" : {})), s = GD.startState(w); while (!s.dead && !s.done && s.x < 700) GD.step(w, s, { press: false, held: false }); return [s.dead, Math.hypot(400 - s.x, 60 - s.y)]; };
  const [dead, d] = go(true); assert(dead && d > 50 && d <= 52.5, "dead as his half and its radius, 52.5, meet: " + [dead, d]); }
{ // a falling mini ball that meets the point where a falling ceiling slope and a rising floor slope start, its middle under the point: along the ceiling slope's line drawn on before it, its own speed kept (Yatagarasu 28220417, 38399; GDLM_BALLTIPFORE)
  const w = GD.playWorld(GD.makeWorld([o(665, 415, 285, {}, { rot: 270 }), o(665, 415, 315, {}, { rot: 270, flipX: true }), end], {})), c = w.items.find(z => z.kind === "slope" && z.ceil), f = w.items.find(z => z.kind === "slope" && !z.ceil);
  assert(c.down > 0 && f.up > 0 && c.y1 === 300 && f.y0 === 300 && c.x0 === 400 && f.x0 === 400, "a point at 400, 300: " + JSON.stringify([c.down, f.up, c.x0, c.y1]));
  const s = Object.assign(GD.startState(w), { mode: "ball", mode0: "ball", grav: 1, mini: true, sp: 3, grounded: false, tick: 100, x: 389.4, y: 301.03, vy: -7.443 }), x0 = s.x; GD.step(w, s, { press: false, held: false });
  near(s.y, 300 + (400 - s.x) - 9 * Math.SQRT2, 0.03, "9 / cos under the line drawn on"); near(s.vy, -7.572, 0.01, "its own speed"); const y = s.y, x = s.x; GD.step(w, s, { press: false, held: false }); near(s.y - y, -(s.x - x), 0.01, "down along it"); }
{ // player 2, made while player 1 rides a ceiling slope down, has only ridden it since: where it ends he has no more than the least throw, 0.4 of player 1's (Yatagarasu 28220417, 38377; GDLM_P2SLOPETIME)
  const objs = []; for (let i = 0; i < 2; i++) objs.push(o(1338, 415 + 30 * i, 585 - 30 * i, {}, { rot: 270 }));
  const w = GD.playWorld(GD.makeWorld([...objs, o(286, 470, 530), end], {})), c = w.items.filter(z => z.kind === "slope"); assert(c.every(z => z.ceil && z.down > 0), "ceiling slopes that fall: " + JSON.stringify(c.slice(0, 1).map(z => [z.ceil, z.down, z.up])));
  const s = Object.assign(GD.startState(w), { mode: "ball", mode0: "ball", grav: 1, sp: 3, grounded: false, wasHeld: true, tick: 100, x: 412, y: 570, vy: 0 }); let off = null;
  for (let n = 0; n < 60 && !s.dead && !off; n++) { const v = s.vy; GD.step(w, s, { press: n === 0, held: true }); if (s.vy < v - 0.5) off = [s.vy, s.p2.vy]; }
  assert(off && off[0] < -7 && off[1] > -6, "player 1 at the slope's throw, player 2 no faster than he falls: " + off); }

{ // a robot's hover that a gravity portal has stopped is only paused: a pad lets it go on at the pad's speed for the ticks that were left, 67 in all (Plasma Pulse Finale 38655495, 13736-13816; GDLM_HOVERREST)
  const w = GD.playWorld(GD.makeWorld([o(35, 400, 300), end], {})), go = hovL => { const s = Object.assign(GD.startState(w), { mode: "robot", mode0: "robot", grav: 1, sp: 1, grounded: false, tick: 100, x: 375, y: 312, vy: -2, hover: 67, robotLet: false, wasHeld: true, hovL }); let n = 0, v = 0;
    for (let k = 0; k < 80; k++) { GD.step(w, s, { press: false, held: true }); if (s.act === "yellow pad") v = s.vy; else if (v && s.vy === v) n++; else if (v) break; } assert(v > 10, "the pad throws him: " + v); return n; };
  assert.deepStrictEqual([go(undefined), go(41)], [0, 26]); }

console.log("ok");
