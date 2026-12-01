// tools/patches.js -- what the post-build fixers bolted onto a level, per section ("patched blocks", aim ~0).
// Usage: node tools/patches.js <spec after.json> <spec before.json>   (two copies of one typebuild spec)
// Evgeni 2026-12-01: "these blocks patching something are really out of place, is it from patching? we need to just
// regenerate more instead of patching". typebuild --run counts what slidefix / lastfix / deadend / spikebase / portalflat /
// dropread add (blocks, slopes, hazards; taken out too) and the section each lands in; a section with patched blocks gets
// another seed (the reroll) and the build with fewer patches is kept. DESIGN_RULES.md "Regenerate, don't patch".
"use strict";
const SOLID = new Set(["block", "slope", "slab", "ledge"]), HAZ = new Set(["spike", "saw", "small saw"]);
const key = o => JSON.stringify(o);
function bag(objs) { const m = new Map(); for (const o of objs || []) if (Array.isArray(o)) m.set(key(o), (m.get(key(o)) || 0) + 1); return m; }
// objects in `after` and not in `before` (added), and the other way (removed), as a multiset
function diff(before, after) {
  const b = bag(before.objects), A = bag(after.objects), added = [], removed = [];
  for (const [k, n] of A) for (let i = 0; i < n - (b.get(k) || 0); i++) added.push(JSON.parse(k));
  for (const [k, n] of b) for (let i = 0; i < n - (A.get(k) || 0); i++) removed.push(JSON.parse(k));
  return { added, removed };
}
const kindOf = o => SOLID.has(o[0]) ? "blocks" : HAZ.has(o[0]) ? "hazards" : "other";
// the summary: counts, and per section (sectionsInfo from / to in columns) what landed there with its seed
function summary(before, after) {
  const { added, removed } = diff(before, after), info = after.sectionsInfo || before.sectionsInfo || [];
  const s = { blocks: 0, hazards: 0, other: 0, removed: removed.length, bySection: info.map((q, i) => ({ i, seed: q.seed, type: q.type, from: q.from, to: q.to, blocks: 0, hazards: 0 })) };
  for (const o of added) { const k = kindOf(o); s[k]++;
    const q = s.bySection.find(z => o[1] >= z.from && o[1] < z.to) || s.bySection[s.bySection.length - 1];
    if (q && k !== "other") q[k]++; }
  return s;
}
function line(s) {
  const where = s.bySection.filter(q => q.blocks || q.hazards).map(q => `s${q.i} ${q.type} seed ${q.seed}: ${q.blocks} block(s), ${q.hazards} hazard(s)`);
  return `patched blocks: ${s.blocks}, patched hazards: ${s.hazards}, taken out: ${s.removed}` + (where.length ? "  (" + where.join("; ") + ")" : "");
}
module.exports = { diff, summary, line, SOLID, HAZ };
if (require.main === module) {
  const fs = require("fs"), [a, b] = process.argv.slice(2);
  if (!a || !b) { console.log("usage: node tools/patches.js <spec after.json> <spec before.json>"); process.exit(1); }
  console.log(line(summary(JSON.parse(fs.readFileSync(b, "utf8")), JSON.parse(fs.readFileSync(a, "utf8")))));
}
