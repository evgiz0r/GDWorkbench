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
// runs it on a written level. Test: node tests/towerseal.js.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const SL = require("./slides.js"), BR = require("./bandroof.js");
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
    const S = BR.solidify({ header, objects: objs }, events, { all: true, only: q });
    const add = S.added; if (!add.length) continue;
    const ok = clears(objs.concat(add), header, events);
    log.push(`band ${S.spans[0]}: ${ok ? "made solid (" + add.filter(b => b.id === 1).length + " blocks)" : "left open (a block there kills the route)"}`);
    if (ok) { objs = objs.concat(add); added.push(...add); } }
  // 2. slides left: a hung / standing block column on the slide's path
  for (let round = 0; round < (o.rounds ?? 6); round++) {
    const run = clears(objs, header, events); if (!run) { log.push("!! the route died: stop"); break; }
    const w = GD.makeWorld(objs, header), sl = SL.slides(GD, w, events, run.path, { paths: true, every: o.every || 0 });
    if (!sl.length) break;
    const cells = new Set(); for (const q of objs) { const k = kindOf(q); if (k === "solid" || k === "slope" || k === "hazard") cells.add(Math.floor(q.x / 30) + ":" + Math.floor(q.y / 30)); }
    const solidCell = new Set(); for (const q of objs) { const k = kindOf(q); if (k === "solid" || k === "slope") solidCell.add(Math.floor(q.x / 30) + ":" + Math.floor(q.y / 30)); }
    const routeAt = new Map(); for (let i = 0; i < run.path.length; i += 2) { const p = run.path[i], c = Math.floor(p.x / 30); if (!routeAt.has(c)) routeAt.set(c, []); routeAt.get(c).push(p.y); }
    const near = c => [].concat(routeAt.get(c - 1) || [], routeAt.get(c) || [], routeAt.get(c + 1) || []);
    let any = false;
    for (const s of sl) {
      if (s.input === "edge") { log.push(`${s.mode} edge ride at ${s.t0} s: not a fly slide, left to the generators`); continue; }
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
        const o2 = objs.concat(add), r2 = clears(o2, header, events); if (!r2) { if (process.env.TS_DEBUG && s === sl[0]) console.error("kills route", k.c); continue; }
        const same = SL.slides(GD, GD.makeWorld(o2, header), events, r2.path, {}).find(z => Math.abs(z.t0 - s.t0) < 0.05 && z.input === s.input);
        const still = same && same.skipped > s.skipped / 2;
        if (still) { if (process.env.TS_DEBUG && s === sl[0]) console.error("slide stays", k.c); continue; }
        objs = o2; added.push(...add); for (const b of add) { solidCell.add(k.c + ":" + Math.floor(b.y / 30)); cells.add(k.c + ":" + Math.floor(b.y / 30)); }
        log.push(`${s.mode} ${s.input} at ${s.t0}-${s.t1} s (blocks ${s.x0}-${s.x1}, ${s.skipped} presses): ${up ? "hung" : "standing"} column at block ${k.c}, rows ${Math.min(...k.col)}-${Math.max(...k.col)}`);
        done = any = true; break; }
      if (!done) log.push(`${s.mode} ${s.input} at ${s.t0}-${s.t1} s (blocks ${s.x0}-${s.x1}): no column closes it and keeps the route`);
    }
    if (!any) break;
  }
  // 3. a slide that rides a roof (floor) close over the route, with no room for a column (floor 1's ship: the hold rides the
  //    now-solid band roof 1-2 rows over the route): a spike hung on that roof (stood on that floor), tools/slidefix.js
  if (o.spikes !== false) { const r0 = clears(objs, header, events);
    const left0 = r0 ? SL.slides(GD, GD.makeWorld(objs, header), events, r0.path, {}).filter(z => z.input !== "edge") : [];
    if (left0.length) { const F = require("./slidefix.js").fix({ header, objects: objs }, events, { rounds: 4, tier: o.spikeTier || "insane" });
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
