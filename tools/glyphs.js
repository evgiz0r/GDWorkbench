// Themed lettering built from GD shapes: words that read the same in GD and in the viewer, in a font that fits the level's
// theme (Evgeni 2026-12-15 on the prison code bubble: "the worst font ever ... the letters are cluttered ... we need to do things
// according to the theme"). GD's own text object (914) draws in GD's one big font and the viewer in a system font, small and
// crowded; these letters are thick bars (211 squares) on a 4 x 6 grid with chamfered round letters, so a word is a designed
// piece like any other deco. Any level can use it; the prison kit's speech bubbles and the code shout do.
//   text(x, y, str, o)  -> objects, centred on (x, y). o: h (letter height, units; 18), style, ch (colour channel), layer (24),
//                          z (25), wrap (characters a line), shadow (channel of a drop shadow, off by default), g (a group or a
//                          list), rot (deg), outline (channel of a dark rim round every stroke, off by default: crisp on
//                          any background), ow (the rim's width, share of the stroke; 0.45)
//   size(str, o)        -> {w, h, lines}
//   STYLES              -> clean (comic / speech lettering), stencil (sprayed through a stencil: prison, army, crates),
//                          block (heavy sign letters), thin (small print)
//   THEMES              -> per theme the style of its signs and of its speech (prison: stencil signs, clean speech)
// usage: node tools/glyphs.js [--chars]   (lists the styles and, with --chars, any character the font lacks)
// test: node tests/glyphs.js
(function (OUT) {
"use strict";
const o = (id, x, y, p, e) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) }, e || {});
const inG = (ob, g) => { const k = ob.props[57]; ob.props[57] = k ? k + "." + g : String(g); return ob; };
// 4 wide, 6 tall, y up; polylines split by ";". Round letters have 1-unit chamfers so they read round at any size.
const GLYPHS = {
  A: "0,0 0,4 2,6 4,4 4,0;0,3 4,3", B: "0,0 0,6 3,6 4,5 4,4 3,3 0,3;3,3 4,2 4,1 3,0 0,0", C: "4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1",
  D: "0,0 0,6 3,6 4,5 4,1 3,0 0,0", E: "4,6 0,6 0,0 4,0;0,3 3,3", F: "4,6 0,6 0,0;0,3 3,3", G: "4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,3 2,3",
  H: "0,0 0,6;4,0 4,6;0,3 4,3", I: "2,0 2,6;1,6 3,6;1,0 3,0", J: "4,6 4,1 3,0 1,0 0,1", K: "0,0 0,6;4,6 1,3 4,0;0,3 1,3", L: "0,6 0,0 4,0",
  M: "0,0 0,6 2,3.5 4,6 4,0", N: "0,0 0,6 4,0 4,6", O: "1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0", P: "0,0 0,6 3,6 4,5 4,4 3,3 0,3",
  Q: "1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0;2.5,1.5 4,-0.5", R: "0,0 0,6 3,6 4,5 4,4 3,3 0,3;2,3 4,0", S: "4,5 3,6 1,6 0,5 0,4 1,3 3,3 4,2 4,1 3,0 1,0 0,1",
  T: "0,6 4,6;2,6 2,0", U: "0,6 0,1 1,0 3,0 4,1 4,6", V: "0,6 2,0 4,6", W: "0,6 1,0 2,3 3,0 4,6", X: "0,0 4,6;0,6 4,0", Y: "0,6 2,3 4,6;2,3 2,0",
  Z: "0,6 4,6 0,0 4,0",
  0: "1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0;1.4,2 2.6,4", 1: "1,5 2,6 2,0;1,0 3,0", 2: "0,5 1,6 3,6 4,5 4,4 0,0 4,0", 3: "0,5 1,6 3,6 4,5 4,4 3,3 4,2 4,1 3,0 1,0 0,1;1.5,3 3,3",
  4: "3,0 3,6 0,2 4,2", 5: "4,6 0,6 0,3 3,3 4,2 4,1 3,0 0,0", 6: "4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2 3,3 0,3", 7: "0,6 4,6 1.5,0",
  8: "1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3 1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3", 9: "0,1 1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,4 1,3 4,3",
  "!": "2,6 2,2;2,0.6 2,0", "?": "0,5 1,6 3,6 4,5 4,4 2,2.5 2,1.8;2,0.6 2,0", ",": "2,0.6 1.3,-1", ".": "2,0.6 2,0", "'": "2,6 2,4.6",
  "-": "1,3 3,3", "+": "2,1 2,5;0,3 4,3", ":": "2,4.4 2,3.8;2,0.6 2,0", "/": "0,0 4,6", "%": "0,0 4,6;0,6 0.9,6 0.9,4.9 0,4.9 0,6;4,0 3.1,0 3.1,1.1 4,1.1 4,0", "#": "1,0 1,6;3,0 3,6;0,2 4,2;0,4 4,4", " ": "" };
// th: stroke thickness as a share of the height; gap: stencil bridges cut at every joint (share of th); adv: letter advance (h);
// line: line pitch (h)
// round: every joint and end is a disc (GD's still dot 1764, 8 units across) as wide as the stroke, so strokes meet smooth and
// end round (Evgeni 2026-12-19: the bars met in square, overlapping ends: "pretty rough to read ... not theme like")
const STYLES = { clean: { th: 0.16, gap: 0, adv: 0.92, line: 1.55, round: true }, stencil: { th: 0.2, gap: 0.6, adv: 0.98, line: 1.6, round: true },
  block: { th: 0.24, gap: 0, adv: 1.0, line: 1.6, round: true }, thin: { th: 0.11, gap: 0, adv: 0.85, line: 1.5, round: true },
  square: { th: 0.16, gap: 0, adv: 0.92, line: 1.55 } };
