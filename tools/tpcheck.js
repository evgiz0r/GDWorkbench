// node tools/tpcheck.js [<level.gdlvl> ...]   (no args: every .gdlvl under levels/)
// Teleport targets that GD may resolve differently from our sim. A 2902 teleport portal and a 3022 teleport trigger send the
// player to "the" object of their target group (key 51). Our sim (lib/physics.js tpTargets) takes the FIRST object of that
// group in file order; GD takes one of its own choosing. So a target group must hold exactly ONE object, or the sim and the
// game disagree on where the player lands. Found 2026-12-15: the prison v4 start teleport targeted group 2096, which the
// cell gate's 52 bars also used; the sim landed in the cell, GD on a gate bar ("starts at 6% and dies").
// Prints one line per problem (level, trigger x, group, how many objects); exit 1 if any.
"use strict";
const fs = require("fs"), path = require("path");
const { readGdlvl } = require("./io.js");
const TP = new Set([2902, 3022, 3027]);   // 3027 teleport orb too

function check(objects) {
  const byGroup = new Map();
  for (const o of objects) {
    if (TP.has(o.id)) continue;
    for (const g of String(o.props["57"] || "").split(".")) if (g) { const k = +g; byGroup.set(k, (byGroup.get(k) || 0) + 1); }
  }
  const out = [];
  for (const o of objects) {
    if (!TP.has(o.id)) continue;
    const g = +(o.props["51"] || 0); if (!g) continue;
    const n = byGroup.get(g) || 0;
    if (n !== 1) out.push({ id: o.id, x: o.x, y: o.y, group: g, objects: n });
  }
  return out;
}
// issues(objects): the same as lines (rules.js "teleport target", prisonv4's own check)
const issues = objects => check(objects).map(q => `${q.objects ? "SHARED" : "EMPTY"}: teleport ${q.id} at x ${Math.round(q.x)} aims at group ${q.group} (${q.objects} objects)`);
module.exports = { check, issues };

if (require.main === module) {
  let files = process.argv.slice(2);
  if (!files.length) {
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".gdlvl") ? [path.join(d, e.name)] : []);
    files = walk(path.join(__dirname, "..", "levels"));
  }
  let bad = 0;
  for (const f of files) {
    let probs;
    try { probs = check(readGdlvl(f).level.objects); } catch (e) { console.log(`SKIP ${path.basename(f)}: ${e.message}`); continue; }
    for (const p of probs) { bad++; console.log(`BAD ${path.relative(process.cwd(), f)}: ${p.id} at x ${p.x} y ${p.y} -> group ${p.group} holds ${p.objects} objects (needs exactly 1)`); }
  }
  console.log(bad ? `${bad} teleport target(s) GD may resolve differently` : `ok: ${files.length} level(s), every teleport target unique`);
  process.exit(bad ? 1 : 0);
}
