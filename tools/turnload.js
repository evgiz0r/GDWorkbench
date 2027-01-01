#!/usr/bin/env node
// node tools/turnload.js <level.gdlvl> [--at 26-46]   -- how many objects GD turns and moves AT ONCE, every half second along the planned route (~3 s a level).
// GD turns every object of a rotated group each frame, seen or not. Measured on the new Rainbow Road's first real play (2026-12-29, home PC): a wheel of 4462
// objects = 45 fps, one of 3944 = 31 fps, while 4000 only locked + 7000 moved ran at 57. TURN = more than LIMIT turned at once (exit 1). The cure (tools/spectrum/look.js
// `turning`): cut the thing into bins, each stored where the wheel has it when it comes into view, locked and turned only until it leaves; rings only ride along.
"use strict";
const fs = require("fs"), { GD, readGdlvl } = require("./io.js"), LIMIT = 2000;
function load(level, events) {
  const p = GD.run(GD.playWorld ? GD.playWorld(GD.makeWorld(level.objects, level.header)) : GD.makeWorld(level.objects, level.header), events).path, tAt = x => { let a = 0, b = p.length - 1; while (a < b) { const m = (a + b) >> 1; if (p[m].x < x) a = m + 1; else b = m; } return a / 240; };
  const size = new Map(); for (const o of level.objects) for (const g of String((o.props || {})["57"] || "").split(".")) if (g) size.set(g, (size.get(g) || 0) + 1);
  const n = Math.ceil(p.length / 120), rows = Array.from({ length: n }, (_, i) => ({ t: i / 2, turn: 0, move: 0, lock: 0, top: new Map() }));
  for (const o of level.objects) { const q = o.props || {}, g = q["51"], kind = o.id === 1346 ? "turn" : o.id === 901 ? (["58", "59", "141", "142"].some(k => q[k] === "1") ? "lock" : "move") : null; if (!g || !kind) continue;
    const t = tAt(o.x), d = +(q["10"] || 0), s = size.get(String(g)) || 0; if (d < 0.02) continue;
    for (let i = Math.floor(t * 2); i <= Math.min(n - 1, Math.floor((t + d) * 2)); i++) { const w = 2 * Math.max(0, Math.min(t + d, (i + 1) / 2) - Math.max(t, i / 2)) * s; rows[i][kind] += w; if (kind === "turn") rows[i].top.set(g, (rows[i].top.get(g) || 0) + w); } }
  return rows;
}
module.exports = { load, LIMIT };
if (require.main === module) {
  const f = process.argv[2], k = process.argv.indexOf("--at"), at = k > 0 ? process.argv[k + 1].split("-").map(Number) : null, plan = f.replace(/\.gdlvl$/, ".planned.json"), level = readGdlvl(f).level;
  if (!fs.existsSync(plan)) { console.log("no planned route beside the level: " + plan); process.exit(2); }
  const rows = load(level, JSON.parse(fs.readFileSync(plan)).events), max = q => rows.reduce((a, b) => b[q] > a[q] ? b : a), bad = rows.filter(r => r.turn > LIMIT);
  if (at) for (const r of rows) if (r.t >= at[0] && r.t < at[1]) console.log(`${r.t.toFixed(1)} s  turned ${Math.round(r.turn)}  moved ${Math.round(r.move)}  locked ${Math.round(r.lock)}`);
  console.log(`${bad.length ? "TURN" : "ok  "} ${f}: most at once: turned ${Math.round(max("turn").turn)} (${max("turn").t} s), moved ${Math.round(max("move").move)} (${max("move").t} s), locked ${Math.round(max("lock").lock)}` + (bad.length ? `; over ${LIMIT} turned for ${bad.length / 2} s from ${bad[0].t} s, groups ${[...bad[0].top].sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => q[0]).join(" ")}` : ""));
  process.exitCode = bad.length ? 1 : 0;
}
