// node tools/doorfx.js check <level.gdlvl ...> | add <level.gdlvl> [--out f]   -- every door the player goes into has an entry animation
//
// Evgeni 2026-11-30 on TowerOfSkill v7: "when we go inside a 'door', there should be ideally some animation by that door, getting
// shinier, or some animation". A door = a teleport entry (2902) the route meets in the level (not the lives lane's respawn
// teleports at x < 200, not the respawn copies in the lives' tp groups that the run never touches). For each one:
//   check: some object in the doorway (within 45 units of the teleport, up to 150 over the floor) where the player goes in (in a group of the door's own: all of it within 300 units) is moved, faded, scaled, recoloured or pulsed by a trigger
//          fired in the 1.5 s before (x triggers between the player's x 1.5 s before and the door). NO ENTRY FX otherwise.
//   add:   the door shines up as the player comes: a soft glow and a light column fade in over the last 0.9 s, then 8 rays
//          and a flash burst out as the player goes through, and fade (x triggers on the player's way in; a respawn never
//          crosses them backwards). Colour = the brightest light channel already on the door (its own look), else white.
// check(file | {level, events}) -> {name, doors, issues}; rules.js "door entry".
"use strict";
const fs = require("fs");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const TP = 2902, ANIM = new Set([901, 1007, 1006, 899, 2067, 1346, 1049, 1268]), NEAR = 150, LEAD = 1.5;

function routeOf(file) {
  const pf = file.replace(/\.gdlvl$/, ".planned.json");
  try { const sol = require("./solutions.js").get(readGdlvl(file).levelStr); if (sol && sol.events) return sol.events; } catch (e) {}
  if (fs.existsSync(pf)) { const pj = JSON.parse(fs.readFileSync(pf, "utf8")); return pj.events || (Array.isArray(pj) ? pj : null); }
  return null;
}

// the doors the route goes through: the tick a teleport moves the player (a jump in x), the player's x / y just before
function doorsOf(level, events) {
  const w = GD.makeWorld(level.objects, level.header), R = GD.run(w, events || []), P = R.path, out = [];
  for (let i = 1; i < P.length; i++) { const [x0, y0] = GD.worldXY(P[i - 1]), [x1] = GD.worldXY(P[i]);
    if (Math.abs(x1 - x0) < 60 || x0 < 200) continue;
    const tp = level.objects.filter(o => o.id === TP && Math.abs(o.x - x0) < 60).sort((a, b) => Math.abs(a.y - y0) - Math.abs(b.y - y0))[0];
    if (!tp) continue;
    const j = Math.max(0, i - Math.round(LEAD * 240)); out.push({ tick: i, x: x0, y: y0, tx: tp.x, x15: GD.worldXY(P[j])[0], x09: GD.worldXY(P[Math.max(0, i - 216)])[0] }); }
  return out;
}

function groupsOf(q) { return String((q.props || {})[57] || "").split(".").filter(Boolean).map(Number); }

function check(file, o = {}) {
  const R = o.level ? { level: o.level, name: o.name || "level" } : readGdlvl(file), level = R.level, ev = o.events || routeOf(file);
  const out = { name: R.name, doors: 0, issues: [] };
  if (!level.objects.some(q => q.id === TP)) return out;
  if (!ev) { out.note = "no route"; return out; }
  const doors = doorsOf(level, ev); out.doors = doors.length;
  const trig = level.objects.filter(q => ANIM.has(q.id) && !(q.props || {})[62]);
  // a group counts only when it belongs to the door: all its objects within 300 units (not a level-wide block light / colour)
  const ext = new Map(); for (const q of level.objects) for (const g of groupsOf(q)) { const e = ext.get(g) || [1e9, -1e9]; e[0] = Math.min(e[0], q.x); e[1] = Math.max(e[1], q.x); ext.set(g, e); }
  for (const d of doors) {
    const near = new Set(); for (const q of level.objects) if (q.id !== TP && Math.abs(q.x - d.tx) < 45 && q.y > d.y - 30 && q.y < d.y + NEAR) for (const g of groupsOf(q)) { const e = ext.get(g); if (e[0] > d.x - 300 && e[1] < d.x + 300) near.add(g); }
    const hit = trig.some(t => t.x >= d.x15 && t.x <= d.x + 30 && near.has(+(t.props || {})[51]));
    if (!hit) out.issues.push(`NO ENTRY FX: the door at block ${Math.round(d.x / 30)} (y ${Math.round(d.y)}) does nothing as the player goes in: add a glow / burst (node tools/doorfx.js add)`);
  }
  return out;
}

