#!/usr/bin/env node
// RGB dream as a sketch for the sketch board (SKETCHBOARD.md; Evgeni 2026-12-14: "a sketch of the rgb level, where all beats
// are marked, and our current sections (in/out dream/portals)").
//   node tools/rgbsketch.js [--out f.json] [--name "RGB dream"]
// --beats-only: bars, sections, dives, portals and gravity only (a blank board to draw on).
// The real (collision) run of tools/rgbdream.js in one straight line, in lib/sketch.js format: blocks as platform strokes per
// row, spikes / orbs / portals / saws as stamps, the player's path (〰 pen) and its presses, and as notes: every beat of Ichor
// (a thin line, a bar a stronger one with its number), each section's world + generator above the play, each dream dive in /
// out as a thick line in the colour of the world it takes you to, with its song time. Write the doc to the board's db
// collection `sketches` (db_write); the board draws notes and text as they are.
"use strict";
const fs = require("fs"), path = require("path");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
const ROOT = path.join(__dirname, "..");
const io = require("./io.js"), S = require("../lib/scene.js"), RD = require("./rgbdream.js");
const LV = path.join(ROOT, "levels/lab/gdlm_rgb_dream.gdlvl"), PL = path.join(ROOT, "levels/lab/gdlm_rgb_dream.planned.json");
const TPS = 240, BPM = 156.016, P = 60 / BPM, OFFSET = 15, BEAT0 = 0.2129 - OFFSET;
const r = io.readGdlvl(LV), plan = JSON.parse(fs.readFileSync(PL, "utf8"));
const L = S.prepare(r.levelStr, plan.events), path_ = L.vfx.path;
const xAtT = t => path_[Math.max(0, Math.min(path_.length - 1, Math.round(t * TPS)))].x;
const GP = RD.gameplay(), WORLD = RD.WORLD, hex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join(""), col = k => hex(WORLD[k].hi);

// the real objects: group 5 in the built level
const objs = [];
for (const s of r.levelStr.split(";").slice(1)) { const f = s.split(","), p = {}; for (let i = 0; i + 1 < f.length; i += 2) p[f[i]] = f[i + 1];
  if (!p[57] || !p[57].split(".").includes("5")) continue; objs.push({ id: +p[1], x: +p[2], y: +p[3], rot: +(p[6] || 0), fx: p[4] === "1", fy: p[5] === "1" }); }
const items = [];
// blocks: the top surface of each structure, as runs per row (a block with no block on it)
const rows = new Map();
const cell = new Set(objs.filter(q => q.id === 1).map(q => Math.round((q.x - 15) / 30) + "," + Math.round((q.y - 15) / 30)));
for (const q of objs) if (q.id === 1 && !cell.has(Math.round((q.x - 15) / 30) + "," + (Math.round((q.y - 15) / 30) + 1))) { const rr = Math.round((q.y - 15) / 30); if (!rows.has(rr)) rows.set(rr, []); rows.get(rr).push(Math.round((q.x - 15) / 30)); }
for (const [rr, cs] of rows) { cs.sort((m, n) => m - n); let s0 = cs[0], pv = cs[0];
  const flush = () => items.push({ k: "stroke", pen: "platform", pts: [[s0 * 30 + 3, rr * 30 + 15], [pv * 30 + 27, rr * 30 + 15]] });
  for (const c of cs.slice(1)) { if (c === pv + 1) { pv = c; continue; } flush(); s0 = pv = c; } flush(); }
const STAMP = { 8: "spike", 1707: "small saw", 36: "orb:yellow", 84: "orb:blue", 1022: "orb:green", 1704: "orb:dash", 10: "grav:down", 11: "grav:up",
  12: "portal:cube", 47: "portal:ball", 1331: "portal:spider" };
// upright spikes in a row: one spike line (the board draws a spike every block along it)
const spk = new Map();
for (const q of objs) if (q.id === 8 && !q.fy && !q.rot) { const rr = Math.round((q.y - 15) / 30); if (!spk.has(rr)) spk.set(rr, []); spk.get(rr).push(Math.round((q.x - 15) / 30)); q.done = true; }
for (const [rr, cs] of spk) { cs.sort((m, n) => m - n); let s0 = cs[0], pv = cs[0];
  const flush = () => pv > s0 ? items.push({ k: "stroke", pen: "spikes", pts: [[s0 * 30, rr * 30], [pv * 30 + 30, rr * 30]] }) : items.push({ k: "stamp", what: "spike", x: s0 * 30 + 15, y: rr * 30 + 15 });
  for (const c of cs.slice(1)) { if (c === pv + 1) { pv = c; continue; } flush(); s0 = pv = c; } flush(); }
