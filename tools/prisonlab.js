// node tools/prisonlab.js [--check] [--seed N] [--k 4] [--jumps 4] [--out levels/lab/gdlm_119_prison_lab.gdlvl]
//   -> GDLM 119 prison escape lab (PRISON.md): the opening of the prison escape level (Evgeni 2026-12-13, voice).
//   "There is a character in front of me ... he says follow me, we will escape prison ... the path is completely randomized";
//   "everything looks like one big spikes but the prisoner jumps through them and either they just vanish somehow or remain
//   without hitboxes ... we have to follow him and it's randomized. If we just randomly jump, it doesn't work."
//
//   The floor of the cell block is ONE field of spikes. A fellow prisoner runs LEAD s ahead of the player (lock to player x)
//   and jumps through it on the run's path; where his feet come down, the spikes sink into the floor (a move down, then a
//   toggle off), so the player sees the safe ground appear under him ~0.7 s ahead and nowhere else. Nothing marks the path
//   before he gets there.
//   Randomness: K paths (variants) for the field, each a press pattern of JUMPS jumps generated presses first (sim), its safe
//   cells = every cell the cube stands on in that pattern, with every press moved by up to +-SLACK ticks. Every trigger of
//   variant v (the sinking spikes, the prisoner's height moves) carries the room group R(v), switched off at the start; a
//   chain of random triggers 1912 at x 300 picks ONE variant on every attempt (no persistent item: a new path after every
//   death, so the path can never be learnt, only followed). GD-doable only: 1912 chain + spawn-only toggles (GDLM 104),
//   toggles, moves, lock to player x (GDLM 112).
//   Checks (sim): every variant clears with its own presses; every variant's presses DIE on every other variant; random
//   tapping and holding die; every chunk of safe floor appears >= MIN_LEAD s before the player reaches it and <= SEEN_LEAD
//   (on screen); the random chain reaches every variant.
//   Then (his go first): node tools/probe.js play file:levels/lab/gdlm_119_prison_lab.gdlvl --launch --events <probe>
//   (GD rolls its own path: the probe file carries one fixed-pick copy per variant, `--fixed v`).
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const G = require("./grounded.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_119_prison_lab.gdlvl"));
const NAME = "GDLM 119 prison lab", SEED = +arg("seed", 1), K = +arg("k", 4), JUMPS = +arg("jumps", 4);
const FIXED = arg("fixed", null);   // a copy with the roll replaced by variant FIXED (for a probe run: GD rolls its own)
const quiet = f => { const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
const o = (id, x, y, p, e) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) }, e || {});
const txt = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
const r3 = v => String(Math.round(v * 1000) / 1000);
const trig = (id, x, p, y) => o(id, x, y == null ? 600 : y, Object.assign({ 36: 1 }, p));
const toggle = (x, g, on, extra) => trig(1049, x, Object.assign({ 51: g, 56: on ? 1 : 0 }, extra || {}));
const alpha = (x, g, to, s) => trig(1007, x, { 51: g, 35: r3(to), 10: r3(s) });
const move = (x, g, dx, dy, s, ease = 0) => trig(901, x, { 51: g, 28: r3(dx), 29: r3(dy), 10: r3(s), 30: ease, 85: 2 });
const lockX = (x, g, s) => trig(901, x, { 51: g, 28: 0, 29: 0, 10: r3(s), 58: 1, 143: 1, 85: 2 });
const colour = (x, ch, rgb) => trig(899, x, { 23: ch, 7: rgb[0], 8: rgb[1], 9: rgb[2], 10: 0, 35: 1 });
const inG = (ob, g) => { const k = ob.props[57]; ob.props[57] = k ? k + "." + g : String(g); return ob; };
const TPS = 240, U = 311.58;          // 1x: units a second
const LEAD = 0.7, MIN_LEAD = 0.55, SEEN_LEAD = 0.95;   // DRAWER.md GD run 2: 0.7 s ahead = screen x ~430 of ~569
const F0 = 34, SLACK = 14;            // the field's first column; press timing slack kept safe (ticks, ~58 ms each way)
const SINK = 0.15;                    // s: a spike sinking under the prisoner's feet
const ROLL_X = 300;                   // the roll past the first ~1 s (GDLM 104 v1: a roll at x 21 did nothing on attempt 1)
const GR = { room: 2100, cell: 2200, pick: 2150, link: 2140, guide: 2090 };   // group ids (all < 10000)
const CH = { guide: 60, stripe: 61, bar: 62, wall: 63, skin: 64 };

