// node tools/popin.js <level.gdlvl> [--route <solution.json>] [--max 8]   -- deco that FLASHES or JUMPS on screen
//
// Evgeni 2026-11-28, Hellgate's auto and gameplay: "shapes appear a lot of time and i saw them i guess when we spawn them.
// but they flash for a bit and then port" -- "blocks here too". A moved / toggled / faded group is drawn where it was
// built until its first trigger fires; when that place is on screen, the player sees it for a moment, then it teleports
// (a move at once) or vanishes (a toggle off / alpha 0). Walks the level's own run (lib/vfx.js, as the viewer draws it)
// 60 times a second and lists:
//   PORT   a group on screen jumps more than 40 units in one frame (a move "at once" while it is in view)
//   FLASH  a group on screen is shown, then hidden within 0.6 s of first being in view (it should start hidden)
//   VANISH a group seen for 0.6 s+ fades / toggles out while still in view (RainbowRoad v11, Evgeni 2026-12-12: "a lot of
//          the deco keeps turning off", "ground turns off": the crystal fall-away sank floor pieces under the player): judged where the fade STARTS; a soft (0.4 s+) fade of
//          background deco (B3 and back, or nowhere near the play) and spark bursts under 5 objects are left out. v11 62 -> v12 0
// Bursts that are meant to last half a second (a fireball's impact) show as FLASH too: read the group.
// The camera window: 6.5 blocks behind and 12 ahead of the player, 8 blocks up and down from its height.
// Exit 0 always; report.js / judge can read flashPort(level, path) -> {ports, flashes, spots}.
"use strict";
const fs = require("fs");
const { readGdlvl, GD } = require("./io.js");
GD.VFX = GD.VFX || require("../lib/vfx.js").VFX;
const TPS = 240, BACK = 6.5 * 30, AHEAD = 12 * 30, UPDOWN = 8 * 30;
function flashPort(level, path, o = {}) {
  const V = GD.VFX.build(level, path, null), objs = level.objects, groups = new Map();
  objs.forEach((q, i) => { if (V.trigIdx && V.trigIdx.has(i)) return; const gs = V.groups[i] || []; for (const g of gs) { if (!groups.has(g)) groups.set(g, []); groups.get(g).push(q); } });
  const dyn = [...groups.keys()].filter(g => V.move[g] || V.toggle[g] || V.alpha[g]);
  const last = new Map(), seen = new Map(), hidden = new Set(), wasShown = new Map(), vanished = new Set(), spots = [], step = TPS / 60, endT = (path.length - 1) / TPS;
  const OBJ = require("../lib/objects.js"), playCells = new Set();
  for (const q of objs) { const k = (OBJ.objInfo(q.id) || {}).kind; if (k === "solid" || k === "hazard") playCells.add(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30)); }
  const onPlay = new Set(); for (const [g, ms] of groups) if (ms.some(q => [0, -15, 15].some(dx => [0, -15, 15].some(dy => playCells.has(Math.floor((q.x + dx) / 30) + "," + Math.floor((q.y + dy) / 30)))))) onPlay.add(g);
  const base = { col: {}, alpha: {}, zoom: 1 };
  for (let k = 0; k < path.length; k += step) {
    const t = k / TPS, dt = step / TPS, st = GD.VFX.stateAt(V, t, base), p = path[k], px = GD.progressX ? GD.progressX(p) : p.x;
    for (const g of dyn) {
      const ms = groups.get(g), off = st.offsets[g] || [0, 0], shown = !st.off[g] && (st.alpha[g] ?? 1) > 0.1;
      const viewAt = o2 => shown && ms.some(q => q.x + o2[0] > px - BACK && q.x + o2[0] < px + AHEAD && Math.abs(q.y + o2[1] - p.y) < UPDOWN);
      const inView = viewAt(off), prev = last.get(g); last.set(g, off);
      if (prev && (inView || viewAt(prev)) && Math.hypot(off[0] - prev[0], off[1] - prev[1]) > 40 && !(V.move[g] || []).some(e => e.lockX || e.lockY) && (V.move[g] || []).some(e => e.t > t - 1 / 60 - 1e-6 && e.t <= t + 1e-6 && e.dur < 0.05))
        spots.push({ kind: "PORT", g, t: +t.toFixed(2), x: Math.round(px), by: Math.round(Math.hypot(off[0] - prev[0], off[1] - prev[1])), n: ms.length });
      if (inView && !seen.has(g)) seen.set(g, t);
      const ws = wasShown.get(g); wasShown.set(g, shown);
      // a soft fade (0.4 s+) of background deco (a section's background crossfading to the next; deco ON the play -- within half a
      // block of a block or hazard: dressing, ground -- never fades out in view) and spark bursts (under 5 objects) are meant to go
      const soft = (!onPlay.has(g) || ms.every(q => +(q.props || {})[24] <= -3)) && (V.alpha[g] || []).some(e => e.t <= t + 1e-6 && e.t > t - 2 && e.to <= 0.1 && e.dur >= 0.4);
      // the fade STARTS while the group is in view (a 0.6 s fade ends with the player ~200 units on: judged where it begins)
      const goes = (V.alpha[g] || []).some(e => e.to <= 0.1 && e.t > t - dt - 1e-6 && e.t <= t + 1e-6) || (V.toggle[g] || []).some(e => e.on === false && e.t > t - dt - 1e-6 && e.t <= t + 1e-6);
      if (goes && inView && !soft && ms.length >= 5 && seen.has(g) && t - seen.get(g) >= 0.6 && !vanished.has(g)) { vanished.add(g); spots.push({ kind: "VANISH", g, t: +t.toFixed(2), x: Math.round(px), n: ms.length }); }
      if (ws && !shown && !soft && ms.length >= 5 && seen.has(g) && t - seen.get(g) >= 0.6 && !vanished.has(g) && ms.some(q => q.x + (prev || off)[0] > px - BACK && q.x + (prev || off)[0] < px + AHEAD && Math.abs(q.y + (prev || off)[1] - p.y) < UPDOWN))
        { vanished.add(g); spots.push({ kind: "VANISH", g, t: +t.toFixed(2), x: Math.round(px), n: ms.length }); }
      if (!shown && seen.has(g) && !hidden.has(g)) { hidden.add(g); if (t - seen.get(g) < 0.6) spots.push({ kind: "FLASH", g, t: +seen.get(g).toFixed(2), x: Math.round(px), shownFor: +(t - seen.get(g)).toFixed(2), n: ms.length }); }
    }
  }
  const ports = spots.filter(s => s.kind === "PORT"), flashes = spots.filter(s => s.kind === "FLASH"), vanishes = spots.filter(s => s.kind === "VANISH");
  return { ports: ports.length, flashes: flashes.length, vanishes: vanishes.length, groups: new Set(spots.map(s => s.g)).size, spots, endT };
}
module.exports = { flashPort };
if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  const R = readGdlvl(a[0]), world = GD.makeWorld(R.level.objects, R.level.header);
  let events = [];
  if (opt("--route")) { const j = JSON.parse(fs.readFileSync(opt("--route"), "utf8")); events = (j.solution || j).events; }
  else { try { global.window = global.window || {}; require("../viewer/levels.js"); const e = (window.GD_LEVELS || []).find(l => a[0].endsWith(l.file)); if (e && e.solution) events = e.solution.events; } catch (e) {}
    if (!events.length) try { const sol = require("./solutions.js").get(R.levelStr, true); if (sol && sol.events) events = sol.events; } catch (e) {} }
  const run = GD.run(world, events), path = run.path || run;
  const r = flashPort(R.level, path), max = +(opt("--max") || 8);
  console.log(`${a[0]}: ${r.ports} PORT, ${r.flashes} FLASH, ${r.vanishes} VANISH, ${r.groups} groups (${r.endT.toFixed(1)} s)`);
  for (const s of r.spots.slice(0, max)) console.log(`  ${s.kind} group ${s.g} (${s.n} objects) at ${s.t} s, x ${s.x}` + (s.by ? `: jumps ${s.by} units` : s.kind === "VANISH" ? ": fades out while in view" : `: shown ${s.shownFor} s, then hidden`));
}
