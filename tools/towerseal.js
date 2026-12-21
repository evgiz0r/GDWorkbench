// node tools/towerseal.js <level.gdlvl> [--route r.json] [--dry] [--tiers hard,harder,insane,extreme,extreme] [--pitch 20]
//   -- the tower's flying stretches closed top and bottom with STRUCTURES, so holding (or letting go) never skips them.
//
// Evgeni 2026-12-08 on GDLM 111 (floor 1's ship, 23.5 s): "Full skip. Dont do full relayout. Just make sure to check these and
// fully block top bot with structures. In the tower". Holding from 22.4 s flew the ship up to the room's roof and along it past
// the whole ship (tools/slides.js: 30 presses skipped; 8 slides in the level). Two causes:
//   1. towerlab's seal step made every flying band edge solid (tools/bandroof.js solidify) but took ALL of them back out when
//      one killed the route (v1: 2 of 7 killed, so floor 1's band roof went too). Now each band edge is kept on its own.
//   2. a slide left after that is closed by a structure, never a spike: a block column hung from the solid over the slide
//      (a hold that rides over the route) or stood on the solid under it (a let-go under the route), at a column where the
//      slide runs clear of the route by the tier's room (slidefix OFF_T: 2.5 rows below insane, 1.75 insane, 1.5 extreme), the
//      column's own end kept that far from the route too; kept only when the route still clears and that slide dies.
// The new blocks take their neighbours' colours and covering deco (tools/dressblock.js). Blockers only: no relayout, no new
// mechanics (memory "plan everything on the way": only blockers are added after a piece is made).
// seal(level, events, o) -> {added, log, left}; towerlab --side faces runs it in its seal step, and `towerlab --slides-only`
// runs it on a written level. Test: node tests/winrun.js (its windowed checks).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const SL = require("./slides.js"), BR = require("./bandroof.js"), WR = require("./winrun.js");
const TIERS = ["easy", "normal", "hard", "harder", "insane", "extreme"];
const ROOM = t => { const i = TIERS.indexOf(t); return i < 0 || i < 4 ? 75 : i === 4 ? 52 : 45; };   // units kept clear of the route
const kindOf = q => (GD.objInfo(q.id) || {}).kind;
const clears = (objs, header, events) => { const r = GD.run(GD.makeWorld(objs, header), events); return r.done && !r.dead ? r : null; };

