#!/usr/bin/env node
// node tools/flybench.js [--types smoothswing,motifwave,smoothship] [--tiers normal,hard] [--seeds 1-6] [--cols 80] [--speed 1x]
//      [--bpm 145] [--opts '{"zoom":0.8}'] [--out dir] [--px 10] [--jobs 4] [--best 3]
//   -- FLYING PIECES SIDE BY SIDE, PLAYED AND JUDGED (Evgeni 2026-12-23 on swing, wave and ship: "swing is not swingy enough", "we
//   are sliding way too much ... there is no reason to slide", "the ship looks a bit too open ... lacking some variety", "more
//   holds/releases in ship/wave", "double swing portal, one after the other, super awkward"). Each piece is made as a level build makes
//   it, its planned inputs replayed in the real physics, measured along the flight, one row at a time to <out>/results.jsonl as it is
//   done, and drawn (tools/playpic.js) into <out>/<type>_<tier>.png. What is measured, and what a fun piece has: WANT below.
// Module: judge(z) -> the row; WANT, faults(row) -> [text]; used by tests/flybench.js and tools that pick a seed.
"use strict";
if (require.main === module && !process.env.FLYBENCH_CHILD) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), cp = require("child_process"), io = require("./io.js"), { GD } = io, SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), { build } = require("./make.js");
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const TPS = 240;
// a piece as a level with its planned inputs: {objs, header, w, ev, run, a, b (columns of the piece in the level)}
function level(z) { const S = LC.specOf(Object.assign({ key: z.mode }, z)), lv = quiet(() => build(S.spec, "flybench", {}).level), w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
  const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
  for (const q of z.presses || []) { const a = tk([].concat(q)[0]), b = Array.isArray(q) ? tk(q[1]) : a + 1; ev.push({ tick: a, type: "press" }, { tick: Math.max(a + 1, b), type: "release" }); }
  ev.sort((a, b) => a.tick - b.tick || (a.type === "release" ? -1 : 1)); const run = GD.run(w, ev); return { objs: lv.objects, header: lv.header, w, ev, run, T0, a: S.x0, b: S.x0 + z.map[0].length }; }
