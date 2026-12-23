// Lights too faint to see in GD: node tools/dimglow.js <level.gdlvl ...>
// GD adds a blending object at its opacity squared (VISUALS.md "Blending at part opacity"), so a light written at 0.1 adds 1%, at
// 0.3 only 9%. DIM = a blending colour channel (header or a colour trigger) at opacity 0.3 or less that objects are drawn with.
// Hellgate 1:34 v26 (2026-12-22): the light shafts and torch glows at 0.1, the horizon's heat at 0.3 were nearly gone in the game.
// A builder writes LOOK.glowOpacity(g) for a light that adds g. Exit 1 on any DIM.
"use strict";
const MAX = 0.3;
function of(level) {
  const op = new Map(), see = (ch, v) => { if (v > 0) op.set(ch, Math.max(op.get(ch) || 0, v)); };
  for (const c of (/kS38,([^,]*)/.exec(level.header || "") || [])[1]?.split("|") || []) {
    const a = c.split("_"), o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1];
    if (o[5] === "1") see(+o[6], +(o[7] ?? 1)); }
  for (const o of level.objects) if (o.id === 899 && o.props && o.props[17] === "1") see(+(o.props[23] || 1), +(o.props[35] ?? 1));
  const n = new Map(); for (const o of level.objects) for (const k of ["21", "22"]) { const c = +(o.props && o.props[k]); if (op.has(c)) n.set(c, (n.get(c) || 0) + 1); }
  return [...op].filter(([c, v]) => v <= MAX && n.get(c)).map(([ch, v]) => ({ ch, opacity: v, adds: v * v, objects: n.get(ch) }));
}
module.exports = { of, MAX };
if (require.main === module) {
  const io = require("./io.js"); let bad = 0;
  for (const f of process.argv.slice(2)) { const r = of(io.readGdlvl(f).level); bad += r.length;
    console.log(`${f.replace(/.*\//, "")}: ${r.length ? r.map(q => `DIM channel ${q.ch} at ${q.opacity} adds ${Math.round(q.adds * 100)}% (${q.objects} objects)`).join("; ") : "ok"}`); }
  process.exit(bad ? 1 : 0);
}
