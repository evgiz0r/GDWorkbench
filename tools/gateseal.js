// tools/gateseal.js -- mode portals the previous mode can fly past (over or under the portal, in its own column)
//   node tools/gateseal.js <spec.json> [--fix]     list open cells beside each mode portal (--fix: fill them with blocks)
//
// Evgeni 2026-12-01 (ThroughHell v5.17): "i think you can skip the robot with the wave its not blocked for somereason too".
// The wave came to the robot portal (3 rows tall) with 2 open rows over it, under the roof: flying there it stayed a wave
// through the whole robot section. A mode portal at a section change must be the only way on: in its column, every cell
// from the portal's box up to the roof over it and down to the floor under it is solid. Works on a typebuild spec (grid cells).
// rules.js "gate seal".
const fs = require("fs");
const MODE = /^(cube|ship|ball|ufo|wave|robot|spider|swing) portal$/;

function find(spec) {
  const solid = new Set(), key = (c, r) => c + "," + r;
  for (const e of spec.objects || []) if (Array.isArray(e) && (e[0] === "block" || e[0] === "slope" || e[0] === "spike")) solid.add(key(e[1], e[2]));
  const out = [];
  for (const e of spec.objects || []) {
    if (!Array.isArray(e) || !MODE.test(String(e[0]))) continue;
    const c = Math.round(e[1]), r = Math.round(e[2]), open = [];
    // the portal's own box: its cell moved by dy and grown by its scale (key 129). An anchored gate portal (typebuild: foot on
    // the step, x1.3, dy 43.5) reaches 2 rows higher than its cell says, and sealing from r + 2 put blocks INSIDE it (GDLM 101
    // regen, Evgeni 2026-12-02: "portal hidden with half block"; GENERATOR_ISSUES g039; rules.js "portal room" CROWDED)
    const o = e[3] || {}, sc = +((o.props || {})[129] || 1), cy = r * 30 + 15 + (o.dy || 0), h = 45 * sc;
    const top = Math.floor((cy + h - 1) / 30), bot = Math.floor((cy - h + 1) / 30);
    // up from the portal's top to the first solid (a roof) within 14 rows; none = an open sky, left as it is (the band's roof)
    for (const dir of [1, -1]) { const cells = [], from = dir > 0 ? top + 1 : bot - 1;
      for (let k = 0; k <= 12; k++) { const rr = from + dir * k; if (rr < 0) break; if (solid.has(key(c, rr))) { open.push(...cells); break; } cells.push(rr); } }
    if (open.length) out.push({ portal: e[0], c, r, rows: open.sort((a, b) => a - b) });
  }
  return out;
}

function fix(spec) { const f = find(spec); for (const q of f) for (const rr of q.rows) spec.objects.push(["block", q.c, rr]); return f; }

if (require.main === module) {
  const a = process.argv.slice(2); if (!a.some(x => /\.json$/.test(x))) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const sf = a.find(x => /\.json$/.test(x)), spec = JSON.parse(fs.readFileSync(sf, "utf8")), f = a.includes("--fix") ? fix(spec) : find(spec);
  console.log(`${spec.name || sf}: ${f.length} mode portal(s) you can fly past` + (f.length ? ": " + f.map(q => `${q.portal} col ${q.c} row ${q.r}, open rows ${q.rows.join(",")}`).join("; ") : ""));
  if (a.includes("--fix") && f.length) { fs.writeFileSync(sf, JSON.stringify(spec, null, 1) + "\n"); console.log(`   fixed ${f.length}: sealed in ${sf}`); }
}
module.exports = { find, fix };
