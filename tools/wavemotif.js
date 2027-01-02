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
//   stairs  a tube that climbs in steps, up more than down, and dives at its end (or the other way round)
//   gates   long legs through pillars: one from the floor and one from the roof at the middle of a leg, a gap between them
//   slide   down onto the floor, along it for a quarter of a second under a block that hangs two rows over it, and off again
// A FASTER STRETCH: a piece of 55+ columns may play one motif at the next speed (a portal pair; its legs keep the half beats).
// NO SLIDE WITHOUT A REASON (Evgeni 2026-12-23, the full Hellgate: "we are sliding way too much, and visibly I can tell that you can
// slide, and there is no reason to ... Sliding is done when there is really almost no way to avoid it ... either very close corridor or
// that you actually need to slide to pass some gap"): the flight weaves from its first beat, turns in the air over floors of blocks
// with no D tile on them (they kill), and touches the floor only under a slide motif's hanging block and on its last columns before
// the next portal. D tiles lie on the entry's grace room (a player who lets go lives), a forced slide and the way out, nowhere else.
// Neighbouring motifs differ. The walls are the flight shifted by whole rows, so every slope is one clean 45-degree line.
"use strict";
const FAST_S = 2.4;   // seconds a faster stretch lasts at least (Evgeni 2026-12-23: "the switch up between speeds and mini games and stuff like that is too short")
// legs in HALF BEATS, the first one going up; a climb and the dive after it add up to whole half beats, so every press is on one
// (tests/sectiongen.js "beats": legs of 1.5 and 2.5 put 12 of 14 inputs beside the music)
const LEGS = {
  open:   [[3, 2, 2, 2], [2, 1, 2, 3], [2.5, 2.5, 2, 2], [2, 3, 3, 2], [3, 3], [3, 1, 2, 2]],
  tube:   [[2, 2, 1, 1], [1, 1, 2, 2], [2, 1, 1, 2], [1, 1, 1, 1], [2, 1, 1, 1, 1, 2]],
  stairs: [[2, 1, 2, 3], [2, 1, 1, 2], [2, 1, 2, 1, 1, 3], [3, 1, 1, 3], [1, 1, 2, 1, 1, 2]],
  peaks:  [[2, 2, 2, 2], [2, 1, 1, 2], [1, 1, 2, 2], [2, 2], [3, 3, 1, 1]],
  teeth:  [[3, 1, 1, 3], [3, 1, 2, 4], [2, 1, 2, 3], [1, 1, 3, 3], [2, 2, 3, 3]],
  gates:  [[3, 3, 2, 2], [2, 2, 3, 3], [2.5, 2.5, 2.5, 2.5], [3, 2, 2, 3], [2, 2, 2, 2]],
  slide:  [[2, 2], [2.5, 2.5]],
};
// what fills the beats left before the way out when no whole phrase fits (Evgeni's full Hellgate, 2026-12-23: a 6.6 s wave slid along
// the floor for its last 3.3 s with nothing to press)
// THE FORM OF A PIECE (Evgeni 2026-12-23, his play of the full Hellgate: "the path itself maybe is not so well defined as usually you have in
// the waves", "we're missing maybe in the gameplay sometimes some small repetitions"): letters are phrases (a motif with ITS legs), a
// letter that comes back is flown again exactly, from the same height. Three times at most
const FORMS = ["ABAB", "AABB", "AABA", "ABAC", "ABCAB", "AABCC", "ABBA"], KEEP = ["open", "gates"];   // KEEP: rooms with a flat floor and roof, once in a long piece at most
const FILL = [[2, 1, 1, 2], [2, 2], [1, 1, 1, 1], [1, 1]];
const TAP = 1.5;   // rows: the shortest climb a tap makes at the way out
const most = Z => Math.max(0, ...Object.values(Z.reduce((m, z) => (m[z.nm] = (m[z.nm] || 0) + 1, m), {})));   // phrases of its commonest kind
const row1 = (V, q) => { let n = 0, b = 0; for (let i = 1; i < V.length; i++) { n = Math.abs(V[i][1] - V[i - 1][1]) < 1.2 * q ? n + 1 : 0; b = Math.max(b, n); } return b; };   // the longest run of one-unit legs: a zigzag that never changes
function make(o, X) {
  const { ctx, clamp } = X, C = ctx(Object.assign({ cols: 60 }, o), 10), { R, d, mix, W, entry } = C;
  const b0 = entry(1, o.entry != null ? 20 : 5), bandLo = Math.max(0, Math.floor(((b0 + 1) * 30 + 15 - 150) / 30)), H = bandLo + 10;
  const sp = +o.speed || 1, CPS = 311.58 / 30 * sp, bpm = +o.bpm || 120, hb = +o.beatCols > 0 ? o.beatCols / 2 : 30 / bpm * CPS / sp;   // columns a half beat (typebuild hands the beat over in columns: read as
  // o.bpm only, every wave in a built level was pressed at 120 a minute whatever its song, 2026-12-23)
  const ph = o.bpm && Array.isArray(o.beats) && o.beats.length ? (o.beats[0].t ?? o.beats[0]) * 311.58 / 30 % hb : 0;   // the song's own half beats need not start with the piece (tools/swapsection.js)
  const quick = +o.paceMul >= 1.5;   // QUICK (2027-01-01, for an asked rating: every wave of ours clicked 1.2 times a second at Insane as at Easy, levels of 9 stars and up twice that and more): legs of a quarter beat
  let q0 = hb; while (q0 > 2.9) q0 /= 2; while (q0 < 1.45) q0 *= 2; if (quick && q0 > 1.9) q0 /= 2;
  // THE PATH SAYS WHEN TO TURN (Evgeni 2027-01-02 on GDLM 141: "a lot of spam", "the path is much more defined" in real levels; lib/rating.js told). A turn
  // may move by about half the free rows round the leg after it: where that is over half of the time between its neighbours the player taps a rhythm
  // of their own. So the walls come in with the legs (legAir: a share of the two legs that meet)
  const DEF = o.defined !== 0, AIRSHARE = mix(0.39, 0.3), BUSY = mix(0.05, 0.35) * (quick ? 0.8 : 1);                                         // legs of 1.5-3 rows a unit, whatever the song
  // the deepest a dive may end: 1.9 rows up, or a little less when that is where a whole number of beats takes it (at 120 a minute the entry
  // row left one leg up and one down as the whole wave: every seed the same)
  const deep = b0 + 0.34 - Math.floor((b0 + 0.34 - bandLo - 1.35) / q0) * q0, lo = bandLo + 0.34, low = Math.min(bandLo + 1.9, Math.max(bandLo + 1.35, deep - 0.01)), hi = H - 1.9, g0 = (o.gapRows ?? mix(2.3, 1.5));                          // rows of air to a tube's wall
  const room = Math.max(5, Math.ceil(0.55 * CPS)), names = Array.isArray(o.motifs) && o.motifs.length ? o.motifs : null;
  const SPD = [["0.5x", 0.807, "0"], ["1x", 1, "1"], ["2x", 1.243, "2"], ["3x", 1.502, "3"], ["4x", 1.849, "4"]], bi = SPD.findIndex(q => Math.abs(q[1] - sp) < 0.02), HALF = { "0": 17, "1": 17, "2": 25.5, "3": 32.5, "4": 32.5 };
  const canFast = o.speedGates !== 0 && W >= 7.5 * CPS && (bi === 0 || bi === 1) ? { k: SPD[bi + 1][1] / SPD[bi][1], on: SPD[bi + 1][2], off: SPD[bi][2] } : null;
  const wantFast = !!canFast && R() < 0.45;
  // the share of presses beside the half beats (a faster stretch moves what comes after its portals: the try that keeps the beat wins)
  const offBeat = P => P.filter(p => { const u = (p[0] - ph) / hb; return Math.abs(u - Math.round(u)) > 0.12; }).length / (P.length || 1);
  // (each seed has a phrase of its own it would rather start with and one it would rather hold: the best of 90 tries was the same piece for
  // seeds 1 and 4, 2026-12-23)
  const kinds = Object.keys(LEGS).filter(k => k !== "slide" && !KEEP.includes(k)), first = kinds[Math.floor(R() * kinds.length)], fav = kinds[Math.floor(R() * kinds.length)];
  let best = null; const all = [], z5 = q => q.z.slide < 5 && q.span >= 4.9; let good = 0;   // (most tries do not fit the length: 90 of them left 1-5 pieces to choose from)
  const slideOk = R() < 0.3, roomOk = W >= 55 && R() < 0.4;   // for the whole piece, not per try: the best try would nearly always have one
  for (let tryN = 0; tryN < 600; tryN++) { const form = FORMS[Math.floor(R() * FORMS.length)], idea = {};
    const g = o.gapRows != null || o.byCost === false ? g0 : Math.max(0.95, g0 * [1, 0.85, 0.7, 1.15, 0.58][tryN % 5]);   // each try its own rows of air: the price below picks
    // ---- the flight: [column, row] corners and the motif of each stretch
    const fast = wantFast && R() < 0.5 ? { i: 1 + Math.floor(R() * 2), k: canFast.k } : null;
    const V = [[0, b0 + 0.34]], zones = []; let c = ph + Math.max(ph ? 0 : 1, Math.round((Math.min(room, 2.2 * Math.max(1, sp * 0.8)) - ph) / q0)) * q0; if (c < 1.2) c += q0; let y = b0 + 0.34, last = null, mi = 0, ok = true, slid = 0;
    V.push([c, y]); let up = true;
    const endAt = W - 2;
    while (ok) {
      const fz = fast && mi >= fast.i && !fast.b, q = fz ? q0 * fast.k : q0; if (fz && fast.a == null) fast.a = c; if (fz && c - fast.a >= FAST_S * CPS * fast.k) { fast.b = c; continue; }
      const left = endAt - c; if (left < (y - lo) + 1.9 * q) break;
      let pick = null; const pool = names ? [names[mi % names.length]] : R.shuffle ? R.shuffle(Object.keys(LEGS)) : Object.keys(LEGS).sort(() => R() - 0.5);
      const L = names ? null : form[mi % form.length], again = L && idea[L], used = Object.values(idea).map(q => q.nm);
      for (const nm of (again ? [again.nm] : []).concat(pool, "fill")) { const back = again && nm === again.nm; if (!back && (nm === last || used.includes(nm)) && !names || nm === "slide" && (slid || !names && !slideOk)) continue;
        if (KEEP.includes(nm) && !names && (DEF && quick || !roomOk || !mi || zones.some(z => KEEP.includes(z.nm)))) continue;
        for (const row of nm === "fill" ? FILL : back ? [again.row] : LEGS[nm].slice().sort(() => R() - 0.5).flatMap(r => !mi && r[0] > 1 && hi - y < r[0] * q ? [r, [1, ...r.slice(1)]] : [r])) { let yy = y, u = up, cc = c, fit = true; const pts = [];
          // (a climb the roof cuts keeps its half beats, not whole ones only: else three rows over most flights were never used, 2026-12-24)
          for (const k of row) { const st = Number.isInteger(k) && !u ? 1 : 0.5; let len = k * q; if (u && yy + len > hi) len = Math.floor((hi - yy) / q / st + 1e-6) * st * q; if (!u && yy - len < low) len = Math.floor((yy - low) / q / st + 1e-6) * st * q; if (!u) { const odd = Math.abs((cc + len - c) / q % 1 - 0.5) < 0.1; if (odd) len += yy - len - 0.5 * q >= low && len < 1.6 * q ? 0.5 * q : -0.5 * q; }   // a cut climb: the dive takes the rest of the beat
            if (len < Math.max(0.95 * q, 0.6 * k * q)) { fit = false; break; }
            yy += u ? len : -len; cc += len; pts.push([cc, yy]); u = !u; }
          if (!fit) continue; if (nm === "slide") { if (pts[pts.length - 1][1] > lo + 0.02) { const p = pts[pts.length - 1]; p[0] += p[1] - lo; p[1] = lo; } cc = pts[pts.length - 1][0]; const x1 = (Math.ceil((cc + 1.7 * sp) / q0 * 2 - 1e-6) / 2) * q0;   // off it on the next half beat (or the one between)
            pts.push([x1, lo]); cc = x1; yy = lo; u = true; }
          if (cc + (yy - lo) > endAt) continue;
          pick = { row, back, nm: nm === "fill" ? (last === "tube" ? "peaks" : last === "peaks" ? "teeth" : "tube") : nm, pts, u, cc, yy }; break; }
        if (pick) break; }
      if (!pick) break;
      const same = pick.back && Math.abs(y - again.y) < 0.02 && up === again.up; if (L && !again && pick.nm !== "slide" && !KEEP.includes(pick.nm)) idea[L] = { nm: pick.nm, row: pick.row, y, up };
      zones.push({ nm: pick.nm, a: c, b: pick.cc, same }); V.push(...pick.pts); c = pick.cc; y = pick.yy; up = pick.u; last = pick.nm; mi++; if (pick.nm === "slide") { slid = 1; const e = V[V.length - 1], a = V[V.length - 2]; zones[zones.length - 1].flat = [a[0], e[0]]; } }
    // the way out: down to the floor and along it to the end
    // (its last climb as long as it takes to land right before the end: no floor left to slide along)
    if (fast && fast.a != null && !fast.b) fast.b = c;
    // (one last tap, let go as late as it can: the floor it lands on may lie on any row, not only the lowest, and a flight on its way down turns
    // once more first. Without it 12 pieces of 12 ended on 0.7 s of floor with nothing to do, 2026-12-24)
    let end = lo, tapped = false;
    { const drop = up ? 0 : Math.floor((y - low) / q0 * 2 + 1e-6) / 2 * q0; if (up || drop >= 0.95 * q0) { const c1 = c + drop, y1 = y - drop; let b = null;
      for (let e = lo; e <= y1 + 2.01; e++) { const len = (e - y1 + W - 1.2 - c1) / 2, D = W - 1.2 - c1 - len; if (len >= TAP && len <= 2 * q0 && y1 + len <= hi && D >= 1.5) b = { len, e }; }   // (the highest row that fits: the shortest way down)
      if (b) { if (drop) V.push([c1, y1]); V.push([c1 + b.len, y1 + b.len]); c = c1 + b.len; y = y1 + b.len; end = b.e; tapped = true; } } }
    if (up && !tapped) { let len = Math.min((W - 1.2 - c - (y - lo)) / 2, hi - y); len = Math.floor(len / q0 * 2 + 1e-6) / 2 * q0; 
      if (len >= 0.95 * q0) { V.push([c + len, y + len]); c += len; y += len; }
      else { const z = zones[zones.length - 1]; if (!z || z.flat || V.length < 5) continue; V.pop(); const p = V[V.length - 1], up1 = Math.max(0, Math.min(len, hi - p[1])); p[0] += up1; p[1] += up1; [c, y] = p; z.b = c; } }   // no room for a climb of its own: the last valley goes, one dive from the peak to the way out (no try fitted 50 columns from row 8 otherwise)
    if (c + (y - end) > W - 0.8) continue; if (y > end + 0.01) V.push([c + y - end, end]); V.push([W, end]); const landed = V[V.length - 2][0];
    if (zones.length < 1) continue;
    if (!names && zones[zones.length - 1].nm === "slide" && tryN < 400) continue;   // (a slide and then the way out's own floor: half a second along the ground)
    const Y = x => { for (let i = 1; i < V.length; i++) if (x <= V[i][0]) { const [a, ya] = V[i - 1], [b, yb] = V[i]; return b === a ? yb : ya + (yb - ya) * (x - a) / (b - a); } return end; };
    const zoneAt = x => (zones.find(z => x >= z.a && x < z.b) || {}).nm || null;
    // ---- the walls at whole columns (rows of the floor's top / the roof's under side), one row a column at most
    const legAir = x => { if (!DEF) return g; let i = 1; while (i < V.length - 1 && x > V[i][0]) i++; const L = k => k > 0 && k < V.length ? V[k][0] - V[k - 1][0] : 99, a = Math.min(L(i - 1) + L(i), L(i) + L(i + 1)); return Math.min(g, Math.max(0.75, AIRSHARE * a)); };
    const F = [], T = [], rest = bandLo;
    for (let n = 0; n <= W; n++) { const yy = Y(n), gl0 = legAir(n), gl = DEF && gl0 < g ? Math.max(0.62, gl0 - mix(0.25, 0.4)) : gl0, z = n <= room ? "in" : zoneAt(n) || "out";
      const rest1 = z === "out" ? rest : rest + 1, under = Math.max(rest1, Math.floor(yy - gl - (z === "teeth" ? DEF ? Math.min(0.7, 0.3 * gl) : 0.7 : 0))), over = Math.min(H, Math.ceil(yy + gl + (z === "peaks" ? DEF ? Math.min(0.7, 0.3 * gl) : 0.7 : 0)));
      F.push(z === "in" ? b0 : z === "open" || z === "gates" || z === "slide" ? (yy < low - 0.2 ? rest : rest1) : under);
      T.push(z === "in" ? H : z === "open" || z === "gates" || z === "slide" ? H - 1 : Math.min(H - 1, over)); }
    const calm = (A, s) => { for (let k = 0; k < 2; k++) { for (let n = 1; n <= W; n++) A[n] = s > 0 ? Math.min(A[n], A[n - 1] + 1) : Math.max(A[n], A[n - 1] - 1); for (let n = W - 1; n >= 0; n--) A[n] = s > 0 ? Math.min(A[n], A[n + 1] + 1) : Math.max(A[n], A[n + 1] - 1); } };
    calm(F, 1); calm(T, -1); F[0] = F[1] = b0;
    for (let n = 2; n <= room; n++) F[n] = b0; for (let n = room + 1; n <= W; n++) if (F[n] < F[n - 1] - 1) F[n] = F[n - 1] - 1;
    if (end > lo + 0.01) { const r = Math.round(end - 0.34); for (let n = W; n > room && (n >= landed - 1 || F[n] < F[n + 1] - 1); n--) F[n] = n >= landed - 1 ? r : F[n + 1] - 1; }
    // a slide's floor, and the block that forces it: two rows over the floor from where the flight touches down to where it leaves
    for (const z of zones) if (z.flat) { for (let n = Math.max(room + 1, Math.ceil(z.flat[0] - 1)); n <= Math.min(W, Math.floor(z.flat[1] + 1)); n++) F[n] = rest;
      for (let n = Math.ceil(z.flat[0] - 0.8); n <= Math.floor(z.flat[1] + 0.8); n++) T[n] = F[n] + 2; }
    for (let n = 0; n <= W; n++) if (T[n] - F[n] < 2 || Y(n) - F[n] < 0.3 || T[n] - Y(n) < (DEF ? 0.6 : 0.8)) ok = false; if (!ok) continue;
    const G = Array.from({ length: H }, () => Array(W).fill(".")), put = (cc, r, t) => { if (cc >= 0 && cc < W && r >= 0 && r < H) G[H - 1 - r][cc] = t; }, at = (cc, r) => r < 0 || r >= H ? "#" : cc < 0 || cc >= W ? "." : G[H - 1 - r][cc];
    for (let n = 0; n < W; n++) { const a = F[n], b = F[n + 1], ta = T[n], tb = T[n + 1];
      for (let r = 0; r < Math.min(a, b); r++) put(n, r, "#"); if (b === a + 1) put(n, a, "/"); else if (b === a - 1) put(n, b, "\\");
      for (let r = Math.max(ta, tb); r < H; r++) put(n, r, "#"); if (tb === ta - 1) put(n, tb, "7"); else if (tb === ta + 1) put(n, ta, "r"); }
    // ---- the diamonds of an open room: inside each turn, as far off the flight as the walls of a tube
    const clear = (cc, r, m) => { for (let x = cc - m; x <= cc + 1 + m; x += 0.25) { const yy = Y(x); if (yy > r - m && yy < r + 1 + m) return false; } return true; };
    const gems = [];
    for (let i = 1; i < V.length - 1; i++) { const [vc, vy] = V[i]; const z = zoneAt(vc - 0.1); if (z !== "open") continue;
      const top = V[i - 1][1] < vy && V[i + 1][1] < vy, bot = V[i - 1][1] > vy && V[i + 1][1] > vy; if (!top && !bot) continue;
      for (const rad of [2, 1]) { const cy = Math.round(vy + (top ? -1 : 1) * (rad + (g - 0.7) * 1.42)), cx = Math.round(vc); let free = cy - rad >= F[clamp(cx, 0, W)] + (z === "open" ? 0 : 1) && cy + rad <= T[clamp(cx, 0, W)] ;
        for (let a = -rad; a < rad && free; a++) for (let b = -rad; b < rad && free; b++) { const da = a < 0 ? -a : a + 1, db = b < 0 ? -b : b + 1; if (da + db > rad + 1) continue; if (at(cx + a, cy + b) !== ".") free = false; }
        for (let k = 0; k < 4 * rad && free; k++) for (const [px, py] of [[k / 4 - rad, k / 4], [k / 4, rad - k / 4], [rad - k / 4, -k / 4], [-k / 4, k / 4 - rad]]) if (Math.abs(Y(cx + px) - cy - py) < g * 0.62) free = false;
        if (!free) continue;         for (let a = -rad; a < rad; a++) for (let b = -rad; b < rad; b++) { const da = a < 0 ? -a : a + 1, db = b < 0 ? -b : b + 1; if (da + db > rad + 1) continue;
          put(cx + a, cy + b, da + db <= rad ? "#" : b >= 0 ? (a < 0 ? "/" : "\\") : (a < 0 ? "7" : "r")); }
        const near = top ? cy - rad - F[clamp(cx, 0, W)] < 2 : T[clamp(cx, 0, W)] - cy - rad < 2;   // close to its wall: a house on it, no notches between
        if (near) for (let a = -rad; a < rad; a++) for (let r = top ? cy - 1 : cy, n = 0; n < H && (n < rad || at(cx + a, r) !== "#"); n++, r += top ? -1 : 1) if (r >= 0 && r < H) put(cx + a, r, "#");
        if (!near) for (const k of [-1, 0]) for (let r = top ? cy - rad : cy + rad - 1, n = 0; n < H && (n < rad || at(cx + k, r) !== "#"); n++, r += top ? -1 : 1) if (r >= 0 && r < H) put(cx + k, r, "#");   // its stem to the wall behind it
        gems.push([cx, cy, rad]); break; } }
    // ---- the pillars of a row of gates: at the middle of each long leg, from the floor up to the flight and from the roof down to it
    // (two columns wide, its tips cut along the flight, so the gap is the same all the way through)
    for (let i = 1; i < V.length; i++) { const [xa, ya] = V[i - 1], [xb, yb] = V[i], xm = Math.round((xa + xb) / 2), rise = yb > ya, k = mix(2, 1.45); if (zoneAt(xm) !== "gates" || xb - xa < 4 || xm - 1 <= room) continue;
      const lo0 = Math.floor(Math.min(Y(xm - 1), Y(xm + 1)) - k), hi0 = Math.ceil(Math.max(Y(xm - 1), Y(xm + 1)) + k) - 2; if (lo0 + 1 - F[xm] < 1 || T[xm] - hi0 - 1 < 1) continue;   // the cut faces: from (xm - 1, lo0) up to (xm + 1, lo0 + 2), and the roof's the same
      for (const e of [0, 1]) { const n = xm - 1 + e, st = rise ? e : 1 - e; for (let r = Math.min(F[n], F[n + 1]); r <= lo0 + st; r++) put(n, r, r === lo0 + st ? (rise ? "/" : "\\") : "#");
        for (let r = Math.max(T[n], T[n + 1]) - 1; r >= hi0 + st; r--) put(n, r, r === hi0 + st ? (rise ? "r" : "7") : "#"); }  }
    // no pit up to three blocks wide with upright sides left in a floor or a roof (between the two pillars at a turn, beside a peak): a notch
    // cut into the top of a peak reads as a broken block (GDLM 130 at 37 s, 2026-12-23). Filled where the flight has room; pits() below
    for (let again = 0; again < 6; again++) { let n = 0; const rows = Array.from({ length: H }, (_, r) => G[H - 1 - r].join(""));
      for (const [c, r, w] of pits(rows)) { const cs = Array.from({ length: w }, (_, k) => c + k); if (c <= room || !cs.every(q => clear(q, r, 0.8))) continue; for (const q of cs) put(q, r, "#"); n++; }
      if (!n) break; }
    // ---- hazards on the flats the flight never comes near: runs of spikes in the rooms (never on the grace room or a slide)
    const HZ = d < 0.35 ? 1.5 : 1.1;
    // (at the turns, on the wall the flight comes down or up to: where a late press ends; not a row of them all along)
    for (let i = 1; i < V.length - 1; i++) { const [vc, vy] = V[i], hiT = V[i - 1][1] < vy && V[i + 1][1] < vy, loT = V[i - 1][1] > vy && V[i + 1][1] > vy; if (!hiT && !loT) continue;
      for (let n = Math.max(room + 2, Math.round(vc) - 2); n < Math.min(W - 4, Math.round(vc) + 2); n++) { if (!zoneAt(n + 0.5)) continue;
        if (loT && F[n] === F[n + 1] && at(n, F[n]) === "." && clear(n, F[n], HZ)) put(n, F[n], "^");
        if (hiT && T[n] === T[n + 1] && at(n, T[n] - 1) === "." && clear(n, T[n] - 1, HZ)) put(n, T[n] - 1, "v"); } }
    // a low peak needs its press too: a hazard on the floor right under it, so sliding on along the floor dies (without it the whole
    // press was skippable, and sectiongen's forceAll took it out: waves with 2 s of floor at their end)
    for (let i = 1; i < V.length - 1; i++) { const [vc, vy] = V[i], n = Math.floor(vc); if (!(V[i - 1][1] < vy - 0.5 && V[i + 1][1] < vy - 0.5) || n <= room + 1 || n >= W - 1) continue;
      const fl = F[n]; if (F[n + 1] !== fl || vy - fl > 5.5 || at(n, fl) !== ".") continue;
      let far = 9; for (let x = n - 3; x <= n + 4; x += 0.1) far = Math.min(far, Math.hypot(x - n - 0.5, Y(x) - fl - 0.4)); if (far >= 0.95) put(n, fl, "^"); }
    // D tiles where the flight rides a floor of blocks (a wave only slides on a D block)
    for (let n = 0; n < W; n++) if (F[n] > 0 && F[n] === F[n + 1] && at(n, F[n]) === "." && (n < room || Math.min(Y(n), Y(n + 1)) - F[n] < 0.5 && (n >= W - 5 || zones.some(z => z.flat && n + 1 > z.flat[0] && n < z.flat[1])))) put(n, F[n], "D");
    const ev = []; for (let i = 1; i < V.length - 1; i++) { const rise = V[i + 1][1] > V[i][1] + 1e-6, was = V[i][1] > V[i - 1][1] + 1e-6; if (rise && !was) ev.push([V[i][0], null]); else if (!rise && was) ev[ev.length - 1][1] = V[i][0]; }
    // ---- the faster stretch: its two portals on the flight, where the walls leave them room, and the inputs in the time it really takes
    const tc = []; if (fast && fast.b) { const beat2 = 2 * hb, touch = (n, on) => n + 0.5 - (HALF[on] + 15) / 30, off2 = u => Math.abs(u - Math.round(u)) * beat2;   // (columns from the song's nearest full beat: the demo's two portals came half a beat off, 2026-12-23)
      const spot = (x, lo1, hi1, off) => { let b = null; for (let n = Math.ceil(lo1); n <= hi1; n++) { const yy = Y(n + 0.5), r = Math.floor(yy); let rm = 9; for (let k = 1; k <= 2; k++) { if (at(n, r + k) !== ".") rm = Math.min(rm, k); if (at(n, r - k) !== ".") rm = Math.min(rm, k); } const v = rm * 2 - Math.abs(n + 0.5 - x) * 0.4 - 2.5 * off(n); if (rm > 1 && at(n, r) === "." && (!b || v > b.v)) b = { n, r, v }; } return b; };
      const p1 = spot(fast.a + 1, fast.a - 1, fast.a + 4, n => off2((touch(n, canFast.on) - ph) / beat2)), t1 = p1 && touch(p1.n, canFast.on),
        p2 = p1 && spot(fast.b + 0.5, fast.b - 3, fast.b + 4, n => off2((t1 + (touch(n, canFast.off) - t1) / canFast.k - ph) / beat2)); if (!p1 || !p2 || p2.n - p1.n < 7) continue;
      put(p1.n, p1.r, canFast.on); put(p2.n, p2.r, canFast.off); tc.push(p1.n + 0.5 - (HALF[canFast.on] + 15) / 30, p2.n + 0.5 - (HALF[canFast.off] + 15) / 30); }
    const time = x => !tc.length || x <= tc[0] ? x : x <= tc[1] ? tc[0] + (x - tc[0]) / canFast.k : x - (tc[1] - tc[0]) * (1 - 1 / canFast.k);
    const presses0 = ev.map(p => [time(p[0]), time(p[1] ?? W)]), presses = presses0.map(p => [+p[0].toFixed(4), +p[1].toFixed(4)]);
    const path = []; for (let x = 0; x <= W; x += 0.35) path.push([+x.toFixed(2), +(Y(x) - 0.5).toFixed(2)]);
    // the try with the least floor under it: columns slid with nothing forcing it, and presses to do
    let slide = 0; for (let x = 0; x < W; x += 0.25) if (Math.abs(Y(x + 0.25) - Y(x)) < 0.01 && !zones.some(z => z.flat && x >= z.flat[0] && x < z.flat[1])) slide += 0.25;
    // (and half of the piece close walls: the rows open round the flight, median, over what the tier wants -- Evgeni 2026-12-01 "the space
    // is too big", 12-02 "too open", 12-23 "very close corridor" beside "more open spaces": both kinds of phrase in one piece)
    const rm = []; for (let n = room + 1; n < W - 3; n++) { const r0 = Math.floor(Y(n + 0.5)); let u = 0, v = 0; while (r0 + u < H && at(n, r0 + u) === ".") u++; while (r0 - v - 1 >= 0 && at(n, r0 - v - 1) === ".") v++; rm.push(u + v); } rm.sort((x, y) => x - y); const med = rm[rm.length >> 1] || 0;
    // (and it uses the height: the rows between its low and high parts. The long dive every piece once ended on gave it that by itself; with a
    // way out that taps, half the pieces kept to 4 rows, 2026-12-24)
    const hs = path.map(q => q[1]).sort((x, y) => x - y), span = hs[Math.floor(0.98 * (hs.length - 1))] - hs[Math.floor(0.02 * (hs.length - 1))];
    // the turns that are not told: the free rows over and under the leg after it, halved, against its two legs
    let loose = 0, turnsN = 0; if (DEF) for (let i = 1; i < V.length - 1; i++) { const [x0, y0] = V[i], [x1, y1] = V[i + 1]; if (Math.abs(y1 - y0) < 0.5 || x0 <= room) continue; let up1 = 9, dn = 9;
      for (let x = x0 + 0.25; x < x1 - 0.2; x += 0.5) { const yy = Y(x), c0 = Math.floor(x); let u = 0, v = 0; while (u < 9 && at(c0, Math.floor(yy + u)) === ".") u += 0.25; while (v < 9 && at(c0, Math.floor(yy - v)) === ".") v += 0.25; up1 = Math.min(up1, u); dn = Math.min(dn, v); }
      turnsN++; if ((up1 + dn) / 2 > 0.45 * (x1 - V[i - 1][0])) loose++; }
    const lows = V.slice(1, -1).map(v => Math.round(v[1] / 0.8)), score = 14 * (turnsN ? loose / turnsN : 0) + slide + 4 * Math.max(0, 5.2 - span) - (DEF ? BUSY : 0.35) * presses.length - (names ? 0 : 1.2 * Math.min(3, new Set(zones.map(z => z.nm)).size) + 1.6 * Math.min(2, zones.filter(z => z.same).length)) - 0.25 * new Set(lows).size - (fast ? 0.8 : 0) + 3 * Math.max(0, W - V[V.length - 3][0] - 0.6 * CPS) + 0.8 * Math.max(0, most(zones) - 3) + (row1(V, q0) > 5 ? 0.7 * (row1(V, q0) - 5) : 0) + 3 * offBeat(presses) + 0.9 * Math.max(0, med - mix(5.5, 4)) - (names ? 0 : (zones[0].nm === first ? 1 : 0) + (zones.some(z => z.nm === fav) ? 0.8 : 0));
    const cand = { score, span, z: { map: G.map(l => l.join("")), mode: "wave", presses, path, roomIn: room, slide, medRoom: med, loose: [loose, turnsN], motifs: zones.map(z => z.nm), phrases: zones.map(z => ({ k: z.nm, a: Math.round(z.a), b: Math.round(z.b), same: !!z.same })), isles: [] } }; all.push(cand); if (!best || score < best.score) best = cand; if (z5(cand)) good++; if (good >= 12 || tryN > 120 && good >= 4 || all.length >= 60) break; }
  // one of the good tries, not always the very best: the best was the same piece for many seeds (cols 75, seeds 3 and
  // 4, 2026-12-23)
  if (!best) return null;
  // (six at least, when there are: one try left to price is no choice)
  const cut = Math.max(best.score + 2, Math.min(best.score + 6, all.map(q => q.score).sort((x, y) => x - y)[Math.min(5, all.length - 1)]));
  const near = all.filter(q => q.score <= cut && q.z.slide <= Math.max(5, best.z.slide));
  // THE ONE AS HARD AS IT WAS ASKED (2026-12-24, tools/flyphrases.js `priced`): a random one of the good tries came out at 0.3 to 3 times the tier's
  // difficulty. Each is flown in the real physics and priced, and an imperfect hand has to get through it (lib/flyhand.js)
  const any = near[Math.floor(R() * near.length)].z; if (o.byCost === false) return any;
  const { GD, SJ, PR } = X; if (!GD || !SJ || !PR) return any;
  const FH = require("../lib/flyhand.js"), mode = SPD[bi < 0 ? 1 : bi][0], want = mix(0.04, 0.16);
  return require("./flyphrases.js").priced({ GD, d, mode: "wave", ...(DEF ? { ownTop: 7 } : { own: 0 }), secs: W / CPS, to: Infinity, want: { mean: want, worst: 0.3 + want, free: 0.45 }, opts: near, walk: [{ z: any }],
    make: k => { const p = PR.replay(Object.assign({}, k.z, { speedName: mode }), { GD, SJ }, { raw: true, every: 64 }); if (!p.ok || !p.events) return null;
      const r = GD.run(p.world, p.events), a = r.path.findIndex(q => q.mode === "wave" && q.x >= p.x0), b = r.path.findIndex((q, i) => i > a && q.x >= p.x0 + W * 30); return { q: k.z, pen: 0.1 * Math.max(0, k.score - best.score), w: p.world, r: { path: r.path.slice(0, b < 0 ? undefined : b) }, run: r, a, b: b < 0 ? r.path.length - 1 : b, ev: p.events }; },
    rate: u => FH.rate(GD, u.w, u.run, { mode: "wave", events: u.ev, a: u.a, b: u.b, trials: 10 }) }) || any; }
