// node tools/actorview.js <level.gdlvl> [--route <solution.json>] [--from s] [--to s] [--json]  -- creatures the player can't see
//
// Evgeni 2026-11-30, after beating Hellgate (lives v8): "the demons, i think their were hidden in the chase in the end. either
// offscreen, or something hiding them". A creature (an ACTOR: a moved group of 8+ deco objects -- a demon, a dragon, a horde) is
// there to be seen; this walks the level's own run as the viewer draws it (lib/vfx.js, 10 times a second, GD's camera from
// lib/camera.js) and, for each actor while it is shown and moving, measures
//   view     the share of its time it is mostly (half its objects or more) inside GD's window (6.5 blocks behind the player to 12 ahead, the camera's band up and down)
//   covered  the share of its objects with something drawn IN FRONT of it on the same spot (a non-actor object on a higher z-layer,
//            key 24 or the object's default; blocks and most deco are T1, our demons were B1 / B2: behind every block and prop)
//   contrast its colour against the background colour at that moment (WCAG-style luminance ratio; a dark red demon on a dark red
//            hell sky reads as nothing)
// and calls it HIDDEN when it is mostly in view under 40% of its time, over half is covered, or the contrast is under 1.6.
// -> {actors: [{g, n, t0, t1, view, covered, contrast, why}]}; report.js notes each hidden one ("hidden creature"), and
// orphans(level) -> groups that triggers move but that have no object at all ("missing creature").
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs");
const { readGdlvl, GD } = require("./io.js");
GD.VFX = GD.VFX || require("../lib/vfx.js").VFX;
const CAM = require("../lib/camera.js");
let ART = null; try { global.window = global.window || {}; const g = {}; require("../lib/objects_art.js"); ART = (global.window.GD || GD).ART || GD.ART; } catch (e) {}
const TPS = 240, BACK = 6.5 * 30, AHEAD = 12 * 30, MIN_N = 8, MIN_CONTRAST = 1.6;
const SOLIDISH = new Set(["solid", "hazard", "slope"]);

function zOf(o) { const z = +(o.props && o.props[24]) || 0; if (z) return z; const a = ART && ART[o.id]; return a ? a[0] : 5; }
function lum(c) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
function sizeOf(o) { const p = o.props || {}, s = +(p[32] || 1), sx = +(p[128] || 1) * s, sy = +(p[129] || 1) * s; return [15 * sx, 15 * sy]; }

