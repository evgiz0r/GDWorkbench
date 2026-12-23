// tools/doll/fold.js -- the doll house tower's strip (tools/doll/plan.js) folded into a tower, and the roll that picks a room for every floor.
// Used by tools/dolltower.js. Every second floor runs to the left: a reverse turn (2900) stands on each fold, so the physics is the plan's,
// mirrored. The floors are as wide as their music, so the house's outer wall steps in and out.
//   T = tower(plan)            T.x(x, k), T.obj(o, k), T.trig(o, k): strip -> tower for floor k; T.floors[k] = {x0, x1, dir, ...}
//   level(plan, T, {fixed})    the play: solids, hazards, orbs, portals, turns and the roll. fixed = [0, 2, 1, ...]: no roll, those rooms
//   events(plan, picks)        the planned presses of one house
"use strict";
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), PL = require("./plan.js"), { O } = BP, { row, B, TPS, PERIOD, T0 } = PL;
const CH = 40, tickOf = b => Math.round((T0 + b * PERIOD) * TPS);
// groups: a room (what is drawn and what he touches), its doors and orbs near the fold behind him, the roll
const G = { room: (k, v) => 1000 + k * 3 + v, near: (k, v) => 1100 + k * 3 + v, up: k => 1200 + k, turn: (k, v) => 1300 + k * 3 + v, pick: (k, v) => 1400 + k * 3 + v, link: k => 1500 + k, home: 1598, homeOn: 1597, tuck: 1599, enter: 1596, unseen: 1595 };
const NEAR = 300; // so far behind a fold a gate or an orb waits until he has turned

const joined = (plan, picks, key) => plan.floors.reduce((a, f, k) => { if (f.rooms.length) a.push(...f.rooms[picks[k] || 0].way[key]); if (f.up) a.push(...f.up[key]); return a; }, plan.pre[key].slice());
// the end: on the roof he jumps into the chimney (HOME). A teleport takes him to a hidden lane far to the right, where he turns and runs out the last
// seconds unseen: GD ends a level at its furthest object, and the roof runs to the left, away from it. He turns inside the
// chimney first (a channel that runs left counts every trigger further right as passed), and that turn opens the teleport
const HOME = { b: 392, dt: 0.62, x: 6200, run: 1400 };
// GD kills a player left of x -30 (knowledge/labs/gdlm125_runs.txt), so the whole house stands SHIFT further right than the plan: a hidden
// teleport takes him there in the first ticks, straight on at the same height
const SHIFT = 300, ENTER = 34;
function enter(T) { const y = T.path[0].y, t = T.path.findIndex(p => p.x + 15 >= ENTER - 12.5), out = [toggle(2, 280, G.homeOn, 0), O(1007, 2, 310, { 10: "0", 35: "0", 36: "1", 51: String(G.unseen) }), unseen(O(2902, ENTER, y, { 11: "1", 36: "1", 350: "1", 135: "1", 51: String(G.enter) })), unseen(inG(O(2064, +(T.path[Math.max(0, t)].x + SHIFT + (T.enterBy || 0)).toFixed(3), y, { 135: "1" }), G.enter))]; for (let x = -45; x <= 105; x += 30) out.push(O(1, x, y - 30, BP.HIDE)); return out; }
const events = (plan, picks = []) => joined(plan, picks, "events").filter(e => e.tick < tickOf(HOME.b) - 20).concat({ tick: tickOf(HOME.b), type: "press" }, { tick: tickOf(HOME.b) + 30, type: "release" });
function home(T) { const k = T.n - 1, t = tickOf(HOME.b + HOME.dt), x = T.x(T.path[t].x, k), lane = T.floors[k].y0 + 15, y = peakAt(T, t) - 12, out = [];
  out.push(O(2900, x, y, { 166: "2", 167: "4", 170: String(CH + k), 171: "1", 173: String(CH + k + 1), 135: "1" }), toggle(x + 4, y, G.homeOn, 1, { 170: String(CH + k + 1) }), unseen(inG(O(2902, x + 10, y, { 11: "1", 36: "1", 350: "1", 135: "1", 51: String(G.home) }), G.homeOn)), unseen(inG(O(2064, HOME.x, lane + 45, { 135: "1" }), G.home)));
  for (let q = HOME.x - 45; q <= HOME.x + HOME.run; q += 30) out.push(O(1, q, lane, BP.HIDE));
  out.push(BP.saw(x + 8, T.floors[k].y0 + 44, 13)); // who does not jump runs into the chimney's bricks
  return { objects: out, x, y, t }; }
// the height of the jump into the chimney at tick t, read off an earlier jump of the same kind (the garden's first)
const peakAt = (T, t) => { const a = T.path, k = T.n - 1, t1 = tickOf(HOME.b - 6), dy = a[t1 + t - tickOf(HOME.b)].y - a[t1 - 2].y; return T.floors[k].y0 + 45 + dy; };
const pathOf = (plan, picks = []) => joined(plan, picks, "path");

