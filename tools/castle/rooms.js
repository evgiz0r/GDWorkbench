#!/usr/bin/env node
"use strict";
// tools/castle/rooms.js -- finds the castle's rooms: a room is drawn by its kind (cellar, dining hall, library, throne room), changed a piece at a
// time, and kept when all five crossings (cube, ball, mini, ship, upside-down robot) go through it on the beat and need their clicks.
//   node tools/castle/rooms.js <room 0-3> --seed 1 --secs 300 [--from file.json]    best rooms so far -> local/castle/room<k>_<seed>.json
//   node tools/castle/rooms.js all --secs 300 --seed 1 [--rooms 0,1,2,3]           four searches side by side (one heavy slot)
//   node tools/castle/rooms.js best                                                 the best of every seed -> specs/castle/rooms.json
//   node tools/castle/rooms.js show <file.json> <room>                              its five crossings as text
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), P = require("./play.js"), { GD, WAY, TK, startOf, endOf, XL, XR, floorY, COLS } = P, DIR = path.join(__dirname, "../../local/castle");
// the run through the empty castle: where every crossing starts
const EMPTY = [{}, {}, {}, {}]; let base = null;
const baseRun = () => { if (base) return base; const f = path.join(DIR, "base.json"); try { base = JSON.parse(fs.readFileSync(f)); } catch { const W = P.world(EMPTY); base = P.search(W, { search: { from: -3 } }).events; fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(f, JSON.stringify(base)); } return base; };
// every crossing starts from the same run with this room's things lifted out of the way
function starts(W, cs, mine) { const ev = baseRun(), w = GD.playWorld(GD.makeWorld(W.objs, W.header)), far = new Set(mine.map(m => m.o)), e0 = GD.playWorld(GD.makeWorld(W.objs.map(o => far.has(o) ? { ...o, y: o.y + 9000, props: { ...o.props, 3: String(o.y + 9000) } } : o), W.header)), s = GD.startState(e0), out = {}; s.used = []; let i = 0, held = false; const at = new Map(cs.map(c => [c ? TK(startOf(c)) - 10 : TK(-3) - 10, c])), end = Math.max(...at.keys());
  while (s.tick <= end && !s.dead) { if (at.has(s.tick)) { const q = GD.cloneState(s); q.used = s.used.slice(); out[at.get(s.tick)] = q; } let press = false; while (i < ev.length && ev[i].tick <= s.tick) { held = ev[i].type === "press"; press = held; i++; } GD.step(e0, s, { press, held }); }
  return { w, out }; }
