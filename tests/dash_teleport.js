// node tests/dash_teleport.js -- the dash orb's line and a teleport portal's 2.2 options in lib/physics.js, as gdsolver read
// them from GD's disassembly (PHYSICS.md "Dash orb line, teleport options"; both met on Dash, blocks 434-453):
//  - a dash goes along the orb's angle ON SCREEN, dy per x = tan(-rot) clamped to +-70 degrees, whatever the gravity;
//  - a teleport's key 354 sets the gravity after the move, key 345 + 346 sets the velocity along the exit's direction.
const GD = require("../lib/physics.js");
let fails = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const PRESS = { press: true, held: true }, HOLD = { press: false, held: true };

// a cube (upright or upside down) runs into a green dash orb turned `rot` and holds: the slope of its path while dashing
function dashSlope(rot, flipped) {
  const objs = [{ id: 1704, x: 300, y: 300, rot, props: { "6": String(rot) } }, { id: 1, x: 3000, y: 2000, props: {} }];
  const w = GD.makeWorld(objs, "kA4,0"), s = GD.startState(w);
  s.y = 300; s.grav = flipped ? -1 : 1; s.grounded = false; s.vy = 0;
  let a = null;
  for (let t = 0; t < 400 && !s.dead; t++) {
    GD.step(w, s, t >= 60 ? (t === 60 ? PRESS : HOLD) : { press: false, held: false });
    if (s.dashing && !a) a = { x: s.x, y: s.y };
    if (s.dashing && a && s.x - a.x > 200) return (s.y - a.y) / (s.x - a.x);
    if (!s.dashing) { s.y = 300; s.vy = 0; }   // hold it level until it reaches the orb
  }
  return null;
}
const up = dashSlope(-45, false), upFlip = dashSlope(-45, true), flat = dashSlope(0, true), steep = dashSlope(-80, false);
ok(up !== null && Math.abs(up - 1) < 0.02, `a -45 degree orb dashes up at 45 degrees (dy/dx ${up && up.toFixed(3)})`);
ok(upFlip !== null && Math.abs(upFlip - 1) < 0.02, `... upside down too: gravity plays no part (dy/dx ${upFlip && upFlip.toFixed(3)})`);
ok(flat !== null && Math.abs(flat) < 0.01, `a level orb dashes level (dy/dx ${flat && flat.toFixed(3)})`);
ok(steep !== null && Math.abs(steep - Math.tan(70 * Math.PI / 180)) < 0.05, `an -80 degree orb is held to 70 degrees (dy/dx ${steep && steep.toFixed(3)})`);

// an upside-down cube rising into a 747 turned 90 with 354 = 1 and a static force 18 (Dash's at block 434.5): normal
// gravity after, and going up at 18 (flipped in x: turned 90 without the flip the exit points down)
{ const objs = [{ id: 747, x: 300, y: 300, rot: 90, flipX: true, props: { "4": "1", "6": "90", "54": "-200", "354": "1", "345": "1", "346": "18" } }, { id: 1, x: 3000, y: 2000, props: {} }];
  const w = GD.makeWorld(objs, "kA4,0"), s = GD.startState(w);
  s.y = 300; s.grav = -1; s.grounded = false; s.vy = 0;
  let after = null;
  for (let t = 0; t < 300 && !s.dead && !after; t++) { const y0 = s.y; s.vy = 0; s.y = 300; GD.step(w, s, { press: false, held: false }); if (s.y < y0 - 100) after = { grav: s.grav, vy: s.vy }; }
  ok(after && after.grav === 1, `the teleport's key 354 = 1 turns it to normal gravity (${after && after.grav})`);
  ok(after && Math.abs(after.vy - 18) < 1e-6, `... and its static force sends it up at 18 (vy ${after && after.vy})`);
}
console.log(fails ? fails + " FAILED" : "all ok");
process.exit(fails ? 1 : 0);
