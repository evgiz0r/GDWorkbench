#!/usr/bin/env node
"use strict";
// tools/castle/build.js -- the castle's whole run, from the rooms (specs/castle/rooms.json) to a plan that is kept (specs/castle/plan.json): the
// presses of all 21 crossings found together, the ways round the play closed by guards that stand there for one crossing only (lib/reuse.js seal),
// clicks that do nothing taken out, every press moved to the middle of its window. Then tools/castle/look.js draws it. REUSED.md
//   node tools/castle/build.js [--rooms f.json] [--keep 200]        [--check]: only the checks on the kept plan
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), P = require("./play.js"), { GD, RU, EC, WAY, TK, startOf, endOf, XL, XR, floorY, H } = P;
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, FILE = path.join(__dirname, "../../specs/castle/plan.json"), beat = t => +((t / 240 - P.T0) / P.per).toFixed(2);
const END = TK(endOf(20) + P.OUT) - 4;
function passes() { return WAY.slice(0, 20).map(w => ({ name: w.mode + " " + w.c, c: w.c, a: w.c ? TK(startOf(w.c)) : TK(0), b: TK(endOf(w.c)),
  ok: (x, y) => { const u = (x - (w.dir > 0 ? XL : XR)) * w.dir; return u > 190 && u < XR - XL - 175 && y > floorY(w.floor) + 10 && y < floorY(w.floor) + H - 40; }, put: (x, y, kind) => P.guard(w.c, x, y, kind) })); }
function check(plan) {
  const only = plan.guards, W = P.world(plan.rooms, only), legs = P.legsOf(W.objs, 0, 20), r = RU.report(GD, { objs: W.objs, header: W.header, cells: W.cells, events: plan.events, legs, t0: P.T0, period: P.per, probe: { min: 2 } });
  console.log(r.text.join("\n")); return r; }
module.exports = { FILE, END, passes, check, load: () => JSON.parse(fs.readFileSync(FILE)) };
if (require.main === module) {
  if (process.argv.includes("--check")) { check(module.exports.load()); process.exit(0); }
  const rooms = JSON.parse(fs.readFileSync(arg("--rooms", path.join(__dirname, "../../specs/castle/rooms.json")))), t0 = Date.now(), say = s => console.log(((Date.now() - t0) / 1000).toFixed(0) + " s: " + s); let W = P.world(rooms);
  const WIDE = { cube: [8, 7, 6], ball: [7, 6, 5], mini: [8, 7, 6, 5], ship: [11, 10, 9, 8, 7, 6, 5], robot: [9, 8, 7, 6, 5] };   // ticks every click may come late or early
  const legs = P.legsOf(W.objs, 0, 20).map((L, c) => ({ ...L, D: WIDE[WAY[c].mode] }));
  const cells = W.cells.map(c => [c.x, c.y]), solid = (x, y) => cells.some(c => Math.abs(c[0] - x) < 26 && Math.abs(c[1] - y) < 26), n = ev => ev.filter(e => e.type === "press").length;
  const live = (objs, ev) => { const q = RU.play(GD, objs, W.header, ev, END); return q.dead ? `DIES ${q.dead} at beat ${beat(q.length)}` : "lives to the end"; };
  // clicks of a crossing and its longest wait in beats
  const busy = ev => WAY.map(w => { const a = w.c ? startOf(w.c) : 0, b = endOf(w.c), t = [a, ...ev.filter(e => e.type === "press").map(e => beat(e.tick)).filter(v => v >= a && v < b), b]; let g = 0; for (let i = 1; i < t.length; i++) g = Math.max(g, t[i] - t[i - 1]); return { w, n: t.length - 2, g }; });
  // a few beams of another width find other presses: the one that leaves no crossing empty, once its ways past are shut and its idle clicks are gone
  let guards = [], events, best = null;
  for (const keep of arg("--keep", "90,120,160,210").split(",")) { const W0 = P.world(rooms); let q;
    try { q = P.search(W0, { keep: +keep, legs, search: { from: -3 } }); } catch (e) { say(keep + ": " + e.message); if (e.beam && !best) { const ev = e.beam[0].ev; P.show(W0, ev, RU.play(GD, W0.objs, W0.header, ev, 1e5), [0, 1].map(d => Math.max(0, (e.log || []).length - d))); } continue; }
    let gs = [], ev = q.events, W1 = W0; for (const [clear, max, lost] of [[40, 7, 9], [50, 5, 2]]) { const sl = RU.seal(GD, { objs: W1.objs, header: W1.header, events: ev, passes: passes(), solid, clear, max, lost }); gs.push(...sl.added.map(h => [h.pass.c, h.x, h.y, h.kind])); W1 = P.world(rooms, gs); ev = RU.prune(GD, W1.objs, W1.header, ev, END).events; }
    const B = busy(ev).slice(0, 20), v = B.reduce((s, x) => s - Math.max(0, 5 - x.n) - 1.5 * Math.max(0, x.g - 2.3), 0) + n(ev) * 0.05; say(`beam ${keep}: ${n(q.events)} clicks, ${n(ev)} needed, ${gs.length} guards, ${v.toFixed(1)}; ` + B.map(x => x.n + "(" + x.g.toFixed(1) + ")").join(" ") + "; room " + q.log.map(l => l.D).join(" "));
    if (!best || v > best.v) best = { v, gs, ev, W: W1 }; }
  if (!best) process.exit(1); ({ gs: guards, ev: events, W } = best);
  { const ez = EC.easeAll(GD, GD.playWorld(GD.makeWorld(W.objs, W.header)), events, { room: 8 }); events = ez.events; say(`eased to 8 ticks: ${live(W.objs, events)}; still tighter: ${ez.left.map(t => beat(t * 240)).join(" ") || "none"}`); }
  // what there is to do in each crossing
  console.log(busy(events).map(x => `${x.w.mode} ${x.w.c}: ${x.n} (${x.g.toFixed(1)})`).join(", "));
  // how a hand that is late and a little off gets on in the ship (lib/flyhand.js)
  { const w = GD.playWorld(GD.makeWorld(W.objs, W.header)), run = GD.run(w, events), H = require("../../lib/flyhand.js"); console.log("an unsteady hand dies in the ship: " + passes().filter(p => /ship/.test(p.name)).map(p => { const q = H.rate(GD, w, run, { events, mode: "ship", a: p.a, b: p.b, every: 60 }); return `${p.name} ${(q.mean * 100).toFixed(0)}% (worst ${(q.worst * 100).toFixed(0)}% at ${q.at.sort((a, b) => b.v - a.v).slice(0, 2).map(z => beat(z.t)).join(" ")})`; }).join(", ")); }
  const plan = { rooms, guards, events }; fs.writeFileSync(FILE, JSON.stringify(plan)); check(plan); say("kept");
}
