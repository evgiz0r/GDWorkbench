// node tools/dreamlab.js [--s 0.58] [--zoom 0.75] [--fz 0.35] [--seed 1] [--py 0.33]
//   -> levels/lab/gdlm_dream_lab.gdlvl (+ its saved route): recursion lab v5, "dreams in and out" (Evgeni 2026-12-12, RECURSION.md)
//
// His v5 notes on lab v4: "not zoom all the way each time, so we keep the original screen frozen. we can zoom slightly but i want
// the original thing to remain"; "each next dream to appear one by one, not all together"; "after such few, we reach some climax
// (collect artifact or some event)"; "then the dreams move left and i start now jumping out of them. every time i jump out the
// gameplay continues and the dream closes. until i am back to the original screen. it unfreezes as i jump out in the reverse
// steps"; the monster "more simple like some ghost flying".
//
// How: the copies of v1-v3 (tools/recurselab.js): dream k is the level's own play again, scaled s^k and placed by the similarity
// map M (fixed point P), scrolling at s^k because its group is locked to the player's x with mod 1 - s^k; the avatar of dream k
// is a square locked to the player's x (mod 1) and y (mod s^k). The real player is hidden. One dream is LIVE at a time (depth d):
//   - dreams under d are FROZEN: a still picture of that dream as it was when we jumped out of it (its blocks in view mapped by
//     M^j, camera-locked), dimmed one step more for every dream deeper we are; its live copy is hidden (colour opacity 0);
//   - dream d plays; the next window opens one by one (border flash, then the dream fades in) a few seconds before the jump;
//   - the camera zooms only slightly toward P (F_k = s^(-fz k)), so the original stays round every window.
// Jump in: the avatar leaps from dream d's spot into dream d+1's, the ghost drifts after us and a ghost of the next dream comes in.
// Climax: a glowing gem in the deepest dream; touching it flashes the screen white, shakes, bursts and the ghost is gone.
// Then every window slides left (dream k moves by (PL - P)(1 - s^k): the same nest about a fixed point on the left, PL) and
// the camera's fixed point moves with it; each jump OUT unfreezes the outer dream (its live copy comes back at full colour),
// the avatar leaps down-left into it, and the inner window closes. Back in the original: day again, zoom back to full screen.
// Layout: an easy low cube run, calm round every transition (he may draw the real one).
// v11 (his v10 notes): no forced movements at the end (no slide, no pans): every window nests round YOUR spot (the nest's
// fixed point is the avatar's x), so each jump in goes straight up into the next window and each jump out drops straight down,
// from the middle of play, never off a dream's edge; a chevron marks every jump (up = in, down = out); a frozen dream keeps only
// its deco (its blocks fade out, they come back when you return); every dream has deco of its own (hills, trees, towers, dead trees).
"use strict";
const path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.resolve(ROOT, (process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : "levels/lab/gdlm_dream_lab.gdlvl")), NAME = "GDLM dream lab";
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
const SONG = +arg("song", 644761);
const OUT_FWD = +arg("outfwd", 0.5);   // v14b: how far forward a jump out carries you, in plain cube jumps
const EVENTS = arg("events", "off") === "on";   // v13m (his 12-13: "remove the event in the last dream and that spooky in the start"): no start flash / shake, no gem + burst
const S = +arg("s", 0.68), Z = +arg("zoom", 0.6), FZ = +arg("fz", 0), SEED = +arg("seed", 1);
const D = 3;                                               // dreams deep
const V1 = 311.58, SL = 4.5, TPS = 240;                    // 1x speed; the slide (s); ticks a second
// the timeline (seconds): the event, each jump in (its press), the gem, the slide, each jump out (its press), the end
const REVEAL = 4, IN = [10, 18, 26], OPEN = IN.map(t => t - 5.5), CLIMAX = 34, OUTP = [42, 50, 58], END = 66;   // v11: no slide, no pans   // v8: a slower slide, no hazards while the view moves
const PAN_IN = 3.0, PAN_OUT = 3.0;                          // the dream's view slides to its edge before a jump out / back after a landing
const W = 569 / Z, H = 320 / Z, GDB = 0.36 * W, BACK = +arg("back", 0.25) * W, CAMB0 = -90, GY = 0, CAMB = GY + CAMB0;
const PY = +arg("py", 0.25) * H / (1 - S);                // window 1's bottom at --py of the view
const PR = +arg("pr", 0.66) * W, PL = PR;                // v12 (his 12-13: "i liked when we jumped into a dream from behind"): the next dream
// opens AHEAD of you (its left edge in front of the avatar), you jump forward into it from behind; coming out you drop back down
const A_OUT = PL / W + (1 - PL / W) * S + 0.07;            // where we land in a dream when we come back (right of the window we left)
const U_EDGE = W - 110;                                    // where in its dream we leave from when jumping out: by its right edge
const X_LOCK = 330, COLS = Math.ceil((END + 2) * V1 / 30), LEN = COLS * 30, X0 = -2;   // X0: triggers that fire at load (x < 0)
const o = (id, x, y, props = {}) => ({ id, x, y, rot: +(props[6] || 0), flipX: props[4] === "1", flipY: props[5] === "1", props: Object.assign({ 1: String(id), 2: String(+x.toFixed(2)), 3: String(+y.toFixed(2)) }, props) });
const r2 = v => String(+v.toFixed(4));
const PAL = [[[90, 175, 255], [20, 45, 100], [255, 255, 255]],          // day: sky, blocks, border
  [[190, 90, 120], [55, 20, 60], [255, 205, 150]],                       // dusk
  [[20, 30, 85], [150, 180, 255], [150, 170, 255]],                      // night
  [[70, 0, 12], [0, 0, 0], [255, 60, 60]]];                              // nightmare
const LIME = [125, 255, 0], CYAN = [0, 255, 255], BLACK = [0, 0, 0], WHITE = [255, 255, 255];
const CH = { real: 800, obj: k => 801 + k, gnd: k => 811 + k, plate: k => 821 + k, border: k => 841 + k,
  av: k => 861 + k, avO: k => 865 + k, avI: k => 869 + k, ghost: 880, eyes: 881, gem: 882, glow: 883, burst: 884, deco: 890, say: 886, sayDark: 887, dec: k => 851 + k, markIn: 856, markOut: 857 };
const DEC = [[75, 150, 225], [160, 80, 110], [35, 45, 110], [50, 5, 15]];   // v11.1: close to each sky, quiet   // each dream's own deco: between its sky and its blocks
const CLOCK = arg("clock", "on") !== "off";   // v14 (his pick 12-13 "A. Daydream clock" + "the clock on each of the previous dream ... it actually moves"): every dream has its own clock, it ticks while you are in that dream and stops when it freezes; deeper = later in the day and faster
const CLK = { base: [540, 720, 1080, null], rate: [null, 4, 6, 8] };   // v14c: noon / evening; dream 0's rate set so the whole run outside is 2 minutes (his ending: "just 2 minutes passed")   // minutes of the day when each dream first shows (dream 3: set so it strikes midnight at the climax), minutes per second
const SAY = arg("say", "on") !== "off";
const G = { say: i => 160 + i, clkC: k => 130 + k, clkM: k => 140 + k, clkH: k => 150 + k, real: 5, copy: k => 10 + k, av: k => 20 + k, frame: 30, ghost: k => 40 + k, gem: 50, burst: 51, layer: k => 80 + k, clip: n => 200 + n, win: k => 90 + k, pc: k => 100 + k, used: k => 110 + k };   // used: a dream's jump-in ledge + mark, gone for good once you jumped in   // pc: a dream's blocks + marks (fade while it is frozen)
// v11.2: how a frozen dream looks, one switch (--frozen dim | grey | dark), n = how many dreams deeper you are
const CAMY = arg("camy", "nest");   // v13g probe: zooming in at the jump into dream 3, our y offset lifted the view 88, then GD's own cube camera pulled it back down 47 over 2 s (his "camera adjusting around 50%"). OPEN: "gd" = no y offset (GD owns y) cuts the deeper windows at the top in our render; fit GD's dead zone first
const CHASER = arg("chaser", "off") !== "off";   // v13 (his 12-13: "i dont like the chasing. lets remove that for now")
const FROZEN = arg("frozen", "wash"), BORDER = arg("border", "cloud");   // v12b: "the outline of the dreams should be very clear"   // v12 (his 12-13 note: "a frozen picture", "not too rectangular"): washed-out still + soft fog edges
const DIMF = 0.55, dimN = (c, n) => { if (!n) return c;
  if (FROZEN === "grey") { const l = (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) * Math.pow(0.7, n - 1) * 0.8; return [l, l, l * 1.05].map(Math.round); }
  if (FROZEN === "wash") { const t = Math.pow(0.6, n), l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15, F = [176, 180, 204];   // a faded photo: paler and greyer each dream deeper
    return c.map((v, i) => Math.round(F[i] + ((v * 0.4 + l * 0.6) - F[i]) * t)); }
  if (FROZEN === "dark") { const t = Math.pow(0.3, n); return c.map((v, i) => Math.round([14, 12, 24][i] + (v - [14, 12, 24][i]) * t)); }
  for (let i = 0; i < n; i++) c = c.map(v => Math.round(v * DIMF + 10)); return c; };
