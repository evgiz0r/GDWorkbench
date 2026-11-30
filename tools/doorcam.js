// node tools/doorcam.js check <level.gdlvl ...> [--json]   |   node tools/doorcam.js add <level.gdlvl> [--out f]
//   -> the view right after a teleport up (or down): is the play framed from the first moment, or does it sit at the top
//      (bottom) of the screen while GD's camera catches up?
//
// Evgeni 2026-11-30 on TowerOfSkill v10 (screenshot at 67%): "the gameplay on the upper and upper towers in the beggining is too
// hght on the screen". Each door teleports the cube one floor (600 units) up; GD's follow camera does not jump with it but
// climbs after it (lib/camera.js: eased at UP = 3 / s), so for the first ~2 s of every floor the cube sat at 0.8-0.9 of the
// view's height (sim) -- with the floor's room above it off the top edge. The ground floor started framed (0.24), so only the
// floors reached by a door were off.
//
// check(file) -> {name, doors: [{t, x, y, hi, lo}], issues}: for every teleport on the route (a jump of 200+ units in y, past
//   x 200: a lives lane's respawn is not on the route), the height of the floor it landed on in GD's view (tools/sceneview.js:
//   the camera, zooms, offsets) over its first 2 s:
//     HIGH  over 0.6 of the view's height for 0.25 s+ (the room above it cut off)
//     LOW   under 0.08 for 0.25 s+
//   rules.js "door camera".
// add(level, events) -> {added, doors}: the cure, with GD's own triggers only (a camera offset 1916 moves the view by exactly its
//   value: GDLM 98 lab). Just past each exit: an offset of +L at once (L = where the camera wants to be there minus where it
//   still is: the lag), then back to 0 over T with easing 12 (expo out, 1 - 2^-10k), T = 10 ln 2 / rate (2.31 s for the cube's
//   UP = 3), so the offset shrinks exactly as the camera climbs: the view sits where it will settle from the first tick.
//   tools/zoomcentre.js then adds the zoom's centring to both (run it after, as towerlab does). The respawn of lives at a door
//   gets its own pulse (lib/lives.js o.camSnap), later in x, so it wins on a respawn.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const CAM = require("../lib/camera.js");
const TPS = 240, HI = 0.6, LO = 0.08, RUN = 0.25, LOOK = 2;

function landings(path) {
  const xy = path.map(s => GD.worldXY(s)), out = [];
  for (let i = 1; i < xy.length; i++) if (Math.abs(xy[i][1] - xy[i - 1][1]) >= 200 && xy[i][0] > 200) out.push(i);
  return { xy, out };
}
function camOf(path) {
  const cam = new Float64Array(path.length); let c = null;
  for (let k = 0; k < path.length; k++) { const w = CAM.want(path[k], { look: true }); c = c == null ? w : CAM.ease(c, w, 1 / TPS, path[k], true); if (k && CAM.tpJump(path[k - 1], path[k], GD)) c += CAM.TP_FOLLOW * (w - c); cam[k] = c; }
  return cam;
}
// the pulse for one landing: [set, ease back] 1916 objects at x, x + 2
function pulse(x, L, rate, y) {
  const T = +(10 * Math.LN2 / rate).toFixed(2);
  return [{ id: 1916, x, y, props: { 28: "0", 29: String(Math.round(L)), 10: "0", 36: "1" } },
          { id: 1916, x: x + 2, y: y - 30, props: { 28: "0", 29: "0", 10: String(T), 30: "12", 36: "1" } }];
}
function add(level, events, o = {}) {
  const w = GD.makeWorld(level.objects, level.header), path = GD.run(w, events).path, cam = camOf(path), { xy, out } = landings(path);
  const added = [], doors = [];
  for (const i of out) {
    const s = path[i], L = (CAM.want(s, { look: true }) - cam[i - 1]) * (o.scale != null ? o.scale : 1);   // o.scale: GD's lag vs the sim's (towerlab)
    if (Math.abs(L) < 30) continue;
    const rate = isFinite(s.ceilY) && s.mode !== "cube" && s.mode !== "robot" ? CAM.BAND_RATE : L > 0 ? CAM.UP : CAM.DOWN;
    const x = Math.round(xy[i][0] + (o.dx != null ? o.dx : 2));
    added.push(...pulse(x, L, rate, (o.rowY != null ? o.rowY : xy[i][1] + 600)));
    doors.push({ t: +(i / TPS).toFixed(2), x, L: Math.round(L) });
  }
  return { added, doors };
}

function check(file, o = {}) {
  const R = readGdlvl(file), out = { name: R.name, doors: [], issues: [] };
  if (!R.level.objects.some(q => q.id === 2902 || q.id === 747 || q.id === 3022)) return out;
  const SV = require("./sceneview.js"), P = SV.prepare(file, o);
  if (!P.route.events.length) { out.note = "no route"; return out; }
  const { xy, out: L } = landings(P.path);
  for (const i of L) {
    const t0 = i / TPS; let hi = 0, lo = 1, runH = 0, runL = 0, badH = 0, badL = 0;
    for (let t = t0; t <= Math.min(P.endT, t0 + LOOK); t += 0.05) {
      const st = P.state(t), v = P.view(t, st), f = (xy[i][1] - v.y0) / (v.y1 - v.y0);   // the floor it landed on (a jump's apex is not the camera's fault)
      hi = Math.max(hi, f); lo = Math.min(lo, f);
      runH = f > HI ? runH + 0.05 : 0; runL = f < LO ? runL + 0.05 : 0; badH = Math.max(badH, runH); badL = Math.max(badL, runL);
    }
    const d = { t: +t0.toFixed(2), x: Math.round(xy[i][0]), y: Math.round(xy[i][1]), hi: +hi.toFixed(2), lo: +lo.toFixed(2) };
    out.doors.push(d);
    if (badH >= RUN) out.issues.push(`HIGH: after the teleport at ${d.t} s (x ${d.x}, y ${d.y}) the floor it landed on sits at up to ${Math.round(hi * 100)}% of the view's height for ${badH.toFixed(2)} s: the camera is still climbing (tools/doorcam.js add)`);
    if (badL >= RUN) out.issues.push(`LOW: after the teleport at ${d.t} s (x ${d.x}, y ${d.y}) the floor it landed on sits at ${Math.round(lo * 100)}% of the view's height for ${badL.toFixed(2)} s`);
  }
  return out;
}
module.exports = { check, add, pulse, landings, camOf };

if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0], files = a.filter(x => x.endsWith(".gdlvl"));
  if (!files.length || !/^(check|add)$/.test(cmd)) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  if (cmd === "add") { const f = files[0], R = readGdlvl(f), ev = require("./sceneview.js").routeOf(f, R).events;
    const r = add(R.level, ev); R.level.objects.push(...r.added); const outF = a.includes("--out") ? a[a.indexOf("--out") + 1] : f;
    writeGdlvl(outF, R.rec, R.level); console.log(`${r.doors.length} door pulse(s): ` + r.doors.map(d => `${d.t} s x ${d.x} +${d.L}`).join(", ") + " -> " + outF); process.exit(0); }
  let bad = 0;
  for (const f of files) { const r = check(f); if (r.issues.length) bad++;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name}: ${r.doors.length} teleport(s)${r.note ? " (" + r.note + ")" : ""}` + r.doors.map(d => `\n   ${d.t} s x ${d.x}: ${Math.round(d.lo * 100)}-${Math.round(d.hi * 100)}% of the view`).join(""));
    for (const s of r.issues) console.log("   " + s); }
  process.exit(bad ? 1 : 0);
}
