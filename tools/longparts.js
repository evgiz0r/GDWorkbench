#!/usr/bin/env node
// node tools/longparts.js <spec.json> --plan specs/<base>.parts.json [--only id,id] [--write] [--route r.json] [--pic dir]
//
// LONGER PARTS AND PHRASES THAT COME BACK, IN A BUILT LEVEL, NOTHING MOVED IN TIME (Evgeni 2026-12-23 on the full Hellgate: "robot and
// cube ... way too short, and those joins just look like cost a lot of clicks that we could have", "they could even continue between
// sections", "some small repetitions ... similar gameplays reappears, or some effect that is repeating in music also reappears in the
// gameplay", "not to break the transition timings"). A part takes over the columns of the sections it runs through: the mode portals,
// gravity and size portals inside it go, SPEED PORTALS STAY WHERE THEY ARE (on their beat, moved up or down to where the route is), so x
// over time is the same as before and every change after it keeps its beat. The part is made of PIECES, one after the other, each
// starting on the row the one before left on, with no join between them:
//   {type, to: <level s>, tier, seeds, opts}     a section type's piece up to that second (toSpeed: true = up to the next speed portal)
//   {echo: true, of: <piece index>, to}          the same gameplay again (columns copied, up or down by whole rows to where the player is, its
//                                                presses on the song's beats): use it where the music repeats (tools/songrepeat.py)
// Plan: {parts: [{id, from: <section i>, to: <section i>, pieces, lead?: <columns kept behind the gate, 2, flying 3>}]}. The part begins at the
// first section's mode portal (which becomes the part's mode), or with `after: <level s>` in the middle of a section of the same mode.
// A piece may have `repairs` (presses the solver may move, 3; 4 for the last one) and the last one `tail` (plain columns to the next
// portal: 4 on the ground, 7 for a wave, 0 for none). LPDBG=<file.png>: a picture of the first piece that fails, round its death.
// Every piece is replayed in the real physics as it is put; the last one must carry the rest of the route (few small repairs).
// Module: build(L, part) -> {ok, L'}; L from tools/swapsection.js load().
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD } = require("./io.js"), M = require("./make.js"), HP = require("./handpolish.js"), SG = require("./sectiongen.js"), DT = require("./designthemes.js"),
  PR = require("../lib/planreplay.js"), SS = require("./seedsolve.js"), JS = require("./joinseal.js"), SW = require("./swapsection.js");