const DOT = 8;
const THEMES = { prison: { sign: "stencil", speech: "clean" }, default: { sign: "block", speech: "clean" } };
const linesOf = (str, wrap) => { const out = []; let line = ""; for (const w of String(str).toUpperCase().split(/\s+/).filter(Boolean)) {
  if (line && wrap && (line + " " + w).length > wrap) { out.push(line); line = w; } else line = line ? line + " " + w : w; } if (line) out.push(line); return out; };
function size(str, op = {}) { const st = STYLES[op.style] || STYLES.clean, h = op.h || 18, lines = linesOf(str, op.wrap || 0);
  const w = Math.max(0, ...lines.map(l => l.length)) * st.adv * h - (st.adv * h - h * 4 / 6), hh = (lines.length - 1) * st.line * h + h;
  return { w, h: hh, lines }; }
function text(x, y, str, op = {}) {
  const st = STYLES[op.style] || STYLES.clean, h = op.h || 18, u = h / 6, th = Math.max(2, st.th * h), L = op.layer == null ? 9 : op.layer, z = op.z == null ? 29 : op.z;
  const { w, h: hh, lines } = size(str, op), out = [], rot0 = (op.rot || 0) * Math.PI / 180, cs = Math.cos(rot0), sn = Math.sin(rot0);
  const put = (ax, ay) => [x + ax * cs - ay * sn, y + ax * sn + ay * cs];
  const groups = op.g == null ? [] : [].concat(op.g);
  const dot = (p, ch, zz, t) => { const ob = o(1764, p[0], p[1], { 21: ch, 24: L, 25: zz, 32: +(t / DOT).toFixed(3) }); for (const g of groups) inG(ob, g); out.push(ob); };
  let th0 = th;
  const bar = (p1, p2, ch, zz, trim1, trim2) => { const th = th0; let [x1, y1] = p1, [x2, y2] = p2; const L0 = Math.hypot(x2 - x1, y2 - y1); if (L0 < 0.01 && !(trim1 || trim2)) { /* a dot */ }
    const ux = L0 ? (x2 - x1) / L0 : 1, uy = L0 ? (y2 - y1) / L0 : 0;
    x1 += ux * trim1; y1 += uy * trim1; x2 -= ux * trim2; y2 -= uy * trim2;
    const len = Math.max(st.round ? 0.5 : th, Math.hypot(x2 - x1, y2 - y1) + (trim1 || trim2 || st.round ? 0 : th * 0.98)), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    const ob = o(211, (x1 + x2) / 2, (y1 + y2) / 2, { 21: ch, 24: L, 25: zz, 128: +(len / 30).toFixed(3), 129: +(th / 30).toFixed(3) }, { rot: +(-ang).toFixed(1) });
    for (const g of groups) inG(ob, g); out.push(ob); };
  const draw = (dx, dy, ch, zz, thk) => { th0 = thk || th; lines.forEach((line, li) => {
    const lw = line.length * st.adv * h - (st.adv * h - h * 4 / 6), lx0 = -lw / 2, ly0 = hh / 2 - li * st.line * h - h;
    [...line].forEach((c, ci) => { const def = GLYPHS[c]; if (!def) return; const ox = lx0 + ci * st.adv * h;
      for (const poly of def.split(";")) { const pts = poly.split(" ").map(q => q.split(",").map(Number));
        for (let k = 1; k < pts.length; k++) { const gap = st.gap * th, t1 = k > 1 ? gap / 2 : 0, t2 = k < pts.length - 1 ? gap / 2 : 0;
          bar(put(ox + pts[k - 1][0] * u + dx, ly0 + pts[k - 1][1] * u + dy), put(ox + pts[k][0] * u + dx, ly0 + pts[k][1] * u + dy), ch, zz, t1, t2); }
        if (st.round) pts.forEach((pt, k) => { if (st.gap && k > 0 && k < pts.length - 1) return; dot(put(ox + pt[0] * u + dx, ly0 + pt[1] * u + dy), ch, zz, th0); }); } }); }); };
  if (op.shadow != null) draw(th * 0.5, -th * 0.5, op.shadow, z - 2);
  if (op.outline != null) draw(0, 0, op.outline, z - 1, th * (1 + 2 * (op.ow == null ? 0.45 : op.ow)));
  draw(0, 0, op.ch == null ? 1011 : op.ch, z);
  return out;
}
const missing = () => { const need = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?,.'-+:/#"; return [...need].filter(c => GLYPHS[c] == null); };
const API = { text, size, STYLES, THEMES, GLYPHS, missing, styleFor: (theme, use) => ((THEMES[theme] || THEMES.default)[use]) || "clean" };
if (typeof module !== "undefined" && module.exports) module.exports = API; else OUT.GLYPHS = API;
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  for (const [k, s] of Object.entries(STYLES)) console.log(`${k}: stroke ${s.th}h, stencil gap ${s.gap}, "RUN FORWARD" = ${text(0, 0, "RUN FORWARD", { style: k }).length} objects`);
  if (process.argv.includes("--chars")) console.log("missing:", missing().join(" ") || "none");
}
})(typeof window !== "undefined" ? window : globalThis);