// what stands over and under the player at a spot: the free rows between the nearest solid / hazard above and below
function gapAt(items, x, y) { let lo = -1e9, hi = 1e9; for (const q of items) { if (q.x1 < x - 4 || q.x0 > x + 4) continue; const m = (q.y0 + q.y1) / 2; if (q.y0 < y && q.y1 > y) { if (m < y) lo = Math.max(lo, y - 15); else hi = Math.min(hi, y + 15); } else if (q.y1 <= y) lo = Math.max(lo, q.y1); else hi = Math.min(hi, q.y0); } return [lo, hi]; }
function judge(z, L) { L = L || level(z); const { run, ev, w, a, b } = L, P = run.path.filter(p => p.x >= a * 30 && p.x < b * 30 && p.mode === z.mode), r = { ok: !!(run.done && !run.dead) }; if (P.length < 30) return Object.assign(r, { ok: false }); const secs = P.length / TPS;
  r.secs = +secs.toFixed(2); const band = P[0].ceilY != null ? [P[0].floorY, P[0].ceilY] : null, ys = P.map(p => p.y), sorted = ys.slice().sort((x, y) => x - y), qn = f => sorted[Math.floor(f * (sorted.length - 1))];
  const tick0 = run.path.indexOf(P[0]), inp = ev.filter(e => e.tick >= tick0 && e.tick < tick0 + P.length), pr = inp.filter(e => e.type === "press");
  r.ips = +((z.mode === "swing" ? pr.length : inp.length) / secs).toFixed(2); r.presses = pr.length;
  r.span = +((qn(0.98) - qn(0.02)) / 30).toFixed(1);
  // how far it moves up and down: rows a second, and each move between two turns (rows)
  // (the time on a dash orb, held straight, is not counted: it is its own move)
  const flown = Math.max(1, secs - P.filter(p => p.dashing).length / TPS); let sw = 0; const turns = []; let dir = 0, y0 = ys[0]; for (let i = 1; i < ys.length; i++) { const d = ys[i] - ys[i - 1]; if (!P[i].dashing) sw += Math.abs(d); const s = Math.abs(d) < 0.02 ? 0 : Math.sign(d); if (s && s !== dir) { if (dir) turns.push(Math.abs(ys[i - 1] - y0) / 30); y0 = ys[i - 1]; dir = s; } }
  r.sweep = +(sw / 30 / flown).toFixed(2); const mv = turns.filter(t => t > 0.25).sort((x, y) => x - y); r.move = mv.length ? +mv[mv.length >> 1].toFixed(1) : 0; r.bigMove = mv.length ? +mv[Math.floor(0.9 * (mv.length - 1))].toFixed(1) : 0;
  // level time: flat along something it could ride (a wave slides, a ship rides)
  let flat = 0, fl = 0, flMax = 0; for (let i = 4; i < ys.length; i++) { if (Math.abs(ys[i] - ys[i - 4]) < 0.3 && !P[i].dashing) { flat++; fl++; flMax = Math.max(flMax, fl); } else fl = 0; } r.flat = +(flat / P.length).toFixed(2); r.flatS = +(flMax / TPS).toFixed(2);
  // the longest stretch with no input
  const ts = [tick0, ...inp.map(e => e.tick), tick0 + P.length]; r.idle = +(Math.max(...ts.slice(1).map((t, i) => t - ts[i])) / TPS).toFixed(2); r.tail = +((tick0 + P.length - (inp.length ? inp[inp.length - 1].tick : tick0)) / TPS).toFixed(2);
  // the lengths of its holds and its lets-go: how different they are (0 = all alike)
  const len = ts.slice(1).map((t, i) => t - ts[i]).slice(1, -1), mean = len.reduce((x, y) => x + y, 0) / (len.length || 1); r.vary = len.length > 2 ? +(Math.sqrt(len.reduce((x, y) => x + (y - mean) ** 2, 0) / len.length) / mean).toFixed(2) : 0;
  // the open room round the flight: rows free over and under the player, capped by the band; share of the time with more than 6.5
  const items = w.items.filter(q => (q.kind === "solid" || q.kind === "hazard" || q.kind === "slope") && q.x1 > a * 30 - 60 && q.x0 < b * 30 + 60).map(q => ({ x0: q.x0, x1: q.x1, y0: q.y0, y1: q.y1 })), gaps = []; for (let i = 0; i < P.length; i += 6) { let [lo, hi] = gapAt(items, P[i].x, P[i].y); lo = Math.max(lo, P[i].floorY ?? lo); hi = Math.min(hi, P[i].ceilY ?? hi); gaps.push(Math.min(14, (hi - lo) / 30)); }
  const gs = gaps.slice().sort((x, y) => x - y); r.gap = +gs[gs.length >> 1].toFixed(1); r.gapMin = +gs[Math.floor(0.05 * gs.length)].toFixed(1); r.open = +(gaps.filter(g => g > 6.5).length / gaps.length).toFixed(2);
  // the shape changes: how much the corridor's height differs along the way (0 = a pipe)
  const gm = gaps.reduce((x, y) => x + y, 0) / gaps.length; r.shape = +(Math.sqrt(gaps.reduce((x, y) => x + (y - gm) ** 2, 0) / gaps.length)).toFixed(2);
  // the window of each input moved alone (ticks, the rest where it is): the tightest and the median, within the piece
  const goal = b * 30, clears = e2 => { const q = GD.run(w, e2); return q.path[q.path.length - 1].x >= goal - 1; }, win = []; for (const e of inp) { let n = 1; for (const s of [-1, 1]) for (let k = 1; k <= 24; k++) { const e2 = ev.map(q => q === e ? { tick: q.tick + s * k, type: q.type } : q).sort((x, y) => x.tick - y.tick || (x.type === "release" ? -1 : 1)); if (!clears(e2)) break; n++; } win.push(n); }
  const ws = win.slice().sort((x, y) => x - y); r.winMin = ws.length ? Math.round(ws[0] * 1000 / TPS) : null; r.winMed = ws.length ? Math.round(ws[ws.length >> 1] * 1000 / TPS) : null;
  // an imperfect hand (lib/flyhand.js): the share that dies in 0.75 s from the route, on average and at the worst spot
  const hr = require("../lib/flyhand.js").rate(GD, w, run, { mode: z.mode, events: ev, a: tick0, b: tick0 + P.length, trials: 16, every: 60 }); r.hand = +hr.mean.toFixed(3); r.handMax = +hr.worst.toFixed(2);
  // how many of its inputs the path does not ask for (tools/flyphrases.js ownShare; Evgeni 2027-01-02: "spam ... some forced way to make a path"; RobTop's waves 0-2%, ships 9-23%)
  { const D = require("../lib/difficulty.js"), q = require("./flyphrases.js").ownShare(GD, D, w, run, ev, tick0, tick0 + P.length, z.mode); if (q && q.n) r.own = +q.share.toFixed(2); }
  // two portals of the piece's own mode close together, or a second one it does not need
  const own = L.objs.filter(q => { const d = GD.objInfo(q.id, q); return d && d.kind === "mode" && d.mode === z.mode; }); r.ownPortals = own.length;
  return r; }
