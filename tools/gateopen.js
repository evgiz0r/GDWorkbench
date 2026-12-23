#!/usr/bin/env node
// node tools/gateopen.js <spec.json> --route r.json [--write] [--only 122.9,155.2]     fair ways in, built into a joined level
//
// A mode change where a tap, a hold or letting go kills within half a second (tools/transitions.js) is a way in only the route survives.
// handpolish.js --grace opens those by TAKING a piece out; most of the rest die on a wall's corner, and a corner needs something PUT there
// (Evgeni 2026-12-23: "weird structures between transitions", "holes when the join / restructuring happens", "no awkward things"). For each
// change the wrong inputs are played from the route's own state just before it; around the spot where they die small repairs are tried in
// the real physics and the one that saves the most of them is kept, again until nobody dies:
//   ramp    a slope in the corner a step makes, on the floor or under the roof (a wave gets a D tile in it: it can slide there)
//   level   the roof's lowest row / the floor's top row that sticks out behind the gate cut back, over its whole run
//   fill    a hole or a low stretch of floor right after the gate filled up to the step
//   slide   a D tile on the face the wave dies on
//   out     a hazard that only a wrong input reaches taken out
// A repair is kept only while the route plays on exactly as before (same state after it, tools/winrun.js), so nothing later moves.
// Test: node tests/gateopen.js.
"use strict";
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js"), SW = require("./swapsection.js"), TR = require("./transitions.js"), M = require("./make.js");
const TPS = 240, B = 30;

const copy = s => { const c = { ...s }; c.used = s.used.slice(); return c; };
const cellOf = o => [Math.floor(o.x / B), Math.floor(o.y / B)];
const kindOf = o => (GD.objInfo(o.id, o) || {}).kind;

// what the wrong inputs do from tick t (the first tick after the change) on world w: every death within reach of the change
function wrong(w, L, t, needs) {
  const path0 = L.run.path, from = path0[t - 1], mode = path0[t].mode, big = Math.round(0.5 * TPS), out = [];
  let down = false; for (const e of L.ev) { if (e.tick >= t) break; down = e.type === "press"; }
  const play = (f, n) => { const s = copy(from); let was = down; for (let k = 0; k < n && !s.dead && !s.done; k++) { const h = f(k); GD.step(w, s, { press: h && !was, held: h }); was = h; if (k > 1 && s.mode !== mode) break; } return s; };
  const add = (kind, s, n = 1) => { if (s.dead) out.push({ kind, n, x: s.x, y: s.y, killer: s.killer, vy: s.vy, tick: s.tick, late: Math.min(1, (s.tick - t) / (0.7 * TPS)) }); };
  add("let go", play(() => false, big), 8);
  add("held", play(() => true, /ball|spider|robot/.test(mode) ? Math.round(big * 1.5) : big), 8);
  for (let d = 0; d <= Math.round(0.3 * TPS); d += needs ? needs : 2) add("tap", play(k => k >= d && k < d + 12, d + Math.round(0.35 * TPS)));
  return out;
}
const cost = d => d.reduce((a, q) => a + q.n * (1 - 0.6 * (q.late || 0)), 0), dying = d => d.reduce((a, q) => a + q.n, 0);   // dying later is a step forward

