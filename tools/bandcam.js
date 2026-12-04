// node tools/bandcam.js <level.gdlvl> [...]  -- flying / ball bands the CAMERA moves (knowledge/camera_gd.md "The band and the
// camera offset"; the band lab, 2026-12-04)
//
// GD moves a flying / ball band by the camera offset (1916) and makes it taller with a zoom out (lib/physics.js offsetBand).
// A level built for the portal's band then plays another one in GD: HouseAdventure's TV ship had its floor carried up 200
// by a hand-fade offset easing in at its portal and died at 23 s; the TV's zoom 0.55 opened its roof to 545.
// Along the level's route (saved solution, else the build's planned presses), per banded stretch:
//   LIFT  the floor raised off the portal's band (a positive offset): it carries the player up wherever it moves
//   TALL  the roof raised over the portal's band (a zoom out) and the route flies over the portal's roof with no block over it
// -> {stretches: [{mode, t0, t1, lift, tall, over, why}]}; rules.js "band camera".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const { readGdlvl, GD } = require("./io.js");
const BAND = { ship: 300, ufo: 300, wave: 300, swing: 300, ball: 240, spider: 270 };

function bandsOfPath(path, w) {
  const out = []; let cur = null;
  const roofBlock = (x, y) => (w.solids || []).some(b => Math.abs(b.x - x) < 30 && b.y > y && b.y - y < 60);
  for (let i = 0; i < path.length; i += 4) {
    const s = path[i]; if (!s || s.dead) break;
    const H = BAND[s.mode], banded = H && s.floorY != null && isFinite(s.ceilY) && !s.freeMode;
    if (!banded) { if (cur) { out.push(cur); cur = null; } continue; }
    const base = s.obB != null ? s.obB : s.floorY;
    if (!cur || cur.mode !== s.mode || cur.base !== base) { if (cur) out.push(cur); cur = { mode: s.mode, base, t0: i / 240, t1: i / 240, lift: 0, tall: 0, over: 0 }; }
    cur.t1 = i / 240;
    cur.lift = Math.max(cur.lift, s.floorY - base);
    cur.tall = Math.max(cur.tall, s.ceilY - (s.floorY + H));
    if (s.y + 15 > base + H + 2 && !roofBlock(s.x, s.y)) cur.over = Math.max(cur.over, s.y + 15 - (base + H));
  }
  if (cur) out.push(cur);
  for (const q of out) { const w = [];
    if (q.lift > 4) w.push(`LIFT: the camera offset carries the floor ${q.lift.toFixed(0)} up`);
    if (q.tall > 4 && q.over > 4) w.push(`TALL: the zoom opens the roof ${q.tall.toFixed(0)} higher and the route flies ${q.over.toFixed(0)} over the portal's band with no block over it`);
    q.why = w.join("; "); q.t0 = +q.t0.toFixed(2); q.t1 = +q.t1.toFixed(2); delete q.base; }
  return { stretches: out };
}
function ofLevel(file) {
  const L = readGdlvl(file), w = GD.makeWorld(L.level.objects, L.level.header);
  let ev = null;
  try { const sol = require("./solutions.js").get(GD.serializeLevel ? GD.serializeLevel(L.level) : L.levelStr, true); ev = sol && sol.events; } catch (e) {}
  if (!ev) try { const p = JSON.parse(require("fs").readFileSync(file.replace(/\.gdlvl$/, ".planned.json"), "utf8")); ev = p.events || null; } catch (e) {}
  if (!ev) return null;
  return bandsOfPath(GD.run(w, ev).path, w);
}
if (require.main === module) for (const f of process.argv.slice(2).filter(a => !a.startsWith("--"))) {
  const r = ofLevel(f);
  if (!r) { console.log(`${f}: no route`); continue; }
  const bad = r.stretches.filter(q => q.why);
  console.log(`${f}: ${r.stretches.length} banded stretches, ${bad.length} moved by the camera`);
  for (const q of bad) console.log(`  ${q.mode} ${q.t0}-${q.t1} s: ${q.why}`);
}
module.exports = { bandsOfPath, ofLevel };
