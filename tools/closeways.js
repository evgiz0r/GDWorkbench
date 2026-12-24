// node tools/closeways.js [type ...] [--tiers hard,insane] [--seeds 6] [--from 1] [--cols 72]  -- ways round the play, closed where the piece is made
//
// Two kinds of way, both off the planned route:
//   orb     an orb a player can get past (Evgeni 2026-12-21: "redundant (skippable) orbs must not exist"). The generators check each orb
//           as they place it, but the passes after them change the piece: the room at a ball's way in takes the roof spikes away that made
//           its first orb needed (stepball hard seed 2: 33 ways round it), and a way that lands further on than the plan does was never
//           tried (a dash orb of stepcube insane seed 2). tools/orbneed.js skippable, 10-25 ms an orb.
//   deadend a fall or a hold off the route that lives on for 0.75 s and more before it kills (Evgeni 2026-11-30: "block falls of the map
//           completely"). tools/deadend.js.
// So the finished piece is asked once more, and a way that is left gets a hazard on it, one at a time: first the ones the piece had
// there itself (z.map0), then a spike on a surface the way touches, then a small saw in its air. A hazard stays only while the plan
// clears, no transition loses its grace (tools/gengrace.js), no press's window gets under WIN_MS (more at Easy / Normal, LEAST) or its own, and less is open than
// before. z.waysClosed = hazards added, z.waysLeft = { orb, deadend } still open. closeWays runs in sectiongen's make() for every piece
// of a ground mode (opts.closeWays: false = off). The study below streams a line per piece that had one; exit 1 when an orb is left.
"use strict";
const ORB = /[YBEOFQM↗↘]/, HAZ = /[\^vijmnoqs]/, ROUNDS = 4, TRIES = 14, BUDGET = 4000, WIN_MS = 60;
// the least a window may be narrowed to, by the tier asked for: a saw over a jump took a Normal cube's 96 ms spike jump to 63 ms, most
// of the piece's difficulty in one click (2026-12-24, g277)
const LEAST = { easy: 130, normal: 90 }, leastOf = z => { const o = z.opts || {}, k = o.knobD; return LEAST[o.askedTier || o.tier] || (k == null ? WIN_MS : k < 0.2 ? LEAST.easy : k < 0.6 ? LEAST.normal : WIN_MS); };

function look(key, z, map) {
  const { GD } = require("./io.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), q = Object.assign({}, z, { key, map });
  const rp = PR.replay(q, { GD, SJ }, { raw: true }); if (!rp.ok) return null;
  const ev = rp.events.flatMap(e => typeof e === "number" ? [{ tick: e, type: "press" }, { tick: e + 1, type: "release" }] : [e]).sort((a, b) => a.tick - b.tick), L = PR.level(q, SJ);
  const list = require("./orbneed.js").skippable(L.objects, rp.world.header, ev, { x0: L.x0 * 30, x1: (L.x0 + map[0].length) * 30, paths: true }).filter(o => !o.needed)
    .map(o => ({ kind: "orb", x: o.x, id: o.id, ways: o.ways, path: o.path }));
  const orbs = list.length; for (const d of require("./deadend.js").deadends(GD, L.objects, rp.world.header, ev)) { const c = d.x / 30 - L.x0; if (c > 0.5 && c < map[0].length - 0.5) list.push({ kind: "deadend", x: d.x, ways: 1, path: d.pts, t: d.t, life: d.life }); }
  return { path: rp.path, list, orbs, n: list.reduce((a, o) => a + (o.kind === "orb" ? 10 : 1) * o.ways, 0), cell: ([x, y]) => [x / 30 - L.x0, y / 30 - 0.5] }; }

// the hazards that could stand on the way [[col, row] ...] and off the plan, best first: [col, row, letter]
function spots(z, map, plan, way, col0) {
  const H = map.length, W = map[0].length, at = (m, c, r) => r < 0 ? "#" : r >= H || c < 0 || c >= W ? "." : m[H - 1 - r][c], out = [], seen = new Set();
  const far = (c, r) => plan.reduce((d, p) => Math.min(d, Math.hypot(p[0] - c - 0.5, p[1] - r)), 99);
  const off = z.headCut || 0, own = z.map0 && z.map0.length === H && z.map0[0].length - off === W ? z.map0.map(l => l.slice(off)) : null;
  const add = (c, r, ch, rank) => { const k = c + "," + r; if (seen.has(k) || c < 1 || c > W - 3 || r < 0 || r >= H || at(map, c, r) !== ".") return;
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) if (/[YBEOFQM↗↘JKTklpGNIS0-4]/.test(at(map, c + dc, r + dr))) return;   // clear of orbs, pads and portals
    const d = far(c, r); if (d < 0.85) return; seen.add(k); out.push([c, r, ch, rank, d]); };
  for (const [x, y] of way) { const c = Math.floor(x), r = Math.round(y);
    if (own) for (const dr of [0, 1, -1]) if (HAZ.test(at(own, c, r + dr))) add(c, r + dr, at(own, c, r + dr), 0);
    if (at(map, c, r - 1) === "#" && Math.abs(y - r) < 0.4) add(c, r, "^", 1); else if (at(map, c, r + 1) === "#" && Math.abs(y - r) < 0.4) add(c, r, "v", 1); else add(c, r, "s", 2); }
  // the kind first, then not right at the orb (there it reads as its own trap), then the furthest from the plan
  return out.filter(q => q[0] > col0 - 3).sort((a, b) => a[3] - b[3] || (Math.abs(a[0] - col0) < 2) - (Math.abs(b[0] - col0) < 2) || b[4] - a[4]); }

