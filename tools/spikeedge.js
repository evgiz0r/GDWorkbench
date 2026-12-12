#!/usr/bin/env node
// node tools/spikeedge.js [level.gdlvl ...] [--json]  (no args: levels/*.gdlvl)  -- spikes hanging over their structure's edge
//
// Evgeni 2026-12-12, RainbowRoad v4 layout mark at 24.03 s: "these spikes are 'out' of the structure. let's make sure spikes
// don't fall off like that, and put a small spike instead that aligns to the border. as a general rule for placing spikes on
// structures." The timing knob (sectiongen tuneWindows) nudges spikes off the grid (z.offsets dx), and a spike on the last cell of
// a ledge then sticks out past it (GDLM 113: x 249.7 on a ledge ending at 250, 6 units out).
// OVER = a spike (id 8, upright or hanging) whose base runs past the block / ground holding it. fix(level) shrinks each one about
// its own centre (key 32) until its base sits flush on the holder -- the tip keeps its x, so the timing barely moves, and a smaller
// spike only kills less; under 0.3 it is left and listed. make.js runs fix() on every write; rules.js "spike edge".
//   over(level) -> [{x, y, s, need}]   fix(level) -> number fixed
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");

function scan(level, apply) {
  const solids = [], out = []; let n = 0;
  for (const o of level.objects) { const i = GD.objInfo(o.id) || {}; if (i.kind === "slope") solids.push({ slope: true, x: o.x, y: o.y });
    else if (i.kind === "solid" && (i.w || 30) >= 29 && (i.h || 30) >= 29) { const s = +((o.props || {})[32] || 1); solids.push({ x0: o.x - 15 * s, x1: o.x + 15 * s, y0: o.y - 15 * s, y1: o.y + 15 * s }); } }
  for (const o of level.objects) {
    if (o.id !== 8) continue; const p = o.props || {}; if (p[57]) continue;   // a spike on a moving group: may be carried
    const rot = ((+(p[6] || o.rot || 0) % 360) + 360) % 360, up = (rot === 0) !== !!(o.flipY || +p[5]); if (rot !== 0 && rot !== 180) continue;
    const s = +(p[32] || 1), base = up ? o.y - 15 * s : o.y + 15 * s;
    if (up && Math.abs(base) < 2) continue;   // on the ground: GD's ground runs on
    if (solids.some(b => b.slope && Math.abs(b.x - o.x) < 40 && Math.abs(b.y - o.y) < 40)) continue;
    const hold = solids.filter(b => !b.slope && (up ? Math.abs(b.y1 - base) < 2 : Math.abs(b.y0 - base) < 2) && b.x1 > o.x - 15 * s - 1 && b.x0 < o.x + 15 * s + 1);
    if (!hold.length) continue;   // standing on nothing: tools/spikebase.js
    // the holder's run round the spike's centre
    let l = Infinity, r = -Infinity; for (const b of hold) if (b.x0 <= o.x + 0.5 && b.x1 >= o.x - 0.5) { l = Math.min(l, b.x0); r = Math.max(r, b.x1); }
    if (!isFinite(l)) continue;
    let grew = true; while (grew) { grew = false; for (const b of hold) { if (b.x1 >= l - 0.5 && b.x0 < l) { l = b.x0; grew = true; } if (b.x0 <= r + 0.5 && b.x1 > r) { r = b.x1; grew = true; } } }
    const half = Math.min(o.x - l, r - o.x); if (half >= 15 * s - 0.5) continue;
    const need = +(half / 15).toFixed(3); out.push({ x: o.x, y: o.y, s, need });
    if (apply && need >= 0.3) { o.props = p; p[32] = String(need); o.y = up ? base + 15 * need : base - 15 * need; n++; }
  }
  return apply ? n : out;
}
const over = level => scan(level, false), fix = level => scan(level, true);
module.exports = { over, fix };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json"), files = a.filter(x => !x.startsWith("--"));
  const list = files.length ? files : fs.readdirSync("levels").filter(f => f.endsWith(".gdlvl")).map(f => path.join("levels", f));
  let tot = 0; const res = {};
  for (const f of list) { let L; try { L = readGdlvl(f).level; } catch (e) { continue; } const r = over(L); tot += r.length; if (r.length) res[f] = r;
    if (!json && r.length) console.log(`${path.basename(f)}: ${r.length} spike(s) over their structure's edge` + r.slice(0, 6).map(q => `\n  OVER  block ${(q.x / 30).toFixed(1)} row ${(q.y / 30).toFixed(1)}: fits at size ${q.need}`).join("")); }
  if (json) console.log(JSON.stringify(res, null, 1)); else console.log(`${tot} spike(s) over an edge in ${Object.keys(res).length} of ${list.length} levels`);
}
