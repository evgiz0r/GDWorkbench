// WAVES MADE OF MOTIFS: GEN.motifwave (Evgeni 2026-12-23 on the full Hellgate: "the wave is pretty bad still"; on the night ski
// the same day: "the wave needs some more space and more sliding ... some variety, some going through more open spaces").
//
//   node tools/wavemotif.js show [--seeds 3] [--cols 70] [--tier normal]   text maps
//   sectiongen.make("motifwave", {cols, seed, tier, bpm, entry, motifs: ["open", "tube", ...]})
//
// GEN.wave draws its legs one at a time and fits a wobbling tunnel round them: small uneven teeth low in the band. Here a piece
// is a row of MOTIFS, each a phrase of legs in HALF BEATS (every press and release on the beat) with walls of its own kind:
//   open    a high room, flat floor and roof with hazards on them; a diamond stands inside each turn and the wave flies round it
//   tube    walls parallel to the flight, the same gap all the way: a clean zigzag lane
//   peaks   mountains under the flight, the roof high and open, saws in the dips
//   teeth   the other way round: long teeth from the roof, the floor low
//   slide   down onto the floor, along it under a block that hangs two rows over it, and off again: the one place the wave slides
// NO SLIDE WITHOUT A REASON (Evgeni 2026-12-23, the full Hellgate: "we are sliding way too much, and visibly I can tell that you can
// slide, and there is no reason to ... Sliding is done when there is really almost no way to avoid it ... either very close corridor or
// that you actually need to slide to pass some gap"): the flight weaves from its first beat, turns in the air over floors of blocks
// with no D tile on them (they kill), and touches the floor only under a slide motif's hanging block and on its last columns before
// the next portal. D tiles lie on the entry's grace room (a player who lets go lives), a forced slide and the way out, nowhere else.
// Neighbouring motifs differ. The walls are the flight shifted by whole rows, so every slope is one clean 45-degree line.
"use strict";
const LEGS = {   // legs in half beats, the first one going up; every row starts and ends where the flight can carry on
  open:  [[3, 3, 2, 2], [4, 2, 1, 3], [2, 2, 3, 3], [4, 4]],
  tube:  [[2, 2, 1, 1], [2, 1, 1, 2], [1, 1, 2, 2], [3, 1, 1, 3]],
  peaks: [[2, 2, 2, 2], [3, 1, 1, 3], [1, 1, 2, 2]],
  teeth: [[3, 2, 1, 2], [3, 1, 2, 4], [4, 2, 1, 3]],
  slide: [[2, 2], [3, 3]],
};
// what fills the beats left before the way out when no whole phrase fits (Evgeni's full Hellgate, 2026-12-23: a 6.6 s wave slid along
// the floor for its last 3.3 s with nothing to press)
const FILL = [[2, 1, 1, 2], [2, 2], [1, 1, 1, 1], [1, 1]];
function make(o, X) {
  const { ctx, clamp } = X, C = ctx(Object.assign({ cols: 60 }, o), 10), { R, d, mix, W, entry } = C;
  const b0 = entry(0, 5), bandLo = Math.max(0, Math.floor(((b0 + 1) * 30 + 15 - 150) / 30)), H = bandLo + 10;
  const sp = +o.speed || 1, CPS = 311.58 / 30 * sp, bpm = +o.bpm || 120, hb = 30 / bpm * CPS / sp;   // columns a half beat (columns are base-speed time)
  let q = hb; while (q > 2.9) q /= 2; while (q < 1.45) q *= 2;                                         // legs of 1.5-3 rows a unit, whatever the song
  const lo = bandLo + 0.34, low = bandLo + 1.9, hi = H - 1.9, g = (o.gapRows ?? mix(2.3, 1.5));                          // rows of air to a tube's wall
  const room = Math.max(5, Math.ceil(0.55 * CPS)), names = Array.isArray(o.motifs) && o.motifs.length ? o.motifs : null;
  let best = null;
  for (let tryN = 0; tryN < 90; tryN++) {
    // ---- the flight: [column, row] corners and the motif of each stretch
    const V = [[0, b0 + 0.34]], zones = []; let c = Math.ceil(Math.min(room, 2.2 * Math.max(1, sp * 0.8)) / q) * q, y = b0 + 0.34, last = null, mi = 0, ok = true, slid = 0;
    V.push([c, y]); let up = true;
    const endAt = W - 2;
    while (ok) {
      const left = endAt - c; if (left < (y - lo) + 1.9 * q) break;
      let pick = null; const pool = names ? [names[mi % names.length]] : R.shuffle ? R.shuffle(Object.keys(LEGS)) : Object.keys(LEGS).sort(() => R() - 0.5);
      for (const nm of pool.concat("fill")) { if (nm === last && !names || nm === "slide" && slid) continue;
        for (const row of nm === "fill" ? FILL : LEGS[nm].slice().sort(() => R() - 0.5)) { let yy = y, u = up, cc = c, fit = true; const pts = [];
          for (const k of row) { let len = k * q; if (u && yy + len > hi) len = Math.floor((hi - yy) / q * 2) / 2 * q; if (!u && yy - len < low) len = Math.floor((yy - low) / q * 2 + 1e-6) / 2 * q; if (len < 0.95 * q) { fit = false; break; }
            yy += u ? len : -len; cc += len; pts.push([cc, yy]); u = !u; }
          if (!fit) continue; if (nm === "slide") { if (pts[pts.length - 1][1] > lo + 0.02) { const p = pts[pts.length - 1]; p[0] += p[1] - lo; p[1] = lo; } cc = pts[pts.length - 1][0]; const sl = (3.4 + 1.6 * R()) * Math.max(1, sp * 0.75), x1 = Math.ceil((cc + sl) / q) * q; pts.push([x1, lo]); cc = x1; yy = lo; u = true; }
          if (cc + (yy - lo) > endAt) continue;
          pick = { nm: nm === "fill" ? (last === "tube" ? "peaks" : "tube") : nm, pts, u, cc, yy }; break; }
        if (pick) break; }
      if (!pick) break;
      zones.push({ nm: pick.nm, a: c, b: pick.cc }); V.push(...pick.pts); c = pick.cc; y = pick.yy; up = pick.u; last = pick.nm; mi++; if (pick.nm === "slide") { slid = 1; const e = V[V.length - 1], a = V[V.length - 2]; zones[zones.length - 1].flat = [a[0], e[0]]; } }
    // the way out: down to the floor and along it to the end
    if (up) { const len = Math.min(Math.max(q, Math.floor((W - 1.2 - c - (y - lo)) / 2 / q * 2) / 2 * q), Math.floor((hi - y) / q * 2) / 2 * q); if (len < 0.9 * q) continue; V.push([c + len, y + len]); c += len; y += len; }
    if (c + (y - lo) > W - 1) continue; if (y > lo + 0.01) V.push([c + y - lo, lo]); V.push([W, lo]);
    if (zones.length < 1) return null;
    const Y = x => { for (let i = 1; i < V.length; i++) if (x <= V[i][0]) { const [a, ya] = V[i - 1], [b, yb] = V[i]; return b === a ? yb : ya + (yb - ya) * (x - a) / (b - a); } return lo; };
    const zoneAt = x => (zones.find(z => x >= z.a && x < z.b) || {}).nm || null;
    // ---- the walls at whole columns (rows of the floor's top / the roof's under side), one row a column at most
    const F = [], T = [], rest = bandLo;
    for (let n = 0; n <= W; n++) { const yy = Y(n), z = n <= room ? "in" : zoneAt(n) || "out";
      const rest1 = z === "out" ? rest : rest + 1, under = Math.max(rest1, Math.floor(yy - g)), over = Math.min(H, Math.ceil(yy + g));
      F.push(z === "in" ? b0 : z === "open" || z === "teeth" || z === "slide" ? (yy < low - 0.2 ? rest : rest1) : under);
      T.push(z === "in" ? H : z === "open" || z === "peaks" || z === "slide" ? H - 1 : Math.min(H - 1, over)); }
    const calm = (A, s) => { for (let k = 0; k < 2; k++) { for (let n = 1; n <= W; n++) A[n] = s > 0 ? Math.min(A[n], A[n - 1] + 1) : Math.max(A[n], A[n - 1] - 1); for (let n = W - 1; n >= 0; n--) A[n] = s > 0 ? Math.min(A[n], A[n + 1] + 1) : Math.max(A[n], A[n + 1] - 1); } };
    calm(F, 1); calm(T, -1); F[0] = F[1] = b0;
    for (let n = 2; n <= room; n++) F[n] = b0; for (let n = room + 1; n <= W; n++) if (F[n] < F[n - 1] - 1) F[n] = F[n - 1] - 1;
    // a slide's floor, and the block that forces it: two rows over the floor from where the flight touches down to where it leaves
    for (const z of zones) if (z.flat) { for (let n = Math.max(room + 1, Math.ceil(z.flat[0] - 1)); n <= Math.min(W, Math.floor(z.flat[1] + 1)); n++) F[n] = rest;
      for (let n = Math.ceil(z.flat[0] + 0.2); n <= Math.floor(z.flat[1] - 0.2); n++) T[n] = F[n] + 2; }
    for (let n = 0; n <= W; n++) if (T[n] - F[n] < 2 || Y(n) - F[n] < 0.3 || T[n] - Y(n) < 0.8) ok = false; if (!ok) continue;
    const G = Array.from({ length: H }, () => Array(W).fill(".")), put = (cc, r, t) => { if (cc >= 0 && cc < W && r >= 0 && r < H) G[H - 1 - r][cc] = t; }, at = (cc, r) => r < 0 || r >= H ? "#" : cc < 0 || cc >= W ? "." : G[H - 1 - r][cc];
    for (let n = 0; n < W; n++) { const a = F[n], b = F[n + 1], ta = T[n], tb = T[n + 1];
      for (let r = 0; r < Math.min(a, b); r++) put(n, r, "#"); if (b === a + 1) put(n, a, "/"); else if (b === a - 1) put(n, b, "\\");
      for (let r = Math.max(ta, tb); r < H; r++) put(n, r, "#"); if (tb === ta - 1) put(n, tb, "7"); else if (tb === ta + 1) put(n, ta, "r"); }
    // ---- the diamonds of an open room: inside each turn, as far off the flight as the walls of a tube
    const clear = (cc, r, m) => { for (let x = cc - m; x <= cc + 1 + m; x += 0.25) { const yy = Y(x); if (yy > r - m && yy < r + 1 + m) return false; } return true; };
    const gems = [];
    for (let i = 1; i < V.length - 1; i++) { const [vc, vy] = V[i]; const z = zoneAt(vc - 0.1); if (z !== "open" && z !== "peaks") continue;
      const top = V[i - 1][1] < vy && V[i + 1][1] < vy, bot = V[i - 1][1] > vy && V[i + 1][1] > vy; if (!top && !bot) continue; if (z === "peaks" && !bot) continue;
      for (const rad of [2, 1]) { const cy = Math.round(vy + (top ? -1 : 1) * (rad + (g - 0.7) * 1.42)), cx = Math.round(vc); let free = cy - rad >= F[clamp(cx, 0, W)] + (z === "open" ? 0 : 1) && cy + rad <= T[clamp(cx, 0, W)] ;
        for (let a = -rad; a < rad && free; a++) for (let b = -rad; b < rad && free; b++) { const da = a < 0 ? -a : a + 1, db = b < 0 ? -b : b + 1; if (da + db > rad + 1) continue; if (at(cx + a, cy + b) !== ".") free = false; }
        for (let k = 0; k < 4 * rad && free; k++) for (const [px, py] of [[k / 4 - rad, k / 4], [k / 4, rad - k / 4], [rad - k / 4, -k / 4], [-k / 4, k / 4 - rad]]) if (Math.abs(Y(cx + px) - cy - py) < g * 0.62) free = false;
        if (!free) continue; if (z === "peaks") { if (at(cx, cy) === ".") put(cx, cy, "o"); gems.push([cx, cy, 0]); break; }
        for (let a = -rad; a < rad; a++) for (let b = -rad; b < rad; b++) { const da = a < 0 ? -a : a + 1, db = b < 0 ? -b : b + 1; if (da + db > rad + 1) continue;
          put(cx + a, cy + b, da + db <= rad ? "#" : b >= 0 ? (a < 0 ? "/" : "\\") : (a < 0 ? "7" : "r")); }
        gems.push([cx, cy, rad]); break; } }
    // ---- hazards on the flats the flight never comes near: runs of spikes in the rooms (never on the grace room or a slide)
    const HZ = d < 0.35 ? 1.5 : 1.1;
    for (let n = room + 2; n < W - 4; n++) { const z = zoneAt(n + 0.5); if (!z) continue;
      if (F[n] === F[n + 1] && at(n, F[n]) === "." && clear(n, F[n], HZ)) put(n, F[n], "^");
      if (T[n] === T[n + 1] && at(n, T[n] - 1) === "." && clear(n, T[n] - 1, HZ)) put(n, T[n] - 1, "v"); }
    // a low peak needs its press too: a hazard on the floor right under it, so sliding on along the floor dies (without it the whole
    // press was skippable, and sectiongen's forceAll took it out: waves with 2 s of floor at their end)
    for (let i = 1; i < V.length - 1; i++) { const [vc, vy] = V[i], n = Math.floor(vc); if (!(V[i - 1][1] < vy - 0.5 && V[i + 1][1] < vy - 0.5) || n <= room + 1 || n >= W - 1) continue;
      const fl = F[n]; if (F[n + 1] !== fl || vy - fl > 5.5 || at(n, fl) !== ".") continue;
      let far = 9; for (let x = n - 3; x <= n + 4; x += 0.1) far = Math.min(far, Math.hypot(x - n - 0.5, Y(x) - fl - 0.4)); if (far >= 0.95) put(n, fl, "^"); }
    // D tiles where the flight rides a floor of blocks (a wave only slides on a D block)
    for (let n = 0; n < W; n++) if (F[n] > 0 && F[n] === F[n + 1] && at(n, F[n]) === "." && (n < room || Math.min(Y(n), Y(n + 1)) - F[n] < 0.5 && (n >= W - 5 || zones.some(z => z.flat && n + 1 > z.flat[0] && n < z.flat[1])))) put(n, F[n], "D");
    const ev = []; for (let i = 1; i < V.length - 1; i++) { const rise = V[i + 1][1] > V[i][1] + 1e-6, was = V[i][1] > V[i - 1][1] + 1e-6; if (rise && !was) ev.push([V[i][0], null]); else if (!rise && was) ev[ev.length - 1][1] = V[i][0]; }
    const presses = ev.map(p => [+p[0].toFixed(4), +(p[1] ?? W).toFixed(4)]);
    const path = []; for (let x = 0; x <= W; x += 0.35) path.push([+x.toFixed(2), +(Y(x) - 0.5).toFixed(2)]);
    // the try with the least floor under it: columns slid with nothing forcing it, and presses to do
    let slide = 0; for (let x = 0; x < W; x += 0.25) if (Math.abs(Y(x + 0.25) - Y(x)) < 0.01 && !zones.some(z => z.flat && x >= z.flat[0] && x < z.flat[1])) slide += 0.25;
    const score = slide - 0.35 * presses.length - (names ? 0 : new Set(zones.map(z => z.nm)).size);
    if (!best || score < best.score) best = { score, z: { map: G.map(l => l.join("")), mode: "wave", presses, path, roomIn: room, slide, motifs: zones.map(z => z.nm) } }; if (tryN > 30 && best.z.slide < 5) break; }
  return best && best.z; }
module.exports = { make, LEGS };
if (require.main === module) { const SG = require("./sectiongen.js"), arg = (k, v) => { const i = process.argv.indexOf("--" + k); return i < 0 ? v : process.argv[i + 1]; };
  for (let sd = 1; sd <= +arg("seeds", 3); sd++) { const z = SG.make("motifwave", { seed: sd, cols: +arg("cols", 70), tier: arg("tier", "normal"), bpm: 145 }); console.log(sd, z ? `${z.motifs} ${z.presses.length} presses, slides ${z.slide} cols with no reason ${z.planDies ? "DIES " + JSON.stringify(z.planDies) : ""}\n${z.map.join("\n")}` : "none"); } }
