// node tools/slidefix.js <spec.json> [--level levels/x.gdlvl] [--dry] [--rounds 4] [--tier harder] [--edge-min 2]  -- block the lazy slides of a BUILT level in its spec
//
// typebuild blocks slides per section seed (blockSlide) while it builds; a slide can still be left in the finished level (the
// short Hellgate v4, 2026-11-30: two ufo holds and a ship release, each skipping 3-4 presses, judge "lazy slide"). This works on
// the finished level and writes the fix into its SPEC, so every later make.js / --look rebuild keeps it:
//   for each slide (tools/slides.js on the level's saved route), the spots on the slide's own path that lie 1.5+ blocks off the
//   route (and 1.3+ blocks from every route point near them; then 1 block off when none of those works) are tried one at a time, earliest first (each tried over its own window, tools/winrun.js): a spike there (hanging,
//   rot 180, when the slide rides over the route; standing when it runs under it) is put in the level, and it is kept
//   when the saved route still clears through it and that slide now dies. Then slides are measured again (a block can open a
//   new one), up to --rounds rounds. The spikes go in the spec's objects as ["spike", col, row, {rot}] with a comment line.
// --edge-min 2 (g211, Hellgate v25: "green orbs which are redundant"): a ball / spider that rolls on along one side past 2
//   presses is closed too, not only past 3; and no spike is kept that takes away timing: every press in the slide's span that could
//   move 25 ms early or late and live to the press after it still can.
// After: node tools/make.js <spec> (the old route still clears, so the solve is incremental and quick).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const SL = require("./slides.js"), WR = require("./winrun.js");
const ROOT = path.join(__dirname, "..");
const OFF = 45, CLEAR = 40;
// by tier (--tier; Evgeni 2026-12-01: "if i just slide on the wall i die"): below insane the blocker sits 2.5 rows off the
// route (a wall brushed near the flight is safe, sectiongen WALL_M), insane 1.75, extreme as before with its 1-block fallback
const OFF_T = t => { const i = ["easy", "normal", "hard", "harder", "insane", "extreme"].indexOf(String(t || "").toLowerCase()); return i < 0 || i >= 5 ? [[OFF, CLEAR], [30, 30]] : i === 4 ? [[52, 50]] : [[75, 70]]; };

function spikeObj(c, r, rot) { return { id: 8, x: c * 30 + 15, y: r * 30 + 15, rot, flipX: false, flipY: false, props: {} }; }

// where a spike at (c, r) may stand, best first. On one half of a pointed top (two slopes meeting) it looks slipped off, and right on the
// point it balances with its corners in the air (GD pictures of the full Hellgate's ship at 203 s, 2026-12-24): half a row down over the
// point its corners meet the slopes and it crowns the spire. Else, and if that one does not hold, the cell it came with
function tip(objects, c, r, rot) {
  const up = rot === 180 ? 1 : -1, y = (r + up) * 30 + 15, own = { c, r }, at = k => objects.find(o => Math.abs(o.x - (k * 30 + 15)) < 2 && Math.abs(o.y - y) < 2 && (GD.objInfo(o.id) || {}).kind === "slope");
  const flip = o => !!(o.flipX || o.props && o.props[4] === "1"), a = at(c); if (!a) return [own];
  const b = at(flip(a) ? c - 1 : c + 1);
  return b && flip(b) !== flip(a) ? [{ c: c + (flip(a) ? -0.5 : 0.5), r: r + up / 2 }, own] : [own];
}