// a seeded random
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = Math.imul(s ^ (s >>> 15), 0x2C1B3C6D) + 0x9E3779B9 >>> 0, (s >>> 8) / 16777216); }

// ---- the variants: press patterns on flat ground, presses first
function cellsUnder(p, c0, c1) {      // cells whose spike hitbox (x 12-18 in the cell, y 9-21) the cube box would touch on the ground
  const out = new Set();
  for (const s of p) { if (s.dead || s.y >= 36) continue;            // y = the cube's centre: its box clears a spike top (21) above 36
    for (let c = Math.floor((s.x - 18) / 30); c <= Math.ceil((s.x + 18) / 30); c++) if (Math.abs(s.x - (30 * c + 15)) < 18 && c >= c0 && c <= c1) out.add(c); }
  return out;
}
function patterns(width) {
  const flat = GD.makeWorld([o(1, 30 * (F0 + width + 40), 600)], {});
  const vs = [], R = rng(SEED * 7919 + 13);
  for (let tries = 0; vs.length < K && tries < 400; tries++) {
    // walk w cells, jump; JUMPS times. Walks drawn 1-5 cells of ground after a landing (at least ~0.1 s to read and press)
    const ev = []; let x = 30 * F0 + 15 + (1 + Math.floor(R() * 4)) * 30;
    let path = null, ok = true;
    for (let j = 0; j < JUMPS; j++) {
      const tick = Math.round(x / U * TPS);
      ev.push({ tick, type: "press" }, { tick: tick + 3, type: "release" });
      path = GD.run(flat, ev).path;
      const land = path.findIndex((s, i) => i > tick + 20 && s.grounded && !path[i - 1].grounded);
      if (land < 0) { ok = false; break; }
      x = path[land].x + (1 + Math.floor(R() * 5)) * 30 - (j === JUMPS - 1 ? 0 : 0);
    }
    if (!ok) continue;
    const xEnd = x + 30;
    if (xEnd > 30 * (F0 + width)) continue;
    // safe cells: the cube on the ground with each press moved by -SLACK..+SLACK (one at a time and all together)
    const safe = new Set(), base = GD.run(flat, ev).path.filter(s => s.x < 30 * (F0 + width));
    const add = p => { for (const c of cellsUnder(p.filter(s => s.x < 30 * (F0 + width)), F0, F0 + width - 1)) safe.add(c); };
    add(base);
    for (const d of [-SLACK, -SLACK / 2, SLACK / 2, SLACK]) add(GD.run(flat, ev.map(e => ({ tick: e.tick + Math.round(d), type: e.type }))).path);
    // the walk after the last landing runs to the field's end
    for (let c = Math.floor(xEnd / 30) - 1; c < F0 + width; c++) safe.add(c);
    const v = { ev, safe: [...safe].sort((a, b) => a - b) };
    // distinct: no two variants may share their first jump cell; nor the same set
    const key = v.safe.join(",");
    if (vs.some(q => q.safe.join(",") === key || q.ev[0].tick === v.ev[0].tick)) continue;
    vs.push(v);
  }
  if (vs.length < K) throw new Error("only " + vs.length + " distinct variants");
  return vs;
}

// ---- the prisoner: an orange jumpsuit with black stripes, a shaved head, a little scar of a grin
function prisoner(x, y, g) {
  const p = (id, dx, dy, sc, ch, rot, z, extra) => inG(o(id, x + dx, y + dy, Object.assign({ 21: ch, 24: 9, 25: z || 20, 32: sc }, extra || {}), { rot: rot || 0 }), g);
  return [
    p(211, 0, 0, 0.75, CH.guide), p(211, 0, 6, 0.75, CH.stripe, 0, 21, { 128: 1, 129: 0.08 }), p(211, 0, -6, 0.75, CH.stripe, 0, 21, { 128: 1, 129: 0.08 }),   // body + stripes
    p(211, 0, 20, 0.45, CH.skin, 0, 22), p(211, -3, 23, 0.08, 1010, 0, 23), p(211, 5, 23, 0.08, 1010, 0, 23),                                                     // head, eyes
    p(211, 1, 16, 0.25, 1010, 0, 23, { 128: 1, 129: 0.08 }),                                                                                                    // grin
    p(211, 14, 4, 0.18, CH.guide, -30, 19), p(211, -8, -14, 0.2, CH.guide, 0, 19), p(211, 8, -14, 0.2, CH.guide, 0, 19),                                       // arm, legs
  ];
}

