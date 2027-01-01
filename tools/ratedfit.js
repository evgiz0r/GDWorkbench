// node tools/ratedfit.js                  -- how well our difficulty numbers follow the ratings players know the levels by (learn half / test half)
// node tools/ratedfit.js --write          -- keep the fitted model in knowledge/rating_model.json (lib/rating.js reads it)
// node tools/ratedfit.js --miss [n]       -- the test levels it is furthest off on
//   Reads local/rated/scored/*.json (tools/ratedscore.js). A step: 2 to 9 stars = 0 to 7, easy .. extreme demon = 8 to 12.
//   Fitted on the "learn" and "ladder" levels only; the "test" half is only ever scored. Evgeni 2027-01-01: "extract the stars".
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), R = require("../lib/rating.js"), { list, STEPS } = require("./ratedlevels.js");
const DIR = path.join(ROOT, "local", "rated", "scored"), FILE = path.join(ROOT, "knowledge", "rating_model.json");
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
function spearman(a, b) { const rk = v => { const o = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = []; for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; }; const x = rk(a), y = rk(b), mx = mean(x), my = mean(y); let n = 0, p = 0, q = 0; x.forEach((v, i) => { n += (v - mx) * (y[i] - my); p += (v - mx) ** 2; q += (y[i] - my) ** 2; }); return n / Math.sqrt(p * q); }
// ridge regression on standardised features, by coordinate descent, each weight held to the side it can only be on (SIGN: 1 = more is harder,
// -1 = more is easier, 0 = left out): with a few hundred levels a free fit gave "flown" a minus and called a ship piece with 31 ms to spare 2 stars
const SIGN = { rests: -1, choke: 0, flown: 0, hidden: 0, late: 0 };
function ridge(X, y, lam, sign) {
  const k = X[0].length, mu = [], sd = []; for (let j = 0; j < k; j++) { const c = X.map(r => r[j]).filter(Number.isFinite); mu[j] = mean(c); sd[j] = Math.sqrt(mean(c.map(v => (v - mu[j]) ** 2))) || 1; }
  const Z = X.map(r => r.map((v, j) => Number.isFinite(v) ? (v - mu[j]) / sd[j] : 0)), my = mean(y), w = Array(k).fill(0), e = y.map(v => v - my);
  for (let it = 0; it < 400; it++) for (let j = 0; j < k; j++) { const g = sign ? sign[j] : null; if (g === 0) continue; let a = 0, b = lam; for (let n = 0; n < Z.length; n++) { a += Z[n][j] * (e[n] + w[j] * Z[n][j]); b += Z[n][j] ** 2; }
    let v = a / b; if (g > 0) v = Math.max(0, v); if (g < 0) v = Math.min(0, v); if (v !== w[j]) { for (let n = 0; n < Z.length; n++) e[n] += (w[j] - v) * Z[n][j]; w[j] = v; } }
  return { mu, sd, my, w };
}
const say = (M, x) => M.my + M.w.reduce((s, w, j) => s + w * (Number.isFinite(x[j]) ? (x[j] - M.mu[j]) / M.sd[j] : 0), 0);
function rows() { const out = []; for (const r of list()) { const f = path.join(DIR, r.id + ".json"); if (!fs.existsSync(f)) continue; const d = JSON.parse(fs.readFileSync(f, "utf8")); out.push({ ...r, y: STEPS.indexOf(r.step), d, ok: d.ok }); } return out; }
// what a level of each step is like: 20 / 50 / 80 % of each feature among the levels at it and, for a third, the steps beside it
function typical(got, keys) { const F = got.map(r => [r.y, R.features(r.d)]); return Object.fromEntries(STEPS.map((s, y) => [s, { n: got.filter(r => r.y === y).length, ...Object.fromEntries(keys.map(k => {
  const v = F.map(([q, f]) => [f[k], Math.abs(q - y) < 0.5 ? 3 : Math.abs(q - y) < 1.5 ? 1 : 0]).filter(q => q[1] && q[0] != null).sort((a, b) => a[0] - b[0]), W = v.reduce((t, q) => t + q[1], 0);
  return [k, [0.2, 0.5, 0.8].map(p => { let c = 0; for (const [x, w] of v) { c += w; if (c >= p * W) return +x.toFixed(3); } return null; })]; })) }])); }
