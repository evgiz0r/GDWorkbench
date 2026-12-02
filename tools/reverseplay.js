// node tools/reverseplay.js <level.gdlvl> [...] | all   -- how much of a level is REVERSE PLAY: the share of its route upside
//   down in a mode that does not flip by a click (cube, ship, ufo, wave, robot; ball / spider / swing flip on every press, so
//   theirs is not counted), whole level and per mode. Evgeni 2026-11-30: "im missing some more reverse play though"; the mains
//   spend 17% of their time upside down, 15-36% from Dry Out on (knowledge/levels/variety.md "Mode share"). Route: the saved
//   solution, else the viewer's, else the build's planned presses (tools/gravrepeat.js routeOf). rules.js "reverse play" warns
//   under MIN (8%) in a level of 30 s+ of play. Exported: shareOf(path) -> {share, secs, byMode}, MIN.
"use strict";
const MIN = 0.08, CLICKFLIP = new Set(["ball", "spider", "swing"]);
function shareOf(path) { let n = 0, up = 0; const by = {};
  for (const q of path) { if (!q || CLICKFLIP.has(q.mode)) continue; n++; const b = by[q.mode] = by[q.mode] || [0, 0]; b[0]++; if (q.grav < 0) { up++; b[1]++; } }
  const byMode = {}; for (const [m, [a, u]] of Object.entries(by)) byMode[m] = +(u / a).toFixed(2);
  return { share: n ? +(up / n).toFixed(3) : 0, secs: +(path.length / 240).toFixed(1), byMode }; }
// REVERSE WAVE (Evgeni 2026-11-30 after Thumper v2: "reverse wave bit too hard, lets keep it only for extreme for now"): every
// stretch of 0.25 s+ the route flies the wave upside down -> [{t0, t1}]; rules.js "reverse wave" lists them (fine on Extreme only)
function reverseWave(path) { const out = []; let a = null;
  for (let t = 0; t <= path.length; t++) { const q = path[t], on = q && q.mode === "wave" && q.grav < 0;
    if (on && a == null) a = t; else if (!on && a != null) { if (t - a >= 60) out.push({ t0: +(a / 240).toFixed(1), t1: +(t / 240).toFixed(1) }); a = null; } }
  return out; }
// SHORT FLIPS (Evgeni 2026-12-02 on GDLM 101's robot: "no need to [gravity] portal", twice): an upside-down stretch in a mode that
// does not flip by a click, under 1.5 s from portal to portal -- two portals for a moment of nothing -> [{t0, t1, mode}]
const SHORT_FLIP = 1.5;
function shortFlips(path, min = SHORT_FLIP) { const out = []; let a = null;
  for (let t = 0; t < path.length; t++) { const q = path[t], on = q && !CLICKFLIP.has(q.mode) && q.grav < 0;
    if (on && a == null) a = t;
    else if (!on && a != null) { const p0 = path[a - 1];
      if (q && !CLICKFLIP.has(q.mode) && p0 && !CLICKFLIP.has(p0.mode) && (t - a) / 240 < min) out.push({ t0: +(a / 240).toFixed(2), t1: +(t / 240).toFixed(2), mode: path[a].mode });
      a = null; } }
  return out; }
module.exports = { shareOf, reverseWave, shortFlips, SHORT_FLIP, MIN };

if (require.main === module) {
  const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), GR = require("./gravrepeat.js");
  let files = process.argv.slice(2).filter(x => !x.startsWith("--"));
  if (!files.length || files.includes("all")) files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => path.join("levels", f));
  for (const f of files) { try {
    const L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header);
    let ev = null; try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; } catch (e) {}
    if (!ev) { try { global.window = global.window || {}; if (!window.GD_LEVELS) require("../viewer/levels.js"); const e = (window.GD_LEVELS || []).find(l => l.file && f.replace(/\\/g, "/").endsWith(l.file)); if (e && e.solution) ev = e.solution.events; } catch (e) {} }
    if (!ev) ev = GR.routeOf(f);
    if (!ev) { console.log(`${path.basename(f)}: no route`); continue; }
    const r = GD.run(w, ev), s = shareOf(r.path);
    console.log(`${path.basename(f).padEnd(44)} ${String(Math.round(s.share * 100) + "%").padStart(4)} upside down over ${s.secs} s${r.done ? "" : " (route dies)"}${s.secs >= 30 && s.share < MIN ? "  LOW" : ""}  ${Object.entries(s.byMode).map(([m, v]) => m + " " + Math.round(v * 100) + "%").join(", ")}`);
  } catch (e) { console.log(`${f}: ${e.message}`); } }
}
