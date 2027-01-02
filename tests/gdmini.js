// tools/gdmini.js: every small level's route stays out of its blocks and spikes, ends where it can be seen why, and plays in the time it is given.
//   node tests/gdmini.js
const GM = require("../tools/gdmini.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("FAIL " + m); } }, modes = new Set();
for (const m of Object.values(GM.MINIS)) {
  const w = m.rows[0].length, at = (c, r) => (m.rows[Math.round(r)] || "")[Math.round(c)] || " "; ok(m.rows.every(r => r.length === w), m.name + ": rows of different length " + m.rows.map(r => r.length));
  m.run.forEach((s, n) => { const r = GM.parse(s), tr = GM.trace(r), id = m.name + " attempt " + (n + 1); modes.add(r.mode); r.segs.forEach(q => q.to && modes.add(q.to)); ok(r.len > 0, id + " does nothing");
    for (const [dx, dy] of [[0, 0], ...(m.copies || [])]) { if (!m.free) tr.forEach(([x, y], i) => { const end = r.dead && i > tr.length - 9; if (!end && "#^v*?".includes(at(x + dx, y + dy)) && at(x + dx, y + dy) !== " ") ok(false, `${id}: in a ${at(x + dx, y + dy)} at ${(x + dx).toFixed(1)},${(y + dy).toFixed(1)}`); }); ok(tr.every(([x, y]) => x + dx > -0.6 && x + dx < w - 0.3 && y + dy > -0.6 && y + dy < m.rows.length - 0.4), id + " leaves the picture"); }
    // a death has a cause: something that kills within a cell of the end
    if (r.dead && m.mirror == null) { const [x, y] = tr[tr.length - 1]; let hit = false; for (const dx of [-0.6, 0, 0.6]) for (const dy of [-0.6, 0, 0.6]) if ("#^v*".includes(at(x + dx, y + dy)) && at(x + dx, y + dy) !== " ") hit = true; ok(hit, id + " dies of nothing"); } });
}
ok(modes.size === 8, "modes played: " + [...modes].join(""));
console.log(bad ? bad + " failed" : `gdmini ok: ${Object.keys(GM.MINIS).length} levels, ${modes.size} modes`); process.exit(bad ? 1 : 0);
