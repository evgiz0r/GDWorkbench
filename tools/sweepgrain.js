// node tools/sweepgrain.js <level.gdlvl | official:N> [--every 4,8,12,coarse] [--cap 6000] [--loose] [--keep <dir>]   (coarse = the coarse-to-fine search;
//   --keep: each grain's route as <dir>/sweep_<K>.json {events}, e.g. for tools/longhold.js --events)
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
for (const K of Ks) {
  const tw = Date.now(), w = GD.makeWorld(L.level.objects, L.level.header), t0 = Date.now(); Object.assign(GD.SWEEPSTATS, { steps: 0, ticks: 0, maxFront: 0, byMode: {}, ticksByMode: {} });
  const r = GD.solveSweep(w, Object.assign(K === "coarse" ? { coarse: true, cap } : { every: K, cap }, process.argv.includes("--loose") ? { loose: true } : {}, arg("--modek") ? { modeK: JSON.parse(arg("--modek")) } : {}, arg("--flycap") != null ? { flyCap: +arg("--flycap") } : {}, arg("--flymerge") ? { flyMerge: +arg("--flymerge") } : {}));
  const s = (Date.now() - t0) / 1000, q = r.ok ? GD.run(w, r.events) : null;
  if (arg("--keep") && r.ok) { const fs = require("fs"), d = arg("--keep"); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(require("path").join(d, `sweep_${K}.json`), JSON.stringify({ events: r.events })); }
  console.log(JSON.stringify({ every: K, used: r.every, zones: r.zones && r.zones.map(z => z.map(v => Math.round(v / 30))), secs: +s.toFixed(1), ok: !!r.ok, clears: !!(q && (q.done || (!q.dead && q.end && q.end.x >= w.endX))),
    world: +((t0 - tw) / 1000).toFixed(2), objects: L.level.objects.length, steps: GD.SWEEPSTATS.steps, usPerStep: +(s * 1e6 / Math.max(1, GD.SWEEPSTATS.steps)).toFixed(1), maxFront: GD.SWEEPSTATS.maxFront, byMode: Object.fromEntries(Object.entries(GD.SWEEPSTATS.byMode).map(([m, n]) => [m, { stepShare: +(n / GD.SWEEPSTATS.steps).toFixed(2), tickShare: +((GD.SWEEPSTATS.ticksByMode[m] || 0) / GD.SWEEPSTATS.ticks).toFixed(2) }])), presses: r.ok ? r.events.filter(e => e.type === "press").length : null, dieX: r.ok ? null : r.dieAt && Math.round(GD.progressX(r.dieAt) / 30) }));
}
