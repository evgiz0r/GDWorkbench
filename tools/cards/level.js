// tools/cards/level.js -- the house of cards' play in one level (tools/cards/plan.js): five floors, four cards to a floor, one hand of five dealt at
// the start of a tower, lives, and the way back to the floor he died on. Used by tools/cardtower.js.
//   level(plan, {hands, fixed})   {objects, header, spots}. hands = the allowed deals, each [card of floor 0, .. 4] (tools/cards/deal.js);
//                                 fixed = one hand: no roll and no lives, that tower only
//   events(plan, hand)  pathOf(plan, hand)   the planned presses and where he is, tick by tick
// tools/cardtower.js back() = the presses of a run that comes back on floor k, for the checks
// THE DEAL is one persistent item (D = the hand's number), so it stays through deaths; no lives left = the item is emptied and a new one is dealt.
// Everything of a card stands in one group, all twenty off at the start, five switched on by the hand.
"use strict";
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), LV = require("../../lib/lives.js"), PL = require("./plan.js"), { O } = BP, { TPS, PERIOD, T0, FLYING } = PL;
const tickOf = b => Math.round((T0 + b * PERIOD) * TPS);
const G = { card: (k, v) => 1000 + k * 4 + v, balcony: k => 1100 + k, climb: k => 1110 + k, pick: j => 1200 + j, link: j => 1300 + j, hand: j => 1400 + j, clear: j => 1500 + j, last: j => 1600 + j, points: j => 1700 + j, roll: 1799, lives: 2000 };
const DEAL = 20, LIVES = 2, FLOORS = 5;     // the item that holds the hand's number
const BACK_S = 1.5;                          // so long he walks on the balcony before the floor he died on begins
const inG = (o, g) => { o.props = Object.assign({}, o.props, { 57: o.props && o.props["57"] ? o.props["57"] + "." + g : String(g) }); return o; };
const T = (id, x, y, p) => O(id, x, y, Object.assign({ 36: "1", 135: "1" }, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)]))));
const toggle = (x, y, g, on, q = {}) => T(1049, x, y, Object.assign({ 51: g, 56: on ? 1 : 0 }, q));
const count = (x, y, item, n, g, cmp = 0) => T(1811, x, y, { 80: item, 77: n, 51: g, 56: 1, 88: cmp });
const add = (x, y, item, n, q = {}) => T(1817, x, y, Object.assign({ 80: item, 77: n }, q));
const SPAWNED = { 62: 1, 87: 1 };

const joined = (plan, hand, key) => plan.floors.reduce((a, f, k) => { if (f.rooms.length) a.push(...f.rooms[hand[k] || 0].way[key]); if (f.up) a.push(...f.up[key]); return a; }, plan.pre[key].slice());
const events = (plan, hand) => joined(plan, hand, "events"), pathOf = (plan, hand) => joined(plan, hand, "path");
const roomSolids = (f, r) => r.way.objs.concat(...r.cols.map(c => PL.column(f.F, c)), r.guards.map(g => BP.saw(g.x, g.y, g.r)), FLYING.includes(r.mode) ? [] : r.way.pads.flatMap(p => p.dir ? BP.strip(p.x0, p.x1, p.y - p.dir * 30, p.dir) : []));
const rowsOf = f => [PL.row(f.F.f), PL.row(f.F.f + f.F.h)];

// where he comes back on floor k: on a balcony of cards that ends at the floor's ledge, at the song's place for it
function balcony(plan, k) { const s = plan.floors[k].seam, p = pathOf(plan, [0, 0, 0, 0, 0]), dx = (p[s.tick + 40].x - p[s.tick].x) / 40, ticks = Math.round(BACK_S * TPS); return { x: s.x - dx * ticks, x1: s.x, y: s.y, t: s.tick - ticks, dx, ticks }; }

