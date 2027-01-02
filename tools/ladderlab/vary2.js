// node tools/ladderlab/vary2.js <id> <route> <out.json> <tick:dvy[,tick:dvy ...]> <ticks/shifts> ... : one route for every way GD may play it
//   Each "tick:dvy" is a place where GD differs from play to play (his speed there, changed by dvy or not): all on / off combinations are the variants.
//   Each "t[+t ...]/a:b" is a knob: the events at these ticks moved together by a..b. The setting that clears in every variant is written (the middle of the widest run of the first knob).
"use strict";
const fs = require("fs"), R = require("path").join(__dirname, "..", "..") + "/", { GD, readGdlvl } = require(R + "tools/io.js"), [, , id, f, out, vs, ...ks] = process.argv;
const L = readGdlvl(R + "local/community/" + id + ".gdlvl").level, w = GD.playWorld(GD.makeWorld(L.objects, L.header)), j = JSON.parse(fs.readFileSync(f)), ev0 = (j.events || j).slice().sort((a, b) => a.tick - b.tick);
const V = vs.split(",").map(q => q.split(":").map(Number)), K = ks.map(k => { const [t, r] = k.split("/"), [a, b] = r.split(":").map(Number); return { t: t.split("+").map(Number), a, b }; });
const T = V[0][0], s0 = GD.cloneState(GD.run(w, ev0.filter(e => e.tick <= T), { asGame: true }).path[T]); let h0 = false; for (const e of ev0) if (e.tick < T && !e.p2) h0 = e.type === "press";
if (ev0.some(e => e.p2 && e.tick >= T)) console.log("warning: player 2's own presses are left out here; check the result with the full replay");
function go(ev, on) {
  const s = GD.cloneState(s0), m = new Map(); let h = h0; for (const e of ev) if (e.tick >= T && !e.p2) m.set(e.tick, [...(m.get(e.tick) || []), e]);
  for (let t = T; !s.dead && s.x < w.endX && t < T + 60000; t++) { V.forEach((v, i) => { if (v[0] === t && on >> i & 1) s.vy += v[1]; }); let p = false; for (const e of m.get(t) || []) { if (e.type === "press") p = h = true; else h = false; } GD.step(w, s, { press: p, held: h }); }
  return s.dead ? s.tick : Infinity;
}
const good = [], best = { min: 0 }, N = 1 << V.length; let order = [...Array(N).keys()].reverse();
(function rec(i, sh) {
  if (i < K.length) { for (let q = K[i].a; q <= K[i].b; q++) rec(i + 1, [...sh, q]); return; }
  const ev = ev0.map(e => { const k = K.findIndex(k => k.t.includes(e.tick)); return k < 0 || !sh[k] ? e : { ...e, tick: e.tick + sh[k] }; }); for (let q = 1; q < ev.length; q++) if (!ev[q].p2 && !ev[q - 1].p2 && ev[q].tick <= ev[q - 1].tick) return;
  let min = Infinity; for (const o of order) { const r = go(ev, o); min = Math.min(min, r); if (r < Infinity) { order = [o, ...order.filter(z => z !== o)]; break; } }
  if (min === Infinity) good.push({ sh, ev }); else if (min > best.min) { best.min = min; best.sh = sh; }
})(0, []);
if (!good.length) { console.log("none; furthest " + best.min + " with " + best.sh); process.exit(1); }
const mid = good.map(g => ({ g, n: good.filter(h => h.sh.every((v, i) => Math.abs(v - g.sh[i]) <= 1)).length })).sort((a, b) => b.n - a.n)[0];
fs.writeFileSync(out, JSON.stringify({ ...(j.events ? j : {}), events: mid.g.ev })); console.log(`${good.length} settings clear all ${N} variants; taken ${mid.g.sh} (${mid.n} neighbours) -> ${out}`);
