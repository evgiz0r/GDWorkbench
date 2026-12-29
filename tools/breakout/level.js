// tools/breakout/level.js -- the prison break's play as one level (tools/breakout/plan.js): every way stands there at once, a roll at the start of the
// attempt says which one is right at each junction, and only its door opens. Used by tools/breakout.js; the drawing is art.js's and cast.js's.
//   level(plan, {fixed})     {objects, header, regions, doors, ...}   fixed = one hand [J1 .. J5, vents, D1 .. D4], no roll
//   events(plan, hand)  pathOf(plan, hand)   the planned presses and where he is, tick by tick
"use strict";
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), PL = require("./plan.js"), { O } = BP, { M, J, V, PERIOD, T0 } = PL, TPS = 240, { row } = M;
const SPLITS = PL.ORDER.filter(id => PL.waysOf(id) > 1), tickOf = b => Math.round((T0 + b * PERIOD) * TPS), beatOf = t => (t / TPS - T0) / PERIOD;
// groups: way = what of a way's triggers runs only when it is the right one; on = the roll's spawned switch; door = the thing that moves
const G = { way: (k, v) => 100 + k * 4 + v, on: (k, v) => 200 + k * 4 + v, link: v => 260 + v, door: (k, v) => 300 + k * 2 + v, win: (i, w) => 340 + i * 3 + w };
const inG = (o, g) => { o.props = Object.assign({}, o.props, { 57: o.props && o.props["57"] ? o.props["57"] + "." + g : String(g) }); return o; };
const T = (id, x, y, p) => O(id, x, y, Object.assign({ 36: "1", 135: "1" }, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)]))));
const toggle = (x, y, g, on, q = {}) => T(1049, x, y, Object.assign({ 51: g, 56: on ? 1 : 0 }, q));
const move = (x, y, g, dx, dy, s, q = {}) => T(901, x, y, Object.assign({ 51: g, 28: +(dx).toFixed(2), 29: +(dy).toFixed(2), 10: +s.toFixed(3) }, q));
const pickOf = (hand, id) => id[0] === "C" ? 0 : hand[SPLITS.indexOf(id)] || 0;
const joined = (plan, hand, key) => [].concat(...plan.legs.map(L => L.ways[pickOf(hand, L.id)].way[key]));
const events = (plan, hand) => joined(plan, hand, "events");
let kept = new Map();
function pathOf(plan, hand) { const k = hand.join(); if (!kept.has(k)) { const P = PL.start(4, PL.S0), pre = P.path.slice(0, plan.legs[0].ways[0].way.path[0] ? tickOf(0.6) + 1 : 0), out = pre.slice(); let last = -1; for (const L of plan.legs) for (const q of L.ways[pickOf(hand, L.id)].way.path) if (q.x > last) { out.push(q); last = q.x; } kept.set(k, out); } return kept.get(k); }

