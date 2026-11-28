// node tools/portalbeat.js <level.gdlvl> [--spec specs/x.json] [--late 120]   -- mode and speed portals against the song's beat
//   (Evgeni on Hellgate v13 at 40 s, 2026-11-28: "the beat happens before the spped portal, feels delayed"). The time the
//   player's centre reaches each portal (through the speed portals, lib/sync.js) against the nearest beat of the level's grid
//   (spec.grid {bpm, t0}, or --bpm B --t0 s), and against the planned section start (spec.sectionsInfo[].beat) when the
//   portal is a section change: LATE where it comes over --late ms after the beat it belongs to.
//   Library: check(level, grid, sections) -> [{t, kind, beat, offMs, planMs}].
"use strict";
const path = require("path");
const { GD, readGdlvl } = require("./io.js");
const SY = require("../lib/sync.js").SYNC;
function check(level, grid, sections = []) {
  const w = GD.makeWorld(level.objects, level.header), tl = SY.timeline(w), P = 60 / grid.bpm, off = +((String(level.header).match(/(?:^|,)kA13,([-0-9.]+)/) || [])[1] || 0);
  const ps = level.objects.filter(q => ["mode", "speed"].includes((GD.objInfo(q.id) || {}).kind)).sort((a, b) => a.x - b.x), out = [];
  let last = -1e9;
  for (const q of ps) { if (q.x - last < 20) continue; last = q.x;
    const t = SY.tOfX(tl, q.x - 15), b = (t + off - grid.t0) / P + 1, near = Math.round(b);   // level beat, 1 = the level's first
    const sec = sections.slice().reverse().find(s => s.from * 30 <= q.x + 60 && s.from * 30 >= q.x - 600);
    out.push({ t: +t.toFixed(2), kind: (GD.objInfo(q.id) || {}).name || q.id, beat: +b.toFixed(2), offMs: Math.round((b - near) * P * 1000), planMs: sec && sec.beat ? Math.round((b - sec.beat) * P * 1000) : null }); }
  return out;
}
module.exports = { check };
if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const R = readGdlvl(path.resolve(a[0])), sp = opt("--spec") ? require(path.resolve(opt("--spec"))) : {};
  const grid = sp.grid || { bpm: +opt("--bpm"), t0: +opt("--t0", 0) }, late = +opt("--late", 120);
  const r = check(R.level, grid, sp.sectionsInfo || []);
  for (const q of r) console.log(`${String(q.t).padStart(7)} s  ${String(q.kind).padEnd(22)} level beat ${q.beat}  ${q.offMs >= 0 ? "+" : ""}${q.offMs} ms from the nearest beat` + (q.planMs != null ? `, ${q.planMs >= 0 ? "+" : ""}${q.planMs} ms from its section's beat` + (q.planMs > late ? "  LATE" : "") : ""));
  console.log(`${R.name}: ${r.filter(q => q.planMs > late).length} section portals over ${late} ms late`);
}
