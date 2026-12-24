#!/usr/bin/env node
// Usage: node tools/orbneed.js <level.gdlvl> [--x0 X --x1 X]   -- is each cube orb on the route really needed?
//        node tools/orbneed.js <level.gdlvl> --all        -- every orb in every mode, quick (exit 1 when one can be skipped)
//        node tools/orbneed.js <level.gdlvl> --block [--low]      -- and the blockers that would make every one needed (--low: floor hazards only)
//
// Evgeni 2026-12-02, HouseAdventure round 16 -> 17: "still too many hazards under the yellow orbs". rules.js "orbs used"
// (skippress.js) only drops the route's own orb press and sees it die; it never asks whether another line of plain jumps
// gets through with the orb gone. Round 16's 3 + 3 spikes passed it, yet lines with the orbs taken out cleared.
// The project rule (every orb needed) as a GENERAL fix, never a hand-placed block (Evgeni 2026-12-02: "dont do local fixes at
// all for now. every fix is some general. no patches"): `blockers()` finds them for any level, make.js places them for every
// spec with "orbsNeeded": true (the spec's sidecar specs/<name>.orbblock.json keeps them between builds).
//
// The sweep, per orb the route takes in cube mode: the route up to ~0.4 s before the orb, then one to three taps (2 or 40
// ticks held) every 4 ticks over ~1.6 s, each line pruned once it is dead before its next tap; CLEARS = gets GOAL past it.
// NEEDED = no line clears with the orb taken out while some still clear with it.
// The blockers, the generator's way (sectiongen mustHit) on a built level: candidates by the hazards past the orb on the
// floor the route runs on -- a spike hanging from a block 2-3 rows over each hazard (stops the plain jump over them, the
// orb's throw goes higher), a wall 3-4 blocks high one or two columns past the last hazard (only the orb's throw gets over)
// -- tried one at a time, each orb left to right, kept when this orb and every earlier one become needed; then the line a player
// takes through each orb (fewest taps, nearest the route's presses), returned as seed presses for the solver.
if (require.main === module) require("./heavy.js").claim();
const { GD, readGdlvl } = require("./io.js");
const STEP = 4, HOLDS = [2, 40], DEPTH = 3, BEFORE = 96, AFTER = 300, GOAL = 300;

function routeOf(file, R) { return (require("./sceneview.js").routeOf(file, R).events || []).filter(e => typeof e === "object"); }

// the orbs the route takes, in order: {o (the object), k (tick), mode, floorY (the y the player ran on before it)}
function takenOrbs(objects, header, ev) {
  const w = GD.playWorld(GD.makeWorld(objects, header)), P = GD.run(w, ev).path, items = new Map(w.items.filter(b => b.kind === "orb").map(b => [b.i, b]));
  const out = [], seen = new Set();
  for (let k = 1; k < P.length; k++) for (const i of P[k].used || []) {
    if (seen.has(i) || !items.has(i)) continue; seen.add(i);
    let fy = null; for (let j = k; j > Math.max(0, k - 480); j--) if (P[j].grounded) { fy = P[j].y; break; }
    out.push({ o: items.get(i).o, k, k0: k, mode: P[k].mode || "cube", floorY: fy });
  }
  // orbs within a second of each other are one stretch: their lines start before the first (a blocker for the first one can
  // kill the route's own way into the next, so the next one's lines must start before it too)
  for (let j = 1; j < out.length; j++) if (out[j].k - out[j - 1].k < 240) { out[j].k0 = out[j - 1].k0; out[j].floorY = out[j].floorY == null ? out[j - 1].floorY : out[j].floorY; }
  return out;
}

