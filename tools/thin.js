#!/usr/bin/env node
// tools/thin.js -- take out objects nobody can ever see or touch, so a heavy level fits GD's 40k object cap with its look kept
// (GDLM 111, 2026-12-09: 87.9k objects; tools/levelbudget.js HIGH_OBJ 40000, builders aim under MARGIN_OBJ 39500).
//
//   node tools/thin.js <level.gdlvl> [--route r.json] [--out f.gdlvl] [--margin 90] [--dt 0.05] [--dry]
//
// Two lossless steps (nothing the player can see along the route, or hit, is changed):
//   CULL    decoration with no group (key 57: nothing moves, fades or toggles it) that is never inside GD's view along the
//           route (tools/sceneview.js: the run, its camera, zoom and static cameras; sampled every --dt s, --margin units
//           round the window). Deaths happen next to the route, so the margin covers the views a death leaves.
//   HOLLOW  plain grid blocks (solid, no group, scale 1, turned by a multiple of 90) with a plain grid block on all four sides:
//           (or GD's ground under it): nothing can reach them, and the structure deco pass (tools/structdeco.js) dresses the inside anyway.
//           The route is run again after; if it no longer ends the same, the hollow is undone.
// The route: --route, else <level>.planned.json, else what sceneview finds (saved / viewer / planned).
// Module: thin(R, events, o) -> {culled, hollowed, before, after, note}; R = io.readGdlvl(file) (changed in place).
"use strict";
const fs = require("fs");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");

// (okG: groups that are only ever faded -- the living forge draws its own bodies over blocks it hides with one alpha trigger)
const SOLID_PLAIN = (o, okG) => { const p = o.props || {}, inf = GD.objInfo(o.id) || {};
  if (inf.kind !== "solid" || p[57] != null && p[57] !== "" && !(okG && String(p[57]).split(".").every(g => okG.has(g)))) return false;
  const sc = [32, 128, 129].map(k => p[k] == null || p[k] === "" ? 1 : +p[k]); if (sc.some(v => Math.abs(v - 1) > 1e-6)) return false;
  if ((o.rot != null ? +o.rot : +p[6] || 0) % 90) return false;
  return Math.abs(((o.x - 15) % 30 + 30) % 30) < 0.01 && Math.abs(((o.y - 15) % 30 + 30) % 30) < 0.01; };

function eventsOf(file, route) {
  const f = route || (file && file.replace(/\.gdlvl$/, ".planned.json"));
  if (f && fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, "utf8")); return j.events || j; }
  return null;
}

function runEnd(level, events) {
  const w = GD.makeWorld(level.objects, level.header), r = GD.run(w, events || []), path = r.path || r, s = path[path.length - 1];
  return { dead: !!(r.dead || s.dead), x: GD.progressX ? GD.progressX(s) : s.x };
}

function cull(R, events, o = {}) {
  const SV = require("./sceneview.js");
  const P = SV.prepare(null, { R, events: events || undefined });
  const m = o.margin == null ? 90 : +o.margin, dt = o.dt || 0.05, base = { zoom: 1 };
  // only decoration nothing moves or fades can go, and it stands still: so the camera alone is read per moment (not the whole
  // level's state) and each piece is asked only until it is seen once (the 231 s Hellgate, 157k objects: 167 s -> 5 s)
  const left = new Map(), drop = new Set();
  P.drawn.forEach(i => { const q = P.objs[i], p = q.props || {};
    if ((GD.objInfo(q.id) || {}).kind !== "decoration" || p[57] != null && p[57] !== "" || (P.V.groups[i] || []).length) return;
    const c = Math.floor(q.x / 120), [w, h] = SV.sizeOf(q);
    if (!left.has(c)) left.set(c, []); left.get(c).push({ i, x0: q.x - w, x1: q.x + w, y0: q.y - h, y1: q.y + h }); });
  for (let t = 0; t <= P.endT + dt; t += dt) {
    const at = Math.min(t, P.endT), v = P.view(at, GD.VFX.cameraAt(P.V, at, base)), x0 = v.x0 - m, x1 = v.x1 + m, y0 = v.y0 - m, y1 = v.y1 + m;
    for (let c = Math.floor((x0 - 2000) / 120); c <= Math.floor((x1 + 2000) / 120); c++) {   // the columns sceneview's inView looks in
      const l = left.get(c); if (!l) continue;
      const rest = l.filter(e => e.x1 < x0 || e.x0 > x1 || e.y1 < y0 || e.y0 > y1);
      if (rest.length < l.length) rest.length ? left.set(c, rest) : left.delete(c);
    }
  }
  for (const l of left.values()) for (const e of l) drop.add(e.i);
  return drop;
}

function hollow(level) {
  const fade = new Set(), used = new Set(); for (const q of level.objects) { const p = q.props || {}; for (const k of [51, 71]) if (p[k]) (q.id === 1007 && k === 51 ? fade : used).add(String(p[k])); }
  for (const g of used) fade.delete(g);
  const at = new Map(); level.objects.forEach((q, i) => { if (SOLID_PLAIN(q, fade)) at.set(Math.round(q.x) + "," + Math.round(q.y), i); });
  const drop = new Set();
  for (const [k, i] of at) { const [x, y] = k.split(",").map(Number);
    if (at.has((x - 30) + "," + y) && at.has((x + 30) + "," + y) && (y < 30 || at.has(x + "," + (y - 30))) && at.has(x + "," + (y + 30))) drop.add(i); }
  return drop;
}

function thin(R, events, o = {}) {
  const level = R.level, before = level.objects.length, t0 = Date.now();
  const dc = o.cull === false ? new Set() : cull(R, events, o);
  const dh = o.hollow === false ? new Set() : hollow(level);
  const keepAll = level.objects;
  let ref = null; if (dh.size && events) ref = runEnd(level, events);
  level.objects = keepAll.filter((q, i) => !dc.has(i) && !dh.has(i));
  let hollowed = dh.size;
  if (ref) { const now = runEnd(level, events);
    if (now.dead !== ref.dead || Math.abs(now.x - ref.x) > 1) { level.objects = keepAll.filter((q, i) => !dc.has(i)); hollowed = 0; } }
  const after = level.objects.length;
  const note = `thin: ${before} -> ${after} objects (${dc.size} deco never in view culled, ${hollowed} block insides hollowed${dh.size && !hollowed ? `; hollow UNDONE: the route changed` : ""}; ${((Date.now() - t0) / 1000).toFixed(1)} s)`;
  return { culled: dc.size, hollowed, before, after, note };
}

module.exports = { thin, cull, hollow, SOLID_PLAIN, eventsOf };

if (require.main === module) {
  require("./heavy.js").claim();
  const a = process.argv.slice(2), file = a.find(s => !s.startsWith("--") && /\.gdlvl$/.test(s));
  const opt = k => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : null; };
  if (!file) { console.log("usage: node tools/thin.js <level.gdlvl> [--route r.json] [--out f] [--margin 90] [--dt 0.05] [--dry]"); process.exit(1); }
  const R = readGdlvl(file), ev = eventsOf(file, opt("route"));
  const r = thin(R, ev, { margin: opt("margin"), dt: opt("dt") && +opt("dt") });
  console.log(r.note);
  if (!a.includes("--dry")) { const out = opt("out") || file; writeGdlvl(out, R.rec, R.level); console.log("wrote", out); }
}
