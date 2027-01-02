// THE NEUTRAL JUDGE: what players would rate a level, by putting it beside real rated levels, part by part. It is given the level's measured
// play (tools/ratedscore.js) and nothing else: not who made it, not what rating was wanted (tools/ratejudge.js keeps it so).
// Evgeni 2027-01-01: "a judge would be neutral and see according to other ratings ... some [sections] may be unbalanced, but that's also part of
// the difficulty assessments". Each 6 s part gets a hardness learned from the parts of rated levels; a level is the SHAPE of its parts (easiest
// to hardest, and how long), and its rating that of the rated levels with the nearest shape. DIFFICULTY.md "The neutral judge". Node and browser.
(function (GD) {
  "use strict";
  const R = typeof require !== "undefined" ? require("./rating.js") : GD.rating, WIN = 6, MODES = ["cube", "ship", "ball", "ufo", "wave", "robot", "spider", "swing"];
  const KEYS = ["steady", "tight", "cps", "cpsPeak", "speed", "turns", "mini", "dual"], QS = [0.1, 0.3, 0.5, 0.7, 0.9, 1], NEAR = 12;
  const share = (a, f) => a.length ? a.filter(f).length / a.length : 0, lg = x => Math.log10(Math.max(1e-3, x));
  const qn = (a, p) => { const i = p * (a.length - 1), l = Math.floor(i); return a[l] + (a[Math.min(a.length - 1, l + 1)] - a[l]) * (i - l); };
  // the level cut into 6 s parts; a part with nothing to do is a part too (empty)
  function parts(d) {
    const out = [], T = Math.max(d.secs, 1);
    for (let a = 0; a + WIN * 0.6 <= T || !a; a += WIN) { const b = Math.min(T, a + WIN), inn = t => t >= a && t < b, A = d.acts.filter(x => inn(x[0] / 240)), F = (d.fly || []).filter(f => inn(f[0] + 0.5));
      if (!A.length && !F.length) { out.push({ a, b, empty: true }); continue; }
      const f = R.features({ ...d, secs: b - a, acts: A, fly: F, turns: [], stray: [] }, { as: 75 }), ms = {}; for (const x of A) ms[x[3]] = (ms[x[3]] || 0) + 1; for (const x of F) ms[x[1]] = (ms[x[1]] || 0) + 1.5;
      // how much of it one click decides ("it's only timings", Evgeni on GDLM 141)
      const I = R.items({ ...d, acts: A, fly: F }), c = I.map(i => R.priced(i, 10 ** -f.steady)), lone = c.length ? Math.max(...c) / (c.reduce((q, r) => q + r, 0) || 1) : 1;
      const taps = A.filter(x => x[1] !== "r" && x[10] !== "double" && !x[11]);
      const air = A.map((x, i) => [x, R.told(A, i)]).filter(q => AIR[q[0][3]] && q[0][10] !== "double" && !q[0][11]);
      out.push({ a, b, air: air.length, own: air.filter(q => q[1] < 0.55).length, mode: Object.entries(ms).sort((p, q) => q[1] - p[1])[0][0], lone, x: { steady: f.steady, tight: f.tight, cps: f.cps, cpsPeak: f.cpsPeak, speed: f.speed, turns: (d.turns || []).filter(x => inn(x[0] / 240)).length / (b - a), mini: share(taps, x => x[6]), dual: share(taps, x => x[7]) } }); }
    return out;
  }
  // WHAT DOES NOT COUNT (Evgeni 2027-01-02: "a lot of spam ... fake CPS and not real difficulty"). Clicks a second in a ship, wave or swing: tapping to
  // stay in the air; what such a part asks is in how tight its path is (steady, tight). And how much of a part is upside down: hard levels have more of
  // it, but a plain row of blocks is no harder on its head. Without the two, held-out levels come out as near as with them (1.26 and 1.28 steps), and
  // GDLM 141, built to please the judge, lost most of a step. Few rated levels have a swing: it is read as a ship.
  const AIR = { ship: 1, wave: 1, swing: 1 }, kin = m => m === "swing" ? "ship" : m;
  const vec = p => KEYS.map(k => AIR[p.mode] && /^cps/.test(k) ? 0 : p.x[k]).concat(MODES.map(m => m === kin(p.mode) ? 1 : 0), ["cube", "ball", "ufo"].map(m => m === p.mode ? p.x.cps : 0));
  const lin = (m, v) => m.my + v.reduce((s, x, j) => s + m.w[j] * (x - m.mu[j]) / m.sd[j], 0);
  // how many of its clicks come within half a second of a change of mode, speed, gravity or size: what such a click asks is to have read the change (302 levels held out, split four ways: 0.02 to 0.04 steps nearer each time)
  const afterChange = d => { const T = (d.turns || []).map(t => Array.isArray(t) ? t[0] : t.tick != null ? t.tick : t).sort((a, b) => a - b), end = T.length >= 40 ? T[T.length - 1] + 120 : Infinity;   // (only the first 40 changes are kept)
    return share(d.acts.filter(a => a[0] < end), a => { let k = 0; while (k < T.length && T[k] <= a[0]) k++; return k > 0 && a[0] < T[k - 1] + 120; }); };
  function shape(d, P, W) { const h = (W || parts(d)).map(w => w.empty ? -1 : lin(P, vec(w))).sort((a, b) => a - b); return QS.map(q => qn(h, q)).concat(lg(d.secs) * 6, h.reduce((a, b) => a + b, 0) / h.length).concat(3 * afterChange(d)); }
  // a part's hardness read as a rating: of all rated levels' parts it is harder than so many in a hundred; the rating harder than as many levels
  function asStep(h, scale) { const n = scale.length - 1; if (h <= scale[0][0]) return scale[0][1]; for (let i = 0; i < n; i++) { const [p, q] = [scale[i], scale[i + 1]]; if (h <= q[0]) return p[1] + (q[1] - p[1]) * (h - p[0]) / Math.max(1e-6, q[0] - p[0]); } return scale[n][1]; }
  function near(v, M, skip) { return M.levels.filter(l => l.id !== skip).map(l => [Math.sqrt(l.v.reduce((s, x, j) => s + ((x - v[j]) / M.sd[j]) ** 2, 0)), l]).sort((a, b) => a[0] - b[0]).slice(0, NEAR); }
  // clicks a second the same mode asks in levels of a rating
  function usual(M, mode, step) { const u = M.usual && M.usual[mode]; return u ? u[Math.max(0, Math.min(12, Math.round(step)))] : null; }
  function judge(d, M, skip) {
    const W = parts(d), v = shape(d, M.part, W), N = near(v, M, skip), w = N.map(q => 1 / (0.5 + q[0])), k = N.reduce((s, q, i) => s + w[i] * q[1].y, 0) / w.reduce((a, b) => a + b, 0), step = (k + lin(M.whole, v)) / 2;
    const P = W.map(p => p.empty ? { a: p.a, b: p.b, empty: true, step: -1 } : { a: p.a, b: p.b, mode: p.mode, cps: p.x.cps, air: p.air, own: p.own, ms: 10 ** -p.x.steady, lone: p.lone, usual: usual(M, p.mode, step), step: asStep(lin(M.part, vec(p)), M.scale) });
    return { step, name: R.stepName(step), parts: P, like: N.map(q => ({ name: q[1].name, step: q[1].y, far: q[0] })), shape: v };
  }
  Object.assign(GD, { judge: { parts, vec, shape, judge, usual, asStep, lin, qn, KEYS, MODES, QS, WIN } });
  if (typeof module !== "undefined") module.exports = GD.judge;
})(typeof module !== "undefined" ? {} : (window.GD = window.GD || {}));
