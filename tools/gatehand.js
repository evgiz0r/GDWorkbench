// node tools/gatehand.js [./turnplay.js] [--n 60]   -- how often a clumsy hand dies on the way into each flying part
//
// "The entrances into the UFO are pretty annoying ... even if you jump there a bit awkwardly, you still can save yourself" (Evgeni 2026-12-27,
// Singularity Race). For a level planned with lib/beatplan.js (a module with layout, ROOM and SOLID, as tools/turnplay.js): the route is played up
// to 1.2 s before each ship / ufo / wave gate, the last press before it comes up to 40 (then 100) ms early or late, and from the gate on an
// imperfect hand (lib/flyhand.js) flies back to the route for 2.5 s or to the end of the part. Printed: the share that dies at 40 / 100 ms;
// SPIKE over 25%. That level's ufo gate was 100% / 100%; a long deck, wide walls and the gravity portal three beats later made it 0% / 0%.
"use strict";
const GD = require("../lib/physics.js"), BP = require("../lib/beatplan.js"), FH = require("../lib/flyhand.js");
const FLY = ["ship", "ufo", "wave"], BEFORE = 300, AFTER = 600, SPIKE = 25;
function check(TP, o = {}) {
  const P = (q => q.P || q)(TP.layout({})), E = BP.edges(P, TP.ROOM), w = GD.makeWorld(BP.solids(GD, P, E, TP.SOLID).objects.concat(P.FAR || []), P.header), path = GD.run(w, P.events).path, N = o.n || 60, out = [];
  const ev = P.events.slice().sort((a, b) => a.tick - b.tick); let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // plays `list` from its k-th input until `to` -> [k, held]
  const play = (s, list, k, held, to) => { while (s.tick < to && !s.dead) { let press = false; while (k < list.length && list[k].tick <= s.tick) { held = list[k].type === "press"; press = press || held; k++; } GD.step(w, s, { press, held }); } return [k, held]; };
  for (const g of P.gates) {
    const t0 = P.tickOf(g.b), at = t => path[Math.min(path.length - 1, t)], mode = at(t0 + 30).mode; if (!FLY.includes(mode) || !FLY.concat("up", "down").includes(g.kind)) continue;
    let end = t0 + 30; while (end < t0 + AFTER && at(end).mode === mode) end++;
    const s = GD.startState(w), [k, held] = play(s, ev, 0, false, t0 - BEFORE), dies = [40, 100].map(ms => { let dead = 0;
      for (let n = 0; n < N; n++) { const z = GD.cloneState(s), list = ev.slice(k).filter(e => e.tick < t0).map(e => ({ ...e })), last = list.map(e => e.type).lastIndexOf("press"), d = Math.round((R() * 2 - 1) * ms * 0.24);
        if (last >= 0) for (const e of list.slice(last)) e.tick += d;
        play(z, list, 0, held, t0 + 12); if (!z.dead) FH.fly(GD, w, path, mode, z, end - 24, R, ms / 5); if (z.dead) dead++; }
      return Math.round(100 * dead / N); });
    out.push({ b: g.b, t: +(t0 / 240).toFixed(1), mode, kind: g.kind, dies });
  }
  return out;
}
module.exports = { check, SPIKE };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf("--n"), f = a.find(q => /\.js$/.test(q)) || "./turnplay.js", r = check(require(f), { n: i >= 0 ? +a[i + 1] : 60 });
  for (const q of r) console.log(`${Math.max(...q.dies) > SPIKE ? "SPIKE " : "      "}beat ${q.b} (${q.t} s) ${q.kind} -> ${q.mode}: dies ${q.dies.join("% / ")}%`);
  process.exit(r.some(q => Math.max(...q.dies) > SPIKE) ? 1 : 0);
}
