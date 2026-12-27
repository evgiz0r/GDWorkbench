// tools/gdsketch.js: every sketch draws, stays inside its window, and no idea or word comes twice before all are used.
//   node tests/gdsketch.js
const GS = require("../tools/gdsketch.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("FAIL " + m); } };
const pen = () => { const B = [], put = (xs, ys) => { for (const v of [...xs, ...ys]) if (!Number.isFinite(v)) throw new Error("not a number"); B.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); };
  return { B, rect: (a, b, c, d) => put([a, c], [b, d]), bar: (a, b, c, d) => put([a, c], [b, d]), disk: (x, y, w, h) => put([x - w / 2, x + w / 2], [y - h / 2, y + h / 2]), poly: p => put(p.map(q => q[0]), p.map(q => q[1])), tri: (a, b, y, h) => put([a, b], [y, y + h]) }; };
const inside = (B, x0, y0, x1, y1, m) => B.every(b => b[0] >= x0 - m && b[1] >= y0 - m && b[2] <= x1 + m && b[3] <= y1 + m);
for (const n of Object.keys(GS.GLYPHS)) { const b = pen(); GS.glyph(b, n, 100, 100, 20, "B2", 0, 1, {}); ok(b.B.length > 0, n + " draws nothing"); ok(inside(b.B, 80, 80, 120, 120, 8), n + " leaves its place"); }
for (const [w, h] of [[60, 60], [160, 80], [400, 90]]) { const book = GS.book(); for (let i = 0; i < GS.IDEAS.length; i++) { const b = pen(); book.scene(b, 0, 0, w, h, "B2", 0, 1); ok(b.B.length > 1, `scene ${i} at ${w} x ${h} is empty`); ok(inside(b.B, 0, 0, w, h, 6), `scene ${i} at ${w} x ${h} leaves its window`); } ok(book.used.size === GS.IDEAS.length, `an idea came twice: ${book.used.size} of ${GS.IDEAS.length}`); }
const book = GS.book(); ok(book.word(["A", "B"], () => true) === "A" && book.word(["A", "B"], () => true) === "B" && !book.word(["A", "B"], () => true), "a word came twice");
console.log(bad ? bad + " failed" : "gdsketch ok"); process.exit(bad ? 1 : 0);
