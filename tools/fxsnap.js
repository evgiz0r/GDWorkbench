#!/usr/bin/env node
// node tools/fxsnap.js [level.gdlvl ...]   (no args: every levels/*.gdlvl)   -- animated light that snaps instead of gliding
//
// Evgeni 2026-11-30 on the section looks' moving light: "they are all decent, as long as the movement is coheseve and not
// jumpy". A group that is animated by alpha triggers (8+ of them past the level's start) should fade between its values; a
// trigger that changes it by 0.5+ in under 0.15 s is a SNAP (a blink). Hiding / showing machinery (a group with few alpha
// triggers) is left out, and so are triggers before x 0 (the start-up values).
//   SNAP  group G: N of its M alpha changes jump 0.5+ in under 0.15 s (first at block B)
// snaps(level, {minTrig, jump, secs}) -> [{group, snaps, total, x}]. Exit 1 when a level has one. In tools/rules.js ("fx snap").
"use strict";
const fs = require("fs"), path = require("path");
const IO = require("./io.js");
function snaps(level, o = {}) {
  const minTrig = o.minTrig ?? 8, jump = o.jump ?? 0.5, secs = o.secs ?? 0.15, by = new Map();
  for (const q of level.objects) { if (q.id !== 1007 || !q.props) continue; const g = +q.props[51], x = +q.props[2] || q.x;
    if (!g || x < 0) continue; if (!by.has(g)) by.set(g, []); by.get(g).push({ x, to: +(q.props[35] ?? 1), d: +(q.props[10] ?? 0.5) }); }
  const out = [];
  for (const [g, list] of by) { if (list.length < minTrig) continue; list.sort((a, b) => a.x - b.x);
    let v = 1, n = 0, first = null; for (const e of list) { if (Math.abs(e.to - v) >= jump && e.d < secs) { n++; if (first == null) first = e.x; } v = e.to; }
    if (n) out.push({ group: g, snaps: n, total: list.length, x: first }); }
  return out.sort((a, b) => b.snaps - a.snaps);
}
module.exports = { snaps };
if (require.main === module) {
  const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(__dirname, "../levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(__dirname, "../levels", f));
  let bad = 0;
  for (const f of files) { const s = snaps(IO.readGdlvl(f).level); if (!s.length) continue; bad++;
    console.log(path.basename(f) + ": " + s.length + " snapping groups");
    for (const q of s.slice(0, 5)) console.log(`  SNAP group ${q.group}: ${q.snaps} of ${q.total} alpha changes jump in under 0.15 s (first at block ${(q.x / 30).toFixed(1)})`); }
  console.log(`${files.length} levels, ${bad} with snapping light`); process.exit(bad ? 1 : 0);
}
