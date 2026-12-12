// node tools/portalroom.js <level.gdlvl> [--ticks 6] [--json]  -- portal exits with no room, and portal stacks
//   (Evgeni's live-scenery run of Hellgate v13, 2026-11-28, probe attempts 405 / 408: the wave came out of a wall of wave
//   portals falling at vy -5.19 onto a block top 6 units under it and died the next tick in the game; the sim slid on).
//   From the level's saved route (tools/solutions.js; else a zero-press run):
//     NO ROOM  a mode / gravity portal the route crosses, after which the player touches a block (grounded, a slide or a
//              ceiling) within --ticks ticks while it was not touching one before the portal -- in a flying mode
//              (wave, ship, ufo, swing) that is a likely death in GD even where the sim lives;
//     STACK    3 or more portals of different kinds within 3 columns (90 units) of x: a "morse code" wall that reads
//              as junk (his words on v13's end); one kind stacked over the height is a wall, not a stack.
//     CROWDED  (Evgeni 2026-11-30 on ThroughHell v5.3 at 78%: "in one transition there is a block very near or inside the
//              portals. it should happen in such corridors, they should be easy to transition"): where the route changes
//              mode or gravity, a block, slope or hazard inside the clear zone round the player there -- CLEAR_X (1.5 blocks)
//              either side, CLEAR_Y (1.4 blocks) above and below, the portal's own height. Read where the player meets the
//              portal, so a portal that follows the player is judged where it ends up. rules.js "portal room".
//     OFFPATH  (Evgeni 2026-12-12 on RainbowRoad's ship -> cube: "its not in the corridor its bugged up"): a mode / gravity
//              portal the route takes only by its far edge (the player's centre outside the portal's height, only its box grazing the
//              portal), or whose centre sits behind a block from the player (in a notch of the roof / floor,
//              not in the corridor the player flies). rules.js "portal room".
//   Library: check(level, events) -> {noRoom: [...], stacks: [...], crowded: [...], offPath: [...]}.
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
  // CROWDED: the clear zone round the player at each mode / gravity change
  const crowded = [], CX = o.clearX ?? 45, CY = o.clearY ?? 42;
  const near = w.items.filter(b => b.kind === "solid" || b.kind === "slope" || b.kind === "hazard");
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (a.mode === b.mode && a.grav === b.grav) continue;
    const x = b.x, y = b.y, px = GD.progressX ? GD.progressX(b) : x;
    if (!portals.some(q => Math.abs(q.x - px) < 60 && (kindOf(q) === "mode" || kindOf(q) === "gravity"))) continue;   // a flip by a click (ball, spider ...) is play, not a portal
    // the floor (or roof) the player stands on is not in the way
    const feet = a.grounded || a.onSlope ? (a.grav < 0 || a.upside ? 1 : -1) : 0;
    const hit = near.filter(q => q.x1 > x - CX && q.x0 < x + CX && q.y1 > y - CY && q.y0 < y + CY && !(feet < 0 && q.y1 <= y - 14) && !(feet > 0 && q.y0 >= y + 14));
    if (hit.length) crowded.push({ t: +(i / TPS).toFixed(2), x: Math.round(GD.progressX ? GD.progressX(b) : x), y: Math.round(y), from: a.mode, to: b.mode, n: hit.length,
      what: [...new Set(hit.map(q => q.kind))].join(" / "), gap: Math.round(Math.min(...hit.map(q => Math.max(q.x0 - x, x - q.x1, q.y0 - y, y - q.y1, 0)))) }); }
  // OFFPATH: where the route meets each mode / gravity portal
  const offPath = [], solids = w.items.filter(b => b.kind === "solid" || b.kind === "slope");
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (a.mode === b.mode && a.grav === b.grav) continue;
    const px = GD.progressX ? GD.progressX(b) : b.x;
    const q = portals.filter(q => Math.abs(q.x - px) < 60 && (kindOf(q) === "mode" || kindOf(q) === "gravity")).sort((u, v) => Math.abs(u.y - b.y) - Math.abs(v.y - b.y))[0];
    if (!q) continue;
    const hh = ((GD.objInfo(q.id) || {}).hit || { h: 86 }).h / 2 * (GD.scaleOf ? [].concat(GD.scaleOf(q)).pop() : 1), dy = b.y - q.y;
    const lo = Math.min(b.y, q.y), hi = Math.max(b.y, q.y);
    const wall = solids.some(s => s.x1 > q.x - 4 && s.x0 < q.x + 4 && s.y0 < hi - 1 && s.y1 > lo + 1);
    if (wall || Math.abs(dy) > hh) offPath.push({ t: +(i / TPS).toFixed(2), x: Math.round(px), y: Math.round(b.y), py: Math.round(q.y), from: a.mode, to: b.mode,
      off: Math.round(dy), half: Math.round(hh), wall }); }
  const stacks = [];
  for (let i = 0; i < portals.length; ) {
    let j = i; while (j + 1 < portals.length && portals[j + 1].x - portals[i].x <= 90) j++;
    const kinds = new Set(portals.slice(i, j + 1).map(q => q.id));
    if (kinds.size >= 3) stacks.push({ x: Math.round(portals[i].x), n: j - i + 1, kinds: [...kinds].map(id => (GD.objInfo(id) || {}).name || id) });
    i = j + 1;
  }
  return { noRoom, stacks, crowded, offPath, secs: +(p.length / TPS).toFixed(1), dies: p[p.length - 1].dead ? p[p.length - 1].why : null };
}

module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const R = readGdlvl(path.resolve(a[0])), sol = require("./solutions.js").get(R.levelStr, true);
  const r = check(R.level, sol && sol.ok ? sol.events : [], { ticks: +(opt("--ticks") || 6) });
  if (a.includes("--json")) { console.log(JSON.stringify(r, null, 1)); process.exit(0); }
  console.log(`${R.name}: ${r.noRoom.length} portal exits with no room (${r.noRoom.filter(q => q.flying).length} flying), ${r.crowded.length} crowded mode changes, ${r.stacks.length} portal stacks` + (sol ? "" : " (no saved route: zero-press run)"));
  for (const q of r.noRoom) console.log(`  NO ROOM ${q.t} s x ${q.x}: ${q.from} -> ${q.to}, touches a block ${q.ticks} ticks after (vy ${q.vy})`);
  for (const q of r.offPath) console.log(`  OFFPATH ${q.t} s x ${q.x}: ${q.from} -> ${q.to}, the player at y ${q.y} takes the portal at y ${q.py} ${q.wall ? "through a block (portal in a notch, not in the corridor)" : "by its edge"} (${q.off} of ${q.half})`);
  for (const q of r.crowded) console.log(`  CROWDED ${q.t} s x ${q.x}: ${q.from} -> ${q.to}, ${q.n} ${q.what} piece(s) in the clear zone round the player (nearest ${q.gap} units away)`);
  for (const q of r.stacks) console.log(`  STACK x ${q.x}: ${q.n} portals of ${q.kinds.length} kinds (${q.kinds.join(", ")})`);
}
