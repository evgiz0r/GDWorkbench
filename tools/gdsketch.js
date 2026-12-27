// tools/gdsketch.js -- small sketches of Geometry Dash itself, drawn from flat shapes: single things (a block, an orb, a portal, a ship ...) and whole
// little levels, each with an idea of its own. For any level that shows levels: windows, thumbnails, screens (Evgeni 2026-12-27 on Clean Slate: "let's
// think of those as like GD levels, and inside we'll do some small sketch of GD ... so it looks like not just random desktop, but an actual idea that you
// had", "we have ability to do unique stuff, so let's just not repeat even like twice in a row").
//   const S = book();                         one book per level: what it has given out it does not give again (it throws when it runs dry)
//   S.scene(b, x0, y0, x1, y1, z, zo, g, o)   the unused idea that fits the box best, drawn into it; o.sky / o.tone: colours, else a palette of its own
//   S.word(list, fits)                        the first unused string of `list` for which fits(string) is true, else null
//   glyph(b, kind, x, y, r, z, zo, g, o)      one thing, r = half its size; o.c its colour, o.mono + o.opacity: one quiet colour, for a background
// b = the brush: { rect(x0, y0, x1, y1, col, z, zo, g, q), bar(xa, ya, xb, yb, w, col, ...), disk(x, y, w, h, col, ...), poly([[x, y] ...], col, ...) }
// In a scene nothing is drawn in a level's killing colour unless the caller's palette does so. Test: node tests/gdsketch.js
"use strict";
const INK = "#10131f", LIT = "#ffffff";
// one thing in the square -1..1: [shape, numbers ..., role]; f = its own colour, d = dark, l = light. A mono glyph draws only the f parts
const GLYPHS = {
  block: [["r", -1, -1, 1, 1, "d"], ["r", -0.86, -0.86, 0.86, -0.5, "f"], ["r", -0.86, 0.5, 0.86, 0.86, "f"], ["r", -0.86, -0.5, -0.5, 0.5, "f"], ["r", 0.5, -0.5, 0.86, 0.5, "f"], ["r", -0.3, -0.3, 0.3, 0.3, "l"]],
  spike: [["p", [-1, -1], [0, 1], [1, -1], "d"], ["p", [-0.72, -0.84], [0, 0.66], [0.72, -0.84], "f"], ["p", [-0.3, -0.7], [0, 0], [0.3, -0.7], "l"]],
  orb: [["o", 0, 0, 1, "f"], ["o", 0, 0, 0.72, "d"], ["o", 0, 0, 0.5, "l"]],
  portal: [["b", -0.1, -1, -0.62, -0.5, 0.3, "f"], ["b", -0.62, -0.5, -0.62, 0.5, 0.3, "f"], ["b", -0.62, 0.5, -0.1, 1, 0.3, "f"], ["b", 0.35, -0.8, 0.0, -0.4, 0.18, "l"], ["b", 0.0, -0.4, 0.0, 0.4, 0.18, "l"], ["b", 0.0, 0.4, 0.35, 0.8, 0.18, "l"]],
  saw: [["b", -1, 0, 1, 0, 0.42, "f"], ["b", 0, -1, 0, 1, 0.42, "f"], ["b", -0.7, -0.7, 0.7, 0.7, 0.42, "f"], ["b", -0.7, 0.7, 0.7, -0.7, 0.42, "f"], ["o", 0, 0, 0.62, "d"], ["o", 0, 0, 0.24, "l"]],
  slope: [["p", [-1, -1], [1, 1], [1, -1], "d"], ["p", [-0.6, -0.84], [0.84, 0.6], [0.84, -0.84], "f"]],
  coin: [["o", 0, 0, 1, "f"], ["o", 0, 0, 0.74, "d"], ["r", -0.16, -0.5, 0.16, 0.5, "l"]],
  pad: [["r", -1, -0.6, 1, -0.2, "d"], ["r", -0.8, -0.2, 0.8, 0.1, "f"], ["b", -0.4, 0.4, -0.4, 0.8, 0.16, "l"], ["b", 0.4, 0.4, 0.4, 0.8, 0.16, "l"]],
  cube: [["r", -0.9, -0.9, 0.9, 0.9, "d"], ["r", -0.74, -0.74, 0.74, 0.74, "f"], ["r", -0.5, 0.05, -0.14, 0.42, "d"], ["r", 0.14, 0.05, 0.5, 0.42, "d"], ["r", -0.5, -0.46, 0.5, -0.22, "d"]],
  ship: [["p", [-1, 0.1], [1, 0.1], [0.4, -0.6], [-0.7, -0.6], "f"], ["r", -0.4, 0.1, 0.24, 0.66, "l"], ["b", -1, 0.1, -1, 0.6, 0.2, "f"]],
  ball: [["o", 0, 0, 1, "d"], ["o", 0, 0, 0.84, "f"], ["b", -0.5, -0.5, 0.5, 0.5, 0.26, "d"], ["b", -0.5, 0.5, 0.5, -0.5, 0.26, "d"]],
  ufo: [["p", [-1, -0.1], [-0.4, 0.25], [0.4, 0.25], [1, -0.1], [0.4, -0.45], [-0.4, -0.45], "f"], ["r", -0.36, 0.25, 0.36, 0.7, "l"]],
  wave: [["b", -1, -0.6, -0.4, 0.6, 0.26, "f"], ["b", -0.4, 0.6, 0.2, -0.6, 0.26, "f"], ["p", [0.1, -0.5], [1, 0.8], [0.72, -0.2], "l"]],
  robot: [["r", -0.6, 0, 0.6, 1, "d"], ["r", -0.44, 0.16, 0.44, 0.84, "f"], ["r", -0.1, 0.4, 0.34, 0.66, "l"], ["b", -0.4, 0, -0.7, -0.9, 0.24, "f"], ["b", 0.4, 0, 0.7, -0.9, 0.24, "f"]],
  spider: [["o", 0, 0.15, 0.55, "f"], ["b", -0.3, 0.2, -1, 0.5, 0.16, "f"], ["b", -1, 0.5, -1, -0.8, 0.16, "f"], ["b", 0.3, 0.2, 1, 0.5, 0.16, "f"], ["b", 1, 0.5, 1, -0.8, 0.16, "f"], ["r", -0.2, 0.1, 0.2, 0.35, "l"]],
  swing: [["b", -0.9, 0, 0.9, 0, 0.3, "f"], ["b", -0.5, 0, -0.5, 0.9, 0.18, "f"], ["b", 0.5, 0, 0.5, 0.9, 0.18, "f"], ["b", -0.9, 0.9, 0.9, 0.9, 0.16, "l"], ["r", -0.3, -0.7, 0.3, -0.15, "f"]],
  slab: [["r", -1, 0, 1, 0.7, "d"], ["r", -0.86, 0.14, 0.86, 0.56, "f"]], arrow: [["b", -0.9, 0, 0.5, 0, 0.36, "f"], ["p", [0.2, -0.8], [0.2, 0.8], [1, 0], "f"]],
  key: [["o", -0.5, 0, 0.45, "f"], ["o", -0.5, 0, 0.18, "d"], ["b", -0.1, 0, 1, 0, 0.24, "f"], ["b", 0.7, 0, 0.7, -0.5, 0.2, "f"], ["b", 0.95, 0, 0.95, -0.4, 0.16, "f"]], star: [["p", [-0.6, -0.95], [0, 1], [0.6, -0.95], [0, -0.45], "f"], ["p", [-1, 0.3], [1, 0.3], [0, -0.5], "f"]],
  heart: [["o", -0.42, 0.3, 0.55, "f"], ["o", 0.42, 0.3, 0.55, "f"], ["p", [-0.93, 0.1], [0.93, 0.1], [0, -1], "f"]], thumb: [["r", -0.3, -0.8, 0.8, 0.2, "f"], ["p", [-0.1, 0.1], [0.5, 0.1], [0.3, 1], [-0.02, 1], "f"], ["r", -0.95, -0.8, -0.45, 0.2, "f"]],
  gem: [["p", [-1, 0.3], [-0.5, 0.85], [0.5, 0.85], [1, 0.3], [0, -1], "f"], ["p", [-0.4, 0.3], [0.4, 0.3], [0, -0.6], "l"]], flag: [["b", -0.6, -1, -0.6, 1, 0.2, "f"], ["p", [-0.5, 1], [0.9, 0.55], [-0.5, 0.1], "f"]],
};
function glyph(b, kind, x, y, r, z, zo, g, o = {}) {
  const G = GLYPHS[kind]; if (!G) throw new Error("gdsketch: no glyph " + kind); const col = { f: o.c || "#7ea6ff", d: o.dark || INK, l: o.light || LIT }, q = o.opacity != null ? { opacity: o.opacity } : o.q;
  G.forEach((s, i) => { const role = s[s.length - 1]; if (o.mono && role !== "f") return; const c = col[role], n = s.slice(1, -1), Z = zo + (role === "f" ? 1 : role === "l" ? 3 : i ? 2 : 0);   // (dark first = its rim, dark later = a hole in it)
    if (s[0] === "r") b.rect(x + n[0] * r, y + n[1] * r, x + n[2] * r, y + n[3] * r, c, z, Z, g, q); else if (s[0] === "b") b.bar(x + n[0] * r, y + n[1] * r, x + n[2] * r, y + n[3] * r, n[4] * r, c, z, Z, g, q); else if (s[0] === "o") b.disk(x + n[0] * r, y + n[1] * r, n[2] * r * 2, n[2] * r * 2, c, z, Z, g, null, q); else b.poly(n.map(p => [x + p[0] * r, y + p[1] * r]), c, z, Z, g, q); });
}

