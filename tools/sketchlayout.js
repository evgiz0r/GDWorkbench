// Usage: node tools/sketchlayout.js <sketch.json | db doc .json> [--out sheet.png] [--strip 2400]
// A whole level drawn 1:1 on the sketch board (lib/sketchink.js readLayout) read into blocks, spikes and the path, drawn
// over his strokes in strips (his ink thin grey, blocks white, spikes red, path cyan, stamps labelled), so the reading can
// be checked against the drawing before a build. Prints what it read and what it left out (open lines, spikes on nothing).
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const I = require("../lib/sketchink.js");
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
if (!a[0]) { console.log("usage: node tools/sketchlayout.js <sketch.json> [--out sheet.png] [--strip 2400]"); process.exit(1); }
let sk = JSON.parse(fs.readFileSync(a[0], "utf8")); if (sk.data && sk.data.items) sk = sk.data;
const L = I.readLayout(sk), out = opt("--out") || "/tmp/sketchlayout.png", W = +(opt("--strip") || 2400), K = 0.5;
console.log(`blocks ${L.cells.length}, spikes ${L.spikes.length}, path ${L.path.length} points, stamps ${L.stamps.length}`);
for (const f of L.found) console.log(`  ${f.kind} at x ${Math.round(f.x)} (block ${(f.x / 30).toFixed(1)})`);
const xs = L.objects.map(o => o.x).concat(L.path.map(p => p[0])), x1 = Math.max(...xs) + 60;
const ys = L.objects.map(o => o.y).concat(L.path.map(p => p[1]), L.stamps.map(s => s.y));
const yLo = Math.min(...ys) - 60, yHi = Math.max(...ys) + 60, SH = (yHi - yLo) * K + 20, n = Math.ceil(x1 / W);
const strips = [];
for (let s = 0; s < n; s++) {
  const xa = s * W, X = x => ((x - xa) * K).toFixed(1), Y = y => ((yHi - y) * K + 10).toFixed(1), g = [];
  g.push(`<rect width="${W * K}" height="${SH}" fill="#14161c"/>`);
  for (let x = Math.ceil(xa / 300) * 300; x < xa + W; x += 300) g.push(`<line x1="${X(x)}" y1="0" x2="${X(x)}" y2="${SH}" stroke="#2a2d38"/><text x="${+X(x) + 2}" y="12" fill="#556" font-size="10">${x}</text>`);
  for (const o of L.objects) if (o.x > xa - 30 && o.x < xa + W + 30) {
    if (o.id === 1) g.push(`<rect x="${X(o.x - 15)}" y="${Y(o.y + 15)}" width="${15}" height="${15}" fill="#e8e8f0" stroke="#14161c" stroke-width="0.5"/>`);
    else { const up = !o.rot, b = up ? o.y - 15 : o.y + 15, t = up ? o.y + 15 : o.y - 15;
      g.push(`<polygon points="${X(o.x - 15)},${Y(b)} ${X(o.x + 15)},${Y(b)} ${X(o.x)},${Y(t)}" fill="#ff4a4a"/>`); } }
  for (const it of sk.items || []) if (it.k === "stroke" && it.pts && !it.path && it.pts.some(p => p[0] > xa - 50 && p[0] < xa + W + 50))
    g.push(`<polyline points="${it.pts.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}" fill="none" stroke="#8a8f9e" stroke-width="1" opacity="0.8"/>`);
  const pp = L.path.filter(p => p[0] > xa - 50 && p[0] < xa + W + 50);
  if (pp.length > 1) g.push(`<polyline points="${pp.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}" fill="none" stroke="#6ad1ff" stroke-width="1.5"/>`);
  for (const st of L.stamps) if (st.x > xa && st.x < xa + W) g.push(`<circle cx="${X(st.x)}" cy="${Y(st.y)}" r="6" fill="none" stroke="#ffd24a" stroke-width="1.5"/><text x="${+X(st.x) + 7}" y="${+Y(st.y) - 7}" fill="#ffd24a" font-size="9">${st.what}</text>`);
  strips.push(`<g transform="translate(0,${s * (SH + 6)})">${g.join("")}</g>`);
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * K}" height="${n * (SH + 6)}">${strips.join("")}</svg>`;
const tmp = out.replace(/\.png$/, "") + ".svg"; fs.writeFileSync(tmp, svg);
(async () => {   // Playwright's Chromium draws the SVG (ImageMagick here has no SVG delegate)
  const { chromium } = require("playwright"), br = await chromium.launch(), pg = await br.newPage({ viewport: { width: Math.ceil(W * K), height: 400 } });
  await pg.setContent(`<body style="margin:0;background:#000">${svg}</body>`); await pg.screenshot({ path: out, fullPage: true }); await br.close();
  console.log("sheet:", out);
})();
module.exports = { readLayout: I.readLayout };
