// node tools/camvs.js <probe attempt .jsonl ...> [--level <level.gdlvl | official:N | local json> | --log-only] [--json out.json] [--quiet]
//   The viewer's camera (lib/camera.js track, the one rule every tool and the workbench draw with) against GD's own camera,
//   tick by tick, from probe-mod logs (every "tick" line carries cam [x, y]: GD's view bottom-left in game units; game y = sim
//   y + 90). VALIDATION.md "Camera against GD". Two numbers per mode stretch, so a miss names its layer:
//     RULE  lib/camera.js fed GD's own player (the log's per-tick y, its mode; the band from the sim's state) -- the camera
//           rule alone; a miss here is lib/camera.js's to fix.
//     SIM   lib/camera.js on the sim's own replay of the attempt's presses -- adds any path difference (physics).
//   Per stretch: mean / worst |viewer bottom - GD bottom| in blocks, and the signed mean (+ = the viewer's view sits higher).
//   Flags BAD where the RULE mean is over 0.5 block. Ticks where GD's camera is moved by triggers we do not feed the rule
//   (offset 1916, zoom 1913, static 1914, a teleport) show as big jumps: the stretch says "trigger" when the level has any.
//   --log-only: no level, the cube / robot stretches only (flying bands need the level); SIM is then the OLD rule (lib/camera.js
//   with its dead zone off), so the column shows what the dead zone bought. Works on any probe log, ours or anyone's.
//   --view (with --level): the WHOLE view with the level's own zooms, camera offsets and static cameras, as the checks and the
//   workbench draw it (tools/sceneview.js), its middle against GD's, per stretch of one mode, zoom and offset; ticks where the
//   replay is off GD's path are left out. In units: a miss over 15 (half a block) is BAD. It found the zoomed bands' rule
//   (2026-12-23, knowledge/camera_gd.md "Zoomed bands"); knowledge/labs/*_view.json are its rows for the camera labs.
//   Read only, no GD, no heavy slot (one sim run per attempt). Built 2026-12-18 (thread "Validate levels against real GD").
"use strict";
const fs = require("fs"), path = require("path");
const probe = require("./probe.js"), { GD, readGdlvl } = require("./io.js");
const CAM = require("../lib/camera.js");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const BLK = 30, GAME_DY = 90, BAD = 0.5;
const CAMTRIG = new Set([1913, 1914, 1916, 2015, 2062, 2925]);

function levelStr(spec, name) {
  if (spec) {
    if (/\.gdlvl$/.test(spec)) return readGdlvl(spec).levelStr;
    if (/\.json$/.test(spec)) { const j = JSON.parse(fs.readFileSync(spec, "utf8")); return j.levelStr || j.level || j.str; }
    return require("./shoot.js").levelOf(spec).levelStr;
  }
  return require("./shoot.js").levelOf(probe.whatOf(name)).levelStr;
}

function compare(file, spec) {
  const r = probe.read(file), st = r.start || {};
  if (!r.ticks.length || !r.ticks[0].cam) return { file: path.basename(file), skip: "no cam in log" };
  if (st.practice && st.lt > 0 && spec !== "-") return { file: path.basename(file), skip: "practice from a checkpoint" };
  const logOnly = spec === "-";
  let camTrig = false, P;
  if (logOnly) P = r.ticks.map(() => ({ ceilY: NaN, floorY: NaN }));
  else {
    const str = levelStr(spec, st.level), lv = GD.parseLevel(str), w = GD.makeWorld(lv.objects, lv.header);
    camTrig = lv.objects.some(o => CAMTRIG.has(o.id));
    const ev = r.btn.filter(b => b.button === 1 && b.p1).map(b => ({ tick: b.n, type: b.down ? "press" : "release" }));
    P = GD.run(w, ev).path;
  }
  const n = Math.min(r.ticks.length, P.length);
  // RULE: GD's player in the sim's state shape (band from the sim's state at that tick)
  const ruleStates = [], simStates = [];
  for (let k = 0; k < n; k++) {
    const t = r.ticks[k], s = P[k], y = t.p[9] - GAME_DY, mode = t.p[3];
    ruleStates.push(Object.assign({}, s, { y, mode, x: t.p[8], grav: t.p[4] ? -1 : 1 }));
    simStates.push(s);
  }
  const below = CAM.BELOW;
  const rule = CAM.track(ruleStates, { GD }), sim = logOnly ? CAM.track(ruleStates, { GD, deadZone: false }) : CAM.track(simStates, { GD });
  const stretches = []; let cur = null;
  for (let k = 0; k < n; k++) {
    const t = r.ticks[k], gd = t.cam[1] - GAME_DY, mode = t.p[3];
    if (logOnly && mode !== "cube" && mode !== "robot") { cur = null; continue; }
    if (!cur || cur.mode !== mode) { cur = { mode, from: k, to: k, n: 0, rAbs: 0, rSum: 0, rMax: 0, rMaxAt: k, sAbs: 0, sMax: 0 }; stretches.push(cur); }
    const er = (rule[k] - below) - gd, es = (sim[k] - below) - gd;
    cur.to = k; cur.n++; cur.rAbs += Math.abs(er); cur.rSum += er; cur.sAbs += Math.abs(es);
    if (Math.abs(er) > cur.rMax) { cur.rMax = Math.abs(er); cur.rMaxAt = k; }
    if (Math.abs(es) > cur.sMax) cur.sMax = Math.abs(es);
  }
  const f2 = v => +(v / BLK).toFixed(2);
  const rows = stretches.filter(s => s.n >= 60).map(s => ({ mode: s.mode, t0: +(s.from / 240).toFixed(2), t1: +(s.to / 240).toFixed(2),
    ruleMean: f2(s.rAbs / s.n), ruleSigned: f2(s.rSum / s.n), ruleWorst: f2(s.rMax), worstAt: +(s.rMaxAt / 240).toFixed(2),
    simMean: f2(s.sAbs / s.n), simWorst: f2(s.sMax), bad: s.rAbs / s.n / BLK > BAD }));
  const tot = stretches.reduce((q, s) => (q.n += s.n, q.r += s.rAbs, q.s += s.sAbs, q), { n: 0, r: 0, s: 0 });
  return { file: path.basename(file), level: st.level, ticks: n, result: r.end && r.end.result, camTriggers: camTrig,
    logOnly, ruleMean: tot.n ? f2(tot.r / tot.n) : null, simMean: tot.n ? f2(tot.s / tot.n) : null, stretches: rows };
}