function fix(level, events, o = {}) {
  let objs = level.objects.slice(); const added = [], log = [];
  const EM = o.edgeMin || 3, minOf = s => s.input === "edge" ? EM : 3, SHIFT = 6;   // 6 ticks = 25 ms
  const slidesOf = (w, path, p) => SL.slides(GD, w, events, path, { ...p, min: Math.min(3, EM) }).filter(q => q.skipped >= minOf(q));
  // which presses around a slide can move SHIFT ticks either way and still live to the press after (runs on the world given)
  const freeOf = (w, s) => { const pr = events.filter(e => e.type === "press"), a = s.t0 * 240 - 120, b = s.t1 * 240 + 120, free = new Set();
    pr.forEach((e, i) => { if (e.tick < a || e.tick > b) return; const next = i + 1 < pr.length ? pr[i + 1].tick : e.tick + 240, rel = events.find(q => q.type === "release" && q.tick > e.tick);
      for (const d of [-SHIFT, SHIFT]) { const ev = events.filter(q => q.tick < next).map(q => q === e || q === rel ? { ...q, tick: q.tick + d } : q).sort((x, y) => x.tick - y.tick);
        const p = GD.run(w, ev).path, k = Math.min(next, p.length - 1); if (p.length > k && !p[k].dead && p.length - 1 >= next - 1) free.add(e.tick + "|" + d); } });
    return free; };
  const solidK = (x, y) => objs.some(q => { const k = (GD.objInfo(q.id) || {}).kind; return (k === "solid" || k === "slope") && Math.abs(q.x - x) < 16 && Math.abs(q.y - y) < 16; });
  const solidAt = (x, y) => objs.some(q => { const k = (GD.objInfo(q.id) || {}).kind; return (k === "solid" || k === "hazard" || k === "slope") && Math.abs(q.x - x) < 30 && Math.abs(q.y - y) < 30; });
  for (let round = 0; round < (o.rounds || 4); round++) {
    let B = WR.base(GD, objs, level.header, events);
    if (!B.ok) { log.push("the saved route no longer clears: stop"); break; }
    const w = B.w, run = B.run, sl = slidesOf(w, run.path, { paths: true });
    // a spike tried over its own window only (tools/winrun.js; GDLM 111, 2026-12-08: a whole 190 s route and every slide of
    // the level replayed per spot took 40+ min): the route still clears, and this slide no longer slides at all
    let cur = null, free = null;
    const TR = require("./transitions.js"), chg = []; for (let k = 2; k < run.path.length; k++) if (run.path[k].mode !== run.path[k - 1].mode || !!run.path[k].mini !== !!run.path[k - 1].mini) chg.push(k);
    const tryAdd = add => { const w2 = WR.worldOf(GD, B, add);
      if (!WR.route(GD, B, add, w2).ok) return false;
      const r = WR.slide(GD, B, add, cur, cur.prefix, cur.k0, w2); if (r.skipped >= minOf(cur) && r.secs >= 1) return false;
      if (free) { const f2 = freeOf(w2, cur); if ([...free].some(q => !f2.has(q))) return false; }
      // no spike takes a mode change's half second of grace away (GDLM 130, 2026-12-23: a tap right after ship -> swing met the new spike)
      const bad = w => chg.filter(c => add.some(q => q.x > run.path[c].x - 30 && q.x < run.path[c].x + 700)).reduce((n, c) => n + TR.routeChecks(GD, w, events, run.path.slice(0, c + 3).map((q, i) => i < c - 3 ? null : q), { secs: 0.5 }).filter(q => q.fail).length, 0);
      if (bad(w2) > bad(B.w)) return false;
      objs = objs.concat(add); B = WR.base(GD, objs, level.header, events); return true; };
    if (!sl.length) break;
    let any = false;
    for (const s of sl) {
      cur = s; free = EM < 3 ? freeOf(B.w, s) : null;
      const routeNear = x => run.path.filter((p, i) => i % 4 === 0 && Math.abs(p.x - x) < 60);
      // strict spots first (1.5 blocks off the route), then looser ones (1 block) when none of those works
      const spots = (off, clear) => s.pts.filter(([x, y, ry]) => Math.abs(y - ry) >= off && routeNear(x).every(p => Math.hypot(p.x - x, p.y - y) >= clear && Math.abs(p.y - y) >= clear) && !solidAt(x, y));
      // only spots where the spike stands on something (a block over it to hang from, under it to stand on): a free spike in
      // mid air is a "reversed spike" (Evgeni 2026-11-30; tools/spikebase.js)
      const mounted = ([x, y, ry]) => { const c = Math.floor(x / 30) * 30 + 15, r = Math.floor(y / 30) * 30 + 15, rot = y < ry ? 0 : 180;
        return rot === 180 ? solidK(c, r + 30) : (r - 15 <= 0 || solidK(c, r - 30)); };
      // ship: never on a cliff edge or by a slope (Evgeni 2026-12-01; tools/corridorroom.js edgeOf)
      const edge = s.mode === "ship" ? require("./corridorroom.js").edgeOf(objs, GD) : null;
      const cand = [].concat(...OFF_T(o.tier).map(([a, b]) => spots(a, b))).filter(mounted).filter(([x, y, ry]) => !edge || !edge(Math.floor(x / 30) * 30 + 15, Math.floor(y / 30) * 30 + 15, y < ry));
      // earliest first (GDLM 111, 2026-12-08): a spike near the slide's start cuts it short; one in its middle leaves the
      // first half still skipping 3+ presses, so a 30-press slide was never closed (middle first found nothing in 60 tries)
      cand.sort((a, b) => a[0] - b[0]);
      let done = false;
      const tried = new Set();
      for (const [x, y, ry] of cand) {
        const c = Math.floor(x / 30), r = Math.floor(y / 30); if (r < 0 || tried.has(c + "," + r) || tried.size >= 60) continue; tried.add(c + "," + r);
        // the spike points at the slide from the side it lies on: standing when the slide runs under the route, hanging over it
        const rot = y < ry ? 0 : 180;
        const at = tip(objs, c, r, rot).find(q => tryAdd([spikeObj(q.c, q.r, rot)]));
        if (!at) continue; added.push({ c: at.c, r: at.r, rot, slide: s }); log.push(`${s.mode} ${s.input} at ${s.t0} s (blocks ${s.x0}-${s.x1}, skipped ${s.skipped}): spike at column ${at.c}, row ${at.r}`); done = any = true; break;
      }
      // none on the slide's own path: every empty cell over the slide's span, mounted on a block (hanging under one, standing on
      // one), 1+ block from the route (the short Hellgate's last ship corridor: the hold rides 1 row over the route)
      if (!done) {
        const c0 = Math.floor(s.x0), c1 = Math.ceil(s.x1), rows = s.pts.map(q => Math.floor(q[1] / 30)).concat(s.pts.map(q => Math.floor(q[2] / 30)));
        const opts = [];
        for (let c = c0; c <= c1; c++) for (let r = Math.max(0, Math.min(...rows) - 1); r <= Math.max(...rows) + 1; r++) {
          const x = c * 30 + 15, y = r * 30 + 15; if (solidAt(x, y)) continue;
          const rot = solidK(x, y + 30) ? 180 : solidK(x, y - 30) ? 0 : null; if (rot == null) continue;
          const d = Math.min(...run.path.filter((p, i) => i % 2 === 0 && Math.abs(p.x - x) < 45).map(p => Math.hypot(p.x - x, p.y - y)));
          if (d >= 30) opts.push({ c, r, rot, d }); }
        opts.sort((a, b) => a.c - b.c || b.d - a.d);
        for (const q of opts.slice(0, 80)) {
          const at = tip(objs, q.c, q.r, q.rot).find(p => tryAdd([spikeObj(p.c, p.r, q.rot)])); if (!at) continue; Object.assign(q, at);
          added.push({ c: q.c, r: q.r, rot: q.rot, slide: s }); log.push(`${s.mode} ${s.input} at ${s.t0} s (blocks ${s.x0}-${s.x1}, skipped ${s.skipped}): spike at column ${q.c}, row ${q.r} (mounted, ${Math.round(q.d)} units from the route)`); done = any = true; break; }
      }
      if (!done) log.push(`${s.mode} ${s.input} at ${s.t0} s: no spot found that blocks it and keeps the route`);
    }
    if (!any) break;
  }
  const w = GD.makeWorld(objs, level.header), run = GD.run(w, events);
  const left = run.done ? slidesOf(w, run.path, {}) : null;
  return { added, log, left };
}
module.exports = { fix, tip };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const specF = a.find((x, i) => !x.startsWith("--") && !["--level", "--rounds", "--tier", "--edge-min"].includes(a[i - 1]));
  if (!specF) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const spec = JSON.parse(fs.readFileSync(specF, "utf8"));
  const lvlF = opt("--level") || path.join(ROOT, "levels", spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".gdlvl");
  const L = readGdlvl(lvlF), S = require("./solutions.js").get(L.levelStr, true);
  if (!S || !S.events) { console.log("no saved route for " + lvlF + ": build it first"); process.exit(1); }
  const r = fix(L.level, S.events, { rounds: +(opt("--rounds") || 4), tier: opt("--tier"), edgeMin: +(opt("--edge-min") || 3) });
  for (const l of r.log) console.log("  " + l);
  console.log(`${L.name}: ${r.added.length} spike(s) added; ${r.left ? r.left.length + " slide(s) left" : "route broken"}`);
  if (r.added.length && !a.includes("--dry")) {
    spec.objects.push("// tools/slidefix.js: spikes that block lazy slides of the built level");
    for (const q of r.added) spec.objects.push(["spike", q.c, q.r, q.rot ? { rot: q.rot } : {}]);
    require("./specjson.js").write(specF, spec);
    console.log("wrote " + specF + " (now: node tools/make.js " + specF + ")");
  }
}