// the ideas: rows from top to bottom. # block  = slab  ^ v spikes  / \ slopes  o O yellow and blue orb  | portal  * saw  $ coin  _ pad  @ ball  C cube
// S ship  U ufo  R robot  X spider  W the wave's icon  : a trail of dots  ~ a wavy beam. The bottom row stands on the ground when `floor` is not false
const IDEAS = [
  ["one block", ["     ", "  C  ", "     ", "  #  "]], ["triple", ["   C    ", "  : :   ", " :   :  ", "  ^^^   "]], ["portal room", ["       ", " |   | ", "C|:::| ", "       "]], ["ship cave", ["vv#vvv##v", "  : :    ", "S:   : : ", "     :   ", "^^##^^^#^"]],
  ["orb ladder", ["      #", "    o  ", "  o    ", "C     ^", "##^^^^^"]], ["wave tube", ["#\\   /###", "##\\ /::##", "W: : #  \\", " : ::#   ", "###\\ /###"]], ["ball drop", ["#######", "  :   @", " :  :  ", ":    : ", "####^^#"]], ["the stairs", ["      C", "     ##", "   ####", " ######"]],
  ["saw corridor", ["#*##*##", "       ", "C::::: ", "  *  * ", "#######"]], ["coin route", ["   $   ", "  : :  ", " # # # ", "C  ^  #", "#######"]], ["upside down", ["##### ##", "  C  v  ", "        ", "^^^^^^^^"]], ["pad bounce", ["    :   ", "   : :  ", "  :   : ", " _     #", "###^^^##"]],
  ["dual", ["vv  vv  v", "  C::::  ", "=========", "  C::::  ", "^^  ^^  ^"]], ["spider web", ["###  ###", " :X  :  ", " :   :  ", " :   :  ", "##  ####"]], ["robot jump", ["      ##", "  : :   ", " :   :  ", "R     ##", "##^^^^##"]], ["ufo hop", ["#  ##  #", "#  #   #", " U:  :: ", "  #  #  ", "# #  # #"]],
  ["slopes", ["     C  ", "   /\\   ", "  /##\\  ", "_/####\\^"]], ["tower", [" ##  # ", " #  C# ", " # ### ", " #   # ", " ### # ", " #C    "]], ["blue orb", ["###  ##", "  :  : ", " :O :  ", "C   :  ", "##^^###"]], ["mini gap", ["####", "#   ", "  C:", "#   ", "####"]],
  ["the pit", ["C      ", "##   ##", "##   ##", "##^^^##"]], ["pillars", ["# # # #", "# #   #", "S : : :", "  # # #", "# # # #"]], ["maze", ["#######", "C   # #", "### # #", "#     |", "#######"]], ["dash line", ["       ", "o::::::", "   v   ", "C ^^^ #", "##   ##"]],
  ["snake", ["  ####  ", ":::  :::", "  #  #  ", "  :::   ", "########"]], ["islands", ["   C    ", "  ==    ", "      ==", " ==     ", "^^^^^^^^"]], ["pyramid", ["   $   ", "   #   ", "  ###  ", " ##### ", "#######"]], ["gate row", [" |  |  | ", " |  |  | ", "C|::|::| ", "#########"]],
  ["teeth", ["vvvvvv", "      ", "W: : :", "  :   ", "^^^^^^"]], ["swing by", ["#     #", " @     ", "  : :  ", "   :  #", "#     #"]], ["one spike", ["    ", "C   ", "   ^", "####"]], ["the wall", ["    ##", "  o ##", "C   ##", "### ##"]],
  ["key room", ["#####", "#$  |", "# # #", "C # #", "#####"]], ["rain", ["* * * *", "       ", " * * * ", "       ", "R    ^^"]], ["bridge", ["       ", "C::::: ", "=======", "/     \\", "^^^^^^^"]], ["squeeze", ["######", "\\  /##", " S::::", "/  \\##", "######"]],
  ["two ways", ["  ::: |", " :###: ", "S ###  ", " :###: ", "  ::: |"]], ["lift", ["   ###", " C    ", " =  ##", " :  ##", " _  ##"]], ["big saw", ["    ", " ** ", "C** ", "####"]], ["ending", ["     |", "    #|", "C  ##|", "######"]],
  ["hang on", ["#######", "# v v #", "       ", "X:    :", "###  ##"]], ["flat", ["        ", "        ", "C      |", "########"]], ["zigzag", [" :   :  ", ": : : : ", "   :   W", "########"]], ["staircase down", ["C      ", "##     ", "####   ", "######^"]],
];
const PALS = [["#8fd0ff", "#1f3f7a", "#2f6fd0"], ["#ffd9a0", "#6b3a1a", "#c0702c"], ["#c9f0d0", "#1c5a40", "#2f9d6b"], ["#e2cffa", "#43246e", "#7d4fc4"], ["#ffe9a8", "#5b4a12", "#b58f1f"], ["#bff3f0", "#114d55", "#1f94a0"], ["#d6dcec", "#2b3350", "#5b6a94"], ["#1d2440", "#0c0f1e", "#5f7be0"], ["#f6d5e6", "#4d2a52", "#9a5aa8"], ["#203a34", "#0a1714", "#49c08a"], ["#dfe8b8", "#38501c", "#7ba23a"], ["#33234f", "#160d26", "#b48cff"]];
const KIND = { "#": "block", "=": "slab", "^": "spike", "/": "slope", o: "orb", O: "orb", "|": "portal", "*": "saw", $: "coin", _: "pad", "@": "ball", C: "cube", S: "ship", U: "ufo", R: "robot", X: "spider", W: "wave" };
const HUE = { o: "#ffd23f", O: "#4fb4ff", "|": "#46e07f", $: "#ffcf4a", _: "#ffd23f", C: "#a5ff3d", S: "#a5ff3d", U: "#a5ff3d", R: "#a5ff3d", X: "#a5ff3d", W: "#a5ff3d", "@": "#a5ff3d" };
function draw(b, map, x0, y0, x1, y1, z, zo, g, o = {}) {
  const [sky, ink, mid] = o.pal, rows = map.length, cols = Math.max(...map.map(r => r.length)), c = Math.min((x1 - x0) / cols, (y1 - y0) / rows), w = c * cols, ox = (x0 + x1 - w) / 2, top = y0 + c * rows; b.rect(x0, y0, x1, y1, sky, z, zo, g);
  // the ground row runs on to both sides; blocks of one row that touch are one piece with its own light edge
  map.forEach((r, j) => { const y = top - (j + 0.5) * c; for (let i = 0; i < cols; i++) { const ch = r[i] || " ", x = ox + (i + 0.5) * c; if (ch === " ") continue;
    if (ch === "#") { let n = 1; while (r[i + n] === "#") n++; const l = i === 0 ? x0 : x - c / 2, e = i + n === cols ? x1 : x - c / 2 + n * c, open = (map[j - 1] || "").slice(i, i + n).trim().replace(/[^#]/g, "") === ""; b.rect(l, y - c / 2, e, y + c / 2 + 0.3, ink, z, zo + 1, g); if (open && j) b.rect(l, y + c * 0.26, e, y + c / 2, mid, z, zo + 2, g); else if (!j) b.rect(l, y - c / 2, e, y - c * 0.26, mid, z, zo + 2, g); i += n - 1; continue; }
    if (ch === ":") { b.rect(x - c * 0.14, y - c * 0.14, x + c * 0.14, y + c * 0.14, o.trail || LIT, z, zo + 2, g); continue; }
    if (ch === "^" || ch === "v") { const d = ch === "^" ? 1 : -1; b.poly([[x - c * 0.46, y - d * c / 2], [x, y + d * c * 0.42], [x + c * 0.46, y - d * c / 2]], mid, z, zo + 2, g); continue; }
    if (ch === "/" || ch === "\\") { const s = ch === "/" ? 1 : -1; b.poly([[x - s * c / 2, y - c / 2], [x + s * c / 2, y + c / 2], [x + s * c / 2, y - c / 2]], ink, z, zo + 1, g); continue; }
    glyph(b, KIND[ch], x, y, c * (ch === "|" ? 0.6 : ch === "=" ? 0.5 : 0.44), z, zo + 3, g, { c: HUE[ch] || mid, dark: ink }); } });
}
function book() {
  const used = new Set(), words = new Set(); let turn = 0;
  return { used, words,
    scene(b, x0, y0, x1, y1, z, zo, g, o = {}) { const a = (x1 - x0) / (y1 - y0), fit = q => Math.abs(Math.log(Math.max(...q[1].map(r => r.length)) / q[1].length / a)), free = IDEAS.filter(q => !used.has(q[0])); if (!free.length) throw new Error("gdsketch: every idea is used"); const q = o.idea ? free.find(v => v[0] === o.idea) : free.sort((u, v) => fit(u) - fit(v))[0]; if (!q) throw new Error("gdsketch: " + o.idea + " is used"); used.add(q[0]); draw(b, q[1], x0, y0, x1, y1, z, zo, g, { ...o, pal: o.pal || PALS[turn++ % PALS.length] }); return q[0]; },
    word(list, fits = () => true) { const w = list.find(v => !words.has(v) && fits(v)); if (w == null) return null; words.add(w); return w; } };
}
module.exports = { glyph, draw, book, GLYPHS, IDEAS, PALS };
if (require.main === module) console.log(IDEAS.length + " ideas: " + IDEAS.map(q => q[0]).join(", ") + "\n" + Object.keys(GLYPHS).length + " things: " + Object.keys(GLYPHS).join(", "));
