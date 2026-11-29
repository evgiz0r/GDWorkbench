// node tools/playvs.js official:N [--from <list index>] [--to <list index>] [--mode ship] [--json out.json]
//   -- the user's own play (probe mod logs, playback 0) against our saved human route, per flying stretch (Evgeni 2026-11-29,
//   after playing Clutterfunk: compare his ship with the solver's). The attempts are `node tools/probe.js list` rows of that
//   level (--from / --to: their list indexes; default: every own attempt of the level from the last 2 hours). Per stretch of
//   the mode (default ship; cut where the route's mode changes), for him (all his attempts' ticks in it pooled) and for our
//   route (local/official_NN.json replayed): presses, presses a second, median / longest hold (ms), distance from the
//   corridor middle (mean, spread; lib/natural.js freeAt on the sim's walls at that x and y), floor / roof touches (ticks on a
//   block or the band), and his deaths in it (x and % of the level). Read-only. Positions: the probe's per-step node position,
//   game y = sim y + 90 (GEODE.md "The probe mod").
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js"); Object.assign(GD, require("../lib/natural.js"));
const P = require("./probe.js"), DS = require("./difficulty_solve.js");
const a = process.argv.slice(2), n = +String(a[0] || "").replace(/^official:/, "");
const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
if (!n) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
const MODE = opt("--mode", "ship"), TPS = 240;
const L = GD.parseLevel(DS.levelText(n)), w = GD.makeWorld(L.objects, L.header), name = require("./difficulty.js").RATED[n][0];
const boxes = w.items.filter(b => b.kind === "solid" || b.kind === "hazard" || b.kind === "slope");
// our route and its stretches
const route = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "local", `official_${String(n).padStart(2, "0")}.json`), "utf8")).solution.events;
const rr = GD.run(w, route, { path: true }), RP = rr.path;
const stretches = [];
for (let t = 0; t < RP.length; t++) { if (RP[t].mode !== MODE) continue; const a0 = t; while (t < RP.length && RP[t].mode === MODE) t++;
  stretches.push({ x0: RP[a0].x, x1: RP[t - 1].x, t0: a0, t1: t }); }
const endX = w.endX || RP[RP.length - 1].x;
// the user's attempts
const files = P.files(P.defaultDir()), safe = name.replace(/[^A-Za-z0-9]/g, "_");
const mine = files.map((f, i) => ({ f, i })).filter(x => path.basename(x.f).includes("_" + safe + "_"));
const lo = opt("--from") != null ? +opt("--from") : null, hi = opt("--to") != null ? +opt("--to") : null;
const since = Date.now() - 2 * 3600e3;
const atts = mine.filter(x => (lo == null || x.i >= lo) && (hi == null || x.i <= hi)).map(x => ({ ...x, lines: fs.readFileSync(x.f, "utf8").trim().split(/\r?\n/).map(l => JSON.parse(l)) }))
  .filter(x => x.lines[0] && x.lines[0].playback === 0 && (lo != null || x.lines[0].wall_ms > since));
