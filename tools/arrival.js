// node tools/arrival.js <level.gdlvl> [--json]  -- arrivals without a lead-in: every place the player COMES OUT somewhere new
//   (a teleport: the world position jumps more than 60 units in one tick) is checked for what Evgeni asked (2026-11-29, on the
//   tower: "when there is a new place where we come out and its not clear, we should give some indication. usually its moving
//   the camera early to that location, and marking where the gameplay will begin", "that small delay gives the adjusting for
//   the new gameplay", "not only for towers"):
//     calm    the first press after it at least 0.35 s later, and no hazard on the way in that time (the adjusting delay)
//     mark    a deco object (a door, a frame) within 60 units of where the player comes out
//     camera  a camera trigger (1914 static / 1916 offset) the player meets in the 0.6 s BEFORE it leaves (the view moves early);
//             a level with no camera trigger at all is noted "game camera" (GD follows on its own: weaker, not a fault)
//     view    with static cameras (1914): the camera last fired before the arrival (by touch: its box 30 x 30 times its
//             scale, or by x) aims at a centre object within 150 units of where the player comes out (GDLM 86 v2: "in the
//             last level [the camera] didnt go fully to my vision")
//   -> [{t, from: [x, y], to: [x, y], calm, firstPress, hazard, mark, camera, view, ok}]; towergen's check and report.js use it.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const OBJ = require("../lib/objects.js");
const TPS = 240, JUMP = 60, CALM = 0.35, EARLY = 0.6;