function seal(level, events, o = {}) {
  const header = level.header, log = [], added = [];
  let objs = level.objects.slice();
  const tierAt = o.tierAt || (() => o.tier || "harder");
  if (!clears(objs, header, events)) return { added, log: ["the route does not clear before sealing: nothing done"], left: null };
  // 1. band edges, each kept on its own
  if (o.bands !== false) for (const q of BR.stretches({ header, objects: objs }, events)) {
    let S = BR.solidify({ header, objects: objs }, events, { all: true, only: q }), add = S.added; if (!add.length) continue;
    let ok = clears(objs.concat(add), header, events), how = "";
    // the band edge off the grid: its nearest row reaches into the band, so a route riding the edge dies on it; the row just
    // outside the band instead (it holds the hung blockers / spikes of step 2-3 all the same)
    if (!ok) { const S2 = BR.solidify({ header, objects: objs }, events, { all: true, only: q, outside: true });
      if (S2.added.length && clears(objs.concat(S2.added), header, events)) { S = S2; add = S2.added; ok = true; how = ", the row outside the band"; } }
    log.push(`band ${S.spans[0]}: ${ok ? "made solid (" + add.filter(b => b.id === 1).length + " blocks" + how + ")" : "left open (a block there kills the route)"}`);
    if (ok) { objs = objs.concat(add); added.push(...add); } }
  // 2. slides left: a hung / standing block column on the slide's path
  for (let round = 0; round < (o.rounds ?? 6); round++) {
    let B = WR.base(GD, objs, header, events); if (!B.ok) { log.push("!! the route died: stop"); break; }
    const run = B.run, sl = SL.slides(GD, B.w, events, run.path, { paths: true, every: o.every || 0 });
    if (!sl.length) break;
    const cells = new Set(); for (const q of objs) { const k = kindOf(q); if (k === "solid" || k === "slope" || k === "hazard") cells.add(Math.floor(q.x / 30) + ":" + Math.floor(q.y / 30)); }
    const solidCell = new Set(); for (const q of objs) { const k = kindOf(q); if (k === "solid" || k === "slope") solidCell.add(Math.floor(q.x / 30) + ":" + Math.floor(q.y / 30)); }
    const routeAt = new Map(); for (let i = 0; i < run.path.length; i += 2) { const p = run.path[i], c = Math.floor(p.x / 30); if (!routeAt.has(c)) routeAt.set(c, []); routeAt.get(c).push(p.y); }
    const near = c => [].concat(routeAt.get(c - 1) || [], routeAt.get(c) || [], routeAt.get(c + 1) || []);
    let any = false;
    for (const s of sl) {
      if (s.input === "edge") { log.push(`${s.mode} edge ride at ${s.t0} s: no column (step 2b spikes the edge it rides)`); continue; }
      const up = s.input === "hold";   // a hold rides over the route: hang from above; a let-go under it: stand from below
      const mid = (s.pts[0][0] + s.pts[s.pts.length - 1][0]) / 2, seen = new Set(), cands = [];
      for (const [x, y] of s.pts) { const c = Math.floor(x / 30); if (seen.has(c)) continue; seen.add(c);
        const ys = near(c); if (!ys.length) continue; const room = ROOM(tierAt(y));
        const edgeY = up ? Math.max(...ys) + 15 + room : Math.min(...ys) - 15 - room;   // the column's end, the tier's room off the route
        if (up ? y + 15 < edgeY : y - 15 > edgeY) continue;   // the slide must pass where the column stands
        // the column: from the first free row past edgeY to the solid it hangs from (stands on)
        const r0 = up ? Math.ceil(edgeY / 30) : Math.floor(edgeY / 30) - 1, col = [];
        let r = r0, ok = false;
        // past any structure already standing there (the column fills the gap from it to the band edge: a wall, not a stub)
        for (let n = 0; n < 30 && cells.has(c + ":" + r); n++) r += up ? 1 : -1;
        for (let n = 0; n < 30; n++, r += up ? 1 : -1) { const key = c + ":" + r; if (solidCell.has(key)) { ok = true; break; } if (cells.has(key) || r < 0) { ok = r < 0 && !up; break; } col.push(r); }
        if (process.env.TS_DEBUG && s === sl[0]) console.error("cand", c, "y", (y / 30).toFixed(1), "edge", (edgeY / 30).toFixed(1), "ok", ok, "col", col.join(","));
        if (!ok || !col.length) continue;
        if (up ? Math.min(...col) * 30 > y + 10 : (Math.max(...col) + 1) * 30 < y - 10) continue;   // the column must reach the slide's own path
        cands.push({ c, col, d: Math.abs(c * 30 - mid) }); }
      // earliest first: a hold stopped at its start skips nothing; one stopped late still skips what came before (then the
      // column is kept when it cuts the slide short, and the next round closes what is left)
      cands.sort((a, b) => a.c - b.c);
      let done = false;
      for (const k of cands.slice(0, 80)) {
        const add = k.col.map(r => ({ id: 1, x: k.c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} }));
        // checked over the edit's own window only (tools/winrun.js: from the base run's state where the route first comes
        // near the column, joined back once it is the base run again): a whole-route replay per candidate took 40+ min
        const w2 = WR.worldOf(GD, B, add);
        if (!WR.route(GD, B, add, w2).ok) { if (process.env.TS_DEBUG && s === sl[0]) console.error("kills route", k.c); continue; }
        if (WR.stillSlides(WR.slide(GD, B, add, s, s.prefix, s.k0, w2), s)) { if (process.env.TS_DEBUG && s === sl[0]) console.error("slide stays", k.c); continue; }
        const o2 = objs.concat(add); objs = o2; B = WR.base(GD, objs, header, events); added.push(...add); for (const b of add) { solidCell.add(k.c + ":" + Math.floor(b.y / 30)); cells.add(k.c + ":" + Math.floor(b.y / 30)); }
        log.push(`${s.mode} ${s.input} at ${s.t0}-${s.t1} s (blocks ${s.x0}-${s.x1}, ${s.skipped} presses): ${up ? "hung" : "standing"} column at block ${k.c}, rows ${Math.min(...k.col)}-${Math.max(...k.col)}`);
        done = any = true; break; }
      if (!done) log.push(`${s.mode} ${s.input} at ${s.t0}-${s.t1} s (blocks ${s.x0}-${s.x1}): no column closes it and keeps the route`);
    }
    if (!any) break;
  }
  // 2b. a slide that rides the band's own edge where that edge is off the 30-unit grid (GDLM 111's ship roofs at y 1658.57 and
  //    2948.57: step 1 puts the solid row just outside the band, 21 units past the edge, so a spike hung from it never reaches
  //    a ship riding the edge, and step 3 found nothing): a spike on that row, scaled so its hitbox reaches 8 units into the
  //    band (base flush on the block), where the route stays the tier's room (then one block) clear of it
  if (o.edgeSpikes !== false) for (let round = 0; round < (o.rounds ?? 10); round++) {
    let B = WR.base(GD, objs, header, events); if (!B.ok) break;
    // ball / spider edge rides too (2026-12-19, the random tower's seed 6: a spider let go on its band's roof rode 13.6 s past
    // 26 presses; the route flips down and back, so a spike hung where the route is down closes it)
    const sl = SL.slides(GD, B.w, events, B.run.path, { paths: true });
    const solidCell = new Set(); for (const q of objs) { const k = kindOf(q); if (k === "solid" || k === "slope") solidCell.add(Math.floor(q.x / 30) + ":" + Math.floor(q.y / 30)); }
    const hazCell = new Set(); for (const q of objs) if (kindOf(q) === "hazard") hazCell.add(Math.floor(q.x / 30) + ":" + Math.floor(q.y / 30));
    let any = false;
    for (const sd of sl) {
      const st = B.run.path[sd.k0]; if (!st || !isFinite(st.ceilY)) continue;
      const up = sd.pts.reduce((a, p) => a + (p[1] - p[2]), 0) > 0, line = up ? st.ceilY : st.floorY;
      if (!isFinite(line) || (!up && line <= 0)) continue;
      const rides = sd.pts.filter(p => Math.abs(p[1] - (up ? line - 15 : line + 15)) < 4).length;
      if (rides < sd.pts.length / 3) continue;
      const row = up ? Math.ceil(line / 30 - 1e-6) : Math.floor(line / 30 + 1e-6) - 1, face = up ? row * 30 : (row + 1) * 30;
      const sc = Math.max(1, Math.ceil((Math.abs(face - line) + 8) / 21 * 20) / 20), tip = up ? face - 21 * sc : face + 21 * sc;
      const cy = up ? face - 15 * sc : face + 15 * sc, tier = tierAt(line);
      let done = false;
      for (const room of [ROOM(tier), 30]) {
        const seen = new Set();
        for (const [x] of sd.pts) { const c = Math.floor(x / 30); if (seen.has(c)) continue; seen.add(c);
          if (!solidCell.has(c + ":" + row) || hazCell.has(c + ":" + (up ? row - 1 : row + 1))) continue;
          const ys = []; for (let t = 0; t < B.xy.length; t += 2) { const [X, Y] = B.xy[t]; if (Math.abs(X - (c * 30 + 15)) < 45 && Math.abs(Y - line) < 300) ys.push(Y); }
          if (!ys.length || (up ? Math.max(...ys) + 15 + room > tip : Math.min(...ys) - 15 - room < tip)) continue;
          const add = [{ id: 8, x: c * 30 + 15, y: +cy.toFixed(2), rot: up ? 180 : 0, flipX: false, flipY: false, props: sc > 1 ? { 128: String(sc), 129: String(sc) } : {} }];
          const w2 = WR.worldOf(GD, B, add);
          if (!WR.route(GD, B, add, w2).ok) continue;
          const r = WR.slide(GD, B, add, sd, sd.prefix, sd.k0, w2);
          if (r.skipped >= 3 && r.secs >= 1 && r.skipped >= sd.skipped) continue;   // it must at least cut the slide short
          objs = objs.concat(add); added.push(...add); hazCell.add(c + ":" + (up ? row - 1 : row + 1)); B = WR.base(GD, objs, header, events);
          log.push(`${sd.mode} ${sd.input} at ${sd.t0} s riding the band ${up ? "roof" : "floor"} (${sd.skipped} presses): ${up ? "hung" : "standing"} spike x${sc} at block ${c}${room === 30 ? " (one block of room)" : ""}`);
          done = any = true; break; }
        if (done) break; }
    }
    if (!any) break;
  }
  // 3. a slide that rides a roof (floor) close over the route, with no room for a column (floor 1's ship: the hold rides the
  //    now-solid band roof 1-2 rows over the route): a spike hung on that roof (stood on that floor), tools/slidefix.js
  if (o.spikes !== false) { const r0 = clears(objs, header, events);
    const left0 = r0 ? SL.slides(GD, GD.makeWorld(objs, header), events, r0.path, {}).filter(z => z.input !== "edge") : [];
    if (left0.length) { const F = require("./slidefix.js").fix({ header, objects: objs }, events, { rounds: 10, tier: o.spikeTier || "insane" });
      if (F.added.length) { const sp = F.added.map(q => ({ id: 8, x: q.c * 30 + 15, y: q.r * 30 + 15, rot: q.rot, flipX: false, flipY: false, props: {} }));
        objs = objs.concat(sp); added.push(...sp); }
      for (const l of F.log) log.push("spike: " + l); } }
  const run = clears(objs, header, events);
  const left = run ? SL.slides(GD, GD.makeWorld(objs, header), events, run.path, {}) : null;
  return { added, log, left, objects: objs };
}

