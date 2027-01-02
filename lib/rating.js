// What makes a level hard for a person, and how hard: the level's measured route (tools/ratedscore.js) -> features a player would name,
// -> the rating players would give it (2 to 9 stars, easy .. extreme demon), and its choke points with their reasons.
// The model is fitted on rated levels (tools/ratedfit.js, knowledge/rating_model.json); DIFFICULTY.md "Ratings". Node and browser.
(function (GD) {
  "use strict";
  const TPS = 240, FLIP = { ball: 1, spider: 1, swing: 1 }, FLY = { ship: 1, wave: 1, ufo: 1, swing: 1 }, STEPS = ["2", "3", "4", "5", "6", "7", "8", "9", "easy", "medium", "hard", "insane", "extreme"];
  const SPEED = [0.807, 1, 1.243, 1.502, 1.849];   // of the 1x run
  const stepName = y => { const i = Math.max(0, Math.min(12, Math.round(y))); return i < 8 ? STEPS[i] + " stars" : STEPS[i] + " demon"; };
  const stepOf = s => STEPS.indexOf(String(s).toLowerCase().replace(/ ?(stars?|demon)/, "").trim());
  
  function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; }
  const cost = (w, s) => -Math.log10(Math.max(1e-6, erf(Math.max(0.5, w) / 2 / (s * Math.SQRT2))));
  // HOW FREE A CLICK IS (Evgeni 2027-01-02: "spam ... fake CPS and not real difficulty"; the real levels' "path is much more defined"): its window against
  // the time between the input before it and the one after. 0.2 to 0.3 = the level says when; 0.6 and up = the rhythm is the player's own, tapped to
  // stay in the air. And such tapping makes its own "tight" windows: a click can never move past its neighbours. So in the flying modes a click
  // counts by how far the level decides it, in clicks a second and in how tight it is. (A ground click is asked for by what it jumps.)
  const FREE0 = 0.25;
  // a[14] = the press takes a dash orb: the orb says when (2027-01-02, the flying-paths thread).
  function told(A, i) { const a = A[i]; if (!FLY[a[3]] || a[14]) return 1; const p = i ? Math.max(A[i - 1][0], a[0] - TPS) : a[0] - TPS, n = i < A.length - 1 ? Math.min(A[i + 1][0], a[0] + TPS) : a[0] + TPS;
    return Math.max(0, Math.min(1, (1 - a[2] / Math.max(20, (n - p) / TPS * 1000)) / (1 - FREE0))); }
  // A CLICK YOU CAN BUFFER (Evgeni 2027-01-02 on Claude Slop's hard part: "that blue orb timings that you cannot buffer"): pressed FREE_EARLY ms too soon and held it still works (before a landing, before an
  // orb), so it asks for no timing. On 130 rated levels the tightest tenth of such clicks says nothing about the rating (rank 0.04), that of the others much (0.66); without them held-out levels come out a little
  // nearer (1.19 steps against 1.23). d.buf = [tick, ms early] per press (tools/ratedscore.js buffers); a level measured before it has none.
  const FREE_EARLY = 150, buffered = e => e >= FREE_EARLY ? 1e4 : 0;
  // one list for clicks and flight: {t s, ms window or null, room units or null, n share of a second, mode ...}
  // (no room at all is a ship sliding along a wall, which costs nothing: Hazardsector 2, a medium demon, came out past extreme on two such seconds)
  function items(d) {
    const out = [], A = d.acts, B = d.buf && (d.buf._m || Object.defineProperty(d.buf, "_m", { value: new Map(d.buf) })._m);
    A.forEach((a, i) => { const [tick, type, ms, mode, sp, up, mini, dual, sw, late, bug, held] = a; if (bug === "double" || held) return;
      if (FLY[mode] && mode !== "wave") return;   // a ship's clicks are the route's choice: its flight is priced by its room
      out.push({ t: tick / TPS, ms: bug === "tiny" ? 17 : Math.max(12, ms) / Math.max(0.1, told(A, i)) + buffered(B && B.get(tick)), mode, sp, up, mini, dual, sw: late ? null : sw, gap: i ? (tick - A[i - 1][0]) / TPS : 9, tap: type !== "r" }); });
    for (const [t, mode, slack, clear, sp, n] of d.fly || []) { if (mode === "wave") continue; out.push({ t: t + 0.5, room: Math.max(6, slack) / SPEED[sp == null ? 1 : sp], n: Math.min(1, (n || 60) / 60), mode, sp, fly: true }); }
    return out.sort((a, b) => a.t - b.t);
  }
  // what one item costs a player whose clicks spread s ms (his flying spreads in step: 20 units at 25 ms)
  const priced = (i, s) => i.fly ? i.n * cost(i.room, s * 0.8) : cost(i.ms, s);
  const total = (I, s) => I.reduce((c, i) => c + priced(i, s), 0);
  // the steadiness a player needs: the click spread (ms) at which one try in `tries` gets through
  function needed(I, tries) { const goal = Math.log10(tries || 100); let lo = 0.5, hi = 300; for (let k = 0; k < 40; k++) { const m = Math.sqrt(lo * hi); if (total(I, m) > goal) hi = m; else lo = m; } return Math.sqrt(lo * hi); }
  const share = (a, f) => a.length ? a.filter(f).length / a.length : 0;
  function peak(I, win, f) { let best = 0, at = 0; for (let i = 0, j = 0, s = 0; j < I.length; j++) { s += f(I[j]); while (I[j].t - I[i].t > win) s -= f(I[i++]); if (s > best) { best = s; at = I[i].t; } } return { best, at }; }
  const FEATURES = {
    steady: "how steady the hand must be for a clear in a hundred tries", choke: "the hardest 5 seconds against the rest", tight: "its tightest tenth of clicks and flying", cps: "clicks a second", cpsPeak: "clicks a second in the busiest 3 seconds",
    secs: "how long it is", speed: "how fast it runs", flown: "share flown (ship, ufo, swing)", wave: "share of wave clicks", room: "how narrow the flying is",
    upside: "share upside down (but ball, spider, swing, whose play is flipping)", dual: "share with two players", mini: "share mini", turns: "changes of mode, speed, gravity, size a minute", rests: "pauses a minute", stray: "how often a stray click kills", fastAfter: "clicks forced right after a change", late: "how late the hard part comes", hidden: "parts that move or hide" };
  // o.as: read a piece as if a level of that many seconds were made of it (its clicks as many a second, its difficulty that many times over)
  function features(d, o) {
    const as = o && o.as ? o.as / Math.max(3, d.secs) : 1, I = items(d), C = I.filter(i => !i.fly && i.tap), F = I.filter(i => i.fly), secs = Math.max(5, d.secs), s = needed(I, Math.pow(100, 1 / as)), W = I.map(i => priced(i, s)), tot = W.reduce((a, b) => a + b, 0) || 1, lg = x => Math.log10(Math.max(1e-3, x));
    const taps = d.acts.filter(a => a[1] !== "r" && a[10] !== "double" && !a[11]), T = d.acts.map((a, i) => ({ t: a[0] / TPS, n: told(d.acts, i), a })).filter(q => taps.includes(q.a)), asked = T.reduce((c, q) => c + q.n, 0), rm = F.map(i => i.room).sort((a, b) => a - b), eq = I.map(i => i.fly ? i.room / 0.8 : i.ms).sort((a, b) => a - b), q = (v, p) => v.length ? v[Math.floor(p * (v.length - 1))] : null;
    const sp = d.acts.length ? d.acts.reduce((n, a) => n + SPEED[a[4] == null ? 1 : a[4]], 0) / d.acts.length : 1, gaps = taps.slice(1).filter((a, i) => a[0] - taps[i][0] >= 1.5 * TPS).length;
    const f = { steady: -lg(s), choke: peak(I, 5, i => priced(i, s)).best / tot, tight: -lg(q(eq, 0.1) || 400), cps: asked / secs, cpsPeak: peak(T, 3, q => q.n).best / 3, secs: lg(o && o.as || secs), speed: sp,
      flown: F.reduce((n, i) => n + i.n, 0) / secs, wave: share(d.acts, a => a[3] === "wave"), room: rm.length ? -lg(q(rm, 0.1)) : null, upside: share(taps, a => a[5] && !FLIP[a[3]]), dual: share(taps, a => a[7]), mini: share(taps, a => a[6]),
      turns: lg(1 + (d.turns || []).length / secs * 60), rests: gaps / secs * 60, stray: share(d.stray || [], a => a[1]), fastAfter: share(C, i => i.sw != null && i.sw < 300), late: I.reduce((n, i, k) => n + W[k] * i.t, 0) / tot / secs, hidden: lg(1 + (d.hidden || 0)) };
    // (a piece says how steady, tight, quick and narrow its part is; how much of a whole level is upside down or changes mode it cannot)
    if (o && o.as) for (const k of ["choke", "late", "upside", "dual", "mini", "turns", "rests", "stray", "fastAfter", "flown", "wave", "hidden"]) f[k] = null;
    return f;
  }
  // where a run ends: the chance a try dies in each `win` seconds, at the steadiness this level asks; the worst places first, each
  // with the reasons a player would give. k places that do not overlap.
  const MODE_SAY = { cube: "cube", ship: "ship", ball: "ball", ufo: "UFO", wave: "wave", robot: "robot", spider: "spider", swing: "swing" };
  function chokes(d, k, win) {
    win = win || 4; const I = items(d), s = needed(I), W = I.map(i => priced(i, s)), tot = W.reduce((a, b) => a + b, 0) || 1, out = [], cand = [];
    for (let a = 0; a + win <= Math.max(win, d.secs) + 0.5; a += 0.5) { let c = 0; I.forEach((i, n) => { if (i.t >= a && i.t < a + win) c += W[n]; }); if (c > 0) cand.push([a, c]); }
    for (const [a, c] of cand.slice().sort((p, q) => q[1] - p[1])) { if (out.length >= (k || 3)) break; if (out.some(o => a < o.to && o.from < a + win)) continue; out.push({ from: a, to: a + win, share: c / tot, ...why(d, I, W, a, a + win, cand, c) }); }
    return { steadyMs: s, places: out };
  }
  function why(d, I, W, a, b, cand, c) {
    const inn = I.map((i, n) => [i, W[n]]).filter(([i]) => i.t >= a && i.t < b), cl = inn.filter(([i]) => !i.fly), fl = inn.filter(([i]) => i.fly), sum = v => v.reduce((t, q) => t + q[1], 0), r = [], all = sum(inn) || 1;
    const taps = d.acts.filter(q => q[1] !== "r" && q[10] !== "double" && q[0] / TPS >= a && q[0] / TPS < b), modes = {}; for (const [i, w] of inn) modes[i.mode] = (modes[i.mode] || 0) + w; const mode = (Object.entries(modes).sort((p, q) => q[1] - p[1])[0] || ["cube"])[0];
    const worst = cl.slice().sort((p, q) => q[1] - p[1])[0], lone = worst && worst[1] > 0.5 * all;
    if (sum(fl) > 0.45 * all) { const m = fl.slice().sort((p, q) => q[1] - p[1])[0][0], bl = m.room * SPEED[m.sp == null ? 1 : m.sp] / 30; r.push([bl > 4 ? "fly" : "narrow", `${bl > 4 ? "flying" : "narrow flying"} (${MODE_SAY[m.mode]}, about ${Math.max(0.1, m.room * SPEED[m.sp == null ? 1 : m.sp] / 30).toFixed(1)} blocks to spare)`]); }
    if (worst && sum(cl) > 0.4 * all) r.push(lone ? ["one", `one tight ${MODE_SAY[worst[0].mode]} click (${Math.round(worst[0].ms)} ms) among easy ones`] : ["tight", `several tight clicks in a row (tightest ${Math.round(Math.min(...cl.map(q => q[0].ms)))} ms)`]);
    if (taps.length / (b - a) >= 3.5) r.push(["fast", `fast clicking (${(taps.length / (b - a)).toFixed(1)} a second)`]);
    if (cl.some(([i, w]) => i.sw != null && i.sw < 300 && w > 0.2 * all)) r.push(["switch", "a click forced right after a portal"]);
    const sh = f => inn.filter(([i]) => f(i)).reduce((t, q) => t + q[1], 0) / all;
    if (sh(i => i.up) > 0.5) r.push(["upside", "upside down"]); if (sh(i => i.dual) > 0.5) r.push(["dual", "two players at once"]); if (sh(i => i.mini) > 0.5) r.push(["mini", "mini"]); if (sh(i => i.sp >= 2) > 0.5) r.push(["speed", "fast speed"]);
    const before = cand.filter(q => q[0] + (b - a) <= a).reduce((m, q) => Math.max(m, q[1]), 0); if (a > 8 && c > 2 * before) r.push(["jump", "much harder than anything before it"]);
    if (a / d.secs > 0.7) r.push(["late", "late in the level, when a mistake costs the whole run"]);
    const st = (d.stray || []).filter(q => q[0] / TPS >= a && q[0] / TPS < b); if (st.length >= 8 && share(st, q => q[1]) > 0.7) r.push(["stray", "any extra click kills"]);
    return { mode, why: r };
  }
  function rate(d, M, o) { if (o && o.as && M.piece) M = M.piece; const f = features(d, o), y = M.my + M.keys.reduce((s, k, j) => s + (f[k] == null ? 0 : M.w[j] * (f[k] - M.mu[j]) / M.sd[j]), 0); return { step: y, name: stepName(y), features: f }; }
  Object.assign(GD, { rating: { told, STEPS, FEATURES, stepName, stepOf, items, priced, needed, features, peak, rate, chokes } });
  if (typeof module !== "undefined") module.exports = GD.rating;
})(typeof module !== "undefined" ? {} : (window.GD = window.GD || {}));