// nudge[k]: how far the real run stands from the folded plan on floor k (a turn takes a tick or two), so the floor is built there
function tower(plan, nudge = []) {
  const path = pathOf(plan), n = plan.floors.length, S = plan.floors.map((f, k) => k ? path[tickOf(f.F.b0)].x : -1e9), floors = []; let X = S[1] + SHIFT, dir = 1;
  for (let k = 0; k < n; k++) { if (k) X += nudge[k] || 0; const len = k + 1 < n ? S[k + 1] - (k ? S[k] : path[tickOf(plan.floors[0].F.b0)].x) : 1600, a = k ? X : X - len, b = k ? X + dir * len : X;
    floors.push({ k, F: plan.floors[k].F, s0: k ? S[k] : S[1] - len, s1: k ? S[k] + len : S[1], from: a, to: b, x0: Math.min(a, b), x1: Math.max(a, b), y0: row(plan.floors[k].F.f), y1: row(plan.floors[k].F.f + plan.floors[k].F.h), dir }); X = b; dir = -dir; }
  const at = x => { let k = 0; while (k + 1 < n && x >= S[k + 1]) k++; return k; }, x = (q, k = at(q)) => k ? floors[k].from + floors[k].dir * (q - S[k]) : q + SHIFT;
  const obj = (o, k = at(o.x)) => { const q = Object.assign({}, o, { x: +x(o.x, k).toFixed(2), props: Object.assign({}, o.props) }); if (floors[k].dir < 0) { q.flipX = !o.flipX; q.rot = -(o.rot || 0); } return q; };
  const trig = (o, k = at(o.x)) => { const q = Object.assign({}, o, { x: +x(o.x, k).toFixed(2), props: Object.assign({}, o.props) }); if (k) q.props["170"] = String(CH + k); return q; };
  return { floors, S, at, x, obj, trig, path, n, enterBy: nudge[0] || 0, tickOf, xAt: t => path[Math.max(0, Math.min(path.length - 1, Math.round(t * TPS)))].x };
}

// GD draws a teleport and its exit even with key 135 (GDLM 86), so they are also faded out in the first tick (tools/machinery.js)
const unseen = o => inG(o, G.unseen);
const inG = (o, g) => { o.props = Object.assign({}, o.props, { 57: o.props && o.props["57"] ? o.props["57"] + "." + g : String(g) }); return o; };
const toggle = (x, y, g, on, q = {}) => O(1049, x, y, Object.assign({ 51: String(g), 56: on ? "1" : "0", 36: "1", 135: "1" }, q));
const PORTAL = new Set([10, 11, 12, 13, 47, 111, 660, 745, 1331, 1933, 99, 101, 200, 201, 202, 203, 1334, 2926]);

