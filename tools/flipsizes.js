// node tools/flipsizes.js gen [ball spider ...] [--seeds 12] [--tiers easy,normal,hard] [--cols 80]
//      node tools/flipsizes.js <level.gdlvl> [...]
//   -> how big each ball / spider MOVE is (Evgeni 2026-11-30: "is length of motion rewarded too much now in spider ball so we
//      dont almost get small movements?"): every gravity flip's travel, from the surface it leaves to the one it lands on, in
//      rows (30 units), along the planned presses replayed in the real physics (gen: lib/planreplay.js) or a level's saved
//      route. Prints the share of SHORT (< 2.5 rows), MID (2.5-4.5) and LONG (4.5+) moves and the median, against the official
//      levels' leg size (knowledge/move_study.json ampMed: ball p10 1.2 / median 2.3 / p90 5 rows; spider 1.9 / 4.1 / 6.1).
//   Exported: movesOf(path rows[]) -> [rows], mix(sizes) -> {n, short, mid, long, median}; gencheck flag "flipmix".
"use strict";
const ROW = 30;

// one move = a monotonic run of the path between two rests (a run of flat ticks / columns), its size the height it covers
function movesOf(ys, o = {}) {
  const flat = o.flat ?? 0.05, minRest = o.minRest ?? 2, out = [];
  let start = null, last = ys[0], restN = 0, dir = 0;
  for (let i = 1; i < ys.length; i++) {
    const d = ys[i] - ys[i - 1];
    if (Math.abs(d) <= flat) { if (++restN >= minRest && start != null) { out.push(Math.abs(last - start)); start = null; dir = 0; } continue; }
    restN = 0; const s = Math.sign(d);
    if (start == null) { start = ys[i - 1]; dir = s; }
    else if (s !== dir) { out.push(Math.abs(ys[i - 1] - start)); start = ys[i - 1]; dir = s; }
    last = ys[i];
  }
  if (start != null) out.push(Math.abs(last - start));
  return out.filter(h => h >= 0.5);
}
function mix(sz) {
  const s = sz.slice().sort((a, b) => a - b), n = s.length, f = p => n ? +(s.filter(p).length / n).toFixed(2) : 0;
  return { n, short: f(h => h < 2.5), mid: f(h => h >= 2.5 && h < 4.5), long: f(h => h >= 4.5), median: n ? +s[Math.floor(n / 2)].toFixed(1) : 0 };
}
const REF = { ball: { p10: 1.21, med: 2.3, p90: 5 }, spider: { p10: 1.86, med: 4.1, p90: 6.08 } };
module.exports = { movesOf, mix, REF };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const { GD } = require("./io.js");
  if (a[0] === "gen") {
    const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js");
    const KEY = { ball: "ball", spider: "my-mwz7nxue" };
    const types = a.slice(1).filter(x => !x.startsWith("--") && !/^\d|,/.test(x)); if (!types.length) types.push("ball", "spider");
    const seeds = +opt("--seeds", 12), tiers = opt("--tiers", "easy,normal,hard").split(","), cols = +opt("--cols", 80);
    for (const t of types) { const all = [];
      for (const tier of tiers) { const sz = [];
        for (let sd = 1; sd <= seeds; sd++) { let z; try { z = SG.make(KEY[t] || t, { cols, seed: sd, tier, window: false }); } catch (e) { continue; }
          if (!z) continue; const r = PR.replay(z, { GD, SJ }); if (!r.path || !r.path.length) continue;
          sz.push(...movesOf(r.path.map(p => p[1]), { flat: 0.02, minRest: 1 })); }
        all.push(...sz); console.log(`${t} ${tier}: ${JSON.stringify(mix(sz))}`); }
      const m = mix(all), R = REF[t];
      console.log(`${t} all: ${JSON.stringify(m)}${R ? `  (official legs: p10 ${R.p10}, median ${R.med}, p90 ${R.p90} rows)` : ""}`);
    }
  } else {
    const { readGdlvl } = require("./io.js"), GR = require("./gravrepeat.js");
    for (const f of a.filter(x => x.endsWith(".gdlvl"))) {
      const L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header);
      let ev = null; try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; } catch (e) {}
      if (!ev) { try { global.window = global.window || {}; if (!window.GD_LEVELS) require("../viewer/levels.js"); const e = (window.GD_LEVELS || []).find(l => l.file && f.replace(/\\/g, "/").endsWith(l.file)); if (e && e.solution) ev = e.solution.events; } catch (e) {} }
      if (!ev) ev = GR.routeOf(f);
      if (!ev) { console.log(`${f}: no route`); continue; }
      const P = GD.run(w, ev).path, by = {};
      let cur = null; const flush = () => { if (cur && cur.ys.length > 30) (by[cur.mode] = by[cur.mode] || []).push(...movesOf(cur.ys)); cur = null; };
      for (const s of P) { if (!s) continue; if (!cur || cur.mode !== s.mode) { flush(); cur = { mode: s.mode, ys: [] }; } cur.ys.push(s.y / ROW); }
      flush();
      const line = ["ball", "spider"].filter(m => by[m]).map(m => `${m} ${JSON.stringify(mix(by[m]))}`).join("  ");
      console.log(`${f.split("/").pop()}: ${line || "no ball / spider"}`);
    }
  }
}
