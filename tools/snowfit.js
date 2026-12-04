// node tools/snowfit.js <layout.json> <out.json> [--free 2] [--ball-rows 2] [--stack 90]
//   -- the Snow Games layout made fairer and roomier, generally (every mode portal, every ball section), then its route re-planned from
//   his own presses by place (tools/seedsolve.js repairs only where they die). Evgeni 2026-12-04:
//   --stack D: a gravity portal within D units of a mode portal goes ON it ("in those normal + gamemode portals, stack them into 1, and
//      put both signs on the top of that portal in the entrance"; lib/snow3d.js gateStacks draws one gate with both signs);
//   --ball-rows N: every ball section's lane N rows taller, its roof (and everything above it) lifted ("lets make it like 2 blocks
//      higher, slightly easier on the ball");
//   --free S: S seconds of empty lane right after every mode portal, the start gate too ("after every new game mode, we will have like
//      2 seconds of completely free to adjust"): the banks of the column after the portal copied S seconds on, everything later moved on;
//      in a wave the banks get D tiles (1755) so a wave that holds or lets go slides along them.
//   In / out: a layouts doc ({level, events}); also <out>.gdlvl + .planned.json beside it when --gdlvl.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), { GD, writeGdlvl } = require("./io.js"), SS = require("./seedsolve.js"), S3 = require("../lib/snow3d.js");
const B = 30, GRAV = new Set([10, 11]);

