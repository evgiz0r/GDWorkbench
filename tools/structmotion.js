// node tools/structmotion.js <level.gdlvl> [...] [--win 3]   -- do the structures themselves move / change colour, as often as the deco?
//
// Evgeni 2026-12-12 on RainbowRoad v11: "i want something more happening on the structures themselves, some color passing by, or
// some gradient change. something more dynamic that just constantly the same, its just feels much slower than the deco".
// Structure deco = deco objects within half a block of a play block (the dressing, its lines and patterns). For each window of
// --win seconds (x by the level's speed, 1x = 311.58 u/s assumed), counts the colour (899) / pulse (1006) triggers on the
// structure deco's channels and the alpha (1007) / move (901) / pulse triggers on its groups, against the same for every other
// deco (a change only when you can see it: alpha 0.35+, colour 90+ apart). STILL = a window where the structures get no change while the other deco gets some; the share of STILL windows is the
// verdict; COVER = the structure deco's area the visible changes touch per window (1 = all of it once), DULL under 0.5
// (rules.js "structure motion"; minimal.js's colour wave is the fix: a hue band running through the main inline every
// 2 beats). STATIC = a window where nothing on the structures moves (rotate / scale / move on a structure group covering 0.06+ of
// its area; 2026-12-14, v19's "barely moving, if at all": DULL raised from 0.5 to 1.0 and STATIC added). Exit 0 always.
"use strict";
const { readGdlvl, GD } = require("./io.js");
const OBJ = require("../lib/objects.js");
function structMotion(level, o = {}) {
  const WIN = (o.win || 3) * 311.58, objs = level.objects;
  const kind = q => (OBJ.objInfo(q.id) || {}).kind;
  const play = objs.filter(q => kind(q) === "solid");
  const cells = new Set(play.map(q => Math.floor(q.x / 30) + "," + Math.floor(q.y / 30)));
  const near = q => [0, -1, 1].some(dx => [0, -1, 1].some(dy => cells.has(Math.floor((q.x + dx * 15) / 30) + "," + Math.floor((q.y + dy * 15) / 30))));
  let A = 0; const areaC = new Map(), areaG = new Map();
  const sCh = new Set(), sGr = new Set(), oCh = new Set(), oGr = new Set();
  // (2026-12-14: the background's parallax discs on B2-B4 that pass behind a block were counted as structure deco -- 85% of the
  // "structure" area on RainbowRoad v19 -- so only deco on B1 and up counts as the structures' own)
  for (const q of objs) { const k = kind(q); if (k === "trigger" || k === "solid" || k === "hazard") continue; const p = q.props || {};
    if (p[24] != null && +p[24] <= 1) continue;
    const chs = [p[21], p[22]].filter(Boolean).map(Number), gs = String(p[57] || "").split(".").filter(Boolean).map(Number);
    const [C, G] = near(q) ? [sCh, sGr] : [oCh, oGr]; chs.forEach(c => C.add(c)); gs.forEach(g => G.add(g));
    if (near(q)) { const sc = +p[32] || 1, a = (+p[128] || 1) * (+p[129] || 1) * sc * sc * 900; A += a;
      chs.forEach(c => areaC.set(c, (areaC.get(c) || 0) + a)); gs.forEach(g => areaG.set(g, (areaG.get(g) || 0) + a)); } }
  for (const c of sCh) oCh.delete(c); for (const g of sGr) oGr.delete(g);
  const endX = Math.max(...play.map(q => q.x)), n = Math.max(1, Math.ceil(endX / WIN)), S = new Array(n).fill(0), O = new Array(n).fill(0), COV = new Array(n).fill(0), MOV = new Array(n).fill(0);
  // only a change you can SEE counts: an alpha step of 0.35+ from the group's last value, a colour 90+ (RGB distance) from the
  // channel's last colour, any move or pulse (v11's shimmer ran 0.75 <-> 1 on the patterns 80 times / 3 s and read as still)
  const lastA = new Map(), lastC = new Map();
  for (const q of objs.filter(q => q.id === 899 && q.x <= 0)) { const p = q.props || {}; lastC.set(+p[23], [+p[7], +p[8], +p[9]]); }
  for (const q of objs.slice().sort((a, b) => a.x - b.x)) { const p = q.props || {}, w = Math.floor(q.x / WIN); if (w < 0 || w >= n) continue;
    let tgt = null; if (q.id === 899) tgt = ["c", +p[23]]; else if (q.id === 1006) tgt = [+p[52] ? "g" : "c", +p[51]]; else if (q.id === 1007 || q.id === 901) tgt = ["g", +p[51]];
    if ((q.id === 1346 || q.id === 2067 || (q.id === 901 && !+p[100] && !+p[101] && !+p[71])) && sGr.has(+p[51])) { MOV[w] += (areaG.get(+p[51]) || 0) / (A || 1); continue; }
    if (!tgt) continue; const [t, v] = tgt;
    if (q.id === 1007) { const a = p[35] == null ? 1 : +p[35], was = lastA.has(v) ? lastA.get(v) : 1; lastA.set(v, a); if (Math.abs(a - was) < 0.35) continue; }
    if (q.id === 899) { const c = [+p[7] || 0, +p[8] || 0, +p[9] || 0], was = lastC.get(v); lastC.set(v, c); if (was && Math.hypot(c[0] - was[0], c[1] - was[1], c[2] - was[2]) < 90) continue; }
    if (t === "c" ? sCh.has(v) : sGr.has(v)) { S[w]++; COV[w] += ((t === "c" ? areaC.get(v) : areaG.get(v)) || 0) / (A || 1); if (o.why) o.why[q.id + ":" + v] = (o.why[q.id + ":" + v] || 0) + 1; } else if (t === "c" ? oCh.has(v) : oGr.has(v)) O[w]++; }
  // DULL = a window where the visible changes cover under 0.5 of the structure deco's area in all (a few small dots blinking)
  // (2026-12-14, v20: v19 passed at 0.5 and Evgeni found its pattern "barely moving, if at all": DULL is now under 1.0 (each window
  // touches the whole structure deco at least once), and STATIC = a window where nothing on the structures MOVES (rotate 1346 /
  // scale 2067 / move 901 on a structure group covering under 0.06 of its area: the pattern tiles are ~10% of it) -- colour alone does not read as motion)
  const still = [], dull = [], stat = []; for (let w = 0; w < n; w++) { const ts = +(w * WIN / 311.58).toFixed(1); if (!S[w] && O[w]) still.push(ts); if (COV[w] < (o.dullAt || 1)) dull.push(ts); if (MOV[w] < 0.06) stat.push(ts); }
  const busy = O.filter(Boolean).length;
  return { windows: n, still, dull, static: stat, moveCover: +(MOV.reduce((a, b) => a + b, 0) / n).toFixed(2), cover: +(COV.reduce((a, b) => a + b, 0) / n).toFixed(2), share: busy ? +(still.length / busy).toFixed(2) : 0, structPerWin: +(S.reduce((a, b) => a + b, 0) / n).toFixed(1), decoPerWin: +(O.reduce((a, b) => a + b, 0) / n).toFixed(1) };
}
module.exports = { structMotion };
if (require.main === module) {
  const a = process.argv.slice(2), wi = a.indexOf("--win"), win = wi >= 0 ? +a.splice(wi, 2)[1] : 3;
  if (!a.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  for (const f of a) { const r = structMotion(readGdlvl(f).level, { win });
    console.log(`${f}: structures change ${r.structPerWin} times / ${win} s, other deco ${r.decoPerWin}; STILL in ${r.still.length} of ${r.windows} windows (${Math.round(r.share * 100)}% of the deco's busy ones); visible change covers ${r.cover}x the structure area per window, DULL in ${r.dull.length}${r.dull.length ? ": " + r.dull.slice(0, 12).join(", ") + " s" : ""}; movement covers ${r.moveCover}x, STATIC in ${r.static.length}${r.static.length ? ": " + r.static.slice(0, 12).join(", ") + " s" : ""}`); }
}
