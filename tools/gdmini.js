// tools/gdmini.js -- small Geometry Dash levels that PLAY: a sketch (tools/gdsketch.js) with a little player in it who runs its route, jump by jump, with the
// route and the clicks marked, in every game mode, and who dies where the level is unfair. For windows, thumbnails and screens inside a level (Evgeni
// 2027-01-02 on Clean Slate: "i want the gameplay on those untitled snapshots to actually play, maybe even to mark the route ... and even not to have only the cube").
//   const m = MINIS["spider"]; const q = place(D, m, x0, y0, x1, y1, z, zo, g, { pal }); run(D, m, q, t0, t1, g)    it plays from level time t0 to t1
// D = the brush of a look file (tools/desktoplook.js): gdsketch's rect / bar / disk / poly, and k.group, k.hidden, al, mv, spin, shrink, hub, X, sgn.
// A route: "C0,3 >2 j5,3 x". Places are column,row from the top left (whole number = middle of a cell). The first token is the mode and where it starts
// (C cube S ship @ ball U ufo W wave R robot X spider G swing); then  >x run  jx,y[@apex] jump  fx,y fall or flip  /x,y straight  ~x,y soft
// |x,y at once (spider)  tx,y jump cut (a bug)  =M change of mode  .n wait  $ take the next coin  x dies there.  Several routes = attempts, one after the other.
// In a finished level of any kind, no look file needed: node tools/gdmini.js add <level.gdlvl> --name spider --box x0,y0,x1,y1 --out <new.gdlvl> [--t from,to]
// (or into(file, R, list)); node tools/gdmini.js list = all of them. It starts a moment before the player is there.
// Everything is one speed in columns. Test: node tests/gdmini.js (no route goes through what it should not).
"use strict";
const GS = require("./gdsketch.js");
const M = (title, rows, run, o = {}) => ({ title, rows, run: [].concat(run), ...o }), two = (a, n) => Array(n).fill(a).join("");
const MINIS = {
  // the desktop: levels somebody is making
  "first draft": M("FIRST DRAFT", ["         #####################", "             v                ", "        I       I      I     |", "    ^      ^            ^   ^ ", "##############################"], "C0,3 >2.8 j5.4,3 >8 =S ~11,1.6 ~13.4,2.8 ~16,2 =@ f17,3 >18 f19.2,1 >20 f21.2,3 >22.2 =W /24,1.3 /25.6,2.8 /27.2,1.3 /28.6,2.3", { pad: 14 }),
  "big bounce": M("BIG BOUNCE", ["        ", "        ", "        ", "  _   ##", "###^^^##"], "C0,3 >1.9 j6.3,2@0 >7.5"),
  teeth: M("TEETH", ["vvvvvv", "      ", "      ", "      ", "^^^^^^"], "W0,2 /0.9,1.1 /2.7,2.9 /4.5,1.1 /5.6,2.2"),
  "triple spike": M("TRIPLE SPIKE", ["               ", "               ", "      ^^^      ", "###############"], ["C2,2 >4 j8.1,2@0.4 x", "C0,2 >4.8 j9.6,2@0 >14"]),
  "3 portals": M("3 PORTALS", ["##########", "          ", "  I  I  I ", "          ", "##########"], "C0,3 >2 =S ~3.6,1.3 ~5,2.3 =@ f5.8,3 >6.3 f7.2,1 >8 =W /9.4,2.6"),
  spider: M("SPIDER", ["  #####  ", "         ", "    #    ", "         ", "###^^^###"], "X0,3 >2.2 |2.2,1 >6.3 |6.3,3 >8.5"),
  "upside down": M("UPSIDE DOWN", ["    ###############     ", "          v             ", "   I               I    ", "                     ^  ", "######^^^^^^^^^^^^######"], "C0,3 >3 f4.6,1 >8.4 j11.8,1@2.9 >15 j17.5,1@2.4 >19 =U f19.8,2.6 j21.4,2.2@0.9 j23.5,2.6@0.9"),
  // the pop-ups: what is wrong with them can be seen
  gap: M("GAP", ["###   ", "##    ", "      ", "##    ", "###   "], "S0,2 >2.2 ~4,0.7 ~5.5,2"),
  bugged: M("BUGGED", ["## ##", "#   #", "  #  ", "#   #", "## ##"], "C0,2 >1 t4,3 t1,1 t3,3 >3.7 t2,1 t4,2 t2,2 t1,3", { free: true }),
  "ball swing": M("BALL", ["#####", "    v", "     ", "  ^  ", "#####"], "@0,3 >0.2 f1.4,1 >2.3 f3.4,3 >4.4"),
  "too easy": M("TOO EASY", ["             ", "           I ", "             ", "#############"], "C0,2 >11.4"),
  empty: M("EMPTY", ["        ", "        ", "        ", "########"], "R0,2 >3.6 .2 >0"),
  "dead end": M("DEAD END", ["#####", "    #", "    #", "    #", "#####"], "W0,2 /0.8,1.2 /2.2,2.7 /3.4,1.6 x"),
  "no way up": M("NO WAY UP", ["    ##", "    ##", "    ##", "    ##", "######"], "R0,3 >3 j3,3@1.9 j3,3@1.2 j3,3@0.4 .1"),
  "way round": M("WAY ROUND", ["#    #", "      ", "  ##  ", "      ", "#    #"], "G0,2.4 ~1.4,0.8 ~3.4,0.9 ~5.4,2.6"),
  "too long": M("TOO LONG", [two("#", 33), two(" ", 32) + "|", two(" ", 33), two("#", 33)], "S0,1.5 ~3,1.2 ~6,1.8 ~9,1.2 ~12,1.8 ~15,1.2 ~18,1.8 ~21,1.2 ~24,1.8 ~27,1.2 ~30,1.8 ~32,1.5", { slow: 1.8 }),
  // videos and streams
  "zoink challenge": M("ZOINK CHALLENGE", ["###########", "     v  v  ", "           ", "   ^  ^    ", "###########"], "W0,1.6 /0.4,1.2 /1.8,2.8 /3.2,1.2 /4.8,2.8 /6.4,1.2 /8,2.8 /9.6,1.2 /10.4,2"),
  "top 150": M("TOP 150", ["##########", "vvvvvvvvvv", "          ", "^^^^^^^^^^", "##########"], "S0,2 ~1.5,1.8 ~3,2.2 ~4.5,1.8 ~6,2.2 ~7.5,1.8 ~9.2,2"),
  "impossible jump": M("IMPOSSIBLE JUMP", ["           ", "           ", "         ##", "##       ##", "##^^^^^^^##"], "C0,2 >1 j6.8,4@0 x"),
  "new top 1": M("NEW TOP 1", ["        K", "      ###", "    #####", "  #######", "#########"], "C0,3 >0.8 j2.7,2 >2.9 j4.7,1 >4.9 j6.7,0@-0.4 >7.3"),
  "hardest level": M("HARDEST LEVEL", ["v*v#v*v#v*", "          ", "          ", "^*^#^*^#^*"], "U0,1.6 j1.6,1.8@0.9 j3.2,1.8@0.9 j4.8,1.8@0.9 j7,3@1 x"),
  "trick jump": M("TRICK JUMP", ["   ###   ", "         ", "    v    ", "         ", "##^^^^^##"], "R0,3 >1 j7.3,3@1 >8"),
  "requests in chat": M("REQUESTS IN CHAT", ["         ", "         ", "   B   B ", "B    B   "], "C0,2 .0.4 j3,1 j5,2 j7,1 .1"),
  "join my youtube": M("JOIN MY YOUTUBE", ["          ", "        P ", "          ", "##########"], "@0,2 >5 f7.3,1"),
  "my new hardest": M("MY NEW HARDEST", ["#v##v##v##", "          ", "          ", "#^##^##^##"], "G0,1.5 ~1.5,0.9 ~3,2.1 ~4.5,0.9 ~6,2.1 ~7.5,0.9 ~9,1.5"),
  "road to 1k subs": M("ROAD TO 1K SUBS", ["         P", "          ", "       == ", "   ==     ", "==^^^^^^^^"], "C0,3.2 >0.8 j3.5,2.2 >3.8 j7.3,1.2 >7.6 j9,0.5@-0.2"),
  "20 end deaths": M("20 END DEATHS", ["         ", "    k k  ", "      ^ |", "#########"], ["C1,2 >5.8 x", "C1,2 >3.4 j6.1,2 x", "C1,2 >4.4 j6.2,1.9@0.6 x"]),
  "wpopoff only": M("WPOPOFF ONLY", ["############", "vvv######vvv", "            ", "            ", "^^^######^^^", "############"], "W0,2.5 /0.4,2.1 /1.2,2.9 /2,2.1 /2.8,2.9 /3.6,2.1 /4.4,2.9 /5.2,2.1 /6,2.9 /6.8,2.1 /7.6,2.9 /8.4,2.1 /9.2,2.9 /10,2.1 /10.8,2.9 /11.4,2.3"),
  // copies: whatever one of them does the other does too
  stolen: M("STOLEN", ["         ", "         ", "    $  $ ", "#########"], "R0,2 >4 $ >7 $ .0.6 >0"),
  twins: M("TWINS", ["    ", "  ^ ", "####", "    ", "  ^ ", "####"], "C0,1 >0.7 j3.3,1@0", { copies: [[0, 3]] }),
  copy: M("COPY", ["       #       ", "       #       ", "   #   #   #   ", "   #   #   #   ", "###############"], "U0,3 j1.5,1.9@1.2 j4.5,1.9@0.4 j6.2,3@1.2", { copies: [[8, 0]] }),
  "copy 2": M("COPY 2", ["#     #", "       ", "       ", "       ", "#     #"], "S0,2 ~2,1.5 ~4,2.5 ~6.4,2", { copies: [[0, -1], [0, 1]] }),
  mirrored: M("MIRRORED", ["     ", "     ", "  #  ", "  #  ", "#####"], "C0,3 >0.4 j1.9,1@0.4 x", { mirror: 2 }),
  "same part": M("SAME PART", [two(" ", 44), two(" ", 44), two("   ^    #  ", 4), two("#", 44)], "C0,2" + [0, 11, 22, 33].map(a => ` >${a + 2} j${a + 4.4},2@0.5 >${a + 6.3} j${a + 8},1@0.1 f${a + 9.6},2`).join("") + " >43"),
  // the bin, and the music
  "rage quit": M("RAGE QUIT", [two(" ", 33), two(" ", 6) + "^    ^^   ^   ^^^    ^  ^  ", two("#", 33)], ["C0,1 >5.8 x", "C0,1 >4.8 j7.4,1@-0.2 >10.8 x", "C0,1 >4.8 j7.4,1@-0.2 >9.8 j13.2,1@-0.3 >14.9 x"]),
  "loud part": M("LOUD PART", ["  N  N  N  N  N  N  N  N ", two(" ", 25), two("#", 25)], "U0,1 >0.5" + [0, 1, 2, 3, 4, 5, 6, 7].map(i => ` j${i * 3 + 3.5},1@0.1`).join("")),
  hill: M("HILL", ["          ", "   /\\     ", "##########"], "C0,1 >2.4 /3.5,0.2 /4.5,0.2 /5.6,1 >9"),
  // the one that is left
  "clean slate": M("CLEAN SLATE", ["       ", "       ", "   ^^  ", "#######"], "C0,2 >1.6 j5.2,2@0 >6.3"),
};
for (const [n, m] of Object.entries(MINIS)) m.name = n;
const MODE = { C: "cube", S: "ship", "@": "ball", U: "ufo", W: "wave", R: "robot", X: "spider", G: "swing" };
// one attempt -> { mode, x, y, segs: [{ k, x0, y0, x1, y1, dt, apex, up }], dead }: dt in columns of time
function parse(str) {
  const tk = str.trim().split(/\s+/), at = s => s.split(",").map(Number), [x, y] = at(tk[0].slice(1)), segs = []; let c = [x, y], dead = false; if (!MODE[tk[0][0]] || !Number.isFinite(y)) throw new Error("gdmini: bad start " + tk[0]);
  for (const t of tk.slice(1)) { const k = t[0], a = t.slice(1), s = { k, x0: c[0], y0: c[1], x1: c[0], y1: c[1], dt: 0 }; if (k === "x") dead = true; else if (k === "=") s.to = a; else if (k === "$") s.coin = true; else if (k === ".") s.dt = +a; else if (k === ">") { s.x1 = +a; s.dt = Math.abs(s.x1 - s.x0); } else if ("jf/~|t".includes(k)) { const [b, ap] = a.split("@"); [s.x1, s.y1] = at(b); s.dt = k === "|" ? 0.25 : k === "t" ? 0.7 : Math.max(Math.abs(s.x1 - s.x0), k === "j" ? 1.4 : 0.4);
      if (k === "j") { s.apex = ap != null ? +ap : Math.min(s.y0, s.y1) - 1.3; const u = Math.sqrt(Math.abs(s.y0 - s.apex)), d = Math.sqrt(Math.abs(s.y1 - s.apex)); s.up = u / (u + d); } } else throw new Error("gdmini: " + t); if (![s.x1, s.y1, s.dt].every(Number.isFinite)) throw new Error("gdmini: " + t); c = [s.x1, s.y1]; segs.push(s); }
  return { mode: tk[0][0], x, y, segs, dead, len: segs.reduce((v, s) => v + s.dt, 0) };
}
const along = (s, u) => { const x = s.x0 + (s.x1 - s.x0) * u; if (s.k === "j") { const v = u < s.up ? 1 - (1 - u / s.up) ** 2 : ((u - s.up) / (1 - s.up)) ** 2; return [x, u < s.up ? s.y0 + (s.apex - s.y0) * v : s.apex + (s.y1 - s.apex) * v]; } const v = s.k === "f" ? u * u : s.k === "~" ? (1 - Math.cos(Math.PI * u)) / 2 : u; return [x, s.y0 + (s.y1 - s.y0) * v]; };
// every place of a route, `step` columns apart: [x, y, click?]
function trace(r, step = 0.1) { const out = [[r.x, r.y, false]]; let hold = null; for (const s of r.segs) { if (!s.dt || s.k === "." || s.k === "t") { out.push([s.x1, s.y1, false]); continue; } const n = Math.max(1, Math.ceil(s.dt / step)), down = s.k === "j" || s.k === "|" || s.k === "f" && s.y1 < s.y0 || (s.k === "/" || s.k === "~") && s.y1 < s.y0; if (down && hold !== s.k) out[out.length - 1][2] = true; hold = s.k === "/" || s.k === "~" ? down && s.k : null; for (let i = 1; i <= n; i++) out.push([...along(s, i / n), false]); } return out; }
const bright = h => [1, 3, 5].reduce((v, i, j) => v + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][j], 0) > 130, INK = "#10131f", LIME = "#8dff2a";
// the level and its marked route; the coins it holds get a group each, so that they can be taken
function place(D, m, x0, y0, x1, y1, z, zo, g, o = {}) {
  const pal = o.pal || m.pal || GS.PALS[0], coins = []; const P = m.pad || 0, q = GS.draw(D, m.rows.map(r => (r[0] === "#" ? "#" : " ").repeat(P) + r.replace(/\$/g, " ")), x0, y0, x1, y1, z, zo, g, { pal }), at = (c, r) => [q.ox + (c + P + 0.5) * q.c, q.top - (r + 0.5) * q.c];
  m.rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === "$") { const cg = D.k.group(); coins.push(cg); GS.glyph(D, "coin", ...at(i, j), q.c * 0.44, z, zo + 3, [g, cg], { c: "#ffcf4a", dark: pal[1] }); } }));
  const rs = m.run.map(parse), best = rs[rs.length - 1], dark = bright(pal[0]) ? pal[1] : "#ffffff", d = Math.max(1, q.c * 0.1);
  if (!m.free) for (const [dx, dy] of [[0, 0], ...(m.copies || [])]) { let far = 1; const tr = trace(best, 0.05); tr.forEach((p, i) => { const [x, y] = at(p[0] + dx, p[1] + dy); if (i) far += Math.hypot(p[0] - tr[i - 1][0], p[1] - tr[i - 1][1]); if (p[2]) { D.disk(x, y, q.c * 0.5, q.c * 0.5, INK, z, zo + 5, g); D.disk(x, y, q.c * 0.34, q.c * 0.34, "#ffd23f", z, zo + 6, g); far = 0; } else if (far > 0.5) { D.rect(x - d, y - d, x + d, y + d, dark, z, zo + 4, g, { opacity: 0.6 }); far = 0; } }); }
  return { ...q, at, coins, runs: rs, z, zo, pal, x0, x1 };
}
// it plays: from t0 on, at least one whole attempt by t1. Short of time only the last attempt is shown, with time left over it starts again
function run(D, m, q, t0, t1, g) {
  const { k, al, mv } = D, GAP = 0.14, sgn = D.sgn((q.x0 + q.x1) / 2), r = q.c * 0.52, z = q.z, zo = q.zo + 12; let runs = q.runs.slice(); const need = v => v.reduce((a, b) => a + b.len, 0), v0 = runs.length, T = (t1 - t0) * (m.slow || 1);
  while (runs.length > 1 && need(runs) / (T - GAP * runs.length) > 19) runs.shift(); let sp = Math.max(4.6, need(runs) / Math.max(0.3, T - GAP * runs.length)); void v0; if (!m.slow && runs.length === 1) { const n = Math.floor(T / (runs[0].len / sp + GAP) + 0.05); for (let i = 1; i < Math.min(4, n); i++) runs.push(runs[0]); }
  // who is in it: one body that moves, and in it an icon for each mode
  const bodies = [[0, 0, 1], ...(m.copies || []).map(c => [...c, 1]), ...(m.mirror != null ? [[0, 0, -1]] : [])].map(([dx, dy, s]) => ({ dx, dy, s, G: s > 0 ? null : k.group() })), MG = k.group(), modes = new Set(runs.flatMap(a => [a.mode, ...a.segs.filter(s => s.to).map(s => s.to)])), IC = {}, [hx, hy] = [runs[0].x, runs[0].y], place = b => q.at((b.s > 0 ? hx : 2 * m.mirror - hx) + b.dx, hy + b.dy);
  for (const c of modes) { const turns = c === "C" || c === "@"; IC[c] = { on: k.hidden(), spin: [] }; for (const b of bodies) { const [x, y] = place(b), gs = [g, b.G || MG, IC[c].on], R = turns ? k.group() : null; GS.glyph(D, MODE[c], x, y, r, z, zo, R ? [...gs, R] : gs, { c: LIME, dark: INK, rim: Math.max(1, q.c * 0.09) }); if (R) IC[c].spin.push([R, D.hub(D.X(x, (q.x0 + q.x1) / 2), y, gs.slice(0, 2), R), b.s]); } }
  const move = (t, dx, dy, d, e) => { mv(t, MG, sgn * dx * q.c, -dy * q.c, d, e); for (const b of bodies) if (b.G) mv(t, b.G, -sgn * dx * q.c, -dy * q.c, d, e); };
  const bang = (t, x, y, col, big) => { const B = k.hidden(), W = D.X(...[x, (q.x0 + q.x1) / 2]), h = D.hub(W, y, g, B); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.4; D.rect(x + r * 0.8 * Math.cos(a) - r * 0.26, y + r * 0.8 * Math.sin(a) - r * 0.26, x + r * 0.8 * Math.cos(a) + r * 0.26, y + r * 0.8 * Math.sin(a) + r * 0.26, i % 2 ? col : "#ffffff", z, zo + 9, [g, B]); } al(t, B, 1, 0.01); D.shrink(t, B, h, big, big, 0.22, 3); al(t + 0.1, B, 0, 0.14); };
  let c = [hx, hy], t = t0, got = 0;
  runs.forEach((a, n) => { let md = a.mode; if (c[0] !== a.x || c[1] !== a.y) move(t, a.x - c[0], a.y - c[1], 0, 0); c = [a.x, a.y]; al(t + 0.01, IC[md].on, 1, 0.03); if (n && got) { q.coins.forEach(v => al(t, v, 1, 0.05)); got = 0; }
    // runs at one speed: the way along is one move for as long as it keeps its direction, the way up and down one for each part
    const S = a.segs; let u = t; const tt = S.map(s => { const v = u; u += s.dt / sp; return v; }); for (let i = 0; i < S.length;) { const dir = s => s.k === "t" || s.k === "|" ? 9 : Math.abs(s.x1 - s.x0) < 1e-6 ? (s.dt ? 0 : null) : Math.round((s.x1 - s.x0) / s.dt * 1e4); let j = i, D0 = dir(S[i]); while (j + 1 < S.length && (dir(S[j + 1]) === D0 || dir(S[j + 1]) == null) && D0 !== 9) j++; if (D0 && D0 !== 9) move(tt[i], S[j].x1 - S[i].x0, 0, (tt[j] + S[j].dt / sp) - tt[i], 0); i = j + 1; }
    S.forEach((s, i) => { const at = tt[i], d = s.dt / sp, dy = s.y1 - s.y0; if (s.to) { al(at, IC[md].on, 0, 0); md = s.to; al(at, IC[md].on, 1, 0); } else if (s.coin) al(at, q.coins[got++], 0, 0.06); else if (s.k === "t") move(at, s.x1 - s.x0, dy, 0, 0); else if (s.k === "|") move(at, 0, dy, 0.03, 0); else if (s.k === "j") { move(at, 0, s.apex - s.y0, d * s.up, 3); move(at + d * s.up, 0, s.y1 - s.apex, d * (1 - s.up), 2); } else if (dy) move(at, 0, dy, d, s.k === "f" ? 2 : s.k === "~" ? 1 : 0);
      if (s.k === "j" && md === "C") for (const [R, h, b] of IC[md].spin) D.spin(at, R, h, sgn * b * 180, d); if (md === "@" && s.x1 !== s.x0) for (const [R, h, b] of IC[md].spin) D.spin(at, R, h, sgn * b * 75 * (s.x1 - s.x0), d); });
    c = S.length ? [S[S.length - 1].x1, S[S.length - 1].y1] : c; al(u, IC[md].on, 0, a.dead ? 0 : 0.05); if (a.dead) { const [x, y] = q.at(...c); bang(u, x, y, LIME, 2.3); } t = u + GAP; });
  return { from: t0, to: t, speed: sp, attempts: runs.length };
}
// ---- in any finished level, with no look file (Evgeni 2027-01-02: "we want to patch them any tool, not just local fixes")
// the brush place and run ask for, over a plain conceptkit kit
function brush(k) {
  const { K, FX } = k, hub = (x, y, ...gs) => { const h = k.group(); k.put(K.obj(211, x, y, { groups: [h, ...gs.flat()], props: { 135: "1" } })); return h; };
  return { k, X: x => x, sgn: () => 1, rect: k.rect, bar: k.bar, disk: k.disk, poly: k.poly, tri: k.tri, al: k.al, mv: k.mv, hub, spin: (t, g, h, deg, d, e = 0) => k.at(t, K.rotate(0, g, deg, d, { centre: h, ease: e })), shrink: (t, g, h, sx, sy, d, e = 0) => k.at(t, FX.T.scale(0, g, sx, sy, d, { centre: h, ease: e })) };
}
// adds them to R = io.readGdlvl(file): list = [{ name, box: [x0, y0, x1, y1], from, to, layer ("B3"), frame (true), pal }]. With no times it starts a moment before he
// is there and plays until the window is behind him. Deco only: nothing he can touch changes. -> [what plays when]
function into(file, R, list) {
  const P = require("./sceneview.js").prepare(file), CK = require("./conceptkit.js"), { K } = CK.kit({ path: P.path }), L = R.level, used = new Set(), gs = new Set([0]);
  if (P.path.some((s, i) => i && s.x < P.path[i - 1].x - 1) || L.objects.some(o => o.id === 2900)) throw new Error("gdmini: this level turns or teleports back: place the small level from its look file (place, run), where the brush knows the turns");
  for (const o of L.objects) { const p = o.props || {}; for (const q of [21, 22, 23, 50]) if (p[q]) used.add(+p[q]); for (const q of [57, 51, 71]) for (const g of String(p[q] || "").split(".")) gs.add(+g || 0); }
  const str = R.levelStr.slice(0, R.levelStr.indexOf(";")); for (const m of str.matchAll(/(?:^|[_|,])6_(\d+)(?=_|\||,)/g)) used.add(+m[1]);
  const room = (set, from, to, n, what) => { for (let c = from; c + n <= to; c++) { let i = 0; while (i < n && !set.has(c + i)) i++; if (i === n) return c; c += i; } throw new Error(`gdmini: no ${n} free ${what} in a row`); }, ch0 = room(used, 60, 960, 20 + 8 * list.length, "colours"), group0 = room(gs, 1, 9900, 60 * list.length, "groups");
  const k = CK.kit({ path: P.path, ch0, group0, header: str }), D = brush(k), out = [], end = P.endT;
  for (const q of list) { const m = MINIS[q.name]; if (!m) throw new Error("gdmini: no small level named " + q.name + " (node tools/gdmini.js list)"); const [x0, y0, x1, y1] = q.box, z = q.layer || "B3", g = k.group(), t0 = q.from ?? Math.max(0.3, P.tOfX(x0) - 0.15), t1 = Math.min(end, q.to ?? P.tOfX(x1 + 150)); if (!(t1 - t0 > 0.5)) throw new Error(`gdmini: ${q.name} has only ${(t1 - t0).toFixed(2)} s to play`);
    if (q.frame !== false) { D.rect(x0 - 4, y0 - 4, x1 + 4, y1 + 4, INK, z, 0, g); }
    const v = run(D, m, place(D, m, x0, y0, x1, y1, z, 1, g, { pal: q.pal }), t0, t1, g); out.push({ name: q.name, from: t0, to: v.to, attempts: v.attempts }); }
  if (k.group() > group0 + 60 * list.length) throw new Error("gdmini: used more groups than were free");
  const h = k.header(), defs = {}; for (const e of (/kS38,([^,]*)/.exec(h) || ["", ""])[1].split("|")) { const f = {}, a = e.split("_"); for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = a[i + 1]; if (+f[6] >= ch0 && +f[6] < 1000) defs[+f[6]] = { rgb: [+f[1], +f[2], +f[3]], opacity: +f[7], blend: f[5] === "1" }; }
  const H = L.header; if (typeof H === "string") L.header = K.channels(H, defs); else H.kS38 = /kS38,([^,]*)/.exec(K.channels("kS38," + (H.kS38 || ""), defs))[1];
  L.objects.push(...k.out, ...k.trg); return out;
}
module.exports = { MINIS, parse, trace, place, run, brush, into };
if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf("--" + n); return i < 0 ? undefined : a[i + 1]; }, num = s => s && s.split(",").map(Number);
  if (a[0] === "list") for (const m of Object.values(MINIS)) console.log(m.name.padEnd(18), [...new Set(m.run.flatMap(r => { const q = parse(r); return [q.mode, ...q.segs.filter(s => s.to).map(s => s.to)]; }))].map(c => MODE[c]).join(", "));
  else if (a[0] === "add" && a[1] && opt("name") && opt("box") && opt("out")) { const io = require("./io.js"), R = io.readGdlvl(a[1]), t = num(opt("t")) || []; for (const q of into(a[1], R, [{ name: opt("name"), box: num(opt("box")), from: t[0], to: t[1], layer: opt("layer") }])) console.log(`${q.name}: plays ${q.from.toFixed(2)}-${q.to.toFixed(2)} s, ${q.attempts} run(s)`); io.writeGdlvl(opt("out"), R.rec, R.level); console.log("wrote " + opt("out")); }
  else console.log("node tools/gdmini.js list | add <level.gdlvl> --name <n> --box x0,y0,x1,y1 --out <new.gdlvl> [--t from,to] [--layer B3]");
}