// (numbers from knowledge/levels/play_flow.md, how rated levels fly: a wave turns every 3 blocks and never rides for long, a ship every 2-3;
// open: rooms between towers count as open, so a ship may be over half in them; hand / handMax: see lib/flyhand.js, one deadly spot is a spike)
const WANT = {
  swing: { sweep: [5.2, 99], span: [5, 99], move: [2.4, 99], idle: [0, 1.1], own: [0, 0.16], ownPortals: [0, 1], hand: [0, 0.06], handMax: [0, 0.7] },
  wave: { flat: [0, 0.15], flatS: [0, 0.45], ips: [2, 9], span: [4.5, 99], vary: [0.25, 9], tail: [0, 0.7], own: [0, 0.16], ownPortals: [0, 1], hand: [0, 0.1], handMax: [0, 0.7] },
  ship: { ips: [2, 9], open: [0, 0.6], span: [3.5, 99], vary: [0.25, 9], shape: [0.8, 99], idle: [0, 1.1], flatS: [0, 0.2], own: [0, 0.16], ownPortals: [0, 1], hand: [0, 0.1], handMax: [0, 0.7] } };
const faults = (mode, r) => !r.ok ? ["dies"] : Object.entries(WANT[mode] || {}).filter(([k, [a, b]]) => r[k] != null && (r[k] < a || r[k] > b)).map(([k]) => `${k} ${r[k]}`);
module.exports = { level, judge, faults, WANT };
if (process.env.FLYBENCH_CHILD) { process.on("message", q => { let out; const t = Date.now(); try { const z = quiet(() => SG.make(q.type, Object.assign({ cols: q.cols, seed: q.seed, tier: q.tier, speed: q.speed, bpm: q.bpm }, q.opts))); if (!z || !z.map || !z.presses) out = { none: true }; else { if (!z.speedName && q.speed !== 1) z.speedName = { 0.807: "0.5x", 1.243: "2x", 1.502: "3x", 1.849: "4x" }[q.speed]; const L = level(z), r = judge(z, L);
      const fake = require("./playpic.js"); out = { r, mode: z.mode, pic: fake.picture([{ objs: L.objs, header: L.header, w: L.w, events: L.ev, a: L.a - 6, b: L.b + 4 }], q.px), extra: { motifs: z.motifs || z.phrases, hand: z.hand, isles: z.isles && z.isles.length, zoom: z.zoom, moves: z.moves } }; } } catch (e) { out = { none: true, err: e.stack.slice(0, 300) }; } process.send(Object.assign(out, { q, ms: Date.now() - t })); }); }
