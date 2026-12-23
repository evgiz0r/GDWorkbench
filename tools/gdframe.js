// node tools/gdframe.js [level.gdlvl ...] [--json] [--fix]   (no args: the 5 release levels from knowledge/release_levels.json)
//   -> is the GAMEPLAY framed in GD's view, mode by mode: the path's own structures in view and the play centred.
//
// Evgeni 2026-11-30, playing the release levels in GD: "that bad view during modes where sometimes ground or floor is hidden,
// while we are supposed to see it is one of the bigger issues"; "you mean not centered"; "or not centered to the gameplay, if
// there are structures on the bottom as part of the path we should see them". Measured on his 13 probe-mod runs that day
// (knowledge/camera_gd.md): GD's own flying camera centres on the portal's band (a 0.45 s glide in, then held); what pushed
// the play off the view were OUR camera triggers -- typebuild's arrival offset (1916) held on into a ship (TowerOfSkill floor 1:
// the floor 1 unit under the view, 3 deaths of 3 there) and effects.js cameraBreath's lift (ThroughHell's UFO at 32 s).
//
// Along the route (sceneview.js: saved -> viewer -> planned), every 1/40 s, with GD's camera (lib/camera.js) plus the level's
// zoom (1913) and camera offset (1916) triggers as lib/vfx.js reads them:
//   HIDDEN    a solid / hazard of the path (x from 1 block behind the player to 4 ahead, within 2 blocks of it vertically) or,
//             in a banded mode (ship / ufo / wave / swing / ball / spider), the band's floor or roof, has its side that faces
//             the player outside the view or within half a block of its edge, for 0.25 s+
//   OFFCENTRE in a banded mode, the band's middle sits 2+ blocks off the view's middle for 0.5 s+ (GD centres it; only a
//             trigger moves it off)
// The band is the one its portal sets at zoom 1 (lib/camera.js bandPlain), where the play is built: a zoom out grows GD's band, on the
// ground only upwards, so its new roof is empty sky and the view's centre goes up with it (knowledge/camera_gd.md "Zoomed bands").
// The first 0.5 s after a mode change are free (GD glides to the new band). Static cameras (1914) are skipped (scenes).
// --fix: sets to the zoom's centring value (tools/zoomcentre.js; 0 at zoom 1) the y of every camera offset (1916) whose move overlaps a flagged stretch (the offsets are the only cause
//   seen so far), writes the level and prints what changed; re-run make / wip after it. In tools/rules.js ("framing").
// check(file) -> {name, issues: [{sev, what, t0, t1, x}], rows}
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), SV = require("./sceneview.js"), CAM = require("../lib/camera.js"), { GD } = require("./io.js");
const TPS = 240, STEP = 6, BANDED = new Set(["ship", "ufo", "wave", "swing", "ball", "spider"]), M = 15, GRACE = 0.5 * TPS;