// dress what seal() added: band rows as runs, columns block by block (their neighbours' colours + covering deco)
function dress(level, added) {
  const DB = require("./dressblock.js");
  const rows = added.filter(q => q.id === 211).map(q => { const w = 30 * +q.props[128]; return { x0: q.x - w / 2 + 15, x1: q.x + w / 2 - 15, y: q.y }; });
  const a = rows.length ? DB.dressRun(level, rows) : 0, b = DB.dressPlain(level);
  const c = added.some(q => q.id === 8) ? require("./barehaz.js").dress(level.objects, level.header) : 0;
  return a + b.added + (+c || 0);
}
module.exports = { seal, dress };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const f = a.find((x, i) => !x.startsWith("--") && !["--route", "--tiers", "--pitch"].includes(a[i - 1]));
  if (!f) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const R = readGdlvl(f), rf = opt("--route", f.replace(/\.gdlvl$/, ".planned.json")), events = JSON.parse(fs.readFileSync(rf, "utf8")).events;
  const tiers = opt("--tiers", "hard,harder,insane,extreme,extreme").split(","), pitch = +opt("--pitch", 20) * 30;
  const S = seal(R.level, events, { tierAt: y => tiers[Math.max(0, Math.min(tiers.length - 1, Math.floor(y / pitch)))], every: +opt("--every", 0) });
  for (const l of S.log) console.log("  " + l);
  console.log(`${R.name}: ${S.added.length} block(s) added; ${S.left ? S.left.length + " slide(s) left" : "ROUTE BROKEN"}`);
  for (const s of S.left || []) console.log(`   left: ${s.t0}-${s.t1} s, blocks ${s.x0}-${s.x1}, ${s.mode} ${s.input}, ${s.skipped} presses`);
  if (S.added.length && S.left && !a.includes("--dry")) { R.level.objects = S.objects; const n = dress(R.level, S.added);
    writeGdlvl(f, R.rec, R.level); console.log(`wrote ${f} (+${n} deco on the new blocks, ${R.level.objects.length} objects)`); }
}