else if (require.main === module) { const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
  const types = arg("types", "smoothswing,motifwave,smoothship").split(","), tiers = arg("tiers", "normal,hard").split(","), [s0, s1] = arg("seeds", "1-6").split("-").map(Number), out = arg("out", path.join(__dirname, "..", "local", "flybench")), px = +arg("px", 10), best = +arg("best", 99);
  const SPEED = { "0.5x": 0.807, "1x": 1, "2x": 1.243, "3x": 1.502, "4x": 1.849 }, jobs = []; for (let s = s0; s <= (s1 || s0); s++) for (const type of types) for (const tier of tiers) jobs.push({ type, tier, seed: s, cols: +arg("cols", 80), speed: SPEED[arg("speed", "1x")] || 1, bpm: +arg("bpm", 145), opts: Object.assign({ entry: [6, 3, 9, 1][s % 4] }, JSON.parse(arg("opts", "{}"))), px });   // (an entry row, as every real build asks: without one the bench said "good" while the swings in levels lost 1.7 rows, 2026-12-23)
  fs.mkdirSync(out, { recursive: true }); const file = path.join(out, "results.jsonl"); fs.writeFileSync(file, ""); const all = []; let k = 0, live = 0;
  const done = async () => { for (const type of types) for (const tier of tiers) { const rows = all.filter(r => r.q.type === type && r.q.tier === tier && r.r), good = rows.filter(r => !faults(r.mode, r.r).length); if (!rows.length) continue;
      const med = f => { const v = rows.map(r => r.r[f]).filter(x => x != null).sort((x, y) => x - y); return v[v.length >> 1]; }; console.log(`\n${type} ${tier}: ${good.length}/${rows.length} with no fault; medians ` + ["ips", "sweep", "move", "bigMove", "span", "flat", "flatS", "idle", "tail", "vary", "gap", "open", "shape", "winMed", "hand", "handMax"].map(f => `${f} ${med(f)}`).join("  "));
      const pick = rows.slice().sort((x, y) => faults(x.mode, x.r).length - faults(y.mode, y.r).length || x.q.seed - y.q.seed).slice(0, best); let y = 0, W = 0, s = ""; for (const r of pick) { s += `<text x="4" y="${y + 13}" font-size="13" fill="#fff">seed ${r.q.seed}  ${r.r.ok ? "" : "DIES "}${Object.entries(r.r).filter(([k]) => !/^(ok|secs|presses|ownPortals)$/.test(k)).map(([k, v]) => k + " " + v).join("  ")}${r.extra.motifs ? "  " + r.extra.motifs : ""}</text><g transform="translate(0,${y + 18})">${r.pic.svg.replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>`; y += r.pic.h + 20; W = Math.max(W, r.pic.w); }
      await require("./playpic.js").save({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}" font-family="sans-serif">${s}</svg>`, w: W, h: y }, path.join(out, `${type}_${tier}.png`)); } process.exit(0); };
  const spawn = () => { const c = cp.fork(__filename, [], { env: Object.assign({}, process.env, { FLYBENCH_CHILD: "1" }), windowsHide: true }); live++; const next = () => k < jobs.length ? c.send(jobs[k++]) : (c.kill(), --live || done());
    c.on("message", m => { all.push(m); const { pic, ...row } = m; fs.appendFileSync(file, JSON.stringify(row) + "\n"); console.log(`${m.q.type} ${m.q.tier} ${m.q.seed}: ${m.none ? "none " + (m.err || "") : (faults(m.mode, m.r).join(", ") || "good")}  (${m.ms} ms)  ${all.length}/${jobs.length}`); next(); }); next(); };
  for (let i = 0; i < Math.min(+arg("jobs", 4), jobs.length); i++) spawn(); }
