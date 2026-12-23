#!/usr/bin/env node
// tools/chunkmove.js -- move a huge scene only where it is seen (Evgeni 2026-12-13 on HouseAdventure: "yes, rework House
// scenes"). GD pays every object of a group every frame a move or a lock moves it (tools/levelbudget.js "trigger work"), seen or
// not: HouseAdventure's kitchen tables (20k and 41k objects) and ball room (18k) slide with the camera for 10-25 s each, most of
// them off screen. Here each such group is cut into chunks along x; a chunk jumps to its place in one instant move a little
// before it comes into GD's view, then gets the group's moves and locks only while it can be seen. Inside that window every
// chunk is where the original put it, so the look is the same by construction; the gameplay is untouched (no gameplay object
// is in these groups: tools/playsame.js checks).
//
//   node tools/chunkmove.js <level.gdlvl> --route r.json [--out o.gdlvl] [--cam gd.jsonl] [--min 3000] [--chunk 120]
//                           [--margin 120] [--pad 0.25] [--tol 0.5] [--dry]
//
// --cam: a camprobe log of the original in GD (tools/camprobe.js): the camera-y part of a camera lock that ran before a chunk
// came in is taken from GD's own camera, not the sim's (they differ in y: knowledge/camera_gd.md).
// Why not a static camera (tools/lookdiff.js on the first try, 2026-12-13): a camera cannot change where the player stands on a
// table that slides under it -- positions between world objects do not depend on the view -- so the slide has to stay a move.
// Check after: node tools/playsame.js (gameplay), node tools/lookdiff.js --camera (looks), node tools/levelbudget.js (the work).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const SV = require("./sceneview.js");
const TPS = 240;
const r3 = v => String(Math.round(v * 1000) / 1000);
const trig = (id, x, props, y = 315) => ({ id, x: +(+x).toFixed(2), y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(+(+x).toFixed(2)), 3: String(y), 36: "1" }, props) });

