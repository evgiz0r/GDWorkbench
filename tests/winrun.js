// node tests/winrun.js [--n 12] -- tools/winrun.js's windowed checks give what a full replay gives (slides left in
// several towers and Hellgate, blocker columns tried on them: route clears or not, slide gone or not).
"use strict";
require("../tools/heavy.js").claim();
const path = require("path");
const { GD, readGdlvl } = require("../tools/io.js");
const SL = require("../tools/slides.js"), WR = require("../tools/winrun.js");
const ROOT = path.join(__dirname, "..");
const N = +(process.argv[process.argv.indexOf("--n") + 1] || 0) || 12;
// (more than one level: a route mended or built better may leave no slide in one of them)
const LEVELS = ["gdlm_111_tower_5", "gdlm_105_random_tower", "gdlm_89_tower_of_faces", "gdlm_44_hellgate_full"];
let bad = 0, n = 0, tw = 0, tf = 0;
for (const lv of LEVELS) {
const R = readGdlvl(path.join(ROOT, `levels/${lv}.gdlvl`)), events = require(path.join(ROOT, `levels/${lv}.planned.json`)).events;
if (n >= N) break;
const B = WR.base(GD, R.level.objects, R.level.header, events);
if (!B.ok) { console.log(`FAIL: ${lv}: the route does not clear`); bad++; continue; }
const sl = SL.slides(GD, B.w, events, B.run.path, { paths: true });
for (const s of sl) {
  // columns along the slide's path: a 1-3 block stub at the slide's own height (some kill the route, some stop the slide)
  const step = Math.max(1, Math.floor(s.pts.length / 4));
  for (let i = 0; i < s.pts.length && n < N; i += step) {
    const [x, y] = s.pts[i], c = Math.floor(x / 30), r = Math.floor(y / 30);
    const add = [0, 1].map(k => ({ id: 1, x: c * 30 + 15, y: (r + k) * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} }));
    let t = Date.now();
    const w2 = WR.worldOf(GD, B, add), a = WR.route(GD, B, add, w2), b = WR.slide(GD, B, add, s, s.prefix, s.k0, w2);
    tw += Date.now() - t; t = Date.now();
    const full = GD.run(w2, events), fullOk = !!full.done && !full.dead;
    const p = GD.run(w2, s.prefix).path; let k = s.k0; const mode = B.run.path[s.k0].mode;
    while (k + 1 < p.length && !p[k + 1].dead && p[k + 1].mode === mode) k++;
    tf += Date.now() - t;
    const okR = a.ok === fullOk, okS = b.k === k;
    if (!okR || !okS) { bad++; console.log(`DIFF ${lv} at block ${c} row ${r}: route ${a.ok}/${fullOk} slide end ${b.k}/${k}`); }
    n++;
  }
}
}
console.log(`${n} edits: ${bad} differ; windowed ${tw} ms, full ${tf} ms`);
if (bad || !n) { console.log("FAIL"); process.exit(1); }
console.log("ok");