function freeGroups(objs, n, from = 8600) {
  const used = new Set(); for (const q of objs) { for (const g of groupsOf(q)) used.add(g); const p = q.props || {}; for (const k of [51, 71]) if (p[k]) used.add(+p[k]); }
  const out = []; for (let g = from; g < 9990 && out.length < n; g++) if (!used.has(g)) out.push(g);
  if (out.length < n) for (let g = from - 1; g > 100 && out.length < n; g--) if (!used.has(g)) out.push(g);
  return out;
}

function add(level, events) {
  const objs = level.objects, doors = doorsOf(level, events), added = [];
  const obj = (id, x, y, props, rot) => { const q = { id, x, y, rot: rot || 0, props: {} }; for (const [k, v] of Object.entries(props)) q.props[k] = String(v); added.push(q); return q; };
  const G = freeGroups(objs, doors.length * 10);
  doors.forEach((d, n) => {
    const g = G.slice(n * 10, n * 10 + 10), gGlow = g[0], gFlash = g[1], gRay = g.slice(2, 10);
    // the door's own light: the most used channel on its glow / blending pieces within reach, else white (channel 1011)
    const cnt = {}; for (const q of objs) { const p = q.props || {}; if (Math.abs(q.x - d.x) < 120 && Math.abs(q.y - d.y) < 150 && (q.id === 1764 || q.id === 1293 || p[41] === "1") && p[21]) cnt[p[21]] = (cnt[p[21]] || 0) + 1; }
    const ch = +(Object.entries(cnt).sort((a, b) => b[1] - a[1])[0] || [1011])[0], cx = d.tx, cy = d.y + 15;
    // hidden at the start (alpha 0 from x 0), in at 0.9 s, flash + rays as the player goes through, all fade
    for (const gg of [gGlow, gFlash, ...gRay]) obj(1007, 5 + n, -600 - 30 * gRay.indexOf(gg), { 51: gg, 35: 0, 10: 0 });
    obj(1764, cx, cy, { 21: ch, 24: 3, 25: 30, 32: 3.2, 57: gGlow });
    obj(211, cx, cy + 15, { 21: ch, 24: 3, 25: 31, 41: 1, 128: 0.7, 129: 3.4, 57: gGlow });
    obj(1007, d.x09, cy - 400, { 51: gGlow, 35: 0.85, 10: 0.8 });
    obj(1764, cx, cy, { 21: ch, 24: 7, 25: 32, 32: 5, 57: gFlash });
    const xs = d.x - 8;
    obj(1007, xs, cy - 430, { 51: gFlash, 35: 1, 10: 0.05 }); obj(1007, xs + 2, cy - 460, { 51: gFlash, 35: 0, 10: 0.6 });
    gRay.forEach((gr, i) => { const a = i * 45, r = a * Math.PI / 180;
      obj(211, cx, cy, { 21: ch, 24: 7, 25: 33, 128: 1.4, 129: 0.12, 57: gr }, -a);
      obj(1007, xs + 1, cy - 490 - 4 * i, { 51: gr, 35: 1, 10: 0.05 });
      obj(901, xs + 1, cy - 520 - 4 * i, { 51: gr, 28: Math.round(90 * Math.cos(r)), 29: Math.round(90 * Math.sin(r)), 10: 0.5, 30: 18, 85: 2 });
      obj(1007, xs + 3, cy - 560 - 4 * i, { 51: gr, 35: 0, 10: 0.5 }); });
    obj(1007, xs + 4, cy - 600, { 51: gGlow, 35: 0, 10: 0.7 });
  });
  return { added, doors: doors.length };
}
module.exports = { check, add, doorsOf };

if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0], opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  const files = a.slice(1).filter(x => !x.startsWith("--") && x !== opt("--out"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  if (cmd === "check") for (const f of files) { const r = check(f); console.log(`${r.issues.length ? "!!" : "ok"} ${r.name}: ${r.doors} door(s)${r.note ? " (" + r.note + ")" : ""}`); for (const s of r.issues) console.log("   " + s); }
  else if (cmd === "add") { const f = files[0], R = readGdlvl(f), r = add(R.level, routeOf(f)); const out = opt("--out") || f;
    writeGdlvl(out, R.rec, { header: R.level.header, objects: R.level.objects.concat(r.added) }); console.log(`${r.doors} door(s), ${r.added.length} objects -> ${out}`); }
}
