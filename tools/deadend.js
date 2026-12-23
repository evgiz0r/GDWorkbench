// node tools/deadend.js <level.gdlvl ...> [--every 0.5] [--secs 3]            -- side ways that die LATER (dead ends)
// node tools/deadend.js --fix <spec.json> [--level levels/x.gdlvl] [--dry]   -- block them where they leave the route
//   Evgeni 2026-11-30: "thats why its better to block falls of the map completely" -- a player who falls off a platform or
//   floats off the route should die right there, not ride a side way that only kills them a second later (the Tower's floor
//   gap at ~43%). From the route's state every `every` s, the player lets go, holds, or taps once; DEADEND = it leaves the
//   route's band (2.5+ rows off where the route is at that x) and is still alive 0.75 s+ after, then dies within `secs`.
//   (One that lives on far off the route is tools/escape.js's ESCAPE.) The fix puts a mounted spike on that side way 0.3-1 s
//   after it leaves (standing on a block or the ground, or hanging under one; 1+ block clear of the route), kept when the
//   route still clears and the side way now dies sooner; the spikes go in the spec (typebuild --run runs it).
//   Exported: deadends(GD, objects, header, events, opts) -> [{t, pattern, x, y, leave, life, pts}], fix(level, events) -> {added, log}.
"use strict";
const OFF = 2.5 * 30, LIVE = 0.75;
function deadends(GD, objects, header, events, o = {}) {
  const w = GD.playWorld(GD.makeWorld(objects, header)), run = GD.run(w, events);
  if (!run.done) return [];
  const pth = run.path, every = Math.round((o.every || 0.5) * 240), span = Math.round((o.secs || 3) * 240), out = [];
  // the route's height by x (its own band: min / max y at each 30-unit column)
  const band = new Map(); for (const p of pth) { const c = Math.floor(GD.progressX ? GD.progressX(p) / 30 : p.x / 30), b = band.get(c); if (!b) band.set(c, [p.y, p.y]); else { b[0] = Math.min(b[0], p.y); b[1] = Math.max(b[1], p.y); } }
  const off = p => { const c = Math.floor(p.x / 30); let d = Infinity; for (let k = c - 1; k <= c + 1; k++) { const b = band.get(k); if (b) d = Math.min(d, p.y < b[0] ? b[0] - p.y : p.y > b[1] ? p.y - b[1] : 0); } return d; };
  const pre = events.slice().sort((a, b) => a.tick - b.tick);
  let lastX = -1e9;
  for (let t0 = every; t0 < pth.length - 240; t0 += every) { if (o.at && !o.at(t0)) continue;   // o.at(tick): only from the moments it says yes to
    const before = pre.filter(e => e.tick < t0), held = before.length && before[before.length - 1].type === "press";
    const pats = { "let go": held ? [{ tick: t0, type: "release" }] : [], hold: held ? [] : [{ tick: t0, type: "press" }], tap: held ? [{ tick: t0, type: "release" }, { tick: t0 + 2, type: "press" }, { tick: t0 + 3, type: "release" }] : [{ tick: t0, type: "press" }, { tick: t0 + 1, type: "release" }] };
    for (const [name, ev] of Object.entries(pats)) {
      const r = GD.run(w, before.concat(ev), { until: t0 + span + 1 });   // (only a death within the span counts)
      const p = r.path; let leave = null;
      for (let t = t0; t < p.length; t++) if (off(p[t]) >= OFF) { leave = t; break; }
      if (leave == null) continue;
      const dead = r.dead && p.length - 1 - t0 <= span, life = (p.length - 1 - leave) / 240;
      if (!dead || life < LIVE) continue;
      if (p[leave].x - lastX < 90) continue;   // one per side way
      lastX = p[leave].x;
      out.push({ t: +(t0 / 240).toFixed(2), pattern: name, x: Math.round(p[leave].x), y: Math.round(p[leave].y), leave, life: +life.toFixed(2), pts: p.slice(leave, Math.min(p.length, leave + 240)).filter((_, i) => i % 3 === 0).map(q => [q.x, q.y]) });
    }
  }
  return out;
}
function fix(level, events, o = {}) {
  const { GD } = require("./io.js"); let objs = level.objects.slice(); const added = [], log = [];
  const kindAt = (x, y, kinds, h = 16) => objs.some(q => { const k = (GD.objInfo(q.id) || {}).kind; return kinds.includes(k) && Math.abs(q.x - x) < h && Math.abs(q.y - y) < h; });
  const route = GD.run(GD.makeWorld(objs, level.header), events).path.filter((_, i) => i % 3 === 0);
  for (const d of deadends(GD, objs, level.header, events, o)) {
    let done = false;
    for (const [x, y] of d.pts.slice(Math.round(0.3 * 80), Math.round(1.0 * 80))) {
      const c = Math.floor(x / 30), r = Math.floor(y / 30); if (r < 0) continue; const cx = c * 30 + 15, cy = r * 30 + 15;
      if (kindAt(cx, cy, ["solid", "slope", "hazard"], 28) || route.some(q => Math.hypot(q.x - cx, q.y - cy) < 40)) continue;
      const rot = r === 0 || kindAt(cx, cy - 30, ["solid"]) ? 0 : kindAt(cx, cy + 30, ["solid"]) ? 180 : null; if (rot == null) continue;
      const o2 = objs.concat([{ id: 8, x: cx, y: cy, rot, flipX: false, flipY: false, props: {} }]), w2 = GD.makeWorld(o2, level.header);
      if (!GD.run(w2, events).done) continue;
      objs = o2; added.push({ c, r, rot }); log.push(`${d.pattern} at ${d.t} s (block ${Math.round(d.x / 30)}): lived ${d.life} s off the route; spike at column ${c}, row ${r}`); done = true; break;
    }
    if (!done) log.push(`${d.pattern} at ${d.t} s (block ${Math.round(d.x / 30)}): lived ${d.life} s off the route; no mounted spot on the side way`);
  }
  return { added, log, objects: objs };
}
function check(file, o = {}) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  if (!R) return { issues: [] };
  const d = deadends(GD, L.level.objects, L.level.header, R.events.filter(e => typeof e === "object"), o);
  return { issues: d.map(q => `${q.t} s (block ${Math.round(q.x / 30)}): ${q.pattern} leaves the route and lives ${q.life} s before it dies: block the way off there`), deadends: d };
}
module.exports = { deadends, fix, check };
if (require.main === module) {
  require("./heavy.js").claim();
  const fs = require("fs"), path = require("path"), a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "--fix") { const specF = a[1], spec = JSON.parse(fs.readFileSync(specF, "utf8")), { readGdlvl } = require("./io.js");
    const lvlF = opt("--level") || path.join(__dirname, "..", "levels", spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".gdlvl");
    const L = readGdlvl(lvlF), R = require("./shiproom.js").routeOf(L, lvlF); if (!R) { console.log("no route"); process.exit(1); }
    const r = fix(L.level, R.events.filter(e => typeof e === "object")); for (const l of r.log) console.log("  " + l);
    console.log(`${L.name}: ${r.added.length} spike(s) added`);
    if (r.added.length && !a.includes("--dry")) { spec.objects.push("// tools/deadend.js: spikes where a side way leaves the route (it died later)");
      for (const q of r.added) spec.objects.push(["spike", q.c, q.r, q.rot ? { rot: q.rot } : {}]); fs.writeFileSync(specF, JSON.stringify(spec, null, 1)); console.log("wrote " + specF); }
  } else for (const f of a.filter(x => x.endsWith(".gdlvl"))) { const r = check(f, { every: +(opt("--every") || 0.5), secs: +(opt("--secs") || 3) });
    console.log(`${f}: ${r.issues.length} dead end(s)`); for (const i of r.issues) console.log("  " + i); }
}
