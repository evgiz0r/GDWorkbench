// THE NEUTRAL JUDGE: what players would rate a level, by putting it beside real rated levels, part by part. It is given the level's measured
// play (tools/ratedscore.js) and nothing else: not who made it, not what rating was wanted (tools/ratejudge.js keeps it so).
// Evgeni 2027-01-01: "a judge would be neutral and see according to other ratings ... some [sections] may be unbalanced, but that's also part of
// the difficulty assessments". Each 6 s part gets a hardness learned from the parts of rated levels; a level is the SHAPE of its parts (easiest
// to hardest, and how long), and its rating that of the rated levels with the nearest shape. DIFFICULTY.md "The neutral judge". Node and browser.
(function (GD) {
  "use strict";
  const R = typeof require !== "undefined" ? require("./rating.js") : GD.rating, WIN = 6, MODES = ["cube", "ship", "ball", "ufo", "wave", "robot", "spider", "swing"];
  const KEYS = ["steady", "tight", "cps", "cpsPeak", "speed", "turns", "up", "mini", "dual"], QS = [0.1, 0.3, 0.5, 0.7, 0.9, 1], NEAR = 12;
  const share = (a, f) => a.length ? a.filter(f).length / a.length : 0, lg = x => Math.log10(Math.max(1e-3, x));
  const qn = (a, p) => { const i = p * (a.length - 1), l = Math.floor(i); return a[l] + (a[Math.min(a.length - 1, l + 1)] - a[l]) * (i - l); };
  // the level cut into 6 s parts; a part with nothing to do is a part too (empty)
  function parts(d) {
    const out = [], T = Math.max(d.secs, 1);
    for (let a = 0; a + WIN * 0.6 <= T || !a; a += WIN) { const b = Math.min(T, a + WIN), inn = t => t >= a && t < b, A = d.acts.filter(x => inn(x[0] / 240)), F = (d.fly || []).filter(f => inn(f[0] + 0.5));
      if (!A.length && !F.length) { out.push({ a, b, empty: true }); continue; }
      const f = R.features({ ...d, secs: b - a, acts: A, fly: F, turns: [], stray: [] }, { as: 75 }), ms = {}; for (const x of A) ms[x[3]] = (ms[x[3]] || 0) + 1; for (const x of F) ms[x[1]] = (ms[x[1]] || 0) + 1.5;
      const taps = A.filter(x => x[1] !== "r" && x[10] !== "double" && !x[11]);
      out.push({ a, b, mode: Object.entries(ms).sort((p, q) => q[1] - p[1])[0][0], x: { steady: f.steady, tight: f.tight, cps: f.cps, cpsPeak: f.cpsPeak, speed: f.speed, turns: (d.turns || []).filter(x => inn(x[0] / 240)).length / (b - a), up: share(taps, x => x[5] && !/ball|spider|swing/.test(x[3])), mini: share(taps, x => x[6]), dual: share(taps, x => x[7]) } }); }
    return out;
  }
  const vec = p => KEYS.map(k => p.x[k]).concat(MODES.map(m => m === p.mode ? 1 : 0), MODES.slice(0, 5).map(m => m === p.mode ? p.x.cps : 0));
  const lin = (m, v) => m.my + v.reduce((s, x, j) => s + m.w[j] * (x - m.mu[j]) / m.sd[j], 0);
  function shape(d, P, W) { const h = (W || parts(d)).map(w => w.empty ? -1 : lin(P, vec(w))).sort((a, b) => a - b); return QS.map(q => qn(h, q)).concat(lg(d.secs) * 6, h.reduce((a, b) => a + b, 0) / h.length); }
  // a part's hardness read as a rating: the rating whose levels' middle part is this hard
  function asStep(h, mid) { const n = mid.length - 1; if (h <= mid[0]) return Math.max(-1, (h - mid[0]) / Math.max(0.15, mid[1] - mid[0])); for (let i = 0; i < n; i++) if (h <= mid[i + 1]) return i + (h - mid[i]) / Math.max(1e-6, mid[i + 1] - mid[i]); return Math.min(13, n + (h - mid[n]) / Math.max(0.15, mid[n] - mid[n - 1])); }
  function near(v, M, skip) { return M.levels.filter(l => l.id !== skip).map(l => [Math.sqrt(l.v.reduce((s, x, j) => s + ((x - v[j]) / M.sd[j]) ** 2, 0)), l]).sort((a, b) => a[0] - b[0]).slice(0, NEAR); }
  function judge(d, M, skip) {
    const W = parts(d), v = shape(d, M.part, W), N = near(v, M, skip), w = N.map(q => 1 / (0.5 + q[0])), k = N.reduce((s, q, i) => s + w[i] * q[1].y, 0) / w.reduce((a, b) => a + b, 0), step = (k + lin(M.whole, v)) / 2;
    const P = W.map(p => p.empty ? { a: p.a, b: p.b, empty: true, step: -1 } : { a: p.a, b: p.b, mode: p.mode, cps: p.x.cps, ms: 10 ** -p.x.steady, step: asStep(lin(M.part, vec(p)), M.mid) });
    return { step, name: R.stepName(step), parts: P, like: N.map(q => ({ name: q[1].name, step: q[1].y, far: q[0] })), shape: v };
  }
  Object.assign(GD, { judge: { parts, vec, shape, judge, asStep, lin, qn, KEYS, MODES, QS, WIN } });
  if (typeof module !== "undefined") module.exports = GD.judge;
})(typeof module !== "undefined" ? {} : (window.GD = window.GD || {}));