// GD's view against ours with the camera triggers in it: rows {mode, zoom, off, still, t0, t1, gd (its middle where the stretch ends),
// end (ours minus GD's there), mean, worst, bad}, in units
function compareView(file, spec) {
  const r = probe.read(file), st = r.start || {};
  if (!r.ticks.length || !r.ticks[0].cam) return { file: path.basename(file), skip: "no cam in log" };
  if (!spec || !/\.gdlvl$/.test(spec)) return { file: path.basename(file), skip: "--view needs --level <level.gdlvl>" };
  const events = r.btn.filter(b => b.button === 1 && b.p1).map(b => ({ tick: b.n, type: b.down ? "press" : "release" }));
  const P = require("./sceneview.js").prepare(spec, { events }), n = Math.min(r.ticks.length, P.path.length), rows = [], r1 = v => +v.toFixed(1);
  let cur = null, off = 0, sum = 0;
  for (let k = 0; k < n; k++) {
    const g = r.ticks[k], s = P.path[k];
    if (Math.abs(g.p[8] - s.x) > 40 || Math.abs(g.p[9] - GAME_DY - s.y) > 12) { off++; cur = null; continue; }
    const t = k / 240, c = P.camera(t), zoom = c.zoom || 1, dy = (c.camOff || [0, 0])[1], still = !!c.static, v = P.view(t, c);
    const key = [g.p[3], zoom.toFixed(2), dy.toFixed(0), still].join(), gd = g.cam[1] - GAME_DY + 160 / zoom, e = (v.y0 + v.y1) / 2 - gd;
    if (!cur || cur.key !== key) rows.push(cur = { key, mode: g.p[3], zoom: +zoom.toFixed(2), off: Math.round(dy), still, t0: +t.toFixed(2), n: 0, sum: 0, worst: 0 });
    cur.n++; cur.sum += Math.abs(e); cur.worst = Math.max(cur.worst, Math.abs(e)); cur.t1 = +t.toFixed(2); cur.gd = r1(gd); cur.end = r1(e); sum += Math.abs(e);
  }
  return { file: path.basename(file), level: st.level, ticks: n, offPath: off, mean: n > off ? r1(sum / (n - off)) : null,
    rows: rows.filter(q => q.n >= 40).map(({ key, n: m, sum: u, worst, ...q }) => ({ ...q, mean: r1(u / m), worst: r1(worst), bad: Math.abs(q.end) > 15 })) };
}

if (require.main === module) {
  const files = a.filter((x, i) => x.endsWith(".jsonl") && a[i - 1] !== "--json");
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n\"use strict\"")[0]); process.exit(1); }
  const out = [];
  for (const f of files) {
    if (a.includes("--view")) {
      let q; try { q = compareView(f, opt("--level", null)); } catch (e) { q = { file: path.basename(f), skip: e.message }; }
      out.push(q); if (q.skip) { console.log(`${q.file}: skipped (${q.skip})`); continue; }
      console.log(`${q.level} (${q.file}, ${q.ticks} ticks, ${q.offPath} off GD's path): the view's middle ${q.mean} units off on average`);
      if (!a.includes("--quiet")) for (const s of q.rows) console.log(`  ${s.mode.padEnd(6)} zoom ${s.zoom} offset ${s.off}${s.still ? " static" : ""}  ${s.t0}-${s.t1} s: GD ${s.gd}, ours ${s.end >= 0 ? "+" : ""}${s.end} (mean ${s.mean}, worst ${s.worst})${s.bad ? "  BAD" : ""}`);
      continue;
    }
    let res; try { res = compare(f, a.includes("--log-only") ? "-" : opt("--level", null)); } catch (e) { res = { file: path.basename(f), skip: e.message }; }
    out.push(res);
    if (res.skip) { console.log(`${res.file}: skipped (${res.skip})`); continue; }
    console.log(`${res.level} (${res.file}, ${res.ticks} ticks, ${res.result}${res.camTriggers ? ", has camera triggers" : ""}): RULE ${res.ruleMean} blocks mean, ${res.logOnly ? "OLD (no dead zone)" : "SIM"} ${res.simMean}`);
    if (!a.includes("--quiet")) for (const s of res.stretches)
      console.log(`  ${s.mode.padEnd(6)} ${String(s.t0).padStart(7)}-${String(s.t1).padEnd(7)} rule mean ${s.ruleMean} (signed ${s.ruleSigned >= 0 ? "+" : ""}${s.ruleSigned}) worst ${s.ruleWorst} at ${s.worstAt}s | ${res.logOnly ? "old" : "sim"} mean ${s.simMean} worst ${s.simWorst}${s.bad ? "  BAD" : ""}`);
  }
  const j = opt("--json", null); if (j) { fs.mkdirSync(path.dirname(j), { recursive: true }); fs.writeFileSync(j, JSON.stringify(out, null, 1)); }
}
module.exports = { compare, compareView };