// where the play can be: rectangles cut out of the building. {id, v, x0, x1, y0, y1}
const DOOR = 1.9, LEAD = 0.9, SOON = 1.25;           // the door stands DOOR beats behind the split; the friend runs LEAD s ahead; when he leads himself a door opens SOON beats before he is there
function regions(plan) {
  const all = Array.from({ length: 4 }, (_, v) => pathOf(plan, SPLITS.map(() => v % 2))), xAt = b => all[0][Math.min(all[0].length - 1, tickOf(b))].x, out = [], near = (ps, x0, x1) => { let lo = 1e9, hi = -1e9; for (const p of ps) for (const q of p) if (q.x >= x0 && q.x <= x1) { lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); } return [lo, hi]; };
  const snap = (y, up) => M.Y0 + (up ? Math.ceil((y - M.Y0) / 30) : Math.floor((y - M.Y0) / 30)) * 30;
  const open = (id, x0, x1, lo = 75, hi = 105) => { const [a, b] = near(all, x0, x1); out.push({ id, v: -1, x0, x1, y0: snap(a - lo), y1: snap(b + hi, true) }); };
  for (const [id, c] of Object.entries(PL.C)) { const a = c[0] - (id === "C0" ? 9 : 0), b = c[2] + 0.4; for (let k = a; k < b - 0.5; k += 7) { const e = Math.min(b, k + 7); open(id, k < 0 ? -400 : xAt(k), xAt(b - e < 3 ? b : e)); if (b - e < 3) break; } }
  for (const [id, j] of Object.entries(J)) {
    const xs = xAt(j.b), xd = xAt(j.b + DOOR), xo = xAt(j.X + 0.3), xm = xAt(j.m);
    j.ways.forEach((w, v) => out.push({ id, v, x0: xd - 45, x1: xo + 30, y0: row(w.f), y1: row(w.f + w.h) }));
    open(id + "in", xs - 20, xd - 45, 60, 60); if (j.low) open(id + "out", xo + 30, xm + 10, 60, 90); else { const [a, b] = near(all, xo + 30, xo + 160); out.push({ id: id + "out", v: -1, x0: xo + 30, x1: xo + 160, y0: row(j.ways[1].f), y1: snap(b + 90, true) }); void a; open(id + "out", xo + 160, xm + 10, 60, 90); }
  }
  out.push({ id: "V", v: -1, x0: xAt(V.gate) - 75, x1: xAt(V.end) + 35, y0: row(V.f), y1: row(V.f + V.h) }); open("Vout", xAt(V.end) + 35, xAt(J.J4.b) - 19); open("Vin", xAt(V.b0 - 0.9), xAt(V.gate) - 75);
  return { list: out, xAt, all };
}