function make(fixed) {
  const B = quiet(() => build({ name: NAME, desc: "Follow him. Only where he steps is safe.", objects: [["block", 600, 20]] }, "prisonlab", {}));
  const L = B.level; L.objects = [];
  const WIDTH = 2 + 5 * JUMPS + 4 * JUMPS + 4;          // columns: room for K patterns
  const V = patterns(WIDTH), F1 = F0 + WIDTH - 1, END = F1 + 24;
  const objs = [];
  objs.push(colour(3, CH.guide, [255, 130, 30]), colour(3, CH.stripe, [30, 20, 15]), colour(3, CH.bar, [90, 95, 105]), colour(3, CH.wall, [40, 42, 50]), colour(3, CH.skin, [235, 185, 145]),
    colour(3, 1000, [28, 30, 38]), colour(3, 1001, [55, 58, 66]));                       // bg, ground: a dim cell block
  // ---- the field: one spike per cell, each its own group (sinks when the run's variant steps there)
  for (let c = F0; c <= F1; c++) objs.push(o(8, 30 * c + 15, 15, { 57: GR.cell + (c - F0) }));
  // ---- the cell block: bars behind the field, a ceiling beam
  for (let c = 0; c <= END; c += 2) objs.push(o(211, 30 * c + 15, 150, { 21: CH.bar, 24: -3, 25: -10, 128: 0.12, 129: 7 }));
  for (let c = 0; c <= END; c += 6) objs.push(o(211, 30 * c + 15, 270, { 21: CH.wall, 24: -3, 25: -9, 128: 6, 129: 0.6 }));
  // ---- the random pick: all variants off, a 1912 chain at ROLL_X turns ONE on (every attempt)
  for (let v = 0; v < K; v++) objs.push(toggle(30, GR.room + v, false));
  if (fixed != null) objs.push(toggle(ROLL_X, GR.room + fixed, true));
  else {
    for (let j = 0; j < K - 1; j++) { const q = trig(1912, ROLL_X + j, { 51: GR.pick + j, 71: j + 1 < K - 1 ? GR.link + j + 1 : GR.pick + K - 1, 10: +(100 / (K - j)).toFixed(3) }, 640);
      if (j > 0) { q.props["62"] = "1"; inG(q, GR.link + j); } objs.push(q); }
    for (let v = 0; v < K; v++) objs.push(inG(toggle(ROLL_X + 6, GR.room + v, true, { 62: 1 }), GR.pick + v));
  }
  // ---- per variant: the sinking spikes and the prisoner's height, all in its room group
  const flat = GD.makeWorld([o(1, 30 * (END + 10), 600)], {});
  const runs = V.map(v => GD.run(flat, v.ev).path);
  V.forEach((v, k) => {
    for (const c of v.safe) { const xs = 30 * c + 15 - LEAD * U - 24;             // just before his feet come down there
      objs.push(inG(move(xs, GR.cell + (c - F0), 0, -30, SINK, 2), GR.room + k), inG(toggle(xs + 0.35 * U, GR.cell + (c - F0), false), GR.room + k)); }
    const rt = G.route(runs[k]), xAt = t => rt.at(t).x, yAt = t => rt.at(t + LEAD).y;
    const t0 = 0.05, t1 = (30 * (F1 + 4)) / U - LEAD;
    const T = { move: (x, g, dx, dy, s, e) => inG(move(x, g, dx, dy, s, e), GR.room + k) };
    objs.push(...G.moves(T, xAt, GR.guide, t0, t1, t => yAt(t) - yAt(t0), { tol: 1.5, dt: 1 / 60 }));
  });
  // ---- the prisoner rides LEAD s ahead from the start; "FOLLOW ME!" over his head for the run-up
  const gx = 15 + LEAD * U, gy = 15;
  objs.push(...prisoner(gx, gy, GR.guide), lockX(6, GR.guide, (30 * END) / U));
  objs.push(inG(o(914, gx, gy + 60, { 31: txt("FOLLOW ME!"), 32: 0.45, 24: 9, 25: 30 }), GR.guide + 1), lockX(6, GR.guide + 1, 2.4), alpha(30 * F0 - 150, GR.guide + 1, 0, 0.4));
  objs.push(alpha(30 * (F1 + 6), GR.guide, 0, 0.6));
  objs.push(o(914, 30 * (END - 10), 120, { 31: txt("OUT OF THE CELL BLOCK"), 32: 0.5, 24: 9 }), o(1, 30 * END + 15, 600, { 24: -3 }));
  L.objects = objs;
  // the plans on the level: each variant's presses as they are
  return { B, L, V, F1, END, runs };
}

