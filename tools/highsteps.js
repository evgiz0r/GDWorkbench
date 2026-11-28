// Usage: node tools/highsteps.js [type ...] [--seeds 10] [--cols 60] [--tier normal] [--rows 2.4] [--base <dual base>]
// Step-ups that are too high (Evgeni 2026-11-28, a closecube jump onto a 3-row step: "this jump seems bit too hard"):
// each generated piece's planned presses replayed in the real physics (lib/planreplay.js, as the catalogue page does);
// a rest is 3+ path points at one height, a rise = the next rest minus this one. Prints every rise of --rows or more
// (default 2.4: a 3-row step; 2 rows is a normal cube jump) with seed and column. Light: no heavy slot.
const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js");
const { GD } = require("./io.js");
const rises = path => {
  const rests = []; let a = null, n = 0;
  for (const [c, y] of path) { if (a != null && Math.abs(y - a) < 0.05) { n++; if (n === 3) rests.push([c, a]); } else { a = y; n = 1; } }
  const out = []; for (let i = 1; i < rests.length; i++) out.push([+(rests[i][1] - rests[i - 1][1]).toFixed(2), rests[i][0]]);
  return out;
};
function highSteps(key, o = {}) {
  const big = []; let n = 0;
  for (let seed = 1; seed <= (o.seeds || 10); seed++) {
    let z; try { z = SG.make(key, { verify: false, cols: o.cols || 60, seed, tier: o.tier || "normal", ...(o.base ? { base: o.base } : {}) }); } catch (e) { continue; }
    if (!z || !z.presses) continue;
    const r = PR.replay(Object.assign({ key }, z), { GD, SJ }); if (!r || !r.path) continue;
    // a gravity portal between two rests flips the cube onto the roof: no jump (closecube's G at col ~21-27 on every seed
    // was the 3-row "step", 2026-11-28)
    const H = z.map.length, flipAt = c0 => { const a = Math.floor(c0) - 4; for (let c = a; c <= Math.ceil(c0); c++) for (let rr = 0; rr < H; rr++) if ("GN".includes((z.map[rr] || "")[c] || "")) return true; return false; };
    for (const [d, c] of rises(r.path)) { n++; if (d >= (o.rows || 2.4) && !flipAt(c)) big.push({ seed, col: Math.round(c), rise: d }); }
  }
  return { key, landings: n, high: big };
}
module.exports = { highSteps, rises };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a.splice(i, 2)[1] : undefined; };
  const o = { seeds: +(opt("--seeds") || 10), cols: +(opt("--cols") || 60), tier: opt("--tier"), rows: +(opt("--rows") || 2.4), base: opt("--base") };
  const keys = a.length ? a : ["entrance", "opencube", "staircase", "closecube", "dual"];
  for (const k of keys) {
    const r = highSteps(k, o);
    console.log(`${(k + (o.base ? ":" + o.base : "")).padEnd(16)} ${r.high.length}/${r.landings} landings ${o.rows}+ rows up` + (r.high.length ? ": " + r.high.slice(0, 8).map(h => `s${h.seed}c${h.col}+${h.rise}`).join(" ") : ""));
  }
}
