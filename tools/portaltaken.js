// node tools/portaltaken.js <level.gdlvl> [...] [--route r.json] -- portals the level's own route rides past without taking them.
// Evgeni 2026-12-01 on TowerOfSkill v22 floor 2: "something bugged on 2nd floor with the robot path. the intended way is unreachable".
// The robot piece was built to flip upside down at a gravity portal and run the roof; the floor's planned route slipped past the
// portal, the portal pass then stretched it (so a player can't miss it) and the planned route died, and the build "fixed" that by
// shrinking the portal back -- keeping a route that skips the piece's own idea. RULE: the route a level ships with takes every
// mode and gravity portal it crosses (a column of copies counts once); MISSED = after crossing the portal's x the player's mode /
// gravity is not the portal's, though it was different before. A floor / section whose route misses a portal is rerolled, never
// patched by shrinking the portal. rules.js "portal taken"; towerlab gates every floor on it. Test: node tests/portaltaken.js.
const fs = require("fs"), path = require("path");
const OBJ = require("../lib/objects.js");
function check(level, events, GD) {
  const r = GD.run(GD.makeWorld(level.objects, level.header), events);
  return { missed: onPath(level.objects, r.path, GD), dead: !!r.dead };
}
// onPath(objects, path, GD): the same on a run's path (towergen calls it on each floor try with that floor's objects)
function onPath(objects, P, GD) {
  const out = []; if (!P || !P.length) return out;
  if (objects.some(o => o.id === 286)) return out;   // dual: two players, the other one takes it (not judged here)
  const XY = P.map(s => GD.worldXY ? GD.worldXY(s) : [s.x, s.y]);   // world position (turned rooms too)
  const ps = objects.map(o => ({ o, i: OBJ.objInfo(o.id) || {} })).filter(p => (p.i.kind === "gravity" && p.i.grav) || p.i.kind === "mode")
    .sort((a, b) => a.o.x - b.o.x);
  const cols = []; for (const p of ps) { const c = cols.find(c => Math.abs(c.x - p.o.x) <= 20 && c.kind === p.i.kind && (c.grav === p.i.grav && c.mode === p.i.mode)); if (c) c.n++; else cols.push({ x: p.o.x, y: p.o.y, id: p.o.id, kind: p.i.kind, grav: p.i.grav, mode: p.i.mode, name: p.i.name, n: 1 }); }
  for (const c of cols) {
    // the first tick the player crosses the portal's x, either way, near its height (a portal of another room is far above / below)
    let t = -1; for (let i = 1; i < XY.length; i++) if ((XY[i - 1][0] - c.x) * (XY[i][0] - c.x) <= 0 && XY[i - 1][0] !== XY[i][0] && Math.abs(XY[i][1] - c.y) < 300) { t = i; break; }
    if (t < 1) continue;
    const before = P[Math.max(0, t - 12)], after = P[Math.min(P.length - 1, t + 6)];
    const want = c.kind === "gravity" ? (s => Math.sign(s.grav || 1) === c.grav) : (s => s.mode === c.mode);
    if (!want(before) && !want(after)) out.push({ x: Math.round(c.x), y: Math.round(c.y), name: c.name, t: +(t / GD.PHYS.TPS).toFixed(2), playerY: Math.round(XY[t][1]) });
  }
  return out;
}
function routeOf(file, L) {
  for (const f of [file.replace(/\.gdlvl$/, ".planned.json"), file.replace(/\.gdlvl$/, ".probe.json")]) if (fs.existsSync(f)) { const ev = JSON.parse(fs.readFileSync(f, "utf8")).events; if (ev && ev.length) return ev; }
  return L.solution && L.solution.events || null;
}
if (require.main === module) {
  const io = require("./io.js"), a = process.argv.slice(2), ri = a.indexOf("--route"); let bad = 0;
  for (const f of a.filter(x => x.endsWith(".gdlvl"))) { const R = io.readGdlvl(f), ev = ri >= 0 ? JSON.parse(fs.readFileSync(a[ri + 1], "utf8")).events : routeOf(f, R.level);
    if (!ev) { console.log(`${path.basename(f)}: no route`); continue; }
    const c = check(R.level, ev, io.GD); bad += c.missed.length;
    console.log(`${path.basename(f)}: ${c.missed.length} portal(s) the route rides past${c.dead ? " (route dies)" : ""}`);
    for (const m of c.missed) console.log(`  MISSED ${m.name} at x ${m.x}, y ${m.y} (${m.t} s; player at y ${m.playerY})`); }
  process.exit(bad ? 1 : 0);
}
module.exports = { check, onPath };
