// node tools/gencps.js [type ...] [--tier normal] [--seeds 8] [--cols 60]
//   Inputs a second each section generator asks for (presses + releases of its planned route, per second at 1x), its
//   longest hold, and for the wave the share of the tunnel that runs flat (4+ columns at one height) -- side by side, so a
//   type that spikes in CPS against its neighbours shows. Evgeni 2026-11-29 on the full Hellgate's wave: "very
//   uninteresting. completely flat at some points ... wave should have bigger holds at least on the difficulty we are
//   playing. now its a big spike in needed cps and control". Seconds. gencheck flags a type over CPS_MAX x the median.
const SG = require("./sectiongen.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const COLS_PER_SEC = 311.58 / 30;
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };

// one piece's numbers: inputs / s, the median and longest hold (s), flat share of the wave tunnel's floor
function measure(z) {
  if (!z || !z.map || !z.presses || !z.presses.length) return null;
  const W = z.map[0].length, secs = W / COLS_PER_SEC, ins = [], holds = [];
  for (const q of z.presses) if (Array.isArray(q)) { ins.push(q[0], q[1]); holds.push((q[1] - q[0]) / COLS_PER_SEC); } else ins.push(q);
  const flying = /wave|ship|swing|ufo/.test(z.mode || "");
  const n = flying ? ins.length : z.presses.length;   // flying modes: every press and release is an input; cube taps: one each
  holds.sort((a, b) => a - b);
  let flat = null;
  if (z.mode === "wave") {   // the tunnel floor's height per column (lowest # above an open cell, from the top rows down)
    const H = z.map.length, fl = [];
    for (let c = 0; c < W; c++) { let r = -1; for (let q = 0; q < H; q++) { const ch = z.map[H - 1 - q][c]; if (ch !== "#" && !/[\\\/]/.test(ch)) { r = q; break; } } fl.push(r); }
    let run = 1, flatCols = 0;
    for (let c = 1; c <= W; c++) { if (c < W && fl[c] === fl[c - 1]) run++; else { if (run >= 4) flatCols += run; run = 1; } }
    flat = flatCols / W; }
  return { ips: n / secs, hold: holds.length ? holds[holds.length >> 1] : 0, maxHold: holds.length ? holds[holds.length - 1] : 0, flat };
}

function sweep(types, { tier = "normal", seeds = 8, cols = 60 } = {}) {
  const out = {};
  for (const t of types) { const rs = [];
    for (let s = 1; s <= seeds; s++) { const z = quiet(() => { try { return SG.make(t, { cols, seed: s, tier }); } catch (e) { return null; } }); const m = measure(z); if (m) rs.push(m); }
    if (!rs.length) continue;
    const avg = k => rs.reduce((a, r) => a + (r[k] || 0), 0) / rs.length;
    out[t] = { n: rs.length, ips: avg("ips"), hold: avg("hold"), maxHold: avg("maxHold"), flat: rs[0].flat === null ? null : avg("flat") }; }
  return out;
}

if (require.main === module) {
  const types = process.argv.slice(2).filter((a, i, A) => !a.startsWith("--") && !(A[i - 1] || "").startsWith("--"));
  const r = sweep(types.length ? types : ["opencube", "staircase", "fly", "wave", "flappy", "ball", "spider"], { tier: arg("tier", "normal"), seeds: +arg("seeds", 8), cols: +arg("cols", 60) });
  for (const [t, m] of Object.entries(r)) console.log(`${t.padEnd(12)} ${m.ips.toFixed(2)} inputs/s  hold ${m.hold.toFixed(2)} s (max ${m.maxHold.toFixed(2)})${m.flat !== null ? "  flat " + (m.flat * 100).toFixed(0) + "%" : ""}  (${m.n} pieces)`);
}
module.exports = { measure, sweep };