// a world whose roll is variant v's (the same objects, the chain replaced by its toggle)
function worldFor(M, v) { const objs = M.L.objects.filter(q => q.id !== 1912 && !(q.id === 1049 && q.props[62] === "1"));
  objs.push(toggle(ROLL_X, GR.room + v, true)); return GD.makeWorld(objs, M.L.header); }

const M = make(FIXED == null ? null : +FIXED);
let ok = true; const say = (good, line) => { console.log((good ? "  ok  " : "  !!  ") + line); if (!good) ok = false; };
const xF0 = 30 * F0, xF1 = 30 * (M.F1 + 1);
M.V.forEach((v, k) => {
  const r = GD.run(worldFor(M, k), v.ev), p = r.path, e = p[p.length - 1];
  say(r.done, `path ${k + 1}: ${v.ev.length / 2} jumps, ${v.safe.length} safe cells of ${M.F1 - F0 + 1} -> ${r.done ? "clears" : "dies at x " + Math.round(e.x)}`);
  // its own window: every press moved alone
  let lo = 0, hi = 0; for (let d = 1; d <= 40; d++) { if (GD.run(worldFor(M, k), v.ev.map((q, i) => ({ tick: q.tick - (i < 2 ? d : 0), type: q.type }))).done) lo = d; else break; }
  for (let d = 1; d <= 40; d++) { if (GD.run(worldFor(M, k), v.ev.map((q, i) => ({ tick: q.tick + (i < 2 ? d : 0), type: q.type }))).done) hi = d; else break; }
  say(lo + hi >= 12, `path ${k + 1}: first jump's window ${((lo + hi + 1) / TPS * 1000).toFixed(0)} ms (-${lo} / +${hi} ticks)`);
  const others = M.V.map((q, j) => j === k ? null : GD.run(worldFor(M, k), q.ev).done ? j + 1 : null).filter(x => x);
  say(!others.length, `path ${k + 1}: the other paths' presses die here` + (others.length ? `; but path ${others.join(",")} clears` : ""));
  // random play: no press, hold all the way, 200 random tap patterns (3-6 taps in the field)
  const R = rng(1000 + k); let lucky = 0;
  for (let n = 0; n < 200; n++) { const ev = [], m = 3 + Math.floor(R() * 4); for (let i = 0; i < m; i++) { const t = Math.round((xF0 + R() * (xF1 - xF0)) / U * TPS); ev.push({ tick: t, type: "press" }, { tick: t + 3, type: "release" }); }
    ev.sort((a, b) => a.tick - b.tick || (a.type === "press" ? -1 : 1)); if (GD.run(worldFor(M, k), ev).done) lucky++; }
  const none = GD.run(worldFor(M, k), []).done, hold = GD.run(worldFor(M, k), [{ tick: 1, type: "press" }]).done;
  say(!none && !hold && lucky <= 2, `path ${k + 1}: no press ${none ? "CLEARS" : "dies"}, hold ${hold ? "CLEARS" : "dies"}, random taps clear ${lucky} of 200`);
  // lead: the floor under each landing appears LEAD s ahead (on screen) and never later than MIN_LEAD
  const tAt = x => { const i = p.findIndex(s => s.x >= x); return i < 0 ? Infinity : i / TPS; };
  const leads = v.safe.map(c => tAt(30 * c) - tAt(30 * c + 15 - LEAD * U - 24));
  say(Math.min(...leads) >= MIN_LEAD && Math.max(...leads) <= SEEN_LEAD, `path ${k + 1}: safe floor shows ${Math.min(...leads).toFixed(2)}-${Math.max(...leads).toFixed(2)} s ahead`);
});
if (FIXED == null) { const seen = new Set(); for (let s = 0; s < 64; s++) { const w = GD.makeWorld(M.L.objects, M.L.header); w.rseed = s;
  const p = GD.run(w, []).path, st = p.find(q => q.x > ROLL_X + 60) || p[p.length - 1];
  for (let v = 0; v < K; v++) if (st.off && st.off[GR.room + v] === false) seen.add(v); }
  say(seen.size === K, `random chain: ${seen.size} of ${K} paths picked over 64 seeds`); }
console.log(ok ? "prison lab as planned" : "!! prison lab NOT as planned");
if (process.argv.includes("--check")) process.exit(ok ? 0 : 1);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const out = FIXED == null ? OUT : OUT.replace(/\.gdlvl$/, `_p${+FIXED + 1}.gdlvl`);
writeGdlvl(out, M.B.rec, M.L);
fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: M.V[FIXED == null ? 0 : +FIXED].ev, alt: Object.fromEntries(M.V.map((v, k) => ["path" + (k + 1), v.ev])) }));
console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json");
