// node tools/orbskip.js [n ...] [--route raw|human] [--level file.gdlvl]  -- orbs a saved route goes past without taking.
// Evgeni (2026-11-28, Electroman's hardest jump): "the path in electroman skips an orb ... its not 83ms window" -- a route that
// flies past an orb the level put there and makes up for it with a tight jump is probably not the intended path (DIFFICULTY.md
// "Too tight for the level"). Per orb: TOUCHED (the player's box met it and it was not used: a press would have fired it) or
// NEAR (passed within 45 units, never touched), with the block, mode and the window of the nearest press. Replays only.
// Also: busy flying stretches (presses a second in ship / UFO / wave / swing above the tier's limit; Evgeni on ToE's ship:
// "doesnt really need 11 inputs, its too pro for that").
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, "..");
const tag = n => String(n).padStart(2, "0");
const ORBS = new Set(["orb"]);
// flying presses a second a tier may ask for at most (the mains' human routes: Easy-Harder ship ~1.5/s, Insane ~2.5, Demon ~4)
const FLY_CPS = { Easy: 2, Normal: 2, Hard: 2.5, Harder: 2.5, Insane: 3, Demon: 4.5 };

function check(w, events, face) {
  const q = GD.run(w, events), P = q.path, used = new Set(), out = [];
  for (const s of P) for (const i of s.used || []) used.add(i);
  const orbs = w.items.filter(b => b.kind === "orb");
  // two orbs drawn as one (Fingerdash: a toggle orb inside a dash orb): the press takes one of them, the other is not passed by
  const taken = orbs.filter(b => used.has(b.i)), twin = b => taken.some(u => Math.hypot(u.x0 + u.x1 - b.x0 - b.x1, u.y0 + u.y1 - b.y0 - b.y1) / 2 < 10);
  const presses = events.filter(e => e.type === "press").map(e => e.tick);
  for (const b of orbs) {
    if (used.has(b.i) || twin(b)) continue;
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    let best = null;
    for (const s of P) { if (Math.abs(s.x - cx) > 60) continue; const [wx, wy] = GD.worldXY ? GD.worldXY(s) : [s.x, s.y];
      const d = Math.max(Math.abs(s.x - cx) - (b.x1 - b.x0) / 2, Math.abs(s.y - cy) - (b.y1 - b.y0) / 2);
      if (!best || d < best.d) best = { d, tick: s.tick, mode: s.mode }; }
    if (!best || best.d > 45) continue;
    const near = presses.reduce((m, t) => Math.abs(t - best.tick) < Math.abs(m - best.tick) ? t : m, Infinity);
    out.push({ kind: best.d <= 15 ? "TOUCHED" : "NEAR", i: b.i, tick: best.tick, id: b.o.id, block: +(cx / 30).toFixed(1), y: Math.round(cy), mode: best.mode,
      gap: +best.d.toFixed(1), pressMs: isFinite(near) ? Math.round((near - best.tick) * 1000 / 240) : null });
  }
  // orbs fired far off their centre (the showcase thread on Electroman: blue orbs taken 28-34 units past the centre, at the edge
  // of reach): over 24 units from the centre when it fires
  const late = [], orbNames = new Set(Object.values(GD.OBJECTS || {}).filter(o => o.kind === "orb").map(o => o.name));
  for (const s of P) if (s.act && orbNames.has(s.act)) {
    let best = null;
    for (const b of orbs) { const dx = s.x - (b.x0 + b.x1) / 2, dy = s.y - (b.y0 + b.y1) / 2, d = Math.hypot(dx, dy); if (d < 60 && (!best || d < best.d)) best = { d, dx, id: b.o.id, block: +(((b.x0 + b.x1) / 2) / 30).toFixed(1) }; }
    if (best && best.d > 24) late.push({ id: best.id, block: best.block, off: Math.round(best.d), side: best.dx > 0 ? "past" : "before", mode: s.mode });
  }
  // busy flying: presses per second over 2 s windows in a flying mode
  const busy = [], lim = FLY_CPS[face] || 3, FLY = /ship|ufo|wave|swing/;
  for (let i = 0; i < presses.length; i++) {
    const t0 = presses[i], s0 = P[Math.min(t0, P.length - 1)]; if (!FLY.test(s0.mode)) continue;
    const n = presses.filter(t => t >= t0 && t < t0 + 480 && FLY.test(P[Math.min(t, P.length - 1)].mode)).length;
    if (n / 2 > lim && (!busy.length || t0 - busy[busy.length - 1].tick > 480)) busy.push({ tick: t0, block: +(s0.x / 30).toFixed(1), mode: s0.mode, cps: n / 2 });
  }
  return { orbs: out, busy, lim, late };
}

module.exports = { check, FLY_CPS };
if (require.main === module) {
  const a = process.argv.slice(2), ns = a.filter(x => /^\d+$/.test(x)).map(Number), raw = a.includes("--route") && a[a.indexOf("--route") + 1] === "raw";
  const RATED = require("./difficulty.js").RATED, ds = require("./difficulty_solve.js");
  for (const n of ns.length ? ns : Array.from({ length: 22 }, (_, i) => i + 1)) {
    const f = raw ? path.join(ROOT, "local", "difficulty", tag(n) + ".json") : path.join(ROOT, "local", `official_${tag(n)}.json`);
    if (!fs.existsSync(f)) continue;
    const d = JSON.parse(fs.readFileSync(f, "utf8")), ev = raw ? d.events : d.solution && d.solution.events;
    if (!ev) continue;
    const L = GD.parseLevel(ds.levelText(n)), w = GD.playWorld(GD.makeWorld(L.objects, L.header)), r = check(w, ev, RATED[n][1]);
    const t = r.orbs.filter(o => o.kind === "TOUCHED").length;
    console.log(`${String(n).padStart(2)} ${RATED[n][0].padEnd(23)} orbs passed: ${t} touched, ${r.orbs.length - t} near; off-centre orb presses: ${r.late.length}; busy flying (> ${r.lim}/s): ${r.busy.length}`);
    for (const o of r.orbs) console.log(`     ${o.kind} orb ${o.id} @ block ${o.block} y ${o.y} (${o.mode}, ${o.gap} off), nearest press ${o.pressMs} ms`);
    for (const o of r.late) console.log(`     OFF-CENTRE orb ${o.id} @ block ${o.block}: fired ${o.off} units ${o.side} its centre (${o.mode})`);
    for (const b of r.busy) console.log(`     BUSY ${b.mode} @ block ${b.block}: ${b.cps} presses/s`);
  }
}
