// node tools/glowjoints.js <level.gdlvl> [...]  -- drawn lines (cracks, veins, wires) whose bars do not join smoothly
//
// Evgeni 2026-11-30 on ThroughHell v5.3 in GD (the glowing cracks): "the connetions are unsmooth" -- each crack was a chain
// of straight bars (211 scaled thin and turned), square-ended, and a sideways step undone by the next one drew a bar back
// over the last. A LINE BAR = a 211 at least 3x longer than wide; a joint counts when one of its bars is turned off the grid (a
// drawn line, not a block outline). Two bars of one channel whose
// ends meet (within 3 units) form a joint:
//   ROUGH  the bars turn by more than 20 degrees and no disc (1764) of that channel covers the joint
//   FOLD   the bars turn by more than 150 degrees: the line goes back over itself
// tools/lavafall.js cracks() puts a disc at every joint and never turns back. rules.js "glow joints".
//   check(level) -> {bars, joints, rough, fold, spots: [blocks]}
"use strict";
const DISC = 8.1;
function bars(level) {
  const out = [];
  for (const o of level.objects) { if (o.id !== 211) continue; const p = o.props || {}, s = +(p[32] || 1), w = 30 * s * +(p[128] || 1), h = 30 * s * +(p[129] || 1);
    if (w < 3 * h && h < 3 * w) continue; if (Math.max(w, h) < 15) continue;   // a short stroke (a block design's X or chevron mark, 10 units) is a drawn mark, not a line
    const long = Math.max(w, h), a = (+(o.rot || 0) + (h > w ? 90 : 0)) * Math.PI / 180;
    const dx = Math.cos(a) * long / 2, dy = -Math.sin(a) * long / 2;   // GD turns clockwise
    out.push({ turned: Math.abs(+(o.rot || 0)) % 90 > 0.5, ch: +(p[21] || 0), ends: [[o.x - dx, o.y - dy], [o.x + dx, o.y + dy]], dir: [dx, dy], w: Math.min(w, h), x: o.x }); }
  return out;
}
function check(level) {
  const B = bars(level), discs = level.objects.filter(o => o.id === 1764).map(o => ({ ch: +((o.props || {})[21] || 0), x: o.x, y: o.y, r: DISC * +((o.props || {})[32] || 1) * +((o.props || {})[128] || 1) / 2 }));
  const cell = new Map(), key = (x, y) => Math.floor(x / 30) + "," + Math.floor(y / 30);
  B.forEach((b, i) => b.ends.forEach(([x, y], e) => { const k = key(x, y); if (!cell.has(k)) cell.set(k, []); cell.get(k).push([i, e]); }));
  let joints = 0, rough = 0, fold = 0; const spots = new Set(), byCh = {};
  B.forEach((b, i) => b.ends.forEach(([x, y], e) => {
    for (let cx = -1; cx <= 1; cx++) for (let cy = -1; cy <= 1; cy++) for (const [j, f] of cell.get(key(x + cx * 30, y + cy * 30)) || []) {
      if (j <= i || B[j].ch !== b.ch || !(b.turned || B[j].turned)) continue; const [x2, y2] = B[j].ends[f]; if (Math.hypot(x2 - x, y2 - y) > 3) continue;
      joints++;
      // the two directions leaving the joint
      const d1 = e ? [-b.dir[0], -b.dir[1]] : b.dir, d2 = f ? [-B[j].dir[0], -B[j].dir[1]] : B[j].dir;
      const cos = (d1[0] * d2[0] + d1[1] * d2[1]) / (Math.hypot(...d1) * Math.hypot(...d2) || 1), turn = 180 - Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
      if (turn > 150) { fold++; spots.add(Math.round(x / 30)); byCh[b.ch] = (byCh[b.ch] || 0) + 1; }
      else if (turn > 20 && !discs.some(d => d.ch === b.ch && Math.hypot(d.x - x, d.y - y) < 3 && d.r * 2 >= b.w * 0.8)) { rough++; spots.add(Math.round(x / 30)); byCh[b.ch] = (byCh[b.ch] || 0) + 1; } } }));
  return { bars: B.length, joints, rough, fold, byCh, spots: [...spots].sort((a, b) => a - b).slice(0, 12) };
}
module.exports = { check };

if (require.main === module) {
  const files = process.argv.slice(2).filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), r = check(L.level); if (r.rough || r.fold) bad++;
    console.log(`${r.rough || r.fold ? "ROUGH" : "ok   "} ${L.name}: ${r.bars} line bars, ${r.joints} joints, ${r.rough} rough, ${r.fold} folded${r.rough || r.fold ? " (channels " + Object.entries(r.byCh).map(([c, n]) => c + " x" + n).join(", ") + ")" : ""}${r.spots.length ? " -- blocks " + r.spots.join(", ") : ""}`); }
  process.exit(bad ? 1 : 0);
}