// how far apart (tools/ratelevel.js apart) a level's nearest neighbour is, among as many levels of about its rating as we have of our own: the middle one
function nearApart(got, M) { const { apart } = require("./ratelevel.js"), F = got.map(r => ({ y: r.y, f: R.features(r.d) })), o = []; for (const a of F) { const n = F.filter(b => b !== a && Math.abs(b.y - a.y) <= 2).slice(0, 16).map(b => apart(a.f, b.f, M)); if (n.length > 8) o.push(Math.min(...n)); } return +o.sort((a, b) => a - b)[o.length >> 1].toFixed(2); }
function report(name, pr, rs) { const y = rs.map(r => r.y), e = rs.map((r, i) => Math.abs(pr[i] - r.y)); return `${name.padEnd(34)} rank ${spearman(pr, y).toFixed(2)}   off by ${mean(e).toFixed(2)} steps, within 1: ${Math.round(100 * mean(e.map(v => v <= 1.5 ? 1 : 0)))}%, within 2: ${Math.round(100 * mean(e.map(v => v <= 2.5 ? 1 : 0)))}%`; }
function main() {
  const all = rows(), got = all.filter(r => r.ok); console.log(`${all.length} tried, ${got.length} with a route`);
  const t = {}; for (const s of STEPS) { const a = all.filter(r => r.step === s), g = a.filter(r => r.ok); t[s] = { tried: a.length, route: g.length, v2: g.length ? +mean(g.map(r => r.d.v2)).toFixed(2) : null }; for (const k of Object.keys(R.FEATURES).slice(0, 10)) t[s][k] = g.length ? +mean(g.map(r => R.features(r.d)[k]).filter(v => v != null)).toFixed(2) : null; } console.table(t);
  const L = got.filter(r => r.set !== "test"), T = got.filter(r => r.set === "test"), keys = Object.keys(R.FEATURES), X = r => { const f = R.features(r.d); return keys.map(k => f[k] == null ? NaN : f[k]); };
  const v2 = ridge(L.map(r => [Math.log10(Math.max(0.03, r.d.v2))]), L.map(r => r.y), 1);
  console.log(report("today's score (v2), test", T.map(r => say(v2, [Math.log10(Math.max(0.03, r.d.v2))])), T));
  for (const k of keys) { const M = ridge(L.map(r => [R.features(r.d)[k]]), L.map(r => r.y), 1); console.log(report("  only " + k, T.map(r => say(M, [R.features(r.d)[k]])), T), M.w[0] > 0 ? "+" : "-"); }
  const M = ridge(L.map(X), L.map(r => r.y), +(process.env.LAM || 3), keys.map(k => SIGN[k] ?? 1)), pt = T.map(r => say(M, X(r))); console.log(report("all features, learn", L.map(r => say(M, X(r))), L)); console.log(report("all features, TEST", pt, T)); console.log("flat guess, TEST".padEnd(34), "off by", mean(T.map(r => Math.abs(r.y - mean(L.map(q => q.y))))).toFixed(2));
  // every level predicted by a model that never saw it (10 folds over all of them): steadier than the test half alone while that is small
  const cv = (fx, ks, lam, sg) => { const out = Array(got.length); for (let f = 0; f < 10; f++) { const tr = got.filter((r, i) => i % 10 !== f), m = ridge(tr.map(fx), tr.map(r => r.y), lam, sg); got.forEach((r, i) => { if (i % 10 === f) out[i] = say(m, fx(r)); }); } return out; };
  const LAMB = +(process.env.LAM || 3), pcv = cv(X, keys, LAMB, keys.map(k => SIGN[k] ?? 1)), cvOff = mean(pcv.map((p, i) => Math.abs(p - got[i].y))); const pv2 = cv(r => [Math.log10(Math.max(0.03, r.d.v2))], ["v2"], 1); console.log(report("each level left out, v2 alone", pv2, got)); console.log(report("each level left out, ALL", pcv, got));
  console.log(keys.map((k, i) => [k, +M.w[i].toFixed(2)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(q => q.join(" ")).join(", "));
  // the same for a PIECE, from what a piece has (no share upside down, no changes of mode): what every part of such a level is like (tools/ratesections.js, tools/ratebuild.js)
  const pk = ["steady", "tight", "cps", "cpsPeak", "speed", "room"], XP = r => { const f = R.features(r.d, { as: 75 }); return pk.map(k => f[k] == null ? NaN : f[k]); }, MP = ridge(L.map(XP), L.map(r => r.y), +(process.env.LAM || 3), pk.map(() => 1)); console.log(report("piece features only, TEST", T.map(r => say(MP, XP(r))), T)); console.log(pk.map((k, i) => k + " " + MP.w[i].toFixed(2)).join(", "));
  if (process.argv.includes("--miss")) T.map((r, i) => [pt[i] - r.y, r]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, +process.argv[process.argv.indexOf("--miss") + 1] || 15).forEach(([e, r]) => console.log(`${r.id} ${r.name}: rated ${r.step}, we say ${R.stepName(r.y + e)} (v2 ${r.d.v2})`));
  if (process.argv.includes("--write")) fs.writeFileSync(FILE, JSON.stringify({ about: "tools/ratedfit.js --write: level -> rating step (0 = 2 stars .. 7 = 9 stars, 8 = easy demon .. 12 = extreme demon)", at: new Date().toISOString(), learn: L.length, test: T.length, testRank: +spearman(pt, T.map(r => r.y)).toFixed(3), testOff: +mean(pt.map((p, i) => Math.abs(p - T[i].y))).toFixed(2), levels: got.length, v2Rank: +spearman(pv2, got.map(r => r.y)).toFixed(3), v2Off: +mean(pv2.map((p, i) => Math.abs(p - got[i].y))).toFixed(2), cvRank: +spearman(pcv, got.map(r => r.y)).toFixed(3), cvOff: +cvOff.toFixed(2), apart: nearApart(got, { keys, ...M }), keys, ...M, piece: { keys: pk, ...MP }, typical: typical(got, keys) }) + "\n");
}
module.exports = { rows, ridge, say, spearman };
if (require.main === module) main();