// pits(rows) -> [[col, row, width], ...]: runs of up to three open cells standing right on a floor (hanging right under a roof) between two
// upright sides; rows[r] = the map's row r as text, counted from the bottom
function pits(rows) {
  const out = [], at = (c, r) => rows[r] === undefined ? "#" : rows[r][c];
  for (let r = 0; r < rows.length; r++) for (const [side, L, R] of [[-1, "#/", "#\\"], [1, "#7", "#r"]]) for (let c = 1; c < rows[r].length; c++) {
    if (at(c, r) !== "." || !L.includes(at(c - 1, r))) continue; let w = 0; while (at(c + w, r) === "." && w < 4) w++;
    if (w > 3 || at(c + w, r) === undefined || !R.includes(at(c + w, r))) continue;
    let ok = true; for (let k = 0; k < w; k++) if (at(c + k, r + side) !== "#" || at(c + k, r - side) !== ".") ok = false;
    if (ok) out.push([c, r, w]); }
  return out;
}
module.exports = { pits, make, LEGS };
if (require.main === module) { const SG = require("./sectiongen.js"), arg = (k, v) => { const i = process.argv.indexOf("--" + k); return i < 0 ? v : process.argv[i + 1]; };
  for (let sd = 1; sd <= +arg("seeds", 3); sd++) { const z = SG.make("motifwave", { seed: sd, cols: +arg("cols", 70), tier: arg("tier", "normal"), bpm: 145 }); console.log(sd, z ? `${z.motifs} ${z.presses.length} presses, slides ${z.slide} cols with no reason ${z.planDies ? "DIES " + JSON.stringify(z.planDies) : ""}\n${z.map.join("\n")}` : "none"); } }