const mapK = (k, u, v, P = PR) => { const s = Math.pow(S, k); return [P + (u - P) * s, PY + (v - PY) * s]; };
const FK = k => Math.pow(S, -FZ * k);                      // the camera's zoom toward the nest at depth k
const smooth = u => u * u * (3 - 2 * u);

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
// the real run (collision only, invisible): an easy low cube run in every stretch, and at every jump between dreams a ledge
// (a step, then 2 blocks high) over a spike pit -- the player's own press off its end is the jump into (or out of) a dream
const LEDGES = IN.map((t, d) => ({ t, from: d, to: d + 1 })).concat(OUTP.map((t, i) => ({ t, from: D - i, to: D - i - 1 })));
const AIR = 0.52, CALM = 1.8, SLIDE_OUT = 4.5, CAMSIGN = +arg("camsign", 0);   // v13j (v13i probe: the view slid with the dream, then swung back 1.5 s after each jump out, the swing growing): the camera stays put, the dream and you drift left on screen   // v13: the slow drift left before each jump out (s)                            // v12: CALM s with no hazard after each landing, the camera settles first
                                          // the leap off a ledge, planned (the route's own air time is used)
function stretches() {
  const L = OUTP.map(t => t + AIR);
  return [[0, 1.8, REVEAL - 0.6], [0, REVEAL + 1.4, IN[0] - 1.7]]
    .concat([1, 2].map(k => [k, IN[k - 1] + AIR + CALM, IN[k] - 1.7]))
    .concat([[3, IN[2] + AIR + CALM, CLIMAX - 0.6], [3, CLIMAX + 1.5, OUTP[0] - 1.7]])
    .concat([2, 1].map((k, i) => [k, L[i] + CALM, OUTP[i + 1] - 1.7]))
    .concat([[0, L[2] + CALM, END - 1.2]]);
}
function gameplay() {
  const R = rng(SEED), out = [], put = (id, c, y, k, tag) => out.push(Object.assign(o(id, c * 30 + 15, y, { 21: String(CH.real), 57: String(G.real) }), { dream: k, tag }));
  for (const [k, t0, t1] of stretches()) {
    let c = Math.ceil(t0 * V1 / 30); const cEnd = Math.floor(t1 * V1 / 30);
    while (true) {
      const r = R(), q = [];
      if (r < 0.35) q.push([8, c]);
      else if (r < 0.55) q.push([8, c], [8, c + 1]);
      else if (r < 0.8) { const n = 3 + Math.floor(R() * 3); for (let i = 0; i < n; i++) q.push([1, c + i]); q.push([8, c + n + 1]); }
      else q.push([1, c], [8, c + 1], [1, c + 2]);
      const c1 = Math.max(...q.map(z => z[1]));
      if (c1 > cEnd) break;
      for (const [id, cc] of q) put(id, cc, GY + 15, k);
      c = c1 + 6 + Math.floor(R() * 4);
    }
  }
  LEDGES.forEach((L, i) => {                               // v13g (his: "a spike that will force you to jump from the cliff ... you jump over the spike into the next section"): no ledge, one spike on the floor, the jump over it IS the leap
    const e = Math.round(L.t * V1 / 30) + 1;   // v13i (his sketch 12-13: the floor ends in TWO spikes, the press is before them): you jump OVER both, into the window
    put(8, e, GY + 15, L.from, "ledge" + i); put(8, e + 1, GY + 15, L.from, "ledge" + i);
  });
  return out;
}
function dayDeco() {                                      // day clouds (dream 0's own, they freeze and pan with it)
  const R = rng(SEED + 7), out = [], yTop = H + CAMB0 - 40;
  for (let x = 300; x < LEN - 120; x += 380 + R() * 260) {
    const y = GY + 170 + R() * (yTop - 280), put = (id, dx, dy, sc, p = {}) => out.push(o(id, x + dx, y + dy, Object.assign({ 21: String(CH.deco), 32: r2(sc), 24: "-3", 25: "-20", 57: String(G.copy(0)) }, p)));
    put(497, 0, 0, 2.2); put(497, 55, 18, 2.8); put(497, 115, 0, 2.0); put(211, 55, -18, 1, { 128: r2(4.6), 129: r2(1.3) });
  }
  return out;
}
// v11: each dream's own scenery, in real coords (x, y) like its play: day hills, dusk hills + trees, night towers + stars,
// nightmare dead trees. Parts: [id, dx, dy, sc, props, hw]
function sceneOf(k, x0, x1, R) {
  const out = [], yTop = H + CAMB0 - 60, add = (x, parts, hw) => out.push({ k, x, parts, hw });
  const hill = sc => [497, 0, 0, sc, {}];
  const tree = h => [[211, 0, 15 * h, 1, { 128: "0.3", 129: r2(h) }], [497, 0, 30 * h + 8, 1.1, {}]];
  const deadOld = 0, dead = h => [[211, 0, 15 * h, 1, { 128: "0.25", 129: r2(h) }], [211, -14, 30 * h - 10, 1, { 128: "0.18", 129: "1.2", 6: "-40" }],
    [211, 16, 30 * h - 20, 1, { 128: "0.18", 129: "1.0", 6: "35" }]];
  for (let x = x0; x < x1; x += 420 + R() * 320) {   // v11.1: sparser
    const y = GY, r = R();
    if (k === 0) add(x, tree(1.5 + 1.2 * r), 40);
    else if (k === 1) add(x, r < 0.6 ? tree(1.5 + 1.2 * R()) : [[211, 0, 24, 1, { 128: "1.8", 129: "1.6" }], [211, -13, 58, 1, { 128: "1.5", 129: "0.3", 6: "-32" }], [211, 13, 58, 1, { 128: "1.5", 129: "0.3", 6: "32" }]], 40);
    else if (k === 2) { { const hh = 3 + 3 * R(); add(x, [[211, 0, 15 * hh, 1, { 128: r2(1 + 0.6 * R()), 129: r2(hh) }]], 30); } if (R() < 0.4) add(x + 90, [[211, 0, yTop - y - 60 * R(), 0.3, { 6: "45" }]], 10); }
    else add(x, dead(1.5 + 1.2 * R()), 35);
    out[out.length - 1].y = y;
    if (k === 2 && out.length > 1 && out[out.length - 2].x === x) out[out.length - 2].y = y;
  }
  return out;
}
function puffs(u0, v0, u1, v1, R) {                       // cloud puffs round a rectangle: a ragged border, a dream not a box
  const out = [], per = 2 * (u1 - u0 + v1 - v0), n = Math.round(per / 38);
  for (let i = 0; i < n; i++) {
    let d = (i + 0.3 * R()) / n * per, u, v;
    if (d < u1 - u0) { u = u0 + d; v = v0; } else if ((d -= u1 - u0) < v1 - v0) { u = u1; v = v0 + d; }
    else if ((d -= v1 - v0) < u1 - u0) { u = u1 - d; v = v1; } else { d -= u1 - u0; u = u0; v = v1 - d; }
    // v14e (his "slightly less rectangular ... soft"): the puffs swell and shrink along the edge in slow waves, so the outline
    // bulges like a cloud instead of running straight
    const sw = 1 + 0.45 * Math.sin(2 * Math.PI * (i / n) * 7 + 1.3) + 0.25 * Math.sin(2 * Math.PI * (i / n) * 3 + 0.4);
    out.push([u, v, (0.7 + 0.45 * R()) * sw]);
  }
  for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) out.push([u, v, 2.1 + 0.4 * R()]);   // big round corners
  return out;
}
// v12 (his pick 12-13: "creeping darkness", the ghost was "too childish"): the dark of dream k, a black void over the left
// part of its window with a soft edge (1293, solid on the dark side) and a few bulges reaching out; it sits under the next
// window (B3, between dream k's plate and window k+1), so a frozen dream keeps its darkness where it got to
const DARK_U = 0.06;                                       // its edge, as a share of the window from the left, when it comes in
function dark(k, wx, wy) {
  const s = Math.pow(S, k), g = [G.frame, G.ghost(k)].concat(k ? [G.layer(k)] : []).join("."), out = [], z = String(k ? 10 * k + 4 : 4);
  const uR = DARK_U * W, f = 0.14 * W, put = (id, u, v, p) => { const [a, b] = mapK(k, u, v); out.push(o(id, wx(a), wy(b), Object.assign({ 57: g, 21: String(CH.ghost), 24: "-3", 25: z }, p))); };
  const n = 3;                                             // the void itself: pieces, so GD draws each (it culls by centre)
  for (let i = 0; i < n; i++) put(211, uR - W + (i + 0.5) * W / n, H / 2, { 128: r2((W) / n * s / 30 + 0.05), 129: r2(H * s / 30) });
  for (let i = 0; i < 4; i++) put(1293, uR + f / 2, (i + 0.5) * H / 4, { 128: r2((H / 4 + 2) * s / 15), 129: r2(f * s / 30), 6: "90" });   // its soft edge
  const R = rng(SEED + 31 + k);
  for (let i = 0; i < 4; i++) { const r = (0.06 + 0.05 * R()) * H; put(497, uR + 0.25 * f, (0.15 + 0.7 * R()) * H, { 32: r2(2 * r * s / 50) }); }   // bulges
  return out;
}
function writeLevel(objs, hdr = {}) {
  const src = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"));
  const level = { header: require("./scenekit.js").channels(src.level.header, hdr), objects: objs };
  GD.setField(src.rec, "k2", "s", NAME); GD.setField(src.rec, "k45", "i", String(SONG));   // v13k: his pick (12-13), Ichor by Xtrullor (NG 644761, CC BY-SA)
  writeGdlvl(OUT, src.rec, level);
  return level;
}
// the route of the real run: when each leap's press is, when it lands, and the player's height on the way
function leapsOf(play) {
  const objs = play.map(q => { const c = Object.assign({}, q); delete c.dream; delete c.tag; return c; }).concat([o(1, LEN + 600, -300)]);
  const w = GD.makeWorld(objs, readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl")).level.header);
  const r = GD.solve(w, { maxStates: 40000000 });
  if (!r || !r.ok) throw new Error("the real run does not solve: " + (r && r.why));
  const pth = GD.run(w, r.events).path, presses = r.events.filter(e => e.type === "press").map(e => e.tick);
  const leaps = LEDGES.map((L, i) => {
    const xs = play.filter(q => q.tag === "ledge" + i && q.id === 8)[0].x;
    const tp = presses.filter(t => pth[t].x < xs).pop();
    let tl = tp + 2; while (pth[tl] && !(pth[tl].grounded && pth[tl].y < GY + 20)) tl++;
    return Object.assign({}, L, { tp, tl, xp: pth[tp].x, xl: pth[tl].x, h: t => pth[Math.min(t, pth.length - 1)].y - (GY + 15), xAt: t => pth[Math.min(t, pth.length - 1)].x });
  });
  return { leaps, events: r.events, path: pth };
}
function build() {
  const play = gameplay(), R0 = leapsOf(play), LP = R0.leaps, xAt = LP[0].xAt;
  const lin = LP.slice(0, D), lout = LP.slice(D);
  // per dream: frozen spans (real x), the view's pan delta(x) and the avatar's lead alpha(x), in dream units
  const frozen = k => (k < D ? [[lin[k].xp, lout[D - 1 - k].xl]] : []).concat(k > 0 ? [[lout[D - k].xp, lout[D - k].xl + 1.5 * V1]] : []);   // v14b (his: "freeze the background properly"): the dream you jump out of freezes at your press again
  const eOf = (k, x) => frozen(k).reduce((e, [p, q]) => e + Math.min(Math.max(x - p, 0), q - p), 0);
  const ALPHA = A_OUT * W - BACK, PANS = [], panSteps = 8;
  // v14b (his 12-13: on the way out "the two gameplays start moving together ... the impact is a bit weaker"): no slide
  // before a jump out. The dream you leave freezes at the press, you leap FORWARD over its spikes, and the dream around stays
  // still until you land. So you land ahead of that dream's usual spot: from then on it is drawn shifted by AOUT[k] (dream
  // units, a fixed offset, never a pan), so its play continues right under you.
  const AOUT = []; { AOUT[D] = 0; for (let d = D; d >= 1; d--) { const L = lout[D - d], sd = Math.pow(S, d), s1 = Math.pow(S, d - 1),
      u = k => PR + (BACK - PR) * Math.pow(S, k), from = u(d) + AOUT[d] * sd, air = (L.tl - L.tp) / TPS * V1;
      AOUT[d - 1] = (from + s1 * air * OUT_FWD - u(d - 1)) / s1; } }
  const alphaOf = (k, x) => (k < D && x >= lout[D - 1 - k].xl - 1 ? AOUT[k] : 0);
  for (let k = 0; k <= D && false; k++) {   // v11: no pans (his note: no forced movements)
    if (k < D) { const L = lout[D - 1 - k]; PANS.push({ k, x0: L.xl + 0.3 * V1, x1: L.xl + (0.3 + PAN_OUT) * V1, d: -ALPHA }); }
    if (k > 0) { const P = lout[D - k], back = k < D ? lout[D - k - 1] : null;
      const lead = k < D ? ALPHA - ALPHA : 0;           // after its pan back the avatar is at BACK again (delta = -alpha, lead alpha)
      PANS.push({ k, x0: P.xp - (PAN_IN + 0.9) * V1, x1: P.xp - 0.9 * V1, d: U_EDGE - BACK - lead }); }
  }
  const deltaOf = (k, x) => PANS.filter(p => p.k === k).reduce((s, p) => s + p.d * smooth(Math.min(Math.max((x - p.x0) / (p.x1 - p.x0), 0), 1)), 0);
  // steps of a pan (linear moves between smoothstep samples): the same curve deltaOf draws
  // v13i (his: "you jump OVER the spikes, not from the spike"): an object inside a span where its dream is frozen (the two
  // spikes just past the press) is drawn where it stands at the freeze, ahead of you, not squashed onto the take-off point
  const off = q => { const sp = frozen(q.dream).find(([p, e]) => q.x > p && q.x < e); return eOf(q.dream, sp ? sp[0] : q.x) - alphaOf(q.dream, q.x); };

  const objs = play.map(q => { const c = Object.assign({}, q); delete c.dream; delete c.tag; return c; }).concat(dayDeco()), trig = [], HDR = {};   // HDR: load colours also go in the header (EFFECTS.md: channel opacity in the header is what GD keeps)
  const camL0 = X_LOCK - BACK, wx = u => camL0 + u, wy = v => CAMB + v;
  const lg = k => (k ? "." + G.layer(k) : "");
  // v11.3: GD culls an object by its centre, so one huge bar (dream 0's ground, LEN wide) was never drawn in GD (v11.2 probe:
  // the day cube ran on bare sky). By design every bar is cut into pieces at most BARW wide, so each piece is drawn near it.
  const BARW = +arg("barw", 60);   // v13b: GD culls an object by its centre, so a 300-wide piece popped in and out at the screen's left edge (his "flickering on the left bottom and top"): small pieces
  const bar1 = (x0, y0, x1, y1, ch, groups, z, layer) => o(211, (x0 + x1) / 2, (y0 + y1) / 2, Object.assign({ 128: r2((x1 - x0) / 30), 129: r2((y1 - y0) / 30), 21: String(ch), 24: layer, 25: String(z) }, groups ? { 57: groups } : {}));
  let BARW_ = BARW; const bar = (x0, y0, x1, y1, ch, groups, z, layer = "-3") => { const n = Math.ceil((x1 - x0) / BARW_), w = (x1 - x0) / n, out = [];
    for (let i = 0; i < n; i++) out.push(bar1(x0 + i * w - (i ? 1 : 0), y0, x0 + (i + 1) * w, y1, ch, groups, z, layer)); return out; };
  objs.push(...bar(-300, CAMB - 600, LEN + 900, GY, CH.gnd(0), "", 1));         // dream 0's ground, the whole level
  { const SKW = 100, SKH = 200, x0 = camL0 - 2 * W, x1 = camL0 + 3 * W, y0 = CAMB - H, y1 = CAMB + 3 * H, ny = Math.ceil((y1 - y0) / SKH), hh = (y1 - y0) / ny;   // a still sky over GD's scrolling background
    // v13h (v13g probe: one of the 297 x 2133 sky tiles, its centre 130 off the screen's left edge, blinked off as GD culled it
    // by its centre): a grid of small cells, so no cell shows more than ~50 units past its centre at any edge
    const bw = BARW; BARW_ = SKW; for (let j = 0; j < ny; j++) objs.push(...bar(x0, y0 + j * hh - (j ? 1 : 0), x1, y0 + (j + 1) * hh, 1000, String(G.frame), -100, "-5")); BARW_ = bw; }
  // v14: the clocks. Dream k's sits in its own top-left margin (left of window k+1), in its own colours (face = its border,
  // hands = its blocks), so it opens and closes with its window by colour. Hands turn about a centre dot (rotate 1346, key 71).
  const clockSpans = [];
  if (CLOCK) for (let k = 0; k <= D; k++) {
    const s = Math.pow(S, k), R = 0.075 * H * s, [cu, cv] = mapK(k, 0.105 * W, 0.74 * H), cx = wx(cu), cy = wy(cv), gs = (k ? G.frame + lg(k) + "." + G.win(k) : String(G.frame)), z = 10 * k + 4;
    const live = [], a0 = k ? OPEN[k - 1] * V1 : 0, a1 = k ? lout[D - k].xl : END * V1; let a = a0;
    for (const [p, q] of frozen(k).filter(f => f[1] > a0 && f[0] < a1).sort((x, y) => x[0] - y[0])) { if (p > a) live.push([a, Math.min(p, a1)]); a = Math.max(a, q); }
    if (a < a1) live.push([a, a1]);
    if (k === 0) CLK.rate[0] = 2 / (live.reduce((t, [p, q]) => t + q - p, 0) / V1);
    let base = CLK.base[k]; if (base == null) { const toClimax = live.reduce((t, [p, q]) => t + Math.max(0, Math.min(q, CLIMAX * V1) - p), 0) / V1; base = 1440 - CLK.rate[k] * toClimax; }
    const lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], face = PAL[k][2], hc = Math.abs(lum(PAL[k][1]) - lum(face)) >= Math.abs(lum(PAL[k][0]) - lum(face)) ? CH.gnd(k) : CH.plate(k);   // v14c: night's blocks are as pale as its border (his "3rd clock ... hard to see its hands")
    const mA = (base % 60) * 6, hA = ((base / 60) % 12) * 30;
    const put = (id, x, y, ch, zz, g, p) => objs.push(o(id, x, y, Object.assign({ 21: String(ch), 57: gs + (g ? "." + g : ""), 24: "-3", 25: String(zz) }, p)));
    put(497, cx, cy, hc, z, null, { 32: r2(2 * R * 1.12 / 50) });         // rim
    put(497, cx, cy, CH.border(k), z + 1, null, { 32: r2(2 * R / 50) });                   // face
    for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6, rr = 0.82 * R, w = (i % 3 ? 0.06 : 0.1) * R, l = (i % 3 ? 0.12 : 0.2) * R;
      put(211, cx + rr * Math.sin(t), cy + rr * Math.cos(t), hc, z + 2, null, { 128: r2(w / 30), 129: r2(l / 30), 6: String(i * 30) }); }
    const hand = (len, wid, ang, g) => { const t = ang * Math.PI / 180; put(211, cx + len / 2 * Math.sin(t), cy + len / 2 * Math.cos(t), hc, z + 3, g, { 128: r2(wid / 30), 129: r2(len / 30), 6: r2(ang) }); };
    hand(0.5 * R, 0.13 * R, hA, G.clkH(k)); hand(0.78 * R, 0.08 * R, mA, G.clkM(k));
    put(497, cx, cy, hc, z + 4, G.clkC(k), { 32: r2(0.22 * R / 50 * 2) });          // centre dot (the pivot)
    clockSpans.push({ k, live, base });
  }
  // v14c (his 12-13 script): the cube talks to itself. Subtitles in the bottom band under the play (dream 0's ground, nothing
  // playable there), screen-fixed with the frame, white, one line at a time, never on the player.
  const DIALOG = [[1.0, 4.0, "Another day of work..."], [5.0, 9.4, "Man, I wish it was noon"], [10.8, 13.6, "Yeah, it's noon!"],
    [13.9, 17.4, "Still boring... I wish it was evening"], [18.8, 21.6, "Evening! Work is done!"],
    [21.9, 25.4, "I wish it was party time..."], [26.8, 31.5, "Yeah, it's party time!!"], [35.0, 40.5, "Is it all just a dream?"],
    [43.0, 46.5, "..."], [51.0, 54.5, "..."], [59.6, END - 0.5, "Oh man, it was just a dream. Only 2 minutes passed."]];
  // v14c.2 (his "could be inside the dream panel"): each line in the ground band of the dream you are in when it is said,
  // fitted to that dream's width, hidden with its window
  const liveDream = t => { let d = 0; for (let i = 0; i < D; i++) { if (t >= IN[i]) d = i + 1; } for (let i = 0; i < D; i++) if (t >= OUTP[i] + 0.5) d = D - 1 - i; return d; };
  if (SAY) DIALOG.forEach(([t0, t1, str], i) => { const k = liveDream(t0), sk = Math.pow(S, k), sc = Math.min(0.75, 0.9 * W * sk / (str.length * 25)), [tu, tv] = mapK(k, 0.5 * W, 0.085 * H);
    objs.push(o(914, wx(tu), wy(tv), { 31: Buffer.from(str).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"), 32: r2(sc), 21: String(0.3 * PAL[k][1][0] + 0.59 * PAL[k][1][1] + 0.11 * PAL[k][1][2] > 128 ? CH.sayDark : CH.say), 57: (k ? G.frame + lg(k) + "." + G.win(k) : String(G.frame)) + "." + G.say(i), 24: "11", 25: "50" })); });
  const RP = rng(SEED + 3), PF = puffs(0, 0, W, H, RP);
  for (let k = 1; k <= D; k++) {                           // window k: plate, ground, cloud border
    const s = Math.pow(S, k), [x0, y0] = mapK(k, 0, 0), [x1, y1] = mapK(k, W, H), [, gy1] = mapK(k, 0, GY - CAMB), gs = G.frame + lg(k) + "." + G.win(k);
    objs.push(...bar(wx(x0), wy(y0), wx(x1), wy(y1), CH.plate(k), gs, 10 * k + 1));
    objs.push(...bar(wx(x0), wy(y0), wx(x1), wy(gy1), CH.gnd(k), gs, 10 * k + 2));
    if (BORDER === "soft") {                               // v12: no hard frame: the dream glows out over whatever is round it (1293
      // gradients in its own colours, solid at its edge, fading outward), so the window reads as a soft bubble of light, not a box
      const hw = x1 - x0, hh = y1 - y0;
      let f = 0.22 * hh; if (k > 1) { const [ox0, oy0] = mapK(k - 1, 0, 0), [ox1, oy1] = mapK(k - 1, W, H); f = Math.min(f, 0.85 * Math.min(x0 - ox0, y0 - oy0, ox1 - x1, oy1 - y1)); }
      const z = String(10 * k), g = (cx, cy, sx, sy, rot, fy, ch) => o(1293, wx(cx), wy(cy), Object.assign({ 128: r2(sx), 129: r2(sy), 6: String(rot), 21: String(ch), 57: gs, 24: "-3", 25: z }, fy ? { 5: "1" } : {}));
      for (let i = 0, n = Math.ceil((hw + 2 * f) / BARW); i < n; i++) { const w = (hw + 2 * f) / n, cx = x0 - f + (i + 0.5) * w;   // top / bottom run on past the corners
        objs.push(g(cx, y1 + f / 2, (w + 2) / 15, f / 30, 0, false, CH.plate(k)), g(cx, y0 - f / 2, (w + 2) / 15, f / 30, 0, true, CH.gnd(k))); }   // top (solid at the edge), bottom (flipped)
      for (let i = 0, n = Math.ceil(hh / BARW); i < n; i++) { const w = hh / n, cy = y0 + (i + 0.5) * w;
        objs.push(g(x0 - f / 2, cy, (w + 2) / 15, f / 30, -90, false, CH.plate(k)), g(x1 + f / 2, cy, (w + 2) / 15, f / 30, 90, false, CH.plate(k))); }   // left, right: turned
    } else if (BORDER === "line") { const t = 8 * Math.pow(S, k - 1);                  // a thin frame line round the window
      for (const [a0, b0, a1, b1] of [[x0 - t, y0 - t, x1 + t, y0], [x0 - t, y1, x1 + t, y1 + t], [x0 - t, y0, x0, y1], [x1, y0, x1 + t, y1]])
        objs.push(...bar(wx(a0), wy(b0), wx(a1), wy(b1), CH.border(k), gs, 10 * k + 6, "-2")); }   // v12b: frame on B2, over every darkness
    else for (const [u, v, sc] of PF) { const [p, q] = mapK(k, u, v); objs.push(o(497, wx(p), wy(q), { 32: r2(sc * s), 21: String(CH.border(k)), 57: gs, 24: "-3", 25: String(10 * k + 6) })); }
  }
  // the avatar of dream k: your cube (icon 1: lime face, cyan inner square, black lines) at its dream's size; the real player
  // plays dream 0 itself, the avatar takes over in the air of the first jump in
  const spot = k => mapK(k, BACK, 15 - CAMB), avPos = [], SPOT = [];
  for (let k = 0; k <= D; k++) { const [u, v] = spot(k), s = Math.pow(S, k), g = G.av(k) + lg(k); avPos[k] = [wx(u), wy(v)]; SPOT[k] = [wx(u), wy(v)];
    for (const [sc, ch, z] of [[1, CH.avO(k), 0], [0.82, CH.av(k), 1], [0.5, CH.avO(k), 2], [0.36, CH.avI(k), 3]])
      objs.push(o(211, wx(u), wy(v), { 32: r2(s * sc), 21: String(ch), 57: g, 24: "5", 25: String(40 * k + 8 + z) })); }
  // every dream shows its own play: an object of dream k (real x, offset off = frozen so far - the avatar's lead) stands at
  // window u = X + BACK - x + e_k(x) + delta_k(x), so it is under the avatar when the real player is on it
  const clips = []; let nClip = 0;
  const xa = (CLIMAX + 0.2) * V1;                          // the gem: an object of dream D
  const usedOf = q => { const m = /^ledge(\d+)$/.exec(q.tag || ""); return m && +m[1] < D ? +m[1] : -1; };
  const shown = play.map(q => ({ k: q.dream, X: q.x - off(q), y: q.y, id: q.id, gem: false, pc: true, used: usedOf(q) })).concat([{ k: D, X: xa, y: GY + 45, id: 0, gem: true }]);
  // v11: a chevron over every jump's ledge end (up: into the next dream, down: out of it), and each dream's own scenery
  LP.forEach((L, i) => { const q = play.filter(z => z.tag === "ledge" + i && z.id === 8)[0];   // the chevron over the leap's spike
    const up = L.to > L.from, ch = up ? CH.markIn : CH.markOut, sg = up ? 1 : -1, parts = [];
    for (const dy of [0, 26]) for (const sd of [-1, 1]) parts.push([211, sd * 9, 50 + dy - sg * 9, 1, { 128: "1.1", 129: "0.28", 6: String(sd * sg * 45), 21: String(ch), 24: "3", 25: "40" }]);
    shown.push({ k: L.from, X: q.x - 45 - off(q), y: q.y, parts, pc: true, hw: 25, used: i < D ? i : -1 }); });   // v13h (his: "the spike is not for indication, its for forcing the jump"): the mark stands where you press, 1.5 blocks before the spike
  const RS = rng(SEED + 11);
  for (let k = 0; k <= D; k++) {
    const t0 = k ? OPEN[k - 1] - 1 : 0, t1 = k ? OUTP[D - k] + 2 : END + 2;
    for (const sc of sceneOf(k, t0 * V1, t1 * V1 + W, RS)) shown.push({ k, X: sc.x - eOf(k, sc.x) + alphaOf(k, sc.x), y: sc.y, deco: true, hw: sc.hw,
      parts: sc.parts.map(([id, dx, dy, z, p]) => [id, dx, dy, z, Object.assign({ 21: String(CH.dec(k)), 24: "-3", 25: String(k ? 10 * k + 3 : -12) }, p)]) });
  }
  // v11.2, by design: one emit per object. Every object's size is read as GD reads it (128 / 129 replace 32), its clip
  // half-width comes from its real extent, and an object of dream k that reaches out of window k's height stops the build.
  const ext = (id, p) => { const has = z => p[z] != null && p[z] !== "", sc = has(32) ? +p[32] : 1, sx = has(128) ? +p[128] : sc, sy = has(129) ? +p[129] : sc;
    const t = (+p[6] || 0) * Math.PI / 180, w = 15 * sx, h = 15 * sy; return [Math.abs(w * Math.cos(t)) + Math.abs(h * Math.sin(t)), Math.abs(w * Math.sin(t)) + Math.abs(h * Math.cos(t))]; };
  const winRect = k => { const [x0, y0] = mapK(k, 0, 0), [x1, y1] = mapK(k, W, H); return [wx(x0), wy(y0), wx(x1), wy(y1)]; };
  const outside = [];
  for (const q of shown) {
    const s = Math.pow(S, q.k), [u, v] = mapK(q.k, q.X - camL0, q.y - CAMB), em = [];
    let groups = String(G.copy(q.k)) + lg(q.k) + (q.k ? "." + G.win(q.k) : "") + (q.pc ? "." + (q.used >= 0 ? G.used(q.used) : G.pc(q.k)) : "");
    const gClip = q.k > 0 ? G.clip(nClip++) : 0; if (gClip) groups += "." + gClip;
    const base = { 32: r2(s), 21: String(CH.obj(q.k)), 121: "1", 57: groups };
    if (q.parts) for (const [id, dx, dy, sc, p] of q.parts) { const [pu, pv] = mapK(q.k, q.X + dx - camL0, q.y + dy - CAMB);
      const q2 = Object.assign({}, base, p, { 32: r2(s * sc) });
      if (p[128] || p[129]) { q2[128] = r2((+p[128] || 1) * s * sc); q2[129] = r2((+p[129] || 1) * s * sc); delete q2[32]; }
      em.push(o(id, wx(pu), wy(pv), q2)); }
    else if (!q.gem) em.push(o(q.id, wx(u), wy(v), base));
    else if (EVENTS) { const gsg = groups + "." + G.gem;
      em.push(o(497, wx(u), wy(v), { 32: r2(2.6 * s), 21: String(CH.glow), 57: gsg, 24: "3", 25: "300" }));
      em.push(o(211, wx(u), wy(v), { 32: r2(1.0 * s), 6: "45", 21: String(CH.gem), 57: gsg, 24: "3", 25: "301" }));
      em.push(o(211, wx(u), wy(v), { 32: r2(0.45 * s), 6: "45", 21: "1011", 57: gsg, 24: "3", 25: "302" })); }
    if (gClip) {
      const R_ = winRect(q.k); let hw = 0;
      for (const e of em) { const [ex, ey] = ext(e.id, e.props); hw = Math.max(hw, Math.abs(e.x - wx(u)) + ex);
        if (e.y - ey < R_[1] - 0.5 || e.y + ey > R_[3] + 0.5) outside.push(`dream ${q.k} id ${e.id} at x ${q.X | 0}: y ${(e.y - ey) | 0}..${(e.y + ey) | 0} outside ${R_[1] | 0}..${R_[3] | 0}`); }
      clips.push({ g: gClip, k: q.k, X: q.X, hw: hw / s });
    }
    objs.push(...em);
  }
  if (outside.length) throw new Error(`${outside.length} dream objects reach out of their window:\n  ` + outside.slice(0, 12).join("\n  "));
  const gspot = k => mapK(k, BACK - 110, 15 - CAMB + 60);
  if (CHASER) for (let k = 0; k <= D; k++) objs.push(...dark(k, wx, wy));
  const [bu, bv] = mapK(D, BACK, GY + 45 - CAMB), BURST = 10;
  if (EVENTS) for (let i = 0; i < BURST; i++) objs.push(o(211, wx(bu), wy(bv), { 32: r2(0.3), 6: String(i * 36), 21: String(CH.burst), 57: [G.frame, G.burst, G.burst + 10 + i].join("."), 24: "3", 25: "310" }));

  // triggers. Load (x < 0: GD fires those at load, never ones on the start line): zoom, camera, colours, hidden things
  let ty = 0; const Y = () => 660 + 30 * (ty++ % 60);
  const colTo = (x, ch, c, secs, op = 1) => (x === X0 && (HDR[ch] = { rgb: c, opacity: op }), trig.push(o(899, x, Y(), { 23: String(ch), 7: String(c[0]), 8: String(c[1]), 9: String(c[2]), 10: r2(secs), 35: String(op) })));
  const move = (x, g, dx, dy, secs, ease = 0) => trig.push(o(901, x, Y(), { 51: String(g), 28: r2(dx), 29: r2(dy), 10: r2(secs), 30: String(ease) }));
  const alpha = (x, g, to, secs) => trig.push(o(1007, x, Y(), { 51: String(g), 35: String(to), 10: r2(secs) }));
  // GD keeps the player GDB from the view's left edge; the offset puts it at BACK, and the zoom F about the nest point c
  let camSh = 0;   // v13: a sideways shift of the view (world units), the slide before a jump out keeps you in place on screen
  const cam = (x, c, F, secs, ease = 0, sh = 0) => { const oy = -c[1] / F; if (oy < -0.01) console.warn(`camera under the ground at x ${x | 0}: ${oy.toFixed(1)}`);
    trig.push(o(1913, x, 900, { 371: r2(Z * F), 10: r2(secs), 30: String(ease) }),
      o(1916, x, 930, { 28: r2(GDB / F - BACK - c[0] / F + sh), 29: r2(CAMY === "gd" ? 0 : oy), 10: r2(secs), 30: String(ease) })); };
  const camAt = (P, F) => [P * (1 - F), PY * (1 - F)];
  const layers = (x, d, open, secs) => {
    for (let j = 0; j <= D; j++) {
      const L = PAL[j], n = j < d ? d - j : 0;
      if (j <= open) {
        if (j === 0) { colTo(x, 1000, dimN(L[0], n), secs); colTo(x, CH.gnd(0), dimN(L[1], n), secs); colTo(x, 1001, dimN(L[1], n), secs); colTo(x, 1009, dimN(L[1], n), secs); colTo(x, CH.deco, dimN(WHITE, n), secs, 0.9); colTo(x, CH.border(0), dimN(L[2], n), secs); }   // v13e: GD's own ground under ours in the same colour, so a culled piece at the screen's left edge shows nothing different (his flicker)
        else { colTo(x, CH.plate(j), dimN(L[0], n), secs); colTo(x, CH.gnd(j), dimN(L[1], n), secs); colTo(x, CH.border(j), dimN(L[2], n), secs); }
        colTo(x, CH.obj(j), dimN(L[1], n), secs); colTo(x, CH.dec(j), dimN(DEC[j], n), secs);
      } else {
        // v13k: a dream closes BY COLOUR: all its channels fade to the plate of the deepest dream still open (what is behind
        // it), then its group goes to alpha 0 once it is invisible. A group-alpha fade striped (overlapping bar pieces drew
        // at double alpha); GD ignores the channel opacity (v9), so the colour itself must reach the background.
        const bk = dimN(PAL[open][0], open < d ? d - open : 0);
        [CH.plate(j), CH.gnd(j), CH.obj(j), CH.border(j), CH.dec(j)].forEach(ch => colTo(x, ch, bk, secs));
      }
      if (j >= 1 && j > open) alpha(x + (secs ? secs * V1 + 2 : 0), G.win(j), 0, 0);
    }
  };
  for (const { k, live } of clockSpans) for (const [p, q] of live) {            // the hands turn while the dream is live
    const n = Math.max(1, Math.ceil((q - p) / V1 / 1.5)), d = (q - p) / n, secs = d / V1;
    for (let i = 0; i < n; i++) { const x = p + i * d;
      trig.push(o(1346, x, Y(), { 51: String(G.clkM(k)), 71: String(G.clkC(k)), 68: r2(CLK.rate[k] * secs * 6), 10: r2(secs), 30: "0" }));
      trig.push(o(1346, x, Y(), { 51: String(G.clkH(k)), 71: String(G.clkC(k)), 68: r2(CLK.rate[k] * secs * 0.5), 10: r2(secs), 30: "0" })); } }
  const avShow = (x, k, op, secs = 0) => { alpha(x, G.av(k), op, secs); colTo(x, CH.av(k), LIME, secs, op); colTo(x, CH.avO(k), BLACK, secs, op); colTo(x, CH.avI(k), CYAN, secs, op); };
  cam(X0, [0, 0], 1, 0);
  trig.push(o(2899, X0, 630, { 161: "1", 195: "1", 532: "1" }));
  layers(X0, 0, 0, 0);
  if (SAY) { colTo(X0, CH.say, WHITE, 0); colTo(X0, CH.sayDark, [15, 20, 60], 0); DIALOG.forEach(([t0, t1], i) => { alpha(X0, G.say(i), 0, 0); alpha(t0 * V1, G.say(i), 1, 0.3); alpha(t1 * V1, G.say(i), 0, 0.4); }); }
  colTo(X0, CH.real, [0, 0, 0], 0, 0);
  for (let k = 0; k <= D; k++) avShow(X0, k, 0);
  colTo(X0, CH.ghost, [6, 4, 12], 0); colTo(X0, CH.eyes, [20, 15, 40], 0);
  colTo(X0, CH.markIn, [255, 225, 70], 0); colTo(X0, CH.markOut, [120, 240, 255], 0);
  colTo(X0, CH.gem, [120, 255, 230], 0, 0); colTo(X0, CH.glow, [80, 255, 210], 0, 0); colTo(X0, CH.burst, [255, 255, 200], 0);
  for (let k = 0; k <= D; k++) alpha(X0, G.ghost(k), 0, 0);
  alpha(X0, G.burst, 0, 0);
  // v9: GD ignored the channel opacity (v8 probe run: windows white, avatars lime from the start), so hide by group alpha too
  alpha(X0, G.real, 0, 0);
  for (let k = 1; k <= D; k++) alpha(X0, G.win(k), 0, 0);
  // the locks: avatars, windows and ghosts ride with the player (the camera); dream k's play scrolls at s^k
  const lock = (x, g, key, mod, y, secs = 999) => trig.push(o(901, x, y, { 51: String(g), [key]: "1", [key === 58 ? 143 : 144]: r2(mod), 10: r2(secs) }));
  lock(X_LOCK, G.frame, 58, 1, 630);
  for (let k = 0; k <= D; k++) { lock(X_LOCK, G.av(k), 58, 1, 660 + 60 * k); lock(X_LOCK, G.av(k), 59, Math.pow(S, k), 690 + 60 * k); }
  for (let k = 1; k <= D; k++) lock(X_LOCK, G.copy(k), 58, 1 - Math.pow(S, k), 1200 + 30 * k);
  // a frozen dream rides the camera: one more lock of s^k for as long as it is frozen (lock + lock = the camera's own speed)
  for (let k = 0; k <= D; k++) for (const [p, q] of frozen(k)) lock(p, G.copy(k), 58, Math.pow(S, k), Y(), (q - p) / V1);
  // the view of a dream pans (its play and its avatar together, so what you see is always what you play)
  for (const p of PANS) { const s = Math.pow(S, p.k);
    for (let i = 0; i < panSteps; i++) { const a0 = smooth(i / panSteps), a1 = smooth((i + 1) / panSteps), xi = p.x0 + (p.x1 - p.x0) * i / panSteps;
      for (const g of [G.copy(p.k), G.av(p.k)]) move(xi, g, p.d * (a1 - a0) * s, 0, (p.x1 - p.x0) / panSteps / V1); }
  }
  const avMove = (x, k, dx, dy, secs) => { move(x, G.av(k), dx, dy, secs); avPos[k] = [avPos[k][0] + dx, avPos[k][1] + dy]; };
  // clipping: dream k's object shows while it is whole inside its window
  for (const c of clips) {
    const FADE = 0.3 * V1;   // v13c (his "still some flickering ... on the left"): an object leaving at the window's left edge fades out over 0.3 s instead of blinking off
    const vis = x => { const u = c.X + BACK - x + eOf(c.k, x) + deltaOf(c.k, x); return u >= c.hw + FADE && u <= W - c.hw; };
    let on = false; trig.push(o(1007, X0, -300, { 51: String(c.g), 35: "0", 10: "0" }));
    for (let x = X_LOCK + 2; x < LEN; x += 2) { const v = vis(x); if (v !== on) { trig.push(o(1007, x, -330 - (on ? 30 : 0), { 51: String(c.g), 35: v ? "1" : "0", 10: v ? "0.25" : "0.3" })); on = v; } }
  }
  const bob = (k, x0, x1) => { const a = 14 * Math.pow(S, k); for (let x = x0; x < x1 - 0.5 * V1; x += 1.2 * V1) { move(x, G.ghost(k), a, 0, 0.6, 2); move(x + 0.6 * V1, G.ghost(k), -0.6 * a, 0, 0.6, 2); } };   // v12: it breathes and gains a little each time
  // the event: a dark flash, a shake, the ghost drifts in from the left
  { const xr = REVEAL * V1;
    if (EVENTS) { trig.push(o(1006, xr, Y(), { 51: "1000", 7: "40", 8: "0", 9: "60", 45: "0.05", 46: "0.15", 47: "0.8" }));
    trig.push(o(1520, xr, Y(), { 75: "2", 84: "0.05", 10: "0.6" })); }
    move(X0, G.ghost(0), -260, 0, 0); alpha(xr, G.ghost(0), 1, 0.4); move(xr, G.ghost(0), 260, 0, 1.4, 2);
    bob(0, xr + 1.5 * V1, lin[0].xp); }
  OPEN.forEach((t, i) => { const k = i + 1, x = t * V1;
    // v13f (his: "each dream next dream form slowly ... the whole screen slowly revealing before the jump"): the window shows at
    // once in the colour of the dream behind it (unseen), then every part colours in over 4 s. A slow GROUP ALPHA fade drew
    // stripes where the bar pieces overlap (doubled alpha), so the fade is done by colour, fully opaque all the way.
    const bh = PAL[k - 1][0], FS = 5.0, ch5 = [[CH.plate(k), PAL[k][0]], [CH.gnd(k), PAL[k][1]], [CH.obj(k), PAL[k][1]], [CH.dec(k), DEC[k]], [CH.border(k), PAL[k][2]]];
    for (const [ch] of ch5) colTo(x - 0.05 * V1, ch, bh, 0);
    alpha(x, G.win(k), 1, 0);
    // v13h (his: "the window is not slowly appearing, it just pops"): GD did fade the colour (v13f frame at 5.0 s: 12% of the way),
    // but a sharp-edged box reads at once even 12% off its surroundings. So the colour eases IN: a chain of steps along u^3,
    // the first second barely moves, the border last (u^4)
    const mix = (a, c, u) => a.map((v, i) => Math.round(v + (c[i] - v) * u)), NS = 8;
    for (const [ch, c] of ch5) for (let i = 1; i <= NS; i++) colTo(x + 0.05 * V1 + (i - 1) * FS / NS * V1, ch, mix(bh, c, Math.pow(i / NS, ch === CH.border(k) ? 4 : 3)), FS / NS);
    if (k === D) { colTo(x + 0.6 * V1, CH.gem, [120, 255, 230], 0.6); colTo(x + 0.6 * V1, CH.glow, [80, 255, 210], 0.6, 0.45); } });
  // a leap: YOUR press off the ledge carries you from dream k0 to dream k1. Both avatars draw the same path: from where you
  // were to where you land (linear moves at the route's own ticks), the up-and-down is the real jump through the y locks
  // (dream k1's lock is smaller, so it gets the difference back while you are in the air); mid-air one fades into the other
  const STEPS = 10;
  const leap = (L, target, c0, F0, c1, F1) => {
    const k0 = L.from, k1 = L.to, s0 = Math.pow(S, k0), s1 = Math.pow(S, k1), n = L.tl - L.tp;
    const panAt = k => Math.pow(S, k) * deltaOf(k, L.xp - 1);   // the pans already done on that dream (moved its avatar too)
    const P0 = [avPos[k0][0] + panAt(k0), avPos[k0][1]];
    avPos[k1] = [avPos[k1][0] + panAt(k1), avPos[k1][1]];       // positions as drawn now (pans included) for this leap
    const back = [panAt(k0), panAt(k1)];
    const want = (i, k) => { const u = i / STEPS, t = L.tp + Math.round(n * u), h = L.h(t);
      return [P0[0] + (target[0] - P0[0]) * u, P0[1] + (target[1] - P0[1]) * u + (Math.max(s0, s1) - Math.pow(S, k)) * h]; };   // v13l (his: on the way out "we like jump down"): both avatars draw the BIGGER dream's arc, so a jump out rises over the spikes too
    const x0 = L.xp;
    { const w0 = want(0, k1); avMove(x0 - 1, k1, w0[0] - avPos[k1][0], w0[1] - avPos[k1][1], 0); }
    for (let i = 0; i < STEPS; i++) {
      const t0 = L.tp + Math.round(n * i / STEPS), t1 = L.tp + Math.round(n * (i + 1) / STEPS), xi = L.xAt(t0), secs = (t1 - t0) / TPS;
      for (const k of [k0, k1]) { const a = want(i, k), b = want(i + 1, k); avMove(xi, k, b[0] - a[0], b[1] - a[1], secs); }
    }
    const air = n / TPS, camSecs = Math.max(air, 1.8);   // v12: a slower, eased camera through each jump
    const xc0 = L.xl + 0.1 * V1;   // v13 (his: "less acrobatic"): the view settles only after you land, the jump itself is a plain jump
    for (let i = 1; i <= 8; i++) { const u = smooth(i / 8); cam(xc0 + (i - 1) * camSecs / 8 * V1, [0, 1].map(j => c0[j] + (c1[j] - c0[j]) * u), F0 + (F1 - F0) * u, camSecs / 8, 0, camSh * (1 - u)); }
    camSh = 0;
    for (const k of [k0, k1]) trig.push(o(1346, x0, Y(), { 51: String(G.av(k)), 71: String(G.av(k)), 68: "180", 10: r2(air), 30: "0" }));
    avShow(L.xAt(L.tp + Math.round(0.3 * n)), k0, 0, 0.4 * air); avShow(L.xAt(L.tp + Math.round(0.3 * n)), k1, 1, 0.4 * air);
    avPos[k1][0] -= back[1];                                  // keep avPos free of pans (deltaOf adds them back)
    return L.xl;
  };
  // the jumps in: the real player hides as it leaves the original (the avatar takes its place exactly), dream d freezes
  lin.forEach((L, d) => {
    if (d === 0) { trig.push(o(1612, L.xp, 600)); avShow(L.xp, 0, 1); }
    layers(L.xp, d + 1, d + 1, 0.6);
    alpha(L.xp + 0.4 * V1, G.pc(d), 0, 0.8); alpha(L.xp + 0.4 * V1, G.used(d), 0, 0.8);   // v11: the dream you leave keeps its deco, its blocks fade (v12: its jump-in ledge + mark for good)
    const xl = leap(L, avPos[d + 1].slice(), camAt(PR, FK(d)), FK(d), camAt(PR, FK(d + 1)), FK(d + 1));
    const [g0u, g0v] = gspot(d), [g1u, g1v] = gspot(d + 1);
    move(L.xp + 0.2 * V1, G.ghost(d), 0.2 * W * Math.pow(S, d), 0, 2.0, 2);   // the dark swallows the dream behind you (the next window covers it)
    move(X0, G.ghost(d + 1), -0.15 * W * Math.pow(S, d + 1), 0, 0);
    alpha(xl + 0.6 * V1, G.ghost(d + 1), 1, 1.5); move(xl + 0.6 * V1, G.ghost(d + 1), 0.15 * W * Math.pow(S, d + 1), 0, 2.5, 2);
    bob(d + 1, xl + 1.5 * V1, d + 1 < D ? lin[d + 1].xp : (CLIMAX * V1));
  });
  { const xc = (CLIMAX + 0.2) * V1;
    if (EVENTS) { alpha(xc, G.gem, 0, 0.25);
    // v10: no white pulse on the background channel: in GD it lit only GD's own background round the still sky plate (v9 probe, 34 s)
    trig.push(o(1520, xc, Y(), { 75: "1.5", 84: "0.05", 10: "0.5" }));
    alpha(xc, G.burst, 1, 0); const rr = 70 * Math.pow(S, D);
    for (let i = 0; i < BURST; i++) { const an = 2 * Math.PI * i / BURST; move(xc, G.burst + 10 + i, Math.cos(an) * rr, Math.sin(an) * rr, 0.7, 2); }
    alpha(xc + 0.5 * V1, G.burst, 0, 0.5); }
    alpha(xc + 0.1 * V1, G.ghost(D), 0, 0.6); move(xc + 0.1 * V1, G.ghost(D), -40 * Math.pow(S, D), 30 * Math.pow(S, D), 0.6, 2);
        layers(xc + 0.6 * V1, D, D, 0.8); }
  // the jumps out (v11): from where you play, YOUR press off the ledge drops you straight down into the dream around, which goes
  // on from where it froze (its blocks fade back in); the window you left closes behind you
  lout.forEach((L, i) => {
    const d = L.from, target = [SPOT[d - 1][0] + AOUT[d - 1] * Math.pow(S, d - 1), SPOT[d - 1][1]];
    // v13 (his: "move the window slowly to the left, and then jump properly to the next, without the jump back"): before your
    // press the whole dream (window, play, you) drifts left until the spot in the dream around is one plain jump ahead
    // v14b: no slide before the jump out (it made both plays move together)
    // v12b (his note): the dream below stays frozen until YOUR press; only then it wakes (blocks back, frame flash)
    if (d - 1) colTo(L.xp, CH.border(d - 1), PAL[d - 1][2], 0.4);   // v13: no white flash
    if (d < D) alpha(L.xp - 0.3 * V1, G.ghost(d), 0, 0.6);
    const xl = leap(L, target, camAt(PR, FK(d)), FK(d), camAt(PR, FK(d - 1)), FK(d - 1));
    alpha(xl - 0.08 * V1, G.pc(d - 1), 1, 0.25);   // v14b: the dream around wakes as you land, not at the press
    alpha(xl + 0.2 * V1, G.ghost(d - 1), 0, 2.2); move(xl + 0.2 * V1, G.ghost(d - 1), -0.5 * W * Math.pow(S, d - 1), 0, 2.2, 2);   // v12: going home, the light drives the dark back
    layers(L.xp + 0.1 * V1, d - 1, d, 0.4);
    layers(xl + 0.25 * V1, d - 1, d - 1, 0.6);
  });
  // v11 (his note): the avatar spins like a real cube on every jump of its own (half a turn over the air time), not only on leaps
  { const pth = R0.path, leapT = new Set(LP.map(L => L.tp)), t0 = lin[0].tp, t1 = lout[D - 1].tl;
    const liveAt = t => { let d = 0; for (const L of LP) if (L.tl <= t) d = L.to; return d; };
    for (const e of R0.events) { if (e.type !== "press" || e.tick <= t0 || e.tick >= t1 || leapT.has(e.tick)) continue;
      let tl = e.tick + 2; while (pth[tl] && !pth[tl].grounded) tl++;
      const air = (tl - e.tick) / TPS; if (air < 0.1 || air > 1.5) continue;
      const k = liveAt(e.tick); trig.push(o(1346, pth[e.tick].x, Y(), { 51: String(G.av(k)), 71: String(G.av(k)), 68: "180", 10: r2(air), 30: "0" })); } }
  // home: once the original's view has slid back, the avatar is exactly where you are, and you are yourself again
  // v14b: when the last jump out lands forward (AOUT[0] > 0) the original is drawn shifted too, so avatar 0 stays to the end;
  // swapping to the real player would snap you back by AOUT[0]. Only with no forward landing is the swap seamless.
  if (Math.abs(AOUT[0]) >= 1) { const xe = Math.max(lout[D - 1].xl + 0.25 * V1, ...trig.filter(t => t.id === 1916).map(t => t.x + 5)), secs = +arg("homepan", 5);   // v14c (his "playing a bit too much to the right after i exit")
    cam(xe, [0, 0], 1, secs, 1, AOUT[0]); move(xe, G.frame, AOUT[0], 0, secs, 1); }
  if (Math.abs(AOUT[0]) < 1) { const xs = lout[D - 1].xl + 0.4 * V1; trig.push(o(1613, xs, 600)); avShow(xs, 0, 0); }
  objs.push(o(1, LEN + 600, -300));
  objs.push(...trig);
  const level = writeLevel(objs, HDR);
  return { level, play, triggers: trig.length, route: R0 };
}
function solveAndSave() {
  const S_ = require("./solutions.js"), L = readGdlvl(OUT), w = GD.makeWorld(L.level.objects, L.level.header), r = GD.solve(w, { maxStates: 40000000 });
  if (!r || !r.ok) return { ok: false, why: r && r.why };
  S_.put(L.levelStr, Object.assign({}, r, { plan: S_.planCommit() }), L.level, w);
  // the probe run (his go first): node tools/probe.js play file:levels/lab/gdlm_dream_lab.gdlvl --launch --events <this> ; read: tools/fxvs.js
  const shots = [3, 5, 8, 9.5, 10.3, 11, 17.5, 18.2, 19, 25.5, 26.2, 27, 34.3, 36, 40, 41.5, 42.2, 43, 49.5, 50.2, 51, 57.5, 58.2, 59, 63].map(t => Math.round(t * TPS))
    // v13d: his flicker at ~40% (v13e frames at 30-31 s and 47-48 s were steady): one shot every 4 ticks (60 a second) over 26.15-28.65 s
    .concat([27.4].flatMap(c => Array.from({ length: 150 }, (_, i) => Math.round((c - 1.25) * TPS) + 4 * i)));
  require("fs").writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/dreamlab.js", attempts: 1,
    runs: [{ label: "route", events: r.events }],
    // stations for tools/fxvs.js: the phases of the run, each with every watched group
    stations: [[0, 9.9, "start: dream 0, windows hidden"], [9.9, 17.9, "dream 1"], [17.9, 25.9, "dream 2"], [25.9, 34, "dream 3"],
      [34, 41.9, "gem"], [41.9, 49.9, "back in 2"], [49.9, 57.9, "back in 1"], [57.9, END + 2, "back home"]]
      .map(([t0, t1, name], n) => ({ n: n + 1, name, span: [Math.round(t0 * TPS), Math.round(t1 * TPS)], groups: [5, 30, 10, 11, 12, 13, 20, 21, 22, 23, 81, 82, 83, 91, 92, 93, 100, 101, 102, 103] })),
    note: "v11: jumps straight up / down (no edge, no slide, no pans), chevrons on every jump, frozen dreams keep only deco; v10: does each dream you leave vanish (group alpha), no white pulse at 34 s; v9: do the windows stay hidden till they open (group alpha 91-93), is the real player hidden after the first jump (1612), do the dream copies sit where the sim puts them (copy / avatar / layer groups)",
    watch: { groups: [5, 30, 20, 21, 22, 23, 91, 92, 93], every: 24, shots, half: true } }, null, 1));
  return { ok: true, presses: r.events.filter(e => e.type === "press").length };
}
if (require.main === module) {
  require("./heavy.js").claim();
  const b = build();
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${b.level.objects.length} objects (${b.play.length} play, ${b.triggers} triggers), ${(LEN / V1).toFixed(0)} s`);
  for (const L of b.route.leaps) console.log(`  leap ${L.from} -> ${L.to}: press ${(L.tp / TPS).toFixed(2)} s, ${((L.tl - L.tp) / TPS).toFixed(2)} s in the air`);
  const s = solveAndSave(); console.log(s.ok ? `route saved: ${s.presses} presses` : `NOT solved: ${s.why}`);
}
module.exports = { build, mapK };
