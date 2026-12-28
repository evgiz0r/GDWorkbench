#!/usr/bin/env node
"use strict";
// Which rule holds (or breaks) one spot of a recorded GD play, in seconds: the spot is cut out of the level once (tools/spottest.js) and replayed with every
// GDLM_ switch of lib/physics.js and lib/dual.js at its other value, all in this one process. tools/switchsweep.js does whole plays (minutes a level); this one first.
//   node tools/spotsweep.js <id.kind> <from tick> <to tick> [--eps 0.02] [--all]
// Prints where today's rules leave GD in the cut spot, then each switch that moves that tick (--all: that changes the path at all). Moving objects stand still in a
// cut spot (as they are half way), so a spot on a moving group can part elsewhere than the whole play: it says so when it does.
const fs = require("fs"), path = require("path"), LIB = path.join(__dirname, "..", "lib");

function load(env) {   // the physics fresh, with these switches
  const keep = {}; for (const k in env) { keep[k] = process.env[k]; process.env[k] = env[k]; }
  for (const f of Object.keys(require.cache)) if (f.startsWith(LIB + path.sep)) delete require.cache[f];
  try { return Object.assign({}, require("../lib/gd.js"), require("../lib/objects.js"), require("../lib/physics.js")); }
  finally { for (const k in env) if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; }
}
module.exports = { load };
if (require.main === module) {
  const a = process.argv.slice(2), S = require("./spottest.js"), { switches } = require("./switchsweep.js");
  if (a.length < 3) { console.log("node tools/spotsweep.js <id.kind> <from tick> <to tick> [--eps 0.02] [--all]"); process.exit(1); }
  const [name, f, t] = a, { idx, make, GD, sim, run } = S.cut(name, +f, +t, "", a), spot = make(idx), sig = G => { try { return JSON.stringify(S.play(G, spot).map(q => [q[2].toFixed(3), q[4]])); } catch (e) { return "error " + e.message; } };
  const at = G => { try { const r = S.off(G, spot); return r === null ? "as GD" : r === -1 ? "another death" : "off at " + r; } catch (e) { return "error " + e.message; } }, base = at(GD), path0 = sig(GD);
  const whole = spot.want.find(q => { const s = sim.path[q[0]]; return !s || Math.abs(s.y - q[1]) > spot.eps; });
  console.log(`${name} ${f}-${t}: ${idx.length} objects near; today ${base} (whole level: ${whole ? "off at " + whole[0] : "as GD"})`);
  let n = 0; const src = ["physics.js", "dual.js"].map(q => fs.readFileSync(path.join(LIB, q), "utf8")).join("\n");
  for (const [k, v] of switches(src)) { const G = load({ [k]: v }), r = at(G); if (r !== base || (a.includes("--all") && sig(G) !== path0)) { n++; console.log(`  ${k}=${v}: ${r}`); } }
  console.log(`${n} switches change it`);
}