function arrivals(GD, objects, path, events) {
  const presses = (events || []).map(e => typeof e === "number" ? e : e.type === "press" ? e.tick : null).filter(t => t != null).sort((a, b) => a - b);
  const kindOf = o => { const d = OBJ.objInfo(o.id); return d ? d.kind : null; };
  const hazards = objects.filter(o => kindOf(o) === "hazard"), cams = objects.filter(o => o.id === 1914 || o.id === 1916);
  const decos = objects.filter(o => { const k = kindOf(o); return o.id !== 2064 && (o.id === 211 || k === "decoration" || k === "deco" || k === "scenery") && !(o.props && o.props["57"] && !o.props["129"]); });
  // the player HIDDEN (1612 hide / 1613 show, met by x or by touch): an arrival while hidden is a holding lane, not a place
  // the player sees (tools/towergen.js PAUSE); the camera's "early" window counts only ticks the player was seen
  const pt = u => GD.worldXY ? GD.worldXY(path[u]) : [path[u].x, path[u].y], hs = objects.filter(o => o.id === 1612 || o.id === 1613);
  const hidden = new Uint8Array(path.length); { let h = 0, px = null;
    for (let u = 0; u < path.length; u++) { const [x, y] = pt(u);
      for (const o of hs) { const touch = o.props && o.props["11"] === "1";
        if (touch ? Math.abs(o.x - x) < 15 * +(o.props["128"] || o.props["32"] || 1) + 15 && Math.abs(o.y - y) < 15 * +(o.props["129"] || o.props["32"] || 1) + 15 : px != null && px < o.x && x >= o.x) h = o.id === 1612 ? 1 : 0; }
      hidden[u] = h; px = x; } }
  // the static camera's aim over the run: the last 1914 met (touch box by its scale, or its x crossed)
  const groupY = g => { const o = objects.find(q => q.props && String(q.props["57"] || "").split(".").includes(String(g))); return o ? o.y : null; };
  const met = (c, x, y, px) => { const p = c.props || {}; if (p["11"] === "1") { const sx = +(p["128"] || p["32"] || 1), sy = +(p["129"] || p["32"] || 1);
    return Math.abs(c.x - x) < 15 * sx + 15 && Math.abs(c.y - y) < 15 * sy + 15; } return px != null && px < c.x && x >= c.x; };
  const statics = cams.filter(c => c.id === 1914), aim = new Float64Array(path.length).fill(NaN); { let a = NaN, px = null;
    for (let u = 0; u < path.length; u++) { const [x, y] = pt(u); for (const c of statics) if (met(c, x, y, px)) { const gy = groupY((c.props || {})["71"]); if (gy != null) a = gy; } aim[u] = a; px = x; } }
  const out = []; let prev = null;
  for (let t = 0; t < path.length; t++) { const s = path[t], XY = GD.worldXY ? GD.worldXY(s) : [s.x, s.y];
    // a spider's own flip (straight up or down, same x, spider before and after) is its normal move, not a new place
    const flip = t > 0 && s.mode === "spider" && path[t - 1].mode === "spider" && prev && Math.abs(XY[0] - prev[0]) < 20;
    if (prev && !flip && Math.hypot(XY[0] - prev[0], XY[1] - prev[1]) > JUMP && !s.dead) {
      if (hidden[t]) { prev = XY; continue; }
      const a = { t: +(t / TPS).toFixed(2), tick: t, from: prev.map(v => +v.toFixed(1)), to: XY.map(v => +v.toFixed(1)) };
      const fp = presses.find(q => q >= t); a.firstPress = fp == null ? null : +((fp - t) / TPS).toFixed(2);
      // the stretch it travels in CALM s: any hazard within 45 units of it
      const seg = []; for (let u = t; u < Math.min(path.length, t + CALM * TPS); u += 4) seg.push(GD.worldXY ? GD.worldXY(path[u]) : [path[u].x, path[u].y]);
      a.hazard = hazards.some(h => seg.some(([x, y]) => Math.abs(h.x - x) < 45 && Math.abs(h.y - y) < 45));
      a.calm = (a.firstPress == null || a.firstPress >= CALM) && !a.hazard;
      a.mark = decos.some(d => Math.abs(d.x - XY[0]) < 60 && Math.abs(d.y - XY[1]) < 60);
      // camera triggers met before leaving: by touch (within 45 of the path) or by x in the last EARLY s
      const before = []; for (let u = t - 1, n = 0; u >= 0 && n < EARLY * TPS; u--) if (!hidden[u]) { n++; if (n % 2 === 0) before.push(pt(u)); }
      // only the camera triggers near this way in count: a level that leaves a teleport to GD's own camera while it moves the
      // camera elsewhere (the tower v5: its floors' sections have their own camera offsets) is "game camera" here
      const near = cams.filter(c => c.id === 1914 || Math.abs(c.x - a.from[0]) < 300 || Math.abs(c.x - XY[0]) < 300);
      a.camera = !near.length ? "game camera" : near.some(c => before.some(([x, y]) => (c.props && c.props["11"] === "1") ? met(c, x, y, null) : Math.abs(c.x - x) < 45)) ? "early" : "late";
      a.view = isNaN(aim[t]) ? null : Math.abs(aim[t] - XY[1]) <= 150;
      a.ok = a.calm && a.mark && a.camera !== "late" && a.view !== false;
      out.push(a); }
    prev = XY; }
  return out;
}
module.exports = { arrivals };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--"));
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, GD } = require("./io.js"), L = readGdlvl(f), S = require("./solutions.js").get(L.levelStr, true);
  let events = S && S.events; if (!events) { try { const pr = JSON.parse(require("fs").readFileSync(f.replace(/\.gdlvl$/, ".probe.json"), "utf8")); events = pr.events || pr.ticks; } catch (e) {} }
  if (!events) { console.log("no saved route: node tools/solutions.js " + f); process.exit(1); }
  const w = GD.makeWorld(L.level.objects, L.level.header), path = GD.run(w, events).path, r = arrivals(GD, L.level.objects, path, events);
  if (a.includes("--json")) { console.log(JSON.stringify(r)); process.exit(0); }
  console.log(`${L.name}: ${r.length} arrival(s), ${r.filter(q => !q.ok).length} without a lead-in`);
  for (const q of r) console.log(`   ${q.t} s -> (${q.to.join(", ")}): ${q.ok ? "ok" : "NO LEAD-IN"}  first press +${q.firstPress} s${q.hazard ? ", a hazard on the way in" : ""}, mark ${q.mark ? "yes" : "no"}, camera ${q.camera}${q.view === false ? ", OUT OF THE CAMERA'S VIEW" : ""}`);
}