function level(plan, o = {}) {
  const out = [], { list, xAt, all } = regions(plan), hand = o.fixed, spots = [], doors = [], put = (...q) => out.push(...q);
  const seen = new Set(), solid = q => { const k = [q.id, q.x.toFixed(1), q.y.toFixed(1), JSON.stringify(q.props || {})].join(); if (seen.has(k)) return; seen.add(k); put(Object.assign({}, q)); };
  for (let x = -315; x < xAt(0.6) + 90; x += 30) solid(O(1, x, row(PL.S0) - 15));
  PL.start(4, PL.S0).objs.filter(q => q.id === 3801).forEach(solid);
  for (const L of plan.legs) for (const w of L.ways) for (const q of w.way.objs) solid(q);
  const P = { xAt, put: () => {} }; PL.ducts(P, V.open).forEach(solid);
  // a ledge that goes on past the pad at its end: who holds on through the gate before it comes down on something
  for (const j of Object.values(J)) if (!j.low) { const k = plan.legs.find(l => J[l.id] === j).ways[1].way.kicks.slice(-1)[0]; for (const e of [30, 60, 90]) solid(O(1, k.x + e, k.y - 15)); }
  // the live wire along the floors and roofs: hidden saws wherever nobody's way runs near (art.js draws it)
  const cells = new Map(); for (let v = 0; v < 4; v++) { const p = pathOf(plan, SPLITS.map(id => v % PL.waysOf(id))); for (let i = 0; i < p.length; i += 5) { const q = p[i], k = Math.floor(q.x / 60) + "," + Math.floor(q.y / 60); (cells.get(k) || cells.set(k, []).get(k)).push(q); } }
  const free = (x, y, r) => { const a = Math.floor(x / 60), b = Math.floor(y / 60); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of cells.get((a + i) + "," + (b + j)) || []) if (Math.hypot(q.x - x, q.y - y) < r + 25) return false; return true; };
  const last = plan.legs[plan.legs.length - 1].ways[0].way.pads.slice(-1)[0]; for (let x = last.x1 - 20; x < last.x1 + 290; x += 30) solid(O(1, x, last.y - 15));   // the train goes on under him
  { const c9 = list.filter(r => r.id === "C9"), lo = Math.min(...c9.map(r => r.y0)); const hi = Math.max(...c9.map(r => r.y1)); c9.forEach(r => { r.y0 = lo; r.y1 = hi; }); }
  const SAW = 14; for (const r of list) { if (r.id === "V") continue; for (let x = r.x0 + 9; x < r.x1; x += 18) for (const [y, side] of [[r.y0 + 6, 1], [r.y1 - 6, -1]]) if (free(x, y, SAW) && !(r.id === "C9" && x > last.x0 - 70) && !out.wires?.has(1) && !list.some(q => q !== r && x > q.x0 && x < q.x1 && y - side * 22 > q.y0 && y - side * 22 < q.y1)) { put(BP.saw(x, y, SAW)); spots.push({ x, y, side, id: r.id, v: r.v }); } }
  // the concrete is concrete: blocks line every cut, so nobody who misses drops through the drawing into nowhere
  { const xs = [...new Set(list.flatMap(r => [r.x0, r.x1]))].sort((a, b) => a - b), openAt = x => { const l = list.filter(r => r.x0 < x && r.x1 > x).map(r => [r.y0, r.y1]).sort((a, b) => a[0] - b[0]), o = []; for (const q of l) { const k = o[o.length - 1]; if (k && q[0] <= k[1] + 1) k[1] = Math.max(k[1], q[1]); else o.push(q.slice()); } return o; }, near = (x, y) => !free(x, y, 6), line = (x, y) => { if (!near(x, y)) { const q = O(1, +x.toFixed(2), +y.toFixed(2)); q.lining = true; solid(q); } };
    let was = []; for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1]; if (b - a < 1) continue; const o = openAt((a + b) / 2), inn = (l, y) => l.some(q => y > q[0] && y < q[1]); for (const [p, q] of o) for (let x = a + 15; x < b + 14; x += 30) { const u = Math.max(a + 15, Math.min(x, b - 15)); if (b - a >= 30) { line(u, p - 15); line(u, q + 15); } }
      for (const [l, m, x] of [[o, was, a - 15], [was, o, a + 15]]) for (const [p, q] of l) for (let y = p + 15; y < q; y += 30) if (!inn(m, y - 14) && !inn(m, y + 14)) line(x, y); was = o; } }
  // doors: a wall of bars from the floor of the way up, a fixed lintel over it. The right one goes up
  for (const [id, j] of Object.entries(J)) { const k = SPLITS.indexOf(id), x = Math.round(xAt(j.b + DOOR)), mine = id[0] === "D";
    j.ways.forEach((w, v) => { const y0 = row(w.f), y1 = row(w.f + w.h), H = Math.min(5, w.h - 2), g = G.door(k, v), bars = []; for (let y = y0 + 15; y < y0 + H * 30; y += 30) bars.push(inG(O(1, x, y), g)); put(...bars); for (let y = y0 + H * 30 + 15; y < y1 + 1; y += 30) solid(O(1, x, y));
      const t = mine ? j.b + DOOR - SOON : j.b + DOOR - LEAD / PERIOD - 1.35, dur = mine ? 0.3 : 0.42; doors.push({ id, k, v, g, x, y0, y1, H, mine, b: t, dur });
      put(...way(k, v, move(xAt(t), y1 + 200, g, 0, H * 30 - 4, dur, { 30: 2, 85: 2 }))); }); }
  // the vents: a shutter in every window; those of the flight that is right go up one after the other, as the friend comes to them
  const kv = SPLITS.indexOf("V"), shutters = [];
  V.at.forEach((b, i) => V.c.forEach((c, w) => { const x = xAt(b), y = row(V.f + c), g = G.win(i, w); for (const d of [-45, -15, 15, 45]) put(inG(O(1, x, y + d), g)); shutters.push({ x, y, i, w, g }); V.ROUTES.forEach((R, v) => { if (R[i] === w) put(...way(kv, v, move(xAt(b - LEAD / PERIOD - 0.8), y + 300, g, 0, V.open + 8, 0.4, { 30: 2, 85: 2 }))); }); }));
  function way(k, v, ...t) { if (hand) return hand[k] === v ? t : []; return t.map(q => inG(q, G.way(k, v))); }
  // the roll, once an attempt: all ways off, then one of each junction on
  if (!hand) SPLITS.forEach((id, k) => { const n = PL.waysOf(id), y = 1500 + 200 * k, one = (v) => inG(toggle(30, y + 20 * v, G.way(k, v), 1, { 62: 1, 87: 1 }), G.on(k, v)); for (let v = 0; v < n; v++) put(toggle(4, y + 20 * v, G.way(k, v), 0), one(v));
    if (n === 2) put(T(1912, 16, y + 100, { 51: G.on(k, 0), 71: G.on(k, 1), 10: 50 }));
    else { put(T(1912, 14, y + 100, { 51: G.link(0), 71: G.link(1), 10: 50 })); for (const i of [0, 1]) put(inG(T(1912, 16 + i, y + 130 + 20 * i, { 51: G.on(k, 2 * i), 71: G.on(k, 2 * i + 1), 10: 50, 62: 1, 87: 1 }), G.link(i))); } });
  return { objects: out, header: plan.header, regions: list, xAt, doors, shutters, spots, way, endX: all[0][all[0].length - 1].x };
}
const world = (plan, hand) => { const L = level(plan, { fixed: hand }); return GD.playWorld(GD.makeWorld(L.objects, L.header)); };
module.exports = { level, world, events, pathOf, regions, SPLITS, G, tickOf, beatOf, inG, T, O, toggle, move, DOOR, LEAD, SOON, TPS };
if (require.main === module) { // node tools/breakout/level.js : does every way clear, does every wrong door kill
  const plan = PL.load(); let bad = 0; for (let v = 0; v < 4; v++) { const hand = SPLITS.map(id => id === "V" ? v : v % 2 ^ (v > 1 ? SPLITS.indexOf(id) % 2 : 0)), w = world(plan, hand), ev = events(plan, hand), p = pathOf(plan, hand), r = GD.run(w, ev, { until: p.length + 30 }), e = r.path[r.path.length - 1]; let far = 0, at = 0; for (let i = 0; i < Math.min(p.length, r.path.length); i++) { const d = Math.abs(p[i].y - r.path[i].y); if (d > 1.5) { far = d; at = i; break; } }
    const ok = r.path.length > p.length - 10 && Math.abs(r.path[p.length - 11].y - p[p.length - 11].y) < 2; if (!ok) bad++; console.log(hand.join(""), ok ? "clears" : `DIES beat ${beatOf(r.path.length).toFixed(2)} x ${Math.round(e.x)} y ${Math.round(e.y)} ${e.mode} ${r.why || (r.state || {}).why || ""}`, far ? `leaves the plan at beat ${beatOf(at).toFixed(2)} by ${far.toFixed(1)}` : "on the plan"); }
  // the wrong way: the same run, but at one junction he goes where the friend did not
  for (const base of [0, 1]) { const right = SPLITS.map(id => id === "V" ? base * 3 : base), w = world(plan, right); SPLITS.forEach((id, k) => { for (let v = 0; v < PL.waysOf(id); v++) if (v !== right[k]) { const h = right.slice(); h[k] = v; const end = id === "V" ? V.end : J[id].m, r = GD.run(w, events(plan, h), { until: tickOf(end) + 30 }), at = beatOf(r.path.length), ok = r.path.length < tickOf(end) - 20; if (!ok) bad++; if (!ok || process.argv.includes("--say")) console.log(id, "way", v, "when", right[k], "is right:", ok ? "dies at beat " + at.toFixed(1) : "LIVES", id === "V" ? "" : "(door at " + (J[id].b + DOOR).toFixed(1) + ")"); } }); }
  console.log(bad ? bad + " BAD" : "every way clears, every wrong way kills"); process.exitCode = bad ? 1 : 0;
}