const run = (w, s0, ev, to) => { const s = GD.cloneState(s0); s.used = s0.used.slice(); let i = 0, held = false; const pts = []; while (s.tick < to && !s.dead) { let press = false; while (i < ev.length && ev[i].tick <= s.tick) { held = ev[i].type === "press"; press = held; i++; } const [x, y] = GD.worldXY(s); pts.push([x, y]); GD.step(w, s, { press, held }); } return { s, pts, dead: s.dead }; };
function judge(F, k, o = {}) {
  const rooms = EMPTY.slice(); rooms[k] = F; const W = P.world(rooms), cs = WAY.filter(w => w.floor === k).map(w => w.c), my = W.cells.filter(q => q.k === k && q.what !== "slab" && q.what !== "roof"), { w, out } = starts(W, cs, my), per = [], use = my.map(() => 0); let sc = 0, ok = 0;
  for (const c of cs) {
    const s0 = out[c]; if (!s0) { per.push({ c, why: "never gets there" }); continue; } const legs = P.legsOf(W.objs, c, c); let r;
    try { r = GD && P.RU.search(GD, { objs: W.objs, header: W.header, legs, t0: P.T0, period: P.per, keep: o.keep || 40, from: c ? startOf(c) : -3, state: s0 }); }
    catch (e) { const at = e.at ? Math.max(...e.at.map(q => Math.abs((GD.worldXY(e.beam[0].vs[0])[0]) - (WAY[c].dir > 0 ? XL : XR)))) / (XR - XL) : 0; sc += 2 * at; per.push({ c, mode: WAY[c].mode, why: e.message.slice(-14), far: +at.toFixed(2) }); continue; }
    ok++; const ev = r.events, end = TK(endOf(c)) - 6, full = run(w, s0, ev, end), pr = ev.map((e, i) => i).filter(i => ev[i].type === "press"), tap = P.HOW[WAY[c].mode].tap;
    // a click that can be left out does nothing
    let ev1 = ev, need = 0; const cut = (E, i) => { const j = E.findIndex((e, q) => q > i && e.type === "release"); return E.filter((_, q) => q !== i && q !== j); };
    if (tap) { for (let i = ev1.length - 1; i >= 0; i--) if (ev1[i].type === "press") { const e2 = cut(ev1, i); if (!run(w, s0, e2, end).dead) ev1 = e2; } need = ev1.length / 2; } else for (const i of pr) if (run(w, s0, cut(ev, i), end).dead) need++;
    let lazy = 0; for (const f of [() => true, () => false, t => t % 60 < 12, t => t % 108 < 12]) { const s = GD.cloneState(s0); s.used = s0.used.slice(); let h = false; while (s.tick < end && !s.dead) { const v = f(s.tick - s0.tick), press = v && !h; h = v; GD.step(w, s, { press, held: h }); const [x, y] = GD.worldXY(s); if (y < floorY(k) - 40 || y > floorY(k) + 230) break; } lazy = Math.max(lazy, s.dead ? (s.tick - s0.tick) / (end - s0.tick) : 1); }
    const b = [c ? startOf(c) : 0, ...ev1.filter(e => e.type === "press").map(e => (e.tick / 240 - P.T0) / P.per), endOf(c)]; let gap = 0; for (let i = 1; i < b.length; i++) gap = Math.max(gap, b[i] - b[i - 1]);
    const ys = full.pts.filter(q => q[0] > XL + 150 && q[0] < XR - 150).map(q => q[1]), span = ys.length ? Math.max(...ys) - Math.min(...ys) : 0, seen = my.map(m => full.pts.some(([x, y]) => Math.abs(x - m.x) < 48 && Math.abs(y - m.y) < 48)); seen.forEach((v, i) => { if (v) use[i]++; });
    const n = pr.length, rh = new Set(b.slice(1).map((v, i) => Math.round((v - b[i]) * 4))).size;
    sc += 6 + Math.min(need, 8) * 1.4 - lazy * 4 - Math.max(0, gap - 2) * 1.5 + Math.min(span, 120) / 40 + Math.min(rh, 4) * 0.4; per.push({ c, mode: WAY[c].mode, n, need, lazy: +lazy.toFixed(2), gap: +gap.toFixed(1), span: Math.round(span), ev });
  }
  const twice = use.filter(v => v > 2).length / Math.max(1, my.length), dead = use.filter(v => !v).length; sc += twice * 6 - dead * 0.3 + Math.min(my.length, 45) * 0.12;
  return { sc: +sc.toFixed(2), ok, blocks: my.length, twice: +twice.toFixed(2), per };
}
// each kind of room draws its own things. Cells 6..32 are free; tables stand 19 over the floor, so a mini fits under them
const KINDS = [
  { plat: [2, 5], gap: [1, 3], post: 0.5, shelf: 0, hang: [1, 3], rows: [1, 2], hs: 0.3 },          // cellar: barrels and short benches
  { plat: [6, 9], gap: [2, 3], post: 0.15, shelf: 0, hang: [1, 2], rows: [2, 3], hs: 0.5 },         // dining hall: long tables under chandeliers
  { plat: [3, 6], gap: [1, 3], post: 0.2, shelf: 0.5, hang: [3, 6], rows: [1, 1], hs: 0.5 },        // library: shelves in two heights, long beams
  { plat: [3, 7], gap: [2, 3], post: 0.3, shelf: 0.35, hang: [1, 4], rows: [1, 3], hs: 0.6 },       // throne room: steps and banners
];
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function draw(k, R) {
  const K = KINDS[k], ri = ([a, b]) => a + Math.floor(R() * (b - a + 1)), F = { plat: [], gap: [], on: [], hang: [] }; let i = 6 + Math.floor(R() * 3);
  while (i < 31) { const n = Math.min(ri(K.plat), 33 - i); if (n < 2) break; F.plat.push([i, n, 34]); if (n >= 5 && R() < 0.35) F.on.push([i + 2 + Math.floor(R() * (n - 3)), 1, 34]); if (n >= 4 && R() < K.shelf) F.plat.push([i + Math.floor(n / 2), Math.ceil(n / 2), 94]); i += n; const g = ri(K.gap); if (i + g > 31) break; F.gap.push([i, g, R() < K.post && g === 1 ? 1 : 0]); i += g; }
  i = 6 + Math.floor(R() * 5); while (i < 32) { const n = Math.min(ri(K.hang), 33 - i), r = ri(K.rows); F.hang.push([i, n, r, R() < K.hs ? Math.min(n, 1 + Math.floor(R() * 2)) : 0]); i += n + 2 + Math.floor(R() * 5); }
  return tidy(F); }
