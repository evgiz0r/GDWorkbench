// node tools/chaseover.js <level.gdlvl> [--out <file>] [--t0 0.3] [--t1 <s>] [--shots 8] [--seed 1]
//   Put Hellgate's chasers over ANY played level (Evgeni 2026-11-28, for the showcase: "three demons chase me when I play",
//   "use our actual generators ... they chase forever so it can be as long as needed"): three demons run behind the player
//   on the level's own block tops (tools/grounded.js walker), two dragons fly by over the terrain (grounded.js pass), and
//   fireballs from them land just behind the player. Deco + trusted triggers only (tools/hellgate_chase.js kit): the level's
//   saved route must clear the same after; it is checked and saved under the new level string.
//   Needs the level's saved route (tools/solutions.js, written by make.js). Groups 4001+ / 5001+, channels 850+ (the kit's).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, "..");
const TPS = 240;

const objStr = o => {
  let s = `1,${o.id},2,${(+o.x).toFixed(2)},3,${(+o.y).toFixed(2)}`;
  if (o.flipX) s += ",4,1"; if (o.flipY) s += ",5,1"; if (o.rot) s += ",6," + o.rot;
  for (const [k, v] of Object.entries(o.props || {})) if (!["1", "2", "3", "4", "5", "6"].includes(k)) s += `,${k},${v}`;
  return s;
};