// the repairs worth trying round one death
function repairs(objs, d, near, L, t) {
  const map = new Map(), haz = []; for (const o of near) { const k = kindOf(o); if (k === "solid") map.set(cellOf(o).join(), o); if (k === "hazard") haz.push(o); }
  const has = (c, r) => map.has(c + "," + r), c0 = Math.floor(d.x / B), r0 = Math.floor(d.y / B), out = [], wave = L.run.path[t].mode === "wave";
  for (const h of haz) if (Math.hypot(h.x - d.x, h.y - d.y) < 70) out.push({ what: "out", del: [h], add: [] });
  const slope = (c, r, up) => { const a = [["slope", c, r, { flipX: false, flipY: !up }]]; if (wave) a.push([1755, c, r]); return a; };
  // a loose slab in the way: the whole of it out
  const flood = (c, r) => { const got = new Map(), q = [[c, r]]; while (q.length && got.size < 26) { const [a, b] = q.pop(), k = a + "," + b; if (got.has(k) || !map.has(k)) continue; got.set(k, map.get(k)); q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } return got; };
  // a flying mode: a flat lid (or bed) it can slide along behind the gate instead of the bare wall
  if (/ship|swing|ufo/.test(L.run.path[t].mode)) { const up = d.y > L.run.path[t].y; for (const n of [5, 8]) for (const k of [0, 1, 2]) for (const s0 of [-3, -1]) { const r = up ? r0 + k : r0 - k, add = []; for (let q = c0 + s0; q < c0 + s0 + n; q++) if (!has(q, r)) add.push(["block", q, r]); if (add.length) out.push({ what: "lid", del: [], add }); } }
  for (let c = c0 - 1; c <= c0 + 2; c++) for (let r = r0 - 1; r <= r0 + 1; r++) if (has(c, r)) { const g = flood(c, r); if (g.size < 24) out.push({ what: "slab", del: [...g.values()], add: [] }); }
  for (let c = c0 - 2; c <= c0 + 3; c++) for (let r = r0 - 2; r <= r0 + 2; r++) {
    if (has(c, r)) {
      const o = map.get(c + "," + r); if (Math.hypot(o.x - d.x, o.y - d.y) > 80) continue;
      if (!has(c + 1, r)) {   // a face behind the player: a spider thrown up beside the gate lands in its corner; a slope leads on from it
        if (has(c + 1, r + 1)) out.push({ what: "ramp", del: [], add: [["slope", c + 1, r, { flipX: true, flipY: true }]] });
        if (has(c + 1, r - 1)) out.push({ what: "ramp", del: [], add: [["slope", c + 1, r, { flipX: true, flipY: false }]] });
        // the whole way from the gate's lower edge up to the roof behind it, however many rows that is
        if (has(c + 1, r + 1)) { let lo = r; while (has(c, lo - 1) && !has(c + 1, lo - 1) && r - lo < 7) lo--; const add = [];
          for (let i = 0; lo + i <= r; i++) { add.push(["slope", c + 1 + i, lo + i, { flipX: true, flipY: true }]); for (let q = lo + i + 1; q <= r; q++) add.push(["block", c + 1 + i, q]); } out.push({ what: "ramp", del: [], add }); }
      }
      if (!has(c - 1, r)) {   // a face looking at the player
        if (has(c - 1, r - 1)) { out.push({ what: "ramp", del: [], add: slope(c - 1, r, true) }); if (!has(c, r + 1)) out.push({ what: "level", del: run(map, c, r, 1), add: [] }); }
        if (has(c - 1, r + 1)) { out.push({ what: "ramp", del: [], add: slope(c - 1, r, false) }); if (!has(c, r - 1)) out.push({ what: "level", del: run(map, c, r, -1), add: [] }); }
        // two steps high: a ramp of two
        if (has(c - 1, r - 2) && !has(c - 1, r - 1) && !has(c - 2, r - 1)) out.push({ what: "ramp", del: [], add: [["block", c - 1, r - 1], ...slope(c - 2, r - 1, true), ...slope(c - 1, r, true)] });
        if (has(c - 1, r + 2) && !has(c - 1, r + 1) && !has(c - 2, r + 1)) out.push({ what: "ramp", del: [], add: [["block", c - 1, r + 1], ...slope(c - 2, r + 1, false), ...slope(c - 1, r, false)] });
      }
      if (wave) out.push({ what: "slide", del: [], add: [[1755, c, r, { props: { 129: "3" } }]] });
    } else {   // a low stretch: fill the row from the wall before it to the wall behind it
      let a = c, b = c; while (a > c - 8 && !has(a - 1, r)) a--; while (b < c + 8 && !has(b + 1, r)) b++;
      if (b - a < 12 && has(a - 1, r) && has(b + 1, r)) for (const s of [-1, 1]) { let ok = true; for (let q = a; q <= b; q++) if (!has(q, r + s)) ok = false; if (ok) out.push({ what: "fill", del: [], add: Array.from({ length: b - a + 1 }, (_, i) => ["block", a + i, r]) }); }
    }
  }
  const seen = new Set(); return out.filter(q => { const k = JSON.stringify([q.add, q.del.map(o => [o.x, o.y])]); if (seen.has(k)) return false; seen.add(k); return true; });
}
// the row of blocks a sticking-out step is made of, from its face to where the row is covered again (side 1 = a floor's top row)
function run(map, c, r, side) { const out = []; for (let q = c; q < c + 14 && map.has(q + "," + r) && !map.has(q + "," + (r + side)); q++) out.push(map.get(q + "," + r)); return out; }

// does the route play on as before with these objects? (from 1 s before the change until 3 s after it the same state, tick for tick)
function same(w, L, t) { const P = L.run.path, a = Math.max(1, t - TPS), b = Math.min(P.length - 1, t + 3 * TPS), s = copy(P[a]); let held = false, i = 0; while (i < L.ev.length && L.ev[i].tick < a) held = L.ev[i++].type === "press";
  while (s.tick < b) { let press = false; while (i < L.ev.length && L.ev[i].tick === s.tick) { held = L.ev[i].type === "press"; press = press || held; i++; } GD.step(w, s, { press, held }); if (s.dead) return false; const q = P[s.tick]; if (q && Math.abs(q.y - s.y) > 40) return false; }
  const q = P[b]; return Math.abs(q.y - s.y) < 0.01 && Math.abs(q.vy - s.vy) < 0.01 && q.grav === s.grav; }

