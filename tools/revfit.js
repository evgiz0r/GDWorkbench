// node tools/revfit.js <levels.local.js> [--k 1,1.25,1.5,1.75,2,2.5] [--grav 0,0.01,0.02] [--only 4,6] [--stream f.jsonl] [--write]
// node tools/revfit.js --from local/revfit/a.jsonl,local/revfit/b.jsonl [--write]   -- the grid from rows streamed before
//   (run --only parts in parallel with their own --stream, then join them; Deadlocked alone takes ~30+ min in the cloud)
//   REVERSE PLAY IS HARDER (Evgeni 2026-12-02: "every reverse gameplay is slightly harder than normal. for example in dry out
//   or cant let go, those are the hardest section for players ... in cant let go its the first time we have decent timings
//   and its in reverse"). Fits difficulty v2's REV_K (lib/difficulty.js: an upside-down cube / robot press reads REV_K times
//   narrower and slips REV_K times likelier) together with GRAV_PEN on the main levels:
//   - per level: v2 from today's human route (the same items as tools/mainhard.js), each weight set scored again;
//   - Spearman against his ranking (x2), the stars and his attempts (local/difficulty/user_stats.json when there);
//   - his step-ups (Stereo < Dry Out < Cant Let Go < Clutterfunk < Clubstep) must hold;
//   - his anchor: the HARDEST 5 s stretch of Dry Out and of Cant Let Go lies in their reverse play (share of its cost made
//     upside down), and how much of each level's cost is reverse.
//   Reads the levels from a viewer levels.local.js (window.GD_LEVELS_LOCAL; RobTop's levels never come from git); in the
//   cloud build one from local/official_NN.json. Each level streams to local/revfit/levels.jsonl as it is measured (peekable).
//   --write: knowledge/mains/reverse.json (numbers only: per main its reverse presses, reverse share of v2 before / after,
//   the hardest stretch and whether it is reverse) and the fit table. ~15 s a level (the v2 items), then seconds for the grid.
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js");
const DF = require("../lib/difficulty.js");
const MH = require("./mainhard.js");
const ROOT = path.join(__dirname, ".."), TPS = 240, FLY = /^(ship|wave|ufo|swing)$/;
const REV_FREE = new Set(["ball", "spider", "swing"]);
const STARS = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11, 12: 12, 13: 10, 14: 14, 15: 12, 16: 12, 17: 10, 18: 14, 19: 10, 20: 15, 21: 12, 22: 10 };
const STEPS = [1, 4, 6, 11, 14], ANCHORS = [4, 6];

