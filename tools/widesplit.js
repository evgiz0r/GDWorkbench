// node tools/widesplit.js <level.gdlvl ...> [--fix] [--max 150]
// Wide plain squares GD stops drawing while they are still on screen (Evgeni 2026-12-15 on prison v4 in GD: "the deco starts
// cutting behind me, the structures lose their deco"). GD culls an object by its CENTRE's section, not its size, so a 211
// square stretched past ~150 units vanishes as soon as its centre leaves the drawn range: a wall band, a dado, a plate behind
// the player blinks out. The background art kit learnt it first (knowledge/checklist.md "No background piece wider than 150
// units ... GD culls by centre"); this is the same rule for every level, done by the writer.
//   check(level)  -> { wide: [...], fixed: n, skipped: n }  211 squares wider / taller than MAX after scale (32 x 128 / 129)
//   split(level)  cuts each into a grid of equal pieces <= MAX on a side, same layer / order / colour / groups / rotation, laid
//                 edge to edge along the square's own axes (rotated ones too). A square whose group a rotate (1346) or scale
//                 (2067) trigger targets is left whole (its pieces would turn / scale each about itself) and counted as skipped.
// tools/io.js writeGdlvl runs split() on every write (GDLM_WIDESPLIT=0 = off); rules.js "wide pieces" reports what is left.
//                 A square marked `whole` (key 61 = 99, an editor layer nobody uses: `props: { ...WHOLE }`) is left whole on purpose too:
//                 a sky as wide as the picture and more, whose centre is always in view. A mirror portal folds the picture narrow and
//                 shows what is beside it, and GD draws no piece whose own centre is out there (turning tower, 2026-12-27).
const MAX = 150, SQ = 211, WHOLE = { 61: "99" };
const meant = o => (o.props || {})[61] === "99";

function turners(level) {   // groups a rotate / scale trigger acts on
  const s = new Set();
  for (const o of level.objects) if (o.id === 1346 || o.id === 2067) { const p = o.props || {}; if (p[51]) s.add(+p[51]); }
  return s;
}
const groupsOf = o => String((o.props || {})[57] || "").split(".").filter(Boolean).map(Number);
const dims = o => { const p = o.props || {}, s = +(p[32] || 1); return { sx: s * +(p[128] || 1), sy: s * +(p[129] || 1), s }; };

function check(level, max = MAX) {
  const tg = turners(level), wide = [];
  let skipped = 0;
  for (const o of level.objects) { if (o.id !== SQ) continue; const { sx, sy } = dims(o);
    if (30 * Math.abs(sx) <= max + 0.5 && 30 * Math.abs(sy) <= max + 0.5) continue;
    const keep = meant(o) || groupsOf(o).some(g => tg.has(g)); if (keep) skipped++;
    wide.push({ x: Math.round(o.x), y: Math.round(o.y), w: Math.round(30 * sx), h: Math.round(30 * sy), keep }); }
  return { wide, skipped };
}

function split(level, max = +(process.env.GDLM_WIDESPLIT_MAX || MAX)) {
  const tg = turners(level), out = []; let fixed = 0, added = 0;
  for (const o of level.objects) {
    if (o.id !== SQ) { out.push(o); continue; }
    const { sx, sy, s } = dims(o), W = 30 * Math.abs(sx), H = 30 * Math.abs(sy);
    if ((W <= max + 0.5 && H <= max + 0.5) || meant(o) || groupsOf(o).some(g => tg.has(g))) { out.push(o); continue; }
    const nx = Math.max(1, Math.ceil(W / max - 0.003)), ny = Math.max(1, Math.ceil(H / max - 0.003)), pw = W / nx, ph = H / ny;
    const a = (o.rot || 0) * Math.PI / 180, ux = [Math.cos(a), -Math.sin(a)], uy = [Math.sin(a), Math.cos(a)];   // key 6 turns clockwise
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const lx = -W / 2 + pw * (i + 0.5), ly = -H / 2 + ph * (j + 0.5);
      const props = Object.assign({}, o.props); delete props[32];
      props[128] = String(+(Math.sign(sx) * pw / 30).toFixed(4)); props[129] = String(+(Math.sign(sy) * ph / 30).toFixed(4));
      out.push(Object.assign({}, o, { x: o.x + lx * ux[0] + ly * uy[0], y: o.y + lx * ux[1] + ly * uy[1], props }));
    }
    fixed++; added += nx * ny - 1;
  }
  level.objects = out;
  return { fixed, added };
}

module.exports = { check, split, MAX, WHOLE, meant };

if (require.main === module) {
  const io = require("./io.js"), files = process.argv.slice(2).filter(a => !a.startsWith("--")), fix = process.argv.includes("--fix");
  for (const f of files) { const L = io.readGdlvl(f), r = check(L.level);
    console.log(`${f}: ${r.wide.length} square(s) wider / taller than ${MAX} (GD culls them by their centre)${r.skipped ? `, ${r.skipped} in rotated / scaled groups (left whole)` : ""}`);
    if (fix && r.wide.length) { const s = split(L.level); io.writeGdlvl(f, L.record || L.rec, L.level); console.log(`  split ${s.fixed} into pieces (+${s.added} objects)`); } }
}
