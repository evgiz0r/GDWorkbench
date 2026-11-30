// GDWorkbench logo concepts (Evgeni 2026-11-30: "lets think of a logo"). Original marks, no Geometry Dash / RobTop art.
// Each mark is SVG markup on a 64x64 grid using var(--i) (ink) and var(--a) (accent); the page sets them per tile.
// Usage: in the page (logo/page.html includes it) or node: require("./marks.js").MARKS -> [{id, name, idea, gd, svg}].
(function (root) {
  const I = 'var(--i)', A = 'var(--a)';
  const r = (x, y, w, h, f, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${rx ? ` rx="${rx}"` : ""}/>`;
  const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
  const star = (cx, cy, R, k) => { const q = R * (k || 0.28); return `M${cx} ${cy - R} Q${cx + q} ${cy - q} ${cx + R} ${cy} Q${cx + q} ${cy + q} ${cx} ${cy + R} Q${cx - q} ${cy + q} ${cx - R} ${cy} Q${cx - q} ${cy - q} ${cx} ${cy - R}Z`; };
  function blocks() {           // W and B from 5-row block patterns
    const W = ["10001", "10001", "10101", "10101", "01010"], B = ["1110", "1001", "1110", "1001", "1110"];
    const c = 5.2, g = 0.7, w0 = (10 * c), x0 = (64 - w0) / 2, y0 = (64 - 5 * c) / 2; let s = "";
    W.forEach((row, j) => [...row].forEach((v, i) => { if (v === "1") s += r((x0 + i * c).toFixed(2), (y0 + j * c).toFixed(2), c - g, c - g, I, 0.6); }));
    B.forEach((row, j) => [...row].forEach((v, i) => { if (v === "1") s += r((x0 + (6 + i) * c).toFixed(2), (y0 + j * c).toFixed(2), c - g, c - g, A, 0.6); }));
    return s;
  }
  function stack() {            // beat stack: columns of blocks like a level meter
    const H = [2, 4, 3, 5, 3], b = 8.2, gap = 1.6; let s = "";
    H.forEach((h, i) => { for (let k = 0; k < h; k++) { const top = k === h - 1 && h === 5; s += r(7 + i * (b + 1.9), (57 - (k + 1) * b - k * gap + gap).toFixed(1), b, b, top ? A : I, 1.2); } });
    return s;
  }
  function cube() {             // isometric cube: lit top, solid left, the right face still a grid (being built)
    const T = [32, 7], UR = [53.6, 19.5], LR = [53.6, 44.5], Bt = [32, 57], LL = [10.4, 44.5], UL = [10.4, 19.5], C = [32, 32];
    const pt = a => a.join(" "), poly = (ps, f) => `<path d="M${ps.map(pt).join(" L")}Z" fill="${f}"/>`;
    let s = poly([T, UR, C, UL], A) + poly([UL, C, Bt, LL], I);
    const L = (a, b) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${I}" stroke-width="2.4" stroke-linecap="round"/>`;
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    s += L(C, UR) + L(UR, LR) + L(LR, Bt);
    for (const t of [1 / 3, 2 / 3]) { s += L(lerp(C, UR, t), lerp(Bt, LR, t)); s += L(lerp(C, Bt, t), lerp(UR, LR, t)); }
    return s;
  }
  const MARKS = [
    { id: "bench", name: "Bench", idea: "A workbench with a spike and a block on it: the level pieces being built.",
      gd: "Yes, easily: 5 blocks/slabs and 1 spike, about 7 objects.", svg: () =>
        r(7, 36, 50, 7, I, 1.5) + r(11, 43, 6, 15, I) + r(47, 43, 6, 15, I) + r(17, 50, 30, 3, I) + p("M12 36 L23 14 L34 36Z", A) + r(39, 24.5, 11, 11, I, 1.2) },
    { id: "blocks", name: "Block letters", idea: "W and B laid out of square blocks, like a level drawn on its grid.",
      gd: "Yes, the easiest: one block per square, about 30 blocks; each letter can light up on the beat.", svg: blocks },
    { id: "jump", name: "Planned jump", idea: "A cube, a spike and the dotted path over it to a ghost landing: the route is planned before it is played.",
      gd: "Yes: blocks, a spike, small dots for the arc and an outline cube, about 15 objects.", svg: () =>
        r(5, 50, 54, 4, I, 1) + r(7, 39, 11, 11, I, 1) + p("M27 50 L33 38 L39 50Z", I) +
        `<path d="M12.5 39 Q33 6 52.5 39" fill="none" stroke="${A}" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="0.1 6.2"/>` +
        `<rect x="48" y="40" width="9.5" height="9.5" rx="1" fill="none" stroke="${A}" stroke-width="2.4"/>` },
    { id: "stack", name: "Beat stack", idea: "Columns of blocks like a level meter: levels built on the music's beat. The loudest block lit.",
      gd: "Yes: 17 square blocks; in a level they can bounce to the song with move or scale triggers.", svg: stack },
    { id: "cube", name: "Build cube", idea: "A cube half made: lit top, solid side, the other side still a grid. Generated, then built.",
      gd: "Partly: the faces need slanted triangle pieces (svg2gd, about 20 objects); the grid side is thin slabs.", svg: cube },
    { id: "pencil", name: "Pencil spike", idea: "A pencil that has just drawn a spike on a line: design by hand, with tools.",
      gd: "Yes: a spike, a slab and a pencil from 3 turned pieces, about 6 objects.", svg: () =>
        r(5, 51, 38, 3.5, I, 1) + p("M8 51 L22.5 22 L37 51Z", A) +
        `<g transform="translate(40.5 49.5) rotate(-48)">${p("M0 0 L9 -4.6 L9 4.6Z", I)}${r(10.3, -4.6, 13, 9.2, I, 1)}${r(24.6, -4.6, 4.6, 9.2, A, 1.4)}</g>` },
    { id: "brackets", name: "Code cube", idea: "A spinning cube between code brackets: a game level that is written as code.",
      gd: "Yes: slab brackets and one block; a rotate trigger can spin the cube.", svg: () =>
        `<path d="M20 11 H10 V53 H20" fill="none" stroke="${I}" stroke-width="5.5" stroke-linejoin="round"/>` +
        `<path d="M44 11 H54 V53 H44" fill="none" stroke="${I}" stroke-width="5.5" stroke-linejoin="round"/>` +
        `<rect x="23.5" y="23.5" width="17" height="17" rx="2" fill="${A}" transform="rotate(20 32 32)"/>` },
    { id: "spark", name: "Spark spike", idea: "A spike with a smaller spike inside and a spark beside its tip, the same spark as the wand in the end signature.",
      gd: "Yes: two triangles (svg2gd) and a 4-point star; the spark can glow and swell.", svg: () =>
        p("M9 56 L32 17 L55 56Z", I) + p("M21 49.5 L32 30.5 L43 49.5Z", A) + p(star(48.5, 13, 6.5), A) },
  ];
  MARKS.forEach(m => { m.markup = typeof m.svg === "function" ? m.svg() : m.svg; });
  if (typeof module !== "undefined") module.exports = { MARKS }; else root.LOGO_MARKS = MARKS;
})(this);
