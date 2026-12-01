// node tools/flyfit.js [--spreads 16,20,24]  -- difficulty v2's flight spread (FLY_SPREAD) refit on the 21 mains, in seconds
//   The press side of each main's v2 is held at its stored value (knowledge/balance_mains_v2.json: v2 - flight under today's
//   weights), the flight part recomputed per spread from its flyRaw; Spearman against Evgeni's ranking and the stars; and
//   what one anchor costs: tower v20 floor 1's ship (9 s at slack 39, Evgeni 2026-12-01 "already demon"). Works in the
//   cloud (no scored_NN.json); the full fit with the presses is tools/difficulty_fit_v2.js on the PC.
const GD = require("../lib/difficulty.js"), V = GD.DIFF_V2, J = require("../knowledge/balance_mains_v2.json"), rank = require("../knowledge/difficulty_rank_user.json").rank;
const STARS = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11, 12: 12, 13: 10, 14: 14, 15: 12, 16: 12, 17: 10, 18: 14, 19: 10, 20: 15, 21: 12, 22: 10 };
const erf = x => { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
const lg = x => -Math.log10(Math.max(x, 1e-9)), slip = lg(1 - V.LAPSE);
const flight = (raw, sp, size) => GD.cleanFlyRoom(raw.map(([t, mode, slack, n]) => ({ t, mode, slack, n }))).reduce((a, f) => { const s = Math.min(1, f.n / 60); return a + s * (lg(erf(f.slack / 2 / (sp * Math.SQRT2))) + V.FLY_SLIPS * slip); }, 0);
const L = Object.values(J.levels).map(m => ({ n: m.n, v2: m.v2, raw: m.flyRaw, rank: rank[m.n], stars: STARS[m.n] }));
const rk = a => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = []; s.forEach(([, i], k) => r[i] = k); return r; };
const sp = (a, b) => { const A = rk(a), B = rk(b), n = a.length, ma = A.reduce((x, y) => x + y) / n, mb = B.reduce((x, y) => x + y) / n; let c = 0, va = 0, vb = 0; for (let i = 0; i < n; i++) { c += (A[i] - ma) * (B[i] - mb); va += (A[i] - ma) ** 2; vb += (B[i] - mb) ** 2; } return c / Math.sqrt(va * vb); };
const tower = [39, 39, 39, 39, 39, 39, 39, 39, 39];   // tower v20 floor 1's ship, 9 s at slack 39
const spreads = (process.argv.includes("--spreads") ? process.argv[process.argv.indexOf("--spreads") + 1] : "16,20,24,28,32,40").split(",").map(Number);
for (const S of spreads) { const sc = L.map(l => l.v2 - flight(l.raw, 16) + flight(l.raw, S));
  const tw = tower.reduce((a, s) => a + lg(erf(s / 2 / (S * Math.SQRT2))), 0), w6 = lg(erf(150 / 2 / (S * Math.SQRT2))), w4 = lg(erf(90 / 2 / (S * Math.SQRT2)));
  console.log(`FLY_SPREAD ${S}: rank rho ${sp(sc, L.map(l => l.rank)).toFixed(3)} stars rho ${sp(sc, L.map(l => l.stars)).toFixed(3)}  tower ship 9 s: ${tw.toFixed(2)}  per s at 4 rows ${w4.toFixed(3)}, 6 rows ${w6.toFixed(4)}  mains max ${Math.max(...sc).toFixed(2)}`); }
