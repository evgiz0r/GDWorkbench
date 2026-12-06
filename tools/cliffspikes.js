// tools/cliffspikes.js -- spikes on the edge of a cliff or the end of a slope in ship / wave stretches
//   node tools/cliffspikes.js <spec.json> [--fix]     list them (--fix: take them out of the spec)
//
// Evgeni 2026-12-01 (ThroughHell v5.16): "there is like a mega impossible ship corridor. lets do so that in ship corridors , we
// dont have spikdes on the edge of a cliff ( if you slide the slope you done instantly die ). ... when we generate ship just
// without those on the edge of the cliff spikes ( in both directions )". A flyer slides along floors and roofs; a spike where
// the surface steps up or down (a block edge) or where a slope ends kills a slide on the spot, so in ship and wave sections no
// spike stands (floor) or hangs (roof) next to a step in its surface or a slope. Works on a typebuild spec (objects in grid
// cells, sectionsInfo with each section's mode and columns). rules.js "cliff spikes" runs check() on a level's spec.
const fs = require("fs");
const FLY = new Set(["ship", "wave"]);

function find(spec) {
  // a section's columns start at its join, which is still played in the mode before: the rule holds from the section's own
  // mode portal on (the cube / robot join jumps into that portal over a spike: Evgeni 2026-12-05, "Jump in (spike before portal)")
  const portalAt = s => { const cs = (spec.objects || []).filter(e => Array.isArray(e) && e[0] === s.mode + " portal" && e[1] >= s.from && e[1] < s.to).map(e => e[1]);
    return cs.length ? Math.min(...cs) : s.from; };
  const fly = (spec.sectionsInfo || []).filter(s => FLY.has(s.mode)).map(s => [portalAt(s), s.to, s.mode]);
  if (!fly.length) return [];
  const solid = new Set(), slope = new Set(), key = (c, r) => c + "," + r;
  for (const e of spec.objects || []) if (Array.isArray(e)) {
    if (e[0] === "block") solid.add(key(e[1], e[2]));
    else if (e[0] === "slope") { slope.add(key(e[1], e[2])); solid.add(key(e[1], e[2])); } }
  const out = [];
  (spec.objects || []).forEach((e, i) => {
    if (!Array.isArray(e) || e[0] !== "spike") return;
    const [, c, r, p] = e, sec = fly.find(([a, b]) => c >= a && c < b); if (!sec) return;
    const down = p && (+p.rot === 180 || p.flipY), sr = down ? r + 1 : r - 1;   // the row it stands on / hangs from
    const on = (cc, rr) => solid.has(key(cc, rr)) || rr < 0;   // row -1 = the ground
    if (!on(c, sr)) return;   // not on a surface (a lone spike in the air is another rule)
    const sl = [-2, -1, 0, 1, 2].some(dc => [sr, r].some(rr => slope.has(key(c + dc, rr))));
    const edge = [-1, 1].some(dc => !on(c + dc, sr) || solid.has(key(c + dc, r)));   // the surface ends or steps
    if (sl || edge) out.push({ i, c, r, mode: sec[2], roof: !!down, why: sl ? "slope end" : "cliff edge" });
  });
  return out;
}

function fix(spec) { const f = find(spec), drop = new Set(f.map(q => q.i)); spec.objects = spec.objects.filter((_, i) => !drop.has(i)); return f; }

if (require.main === module) {
  const a = process.argv.slice(2); if (!a.some(x => /\.json$/.test(x))) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const sf = a.find(x => /\.json$/.test(x)), spec = JSON.parse(fs.readFileSync(sf, "utf8")), f = a.includes("--fix") ? fix(spec) : find(spec);
  console.log(`${spec.name || sf}: ${f.length} spike(s) on a cliff edge / slope end in ship or wave` + (f.length ? ": " + f.slice(0, 12).map(q => `${q.mode} col ${q.c} row ${q.r}${q.roof ? " (roof)" : ""} ${q.why}`).join("; ") : ""));
  if (a.includes("--fix") && f.length) { fs.writeFileSync(sf, JSON.stringify(spec, null, 1) + "\n"); console.log(`   fixed ${f.length}: taken out of ${sf}`); }
}
module.exports = { find, fix };