const TPS = 240, MODE_ID = { cube: 12, ship: 13, ball: 47, ufo: 111, wave: 660, robot: 745, spider: 1331, swing: 1933 }, IS_MODE = new Set(Object.values(MODE_ID)), IS_SPEED = new Set([200, 201, 202, 203, 1334]), IS_FLIP = new Set([10, 11, 99, 101]);
const FLY = new Set(["ship", "wave", "ufo", "swing"]), CAM = new Set([1913, 1916]), DESIGN = { size: 0, speedIn: 0, menu: { portal: 0 } }, CPS = 311.58 / 30, SPEEDS = [0.807, 1, 1.243, 1.502, 1.849], quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const modeOfType = t => ({ stepcube: "cube", stepball: "ball", steprobot: "robot", stepspider: "spider", smoothship: "ship", smoothswing: "swing", motifwave: "wave" })[t] || null;
const colOf = e => Array.isArray(e) && e[0] !== "pattern" && typeof e[1] === "number" ? e[1] + 0.5 + ((e[3] && e[3].dx) || 0) / 30 : null;
const idOf = e => !Array.isArray(e) ? 0 : typeof e[0] === "number" ? e[0] : e[0] === "block" ? 1 : (M.toObj(e) || {}).id;
const rowOf = y => Math.round((y - 15) / 30);
const evOf = ps => { const ev = []; let last = -1; for (const p of ps.slice().sort((a, b) => a.a - b.a)) { if (p.a <= last + 1) continue; const b = Math.max(p.b, p.a + 2); ev.push({ type: "press", tick: p.a }, { type: "release", tick: b }); last = b; } return ev; };
function build(L, part, o = {}) {
  const say = o.quiet ? () => {} : console.log, { spec } = L, X = L.run.path, at = x => X.findIndex(p => p.x >= x), info = spec.sectionsInfo, A = info.find(s => s.i === part.from), Z = info.find(s => s.i === part.to), first = info.indexOf(A);
  const mode = modeOfType(part.pieces.find(p => p.type).type), g = spec.grid || {}, hb = 60 / (g.bpm || 120) / 2, g0 = (g.t0 || 0) - (spec.offset || 0), endC = Z.to;
  // where it begins: a second in the middle of a part of the same mode, or two columns behind the first section's mode portal
  let i0, gateC = null; if (part.after != null) { i0 = Math.round(part.after * TPS); if (!FLY.has(mode)) while (i0 > 1 && !(X[i0].grounded && X[i0 - 10].grounded)) i0--; }   // from the last floor he stood on
  else { i0 = Math.max(1, at((first ? info[first - 1].to - 1 : 0) * 30)); const m = X[i0].mode; while (X[i0] && X[i0].mode === m) i0++;
    // the part before may have taken this one's old mode, so nothing changes at its portal: the portal itself says where
    const door = L.objs.filter(q => IS_MODE.has(q.id) && q.x / 30 > A.from - 1.6 && q.x / 30 < A.from + 12).sort((a, b) => a.x - b.x)[0]; if (door && (!X[i0] || X[i0].x > door.x + 45)) i0 = at(door.x - 31);
    gateC = X[i0].x / 30; }
  const c0 = Math.round(part.after != null ? X[i0].x / 30 : gateC + (part.lead ?? (FLY.has(mode) ? 3 : 2)));
  const runC = FLY.has(mode) && gateC != null ? Math.floor(gateC + 0.1) : null;   // a flying part's run-up starts under its gate
  // out with the old: everything in the part's columns but its speed portals; the gate's mode portal becomes the part's
  const inPart = (id, c) => !IS_SPEED.has(id) && c < endC && (c >= c0 || (CAM.has(id) && c >= (gateC ?? c0) - 3) || (runC != null && c > runC && !(IS_FLIP.has(id) && c < gateC + 1.6))), gateMode = (id, c) => gateC != null && (IS_MODE.has(id) || id === 10 || id === 11 || IS_SPEED.has(id)) && Math.abs(c - gateC) < 1.6;   // the mode portal, and the gravity and speed portals beside it (a small wave flies past them where a ship did not)
  // the gate's portal in the way of the route: GD sets a flying mode's band from the portal's height
  const gy = gateC != null ? +X[i0].y.toFixed(1) : 0, gateId = id => IS_MODE.has(id) ? MODE_ID[mode] : id, gateRow = e => [gateId(idOf(e)), e[1], rowOf(gy), Object.assign({}, e[3], { dy: +(gy - 15 - 30 * rowOf(gy)).toFixed(1) })];
  let rows = spec.objects.filter(e => { const c = colOf(e); return c == null || !inPart(idOf(e), c) || gateMode(idOf(e), c); }).map(e => gateMode(idOf(e), colOf(e) ?? -99) ? gateRow(e) : e);
  let objs = L.objs.filter(q => !inPart(q.id, q.x / 30) || gateMode(q.id, q.x / 30)).map(q => gateMode(q.id, q.x / 30) ? Object.assign({}, q, { id: gateId(q.id), y: gy }) : q);
  const runUp = []; if (gateC != null && FLY.has(mode)) { const r = Math.floor((X[i0].y - 15) / 30 + 0.05), up = (d, k) => { const l = []; for (let c = runC + k; c < c0; c++) { for (let q = Math.max(0, r - d - 3); q < r - d; q++) l.push(["block", c, q]); if (mode === "wave" && r - d > 0) l.push([1755, c, r - d, { props: { 129: "3" } }]); } return l; };
    // he may come up a slope to the gate: a floor whose front he would run into starts later, or a row lower
    const lives = l => { const q = GD.run(GD.makeWorld(objs.concat(l.map(e => M.toObj(e))), L.header), evOf(HP.pressesOf(L.ev).filter(p => p.a < i0).map(p => ({ a: p.a, b: Math.min(p.b, i0 + 6) }))), { until: at(c0 * 30) + 1 }).path; return !q[q.length - 1].dead; };
    runUp.push(...([[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]].map(v => up(...v)).find(lives) || up(0, 0)));
    rows = rows.concat(runUp); objs = objs.concat(runUp.map(e => M.toObj(e))); }
  const speedIn = objs.filter(q => IS_SPEED.has(q.id) && q.x / 30 >= c0 && q.x / 30 < endC), P0 = HP.pressesOf(L.ev), t1 = at(endC * 30), before = P0.filter(p => p.a < i0).map(p => ({ a: p.a, b: gateC != null ? Math.min(p.b, i0 + 6) : p.b })), tK = mode === "wave" ? at((endC - 2.2) * 30) : t1, after = P0.filter(p => p.a >= tK), exitRow = rowOf(X[after.length ? Math.min(t1, after[0].a) : t1].y);   // a wave keeps the old press that hops out of the level bit at its end
  // a speed portal inside the part: across the route wherever a piece takes it
  const reSpeed = (list, p) => list.map(q => { if (!speedIn.some(s => s.x === q.x)) return q; if (!IS_SPEED.has(q.id)) return q; const s = p.find(v => v.x >= q.x); return s ? Object.assign({}, q, { y: s.y, props: Object.assign({}, q.props, { 3: String(+s.y.toFixed(2)) }) }) : q; });
  // the door the part leaves by: the next section's floor and roof at its first columns
  const solidAt = L.objs.filter(q => q.id === 1 && q.x / 30 > endC && q.x / 30 < endC + 2), yE = X[t1].y, doorF = Math.max(-1, ...solidAt.filter(q => q.y < yE - 15).map(q => Math.round((q.y + 15) / 30))), doorR = Math.min(99, ...solidAt.filter(q => q.y > yE + 15).map(q => Math.round((q.y - 15) / 30)));
  let mine = [], done = [], ca = c0; const bigGoal = Math.min(X[X.length - 1].x, ((info[info.indexOf(Z) + 1] || Z).to) * 30);
  // under a raised piece: solid down to the level's bottom, so nobody runs along underneath it
  const found = (a, b, rl) => { const out = []; for (let c = a; c < b; c++) for (let r = 0; r < rl; r++) out.push(["block", c, r]); return out; };
  const world = list => GD.makeWorld(list, L.header), to = (w, ev, x) => GD.run(w, ev, { until: at(x) + 4 });
  let cur = GD.run(world(objs), evOf(before), { until: at(ca * 30) + 1 }).path;
  if (cur[cur.length - 1].dead) { if (process.env.LPDBG) { const PP = require("./playpic.js"); PP.save(PP.picture([{ objs, header: L.header, w: world(objs), events: evOf(before), a: ca - 16, b: ca + 6 }], 24), process.env.LPDBG); } say(`${part.id}: the way in dies at column ${(cur[cur.length - 1].x / 30).toFixed(1)}`); return { ok: false }; }
  for (let k = 0; k < part.pieces.length; k++) {
    const p = part.pieces[k], last = k === part.pieces.length - 1, tA = at(ca * 30), nextSpeed = speedIn.map(q => Math.round(q.x / 30)).find(c => c > ca + 6), cb = p.toSpeed && nextSpeed ? nextSpeed : last && p.to == null ? endC : Math.round(X[Math.round(p.to * TPS)].x / 30), W = cb - ca, dx = (X[tA + 30].x - X[tA].x) / 30, sp = SPEEDS.reduce((b, s) => Math.abs(s * CPS * 30 / TPS - dx) < Math.abs(b * CPS * 30 / TPS - dx) ? s : b, 1), inS = cur.find(s => s.x >= ca * 30) || cur[cur.length - 1], inRow = FLY.has(mode) ? Math.floor((inS.y - 15) / 30 + 0.2) : rowOf(inS.y), secs = (at(cb * 30) - tA) / TPS, cand = [];
    const tryPut = (add, ps, tag) => { let list = objs.concat(add.map(e => M.toObj(e)).filter(Boolean)); let fixed = 0, pr = before.concat(mine, ps), w = world(list), r = to(w, evOf(pr), cb * 30);
      if (speedIn.length) { const l2 = reSpeed(list, r.path); w = world(l2); const r2 = to(w, evOf(pr), cb * 30); list = l2; r = r2; }
      if (r.dead) { const pf = z => z.path[z.path.length - 1].x >= cb * 30, q = quiet(() => SS.solveSeeded(w, pr.map(v => ({ t: v.a / TPS, hold: (v.b - v.a) / TPS })), { maxRepairs: p.repairs ?? 3, repairMs: 4000, through: pf }));
        if (!q.ok && process.env.LPDBG && !build.dbg) { build.dbg = 1; const PP = require("./playpic.js"); PP.save(PP.picture([{ objs: list, header: L.header, w, events: evOf(pr), a: Math.max(ca - 14, r.path[r.path.length - 1].x / 30 - 25), b: Math.min(cb + 4, r.path[r.path.length - 1].x / 30 + 12) }], 24), process.env.LPDBG); }
        if (!q.ok) return { why: `dies at column ${(r.path[r.path.length - 1].x / 30).toFixed(1)}` };
        fixed = q.repairs; r = to(w, q.events, cb * 30); ps = HP.pressesOf(q.events).filter(v => v.a >= tA - 2 && v.a < at(cb * 30)); pr = before.concat(mine, ps); }
      const e = r.path[r.path.length - 1];
      if (Math.abs(e.x - X[Math.min(X.length - 1, e.tick)].x) > 12) return { why: `${((e.x - X[e.tick].x) / 30).toFixed(1)} columns off its time: a speed portal missed` };
      if (e.grav !== inS.grav && !last && !FLY.has(mode)) return { why: "ends upside down" };
      if (!last && FLY.has(mode) && e.ceilY - e.floorY > 0 && Math.min(e.y - e.floorY, e.ceilY - e.y) < 75) return { why: `ends ${(Math.min(e.y - e.floorY, e.ceilY - e.y) / 30).toFixed(1)} rows from the band's edge` };
      if (!last) return { list, ps, path: r.path, repairs: fixed };
      const all = pr.concat(after), full = GD.run(w, evOf(all), { until: at(bigGoal - 1) + 6 }), fe = full.path[full.path.length - 1]; if (!full.dead && (full.done || fe.x >= bigGoal - 1)) return { list, ps, path: r.path, events: evOf(all), repairs: fixed };
      const q = quiet(() => SS.solveSeeded(w, all.map(v => ({ t: v.a / TPS, hold: (v.b - v.a) / TPS })), { maxRepairs: p.repairs ?? 4, repairMs: 6000, through: z => z.path[z.path.length - 1].x >= bigGoal }));
      return q.ok ? { list, ps, path: r.path, events: q.events, repairs: fixed + q.repairs } : { why: `the way out dies at column ${(fe.x / 30).toFixed(1)}` }; };
    if (p.echo) {
      const src = done[p.of ?? k - 1], d = ca - src.ca, up = inRow - src.inRow, len = Math.min(cb, ca + src.cb - src.ca) - ca, shiftT = tA - src.tA, beatT = Math.round(shiftT / (hb * TPS)) * hb * TPS;
      const add = src.add.filter(e => { const c = colOf(e); return c != null && c < src.ca + len; }).map(e => { const q = e.slice(); q[1] += d; if (typeof q[2] === "number") q[2] += up; return q; }).filter(q => !(typeof q[2] === "number" && q[2] < 0)), base = found(ca, cb, src.rl + up);
      for (const sh of [beatT, shiftT, (beatT + shiftT) / 2]) { const ps = src.ps.filter(q => q.a < src.tA + len * 30 / dx).map(q => ({ a: Math.round(q.a + sh), b: Math.round(q.b + sh) })), r = tryPut(add.concat(base), ps); if (!r.why) { cand.push(Object.assign(r, { add, base, rl: src.rl + up, score: 0, tag: `echo of piece ${p.of ?? k - 1}${up ? `, ${up} rows ${up > 0 ? "up" : "down"}` : ""}, presses ${Math.round((sh - beatT) / TPS * 1000)} ms off the repeat` })); break; } else say(`   ${part.id}.${k} echo: ${r.why}`); }
    } else {
      const zeroT = tA / TPS, beats = []; for (let q = Math.ceil((zeroT - g0) / hb); g0 + q * hb < (at(cb * 30)) / TPS + 0.2; q++) beats.push({ t: +((g0 + q * hb - zeroT) * sp).toFixed(4), s: q % 8 === 0 ? 1 : q % 2 === 0 ? 0.7 : 0.35 });
      const up = FLY.has(mode) ? 0 : 1, ent = Math.max(0, Math.min(4, inRow - up)), [s0, s1] = String(p.seeds || "1-8").split("-").map(Number);
      for (let seed = s0; seed <= (s1 || s0); seed++) {
        const tail = last && (mode === "cube" || mode === "robot" || mode === "wave") && p.tail !== 0 ? (p.tail ?? (mode === "wave" ? 7 : 4)) : 0, go = Object.assign({ cols: W - tail, seed, tier: p.tier || A.tier, entry: ent, speed: sp, window: false, releaseWin: true, beats }, p.type === "motifwave" ? { bpm: g.bpm } : {}, FLY.has(mode) ? { speedGates: 0 } : {}, FLY.has(mode) && k ? { zoom: 1 } : {}, last && p.to == null ? { exit: exitRow - inRow + ent + up, ...(FLY.has(mode) && doorF >= 0 ? { exitFloor: doorF - inRow + ent } : {}), ...(FLY.has(mode) && doorR < 99 ? { exitRoof: doorR - inRow + ent } : {}) } : {}, p.opts || {}, FLY.has(mode) ? {} : { design: Object.assign({}, DESIGN, (p.opts || {}).design || {}) });
        let z = null, err = ""; try { z = quiet(() => SG.make(p.type, go)); } catch (e) { err = e.message; } if (!z || !z.map || !z.presses || z.planDies) { say(`   ${part.id}.${k} seed ${seed}: no piece ${err}`); continue; }
        const col0 = z.map.map(l => l[0]).reverse(), top0 = Math.max(0, col0.findIndex(c => c !== "#")), rl = inRow - top0, add = DT.withOffsets(DT.sampleOf(z.map), z.offsets || {}).filter(Array.isArray).map(e => { const q = e.slice(); q[1] += ca; if (typeof q[2] === "number") q[2] += rl; return q; }).filter(q => q[2] >= 0); const pre = gateC != null && !k ? Math.min(0, (gateC - ca) * 30 - 45) : 0;
        for (const f of z.free || []) { if (k && CAM.has(f.id)) continue; add.push(...PR.freeCells([CAM.has(f.id) && f.x < 0 ? Object.assign({}, f, { x: Math.min(f.x, pre) }) : Object.assign({}, f, { y: f.y + 30 * rl })], ca)); }
        if (mode === "wave" && last) for (let c = W - tail - 6; c < W - tail; c++) { const col = z.map.map(l => l[c]).reverse(), f = col.findIndex(q => q !== "#"); if (f + rl > 0 && col[f] === ".") add.push([1755, ca + c, rl + f, { props: { 129: "3" } }]); }
        const base = found(ca, cb - tail, rl);
        // a wave's walls begin a few columns behind its gate: the roof carried back to the gate, or a held button rides out over the whole
        // picture (2026-12-23: held, it lived 12.3 s past 19 clicks). D tiles where a hold gets in its first 0.6 s
        if (mode === "wave" && !k && runC != null) { const H = z.map.length, roof = c => { let r = H - 1; while (r >= 0 && z.map[H - 1 - r][c] !== "#") r--; if (r < 0) return null; let q = r; while (q > 0 && z.map[H - 1 - (q - 1)][c] === "#") q--; return q > top0 + 3 ? { lo: q, hi: r } : null; }, c1 = [...Array(16).keys()].find(c => roof(c)), R0 = c1 != null && roof(c1);
          if (R0) for (let c = runC - ca + 1; c < c1; c++) { for (let r = R0.lo; r <= R0.hi; r++) add.push(["block", ca + c, r + rl]); if (c - (runC - ca) < 0.6 * sp * CPS) add.push([1755, ca + c, R0.lo + rl - 1, { props: { 129: "3" } }]); } }
        // a wave leaves down (or up) one straight 45-degree way with a level bit to the door
        if (tail && mode === "wave") { const y0 = Math.round(z.path[z.path.length - 1][1] + rl), d = exitRow - y0, n = Math.min(Math.abs(d), tail - 1), u = Math.sign(d), H = 1 + Math.max(y0, exitRow) + 8, cells = Array.from({ length: H }, () => Array(tail).fill("."));
          for (let c = 0; c < tail; c++) { const f = y0 + u * Math.min(c, n), f2 = y0 + u * Math.min(c + 1, n), F = f - 1, F2 = f2 - 1, R = f + 3, R2 = f2 + 3; for (let r = 0; r < Math.min(F, F2) + (c >= n ? 1 : 0); r++) cells[r][c] = "#"; for (let r = Math.max(R, R2); r < H; r++) cells[r][c] = "#";
            if (F2 > F && F >= 0) cells[F][c] = "/"; if (F2 < F && F2 >= 0) cells[F2][c] = "\\"; if (R2 > R) cells[R][c] = "r"; if (R2 < R) cells[R2][c] = "7"; if (c >= n) cells[f][c] = "D"; }
          for (const e of DT.sampleOf(cells.reverse().map(l => l.join(""))).filter(Array.isArray)) { const q = e.slice(); q[1] += cb - tail; add.push(q); }
          if (d > 0) z.presses.push([(cb - tail - ca), (cb - tail - ca) + n]); }
        else if (tail) { const top = Math.max(...add.filter(e => e[0] === "block" || e[0] === 1).map(e => e[2])), r0 = Math.min(exitRow, doorF >= 0 ? doorF : exitRow); for (let c = cb - tail; c < cb; c++) { for (let r = 0; r < r0; r++) add.push(["block", c, r]); for (let r = Math.max(r0 + 7, Math.min(top, Math.max(inRow, exitRow) + 6)); r <= top; r++) add.push(["block", c, r]); } }
        const ps = z.presses.map(q => { const a = [].concat(q), x = tA + Math.round(a[0] * 30 / dx); return { a: x, b: a.length > 1 ? Math.max(x + 1, tA + Math.round(a[1] * 30 / dx)) : x + 2 }; }), off = ps.map(q => { const v = (q.a / TPS - g0) / hb; return Math.abs(v - Math.round(v)) * hb; }), on = off.filter(v => v < 0.045).length / (off.length || 1);
        const r = tryPut(add.concat(base), ps), sc = SW.score(z, secs) + on, idle = (() => { let m = 0, pv = tA; for (const q of ps) { m = Math.max(m, q.a - pv); pv = q.b; } return Math.max(m, last ? 0 : at(cb * 30) - pv) / TPS; })();
        say(`   ${part.id}.${k} seed ${seed}: ${ps.length} presses in ${secs.toFixed(1)} s, ${Math.round(100 * on)}% on beats, longest wait ${idle.toFixed(2)} s, score ${(sc - Math.max(0, idle - 0.9)).toFixed(2)} ${r.why || "ok" + (r.repairs ? `, ${r.repairs} repair(s)` : "")}`);
        if (!r.why) cand.push(Object.assign(r, { add, base, rl, z, score: sc - Math.max(0, idle - 0.9) - 0.3 * r.repairs, tag: `${p.type} seed ${seed}` })); }
    }
    if (!cand.length) { say(`${part.id}: piece ${k} finds nothing`); return { ok: false, piece: k }; }
    const best = cand.sort((a, b) => b.score - a.score)[0]; say(`${part.id}.${k} columns ${ca}-${cb} (${secs.toFixed(1)} s, ${sp}x) from row ${inRow}: ${best.tag}`);
    done.push({ ca, cb, tA, inRow, rl: best.rl, add: best.add, ps: best.ps, tag: best.tag }); mine = mine.concat(best.ps); objs = best.list; rows = rows.concat(best.add, best.base || []); cur = best.path; if (best.z && best.z.colours) spec.channels = Object.assign({}, spec.channels || {}, best.z.colours); ca = cb; if (last) L.ev = best.events; }
  // the spec's own speed portals follow
  rows = rows.map(e => { if (colOf(e) == null || !IS_SPEED.has(idOf(e))) return e; const q = objs.find(b => b.id === idOf(e) && Math.abs(b.x - (M.toObj(e) || {}).x) < 0.5), y0 = (M.toObj(e) || {}).y; if (!q || Math.abs(q.y - y0) < 0.5) return e; const f = e.slice(); f[3] = Object.assign({}, f[3], { dy: +(((f[3] || {}).dy || 0) + q.y - y0).toFixed(1) }); return f; });
  spec.objects = rows; L.objs = objs; L.w = world(objs); let full = GD.run(L.w, L.ev);
  if (!full.done) { const r = SS.solveSeeded(L.w, HP.pressesOf(L.ev).map(p => ({ t: p.a / TPS, hold: (p.b - p.a) / TPS })), { maxRepairs: 20, repairMs: 20000 }); if (!r.ok) { say(`${part.id}: the rest of the level does not clear`); return { ok: false }; } L.ev = r.events; full = GD.run(L.w, L.ev); }
  L.run = full; spec.seedPresses = HP.pressesOf(L.ev).map(p => ({ t: +(p.a / TPS).toFixed(6), hold: +((p.b - p.a) / TPS).toFixed(6) }));
  // the sections it runs through keep their columns, with the part's mode
  for (const s of info.slice(first, info.indexOf(Z) + 1)) { if (part.after != null && X[i0].x / 30 >= s.to) continue; const type = part.pieces.find(p => p.type).type; s.mode = mode; if (part.after == null || s !== A) { s.type = type; s.part = part.id; s.pieces = done.map(d => ({ from: d.ca, to: d.cb, tag: d.tag })); delete s.swapped; } }
  return { ok: true, L, pieces: done };
}
module.exports = { build };
if (require.main === module) { const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, sf = a[0]; if (!sf || !arg("--plan")) { console.log("node tools/longparts.js <spec.json> --plan parts.json [--only id] [--write] [--route r.json] [--pic dir]"); process.exit(1); }
  const L = SW.load(sf, arg("--route")), plan = JSON.parse(fs.readFileSync(arg("--plan"), "utf8")), only = arg("--only") && arg("--only").split(","); if (!L.run.done) { console.log("the level's own route does not clear: " + L.run.why); process.exit(1); }
  const ends0 = L.run.path.length; for (const part of plan.parts.filter(p => !only || only.includes(p.id))) { const snap = JSON.stringify({ objects: L.spec.objects, info: L.spec.sectionsInfo }), keep = { objs: L.objs, w: L.w, ev: L.ev, run: L.run }, r = build(L, part);
    if (!r.ok) { const s = JSON.parse(snap); L.spec.objects = s.objects; L.spec.sectionsInfo = s.info; Object.assign(L, keep); process.exitCode = 1; continue; }
    console.log(`${part.id} in, the level clears in ${(L.run.path.length / TPS).toFixed(2)} s (was ${(ends0 / TPS).toFixed(2)})`);
    if (arg("--pic")) { const PP = require("./playpic.js"); PP.save(PP.picture(r.pieces.map(d => ({ objs: L.objs, header: L.header, w: L.w, events: L.ev, a: d.ca - 6, b: d.cb + 8 })), 12), path.join(arg("--pic"), part.id + ".png")); }
    if (a.includes("--write")) { fs.writeFileSync(sf, JSON.stringify(L.spec)); if (arg("--route")) fs.writeFileSync(arg("--route"), JSON.stringify({ events: L.ev })); } } }
