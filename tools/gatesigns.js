// node tools/gatesigns.js <level.gdlvl> [--spec s.json] [--out f.gdlvl]   -- put the gate signs of its spec (or one per mode change) on a built level
//
// GATE SIGNS (Evgeni 2026-12-05: "lets add "Ball, Wave, Ship" in the section gates"): the mode's name on a designed sign
// (tools/levelsigns.js: plate + frame, arrives, rides with the camera while it is read, leaves) at every section's way in where
// the mode, its gravity or its speed changes. typebuild writes the list (brief "gateSigns": true -> spec.gateSigns
// [{t, text, sub}], t = level seconds at the gate); make.js puts them on after the structure deco pass, from the solved route:
//   - the sign hangs in the TOP ROW of GD's view where the player is at the gate (lib/camera.js), under the progress bar's strip,
//     behind the player (3.5 blocks), coming in as the player takes the gate and riding with the camera while it is read: never
//     over the lane (hung just over it, it sat inside ship / ball corridors: loosetext ON PATH, first try) and never over what is
//     coming (6 blocks ahead it covered the next corridor and its portal, second try);
//   - its channels and groups come from runs nothing in the level uses yet (560-760, 9810-9990).
// apply(level, events, spec) -> {n, notes}; the check is tools/loosetext.js (ON PATH, SHORT) + tools/textcover.js.
"use strict";
const path = require("path");
const { GD } = require("./io.js");
const CAM = require("../lib/camera.js"), LS = require("./levelsigns.js");
const TPS = 240, BAR = 0.18, BEHIND = 105;   // the progress bar's strip on top of the view (loosetext's safe area)
const MODE_PORTAL = { 12: "Cube", 13: "Ship", 47: "Ball", 111: "UFO", 660: "Wave", 745: "Robot", 1331: "Spider", 1933: "Swing" };
const SPEED_PORTAL = { 200: 0.5, 201: 1, 202: 2, 203: 3, 1334: 4 };

// gates from the route when the spec has none: where the run takes a mode portal into another mode
function gatesOfRun(world, run) {
  const out = []; let last = null;
  for (let k = 0; k < run.path.length; k += 4) { const s = run.path[k], m = s.mode; if (m == null) continue;
    if (m !== last) { if (last != null) out.push({ t: +(k / TPS).toFixed(2), text: String(m).replace(/^./, c => c.toUpperCase()) }); last = m; } }
  return out;
}

function apply(level, events, spec = {}) {
  const want = spec.gateSigns; if (!want) return { n: 0, notes: [] };
  const world = GD.makeWorld(level.objects, level.header), run = GD.run(world, events || []), p = (run.path || run).slice();
  if (!p.length) return { n: 0, notes: ["gate signs: no route"] };
  const gates = Array.isArray(want) ? want : gatesOfRun(world, { path: p });
  const cam = CAM.track(p, { look: true, GD });
  const at = t => p[Math.max(0, Math.min(p.length - 1, Math.round(t * TPS)))];
  const xAt = t => { const k = Math.round(t * TPS); return k < p.length ? (GD.progressX ? GD.progressX(p[Math.max(0, k)]) : p[Math.max(0, k)].x) : p[p.length - 1].x + (k - p.length + 1) * 311.58 / TPS; };
  const ctx = { xAt, yAt: t => at(t).y };
  // free channels and groups
  const usedC = new Set(), usedG = new Set();
  for (const q of level.objects) { const pr = q.props || {}; for (const k of [21, 22, 23]) if (pr[k]) usedC.add(+pr[k]); if (pr[51]) usedG.add(+pr[51]);
    if (pr[57]) for (const g of String(pr[57]).split(".")) usedG.add(+g); }
  for (const c of ((/kS38,([^,]*)/.exec(String(level.header || "")) || [])[1] || "").split("|")) { const m = /(^|_)6_(\d+)(_|$)/.exec(c); if (m) usedC.add(+m[2]); }
  const run0 = (used, from, to, n) => { for (let c = from; c + n <= to; c++) { let ok = true; for (let k = 0; k < n && ok; k++) ok = !used.has(c + k); if (ok) return c; } return null; };
  const ch0 = run0(usedC, 560, 760, 5), g0 = run0(usedG, 9810, 9990, 2 * gates.length);
  if (ch0 == null || g0 == null) return { n: 0, notes: ["gate signs: no free colour channels / groups, left out"] };
  const kit = LS.kit({ g0, ch0, palette: spec.gateSignPalette || {} }), out = [], notes = [];
  for (const q of gates) {
    const hold = LS.readHold(q.text, q.sub), box = LS.signBox(q.text, q.sub);
    // the view's top row at the gate, held as long as the sign is read: the lowest view top over that span
    let top = Infinity;
    for (let t = Math.max(0, q.t - 1.5); t <= q.t + hold + 0.7; t += 0.1) { const k = Math.min(p.length - 1, Math.round(t * TPS));
      top = Math.min(top, cam[k] - CAM.BELOW + CAM.VIEW_H); }
    const y = Math.round(top - BAR * CAM.VIEW_H - 8 - box.h / 2);
    // BEHIND the player, coming in at the gate and riding with the camera: over play already passed, so it neither sits on the
    // player (hung over the gate: loosetext ON PATH in the ship / spider / robot gates) nor hides what is coming (6 blocks ahead
    // it covered the next corridor and its portal)
    out.push(...kit.sign(ctx, { t: q.t, lead: 0, text: q.text, sub: q.sub, style: "hang", x: xAt(q.t) - BEHIND, y, hold: 0.5 + Math.max(hold, 1.5 + 0.55 * String(q.text + " " + (q.sub || "")).trim().split(/\s+/).length) }));
  }
  level.objects.push(...out); level.header = kit.header(level.header);
  notes.unshift(`gate signs: ${gates.map(q => q.text + (q.sub ? " (" + q.sub + ")" : "") + " @" + q.t + " s").join(", ")}`);
  return { n: gates.length, notes };
}
module.exports = { apply, gatesOfRun };

if (require.main === module) {
  const a = process.argv.slice(2), io = require("./io.js"), file = a[0], oi = a.indexOf("--out");
  if (!file) { console.log("usage: node tools/gatesigns.js <level.gdlvl> [--spec s.json] [--out f.gdlvl]"); process.exit(1); }
  const R = io.readGdlvl(file), SV = require("./sceneview.js"), route = SV.routeOf(file, R);
  const si = a.indexOf("--spec"), spec = si >= 0 ? JSON.parse(require("fs").readFileSync(a[si + 1], "utf8")) : {};
  const r = apply(R.level, route.events, Object.assign({}, spec, { gateSigns: spec.gateSigns || true }));
  for (const n of r.notes) console.log("   " + n);
  if (oi >= 0) { io.writeGdlvl(a[oi + 1], R.rec, R.level); console.log("-> " + a[oi + 1]); }
}
