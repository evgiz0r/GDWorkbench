// node tools/sweepgrain.js <level.gdlvl | official:N> [--every 4,8,12,coarse] [--cap 6000] [--loose] [--keep <dir>] [--json out.json] [--name "Stereo Madness"] [--nofallback] [--grains] [--aim] [--passes]
//   (coarse = the coarse-to-fine search; --json: the solve per section -- the route cut at mode and speed portals, each
//   part's share of the search's state steps and its estimated seconds -- for the solving performance workboard,
//   tools/solveperf_page.html; one entry per grain; --grains: each section's coarsest grain that still clears it alone
//   (80, 40, 20, 12, 8, 4 ticks; 4 = every frame) from the route's state there; --nofallback: coarse only, no K8 / K4 after a failed coarse pass;
//   each section's `detail`: shares of its steps that died / merged / were cut by the caps, the work on lines that later ended, by
//   how they ended (wDead / wMerge / wCut: steps since the line split off, as a share of the section's steps), the share run in a later
//   pass (retry), ticks, the mean front, its real seconds and µs a step (lib/physics.js SWEEPSTATS *ByCol);
//   --keep: each grain's route as <dir>/sweep_<K>.json {events}, e.g. for tools/longhold.js --events;
//   --passes: each sweep the solve took, in order (its grain and cap, from which tick, how far it came, what it cost): a slow
//   solve is mostly passes that start over; PERF.md "Passes that start over")
//   -- how fine the solver's sweep needs to be: solveSweep with the button allowed to change every K ticks (K=4 is one
//   60 fps frame, the default), timed, with presses and whether the route clears. Evgeni (2026-11-29): "how grained do we
//   test the clicks in the solver ... what if we loosen it a bit in easier levels?" PERF.md "Sweep grain".
if (require.main === module) require("./heavy.js").claim();
const { GD, readGdlvl } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const file = process.argv[2]; if (!file) { console.log("usage: node tools/sweepgrain.js <level.gdlvl> [--every 4,8,12]"); process.exit(1); }
const Ks = arg("--every", "4,8,12").split(",").map(k => k === "coarse" ? k : Number(k)), cap = +arg("--cap", 6000);
const L = (() => {   // official:N = local/official_NN.json (main levels: local only, tools/setup.js)
  const m = /^official:(\d+)$/.exec(file);
  if (!m) return readGdlvl(file);
  const j = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "local", `official_${String(+m[1]).padStart(2, "0")}.json`), "utf8"));
  return { level: GD.parseLevel(j.level) };
})();
const JS = [];
const heldAt = (ev, t) => { let h = false; for (const e of ev) { if (e.tick >= t) break; h = e.type === "press"; } return h; };
// the route cut where the mode or the speed changes; each part with its steps (from SWEEPSTATS.byCol) and seconds
function sections(K, r, q, secs, w) {
  const B = GD.SWEEPSTATS.byCol, tot = GD.SWEEPSTATS.steps || 1, out = [];
  const path = q ? q.path : null, endCol = Math.ceil((path ? GD.progressX(path[path.length - 1]) : w.endX || B.length * 30) / 30);
  if (path) { let cur = null;
    for (let t = 0; t < path.length; t++) { const st = path[t], c = Math.floor(GD.progressX(st) / 30), k = st.mode + ":" + st.sp + (st.mini ? ":mini" : "") + (st.p2 ? ":dual" : "");
      if (!cur || cur.k !== k) { if (cur) cur.x1 = c; cur = { k, mode: st.mode, speed: st.sp, mini: !!st.mini, dual: !!st.p2, x0: c, t0: t }; out.push(cur); }
      cur.t1 = t; }
    if (cur) cur.x1 = endCol; }
  else out.push({ mode: "?", x0: 0, x1: endCol, t0: 0, t1: 0 });
  // parts under 3 blocks fold into the part before (a portal pair, a quick flip)
  for (let i = out.length - 1; i > 0; i--) if (out[i].x1 - out[i].x0 < 3) { out[i - 1].x1 = out[i].x1; out[i - 1].t1 = out[i].t1; out.splice(i, 1); }
  let restSteps = 0; for (let c = endCol; c < B.length; c++) restSteps += B[c] || 0;
  const F = GD.SWEEPSTATS.frontByCol || [];
  for (const p of out) { let n = 0, f = 0; for (let c = p.x0; c < p.x1; c++) { n += B[c] || 0; f = Math.max(f, F[c] || 0); } p.steps = n; p.peakFront = f; p.stepShare = +(n / tot).toFixed(3);
    // the next level: what became of those steps, the passes, the real time there and its cost per step
    const S = GD.SWEEPSTATS, sum = a => { let v = 0; if (a) for (let c = p.x0; c < p.x1; c++) v += a[c] || 0; return v; };
    if (S.deadByCol) { const dead = sum(S.deadByCol), merged = sum(S.mergeByCol), cut = sum(S.cutByCol), ticks = sum(S.ticksByCol), ms = sum(S.msByCol);
      p.detail = { dead: n ? +(dead / n).toFixed(3) : 0, merged: n ? +(merged / n).toFixed(3) : 0, cut: n ? +(cut / n).toFixed(3) : 0,
        wDead: n ? +(sum(S.wDeadByCol) / n).toFixed(3) : 0, wMerge: n ? +(sum(S.wMergeByCol) / n).toFixed(3) : 0, wCut: n ? +(sum(S.wCutByCol) / n).toFixed(3) : 0, retry: n ? +(sum(S.retryByCol) / n).toFixed(3) : 0,
        ticks, avgFront: ticks ? Math.round(n / 2 / ticks) : 0, secs: +(ms / 1000).toFixed(2), usPerStep: n ? +(ms * 1000 / n).toFixed(1) : 0, passes: S.pass || 1 }; }
    p.estSecs = +(secs * n / tot).toFixed(2); p.levelSecs = +((p.t1 - p.t0) / 240).toFixed(1); p.lenShare = 0; delete p.k; }
  const L = out.reduce((a, p) => a + (p.t1 - p.t0), 0) || 1; for (const p of out) p.lenShare = +((p.t1 - p.t0) / L).toFixed(3);
  // --grains: the coarsest grain that still clears each section alone, from the route's own state at its start to its end
  // (Evgeni 2026-11-29: "its good indication for ship wave section how low grained can you go"): a difficulty signal
  if (process.argv.includes("--grains") && path) for (const p of out) {
    const t0 = p.t0, st = path[t0], held = heldAt(r.events, t0), end = p.x1 * 30, tg = Date.now();
    p.grain = null;
    for (const K of [80, 40, 20, 12, 8, 4]) {
      const q = GD.solveSweep(w, { start: st, held, every: K, cap, flyCap: 0, goal: s2 => GD.progressX(s2) >= end, noTraps: true });
      if (q.ok) { p.grain = K; break; } }
    p.grainSecs = +((Date.now() - tg) / 1000).toFixed(1); }
  // steps by block in 10-block bins (the next level of detail)
  const bins = []; for (let c = 0; c < B.length; c += 10) { let n = 0; for (let j = c; j < c + 10; j++) n += B[j] || 0; bins.push(n); }
  return { every: K, used: r.every, ok: !!r.ok, secs: +secs.toFixed(1), steps: GD.SWEEPSTATS.steps, usPerStep: +(secs * 1e6 / tot).toFixed(1), presses: r.ok ? r.events.filter(e => e.type === "press").length : null,
    zones: r.zones ? r.zones.map(z => z.map(v => Math.round(v / 30))) : [], dieCol: r.ok ? null : r.dieAt && Math.round(GD.progressX(r.dieAt) / 30), beyondRoute: restSteps, sections: out, bins10: bins };
}
const PASSES = process.argv.includes("--passes");
for (const K of Ks) {
  if (PASSES) GD.SWEEPSTATS.passes = [];
  const tw = Date.now(), w = GD.makeWorld(L.level.objects, L.level.header), t0 = Date.now(); Object.assign(GD.SWEEPSTATS, { steps: 0, ticks: 0, maxFront: 0, byMode: {}, ticksByMode: {}, byCol: [], frontByCol: [], deadByCol: [], wDeadByCol: [], wMergeByCol: [], wCutByCol: [], mergeByCol: [], cutByCol: [], retryByCol: [], ticksByCol: [], msByCol: [], pass: 0 });
  const r = GD.solveSweep(w, Object.assign(K === "coarse" ? { coarse: true, cap } : { every: K, cap }, process.argv.includes("--loose") ? { loose: true } : {}, arg("--modek") ? { modeK: JSON.parse(arg("--modek")) } : {}, arg("--flycap") != null ? { flyCap: +arg("--flycap") } : {}, arg("--flymerge") ? { flyMerge: +arg("--flymerge") } : {}, process.argv.includes("--nofallback") ? { noFallback: true } : {}, process.argv.includes("--aim") ? { aim: arg("--aim") && !arg("--aim").startsWith("-") ? arg("--aim") : true } : {}));
  const s = (Date.now() - t0) / 1000, q = r.ok ? GD.run(w, r.events) : null;
  if (PASSES) for (const p of GD.SWEEPSTATS.passes) console.log(`  pass every ${p.every}${p.cap ? ", " + p.cap + " flyers" : ""}${p.loose ? ", loose" : ""}${p.skips ? ", skips allowed" : ""}${p.zones ? ", " + p.zones + " fine zone(s)" : ""}: from tick ${p.from}, ${p.ok ? "clears" : "to block " + p.diedAt + " (" + p.why + ")"}, ${p.steps} steps, ${(p.ms / 1000).toFixed(1)} s`);
  if (arg("--keep") && r.ok) { const fs = require("fs"), d = arg("--keep"); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(require("path").join(d, `sweep_${K}.json`), JSON.stringify({ events: r.events })); }
  if (arg("--json")) JS.push(sections(K, r, q, s, w));
  console.log(JSON.stringify({ every: K, used: r.every, zones: r.zones && r.zones.map(z => z.map(v => Math.round(v / 30))), secs: +s.toFixed(1), ok: !!r.ok, clears: !!(q && (q.done || (!q.dead && q.end && q.end.x >= w.endX))),
    world: +((t0 - tw) / 1000).toFixed(2), objects: L.level.objects.length, steps: GD.SWEEPSTATS.steps, usPerStep: +(s * 1e6 / Math.max(1, GD.SWEEPSTATS.steps)).toFixed(1), maxFront: GD.SWEEPSTATS.maxFront, byMode: Object.fromEntries(Object.entries(GD.SWEEPSTATS.byMode).map(([m, n]) => [m, { stepShare: +(n / GD.SWEEPSTATS.steps).toFixed(2), tickShare: +((GD.SWEEPSTATS.ticksByMode[m] || 0) / GD.SWEEPSTATS.ticks).toFixed(2) }])), presses: r.ok ? r.events.filter(e => e.type === "press").length : null, dieX: r.ok ? null : r.dieAt && Math.round(GD.progressX(r.dieAt) / 30), why: r.ok ? undefined : r.why, killer: r.ok || !r.killer ? undefined : { id: r.killer.id, x: r.killer.x, y: r.killer.y }, dieMode: r.ok || !r.dieAt ? undefined : r.dieAt.mode }));
}
if (arg("--json")) { const fs = require("fs"), name = arg("--name", require("path").basename(file).replace(/\.gdlvl$/, ""));
  const j = { id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, file, at: new Date().toISOString(), host: require("os").hostname(), runs: JS };
  fs.writeFileSync(arg("--json"), JSON.stringify(j)); console.log("-> " + arg("--json")); }
