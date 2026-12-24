#!/usr/bin/env node
"use strict";
// tools/field/calm.js -- a flown crossing's planned holds moved a little at a time until an unsteady hand (lib/flyhand.js) gets through it more often; the run must
// still clear to the end. Writes the plan only when it got calmer.
//   node tools/field/calm.js <crossing> [--secs 80] [--plan specs/field/plan.json] [--out f] [--seed 1]
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), P = require("./play.js"), H = require("../../lib/flyhand.js"), { GD, RU, WAY, TK } = P;
const a = process.argv.slice(2), arg = (n, d) => { const i = a.indexOf("--" + n); return i < 0 ? d : a[i + 1]; }, k = +a[0], file = arg("plan", "specs/field/plan.json"), pl = JSON.parse(fs.readFileSync(file)), c = WAY[k];
const W = P.world(pl.maps, pl.guards), w = GD.playWorld(GD.makeWorld(W.objs, W.header)), A = TK(c.from), Z = TK(c.to), END = TK(WAY[WAY.length - 1].to + 5.5) - 4;
let sd = +arg("seed", 1); const rnd = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lives = ev => { const q = RU.play(GD, W.objs, W.header, ev, Math.min(END, Z + 330)); return !q.dead; };
const rate = (ev, n) => { const run = GD.run(w, ev, { until: Z + 260 }); let v = 0, m = 0; for (const s of [7, 91]) { const r = H.rate(GD, w, run, { events: ev, mode: c.mode, a: A + 30, b: Z - 10, trials: n, every: 40, seed: s }); v += r.mean / 2; m += r.worst / 2; } return v + 0.15 * m; };
const e8 = (ev, i) => ev[i].tick - ev[i - 1].tick < Math.min(8, pl.events[i].tick - pl.events[i - 1].tick);
const idx = pl.events.map((e, i) => i).filter(i => pl.events[i].tick >= A && pl.events[i].tick < Z), first = rate(pl.events, 10), t0 = Date.now(), secs = +arg("secs", 80); let best = pl.events, bv = first, n = 0;
while (Date.now() - t0 < secs * 1000 && bv > 0.03) { n++; const ev = best.map(e => ({ ...e })), wide = rnd() < 0.3 ? 24 : 8, m = 1 + Math.floor(rnd() * 3); for (let j = 0; j < m; j++) { const i = idx[Math.floor(rnd() * idx.length)], d = Math.round((rnd() * 2 - 1) * wide); ev[i].tick += d; if (rnd() < 0.4 && i + 1 <= idx[idx.length - 1]) ev[i + 1].tick += d; }
  if (idx.some(i => i && e8(ev, i))) continue; if (!lives(ev)) continue; const v = rate(ev, 10); if (v < bv) { best = ev; bv = v; } }
const q = RU.play(GD, W.objs, W.header, best, END); console.log(`${c.name}: ${n} tries, an unsteady hand ${first.toFixed(2)} -> ${bv.toFixed(2)}, ${q.dead ? "the run DIES later: " + q.dead : "clears"}`);
if (!q.dead && bv < first) fs.writeFileSync(arg("out", file), JSON.stringify({ ...pl, events: best }));