function fit(level, events, o = {}) {
  const lv = { header: level.header, objects: level.objects.map(q => Object.assign({}, q, { props: Object.assign({}, q.props || {}) })) };
  const r0 = GD.run(GD.makeWorld(lv.objects, lv.header), events), seeds = []; let cur = null;
  for (const e of events) { const q = r0.path[Math.min(r0.path.length - 1, e.tick)]; if (e.type === "press") cur = { x: q.x }; else if (cur) { cur.x1 = q.x; seeds.push(cur); cur = null; } }
  if (cur) seeds.push(cur);
  const isMode = q => !!S3.MODES[q.id] || (GD.objInfo(q.id) || {}).kind === "speed", log = [];
  // 1. stack gravity portals onto a mode portal next to them
  const D = o.stack == null ? 90 : o.stack;
  if (D > 0) for (const g of lv.objects.filter(q => GRAV.has(q.id))) { const m = lv.objects.filter(isMode).find(q => Math.abs(q.x - g.x) <= D);
    if (m && (m.x !== g.x || m.y !== g.y)) { log.push("stacked " + g.id + " at " + g.x + " onto " + m.id + " at " + m.x); g.x = m.x; g.y = m.y; } }
  // 2. ball lanes taller: in each ball run's columns, the roof row and up go up N rows
  const N = o.ballRows || 0;
  if (N) { const L = S3.lanes(GD, lv, () => null), roof = new Map();
    for (const r of L.runs) if (r.s.mode === "ball") for (let c = r.c0; c <= r.c1; c++) roof.set(c, r.r);
    // the roof (and up) N rows up; what is inside the lane stretched with it, so a portal or hazard keeps its place across the lane
    // (lifting only the roof made the ball miss its gravity portals: the old presses no longer worked anywhere)
    const floor = new Map(); for (const r of L.runs) if (r.s.mode === "ball") for (let c = r.c0; c <= r.c1; c++) floor.set(c, r.f);
    let k = 0; for (const q of lv.objects) { const c = Math.floor(q.x / B), r = roof.get(c); if (r == null) continue; const f = floor.get(c);
      if (q.y >= r * B && !isMode(q)) { q.y += N * B; k++; continue; } if (q.y < (f + 1) * B) continue;
      const lo = (f + 1) * B, y = lo + (q.y - lo) * (r - f - 1 + N) / (r - f - 1), solid = (GD.objInfo(q.id) || {}).kind === "solid";
      q.y = solid ? Math.round((y - 15) / B) * B + 15 : Math.round(y * 10) / 10; k++; }
    log.push("ball lanes +" + N + " rows (" + k + " objects lifted)"); }
  // 2b. every mode / gravity portal fills its lane top to bottom (copies 90 apart at one x): no way past it whatever height the player
  // is at (a taller ball lane let the ball roll over its exit portal; tools/portalpass.js's rule). lib/snow3d.js gateStacks draws the
  // copies as one gate.
  { const L = S3.lanes(GD, lv, () => null), add = [];
    for (const p of lv.objects.filter(q => isMode(q) || GRAV.has(q.id))) { const c = Math.floor(p.x / B), rs = [c - 1, c, c + 1].map(k => L.runs.find(r => k >= r.c0 && k <= r.c1)).filter(Boolean); if (!rs.length) continue;
      const lo = Math.min(...rs.map(r => (r.f + 1) * B)), hi = Math.max(...rs.map(r => r.r * B)), n = Math.ceil((hi - lo) / 90), y0 = (lo + hi) / 2 - (n - 1) * 45;
      p.y = y0; for (let i = 1; i < n; i++) add.push(Object.assign({}, p, { y: y0 + i * 90, props: Object.assign({}, p.props) })); }
    lv.objects.push(...add); if (add.length) log.push("portals fill their lanes (+" + add.length + " copies)"); }
  // 3. free seconds after every mode portal (last one first, so earlier x stay put while inserting)
  const S = o.free || 0, shifts = [];
  if (S) { const r1 = r0;   // x speed only: the original run (the lifts above may make the old presses die)
    const ports = lv.objects.filter(isMode).sort((a, b) => b.x - a.x).filter((q, i, A) => i === 0 || Math.abs(A[i - 1].x - q.x) > 1);   // one per gate (copies fill the lane)
    const L = S3.lanes(GD, lv, () => null), runAt = c => L.runs.find(r => c >= r.c0 && c <= r.c1);
    for (const p of ports) { let k = r1.path.findIndex(q => q.x > p.x + 45); if (k < 0) k = Math.max(0, r1.path.length - 41);
      const vx = (r1.path[Math.min(r1.path.length - 1, k + 40)].x - r1.path[k].x) / 40, n = Math.round(S * 240 * vx / B), DX = n * B;
      const cx = Math.floor(p.x / B) * B + B + 15, cc = Math.floor(cx / B), run = runAt(cc), mode = run ? run.s.mode : null;
      const col = lv.objects.filter(q => Math.abs(q.x - cx) < 1 && (GD.objInfo(q.id) || {}).kind === "solid" && (!run || q.y < (run.f + 1) * B || q.y >= run.r * B));
      for (const q of lv.objects) if (q.x > cx - 16 && Math.abs(q.x - p.x) > 1) q.x += DX;
      for (let i = 0; i < n; i++) { for (const c of col) lv.objects.push(Object.assign({}, c, { x: cx + i * B, props: Object.assign({}, c.props) }));
        if (mode === "wave" && run) for (const y of [run.f * B + 15, run.r * B + 15]) lv.objects.push({ id: 1755, x: cx + i * B, y, rot: 0, flipX: false, flipY: false, props: {} }); }
      shifts.push({ at: cx - 16, dx: DX }); log.push("free " + S + " s after " + p.id + " at x " + p.x + " (" + mode + "): +" + n + " columns"); } }
  const mapX = x => x + shifts.filter(s => x > s.at).reduce((a, s) => a + s.dx, 0);
  const sd = seeds.map(s => ({ x: mapX(s.x), x1: s.x1 == null ? undefined : mapX(s.x1) }));
  const w = GD.makeWorld(lv.objects, lv.header), sol = SS.solveSeeded(w, sd, { maxRepairs: +(o.repairs || 200) }), r = GD.run(w, sol.events || []);
  return { level: lv, events: sol.events || [], done: r.done, x: r.path[r.path.length - 1].x, secs: r.path.length / 240, repairs: sol.repairs, log };
}

if (require.main === module) {
  const [, , inp, out] = process.argv, a = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
  const j = JSON.parse(fs.readFileSync(inp, "utf8")), doc = j.data || j, level = GD.parseLevel(doc.level);
  let events = typeof doc.events === "string" ? JSON.parse(doc.events) : doc.events; events = (events.events || events).slice().sort((p, q) => p.tick - q.tick);
  const R = fit(level, events, { free: a("--free", 2), ballRows: a("--ball-rows", 2), stack: a("--stack", 90) });
  for (const l of R.log) console.log(l);
  console.log("clears " + R.done + " (x " + Math.round(R.x) + "), " + R.secs.toFixed(1) + " s, repairs " + R.repairs);
  fs.writeFileSync(out, JSON.stringify(Object.assign({}, doc, { level: GD.serializeLevel(R.level), events: R.events, at: new Date().toISOString() })));
  if (process.argv.includes("--gdlvl")) { const g = out.replace(/\.json$/, ".gdlvl"); writeGdlvl(g, GD.newRecord("GDLM Snow Games", ""), R.level); fs.writeFileSync(g.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: R.events })); }
}
module.exports = { fit };
