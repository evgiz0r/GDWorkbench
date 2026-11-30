// node tools/camjank.js <level.gdlvl> [...]   -- camera moves that make the view jumpy
//
// TowerOfSkill v8 in GD (Evgeni 2026-11-30): "in the first floor already the camera went janky". Floor 1 had a zoom breath
// (0.7 -> 0.66 -> 0.7) at its first downbeat and a 1916 camera slide of 84 units up and back at a section join, on top of GD's
// own camera following the cube; floors 3-5 punched the zoom on every bar. A zoom also slides every camera-locked object (the
// hearts HUD) about the view's centre (tools/camzoom.js), so the HUD wobbled with each punch. Counted along the level's x:
//   HUDZOOM  a zoom change (1913) while a long camera-locked group is locked (a HUD): it slides on screen  -- per zoom
//   BUSY     3+ camera moves (zoom 1913, offset 1916, static 1914) within 2 s of the level (at its start speed)
// A deliberate camera move stays fine; a level that wants zoom punches keeps them off the HUD's stretch.
// check(file) -> {issues}; rules.js "camera".
"use strict";
const fs = require("fs"), { readGdlvl, GD } = require("./io.js");

function check(file) {
  const L = readGdlvl(file), objs = L.level.objects, w = GD.makeWorld([], L.level.header), sp = (GD.SPEEDS && GD.SPEEDS[w.startSpeed]) || 311.58;
  const ups = (sp && sp.x ? sp.x : sp);
  // not counted: camera triggers in groups switched off at the start (lives' respawn-only snaps, which fire on a respawn and
  // never on the run) -- and a move with its own way back right after it (within 5 units: tools/doorcam.js's pulse, which holds
  // the view still while GD's camera climbs) is one move
  const offAtStart = new Set(objs.filter(q => q.id === 1049 && q.x < 60 && (q.props || {})[56] !== "1").map(q => +(q.props || {})[51] || 0));
  const gOf = q => String((q.props || {})[57] || "").split(".").map(Number).filter(n => n > 0);
  const cams = objs.filter(q => (q.id === 1913 || q.id === 1916 || q.id === 1914) && !gOf(q).some(g => offAtStart.has(g))).sort((a, b) => a.x - b.x)
    .filter((q, i, a) => !(i > 0 && q.id === a[i - 1].id && q.x - a[i - 1].x <= 5)), issues = [];
  // HUD locks: 901 with 141 (camera x) lasting 20 s+, their x
  const huds = objs.filter(q => q.id === 901 && (q.props || {})[141] === "1" && +((q.props || {})[10] || 0) >= 20).map(q => q.x);
  const hud0 = huds.length ? Math.min(...huds) : Infinity;
  const offX = objs.filter(q => q.id === 1007 && +((q.props || {})[35] ?? 1) === 0 && q.x > hud0 + 600).map(q => q.x);   // not modelled: the HUD's fade-out
  let zoomNow = null;
  for (const q of cams) if (q.id === 1913) { const z = +((q.props || {})[371] || 1);
    if (zoomNow != null && Math.abs(z - zoomNow) > 0.005 && q.x > hud0 + 30) issues.push(`HUDZOOM x ${Math.round(q.x)}: zoom ${zoomNow} -> ${z} slides the camera-locked HUD`);
    zoomNow = z; }
  const span = 2 * (typeof ups === "number" && ups > 50 ? ups : 311.58);
  for (let i = 0, last = -Infinity; i < cams.length; i++) { let j = i; while (j + 1 < cams.length && cams[j + 1].x - cams[i].x <= span) j++;
    if (j - i + 1 >= 3 && cams[i].x > last) { issues.push(`BUSY x ${Math.round(cams[i].x)}-${Math.round(cams[j].x)}: ${j - i + 1} camera moves in 2 s`); last = cams[j].x; } }
  // the HUD wobble counts once per level when it repeats (a punch on every bar)
  const hz = issues.filter(l => l.startsWith("HUDZOOM")), rest = issues.filter(l => !l.startsWith("HUDZOOM"));
  return { issues: (hz.length > 3 ? hz.slice(0, 2).concat([`HUDZOOM ... ${hz.length} zoom changes in all while the HUD is up`]) : hz).concat(rest.length > 4 ? rest.slice(0, 3).concat([`BUSY ... ${rest.length} busy stretches in all`]) : rest), count: issues.length, offX };
}
module.exports = { check };

if (require.main === module) {
  const files = process.argv.slice(2).filter(a => !a.startsWith("--"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  let bad = 0;
  for (const f of files) { const r = check(f); console.log(`${f}: ${r.count ? r.count + " jumpy camera moves" : "ok"}`); for (const l of r.issues) console.log("  " + l); bad += r.count; }
  process.exitCode = bad ? 1 : 0;
}