const mid = (x, y, s) => { const [l, h] = GD.flyFree ? (() => { const q = { x, y, mode: MODE, floorY: s.floorY, ceilY: s.ceilY }; return GD.flyFree(w, q, x); })() : [0, 300]; return { d: y - (l + h) / 2, room: h - l }; };
const stats = (presses, holds, ds, touch, secs) => {
  const med = v => { if (!v.length) return null; const b = v.slice().sort((p, q) => p - q); return b[Math.floor(b.length / 2)]; };
  const mean = ds.length ? ds.reduce((m, v) => m + v, 0) / ds.length : null, sd = ds.length ? Math.sqrt(ds.reduce((m, v) => m + (v - mean) ** 2, 0) / ds.length) : null;
  const absMean = ds.length ? ds.reduce((m, v) => m + Math.abs(v), 0) / ds.length : null;
  return { presses, pps: secs ? +(presses / secs).toFixed(2) : null, holdMedMs: med(holds), holdMaxMs: holds.length ? Math.max(...holds) : null,
    offMid: absMean != null ? +absMean.toFixed(1) : null, offMidSd: sd != null ? +sd.toFixed(1) : null, touchShare: ds.length ? +(touch / ds.length).toFixed(2) : null, secs: +secs.toFixed(1) };
};
const out = [];
stretches.forEach((S, k) => {
  // ours
  const evs = route.filter(e => e.tick >= S.t0 && e.tick < S.t1), holds = [];
  for (const e of evs) if (e.type === "press") { const r = route.find(q => q.type === "release" && q.tick > e.tick); if (r) holds.push(Math.round((r.tick - e.tick) * 1000 / TPS)); }
  const ds = [], band = RP[S.t0]; let touch = 0;
  for (let t = S.t0; t < S.t1; t += 4) { const s = RP[t]; ds.push(mid(s.x, s.y, s).d); if (s.grounded) touch++; }
  const ours = stats(evs.filter(e => e.type === "press").length, holds, ds, touch, (S.t1 - S.t0) / TPS);
  // his: every attempt's ticks inside the stretch
  let hp = 0, hh = [], hd = [], ht = 0, hsecs = 0, deaths = [], tries = 0, through = 0;
  for (const A of atts) {
    const T = A.lines.filter(l => l.t === "tick"), B = A.lines.filter(l => l.t === "btn"), D = A.lines.find(l => l.t === "death");
    const inS = T.filter(t => t.p[3] === MODE && t.p[8] >= S.x0 - 60 && t.p[8] <= S.x1 + 60); if (inS.length < 24) continue;
    tries++; if (inS[inS.length - 1].p[8] >= S.x1 - 30) through++;
    const n0 = inS[0].n, n1 = inS[inS.length - 1].n; hsecs += (n1 - n0) / TPS;
    for (const b of B) if (b.down && b.n >= n0 && b.n <= n1) { hp++; const r = B.find(q => !q.down && q.n > b.n); if (r) hh.push(Math.round((r.n - b.n) * 1000 / TPS)); }
    for (let i = 0; i < inS.length; i += 4) { const t = inS[i], x = t.p[8], y = t.p[9] - 90; hd.push(mid(x, y, band).d); if (t.p[5]) ht++; }
    if (D && D.x >= S.x0 - 60 && D.x <= S.x1 + 60) deaths.push({ x: Math.round(D.x), pct: +(100 * D.x / endX).toFixed(1) });
  }
  const his = Object.assign(stats(hp, hh, hd, ht, hsecs), { attempts: tries, through, deaths });
  out.push({ stretch: k + 1, blocks: [+(S.x0 / 30).toFixed(0), +(S.x1 / 30).toFixed(0)], ours, his });
});
console.log(`${name} (official ${n}), ${MODE} stretches: ${atts.length} own attempts (list ${atts.length ? atts[0].i + "-" + atts[atts.length - 1].i : "-"}) vs our human route`);
for (const r of out) {
  console.log(`\n#${r.stretch} blocks ${r.blocks[0]}-${r.blocks[1]}  his attempts in it ${r.his.attempts}, through ${r.his.through}, deaths ${r.his.deaths.length}${r.his.deaths.length ? " (" + r.his.deaths.map(d => d.pct + "%").join(", ") + ")" : ""}`);
  const row = (k, s) => `  ${k.padEnd(5)} presses ${String(s.presses).padStart(3)}  ${String(s.pps).padStart(5)}/s  hold med ${String(s.holdMedMs).padStart(4)} ms max ${String(s.holdMaxMs).padStart(5)} ms  off middle ${String(s.offMid).padStart(5)} (sd ${s.offMidSd})  touching ${s.touchShare}  (${s.secs} s)`;
  console.log(row("ours", r.ours)); console.log(row("his", r.his));
}
const jo = opt("--json"); if (jo) fs.writeFileSync(jo, JSON.stringify(out, null, 1));
