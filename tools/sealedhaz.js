// tools/sealedhaz.js -- hazards sealed inside a structure, where no player can ever meet them.
// usage: node tools/sealedhaz.js [specs/NN.map.txt ...]   (no args: every specs/*.map.txt; one line per map, SEALED spots)
//        require("./sealedhaz.js").sealed(grid, H, W) -> pockets [{cells: [[c, r]...], haz: n}]; .fill(grid, H, W) fills them
//        node tools/sealedhaz.js --built <spec.json> --route r.json [--write]   a BUILT level: every pocket its route's open space never
//        reaches is filled with blocks, what stood in it taken out (the full Hellgate 2026-12-23: 29 framed boxes with a spike in them)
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

// a built level (its objects and the path of its route): pockets of empty cells closed off from every cell the route's space reaches
function builtPockets(objs, route) {
  const K = (c, r) => c + "," + r, solid = new Set(), X = Math.ceil(route[route.length - 1].x / 30), D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], seen = new Set(), st = [];
  for (const q of objs) if (q.id === 1) solid.add(K(Math.floor(q.x / 30), Math.floor(q.y / 30)));
  const flood = (st, set, out) => { while (st.length) { const [c, r] = st.pop(); if (out) out.push([c, r]); for (const [a, b] of D4) { const x = c + a, y = r + b, k = K(x, y); if (x < 0 || x > X || y < 0 || y > 40 || set.has(k) || solid.has(k)) continue; set.add(k); st.push([x, y]); } } };
  for (const p of route) { const c = Math.floor(p.x / 30), r = Math.floor(p.y / 30), k = K(c, r); if (!seen.has(k)) { seen.add(k); st.push([c, r]); } }
  flood(st, seen); const out = [];
  for (let c = 0; c < X; c++) for (let r = 0; r <= 40; r++) { const k = K(c, r); if (solid.has(k) || seen.has(k)) continue; seen.add(k); const cells = []; flood([[c, r]], seen, cells); out.push(cells); }
  return out;
}
// the same, filled in a spec's rows: play pieces in a pocket go, a block in every cell; blocks a hair off the grid count as theirs -> hazards out
function fillBuilt(spec, objs, route) {
  const cells = new Set(builtPockets(objs, route).flat().map(q => q.join(","))); let n = 0;
  spec.objects = spec.objects.filter(r => { if (!Array.isArray(r) || r[0] === "pattern" || typeof r[1] !== "number" || !(r[0] === "spike" || r[0] === "slope" || r[0] === 1755 || /^(8|39|1705|1706|1707|103|216|217|218)$/.test(r[0]))) return true;
    const o = r[3] || {}; if (!cells.has(Math.floor(r[1] + 0.5 + (o.dx || 0) / 30) + "," + Math.floor(r[2] + 0.5 + (o.dy || 0) / 30))) return true; n++; return false; });
  for (const k of cells) spec.objects.push(["block", ...k.split(",").map(Number)]); return { cells: cells.size, out: n };
}

if (require.main === module && process.argv.includes("--built")) {
  const a = process.argv, arg = k => a[a.indexOf(k) + 1], { GD } = require("./io.js"), SW = require("./swapsection.js"), f = arg("--built"), L = SW.load(f, arg("--route")), spec = JSON.parse(fs.readFileSync(f, "utf8"));
  const r = fillBuilt(spec, L.objs, L.run.path), tmp = f.replace(/\.json$/, ".sealed.json"); fs.writeFileSync(tmp, JSON.stringify(spec)); const N = SW.load(tmp, arg("--route")); fs.unlinkSync(tmp);
  console.log(`${r.cells} cells of closed-off pockets filled, ${r.out} hazards out of them; the route ${N.run.done ? "clears" : "DIES at block " + (N.run.path[N.run.path.length - 1].x / 30).toFixed(1)}; left: ${builtPockets(N.objs, N.run.path).length}`);
  if (a.includes("--write") && N.run.done) fs.writeFileSync(f, JSON.stringify(spec));
} else if (require.main === module) {
  let files = process.argv.slice(2);
  if (!files.length) files = fs.readdirSync(path.join(__dirname, "..", "specs")).filter(f => f.endsWith(".map.txt")).map(f => path.join("specs", f));
  let tot = 0, lv = 0;
  for (const f of files) { const g = fs.readFileSync(f, "utf8").split(/\r?\n/).filter(Boolean).map(l => [...l]), H = g.length, W = Math.max(...g.map(l => l.length));
    const ps = sealed(g, H, W), n = ps.reduce((s, p) => s + p.haz, 0); tot += n; if (n) lv++;
    console.log(`${path.basename(f)}: ${n ? n + " sealed hazard(s) in " + ps.length + " pocket(s): " + ps.map(p => `SEALED col ${p.c} row ${p.r} (${p.haz})`).join(", ") : "ok"}`); }
  console.log(`${tot} sealed hazard(s) in ${lv} of ${files.length} maps`);
}
module.exports = { sealed, fill, builtPockets, fillBuilt };