const over = (a, n, b, m, s = 0) => a < b + m + s && b < a + n + s;
function tidy(F) { const G = { plat: [], gap: [], on: [], hang: [] }; for (const p of (F.plat || []).sort((a, b) => a[2] - b[2] || a[0] - b[0])) if (p[1] >= 1 && p[0] >= 5 && p[0] + p[1] <= 34 && !G.plat.some(q => q[2] === p[2] && over(p[0], p[1], q[0], q[1], 0))) G.plat.push(p);
  for (const p of F.gap || []) if (p[1] >= 1 && p[1] <= 3 && p[0] >= 5 && p[0] + p[1] <= 33 && !G.gap.some(q => over(p[0], p[1], q[0], q[1])) && !(p[2] && G.plat.some(q => over(p[0], p[1], q[0], q[1])))) G.gap.push(p);
  for (const p of F.on || []) if (G.plat.some(q => q[2] === p[2] && p[0] >= q[0] && p[0] + p[1] <= q[0] + q[1]) && !G.plat.some(q => q[2] > p[2] && over(p[0], p[1], q[0], q[1])) && !G.on.some(q => over(p[0], p[1], q[0], q[1]))) G.on.push(p);
  for (const p of F.hang || []) if (p[1] >= 1 && p[0] >= 5 && p[0] + p[1] <= 34 && p[2] >= 1 && p[2] <= 3 && !G.hang.some(q => over(p[0], p[1], q[0], q[1], 1)) && !(p[2] > 1 && G.plat.some(q => q[2] > 60 && over(p[0], p[1], q[0], q[1], 1)))) G.hang.push([p[0], p[1], p[2], Math.min(p[3] || 0, p[1])]);
  for (const a of ["plat", "gap", "on", "hang"]) G[a].sort((x, y) => x[0] - y[0]); return G; }
function change(F, k, R) { const G = JSON.parse(JSON.stringify(F)), K = KINDS[k], n = 1 + Math.floor(R() * 2.5), pick = a => a[Math.floor(R() * a.length)];
  for (let j = 0; j < n; j++) { const what = pick(["plat", "plat", "gap", "gap", "hang", "hang", "hang", "on"]), A = G[what], t = R(), q = A.length && pick(A), s = R() < 0.5 ? 1 : -1;
    if (t < 0.4 && q) q[0] += s * (R() < 0.8 ? 1 : 2); else if (t < 0.65 && q) q[1] += s; else if (t < 0.75 && q && what === "hang") { if (R() < 0.5) q[2] += s; else q[3] = q[3] ? 0 : 1; } else if (t < 0.82 && q && what === "gap" && q[1] === 1) q[2] = q[2] ? 0 : 1; else if (t < 0.88 && q) A.splice(A.indexOf(q), 1);
    else { const i = 6 + Math.floor(R() * 26); A.push(what === "plat" ? [i, 2 + Math.floor(R() * 4), R() < K.shelf ? 94 : 34] : what === "gap" ? [i, 1 + Math.floor(R() * 2), R() < K.post ? 1 : 0] : what === "on" ? [i, 1, 34] : [i, K.hang[0] + Math.floor(R() * (K.hang[1] - K.hang[0] + 1)), K.rows[0] + Math.floor(R() * (K.rows[1] - K.rows[0] + 1)), R() < K.hs ? 1 : 0]); } }
  return tidy(G); }