function chunkmove(file, o = {}) {
  const R0 = readGdlvl(file), P = SV.prepare(file, { R: R0, events: o.events });
  const { V, path, objs } = P, VF = GD.VFX, endT = (path.length - 1) / TPS;
  const min = o.min || 3000, CH = o.chunk || 120, M = o.margin == null ? 120 : o.margin, PAD = o.pad == null ? 0.25 : o.pad, tol = o.tol || 0.5;
  const tick = t => Math.max(0, Math.min(path.length - 1, Math.round(t * TPS)));
  const maxX = objs.reduce((m, q) => Math.max(m, q.x), -Infinity) - 1, xOf = t => Math.min(maxX, path[tick(t)].x);
  const wt = t => { if (!V.wc) return t; const k = t * TPS, i = Math.max(0, Math.min(V.wc.length - 2, Math.floor(k))); return V.wc[i] + (V.wc[i + 1] - V.wc[i]) * (k - i); };
  const endOf = e => { if (e.dur < 0) return endT; if (!V.wc) return Math.min(endT, e.t + e.dur); const w = wt(e.t) + e.dur; let lo = tick(e.t), hi = path.length - 1;
    if (wt(hi / TPS) < w) return endT; while (lo < hi) { const m = (lo + hi) >> 1; if (wt(m / TPS) >= w) hi = m; else lo = m + 1; } return lo / TPS; };
  const groupsOf = q => String((q.props || {})[57] || "").split(".").map(Number).filter(n => n > 0);
  const members = {}; objs.forEach((q, i) => { if (V.trigIdx.has(i)) return; for (const g of groupsOf(q)) (members[g] = members[g] || []).push(i); });
  const srcOf = new Map(); for (const ev of V.events) if (ev.e && ev.src != null) srcOf.set(ev.e, ev.src);
  // groups something else leans on (followed, a rotation's centre, a static camera's aim) keep their moves as they are
  const leaned = new Set(); for (const h in V.follow) for (const f of V.follow[h]) leaned.add(f.fg);
  for (const h in V.rot) for (const r of V.rot[h]) leaned.add(r.center);
  for (const q of objs) { const p = q.props || {}; if (q.id === 1914 && p[71]) leaned.add(+p[71]); if (q.id === 901 && p[71] && p[100] === "1") leaned.add(+p[71]); }
  const report = { groups: [], warnings: [], work: { before: 0, after: 0 } };
  // views every 0.05 s, and each group's extra travel from other groups that move some of its objects (widens the margin)
  const views = []; for (let t = 0; t <= endT + 1e-9; t += 0.05) views.push([t, P.view(t, P.state(t))]);
  const maxOff = {}; const travel = h => { if (maxOff[h] != null) return maxOff[h]; let m = 0; for (const [t] of views) { const of = VF.groupOffset(V, h, t) || [0, 0]; m = Math.max(m, Math.abs(of[0]), Math.abs(of[1])); } return (maxOff[h] = m); };
  // GD's camera from a camprobe log of the original: the view's centre by the player's x
  let gdC = null;
  if (o.cam) { const rows = fs.readFileSync(o.cam, "utf8").trim().split("\n").map(l => JSON.parse(l)).filter(r => r.cam).sort((a, b) => a.px - b.px);
    gdC = t => { const x = GD.progressX ? GD.progressX(path[tick(t)]) : path[tick(t)].x; const j = rows.findIndex(r => r.px >= x); if (j <= 0) return null;
      const A = rows[j - 1], B = rows[j]; if (B.px - A.px > 200) return null; const f = (x - A.px) / ((B.px - A.px) || 1), z = P.state(t).zoom || 1;
      return [A.cam[0] + (B.cam[0] - A.cam[0]) * f + 284.5 / z, A.cam[1] + (B.cam[1] - A.cam[1]) * f - 90 + 160 / z]; }; }
  const used = new Set(); objs.forEach(q => groupsOf(q).forEach(g => used.add(g)));
  let nextG = 9999; const newGroup = () => { while (used.has(nextG)) nextG--; if (nextG < 1) throw new Error("no free group ids under 10000"); used.add(nextG); return nextG--; };
  const del = new Set(), add = [], addGroup = new Map(), fixes = [];   // object index -> extra group
  const heavy = Object.keys(V.move).map(Number).filter(g => (members[g] || []).length >= min).sort((a, b) => members[b].length - members[a].length);
  for (const g of heavy) {
    const ev = V.move[g], idx = members[g];
    if (leaned.has(g)) { report.warnings.push(`group ${g}: another trigger follows / turns round / aims at it -- left as it is`); continue; }
    if (idx.some(i => addGroup.has(i))) { report.warnings.push(`group ${g}: shares objects with a group already cut -- left as it is`); continue; }
    const lo = Math.min(...ev.map(e => e.t)), hi = Math.max(...ev.map(endOf)), work = idx.length * ev.reduce((n, e) => n + (endOf(e) - e.t), 0);
    // chunks by built x; each one's box, widened by how far other groups move its objects
    const ch = {};
    for (const i of idx) { const q = objs[i], k = Math.floor(q.x / CH), pp = q.props || {}, s = 30 * Math.max(1, Math.abs(+(pp[32] || 1)) * Math.max(1, Math.abs(+(pp[128] || 1)), Math.abs(+(pp[129] || 1)))), c = ch[k] = ch[k] || { idx: [], x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, extra: 0 };
      c.idx.push(i); c.x0 = Math.min(c.x0, q.x - s); c.x1 = Math.max(c.x1, q.x + s); c.y0 = Math.min(c.y0, q.y - s); c.y1 = Math.max(c.y1, q.y + s);
      for (const h of groupsOf(q)) if (h !== g && V.move[h]) c.extra = Math.max(c.extra, travel(h)); }
    let after = 0; const rows = [];
    for (const c of Object.values(ch)) {
      const m = M + c.extra; let first = null, last = null;
      for (const [t, v] of views) { const of = VF.groupOffset(V, g, t) || [0, 0];
        if (c.x1 + of[0] > v.x0 - m && c.x0 + of[0] < v.x1 + m && c.y1 + of[1] > v.y0 - m && c.y0 + of[1] < v.y1 + m) { if (first == null) first = t; last = t; } }
      // outside its window a chunk stands still where it was built (before) or where the window left it (after): it must not be
      // seen there either, so the window grows until it is not (a chunk the original never shows can still show unmoved)
      const inView = (t, v, of) => c.x1 + of[0] > v.x0 - m && c.x0 + of[0] < v.x1 + m && c.y1 + of[1] > v.y0 - m && c.y0 + of[1] < v.y1 + m;
      if (first == null) { for (const [t, v] of views) if (t >= lo && inView(t, v, [0, 0])) { first = lo; last = lo; break; } }
      if (first == null) { rows.push({ n: c.idx.length, never: true }); continue; }   // never seen moved or unmoved: never moved
      for (const [t, v] of views) if (t >= lo && t < first && inView(t, v, [0, 0])) { first = lo; break; }
      for (let it = 0; it < 6; it++) { const fz = VF.groupOffset(V, g, Math.min(endT, last + PAD + 0.05)) || [0, 0]; let grew = false;
        for (const [t, v] of views) if (t > last + PAD + 0.05 && inView(t, v, fz)) { last = t; grew = true; }
        if (!grew) break; }
      // the window: half a tick off the trigger times, so an event is either all before it or starts inside it
      const sIn = Math.max(0, tick(Math.max(lo, first - PAD)) - 0.5) / TPS, sOut = Math.min(endT, last + PAD + 0.05);
      const cg = newGroup(); for (const i of c.idx) addGroup.set(i, cg);
      // 1. jump to where the original has it at sIn (GD's camera for the camera-locked part, when given)
      const of = VF.groupOffset(V, g, sIn) || [0, 0], jump = [of[0], of[1]], gdAdj = [0, 0];
      if (gdC) for (const e of ev) { if (!(e.camX || e.camY) || e.t >= sIn) continue; const t1 = Math.min(endOf(e), sIn), A = gdC(e.t), B = gdC(t1);
        if (!A || !B) continue; const sim = VF.groupOffset(Object.assign({}, V, { move: { [g]: [e] } }), g, t1) || [0, 0];
        const vfx = VF.groupOffset(Object.assign({}, V, { move: { [g]: [Object.assign({}, e, { camX: false, lockX: false })] } }), g, t1) || [0, 0];
        if (e.camY) gdAdj[1] += (B[1] - A[1]) * e.my - (sim[1] - vfx[1]); }
      const jt = trig(901, xOf(sIn), { 51: String(cg), 28: r3(jump[0]), 29: r3(jump[1]), 10: "0", 30: "0", 85: "2" }); add.push(jt);
      const fx = { g, cg, jt, sIn, sOut, gdAdj, simStop: Infinity }; fixes.push(fx);
      let nT = 1, simStop = Infinity;
      // 2. the group's moves and locks inside [sIn, sOut]
      for (const e of ev) { const e0 = Math.max(e.t, sIn), e1 = Math.min(endOf(e), sOut); if (e1 <= e0 && !(e.dur === 0 && e.t >= sIn && e.t <= sOut)) continue;
        const lock = e.lockX || e.lockY || e.camX || e.camY;
        if (lock) {   // a lock's length: the sim (lib/vfx.js) counts it in real seconds, GD on the warped clock (tools/lockfall.js): the
          // longer of the two, so it covers the window either way (past it the chunk rides the camera off screen, unseen)
          const endsIn = endOf(e) <= sOut + 1e-6 && e.dur >= 0;
          let d = +Math.max(e1 - e0, wt(e1) - wt(e0)).toFixed(3);
          if (endsIn && e0 <= e.t + 1e-6) d = e.dur;   // whole inside: as it was
          else if (endsIn) { d = +(e.dur - (wt(e0) - wt(e.t))).toFixed(3);   // its end inside: GD's clock
            if (Math.abs(Math.min(endT, e.t + e.dur) - endOf(e)) > 0.05) report.warnings.push(`group ${g}: a lock cut at ${e0.toFixed(2)} s ends where GD's warped clock says; the sim's real-time lock ends elsewhere`); }
          // the sim ends this lock (real time) inside the window, GD (warped clock) after it: the sim cannot judge past there
          if (e.dur >= 0 && e.t + e.dur < e1 - 1e-3) simStop = Math.min(simStop, e.t + e.dur);
          if (d <= 0) continue;
          add.push(trig(901, xOf(e0), Object.assign({ 51: String(cg), 28: r3(e.dx || 0), 29: r3(e.dy || 0), 10: r3(d), 30: "0", 85: "2" },
            e.camX ? { 141: "1", 143: r3(e.mx) } : e.lockX ? { 58: "1", 143: r3(e.mx) } : {}, e.camY ? { 142: "1", 144: r3(e.my) } : e.lockY ? { 59: "1", 144: r3(e.my) } : {}))); nT++;
          if (e.dx || e.dy) report.warnings.push(`group ${g}: a lock with its own move (${e.dx}, ${e.dy}) at ${e.t.toFixed(2)} s copied whole`); continue; }
        if (e.t >= sIn && endOf(e) <= sOut) {   // whole inside: as it was
          add.push(trig(901, xOf(e.t), { 51: String(cg), 28: r3(e.dx), 29: r3(e.dy), 10: r3(e.dur), 30: String(e.ease || 0), 85: String(e.rate || 2) })); nT++; continue; }
        // cut by the window: its part inside, as straight pieces within tol
        const kOf = t => e.dur <= 0 ? 1 : VF.ease(e.ease || 0, e.rate || 2, Math.min(1, Math.max(0, (wt(t) - wt(e.t)) / e.dur)));
        const ts = []; for (let k = tick(e0); k <= tick(e1); k++) ts.push(k / TPS); if (ts[ts.length - 1] < e1) ts.push(e1);
        let a = 0; while (a < ts.length - 1) { let b = ts.length - 1;
          for (;;) { const ka = kOf(ts[a]), kb = kOf(ts[b]); let ok = true;
            for (let j = a + 1; j < b && ok; j++) { const f = (ts[j] - ts[a]) / (ts[b] - ts[a]), err = Math.abs(kOf(ts[j]) - (ka + (kb - ka) * f)) * Math.max(Math.abs(e.dx), Math.abs(e.dy)); if (err > tol) ok = false; }
            if (ok) break; b = a + Math.max(1, Math.floor((b - a) / 2)); }
          const dk = kOf(ts[b]) - kOf(ts[a]);
          if (Math.abs(dk) > 1e-9) { add.push(trig(901, xOf(ts[a]), { 51: String(cg), 28: r3(e.dx * dk), 29: r3(e.dy * dk), 10: r3(wt(ts[b]) - wt(ts[a])), 30: "0", 85: "2" })); nT++; }
          a = b; } }
      fx.simStop = simStop; after += c.idx.length * (sOut - sIn);
      rows.push({ n: c.idx.length, from: +sIn.toFixed(2), to: +sOut.toFixed(2), triggers: nT });
    }
    for (const e of ev) del.add(srcOf.get(e));
    report.groups.push({ g, objects: idx.length, chunks: rows.length, seen: rows.filter(r => !r.never).length, moving: [+lo.toFixed(2), +hi.toFixed(2)], work: Math.round(work), after: Math.round(after) });
    report.work.before += work; report.work.after += after;
  }
  report.work.before = Math.round(report.work.before); report.work.after = Math.round(report.work.after);
  if (!report.groups.length) return { report, level: null };
  const level = R0.level;
  objs.forEach((q, i) => { const cg = addGroup.get(i); if (cg == null) return; const p = q.props = q.props || {}; p[57] = groupsOf(q).concat(cg).join("."); });
  level.objects = level.objects.filter((q, i) => !del.has(i)).concat(add);
  report.removed = [...del].filter(i => i != null).length; report.added = add.length;
  // a trigger fires on the tick the player passes its x, which can be a tick after the moment it was placed for: a lock that
  // starts a tick late misses a tick of camera travel. Measure each chunk against the original in the new level and put what
  // is off (the median over its window) into its jump
  if (o.correct !== false && fixes.length) {
    const tmp = require("path").join(require("os").tmpdir(), "chunkmove_" + process.pid + ".gdlvl"); writeGdlvl(tmp, R0.rec, level);
    const Q = SV.prepare(tmp, { R: readGdlvl(tmp), events: P.route.events }); let worst = 0;   // the same presses: the new file has no route of its own
    for (const f of fixes) { const dx = [], dy = [];
      for (let t = f.sIn + 0.05; t < Math.min(f.sOut, f.simStop); t += 0.1) { const a = VF.groupOffset(V, f.g, t) || [0, 0], b = VF.groupOffset(Q.V, f.cg, t) || [0, 0]; dx.push(a[0] - b[0]); dy.push(a[1] - b[1]); }
      const med = v => { if (!v.length) return 0; const w = v.slice().sort((p, q) => p - q); return w[w.length >> 1]; }, cx = med(dx), cy = med(dy);
      if (Math.abs(cx) > 0.05 || Math.abs(cy) > 0.05) { const p = f.jt.props; p[28] = r3(+p[28] + cx); p[29] = r3(+p[29] + cy); }
      const spread = Math.max(...dx.map(v => Math.abs(v - cx)), ...dy.map(v => Math.abs(v - cy)), 0); worst = Math.max(worst, spread);
      if (spread > 2) report.warnings.push(`group ${f.g} chunk ${f.cg}: off by up to ${spread.toFixed(1)} units inside its window after the fix`); }
    report.worstAfterFix = +worst.toFixed(2); try { fs.unlinkSync(tmp); } catch (e) {} }
  // last, GD's own camera height for the camera-y locks that ran before a chunk came in (--cam): after the check against the sim
  let gdMax = 0;
  for (const f of fixes) if (f.gdAdj[1]) { const p = f.jt.props; p[29] = r3(+p[29] + f.gdAdj[1]); gdMax = Math.max(gdMax, Math.abs(f.gdAdj[1])); }
  if (o.cam) report.gdCameraY = +gdMax.toFixed(2);
  return { report, level, rec: R0.rec };
}

if (require.main === module) {
  const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const file = argv[0], rf = arg("--route");
  if (!file || !rf) { console.log("usage: node tools/chunkmove.js <level.gdlvl> --route r.json [--out o.gdlvl] [--cam gd.jsonl] [--min 3000] [--chunk 120] [--margin 120] [--pad 0.25] [--tol 0.5] [--dry]"); process.exit(1); }
  let ev = JSON.parse(fs.readFileSync(rf, "utf8")); ev = ev.events || ev;
  const r = chunkmove(file, { events: ev, cam: arg("--cam"), min: +arg("--min", 3000), chunk: +arg("--chunk", 120), margin: argv.includes("--margin") ? +arg("--margin") : undefined, pad: argv.includes("--pad") ? +arg("--pad") : undefined, tol: +arg("--tol", 0.5) });
  console.log(JSON.stringify(Object.assign({}, r.report, { groups: r.report.groups }), null, 1));
  if (r.level && !argv.includes("--dry")) { const out = arg("--out", file); writeGdlvl(out, r.rec, r.level); console.log("wrote " + out); }
}
module.exports = { chunkmove };
