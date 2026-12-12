// tools/sealedhaz.js -- hazards sealed inside a structure, where no player can ever meet them.
// usage: node tools/sealedhaz.js [specs/NN.map.txt ...]   (no args: every specs/*.map.txt; one line per map, SEALED spots)
//        require("./sealedhaz.js").sealed(grid, H, W) -> pockets [{cells: [[c, r]...], haz: n}]; .fill(grid, H, W) fills them
//
// Evgeni 2026-12-12 on RainbowRoad v11 (a small framed box holding 4 saws and a hanging spike): "weird spikes inside nowhere".
// A hazard whose open cells (hazards, air, portals) are closed in by blocks on every side within 8 columns is a pocket the
// route can never enter: it only reads as a broken, decorative hazard. typebuild fills each such pocket with block (the
// player can't reach it, so the gameplay is the same) right after it fills slits. Map rows top to bottom, cell (c, r) =
// grid[H - 1 - r][c]; under row 0 is the ground, over the top row the open sky. Slopes count as open (a pocket opening
// through a slope's free half is never called sealed).
const fs = require("fs"), path = require("path");
const HAZ = "^imnvjqos", SOLID = "#D";

function sealed(g, H, W, win = 8) {
  const at = (c, r) => r < 0 ? "#" : r >= H || c < 0 || c >= W ? "." : (g[H - 1 - r][c] || "."), out = [], done = new Set();
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { if (!HAZ.includes(at(c, r)) || done.has(c + "," + r)) continue;
    const seen = new Set(), st = [[c, r]], cells = []; let esc = false;
    while (st.length) { const [a, b] = st.pop(), k = a + "," + b; if (seen.has(k)) continue; seen.add(k);
      if (b >= H || a < 0 || a >= W || Math.abs(a - c) > win) { esc = true; break; }
      if (SOLID.includes(at(a, b))) continue; cells.push([a, b]);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) st.push([a + dc, b + dr]); }
    if (esc) continue;
    cells.forEach(([a, b]) => done.add(a + "," + b));
    out.push({ cells, haz: cells.filter(([a, b]) => HAZ.includes(at(a, b))).length, c, r }); }
  return out;
}
// fill every sealed pocket with block; g = array of row arrays (mutated). Returns the hazards taken out.
function fill(g, H, W) { let n = 0; for (const p of sealed(g, H, W)) { n += p.haz; for (const [a, b] of p.cells) g[H - 1 - b][a] = "#"; } return n; }

if (require.main === module) {
  let files = process.argv.slice(2);
  if (!files.length) files = fs.readdirSync(path.join(__dirname, "..", "specs")).filter(f => f.endsWith(".map.txt")).map(f => path.join("specs", f));
  let tot = 0, lv = 0;
  for (const f of files) { const g = fs.readFileSync(f, "utf8").split(/\r?\n/).filter(Boolean).map(l => [...l]), H = g.length, W = Math.max(...g.map(l => l.length));
    const ps = sealed(g, H, W), n = ps.reduce((s, p) => s + p.haz, 0); tot += n; if (n) lv++;
    console.log(`${path.basename(f)}: ${n ? n + " sealed hazard(s) in " + ps.length + " pocket(s): " + ps.map(p => `SEALED col ${p.c} row ${p.r} (${p.haz})`).join(", ") : "ok"}`); }
  console.log(`${tot} sealed hazard(s) in ${lv} of ${files.length} maps`);
}
module.exports = { sealed, fill };