function level(plan, T, o = {}) {
  const out = [], n = T.n, all = plan.floors, way = k => (all[k].up ? all[k].up.path : []), hop = new Set([36, 84, 141, 1022, 1330, 1333, 1704, 1751]);
  const early = (q, k) => k > 0 && q.x < T.S[k] + NEAR && (PORTAL.has(q.id) || hop.has(q.id));
  for (const q of plan.pre.objs) out.push(q.id === 3801 ? q : T.obj(q, 0));
  out.push(...enter(T));
  for (let k = 0; k < n; k++) {
    const f = all[k], t = T.floors[k];
    f.rooms.forEach((r, v) => { const solids = r.way.objs.concat(...r.cols.map(c => PL.column(f.F, c)), r.guards.map(g => BP.saw(g.x, g.y, g.r)), PL.FLYING.includes(r.mode) ? [] : r.way.pads.flatMap(p => p.dir ? BP.strip(p.x0, p.x1, p.y - p.dir * 30, p.dir) : []));
      // the hidden ends of furniture stop at the floor and the ceiling: past them they would fill gaps on the next floor
      for (const q of solids) if (!(q.id === 1 && (q.y > t.y1 || q.y < t.y0))) out.push(inG(T.obj(q, k), early(q, k) ? G.near(k, v) : G.room(k, v))); });
    // a trapdoor: the first blocks of the ledge above stand open while he comes up through them, and shut under him as he turns at the wall
    const rise = way(k).filter(p => k + 1 < n && p.x < T.S[k + 1]).map(p => [T.x(p.x, k), p.y]), inWay = w => rise.some(([a, b]) => Math.abs(a - w.x) < 38 && Math.abs(b - w.y) < 36);
    for (const q of f.up ? f.up.objs : []) { const j = T.at(q.x), w = T.obj(q, j); if (j > k && q.id === 1 && inWay(w)) { T.floors[j].lid = Math.max(T.floors[j].lid || 0, q.x + 15 - T.S[j]); out.push(inG(w, G.up(j))); continue; } out.push(j > k && early(q, j) ? inG(w, G.up(j)) : w); }
    // the lava on the floor and through the ceiling, off every way he passes, and a wall behind the turn for whoever misses the way up
    const spots = ps => ps.filter((_, i) => i % 4 === 0).map(p => [T.x(p.x), p.y]), near = spots([...way(k), ...(k ? way(k - 1) : plan.pre.path)]), inside = spots(f.rooms.flatMap(r => r.way.path));
    const by = (list, x, y, d) => list.some(([a, b]) => Math.abs(a - x) < 60 && Math.abs(b - y) < 60 && Math.hypot(a - x, b - y) < d), free = (x, y, r) => !by(near, x, y, r + 27) && !by(inside, x, y, r + 18); // the rooms were flown over the lava (plan.js), so there it only keeps off his box
    if (!k) for (let x = 330; x < t.x0 + 8; x += 20) if (free(x, t.y0 + 4, 20)) out.push(BP.saw(x, t.y0 + 4, 20)); // the garden ends in thorns below
    if (k < n - 1) { for (let x = t.x0 + 12; x < t.x1 - 8; x += 20) for (const [y, r] of [[t.y0 + 4, 20], [t.y1 - 4, 20]]) if (free(x, y, r)) out.push(BP.saw(x, y, r));
      const yT = T.path[T.tickOf(f.F.b1)].y; for (let y = t.y0 + 20; y < Math.min(t.y1 - 10, yT - 62); y += 20) out.push(BP.saw(t.to + t.dir * 13, y, 12)); }
  }
  // the turns, and what they switch on
  for (let k = 1; k < n; k++) { const p = T.path[T.tickOf(all[k].F.b0)], t = T.floors[k];
    out.push(O(2900, T.x(T.S[k] - 0.6, k - 1), p.y, { 166: p.grav < 0 ? "1" : "2", 167: t.dir < 0 ? "3" : "4", 170: String(k > 1 ? CH + k - 1 : 0), 171: "1", 173: String(CH + k), 135: "1" }, { flipX: t.dir < 0 }));
    out.push(toggle(2, 240, G.up(k), 0), T.trig(toggle(T.S[k] + 4, t.y0 - 60, G.up(k), 1), k)); }
  // the roll: at the start of every attempt, one room a floor. All rooms are shut first; a chain of two random triggers a floor opens one
  all.forEach((f, k) => { const m = f.rooms.length; if (!m) return; const y = 2000 + k * 40;
    for (let v = 0; v < m; v++) { out.push(toggle(1, y, G.room(k, v), 0), toggle(1, y, G.near(k, v), 0), toggle(1, y, G.turn(k, v), 0));
      if (k) out.push(inG(T.trig(toggle(T.S[k] + 4, T.floors[k].y0 - 90, G.near(k, v), 1), k), G.turn(k, v))); else out.push(inG(toggle(6, y + 10, G.near(k, v), 1, { 62: "1", 87: "1" }), G.pick(k, v)));
      for (const g of [G.room(k, v), G.turn(k, v)]) out.push(inG(toggle(6, y + 10 + v, g, 1, { 62: "1", 87: "1" }), G.pick(k, v))); }
    const roll = (x, g, a, chance, b) => { const q = O(1912, x, y + 20, { 51: String(a), 10: String(chance), 71: String(b), 36: "1", 135: "1" }); if (g) { inG(q, g); q.props["62"] = "1"; q.props["87"] = "1"; } out.push(q); };
    const fix = o.fixed ? (o.fixed[k] || 0) % m : null;
    roll(4, 0, G.pick(k, 0), fix === null ? (100 / m).toFixed(2) : fix === 0 ? 100 : 0, m > 1 ? G.link(k) : G.pick(k, 0)); if (m > 1) roll(5, G.link(k), G.pick(k, 1), fix === null ? (m === 2 ? 100 : 50) : fix === 1 ? 100 : 0, G.pick(k, m - 1)); });
  out.push(...home(T).objects);
  return { objects: out, header: plan.header };
}

// which house the sim and the viewer get for a finished list of objects (they draw by the world's seed), as picks
function rolled(objects, plan, seed = 0) { const at = new Map(); objects.forEach((q, i) => { if (q.id === 1912) at.set(q.props["57"] ? "link" + q.props["57"] : "roll" + q.props["51"], i); });
  return plan.floors.map((f, k) => { const m = f.rooms.length; if (m < 2) return 0; const i = at.get("roll" + G.pick(k, 0)), j = at.get("link" + G.link(k)), c = q => +objects[q].props["10"]; return GD.randPick(seed, i, 0) * 100 < c(i) ? 0 : GD.randPick(seed, j, 0) * 100 < c(j) ? 1 : m - 1; }); }

module.exports = { HOME, SHIFT, home, tower, level, events, pathOf, rolled, G, CH, tickOf, inG, toggle };