function over(file, o = {}) {
  const R0 = readGdlvl(file), SOL = require("./solutions.js"), sol = SOL.get(R0.levelStr, true);
  if (!sol || !sol.events || !sol.events.length) throw new Error("no saved route for " + file + " (make.js saves one)");
  const L = R0.level, w = GD.makeWorld(L.objects, L.header), run = GD.run(w, sol.events), p = run.path;
  if (run.dead) throw new Error("the saved route dies at x " + p[p.length - 1].x.toFixed(0));
  const FX = require("./effects.js"), FXT = FX.T, CH = require("./hellgate_chase.js"), GR = require("./grounded.js");
  const grid = o.grid || { t0: 0, period: 60 / 140 };
  const ctx = FX.context({ path: p, grid });
  const kit = CH.kit({ g0: 4001, ch0: 850 }), shots = CH.kit({ g0: 5001, ch0: 850 });
  const R = GR.route(p), xAt = t => ctx.xAt(t), T0 = o.t0 ?? 0.3, T1 = o.t1 ?? (p.length / TPS - (o.tail ?? 5.5));
  const S = GR.solids(L.objects, GD), HZ = GR.solids(L.objects, GD, "hazard"), V0 = GR.view(R, T0, T1);
  const V = t => { const [lo, hi] = V0(t); return [lo + 15, hi - 55]; }, BACK = -175;   // the safe frame (hellgate_auto)
  const out = [];
  // demons: walkers on the level's blocks
  const ch = kit.chasers(ctx, { t0: T0, t1: T1, beat: grid });
  const plans = [];
  ch.demons.forEach(dm => plans.push(GR.walker({ route: R, solids: S, hazards: HZ, t0: T0, t1: T1, xAt, view: V, dx: dm.dx,
    range: [Math.max(BACK, dm.dx - 130), Math.min(-60, dm.dx + 60)], w: 26, h: dm.h, avoid: plans.slice() })));
  ch.demons.forEach((dm, i) => {
    const P = plans[i];
    out.push(...GR.moves(FXT, xAt, dm.group, T0, T1, P.feet, { abs: true }));
    out.push(...GR.moves(FXT, xAt, dm.group, T0, T1, t => P.dx(t) - dm.dx, { axis: "x", abs: true, tol: 1.5 }));
    let seen = true;
    for (let t = T0; t < T1; t += 0.05) { const s2 = P.seen(t); if (s2 !== seen) { out.push(FXT.alpha(xAt(t), dm.group, s2 ? 1 : 0, 0.35)); seen = s2; } }
  });
  out.push(...ch.objects);
  // dragons: fly-bys from behind, over the terrain, taking turns
  const SPAWN = 238, dr = kit.dragons(ctx, { t0: T0, t1: T1, y: SPAWN });
  out.push(...dr.objects);
  dr.groups.forEach(g => out.push(FXT.alpha((p[0].x || 0) + 3, g, 0, 0)));
  const dims = [0, 1].map(i => { const upp = 0.32 * (i ? 0.8 : 1), x0 = -40 + i * 170; return { x0, w: CH.DRAGON.w * upp, h: CH.DRAGON.h * upp, spawnTop: SPAWN - i * 16 }; });
  const off = [[], []].map(() => ({ x: [], y: [] }));
  const offAt = (A, t) => { let v = 0; for (const [u, d, secs] of A) { if (t <= u) break; v += d * Math.min(1, (t - u) / Math.max(secs, 1e-6)); } return v; };
  const mv = (i, axis, t, d, secs, ease = 0) => { off[i][axis].push([t, d, secs]); out.push(FXT.move(xAt(t), dr.groups[i], axis === "x" ? d : 0, axis === "y" ? d : 0, secs, ease)); };
  const Lx = -380, Rx = 560, PASS = 2.6, cur = [{ x: 0, y: 0 }, { x: 0, y: 0 }], busy = [0, 0], passes = [];
  for (let t = T0 + 0.8, k = 0; t + PASS < T1; t += PASS * 0.75, k++) {
    const i = k % 2, d = dims[i], dur = PASS * (i ? 0.9 : 1);
    if (t < busy[i]) continue;
    const c = GR.pass({ route: R, solids: S, view: V, xAt, t0: t, t1: t + dur, dxFrom: Lx - d.x0, dxTo: Rx - d.x0, x0: d.x0, w: d.w, h: d.h, swoop: 35 });
    if (!c) continue;
    const tA = t - 0.03;
    mv(i, "x", tA, Lx - d.x0 - cur[i].x, 0); mv(i, "y", tA, c.top - d.spawnTop - cur[i].y, 0);
    out.push(FXT.alpha(xAt(tA), dr.groups[i], 1, 0));
    mv(i, "x", t, Rx - Lx, dur); mv(i, "y", t, c.end - c.top, dur);
    if (c.swoop) { mv(i, "y", t, -c.swoop, dur / 2, 13); mv(i, "y", t + dur / 2, c.swoop, dur / 2, 13); }
    cur[i] = { x: Rx - d.x0, y: c.end - d.spawnTop }; busy[i] = t + dur; passes.push({ i, t, dur });
  }
  const mouthAt = (i, t) => { const m = dr.mouth(i, t); return { x: m.x + offAt(off[i].x, t), y: m.y + offAt(off[i].y, t) }; };
  const inView = (i, t) => { const m = mouthAt(i, t), dx = m.x - xAt(t), [vb, vt] = V(t); return passes.some(q => q.i === i && t > q.t + 0.2 && t < q.t + q.dur - 0.2) && dx > -170 && dx < 360 && m.y > vb + 20 && m.y < vt - 10; };
  // the shots: every ~1.6 s, landing just behind the player on whatever is under it there; a dragon throws when one is in
  // view, else the front demon from where it runs
  const fl = 1.1, n = o.shots ?? 99; let k = 0;
  for (let t = T0 + fl + 0.6; t < T1 - 0.3 && k < n; t += 1.6, k++) {
    const s = R.at(t), ax = s.x - 45, floor = GR.floorUnder(S, ax, s.y + 5), tl = t - fl;
    const di = [0, 1].find(q => inView(q, tl)), dm = ch.demons[k % ch.demons.length], P = plans[ch.demons.indexOf(dm)];
    const from = di !== undefined ? mouthAt(di, tl) : { x: xAt(tl) + P.dx(tl) + 20, y: P.feet(tl) + 0.8 * dm.h };
    out.push(...shots.attack(ctx, { t, from, at: { x: ax, y: floor }, flight: fl, size: di !== undefined ? 1 : 0.8 }));
  }
  const header = shots.header(kit.header(L.header));
  const ls = header + ";" + L.objects.map(objStr).concat(out.map(objStr)).join(";") + ";";
  const L2 = GD.parseLevel(ls), r2 = GD.run(GD.makeWorld(L2.objects, L2.header), sol.events);
  const same = r2.path.length === p.length && !r2.dead;
  return { level: L2, rec: R0.rec, sol, same, stats: { added: out.length, demonsHidden: plans.map(q => +q.hiddenShare.toFixed(3)), passes: passes.length, shots: k } };
}
module.exports = { over };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const r = over(a[0], { t0: opt("--t0") != null ? +opt("--t0") : undefined, t1: opt("--t1") != null ? +opt("--t1") : undefined, shots: opt("--shots") != null ? +opt("--shots") : undefined });
  const out = path.resolve(opt("--out") || a[0].replace(/\.gdlvl$/, "_chase.gdlvl"));
  writeGdlvl(out, r.rec, r.level);
  const ls = readGdlvl(out).levelStr, sv = Object.assign({}, r.sol); delete sv.windows; delete sv.checkpoints;
  require("./solutions.js").put(ls, sv);
  console.log(JSON.stringify(r.stats));
  console.log((r.same ? "the saved route clears the same with the chase" : "!! the chase changed the run") + " -> " + path.relative(ROOT, out));
}