// (a deleted block is moved far under the level, not taken out: a state counts the portals and orbs it has used by their place in the world's
// list, so with one object less the copied state pointed at others, or past the end -- GDLM 130's rebuild died there, 2026-12-23)
function open(L, t, o = {}) {
  let objs = L.objs, done = [], w = GD.makeWorld(objs, L.header), D = wrong(w, L, t), c = cost(D); const was0 = dying(D);
  const x0 = L.run.path[t].x;
  for (let round = 0; round < (o.rounds || 8) && c > 0; round++) {
    const near = objs.filter(q => Math.abs(q.x - x0) < 900 && /solid|hazard|slope/.test(kindOf(q))), spots = []; for (const d of D) if (!spots.some(s => Math.hypot(s.x - d.x, s.y - d.y) < 25)) spots.push(d);
    const cand = []; for (const d of spots.slice(0, 5)) cand.push(...repairs(objs, d, near, L, t)); let best = null; const tried = new Set();
    for (const q of cand) { const key = JSON.stringify([q.add, q.del.map(z => [z.x, z.y])]); if (tried.has(key)) continue; tried.add(key);
      const del = new Set(q.del), o2 = objs.map(z => del.has(z) ? { ...z, y: -9000 } : z).concat(q.add.map(e => M.toObj(e)).flat()), w2 = GD.makeWorld(o2, L.header); if (!same(w2, L, t)) continue;
      const D2 = wrong(w2, L, t), c2 = cost(D2), rank = c2 * 10 + q.add.length + q.del.length; if (c2 < c - 0.02 && (!best || rank < best.rank)) best = { q, objs: o2, D: D2, c: c2, rank }; }
    if (!best) break; done.push(best.q); objs = best.objs; D = best.D; c = best.c;
  }
  return { done, objs, left: dying(D), was: was0, D };
}

// every change of a joined level that kills a wrong input, opened in its spec: L = { objs, header, w, ev, run } of that spec's play. The spec is
// changed only when the route still plays to the end. -> { found, done: [{ t, change, was, left, how }], lines, clears } (typebuild runs it on
// each join check, 2026-12-23: GDLM 130's swing and wave gates each cost the build two rounds of new seeds and were still shut after them)
function fix(spec, L, o = {}) {
  const F = TR.routeChecks(GD, L.w, L.ev, L.run.path, { secs: 0.5 }).filter(f => f.fail && (!o.only || o.only.some(t => Math.abs(t - f.t) < 1)));
  let objects = spec.objects; const done = [], lines = [];
  for (const f of F) { const t = Math.round(f.t * TPS); let k = t; while (k < t + 4 && L.run.path[k].mode === L.run.path[t - 3].mode) k++; const r = open(L, k);
    const how = r.done.map(q => q.what + " " + (q.add.length ? q.add.map(e => e.slice(0, 3).join(" ")).join("+") : q.del.map(o => cellOf(o).join(":")).join(" "))).join("; ");
    lines.push(`${f.t} s, block ${f.x}, ${f.change}: ${r.was} -> ${r.left} dying${how ? " by " + how : ""}${r.left ? "; left: " + [...new Set(r.D.map(d => d.kind + " at " + (d.x / B).toFixed(1) + ":" + (d.y / B).toFixed(1)))].slice(0, 4).join(", ") : ""}`);
    if (!r.done.length) continue; L.objs = r.objs; L.w = GD.makeWorld(L.objs, L.header); done.push({ t: f.t, change: f.change, was: r.was, left: r.left, how });
    const cells = new Set(r.done.flatMap(q => q.del.map(o => cellOf(o).join() + (kindOf(o) === "hazard" ? "h" : "b"))));
    if (cells.size) objects = objects.filter(e => { if (!Array.isArray(e) || typeof e[1] !== "number") return true; const b = cells.has(e[1] + "," + e[2] + "b"), h = cells.has(e[1] + "," + e[2] + "h"); if (!b && !h) return true; const k2 = [].concat(M.toObj(e)).map(kindOf)[0]; return !(b && k2 === "solid") && !(h && k2 === "hazard"); });
    objects = objects.concat([`// tools/gateopen.js: ${f.t} s, ${f.change}: a wrong input lives now`], r.done.flatMap(q => q.add)); }
  const R = GD.run(L.w, L.ev); if (R.done && done.length) spec.objects = objects;
  return { found: F.length, done, lines, clears: !!R.done, diesAt: R.done ? null : R.path.length / TPS };
}

module.exports = { open, fix, wrong, cost, dying };

if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, rt = arg("--route");
  if (!a[0] || !rt) { console.log("usage: node tools/gateopen.js <spec.json> --route r.json [--write] [--only t,t]"); process.exit(1); }
  const L = SW.load(a[0], rt), spec = JSON.parse(fs.readFileSync(a[0], "utf8")), r = fix(spec, L, { only: arg("--only") && arg("--only").split(",").map(Number) });
  console.log(`${r.found} change(s) that kill a wrong input`); for (const l of r.lines) console.log("  " + l);
  console.log(r.clears ? "the route clears" : "THE ROUTE DIES at " + r.diesAt.toFixed(2));
  if (a.includes("--write") && r.done.length && r.clears) { fs.writeFileSync(a[0], JSON.stringify(spec)); console.log(`written: ${r.done.length} way(s) in`); }
}
