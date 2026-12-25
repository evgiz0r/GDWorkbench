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
  assert(l > f + 5, "it flies to the ceiling"); near(turn(f + 3), 2.5 * Math.SQRT1_2, 1e-6, "on its way up"); near(turn(l + 2), -2.5, 1e-6, "rolling along the ceiling"); }
console.log("ok");
