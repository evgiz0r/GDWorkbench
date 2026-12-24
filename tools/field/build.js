#!/usr/bin/env node
"use strict";
// tools/field/build.js -- the big field's whole run, from the screens (specs/field/maps.json) to a plan that is kept (specs/field/plan.json): the
// presses of all crossings found together, ways round the play closed by guards that stand there for one crossing only (lib/reuse.js seal), idle
// clicks taken out, every press moved to the middle of its window. Then tools/field/look.js draws it. CONCEPTS.md "Round 3, in full"
//   node tools/field/build.js [--maps f.json] [--keep 60,90] [--out f.json]        --check: only the checks on the kept plan
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), P = require("./play.js"), { GD, RU, WAY, TK, row } = P, EC = require("../edgecentre.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, ROOT = path.join(__dirname, "../.."), FILE = path.join(ROOT, "specs/field/plan.json"), beat = t => +((t / 240 - P.T0) / P.per).toFixed(2);
const N = WAY.length, LAST = WAY[N - 1].to, OUT = 5.5, END = TK(LAST + OUT) - 4;                            // a few beats of running into the open after the last door
const passes = () => WAY.map(w => ({ name: w.name, c: w.k, a: w.k ? TK(w.from) : TK(0), b: TK(w.to), ok: (x, y) => { const u = (x - w.x0) / 30, r = (y - P.Y0) / 30; return u > 5 && u < 18.5 && r > 0.4 && r < 11.7; }, put: (x, y, kind) => P.guard(w.k, x, y, kind) }));
const live = (W, ev) => { const q = RU.play(GD, W.objs, W.header, ev, END); return q.dead ? `DIES ${q.dead} at beat ${beat(q.length)}` : "lives to the end"; };
// clicks of a crossing and its longest wait in beats
const busy = ev => WAY.map(w => { const t = [w.k ? w.from : 0, ...ev.filter(e => e.type === "press").map(e => beat(e.tick)).filter(v => v >= w.from && v < w.to), w.to]; let g = 0; for (let i = 1; i < t.length; i++) g = Math.max(g, t[i] - t[i - 1]); return { w, n: t.length - 2, g }; });
function check(plan) { const W = P.world(plan.maps, plan.guards), r = RU.report(GD, { objs: W.objs, header: W.header, cells: W.cells, events: plan.events, legs: P.legsOf(), t0: P.T0, period: P.per, probe: { min: 2 } }); console.log(r.text.join("\n")); return r; }
module.exports = { FILE, END, LAST, OUT, check, busy, load: () => JSON.parse(fs.readFileSync(FILE)) };
if (require.main === module) {
  if (process.argv.includes("--check")) { check(module.exports.load()); process.exit(0); }
  const maps = arg("--maps") ? JSON.parse(fs.readFileSync(arg("--maps"))) : P.MAPS(), t0 = Date.now(), say = s => console.log(((Date.now() - t0) / 1000).toFixed(0) + " s: " + s), n = ev => ev.filter(e => e.type === "press").length;
  const WIDE = { cube: [8, 7, 6, 5], ball: [7, 6, 5], spider: [7, 6, 5], swing: [7, 6, 5], ufo: [8, 7, 6, 5], ship: [10, 8, 7, 6, 5], wave: [8, 7, 6, 5], robot: [9, 8, 7, 6, 5] };   // ticks every click may come late or early
  const legs = P.legsOf().map((L, k) => ({ ...L, D: WIDE[WAY[k].mode] })), W0 = P.world(maps), cells = W0.cells.map(c => [c.x, c.y]), solid = (x, y) => cells.some(c => Math.abs(c[0] - x) < 26 && Math.abs(c[1] - y) < 26); let best = null;
  if (arg("--sealed")) { const q = JSON.parse(fs.readFileSync(arg("--sealed"))); best = { v: 0, gs: q.guards, ev: q.events, W: P.world(maps, q.guards) }; }
  else for (const keep of arg("--keep", "60,100").split(",")) { let q;
    try { q = arg("--found") ? JSON.parse(fs.readFileSync(arg("--found"))) : RU.search(GD, { objs: W0.objs, header: W0.header, legs, t0: P.T0, period: P.per, keep: +keep, from: 0 }); } catch (e) { say(`${keep}: ${e.message}`); if (!e.beam) throw e; const ev = e.beam[0].ev, p = RU.play(GD, W0.objs, W0.header, ev, END), w = WAY.filter(w => TK(w.from) <= p.length).pop(); console.log("last tries end in " + w.name, p.dead); console.log(P.text(maps.fields[w.f], p.slice(TK(w.from)).map(q => [q.x, q.y]), [], w.x0)); continue; }
    say(`beam ${keep}: found, ${n(q.events)} clicks`);
    fs.mkdirSync(path.join(ROOT, "local/field"), { recursive: true }); fs.writeFileSync(path.join(ROOT, `local/field/found${keep}.json`), JSON.stringify({ maps, events: q.events, log: q.log }));   // --found f.json goes on from here
    let gs = [], ev = q.events, W1 = W0; for (const [clear, max, lost] of [[40, 5, 9], [50, 4, 2]]) { const sl = RU.seal(GD, { objs: W1.objs, header: W1.header, events: ev, passes: passes(), solid, clear, max, lost }); gs.push(...sl.added.map(h => [h.pass.c, h.x, h.y, h.kind])); W1 = P.world(maps, gs); ev = RU.prune(GD, W1.objs, W1.header, ev, END).events; say(`  sealed: ${gs.length} guards, ${n(ev)} clicks needed`); }
    const B = busy(ev), v = B.reduce((s, x) => s - Math.max(0, 4 - x.n) - 1.5 * Math.max(0, x.g - 2.2), 0) + n(ev) * 0.05; say(`beam ${keep}: ${v.toFixed(1)}; ` + B.map(x => x.n + "(" + x.g.toFixed(1) + ")").join(" "));
    if (!best || v > best.v) best = { v, gs, ev, W: W1 }; }
  if (!best) process.exit(1); fs.writeFileSync(path.join(ROOT, 'local/field/sealed.json'), JSON.stringify({ maps, guards: best.gs, events: best.ev }));   // --sealed f.json goes on from here
  let { gs: guards, ev: events, W } = best;
  { const ez = EC.easeAll(GD, GD.playWorld(GD.makeWorld(W.objs, W.header)), events, { room: 8, ms: 12000, progress: (t, n) => process.stderr.write(` ${t.toFixed(1)}(${n})`) }); events = ez.events; say(`eased to 8 ticks: ${live(W, events)}; still tighter: ${ez.left.map(t => beat(t * 240)).join(" ") || "none"}`); }
  console.log(busy(events).map(x => `${x.w.name}: ${x.n} (${x.g.toFixed(1)})`).join(", "));
  { const w = GD.playWorld(GD.makeWorld(W.objs, W.header)), run = GD.run(w, events), H = require("../../lib/flyhand.js"); console.log("an unsteady hand dies: " + passes().filter(p => /ship|wave|swing|ufo/.test(p.name)).map(p => { const q = H.rate(GD, w, run, { events, mode: WAY[p.c].mode, a: p.a, b: p.b, every: 60 }); return `${p.name} ${(q.mean * 100).toFixed(0)}%`; }).join(", ")); }
  const plan = { maps: { fields: maps.fields, halls: maps.halls }, guards, events }, out = path.resolve(ROOT, arg("--out", FILE)); fs.writeFileSync(out, JSON.stringify(plan)); check(plan); say("kept " + path.relative(ROOT, out));
}
