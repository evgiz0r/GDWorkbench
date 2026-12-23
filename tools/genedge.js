#!/usr/bin/env node
// node tools/genedge.js [type ...] [--tiers normal,hard] [--seeds 4] [--cols 60] [--margin 3] [--opts '{"centre":false}']
//   -> each generated piece's planned inputs (press AND release) with their STRICT windows (tools/edgecentre.js: every other
//      input fixed, the piece still clears): how many sit under --margin ticks from a strict edge that can't be centred
//      (window < 2 * margin + 1), and the tightest. Streams local/genedge/results.jsonl, one line per piece.
//
// Why (g182, Hellgate 1:34 v14 GD run 2026-12-20): the smooth ship s10 at 66.5-72.2 s had 9 inputs with 0-1 tick strict
// windows, and GD is often a tick or two off the sim inside a window. A generator's piece should leave every planned input
// room for that: >= 3 ticks either side. This is the generator-side check; edgecentre.js is the route-side one.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const EC = require("./edgecentre.js");

function measure(GD, SJ, PR, z, o = {}) {
  const r = PR.replay(z, { GD, SJ }, { raw: true }); if (!r.ok) return { ok: false, why: r.why, dieCol: r.dieCol };
  const M = o.margin ?? 3, W = EC.strictWindows(GD, r.world, r.events, { range: o.range || 12 });
  const span = q => q.hi - q.lo, tight = W.filter(q => !q.capLo && !q.capHi && span(q) < 2 * M), mins = W.map(span);
  const open = W.filter(q => !q.capLo && !q.capHi), under = k => open.filter(q => span(q) < 2 * k).length;
  return { ok: true, inputs: W.length, tight: tight.length, under1: under(1), under2: under(2), minSpan: mins.length ? Math.min(...mins) : null,
    tightAt: tight.slice(0, 8).map(q => ({ i: q.i, type: q.type, lo: q.lo, hi: q.hi })) };
}
module.exports = { measure };

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
  const flag = new Set(["tiers", "seeds", "cols", "margin", "seed0", "opts"]);
  const types = a.filter((x, i) => !x.startsWith("--") && !(i > 0 && a[i - 1].startsWith("--") && flag.has(a[i - 1].slice(2))));
  const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), { GD } = require("./io.js");
  const OUT = path.join(__dirname, "..", "local", "genedge"); fs.mkdirSync(OUT, { recursive: true });
  const jf = path.join(OUT, "results.jsonl"), seeds = +arg("seeds", 4), s0 = +arg("seed0", 1), M = +arg("margin", 3);
  let n = 0, bad = 0, tot = 0, tt = 0, u1 = 0, u2 = 0;
  for (const tier of arg("tiers", "normal,hard").split(",")) for (const type of (types.length ? types : ["smoothship"])) for (let sd = s0; sd < s0 + seeds; sd++) {
    const t0 = Date.now(), l = console.log; let z; console.log = () => {}; try { z = SG.make(type, Object.assign({ seed: sd, cols: +arg("cols", 60), tier }, JSON.parse(arg("opts", "{}")))); } catch (e) { z = null; } finally { console.log = l; }
    if (!z || !z.map) { console.log(`${type} ${tier} ${sd}: no piece`); continue; }
    const m = measure(GD, SJ, PR, z, { margin: M }); n++; if (m.ok) { tot += m.inputs; tt += m.tight; u1 += m.under1; u2 += m.under2; if (m.tight) bad++; }
    const row = Object.assign({ type, tier, seed: sd, ms: Date.now() - t0 }, m); fs.appendFileSync(jf, JSON.stringify(row) + "\n");
    console.log(`${type} ${tier} ${sd}: ${m.ok ? `${m.inputs} inputs, strict window under 2 / 4 / ${2 * M} ticks: ${m.under1} / ${m.under2} / ${m.tight}, min ${m.minSpan}` : "DIES " + m.why}  ${Date.now() - t0} ms   [${n} done, ${bad} with tight inputs, under 2 / 4 / ${2 * M} ticks: ${u1} / ${u2} / ${tt} of ${tot} inputs]`);
  }
}
