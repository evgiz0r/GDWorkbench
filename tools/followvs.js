// node tools/followvs.js <probe attempt log .jsonl> [--lag 6]
//   -- the follow lab (tools/followlab.js) read back: for every watched group's bar (object 211) at each "objs" line, its rotation
//   against the player's real movement direction over the last <lag> ticks (from the log's tick lines), per game mode. GD's rotation
//   is clockwise, so a bar heading theta (ccw from +x) has rot = -theta; the error is |(-rot) - theta| folded to 0..180. Also how far
//   the bar is from the player (a follower that does not move shows a growing distance). Prints a median / p90 table per group and mode.
"use strict";
const fs = require("fs");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const fold = a => Math.abs(((a + 540) % 360) - 180);
const q = (a, f) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * f))]; };

function read(file, lag = 6) {
  const lines = fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
  const P = {}; for (const l of lines) if (l.t === "tick") P[l.n] = { x: l.p[0], y: l.p[1], mode: l.p[3], grav: l.p[4] };
  const by = {};   // group -> mode -> {err:[], dist:[]}
  for (const l of lines) { if (l.t !== "objs") continue; const p = P[l.n], b = P[l.n - lag]; if (!p || !b) continue;
    const dx = p.x - b.x, dy = p.y - b.y; if (Math.hypot(dx, dy) < 1) continue; const dir = Math.atan2(dy, dx) * 180 / Math.PI;
    for (const o of l.o) { if (o[1] !== 211) continue; const g = o[0], m = ((by[g] = by[g] || {})[p.mode] = by[g][p.mode] || { err: [], dist: [] });
      m.err.push(fold(-o[9] - dir)); m.dist.push(Math.hypot(o[7] - p.x, o[8] - p.y)); } }
  return by;
}
if (require.main === module) {
  const by = read(process.argv[2], +arg("--lag", 6));
  console.log("group | mode | samples | angle error median / p90 (deg) | distance to player median (units)");
  for (const g of Object.keys(by)) for (const m of Object.keys(by[g])) { const r = by[g][m];
    console.log(`${g} | ${m} | ${r.err.length} | ${q(r.err, 0.5).toFixed(0)} / ${q(r.err, 0.9).toFixed(0)} | ${q(r.dist, 0.5).toFixed(0)}`); }
}
module.exports = { read };