function level(plan, o = {}) {
  const out = [], all = plan.floors, p0 = pathOf(plan, [0, 0, 0, 0, 0]), xAt = b => p0[tickOf(b)].x, spots = { lava: [], balcony: [] };
  for (const q of plan.pre.objs) out.push(q);
  // the lane under the start: he stands on it from the first tick
  const y0 = p0[0].y; for (let x = -75; x <= 200; x += 30) if (!out.some(q => q.id === 1 && Math.abs(q.x - x) < 1 && Math.abs(q.y - (y0 - 30)) < 1)) out.push(O(1, x, y0 - 30, { 135: "1" }));
  const ways = plan.pre.path.concat(...all.map(f => f.up ? f.up.path : [])).filter((_, i) => i % 3 === 0), rooms = all.map(f => f.rooms.flatMap(r => r.way.path).filter((_, i) => i % 4 === 0));
  const free = (x, y, r, k) => ![ways, rooms[k] || []].some(list => list.some(p => Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 60 && Math.hypot(p.x - x, p.y - y) < r + 27));
  const saw = (x, y, r, side) => { out.push(BP.saw(x, y, r)); spots.lava.push({ x, y, r, side }); };
  all.forEach((f, k) => {
    const [a, b] = rowsOf(f);
    f.rooms.forEach((r, v) => { if (o.fixed && o.fixed[k] !== v) return; for (const q of roomSolids(f, r)) if (!(q.id === 1 && (q.y > b || q.y < a))) out.push(o.fixed ? Object.assign({}, q) : inG(Object.assign({}, q), G.card(k, v))); });
    for (const q of f.up ? f.up.objs : []) if (k < FLOORS || q.x < p0[p0.length - 1].x + 280) out.push(q);   // (GD ends a level a little after its last thing)
    if (!f.rooms.length) return;
    let last = 0; for (const q of PL.lava(f.F, xAt(f.F.bS) - 60, xAt(f.F.bX) - 40)) { last = Math.max(last, q.x); out.push(q); spots.lava.push({ x: q.x, y: q.y, r: 20, side: q.y > (a + b) / 2 ? -1 : 1 }); }
    // under the way up: whoever misses a step falls into the same hazard
    const next = all[k + 1], to = xAt(next.F.bS) + (k + 1 === FLOORS ? 420 : 0); for (let x = last + 18; x < to; x += 18) if (free(x, a + 4, 20, k)) saw(x, a + 4, 20, 1);
  });
  for (let x = 330; x < xAt(all[0].F.bS) - 60; x += 18) { const a = rowsOf(all[0])[0]; if (free(x, a + 4, 20, 0)) saw(x, a + 4, 20, 1); }
  let sys = null;
  if (!o.fixed) {
    const hands = o.hands, K = hands.length, endX = p0[p0.length - 1].x, cps = [];
    for (let k = 1; k < FLOORS; k++) { const c = balcony(plan, k), s = all[k].seam; spots.balcony.push(Object.assign({ k }, c));
      // the balcony is there only for who comes back; what of the climb stands over it goes for that run
      for (let x = c.x - 30; x < c.x1 - 14; x += 30) out.push(inG(O(1, +x.toFixed(2), c.y - 30, { 135: "1" }), G.balcony(k)));
      for (const q of all[k - 1].up.objs) if (q.x > c.x - 60 && q.x < c.x1 + 5 && q.y > c.y - 62) inG(q, G.climb(k));
      cps.push({ x: s.x + 45, floor: c.y - 15, y: c.y, mode: "cube", sp: s.sp, grav: 1, songMs: Math.round((c.t / TPS + (plan.songAt || 0)) * 1000) }); }
    sys = LV.build(Object.assign({ lives: LIVES, gain: 1, checkpoints: cps, startSpeed: 1, endX, song: PL.SONG, minGroup: G.lives, groups: G.lives, respawn: false, marker: false, burst: false, gainPop: false, hudOffX: xAt(PL.END - 9), hudUI: { refX: 2, refY: 6, dx: 26 } }, o.lives || {}));
    const g = sys.groups, py = p0[60].y;
    for (const q of sys.objects) { const of = String(q.props["57"] || "").split(".").map(Number);
      if (q.id === 2902) q.y = py; if (q.id === 2902 || q.id === 2064) q.props = Object.assign({}, q.props, { 116: "1" });   // no flash of GD's own at the two ends of the way back
      cps.forEach((c, i) => { const at = spots.balcony[i]; if (of.includes(g.exit(i + 1)) || (of.includes(g.tp(i + 1)) && q.x >= c.x && q.x < c.x + 40)) { q.x = +(q.x - c.x + at.x).toFixed(2); } });
      out.push(q); }
    // coming back on floor k: its balcony stands, the end of the climb under it does not
    cps.forEach((c, i) => { const k = i + 1; out.push(toggle(27, 900 + 30 * k, G.balcony(k), 0), inG(toggle(77, 900 + 30 * k, G.balcony(k), 1), g.tp(k)), inG(toggle(77, 1100 + 30 * k, G.climb(k), 0), g.tp(k))); });
    // the deal. x 27 everything off; x 33 no lives left: forget the hand; x 45 no hand: deal one; x 57 its number switches on its five cards
    out.push(T(3641, 3, 1300, { 80: DEAL, 491: 1 }), toggle(21, 1330, G.roll, 0)); for (let k = 0; k < FLOORS; k++) for (let v = 0; v < 4; v++) out.push(toggle(21, 1400 + 30 * (k * 4 + v), G.card(k, v), 0));
    hands.forEach((h, i) => { const j = i + 1, y = 2100 + 40 * i; for (const q of [G.hand(j), G.clear(j), G.last(j), G.points(j)]) out.push(toggle(21, y + q / 100, q, 0));
      out.push(inG(count(33.5, y, DEAL, j, G.clear(j)), g.over), inG(add(39.5, y, DEAL, -j), G.clear(j)));
      out.push(inG(add(48, y, DEAL, j, SPAWNED), G.pick(j)), count(57.5, y, DEAL, j, G.hand(j)));
      out.push(inG(toggle(70, y + 6, G.points(j), 1), G.hand(j)));
      h.forEach((v, k) => out.push(inG(toggle(70, y + k, G.card(k, v), 1), G.hand(j))));
      out.push(count(endX - 60, y, DEAL, j, G.last(j)), inG(add(endX - 50, y, DEAL, -j), G.last(j)));
      if (j < K) out.push(inG(T(1912, 51.5 + i * 0.01, y + 20, Object.assign({ 51: G.pick(j), 10: (100 / (K - i)).toFixed(3), 71: j === K - 1 ? G.pick(K) : G.link(j) }, i ? SPAWNED : {})), i ? G.link(i) : G.roll)); });
    out.push(count(45.5, 1360, DEAL, 0, G.roll));
  }
  return { objects: out, header: plan.header, spots, sys, hands: o.hands, endX: p0[p0.length - 1].x };
}
// which hand a run in the sim is playing, from the item
const handOf = (state, hands) => { const n = (state.it || {})[DEAL] || 0; return n ? hands[n - 1] : null; };
module.exports = { level, events, pathOf, joined, balcony, tickOf, handOf, rowsOf, roomSolids, G, DEAL, LIVES, FLOORS, BACK_S, inG, T, toggle, count, add };
