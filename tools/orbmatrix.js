// node tools/orbmatrix.js [--json | --write] -- which orbs and pads act on which game mode, in OUR sim.
// For every mode x every orb / pad: the player runs on the ground in that mode, meets the object at x 300 (a one-tick press
// there for an orb), and the run is compared with the same inputs and no object: the height it reaches, the gravity, a dash.
// Prints the matrix (PHYSICS.md "Orbs and pads per mode" holds it with the decompile's reading and what the game confirms).
// Evgeni 2026-11-28: "need to remember some gamemodes dont interact ... with orbs (for example wave)". Seconds.
const GD = require("../lib/physics.js");
const OBJ = require("../lib/objects.js");
const nameOf = id => { const T = OBJ.OBJECTS || OBJ.objects || OBJ; return T[id] && T[id].name; };

const MODES = { cube: 12, ship: 13, ball: 47, ufo: 111, wave: 660, robot: 745, spider: 1331, swing: 1933 };
const THINGS = { "yellow orb": 36, "pink orb": 141, "red orb": 1333, "black orb": 1330, "blue orb": 84, "green orb": 1022,
  "green dash": 1704, "pink dash": 1751, "spider orb": 3004,
  "yellow pad": 35, "pink pad": 140, "red pad": 1332, "blue pad": 67, "spider pad": 3005 };
const OX = 300, TICKS = 260, AIRY = 150;

// orbs meet the player in mid-air (put at y 150, still, a few blocks before the orb) so a cube's ground jump is not mistaken
// for the orb; pads meet it on the ground
function run(mode, id, y, air) {
  const objs = [{ id: MODES[mode], x: 45, y: 15, props: {} }, { id: 1, x: 3000, y: 600, props: {} }];
  for (let x = 15; x < 2400; x += 30) objs.push({ id: 1, x, y: 585, props: {} });         // a roof far above (ball / spider / gravity flips land on it)
  if (id) objs.push({ id, x: OX, y, props: {} });
  const w = GD.makeWorld(objs, "kA4,0"), s = GD.startState(w);
  let lifted = false, pressAt = null, maxY = -1e9, minY = 1e9, dashed = false, y0 = null, used = false;
  for (let t = 0; t < TICKS && !s.dead; t++) {
    if (air && !lifted && s.x > OX - 40) { s.y = AIRY; s.vy = 0; s.grounded = false; s.onSlope = false; lifted = true; }
    const near = Math.abs(s.x - OX) < 6;
    const press = air && near && pressAt === null;
    if (!air && near && pressAt === null) pressAt = t;
    if (press) pressAt = t;
    GD.step(w, s, { press, held: press });
    if (pressAt !== null && y0 === null) y0 = s.y;
    if (pressAt !== null) { maxY = Math.max(maxY, s.y); minY = Math.min(minY, s.y); }
    if (s.dashing) dashed = true;
    if (id && s.act === nameOf(id)) used = true;
  }
  return { maxY, minY, grav: s.grav, dashed, used, dead: s.dead ? s.why : null, y: s.y, x: s.x };
}

function matrix() {
  const out = {};
  for (const mode of Object.keys(MODES)) {
    out[mode] = {};
    const baseAir = run(mode, 0, 0, true), baseGround = run(mode, 0, 0, false);
    // the player's height where it meets the object: in the air it fell from AIRY for ~40 units, so take it from the plain run
    const objs = [{ id: MODES[mode], x: 45, y: 15, props: {} }, { id: 1, x: 3000, y: 600, props: {} }];
    const w = GD.makeWorld(objs, "kA4,0"), s = GD.startState(w);
    let lifted = false;
    while (s.x < OX && !s.dead) { if (!lifted && s.x > OX - 40) { s.y = AIRY; s.vy = 0; s.grounded = false; lifted = true; } GD.step(w, s, { press: false, held: false }); }
    const airY = s.y, gw = GD.makeWorld(objs, "kA4,0"), g = GD.startState(gw);
    while (g.x < OX && !g.dead) GD.step(gw, g, { press: false, held: false });
    const groundY = g.y;
    for (const [name, id] of Object.entries(THINGS)) {
      const isPad = /pad/.test(name);
      const base = isPad ? baseGround : baseAir;
      const r = run(mode, id, isPad ? (mode === "wave" ? groundY : Math.max(2, groundY - 12)) : airY, !isPad);
      const dUp = r.maxY - base.maxY, dDown = base.minY - r.minY;
      let eff = "none";
      if (!r.used) eff = "not taken";
      else if (r.dashed) eff = "dash";
      else if (r.grav !== base.grav) eff = "flip";
      else if (dUp > 3) eff = "up " + Math.round(dUp);
      else if (dDown > 3) eff = "down " + Math.round(dDown);
      out[mode][name] = { eff, dead: r.dead };
    }
  }
  return out;
}

// works(mode, thing): does that orb / pad do anything in that mode (knowledge/orb_modes.json, written by --write).
// Generators ask it before putting an orb or pad where the player is in a given mode.
let TABLE = null;
function works(mode, thing) {
  if (!TABLE) { try { TABLE = require("../knowledge/orb_modes.json").modes; } catch (e) { TABLE = {}; } }
  const e = TABLE[mode] && TABLE[mode][thing];
  return !e || !/^(none|not taken)$/.test(e.eff);
}

if (require.main === module) {
  const m = matrix();
  if (process.argv.includes("--json")) { console.log(JSON.stringify(m, null, 1)); process.exit(0); }
  if (process.argv.includes("--write")) {
    require("fs").writeFileSync(require("path").join(__dirname, "../knowledge/orb_modes.json"), JSON.stringify({
      about: "tools/orbmatrix.js: what each orb / pad does in each mode in our sim (eff: up / down N units vs the same run without it, flip, dash, none = taken but nothing changes). Swing: the orb runs are compared with a plain press, which itself flips a swing. PHYSICS.md 'Orbs and pads per mode'.",
      modes: m }, null, 1) + "\n");
    console.log("wrote knowledge/orb_modes.json");
  }
  const names = Object.keys(THINGS), modes = Object.keys(MODES);
  console.log("".padEnd(12) + modes.map(x => x.padEnd(10)).join(""));
  for (const n of names) console.log(n.padEnd(12) + modes.map(md => (m[md][n].eff + (m[md][n].dead ? "!" : "")).padEnd(10)).join(""));
  console.log("\nnone = taken but no visible effect; not taken = never touched / pressed; ! = the run died after it");
}
module.exports = { matrix, works, MODES, THINGS };