module.exports = { judge, draw, change, tidy, KINDS };
if (require.main === module) { const a = process.argv.slice(2), arg = (n, d) => { const i = a.indexOf("--" + n); return i < 0 ? d : a[i + 1]; };
  if (a[0] === "all") { const ks = arg("rooms", "0,1,2,3").split(","), s0 = +arg("seed", 1); baseRun(); let live = 0; ks.forEach((k, i) => { const c = require("child_process").spawn(process.execPath, [__filename, k, "--seed", String(s0 + i), "--secs", String(arg("secs", 300)), ...(a.includes("--cont") ? ["--cont"] : []), ...(arg("from") ? ["--from", arg("from")] : [])], { stdio: "inherit", windowsHide: true }); live++; c.on("exit", () => live--); }); }
  else if (a[0] === "best") { const out = P.ROOMS(); for (let k = 0; k < 4; k++) { let b = null; for (const f of fs.readdirSync(DIR).filter(f => f.startsWith("room" + k + "_"))) { const q = JSON.parse(fs.readFileSync(path.join(DIR, f))); if (!b || q.sc > b.sc) b = { ...q, f }; } if (b) { out[k] = b.F; console.log(k, b.f, b.sc, b.ok, JSON.stringify(b.F)); } } fs.writeFileSync(path.join(__dirname, "../../specs/castle/rooms.json"), "[\n" + out.map(F => JSON.stringify(F)).join(",\n") + "\n]\n"); }
  else if (a[0] === "show") { const k = +a[2], q = JSON.parse(fs.readFileSync(a[1])), F = q.F || q[k], j = judge(F, k, { keep: 80 }); console.log(j.sc, j.ok, "blocks", j.blocks, "shared by 3+", j.twice); const rooms = EMPTY.slice(); rooms[k] = F; const W = P.world(rooms);
    for (const p of j.per) { console.log(JSON.stringify({ ...p, ev: undefined })); if (!p.ev) continue; const ev = baseRun().filter(e => e.tick < TK(startOf(p.c)) - 10).concat(p.ev); P.show(W, ev, P.RU.play(GD, W.objs, W.header, ev, TK(endOf(p.c)) - 6), [p.c]); } }
  else { const k = +a[0], seed = +arg("seed", 1), R = rng(seed * 977 + k), T = Date.now() + arg("secs", 300) * 1000, f = path.join(DIR, `room${k}_${seed}.json`); let cur = null, best = null, n = 0, still = 0; const old = a.includes("--cont") && fs.existsSync(f) ? f : arg("from"); if (old) { const F = JSON.parse(fs.readFileSync(old)); cur = { F: F.F || F[k] }; Object.assign(cur, judge(cur.F, k)); best = cur; }
    while (Date.now() < T) { let F = !cur || (n < 25 && !old) ? draw(k, R) : change(cur.F, k, R); const j = { F, ...judge(F, k) }; n++; const heat = Math.max(0.05, 1.5 * (1 - (Date.now() - T + arg("secs", 300) * 1000) / (arg("secs", 300) * 1000))); if (!cur || j.sc > cur.sc || (n > 25 && R() < Math.exp((j.sc - cur.sc) / heat))) cur = j; if (!best || j.sc > best.sc) { best = j; still = 0; fs.writeFileSync(f, JSON.stringify({ sc: j.sc, ok: j.ok, F, per: j.per.map(p => ({ ...p, ev: undefined })) })); } else if (++still > 150) { cur = best; still = 0; } if (n % 50 === 0) console.log(k, seed, n, best.sc, best.ok, best.blocks, best.twice); }
    console.log("done", k, seed, n, best.sc, best.ok); } }