// lines (1-3 taps) from the route before tick k that reach x goal; objects = the world to test
function sweep(objects, header, ev, k, goal, k0 = k, keep = null) {
  const w = GD.makeWorld(objects, header), pre = ev.filter(e => e.tick < k0 - BEFORE), T = [];
  for (let t = k0 - BEFORE; t <= k + AFTER; t += STEP) T.push(t);
  let c = 0, n = 0;
  const run = taps => { n++; const ex = []; for (const [a, h] of taps) ex.push({ type: "press", tick: a }, { type: "release", tick: a + h });
    const P = GD.run(w, [...pre, ...ex], { until: k + AFTER + 400 }).path, last = P[P.length - 1];
    return { ok: GD.progressX(last) > goal, len: P.length }; };
  const rec = (taps, from) => { for (let i = from; i < T.length; i++) for (const h of HOLDS) { const a = T[i], lt = taps[taps.length - 1];
    if (lt && a <= lt[0] + lt[1] + 6) continue;
    const t2 = [...taps, [a, h]], r = run(t2); if (r.ok) { c++; if (keep) keep.push(t2); continue; }
    if (r.len - 1 <= a) return;
    if (t2.length < DEPTH) rec(t2, i + 1); } };
  rec([], 0);
  return { clears: c, runs: n, from: k0 - BEFORE, to: k + AFTER };
}

// the line a player would take through the orb: fewest taps, then the taps nearest the route's own presses there
function bestLine(objects, header, ev, b, goal) {
  const lines = [], sw = sweep(objects, header, ev, b.k, goal, b.k0, lines);
  const own = ev.filter(e => e.type === "press" && e.tick >= sw.from && e.tick <= sw.to).map(e => e.tick);
  const cost = L => L.length * 1e6 + L.reduce((s, [a]) => s + (own.length ? Math.min(...own.map(t => Math.abs(t - a))) : 0), 0);
  lines.sort((x, y) => cost(x) - cost(y));
  return lines.length ? { from: sw.from, to: sw.to, taps: lines[0] } : null;
}

// past the orb's own stretch: 5 blocks past it, or past a blocker placed for it (within 10 blocks), and 3 blocks more
const goalOf = (orb, extra) => Math.max(orb.o.x + 150, ...extra.filter(o => o.x > orb.o.x && o.x < orb.o.x + GOAL).map(o => o.x)) + 90;

function check(file, R, o = {}) {
  R = R || readGdlvl(file);
  const ev = routeOf(file, R), out = [];
  for (const orb of takenOrbs(R.level.objects, R.level.header, ev)) {
    if (orb.mode !== "cube") continue;
    if (o.x0 != null && orb.o.x < o.x0) continue; if (o.x1 != null && orb.o.x > o.x1) continue;
    const goal = goalOf(orb, []), w = sweep(R.level.objects, R.level.header, ev, orb.k, goal, orb.k0),
      wo = sweep(R.level.objects.filter(x => x !== orb.o), R.level.header, ev, orb.k, goal, orb.k0);
    out.push({ x: orb.o.x, block: Math.round(orb.o.x / 30), t: +(orb.k / 240).toFixed(2), runs: w.runs, clearsWith: w.clears, clearsWithout: wo.clears, needed: !wo.clears && w.clears > 0 });
  }
  return out;
}