// hanging spikes in a row: a spike line drawn right to left (the board turns the spikes with the line, so they hang).
// For the picture only: lib/sketch.js would hang them 30 lower, so fit this sketch from the level, not from these lines.
const hang = new Map();
for (const q of objs) if (q.id === 8 && ((q.fy && !q.rot) || (!q.fy && q.rot === 180))) { const rr = Math.round((q.y - 15) / 30); if (!hang.has(rr)) hang.set(rr, []); hang.get(rr).push(Math.round((q.x - 15) / 30)); q.done = true; }
for (const [rr, cs] of hang) { cs.sort((m, n) => m - n); let s0 = cs[0], pv = cs[0];
  const flush = () => items.push({ k: "stroke", pen: "spikes", pts: [[pv * 30 + 30, rr * 30], [s0 * 30, rr * 30]] });
  for (const c of cs.slice(1)) { if (c === pv + 1) { pv = c; continue; } flush(); s0 = pv = c; } flush(); }
for (const q of objs) {
  if (q.done) continue;
  if (STAMP[q.id]) items.push(Object.assign({ k: "stamp", what: STAMP[q.id], x: Math.round(q.x), y: Math.round(q.y) }, q.rot || q.fy ? { rot: q.fy ? (q.rot + 180) % 360 : q.rot } : {}, q.fx ? { flipX: true } : {}));
  else if (q.id === 1338 || q.id === 1339) { const w = q.id === 1339 ? 60 : 30, up = q.fx === q.fy;   // a slope as a short diagonal platform line
    items.push({ k: "stroke", pen: "platform", pts: [[q.x - w / 2, q.y + (up ? -15 : 15)], [q.x + w / 2, q.y + (up ? 15 : -15)]] }); }
}
// the path and the presses
const raw = []; for (let t = 0; t < path_.length; t += 12) raw.push([Math.round(path_[t].x), Math.round(path_[t].y)]);
const pts = raw.filter((q, i) => { if (i === 0 || i === raw.length - 1) return true; const a = raw[i - 1], b = raw[i + 1];   // keep bends only
  return Math.abs((q[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (q[0] - a[0])) > 2 * Math.hypot(b[0] - a[0], b[1] - a[1]); });
items.push({ k: "stroke", pen: "path", pts, w: 2 });
let down = null;
for (const e of plan.events) { if (e.type === "press") down = e.tick; else if (e.type === "release" && down != null) {
  const x0 = path_[Math.min(down, path_.length - 1)].x, x1 = path_[Math.min(e.tick, path_.length - 1)].x, y = path_[Math.min(down, path_.length - 1)].y;
  items.push(Object.assign({ k: "press", x: +x0.toFixed(1), y: +y.toFixed(1) }, e.tick - down > 12 ? { x1: +x1.toFixed(1) } : {})); down = null; } }
// beats (level time = song time - 15 s): a thin line each beat, a stronger one each bar with its number
const END = path_.length / TPS, TOP = 420, BOT = -60;
for (let i = Math.ceil((0 - BEAT0) / P); BEAT0 + i * P < END; i++) { const t = BEAT0 + i * P, x = Math.round(xAtT(t)), bar = i % 4 === 0; if (!bar) continue;   // the board draws every beat itself (song bpm); we add the bars
  items.push({ k: "stroke", pen: "note", pts: [[x, BOT], [x, bar ? TOP : TOP - 60]], col: bar ? "#c8c8dc" : "#6e6e82", w: bar ? 2 : 1 });
  if (bar) items.push({ k: "text", x: x + 3, y: TOP + 12, text: `bar ${i / 4 + 1} · ${(t + OFFSET).toFixed(1)}s` }); }
// sections: world colour bracket + name above the play
const NAMES = ["RED", "GREEN", "BLUE"];
for (const sc of GP.secs) { const x0 = sc.x0 * 30, x1 = sc.x1 * 30, k = sc.world;
  items.push({ k: "stroke", pen: "note", pts: [[x0, 340], [x0, 350], [x1, 350], [x1, 340]], col: col(k), w: 4 });
  items.push({ k: "text", x: x0 + 6, y: 372, text: `${NAMES[k]} ${sc.mode}${sc.type === "leap" ? " · leap" : sc.type === "walk" ? " · start" : ""}` }); }
// the dives: where you jump in / out, in the colour of the world it takes you to, with the song time of the landing
const SYNC = JSON.parse(fs.readFileSync(path.join(ROOT, "specs/rgbdream.sync" + (OFFSET || "") + ".json"), "utf8"));   // the build's own sync file (level time)
GP.leaps.forEach((Lp, i) => { const x = Lp.xs + 30, inn = Lp.to > Lp.from, land = (SYNC.landings || [])[i];
  items.push({ k: "stroke", pen: "note", pts: [[x, BOT - 30], [x, TOP + 40]], col: col(Lp.to), w: 6 });
  items.push({ k: "text", x: x + 8, y: TOP + 52, text: `${inn ? "DIVE IN" : "JUMP OUT"} -> ${NAMES[Lp.to]}${land ? ` · lands ${(land + OFFSET).toFixed(1)}s song` : ""}` }); });
// the portals inside sections, named
for (const q of objs) if ([10, 11, 12, 47, 1331].includes(q.id)) items.push({ k: "text", x: q.x - 20, y: q.y + 60, text: { 10: "grav down", 11: "grav up", 12: "cube", 47: "ball", 1331: "spider" }[q.id] });
// the song's booms and strong beats (knowledge/song_notes/custom_644761.json, tools/impacts.js; his 2026-12-14 ask: "where is the
// big boom of the transitions, the higher beats"): impacts as tall lines (BOOM = strength 0.45+, thick orange; hit = weaker,
// yellow), big loudness falls as BREAK, the music's speed-ups, and every strong note onset (top ~10%) as a tick under the play
const NOTES = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge/song_notes/custom_644761.json"), "utf8"));
const inLv = t => t - OFFSET >= 0 && t - OFFSET < END, lx = t => Math.round(xAtT(t - OFFSET));
for (const [t, , st, kind] of NOTES.impacts) if (inLv(t)) { const big = st >= 0.45;
  items.push({ k: "stroke", pen: "note", pts: [[lx(t), BOT - 120], [lx(t), TOP + 120]], col: big ? "#ff7a1a" : "#ffd84a", w: big ? 3 + Math.round(st * 6) : 2 });
  items.push({ k: "text", x: lx(t) + 6, y: TOP + (big ? 132 : 112), text: `${big ? "BOOM" : "hit"} ${kind} ${st.toFixed(2)} · ${t.toFixed(1)}s` }); }
for (const [t, , st] of NOTES.breaks) if (inLv(t) && st >= 0.5) {
  items.push({ k: "stroke", pen: "note", pts: [[lx(t), BOT - 120], [lx(t), TOP + 100]], col: "#7fb2ff", w: 3 });
  items.push({ k: "text", x: lx(t) + 6, y: BOT - 135, text: `BREAK (music drops away) · ${t.toFixed(1)}s` }); }
for (const [t, , sp, why] of NOTES.speedPlan || []) if (inLv(t)) items.push({ k: "text", x: lx(t) + 6, y: TOP + 152, text: `music ${sp}: ${why}` });
for (const [t, st] of NOTES.notes) if (inLv(t) && st >= 0.7) { const x = lx(t);
  items.push({ k: "stroke", pen: "note", pts: [[x, BOT - 30], [x, BOT - 30 - Math.round(st * 70)]], col: st >= 0.9 ? "#ff4fd8" : "#c77dff", w: st >= 0.9 ? 3 : 2 }); }
items.push({ k: "text", x: 0, y: BOT - 160, text: "Orange = BOOM (big impact), yellow = smaller hit, blue = break, purple ticks under the play = strong beats (pink = strongest)." });
items.push({ k: "text", x: 0, y: TOP + 90, text: "RGB dream v28: the real run in one line (the dreams are drawn on screen, here they are just stretches). Song Ichor from 15 s. Thin lines = beats, numbered = bars." });
if (process.argv.includes("--beats-only")) {   // his 2026-12-14 ask: only beats and transitions, no level, a board to draw on
  const keep = items.filter(i => (i.k === "stroke" && i.pen === "note") || i.k === "text" || (i.k === "stamp" && /^(portal|grav):/.test(i.what)));
  items.length = 0; items.push(...keep); }
const doc = { v: 1, name: arg("name", process.argv.includes("--beats-only") ? "RGB dream beats + transitions" : "RGB dream (v28 layout)"), speed: 1, song: { custom: 644761, bpm: BPM, t0: BEAT0, offset: OFFSET }, items, made: "rgbsketch", at: new Date().toISOString() };
const out = arg("out", path.join(ROOT, "local/rgbdream/rgb_sketch.json"));
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(doc));
console.log(`${items.length} items (${items.filter(i => i.k === "stamp").length} stamps, ${items.filter(i => i.k === "press").length} presses), ${(JSON.stringify(doc).length / 1024).toFixed(0)} KB -> ${out}`);
