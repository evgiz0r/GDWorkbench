// node tools/rhythmroute.js c<id> --route <r.json> --from-tick N --out <r2.json> [--beam 60] [--every 8] [--item 1] [--to-tick N] [--secs 1500]
// A rhythm level with a button for each player (Project Muse 31912642): the route goes on from tick N by taps and holds, a few states at a time. Every --every ticks each player whose button is up
// may wait, tap (2 ticks) or start a hold, one whose button is down may go on, let go, or let go and press again; the best --beam states go on: most life (item --item) first, apart in held
// buttons and heights. For levels where a full flood (tools/floodroute.js) is slow to step and what counts is which note is hit. The result is replayed from the start; numbers only.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

// the inputs of one player over a chunk: [tick offset, 1 press / 0 release] lists
const choices = down => down ? [[], [[0, 0]], [[0, 0], [2, 1]]] : [[], [[0, 1], [2, 0]], [[0, 1]]];
function plan(w, s0, held, from, o) {
  const it = s => (s.it && s.it[o.item]) || 0, t0 = Date.now(); let beam = [{ s: s0, d: held, ev: null }], told = t0, far = beam[0], t = from;
  for (; beam.length && t < o.to; t += o.every) {
    const next = new Map();
    for (const b of beam) for (const a of choices(b.d[0])) for (const c of choices(b.d[1])) {
      const s = GD.cloneState(b.s), d = [b.d[0], b.d[1]]; let ev = b.ev;
      for (let k = 0; k < o.every && !s.dead && !s.done; k++) { const p = [false, false];
        for (const [who, l] of [[0, a], [1, c]]) for (const [at, on] of l) if (at === k) { d[who] = !!on; p[who] = !!on; ev = { p: ev, tick: t + k, type: on ? "press" : "release", p2: who === 1 }; }
        GD.step(w, s, { press: p[0], held: d[0], own2: true, p2press: p[1], p2held: d[1] }); }
      const n = { s, d, ev }; if (s.done || (!s.dead && s.x >= w.endX)) return { n, clear: true, t: t + o.every };
      if (s.dead) continue;
      const key = [d[0] ? 1 : 0, d[1] ? 1 : 0, Math.round(s.y / 6), s.p2 ? Math.round(s.p2.y / 6) : "", s.mode, Math.sign(s.vy)].join(), q = next.get(key);
      if (!q || it(s) > it(q.s)) next.set(key, n);
    }
    // the best life first, but every pair of held buttons keeps a share of the places: a hold pays only later
    const by = {}; for (const n of [...next.values()].sort((a, b) => it(b.s) - it(a.s))) { const k = n.d.join(); (by[k] = by[k] || []).push(n); }
    beam = []; for (let i = 0; beam.length < o.beam; i++) { let any = false; for (const k in by) if (by[k][i] && beam.length < o.beam) { beam.push(by[k][i]); any = true; } if (!any) break; }
    if (beam.length) far = beam.reduce((a, b) => it(b.s) > it(a.s) ? b : a);
    if (Date.now() - told > 15000) { told = Date.now(); console.log(`tick ${t}, x ${far.s.x.toFixed(0)}, ${(100 * GD.progressX(far.s) / w.endX).toFixed(1)} %, life ${it(far.s)}, ${beam.length} states`); }
    if (Date.now() - t0 > o.secs * 1000) break;
  }
  return { n: far, clear: false, t };
}
module.exports = { plan, choices };

if (require.main === module) {
  const id = process.argv[2].replace(/^c/, ""), L = readGdlvl(path.join(__dirname, "..", "local", "community", id + ".gdlvl")).level, w = GD.playWorld(GD.makeWorld(L.objects, L.header));
  const from = +arg("--from-tick", 0), old = JSON.parse(fs.readFileSync(arg("--route"), "utf8")).events.filter(e => e.tick < from), held = [false, false]; for (const e of old) held[e.p2 ? 1 : 0] = e.type === "press";
  // the state at tick `from`: stepped as GD.run does it for a route with player 2's own presses
  const p = GD.run(w, old.length ? old : [], { asGame: true, keepAll: true }).path; if (!p[from]) throw new Error("the route is dead before tick " + from + ": " + (p.length - 1));
  const r = plan(w, GD.cloneState(p[from]), held, from, { beam: +arg("--beam", 60), every: +arg("--every", 8), item: arg("--item", "1"), to: +arg("--to-tick", 1e9), secs: +arg("--secs", 1500) });
  const add = []; for (let e = r.n.ev; e; e = e.p) add.unshift(e.p2 ? { tick: e.tick, type: e.type, p2: true } : { tick: e.tick, type: e.type });
  const events = [...old, ...add], q = GD.run(w, events, { asGame: true }), z = q.path[q.path.length - 1];
  fs.writeFileSync(arg("--out"), JSON.stringify({ n: "c" + id, events }));
  console.log(`${r.clear ? "CLEARS" : "goes to"} tick ${r.t}; replayed: ${q.path.length - 1}, ${(100 * GD.progressX(z) / w.endX).toFixed(1)} % ${z.dead ? z.why : ""} life ${(z.it && z.it[arg("--item", "1")]) || 0} -> ${arg("--out")}`);
}