function closeWays(key, z) {
  if (!z || !z.map || !z.presses || !z.presses.length || !z.planOk || z.dual || !/^(cube|ball|robot|spider)$/.test(z.mode || "")) return z;
  let cur; try { cur = look(key, z, z.map); } catch (e) { return z; } if (!cur || !cur.n) return z;
  const SG = require("./sectiongen.js"), GG = require("./gengrace.js"), t0 = Date.now(), H = z.map.length, fails = map => { try { const f = GG.check(Object.assign({}, z, { map })); return f ? f.length : 99; } catch (e) { return 99; } };
  const wins = map => SG.playerWins(key, Object.assign({}, z, { map })), grace0 = fails(z.map), least = leastOf(z); let w0 = null, map = z.map, n = 0;
  for (let round = 0; cur.n && round < ROUNDS * cur.list.length && Date.now() - t0 < BUDGET; round++) { let best = null;
    for (const o of cur.list) { const way = o.path.map(cur.cell), col0 = cur.cell([o.x, 0])[0];
      for (const [c, r, ch] of spots(z, map, cur.path, way, col0).slice(0, TRIES)) { if (Date.now() - t0 > BUDGET) break;
        const m2 = map.map((l, i) => i === H - 1 - r ? l.slice(0, c) + ch + l.slice(c + 1) : l), g = look(key, z, m2); if (!g || g.n >= (best ? best.g.n : cur.n)) continue;
        if (fails(m2) > grace0) continue;
        if (!w0) w0 = wins(z.map); const w = w0 && wins(m2); if (w && (w.length !== w0.length || w.some((ms, i) => ms < Math.min(w0[i], least) - 1))) continue;
        best = { m2, g, at: [c, r, ch] }; if (!g.n) break; }
      if (best) break; }
    if (!best) break; map = best.m2; cur = best.g; n++; if (process.env.WAYSDBG) console.error("closeways", key, best.at.join(","), "left", cur.n); }
  if (n) { z.map = map; z.path = cur.path; z.waysClosed = n; }
  if (cur.list.length) z.waysLeft = { orb: cur.orbs, deadend: cur.list.length - cur.orbs };
  return z; }
module.exports = { closeWays, look };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a.splice(i, 2)[1] : d; };
  const from = +opt("--from", 1), tiers = opt("--tiers", "hard,insane").split(","), seeds = +opt("--seeds", 6), cols = +opt("--cols", 72), LS = require("./layoutstats.js"), SG = require("./sectiongen.js"), quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
  const types = a.length ? a : ["stepcube", "stepball", "steprobot", "stepspider"], MODE = k => /^step/.test(k) ? k.slice(4) : null; let all = 0, left = 0, ends = 0;
  for (const key of types) for (const tier of tiers) { const n = { orbs: 0, orb: 0, deadend: 0, closed: 0, ms: 0 };
    for (let seed = from; seed < from + seeds; seed++) { const z = quiet(() => MODE(key) ? LS.section(key, MODE(key), tier, seed, { cols }).z : SG.make(key, { cols, seed, tier })); if (!z || !z.planOk) { console.log(key, tier, seed, "no plan"); continue; }
      const t = Date.now(), g = look(key, z, z.map); n.ms += Date.now() - t; n.orbs += [...z.map.join("")].filter(c => ORB.test(c)).length; n.closed += z.waysClosed || 0; if (!g) continue;
      for (const q of g.list) n[q.kind]++;
      if (g.list.length || z.waysClosed) console.log(key, tier, seed, z.waysClosed ? `closed with ${z.waysClosed}` : "", g.list.length ? "OPEN " + g.list.map(q => `${q.kind} at col ${g.cell([q.x, 0])[0].toFixed(1)} (${q.kind === "orb" ? q.id + ", " + q.ways + " ways" : "lives " + q.life + " s"})`).join(", ") : "ok"); }
    all += n.orbs; left += n.orb; ends += n.deadend; console.log(`${key} ${tier}: ${n.orb} of ${n.orbs} orbs can be skipped, ${n.deadend} dead ends, ${n.closed} hazards added, look ${Math.round(n.ms / seeds)} ms a piece`); }
  console.log(`${left} of ${all} orbs and ${ends} dead ends left`); process.exitCode = left ? 1 : 0;
}
