#!/usr/bin/env node
// node tools/rainbowloop.js <dressed level.gdlvl> [--out f.gdlvl] [--step 0.3] [--secs 6] [--hues 0,28,51,125,205,248,285] [--group 9720]
// RainbowRoad's happy ending (the coordinator for Evgeni, 2026-12-13): during the ring loop (tools/ringend.js) the ring and the
// background cycle quickly through the rainbow. Run after tools/playfulbuild.js (minimal.js --playful).
//   - the ring is found by its group (ringend's 9701) or, failing that, its four rotate-gameplay turns (2900)
//   - ONE spawn trigger chain fired on channel 0 at the pad (before the first turn): turned gameplay walks other trigger
//     channels (lib/physics.js "GD 2.2's trigger queue"), so x-placed colour triggers inside the ring would not fire; spawned
//     ones run on time, whatever the frame
//   - each step a spawn trigger (1268, delay key 63) calls a group of spawn-triggered (62) colour triggers: every channel the
//     playful dress has colour triggers on, set to minimal.js's crystal palette of that hue (keeping each channel's opacity),
//     so blocks, edges, sky and the background layers all turn together
//   - after the last step the colours stay on the last hue to the end
// Idempotent: earlier rainbowloop objects (groups G .. G+199, or a spawn trigger at G) are removed first.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const M = require("./minimal.js");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const file = a[0]; if (!file) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 4).join("\n")); process.exit(1); }
const out = arg("--out", file), STEP = +arg("--step", 0.3), SECS = +arg("--secs", 6), G = +arg("--group", 9720);
const HUES = arg("--hues", "0,28,51,125,205,248,285").split(",").map(Number);
const L = readGdlvl(file), objs = L.level.objects;
const groupsOf = o => String((o.props || {})[57] || "").split(".").filter(Boolean).map(Number);
const mine = o => groupsOf(o).some(g => g >= G && g < G + 200) || (o.id === 1268 && +(o.props || {})[51] >= G && +(o.props || {})[51] < G + 200);
const before = objs.length; L.level.objects = objs.filter(o => !mine(o));
const O = L.level.objects, removed = before - O.length;
// where the ring is
let ringObjs = O.filter(o => groupsOf(o).includes(9701) && o.id !== 2900);
const turns = O.filter(o => o.id === 2900);
if (!ringObjs.length && !turns.length) { console.log("no ring found (group 9701 or 2900 turns)"); process.exit(1); }
const xs = (ringObjs.length ? ringObjs : turns).map(o => o.x), rx0 = Math.min(...xs);
const pads = O.filter(o => o.id === 35 && o.x < rx0 && o.x > rx0 - 300).sort((p, q) => q.x - p.x);
const fireX = pads.length ? pads[0].x - 30 : rx0 - 120;
// the channels the dress animates, and the opacity each was last set to before the ring
const opOf = {}; for (const o of O) if (o.id === 899 && o.x < fireX) { const c = +o.props[23]; opOf[c] = o.props[35] != null ? +o.props[35] : 1; }
const chans = Object.keys(opOf).map(Number);
const trig = (id, x, y, props) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 36: "1" }, props) });
const add = [], n = Math.max(1, Math.round(SECS / STEP));
for (let k = 0; k < n; k++) {
  const h = HUES[k % HUES.length], P = M.palette(h, 0.04, "crystal"), g = G + 1 + k;
  // the dress's extra channels (structure lines' wave bands, pattern bands) follow the line / block colour of the palette
  const line = P[M.CH.LINE], col = c => P[c] || (c >= 881 && c < 897 ? line : c >= 897 && c <= 904 ? M.hsv(h, 0.7, 0.5) : null);
  add.push(trig(1268, fireX, 600 + (k % 10) * 30, { 51: String(g), 63: (k * STEP).toFixed(3) }));
  for (const c of chans) { const rgb = col(c); if (!rgb) continue;
    add.push(trig(899, fireX + 30 + (k % 20) * 10, 900 + (c % 12) * 30, { 23: String(c), 7: String(rgb[0]), 8: String(rgb[1]), 9: String(rgb[2]), 10: (STEP * 0.8).toFixed(3), 35: String(opOf[c]), 57: String(g), 62: "1" })); }
}
L.level.objects.push(...add);
writeGdlvl(out, L.rec, L.level);
// the gameplay is unchanged: the route saved for the level before goes on to this one (tools/routesave.js checks it still clears),
// so the checks and the viewer replay it, not a ghost (2026-12-14: RainbowRoad's ringend --check found "no presses" after this)
try { const S0 = require("./solutions.js").get(L.levelStr, true);
  if (S0 && S0.events) { const rf = path.join(__dirname, "..", "local", "tmp", "rainbowloop_route.json"); fs.mkdirSync(path.dirname(rf), { recursive: true });
    fs.writeFileSync(rf, JSON.stringify({ events: S0.events }));
    process.stdout.write(require("child_process").spawnSync(process.execPath, [path.join(__dirname, "routesave.js"), out, rf], { encoding: "utf8", windowsHide: true }).stdout || ""); }
  else console.log("rainbow loop: no saved route on the level before (run tools/routesave.js on the result)"); } catch (e) { console.log("rainbow loop: route not carried over: " + e.message); }
console.log(`rainbow loop: ring from x ${rx0.toFixed(0)}, fired at x ${fireX.toFixed(0)} (${pads.length ? "the pad" : "no pad found"}); ${n} steps of ${STEP} s over ${HUES.length} hues on ${chans.length} channels; +${add.length} objects (${removed} old removed) -> ${path.relative(process.cwd(), out)}`);
