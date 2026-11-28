// node tools/portalroom.js <level.gdlvl> [--ticks 6] [--json]  -- portal exits with no room, and portal stacks
//   (Evgeni's live-scenery run of Hellgate v13, 2026-11-28, probe attempts 405 / 408: the wave came out of a wall of wave
//   portals falling at vy -5.19 onto a block top 6 units under it and died the next tick in the game; the sim slid on).
//   From the level's saved route (tools/solutions.js; else a zero-press run):
//     NO ROOM  a mode / gravity portal the route crosses, after which the player touches a block (grounded, a slide or a
//              ceiling) within --ticks ticks while it was not touching one before the portal -- in a flying mode
//              (wave, ship, ufo, swing) that is a likely death in GD even where the sim lives;
//     STACK    3 or more portals of different kinds within 3 columns (90 units) of x: a "morse code" wall that reads
//              as junk (his words on v13's end); one kind stacked over the height is a wall, not a stack.
//   Library: check(level, events) -> {noRoom: [...], stacks: [...]}.
"use strict";
const path = require("path");
const { GD, readGdlvl } = require("./io.js");
const TPS = GD.PHYS.TPS, FLY = new Set(["wave", "ship", "ufo", "swing"]);
const PORTAL_KINDS = new Set(["mode", "gravity", "speed", "size"]);
const kindOf = q => (GD.objInfo(q.id) || {}).kind;

function check(level, events, o = {}) {
  const N = o.ticks || 6, w = GD.makeWorld(level.objects, level.header), p = GD.run(w, events || []).path;
  const portals = level.objects.filter(q => PORTAL_KINDS.has(kindOf(q))).sort((a, b) => a.x - b.x);
  const touching = s => !!(s.grounded || s.onSlope || (s.ceilY != null && Math.abs(s.y - s.ceilY) < 1));
  const noRoom = [];
  // the ticks where the mode or gravity changed: a portal was crossed there
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i];
    if (a.mode === b.mode && a.grav === b.grav) continue;
    if (touching(a)) continue;
    for (let k = 0; k <= N && i + k < p.length; k++) if (touching(p[i + k])) {
      noRoom.push({ t: +(i / TPS).toFixed(2), x: Math.round(GD.progressX ? GD.progressX(b) : b.x), y: Math.round(b.y), from: a.mode, to: b.mode, vy: +(b.vy || 0).toFixed(2), ticks: k, flying: FLY.has(b.mode) });
      break;
    }
  }
  const stacks = [];
  for (let i = 0; i < portals.length; ) {
    let j = i; while (j + 1 < portals.length && portals[j + 1].x - portals[i].x <= 90) j++;
    const kinds = new Set(portals.slice(i, j + 1).map(q => q.id));
    if (kinds.size >= 3) stacks.push({ x: Math.round(portals[i].x), n: j - i + 1, kinds: [...kinds].map(id => (GD.objInfo(id) || {}).name || id) });
    i = j + 1;
  }
  return { noRoom, stacks, secs: +(p.length / TPS).toFixed(1), dies: p[p.length - 1].dead ? p[p.length - 1].why : null };
}

module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const R = readGdlvl(path.resolve(a[0])), sol = require("./solutions.js").get(R.levelStr, true);
  const r = check(R.level, sol && sol.ok ? sol.events : [], { ticks: +(opt("--ticks") || 6) });
  if (a.includes("--json")) { console.log(JSON.stringify(r, null, 1)); process.exit(0); }
  console.log(`${R.name}: ${r.noRoom.length} portal exits with no room (${r.noRoom.filter(q => q.flying).length} flying), ${r.stacks.length} portal stacks` + (sol ? "" : " (no saved route: zero-press run)"));
  for (const q of r.noRoom) console.log(`  NO ROOM ${q.t} s x ${q.x}: ${q.from} -> ${q.to}, touches a block ${q.ticks} ticks after (vy ${q.vy})`);
  for (const q of r.stacks) console.log(`  STACK x ${q.x}: ${q.n} portals of ${q.kinds.length} kinds (${q.kinds.join(", ")})`);
}