function check(file, o = {}) {
  const P = SV.prepare(file, o), res = { name: P.R.name, file, issues: [], rows: [], spans: [] };
  if (!P.route.events.length && P.route.from === "none") { res.rows.push("no route: a ghost run, framing not judged"); }
  const w = GD.makeWorld(P.level.objects, P.level.header), items = (w.items || []).filter(b => b.kind === "solid" || b.kind === "hazard" || b.kind === "slope").sort((a, b) => a.x0 - b.x0);
  let lo = 0, lastMode = null, modeAt = 0, cur = null; const spans = [];
  const close = () => { if (cur) { spans.push(cur); cur = null; } };
  for (let k = 0; k < P.path.length; k += STEP) {
    const s = P.path[k]; if (!s || s.dead) break;
    if (s.ghost) { if (P.route.from !== "none" && !(k && P.path[k - 1].done)) res.rows.push(`the route dies at ${(k / TPS).toFixed(1)} s: framing judged up to there`); break; }   // past it only the camera runs on, its band is not one the play has
    if (s.mode !== lastMode) { lastMode = s.mode; modeAt = k; }
    const t = k / TPS, st = P.camera(t);
    if (st.static && st.static.to) { close(); continue; }
    const v = P.view(t, st), x = s.x, y = s.y, banded = BANDED.has(s.mode) && isFinite(s.ceilY);
    if (k - modeAt < GRACE) { close(); continue; }
    let what = null, kind = null;
    const [bf, br] = banded ? CAM.bandPlain(s) : [0, 0];
    if (banded && isFinite(bf) && bf > -1e6) {
      if (bf < v.y0 - 2) { what = `the ${s.mode} band's floor (y ${bf.toFixed(0)}) under the view (bottom ${v.y0.toFixed(0)})`; kind = "HIDDEN"; }
      else if (br > v.y1 + 2) { what = `the ${s.mode} band's roof (y ${br.toFixed(0)}) over the view (top ${v.y1.toFixed(0)})`; kind = "HIDDEN"; }
    }
    if (!what) {
      while (lo < items.length && items[lo].x1 < x - 30) lo++;
      const m = banded ? 2 : M;   // a band's floor and roof sit at the view's edges by GD's own framing (bottom = floor - 10)
      for (let i = lo; i < items.length && items[i].x0 <= x + 120; i++) { const b = items[i];
        if (b.y1 <= y && y - b.y1 <= 60 && b.y1 < v.y0 + m) { what = `a ${b.kind} under the player (top y ${b.y1.toFixed(0)}) below the view (bottom ${v.y0.toFixed(0)})`; kind = "HIDDEN"; break; }
        if (b.y0 >= y && b.y0 - y <= 60 && b.y0 > v.y1 - m) { what = `a ${b.kind} over the player (bottom y ${b.y0.toFixed(0)}) above the view (top ${v.y1.toFixed(0)})`; kind = "HIDDEN"; break; } }
    }
    if (!what && banded) { const mid = (bf + br) / 2, cy = (v.y0 + v.y1) / 2;
      if (Math.abs(mid - cy) >= 60) { what = `the ${s.mode} band (${bf.toFixed(0)}-${br.toFixed(0)}) ${((mid - cy) / 30).toFixed(1)} blocks off the view's middle`; kind = "OFFCENTRE"; } }
    if (what) { if (cur && cur.kind === kind && k - cur.b <= 3 * STEP) { cur.b = k; } else { close(); cur = { kind, a: k, b: k, x, mode: s.mode, what, off: st.camOff ? +(+st.camOff[1]).toFixed(0) : 0, zoom: +(st.zoom || 1).toFixed(2) }; } }
    else if (cur && k - cur.b > 3 * STEP) close();
  }
  close();
  for (const c of spans) { const d = (c.b - c.a) / TPS; if (d < (c.kind === "OFFCENTRE" ? 0.5 : 0.25)) continue;
    const q = { sev: c.kind === "HIDDEN" ? "WARN" : "WARN", kind: c.kind, t0: +(c.a / TPS).toFixed(2), t1: +(c.b / TPS).toFixed(2), x: +(c.x / 30).toFixed(1), mode: c.mode, what: `${c.kind} ${(c.a / TPS).toFixed(1)}-${(c.b / TPS).toFixed(1)} s, block ${(c.x / 30).toFixed(0)}, ${c.mode}: ${c.what}${c.off ? `; camera offset ${c.off}` : ""}${c.zoom !== 1 ? `, zoom ${c.zoom}` : ""}` };
    res.issues.push(q); }
  res.spans = res.issues; res.P = P;
  return res;
}

// the camera offsets (1916) whose move overlaps the flagged stretches: their y set to 0
function fix(file, res) {
  const { readGdlvl, writeGdlvl } = require("./io.js"), R = readGdlvl(file), P = res.P, objs = R.level.objects;
  const offs = objs.map((o, i) => ({ o, i })).filter(e => e.o.id === 1916).map(e => ({ ...e, t: P.tOfX(e.o.x), dur: +(e.o.props[10] || 0.5) })).sort((a, b) => a.t - b.t);
  const hit = new Set();
  for (const q of res.issues) for (let j = 0; j < offs.length; j++) { const e = offs[j], next = offs[j + 1], end = next ? next.t + next.dur : Infinity;
    if (e.t <= q.t1 && end >= q.t0 && +(e.o.props[29] || 0) !== 0) hit.add(j); }
  // to the zoom's centring offset (tools/zoomcentre.js), not to 0: at a zoom other than 1, 0 puts the play off the middle
  for (const j of hit) { const e = offs[j], y = String(require("./zoomcentre.js").comp(P.state(e.t + e.dur).zoom || 1)); console.log(`   offset at block ${(e.o.x / 30).toFixed(1)} (${e.t.toFixed(1)} s): y ${e.o.props[29]} -> ${y}`); e.o.props[29] = y; }
  if (hit.size) { writeGdlvl(file, R.rec, R.level); console.log("   " + require("./zoomcentre.js").carryRoute(file, R.levelStr)); }
  return hit.size;
}
module.exports = { check, fix };

if (require.main === module) {
  const a = process.argv.slice(2);
  let files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { const d = JSON.parse(fs.readFileSync(path.join(__dirname, "../knowledge/release_levels.json"), "utf8")); files = (d.levels || d).map(l => path.join(__dirname, "..", l.level)); }
  const all = [];
  for (const f of files) { const r = check(f); all.push({ name: r.name, issues: r.issues.map(({ sev, kind, t0, t1, x, mode, what }) => ({ sev, kind, t0, t1, x, mode, what })) });
    if (!a.includes("--json")) { console.log(`${r.name}: ${r.issues.length ? r.issues.length + " stretch(es) of play badly framed" : "the play stays framed"}${r.rows.length ? " (" + r.rows.join("; ") + ")" : ""}`);
      for (const q of r.issues) console.log("   " + q.what); }
    if (a.includes("--fix") && r.issues.length) console.log(`   fixed ${fix(f, r)} camera offset(s) in ${f}`); }
  if (a.includes("--json")) console.log(JSON.stringify(all, null, 1));
}