function actorView(level, path, o = {}) {
  GD.LOOK = GD.LOOK || require("../lib/look.js").LOOK;
  let look = null; try { look = GD.LOOK.timeline(level, x => { let lo = 0, hi = path.length - 1; if (path[hi].x < x) return Infinity;
    while (lo < hi) { const m = (lo + hi) >> 1; if (path[m].x >= x) hi = m; else lo = m + 1; } return lo / TPS; }); } catch (e) {}
  const V = GD.VFX.build(level, path, look), objs = level.objects, groups = new Map();
  objs.forEach((q, i) => { if (V.trigIdx && V.trigIdx.has(i)) return; for (const g of V.groups[i] || []) { if (!groups.has(g)) groups.set(g, []); groups.get(g).push([q, i]); } });
  // an actor: a group that moves (any move trigger) with 8+ deco members; nested groups (a demon's arm inside its body) count once,
  // by the largest group an object is in
  const moving = [...groups.keys()].filter(g => (V.move[g] || []).length && groups.get(g).length >= MIN_N && groups.get(g).every(([q]) => !SOLIDISH.has((GD.objInfo(q.id) || {}).kind)));
  moving.sort((a, b) => groups.get(b).length - groups.get(a).length);
  const taken = new Set(), actors = [];
  for (const g of moving) { const ms = groups.get(g).filter(([, i]) => !taken.has(i)); if (ms.length < MIN_N) continue; ms.forEach(([, i]) => taken.add(i)); actors.push({ g, ms }); }
  if (!actors.length) return { actors: [] };
  const actorIdx = new Set([...taken]);
  // the objects that could be in front of an actor: everything else that is drawn, bucketed by 60-unit columns
  const front = new Map();
  objs.forEach((q, i) => { if (actorIdx.has(i) || (V.trigIdx && V.trigIdx.has(i))) return; const info = GD.objInfo(q.id) || {}; if (info.kind === "trigger") return;
    const c = Math.floor(q.x / 60); if (!front.has(c)) front.set(c, []); const [w, h] = sizeOf(q); front.get(c).push({ q, i, x: q.x, y: q.y, z: zOf(q), w, h, still: !(V.groups[i] || []).length }); });
  for (const A of actors) for (const m of A.ms) m.z = zOf(m[0]);
  // pieces of a creature in the same groups move as one: their x span tells at once that they are nowhere near the player
  const parted = ms => { const by = new Map(); for (const [q, i] of ms) { const gs = V.groups[i] || [], k = gs.join("."); let p = by.get(k);
    if (!p) by.set(k, p = { gs, n: 0, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
    p.n++; p.x0 = Math.min(p.x0, q.x); p.x1 = Math.max(p.x1, q.x); p.y0 = Math.min(p.y0, q.y); p.y1 = Math.max(p.y1, q.y); } return [...by.values()]; };
  for (const A of actors) A.parts = parted(A.ms);
  const SPAN = [0, 0], farAway = (A, st, px) => { let posed = 0, maybe = 0;
    for (const p of A.parts) if (GD.VFX.spanX(V, st, p.gs, p, SPAN)) { posed += p.n; if (SPAN[1] > px - 2 * BACK && SPAN[0] < px + 2 * AHEAD) maybe += p.n; }
    return maybe < posed / 2; };
  const zMin = Math.min(...actors.map(A => Math.min(...A.ms.map(m => m.z))));
  for (const [c, l] of front) front.set(c, l.filter(f => f.z > zMin));   // the rest is behind every creature
  const AT = { x: 0, y: 0, turn: 0 };
  const base = { col: {}, alpha: {}, zoom: 1 }, step = TPS / 10, from = (o.from || 0) * TPS, to = Math.min(path.length - 1, (o.to != null ? o.to : 1e9) * TPS);
  const acc = actors.map(() => ({ n: 0, view: 0, cov: 0, con: 0, t0: null, t1: null }));
  let cam = null;
  for (let k = 0; k < path.length; k++) {
    const s = path[k]; if (s.dead) break;
    const want = CAM.want(s); cam = cam == null ? want : CAM.ease(cam, want, 1 / TPS, s);
    if (k % step || k < from || k > to) continue;
    const t = k / TPS, st = GD.VFX.stateAt(V, t, base), px = GD.progressX ? GD.progressX(s) : s.x, bot = cam - CAM.BELOW, top = bot + CAM.VIEW_H;
    // the objects of a column that could cover a creature, as they are at this moment: posed once per moment, not once per piece of
    // every creature (80% of a judge's time on Three Flyers, 2026-12-24)
    const now = new Map(), frontAt = c => { let l = now.get(c); if (l) return l; l = []; now.set(c, l);
      for (const f of front.get(c) || []) if (f.still) l.push(f); else if (GD.VFX.place(V, st, f.q, f.i, AT)) l.push({ x: AT.x, y: AT.y, w: f.w, h: f.h, z: f.z });
      return l; };
    const bg = st.col[1000] || (V.look && V.look.start && V.look.start[1000]) || [40, 40, 60];
    actors.forEach((A, ai) => {
      if (st.off[A.g] || (st.alpha[A.g] ?? 1) < 0.1) return;
      // only while it is meant to be on: near the player's x (a creature parked far ahead or behind is not "hidden")
      if (farAway(A, st, px)) return;
      const posed = [];
      for (const m of A.ms) if (GD.VFX.place(V, st, m[0], m[1], AT)) posed.push({ x: AT.x, y: AT.y, z: m.z, props: m[0].props });
      if (!posed.length) return;
      const near = posed.filter(q => q.x > px - 2 * BACK && q.x < px + 2 * AHEAD); if (near.length < posed.length / 2) return;
      let inV = 0, cov = 0, colSum = [0, 0, 0], colN = 0;
      for (const q of posed) {
        if (q.x > px - BACK && q.x < px + AHEAD && q.y > bot && q.y < top) inV++;
        const z = q.z, c = Math.floor(q.x / 60);
        let hid = false;
        for (let cc = c - 1; cc <= c + 1 && !hid; cc++) for (const f of frontAt(cc))
          if (f.z > z && Math.abs(f.x - q.x) < f.w && Math.abs(f.y - q.y) < f.h) { hid = true; break; }
        if (hid) cov++;
        const ch = +((q.props || {})[21] || 0), rgb = ch ? st.col[ch] || (V.look && V.look.start && V.look.start[ch]) : null;
        if (rgb) { colSum = colSum.map((v, j) => v + rgb[j]); colN++; }
      }
      // view: the share of moments it is mostly (half or more) in the window -- a fly-by that sweeps in from off-screen counts
      // only its time on screen against it, not its entry and exit
      const a = acc[ai]; a.n++; a.view += inV / posed.length >= 0.5 ? 1 : 0; a.cov += cov / posed.length;
      a.con += colN ? ratio(colSum.map(v => v / colN), bg) : 21; if (a.t0 == null) a.t0 = t; a.t1 = t;
    });
  }
  const out = [];
  actors.forEach((A, ai) => { const a = acc[ai]; if (a.n < 3) return;
    const view = a.view / a.n, covered = a.cov / a.n, contrast = a.con / a.n, why = [];
    if (view < 0.4) why.push(`mostly in view only ${Math.round(view * 100)}% of its time`);
    if (covered > 0.5) why.push(`${Math.round(covered * 100)}% covered by objects in front`);
    if (contrast < MIN_CONTRAST) why.push(`contrast ${contrast.toFixed(2)} on the sky`);
    out.push({ g: A.g, n: A.ms.length, t0: +a.t0.toFixed(1), t1: +a.t1.toFixed(1), view: +view.toFixed(2), covered: +covered.toFixed(2), contrast: +contrast.toFixed(2), hidden: why.length > 0, why: why.join(", ") }); });
  return { actors: out };
}
// MISSING: move / alpha / rotate / toggle triggers whose target group has no object at all (the lives v8 stitch: the auto part's
// demons were cut away with their triggers kept -- 192 groups, 2000+ triggers moving nothing). -> [{g, n, x}] per group
function orphans(level) {
  const have = new Set(); for (const o of level.objects) for (const g of String((o.props || {})[57] || "").split(".")) if (g) have.add(+g);
  const m = new Map(); for (const o of level.objects) { const t = +((o.props || {})[51] || 0); if (!t || ![901, 1007, 1346, 1049, 2067].includes(o.id) || have.has(t)) continue;
    const e = m.get(t) || { g: t, n: 0, x: o.x }; e.n++; m.set(t, e); }
  return [...m.values()].sort((a, b) => a.x - b.x);
}
module.exports = { actorView, orphans };

if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; }, f = a.find(x => !x.startsWith("--") && !/^[\d.]+$/.test(x));
  if (!f) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const R = readGdlvl(f), world = GD.makeWorld(R.level.objects, R.level.header);
  let events = [];
  if (opt("--route")) { const j = JSON.parse(fs.readFileSync(opt("--route"), "utf8")); events = (j.solution || j).events; }
  else { const S = require("./solutions.js").get(R.levelStr, true); if (S && S.events) events = S.events;
    else { try { events = require("./planned.js").plannedEvents(R.name, f) || []; } catch (e) {} } }
  const run = GD.run(world, events), path = run.path || run;
  const r = actorView(R.level, path, { from: opt("--from") != null ? +opt("--from") : 0, to: opt("--to") != null ? +opt("--to") : null });
  if (a.includes("--json")) { console.log(JSON.stringify(r)); process.exit(0); }
  const hid = r.actors.filter(q => q.hidden), orph = orphans(R.level);
  if (orph.length) console.log(`MISSING: ${orph.length} group(s) moved by ${orph.reduce((a, q) => a + q.n, 0)} triggers have no objects (first at ${Math.round(orph[0].x / 30)} blocks): something was cut away`);
  console.log(`${R.name}: ${r.actors.length} creature(s), ${hid.length} hidden`);
  for (const q of r.actors) console.log(`  ${q.hidden ? "HIDDEN" : "ok    "} group ${q.g} (${q.n} objects) ${q.t0}-${q.t1} s: view ${q.view}, covered ${q.covered}, contrast ${q.contrast}${q.why ? " -- " + q.why : ""}`);
}