// one level, measured once: world, path, actions, flight room; reverse spans (upside down outside the click-flip modes)
function prepare(levelStr, events) {
  const L = GD.parseLevel(levelStr), w = GD.makeWorld(L.objects, L.header);
  const d = DF.difficulty(w, { events: events.slice().sort((p, q) => p.tick - q.tick) }, { raw: true, route: false });
  const pth = GD.run(w, d.events).path, fly = DF.flyRoom(w, pth);
  const rev = pth.map(s => !!(s && s.grav < 0 && !REV_FREE.has(s.mode)));
  // the reverse stretches as world-x spans (a property of the level, not the route: tools/difficulty_fit_v2.js marks the cached
  // presses by them)
  const revX = []; let x0 = null;
  for (let t = 0; t <= pth.length; t++) { const on = t < pth.length && rev[t];
    if (on && x0 == null) x0 = GD.progressX(pth[t]); else if (!on && x0 != null) { revX.push([Math.round(x0), Math.round(GD.progressX(pth[t - 1]))]); x0 = null; } }
  return { w, pth, acts: d.actions, fly, rev, revX, seconds: pth.length / TPS };
}
// score with weights v2 -> {score, items, revCost, hard: [{from,to,cost,revShare}]}
function scoreWith(P, v2) {
  const v = DF.scoreV2(P.w, P.pth, P.acts, P.fly, { v2 });
  const items = [];
  for (const a of P.acts) if (a.v2) items.push({ t: a.tick / TPS, cost: a.v2, mode: a.mode, ms: FLY.test(a.mode) ? null : a.ms,
    press: a.type !== "release" && a.routeBug !== "double", rev: !!P.rev[Math.min(a.tick, P.rev.length - 1)] });
  for (const f of v.fly || []) if (f.v2) { const t = f.t + 0.5; items.push({ t, cost: f.v2, mode: f.mode, room: f.slack, fly: Math.min(1, (f.n || 60) / 60), rev: !!P.rev[Math.min(Math.round(t * TPS), P.rev.length - 1)] }); }
  items.sort((x, y) => x.t - y.t);
  const total = items.reduce((s, i) => s + i.cost, 0), revCost = items.filter(i => i.rev).reduce((s, i) => s + i.cost, 0);
  const hard = MH.hardest(items, P.seconds, total, () => null, 5, 2).map(h => {
    const it = items.filter(i => i.t >= h.from && i.t < h.to), c = it.reduce((s, i) => s + i.cost, 0);
    return { from: h.from, to: h.to, modes: h.modes, presses: h.presses, tightestMs: h.tightestMs, cost: h.cost, share: h.share,
      revShare: c ? +(it.filter(i => i.rev).reduce((s, i) => s + i.cost, 0) / c).toFixed(2) : 0 }; });
  return { score: v.score, revShare: total ? revCost / total : 0, hard };
}
function ranks(v) { const ix = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = new Array(v.length);
  for (let i = 0; i < ix.length;) { let j = i; while (j + 1 < ix.length && ix[j + 1][0] === ix[i][0]) j++; for (let k = i; k <= j; k++) r[ix[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; }
function spearman(a, b) { const k = a.map((x, i) => i).filter(i => a[i] != null && b[i] != null), ra = ranks(k.map(i => a[i])), rb = ranks(k.map(i => b[i]));
  const ma = ra.reduce((s, x) => s + x, 0) / ra.length, mb = rb.reduce((s, x) => s + x, 0) / rb.length;
  let n = 0, da = 0, db = 0; for (let i = 0; i < ra.length; i++) { n += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; } return n / Math.sqrt(da * db); }

function main() {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
  const KS = opt("k", "1,1.25,1.5,1.75,2,2.5").split(",").map(Number), GS = opt("grav", "0,0.01,0.02").split(",").map(Number);
  const only = opt("only") ? opt("only").split(",").map(Number) : null;
  const rank = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "difficulty_rank_user.json"), "utf8")).rank;
  const usf = path.join(ROOT, "local", "difficulty", "user_stats.json"), us = fs.existsSync(usf) ? JSON.parse(fs.readFileSync(usf, "utf8")) : {};
  const outDir = path.join(ROOT, "local", "revfit"); fs.mkdirSync(outDir, { recursive: true });
  const stream = path.join(outDir, opt("stream", "levels.jsonl")); if (!a.includes("--from")) fs.writeFileSync(stream, "");
  const Ls = [];
  // --from a.jsonl,b.jsonl: no measuring, the grid from rows streamed before (levels measured in parallel runs)
  if (a.includes("--from")) for (const f of opt("from").split(",")) for (const l of fs.readFileSync(f, "utf8").split("\n")) { if (!l.trim()) continue;
    const row = JSON.parse(l); if (!row.grid || Ls.some(L => L.n === row.n)) continue;
    Ls.push({ n: row.n, name: row.name, rank: rank[row.n], stars: STARS[row.n], att: us[row.n] ? us[row.n].attempts : null, row }); }
  else
  { if (!a.includes("--from")) { global.window = global; require(path.resolve(a[0])); }
  for (const e of (global.GD_LEVELS_LOCAL || [])) {
    const m = /^official (\d+): ([^(]+)$/.exec(e.name); if (!m) continue;
    const n = +m[1]; if (only && !only.includes(n)) continue;
    // a route marked not ok only for a missed coin still clears the level (Stereo Madness, 2026-11-30)
    if (!e.solution || !e.solution.events || !(e.solution.ok || /coin/.test(e.solution.why || ""))) { console.log(n, "no clearing route"); continue; }
    const t0 = Date.now(), P = prepare(e.level, e.solution.events);
    const L = { n, name: m[2].trim(), P, rank: rank[n], stars: STARS[n], att: us[n] ? us[n].attempts : null,
      revPresses: P.acts.filter(x => !FLY.test(x.mode) && !REV_FREE.has(x.mode) && P.rev[Math.min(x.tick, P.rev.length - 1)]).length };
    Ls.push(L);
    const b = scoreWith(P, { REV_K: 1 }), r = scoreWith(P, {});
    const row = { n, name: L.name, revPresses: L.revPresses, revX: P.revX, before: +b.score.toFixed(3), after: +r.score.toFixed(3),
      revShareBefore: +b.revShare.toFixed(2), revShareAfter: +r.revShare.toFixed(2), hardBefore: b.hard[0], hardAfter: r.hard[0], secs: (Date.now() - t0) / 1000 };
    row.grid = {}; for (const REV_K of KS) for (const GRAV_PEN of GS) { const q = scoreWith(P, { REV_K, GRAV_PEN });
      row.grid[REV_K + "/" + GRAV_PEN] = { s: +q.score.toFixed(4), hardRev: q.hard[0] ? q.hard[0].revShare : 0 }; }
    L.row = row; fs.appendFileSync(stream, JSON.stringify(row) + "\n");
    console.log(`${String(n).padStart(2)} ${L.name.padEnd(24)} rev presses ${String(L.revPresses).padStart(3)}  v2 ${row.before} -> ${row.after}  reverse share ${Math.round(row.revShareBefore * 100)}% -> ${Math.round(row.revShareAfter * 100)}%  hardest ${row.hardAfter ? `${row.hardAfter.from}-${row.hardAfter.to} s ${row.hardAfter.modes.join("/")} (${Math.round(row.hardAfter.revShare * 100)}% reverse)` : "-"}  ${row.secs} s`);
  }
  }
  Ls.sort((x, y) => x.n - y.n);
  const grid = [];
  for (const REV_K of KS) for (const GRAV_PEN of GS) {
    const res = Ls.map(L => L.row.grid[REV_K + "/" + GRAV_PEN]); if (res.some(r => !r)) continue;
    const s = res.map(r => r.s);
    const rr = spearman(s, Ls.map(L => L.rank)), rs = spearman(s, Ls.map(L => L.stars)), ra = spearman(s, Ls.map(L => L.att));
    const sc = n => s[Ls.findIndex(L => L.n === n)];
    const steps = STEPS.every((n, i) => i === 0 || !(sc(STEPS[i - 1]) >= sc(n)));
    const anchors = ANCHORS.map(n => { const i = Ls.findIndex(L => L.n === n); return i < 0 ? null : res[i].hardRev; });
    grid.push({ REV_K, GRAV_PEN, rank: +rr.toFixed(3), stars: +rs.toFixed(3), att: isNaN(ra) ? null : +ra.toFixed(3),
      obj: +((2 * rr + rs + (isNaN(ra) ? rs : ra)) / 4).toFixed(3), steps, anchors });
  }
  console.log("\nREV_K x GRAV_PEN: Spearman rank / stars / attempts -> objective; step-ups; reverse share of the hardest 5 s in Dry Out, Cant Let Go");
  for (const g of grid) console.log(`  REV_K ${String(g.REV_K).padEnd(5)} GRAV ${String(g.GRAV_PEN).padEnd(5)} ${g.rank} / ${g.stars} / ${g.att} -> ${g.obj}  steps ${g.steps ? "hold" : "BROKEN"}  anchors ${g.anchors.map(x => x == null ? "-" : Math.round(x * 100) + "%").join(", ")}`);
  if (a.includes("--write")) {
    const V = DF.DIFF_V2, f = path.join(ROOT, "knowledge", "mains", "reverse.json");
    fs.writeFileSync(f, JSON.stringify({ note: "tools/revfit.js: numbers only. Reverse play = upside down outside ball / spider / swing; v2 before = REV_K 1, after = lib/difficulty.js's REV_K.",
      at: new Date().toISOString(), weights: { REV_K: V.REV_K, GRAV_PEN: V.GRAV_PEN }, grid, levels: Object.fromEntries(Ls.map(L => { const { grid: g, hardBefore, hardAfter, ...r } = L.row, k = (x) => g && g[x + "/" + V.GRAV_PEN];
        // before / after at the library's weights (REV_K 1 vs lib REV_K), from the level's own grid
        if (k(1)) { r.before = k(1).s; r.hardRevBefore = k(1).hardRev; } if (k(V.REV_K)) { r.after = k(V.REV_K).s; r.hardRevAfter = k(V.REV_K).hardRev; }
        r.hardest = hardAfter; return [L.n, r]; })) }, null, 1));
    console.log("wrote " + path.relative(ROOT, f));
  }
}
if (require.main === module) main();
module.exports = { prepare, scoreWith };
