#!/usr/bin/env node
// tools/playsame.js -- do two versions of a level play the same (Evgeni 2026-12-13, optimizing the released levels: "never change
// gameplay"). For a deco-only change (tools/objopt.js, tools/resign.js, a look pass) the two levels must give the player the very
// same path tick by tick for ANY input, not only the saved route.
//
//   node tools/playsame.js <before.gdlvl> <after.gdlvl> [--runs 12] [--route r.json] [--route-of <level whose planned / saved route to use>]
//
// Runs on both: the planned / saved route (--route, or <before>.planned.json beside it), no press at all, a held button, and
// --runs seeded random tap patterns (taps every 0.1-0.6 s, held 1-15 ticks). Each pair of runs must match on every tick (x, y,
// mode, gravity, dead), and every object a player can touch (blocks, hazards, portals, orbs, pads, coins) must be the same apart
// from its groups. Prints SAME or the first tick and input set where they part; exit code 1 on any difference.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function randomEvents(seed, ticks) {
  const r = rng(seed), ev = []; let t = Math.floor(r() * 60);
  while (t < ticks) { const hold = 1 + Math.floor(r() * 15); ev.push({ tick: t, type: "press" }, { tick: t + hold, type: "release" }); t += hold + 24 + Math.floor(r() * 120); }
  return ev;
}
const key = s => [Math.round(s.x * 100), Math.round(s.y * 100), s.mode, s.grav || s.flip || 0, s.dead ? 1 : 0].join(",");
function compare(wa, wb, events) {
  const ra = GD.run(wa, events), rb = GD.run(wb, events), n = Math.max(ra.path.length, rb.path.length);
  for (let i = 0; i < n; i++) {
    const a = ra.path[i], b = rb.path[i];
    if (!a || !b || key(a) !== key(b)) return { tick: i, a: a && key(a), b: b && key(b) };
  }
  return null;
}
function loadRoute(file, explicit, name) {
  if (explicit) {   // a route file ({events} / [ticks]) or a spec / list of seed presses [{t, hold}] (seconds)
    const j = JSON.parse(fs.readFileSync(explicit, "utf8")), l = j.events || j.seedPresses || j;
    if (Array.isArray(l) && l.length && l[0] && l[0].t != null && l[0].tick == null)
      return l.flatMap(p => { const a = Math.round(p.t * 240), b = Math.max(a + 1, Math.round((p.t + (p.hold || 0.02)) * 240)); return [{ tick: a, type: "press" }, { tick: b, type: "release" }]; });
    return l;
  }
  try { const SOL = require("./solutions.js"), sol = SOL.get(readGdlvl(file).levelStr, true); if (sol && sol.ok && sol.events) return sol.events; } catch (e) {}
  try { return require("./planned.js").plannedEvents(name || "", file); } catch (e) { return null; }
}
function check(fa, fb, o = {}) {
  const A = readGdlvl(fa), B = readGdlvl(fb), la = GD.parseLevel(A.levelStr), lb = GD.parseLevel(B.levelStr);
  const wa = GD.makeWorld(la.objects, la.header), wb = GD.makeWorld(lb.objects, lb.header);
  const ticks = Math.ceil((wa.endX / 311.58) * 240) + 600;   // ~ the level at 1x and then some
  const sets = [];
  const route = loadRoute(o.routeOf || fa, o.route, A.name);
  if (route) sets.push(["route", route]);
  sets.push(["none", []], ["held", [{ tick: 0, type: "press" }]]);
  for (let i = 0; i < (o.runs || 12); i++) sets.push(["random" + i, randomEvents(1000 + i, ticks)]);
  const bad = [];
  for (const [name, ev] of sets) { const d = compare(wa, wb, ev); if (d) bad.push(Object.assign({ name }, d)); }
  let routeEnd = null;
  if (route) { const r = GD.run(wb, route), e = r.path[r.path.length - 1]; routeEnd = r.done || (!e.dead && e.x >= wb.endX) ? "clears" : `dies at ${(100 * GD.progressX(e) / wb.endX).toFixed(1)}%`; }
  const touch = sameTouchables(la, lb);
  if (touch.diff) bad.push({ name: "touchables", tick: "-", a: `${touch.n} objects a player can touch`, b: `${touch.diff} differ` });
  return { sets: sets.map(s => s[0]), bad, routeEnd, touch };
}
// the objects a player can touch (anything with a kind other than deco: blocks, slopes, hazards, portals, orbs, pads, coins), by
// everything but their groups (objopt may join twin groups) -- a route that dies early still covers the whole level this way
function touchables(level) {
  const OBJ = require("../lib/objects.js"), m = new Map();
  for (const o of level.objects) {
    const inf = OBJ.objInfo ? OBJ.objInfo(o.id) : null;
    if (!inf || !inf.kind || /^(deco|decoration|trigger|text)$/.test(inf.kind)) continue;
    const p = Object.assign({}, o.props); delete p[57]; delete p[155];
    const k = [o.id, o.x, o.y, o.rot || 0, o.flipX ? 1 : 0, o.flipY ? 1 : 0, JSON.stringify(Object.keys(p).sort().map(q => q + ":" + p[q]))].join("|");
    m.set(k, (m.get(k) || 0) + 1);
  }
  return m;
}
function sameTouchables(la, lb) {
  const a = touchables(la), b = touchables(lb); let diff = 0, n = 0;
  // as sets: an exact copy on the same spot (objopt DUP) has the very same hitbox, so it never changes the play
  for (const [k, c] of a) { n += c; if (!b.has(k)) diff += c; }
  for (const [k, c] of b) if (!a.has(k)) diff += c;
  return { n, diff };
}
module.exports = { check, compare, randomEvents, touchables, sameTouchables, loadRoute };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const files = a.filter((x, i) => x.endsWith(".gdlvl") && !["--route", "--route-of"].includes(a[i - 1]));
  if (files.length !== 2) { console.log("usage: node tools/playsame.js <before.gdlvl> <after.gdlvl> [--runs N] [--route r.json]"); process.exit(2); }
  const r = check(files[0], files[1], { runs: +(opt("--runs") || 12), route: opt("--route"), routeOf: opt("--route-of") });
  if (!r.bad.length) { console.log(`SAME: ${r.sets.length} input sets (${r.sets.join(", ")}) play tick for tick alike, all ${r.touch.n} objects a player can touch unchanged${r.routeEnd ? "; the route " + r.routeEnd : ""}`); process.exit(0); }
  for (const b of r.bad) console.log(`DIFF ${b.name}: from tick ${b.tick}: ${b.a} vs ${b.b}`);
  process.exit(1);
}