// blockers that make every cube orb on the route needed: [{type, col, row, extra?}] in make.js spec cells
function blockers(file, R, o = {}) {
  R = R || readGdlvl(file);
  const ev = routeOf(file, R), header = R.level.header, base = R.level.objects, orbs = takenOrbs(base, header, ev).filter(b => b.mode === "cube");
  const cell = (x, y) => [Math.round((x - 15) / 30), Math.round((y - 15) / 30)];
  const solidAt = (objs, c, r) => objs.some(q => { const [qc, qr] = cell(q.x, q.y); return qc === c && qr === r && (GD.objInfo(q.id) || {}).kind !== "deco"; });
  const toObj = ([type, c, r, e]) => ({ id: type === "spike" ? 8 : 1, x: c * 30 + 15, y: r * 30 + 15, rot: (e && e.rot) || 0, flipX: false, flipY: false, props: {} });
  const log = [], memo = new Map(), t0 = Date.now(), budget = o.ms || 25 * 60 * 1000;
  // one orb with the cells added: a line past it with it, none without (memo: the same set is asked again while searching)
  const needOne = (cells, b) => { const key = b.o.x + "|" + JSON.stringify(cells); if (memo.has(key)) return memo.get(key);
    const objs = [...base, ...cells.map(toObj)], g = goalOf(b, cells.map(toObj));
    const sw = sweep(objs.filter(x => x !== b.o), header, ev, b.k, g, b.k0), sv = sw.clears ? null : sweep(objs, header, ev, b.k, g, b.k0), v = !sw.clears && sv.clears > 0; if (process.env.ORBDBG) console.error("  without", sw.clears, "with", sv && sv.clears, "goal", g); memo.set(key, v); if (process.env.ORBDBG) console.error("need", Math.round(b.o.x / 30), JSON.stringify(cells), v, Math.round((Date.now() - t0) / 1000) + "s"); return v; };
  const needUpTo = (cells, i) => orbs.slice(0, i + 1).every(b => b.floorY == null || needOne(cells, b));
  const candsOf = (i, cells) => { const b = orbs[i], cur = [...base, ...cells.map(toObj)];
    const fr = Math.round((b.floorY - 15) / 30), [oc, or] = cell(b.o.x, b.o.y), next = orbs[i + 1] ? cell(orbs[i + 1].o.x, 0)[0] : oc + 9;
    const haz = cur.filter(q => (GD.objInfo(q.id) || {}).kind === "hazard").map(q => cell(q.x, q.y)).filter(([c, r]) => r === fr && c > oc && c < Math.min(oc + 8, next + 4)).map(([c]) => c).sort((x, y) => x - y);
    if (!haz.length) return [];
    const last = haz[haz.length - 1], out = [];
    // low ones first (Evgeni 2026-12-04, HouseAdventure round 23: the hanging spikes and walls stood as tall pillars on the 3D
    // table, "the 3d doesnt make sense"; then "remove the skip where you can jump in the middle"): one more floor hazard in an
    // empty floor cell between / just past the hazards, where a plain jump lands; o.low = only these
    const gaps = []; for (let c = oc + 1; c <= last + 2; c++) if (!haz.includes(c)) gaps.push(c);
    for (const c of gaps) out.push([["spike", c, fr]]);
    for (let a = 0; a < gaps.length; a++) for (let b = a + 1; b < gaps.length; b++) out.push([["spike", gaps[a], fr], ["spike", gaps[b], fr]]);
    if (o.low) return out.filter(cand => !cand.some(([, c, r]) => solidAt(cur, c, r) || c === oc && Math.abs(r - or) <= 1 || Math.abs(c - oc) <= 1 && r === or));
    for (const hc of haz) for (const h of [2, 3]) out.push([["block", hc, fr + h + 1], ["spike", hc, fr + h, { rot: 180 }]]);
    for (const dc of [1, 2]) for (const ht of [3, 4]) { const wall = []; for (let r = fr; r < fr + ht; r++) wall.push(["block", last + dc, r]); out.push(wall); }
    return out.filter(cand => !cand.some(([, c, r]) => solidAt(cur, c, r) || c === oc && Math.abs(r - or) <= 1 || Math.abs(c - oc) <= 1 && r === or)); };   // the orb's own column and row stay clear; a diagonal neighbour may hold one
  // depth first over the orbs: each orb's options (none when it is needed already, else each candidate that makes it and every
  // earlier one needed), the first two options an orb, so a later orb can make an earlier choice change (HouseAdventure: the
  // first blocker that fixed orb 1 left no way to fix orb 2)
  const solve = (i, cells) => { if (i >= orbs.length) return cells; if (Date.now() - t0 > budget) return null;
    const b = orbs[i]; if (b.floorY == null) { log.push(`orb at block ${Math.round(b.o.x / 30)}: no floor before it, skipped`); return solve(i + 1, cells); }
    const opts = needUpTo(cells, i) ? [[]] : [];
    if (!opts.length) for (const cand of candsOf(i, cells)) { if (opts.length >= 2 || Date.now() - t0 > budget) break; if (needUpTo([...cells, ...cand], i)) opts.push(cand); }
    for (const opt of opts) { const r = solve(i + 1, [...cells, ...opt]); if (r) return r; }
    return null; };
  const got = solve(0, []), add = got || [];
  // and the line through each orb with the blockers in, for the solver to start from (make.js puts it in the seed presses:
  // the seeded repair alone found a line with two extra jumps on flat ground before the first orb, HouseAdventure round 18)
  const lines = [];
  if (got && add.length) { const objs = [...base, ...add.map(toObj)];
    for (const b of orbs) { if (b.floorY == null || lines.some(l => l.k0 === b.k0)) continue;
      const last = orbs.filter(q => q.k0 === b.k0).pop(), L = bestLine(objs, header, ev, last, goalOf(last, add.map(toObj)));
      if (L) { lines.push(Object.assign({ k0: b.k0 }, L)); log.push(`line through the orb at block ${Math.round(b.o.x / 30)}: ${L.taps.length} tap(s) at ${L.taps.map(([a, h]) => (a / 240).toFixed(2) + " s" + (h > 4 ? " held " + (h / 240).toFixed(2) : "")).join(", ")}`); } } }
  if (got) for (const b of orbs) log.push(`orb at block ${Math.round(b.o.x / 30)}: needed`);
  else log.push(`!! no set of blockers makes every orb needed (${memo.size} sweeps, ${Math.round((Date.now() - t0) / 1000)} s)`);
  if (add.length) log.push("blockers: " + add.map(e => e[0] + (e[3] ? " (hanging)" : "") + " " + e[1] + "," + e[2]).join(", "));
  return { add, log, allOk: !!got, lines: lines.map(l => ({ from: +(l.from / 240).toFixed(4), to: +(l.to / 240).toFixed(4), presses: l.taps.map(([a, h]) => ({ t: +(a / 240).toFixed(4), hold: +(h / 240).toFixed(4) })) })) };
}
// EVERY MODE, QUICK (g197, Evgeni 2026-12-21 on Hellgate v24's green ball orbs: "can be skipped"; check() above reads cube orbs
// only, so nothing looked at a ball's): per orb the route takes, the orb taken out and lines of 0-2 short taps from 0.25 s before it
// (REACH.back) to 0.85 s after; one that is still alive where the route is 1 s past the orb = a way without it. ~1 s an orb on a long level.
const REACH = { back: 60, early: 160, on: 200, step: 6, goal: 240, after: 72, hold: 108 };
// AND LIVES ON (2026-12-24: the 1 s line itself says little, a player can be over it and falling into the spikes behind it): a way
// counts when something still saves it 0.3 s (REACH.after) past the line -- the route's own later presses, nothing, a tap or a hold
// AN EARLIER JUMP (REACH.early, 2026-12-24: a cube jumping 0.5 s before the orb's jump sailed over orb and pit both, stepcube insane
// seed 1): the first tap may also come 0.67 .. 0.25 s before the orb, the route played as it is up to it; a cube or robot may hold that first press for 0.45 s (REACH.hold: jumping off the first thing it lands on)
// o.x0 / o.x1 (units): only the orbs there; o.paths: the first way past a skippable orb as [x, y] points (tools/closeways.js)
function skippable(objects, header, ev, o = {}) {
  const w = GD.playWorld(GD.makeWorld(objects, header)), P = GD.run(w, ev).path, out = [];
  for (const b of takenOrbs(objects, header, ev)) { if (o.x0 != null && b.o.x < o.x0 || o.x1 != null && b.o.x >= o.x1) continue; const k = b.k, from = Math.max(0, k - REACH.back), goal = GD.progressX(P[Math.min(P.length - 1, k + REACH.goal)]), w2 = GD.playWorld(GD.makeWorld(objects.filter(q => q !== b.o), header));
    const T = []; for (let t = k - REACH.back; t < k + REACH.on; t += REACH.step) T.push(t);
    let pre = ev.filter(e => e.tick < k - REACH.back), at0 = from, held = 2;
    const play = (taps, more, until) => { const p = GD.run(w2, [...pre, ...taps.flatMap((a, i) => [{ type: "press", tick: a }, { type: "release", tick: a + (i ? 2 : Math.min(held, taps.length > 1 ? taps[1] - a - 1 : held)) }]), ...more], { from: at0, until }).path; return { p, n: at0 + p.length - 1 }; };
    const lives = (taps, at) => { const end = at + REACH.after, free = Math.max(at - 24, taps.length ? taps[taps.length - 1] + (taps.length > 1 ? 3 : held + 1) : 0), tap = (t, h) => [{ type: "press", tick: t }, { type: "release", tick: t + h }];
      const own = ev.filter(e => e.tick >= free), more = [[], own[0] && own[0].type === "release" ? own.slice(1) : own]; for (let t = free; t < end - 12; t += 12) more.push(tap(t, 2), tap(t, end - t));
      return more.some(m => { const q = play(taps, m, end); return q.n >= end || q.p.length && q.p[q.p.length - 1].done; }); };
    const go = taps => { const { p, n } = play(taps, [], k + REACH.goal + 40), at = p.findIndex(s => GD.progressX(s) >= goal - 1); return { ok: at >= 0 && lives(taps, at0 + at), n }; };
    let way = go([]).ok ? [] : null, n = way ? 1 : 0, keep = [pre, held];
    const pairs = a => { const r = go([a]); if (r.ok) { n++; if (!way) { way = [a - k]; keep = [pre, held]; } return true; } if (r.n <= a) return false;
      for (const a2 of T) { if (a2 < a + 12) continue; if (a2 >= r.n) break; if (go([a, a2]).ok) { n++; if (!way) { way = [a - k, a2 - k]; keep = [pre, held]; } } } return true; };
    const pre0 = pre, first = () => { pre = pre0; at0 = from; for (const a of T) if (!pairs(a)) break;
      for (let a = k - REACH.back - REACH.step; n < 3 && a > Math.max(12, k - REACH.early); a -= REACH.step) { pre = ev.filter(e => e.tick < a - 2); if (pre.length && pre[pre.length - 1].type === "press") continue; at0 = a - 2; pairs(a); } };
    if (!way) { first(); if (n < 3 && /cube|robot/.test(b.mode)) { held = REACH.hold; first(); } }
    [pre, held] = keep; at0 = Math.max(0, Math.min(from, way && way.length ? way[0] + k - 2 : from));
    out.push({ block: +(b.o.x / 30).toFixed(1), x: +b.o.x, t: +(k / 240).toFixed(2), id: +b.o.id, mode: b.mode, needed: n < 3, ways: n, way: way && way.map(q => +(q / 240).toFixed(2)),
      ...(o.paths && n >= 3 ? { path: play(way.map(q => q + k), [], k + REACH.goal).p.map(s => [s.x, s.y]) } : {}) }); }
  return out;
}
module.exports = { check, blockers, sweep, skippable };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--")), arg = k => { const i = a.indexOf(k); return i < 0 ? null : +a[i + 1]; };
  if (!f) { console.log("usage: node tools/orbneed.js <level.gdlvl> [--x0 X --x1 X] [--block]"); process.exit(1); }
  if (a.includes("--all")) { const L = readGdlvl(f), R = require("./shiproom.js").routeOf(L, f); if (!R) { console.log("no route that clears"); process.exit(1); }
    const r = skippable(L.level.objects, L.level.header, R.events.filter(e => typeof e === "object")); let bad = 0;
    for (const e of r) { if (!e.needed) bad++; console.log(`${e.needed ? "ok  " : "SKIP"} orb ${e.id} at block ${e.block} (${e.t} s, ${e.mode})${e.needed ? "" : `: ${e.ways} lines of 0-2 taps get past without it, e.g. taps at ${e.way.join(", ") || "none"} s from it`}`); }
    console.log(`${bad} of ${r.length} orbs can be skipped`); process.exitCode = bad ? 1 : 0; }
  else if (a.includes("--block")) { const r = blockers(f, undefined, { low: a.includes("--low") }); for (const l of r.log) console.log(l); console.log(JSON.stringify(r.add)); if (r.lines.length) console.log(JSON.stringify(r.lines)); console.log(r.allOk ? "every cube orb needed with them" : "!! not every orb needed"); }
  else { const r = check(f, null, { x0: arg("--x0"), x1: arg("--x1") });
    if (!r.length) console.log("no cube orb on the route");
    for (const e of r) console.log(`block ${e.block} (${e.t} s): ${e.needed ? "needed" : "NOT NEEDED"} -- of ${e.runs} one to three tap lines, ${e.clearsWith} clear with it, ${e.clearsWithout} without`); }
}
