// node tools/lastfix.js <spec.json> [--level levels/x.gdlvl] [--dry] [--rounds 3]  -- close loose LAST CLICKS of a built level in its spec
//
// Evgeni 2026-11-30: "the last click in the tower in almost every section is free" -- the section's last press has the join as
// a free window (tools/lastclick.js measures it). typebuild / sectiongen block it where they can (ball / spider ends, joinBlock);
// this is the general pass for every mode on a FINISHED level, like tools/slidefix.js:
//   for each LOOSE stretch end, the last press is moved later and earlier by ~0.8 x the stretch's median window (its release
//   with it); a moved press that still lives to the mode change is a free window. A spike goes where that moved player runs
//   and the route never does (1 block clear of the route, mounted on a block or the ground: standing, or hanging under one),
//   kept when the saved route still clears and the moved press now dies. Then the ends are measured again (--rounds).
//   The spikes go in the spec as ["spike", col, row, {rot}]; make.js then rebuilds (incremental: the route still clears).
//   Exported: fix(level, events, opts) -> {added[], log[], left} (towerlab / any builder that has objects + a route).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const LCK = require("./lastclick.js"); Object.assign(GD, require("../lib/difficulty.js"));
const ROOT = path.join(__dirname, "..");
const spikeObj = (c, r, rot) => ({ id: 8, x: c * 30 + 15, y: r * 30 + 15, rot, flipX: false, flipY: false, props: {} });

// the press moved alone, or with the presses that follow it into the next mode (a player who presses late presses the next
// ones late too: the re-planned window lib/difficulty.js measures)
function movedTail(events, tick, d, upto) {
  const ev = events.map(e => (e.tick >= tick && e.tick <= upto ? Object.assign({}, e, { tick: e.tick + d }) : Object.assign({}, e)));
  return ev[0] && ev.every(e => e.tick >= 1) ? ev.sort((p, q) => p.tick - q.tick) : null;
}
function moved(events, tick, d) {
  const ev = events.map(e => Object.assign({}, e)), i = ev.findIndex(e => e.tick === tick && e.type === "press");
  if (i < 0) return null;
  const j = ev.findIndex((e, k) => k > i && e.type === "release");
  ev[i].tick += d; if (j >= 0) ev[j].tick = Math.max(ev[i].tick + 1, ev[j].tick + d);
  if (ev[i].tick < 1) return null;
  return ev.sort((p, q) => p.tick - q.tick);
}
const lives = (w, ev, until) => { const r = GD.run(w, ev); return r.done || r.path.length - 1 >= until ? r : null; };

// the stretches again after spikes went in: only their last presses' windows are measured (the spikes go near those presses;
// the stretch's median stays as it was). A whole-level difficulty score every round was 187 s of the tower's 24 min (2026-11-30).
function relast(w, events, prev) {
  const ms = GD.measureWindows(w, events, { ticks: prev.map(s => s.tick) });
  return prev.map(s => { const m = ms.find(z => z.tick === s.tick); if (!m) return Object.assign({}, s, { loose: false });
    const w2 = (m.hi - m.lo) / 0.24, open = !!m.open;
    return Object.assign({}, s, { lo: m.lo, hi: m.hi, ms: Math.round(w2), open, loose: open || (w2 > s.median * LCK.LOOSE_X && w2 > s.median + LCK.LOOSE_MS) }); });
}
function fix(level, events, o = {}) {
  let objs = level.objects.slice(); const added = [], log = []; let all = null;
  const kindAt = (x, y, kinds, h = 16) => objs.some(q => { const k = (GD.objInfo(q.id) || {}).kind; return kinds.includes(k) && Math.abs(q.x - x) < h && Math.abs(q.y - y) < h; });
  for (let round = 0; round < (o.rounds || 4); round++) {
    const w = GD.makeWorld(objs, level.header), run = GD.run(w, events);
    if (!run.done) { log.push("the saved route no longer clears: stop"); break; }
    all = all ? relast(w, events, all) : LCK.lastOf(GD, w, events, o);
    const st = all.filter(s => s.loose);
    if (!st.length) break;
    let any = false;
    for (const s of st) {
      // spots: empty cells on a block (standing) or under one (hanging), 1+ block clear of the route, from a little before the
      // press to the mode change -- where a player pressing earlier or later than the plan runs. Kept when the route clears and
      // the press's own window (lib/difficulty.js measureWindows, later presses re-planned) is no longer loose.
      const pw = run.path, x0 = pw[Math.max(0, s.lo - 24)].x - 30, x1 = pw[Math.min(pw.length - 1, s.b)].x + 45;
      const seg = pw.filter((p, i) => i % 3 === 0 && p.x >= x0 - 90 && p.x <= x1 + 90), rows = seg.map(p => Math.floor(p.y / 30));
      const r0 = Math.max(0, Math.min(...rows) - 2), r1 = Math.max(...rows) + 2, px = pw[s.tick].x, py = pw[s.tick].y, cand = [];
      for (let c = Math.floor(x0 / 30); c <= Math.floor(x1 / 30); c++) for (let r = r0; r <= r1; r++) {
        const x = c * 30 + 15, y = r * 30 + 15;
        if (kindAt(x, y, ["solid", "slope", "hazard"], 28)) continue;
        if (seg.some(q => Math.hypot(q.x - x, q.y - y) < 32)) continue;
        const rot = r === 0 || kindAt(x, y - 30, ["solid", "slope"]) ? 0 : kindAt(x, y + 30, ["solid", "slope"]) ? 180 : null;
        if (rot == null) continue;
        cand.push({ c, r, rot, d: Math.hypot(x - px, (y - py) * 1.5) });
      }
      cand.sort((p, q) => p.d - q.d);
      // THE MOVED PLAYER'S OWN PATH FIRST (2026-11-30, speed: the pass took 5 min on a 40 s level, most of it full-level runs of
      // spikes no moved press ever reaches): the press moved to the far parts of its window, in the level as it is (one world,
      // so lib/runcache reuses the route up to the press); only cells one of those runs passes through (a spike's kill box,
      // 18 x 21 from its centre) are tried first. None hit -> the old nearest-first list.
      const hits = new Set(), D = [s.lo - s.tick, Math.round((s.lo - s.tick) / 2), Math.round((s.hi - s.tick) / 2), s.hi - s.tick].filter(d => d);
      for (const d of D) for (const ev of [moved(events, s.tick, d), movedTail(events, s.tick, d, s.b)]) { if (!ev) continue;
        const mp = GD.run(w, ev).path;
        for (let i = Math.max(0, s.tick + Math.min(0, d)); i < Math.min(mp.length, s.b + 120); i++) { const p = mp[i];
          for (const q of cand) if (Math.abs(p.x - (q.c * 30 + 15)) < 18 && Math.abs(p.y - (q.r * 30 + 15)) < 21) hits.add(q); } }
      if (hits.size) { const h = cand.filter(q => hits.has(q)); cand.length = 0; cand.push(...h); }
      let done = false;
      // a spot that closes it outright, else the one that narrows it most (a quarter or more): its other side next round
      const win = ww => { const m = GD.measureWindows(ww, events, { ticks: [s.tick] }).find(z => z.tick === s.tick); return m ? { ms: (m.hi - m.lo) / 0.24, open: !!m.open } : null; };
      const before = (s.hi - s.lo) / 0.24;
      // v14 (Evgeni on TowerOfSkill v13: "in floor 5 there is a free spider click in the end of the section"): the press may be
      // one the level does not need at all (left out, the route still clears: tools/skippress.js) -- then a spot only counts
      // when it makes the press needed
      const pi = events.findIndex(e => e.type === "press" && e.tick === s.tick), ri = events.findIndex((e, i) => i > pi && e.type === "release");
      const dropped = pi < 0 ? null : events.filter((e, i) => i !== pi && i !== ri);
      const skip = dropped && GD.run(GD.makeWorld(objs, level.header), dropped).done;
      if (skip) log.push(`${s.mode} ending ${s.t} s (block ${s.block}): the last press can be left out and the route still clears`);
      let best = null;
      for (const q of cand.slice(0, o.tries || 36)) {
        const o2 = objs.concat([spikeObj(q.c, q.r, q.rot)]), w2 = GD.makeWorld(o2, level.header);
        if (!GD.run(w2, events).done) continue;
        const needed = skip && !GD.run(w2, dropped).done;
        if (skip && !needed) continue;
        const m = win(w2); if (!m) continue;
        if (needed && (!m.open || m.ms < before * 0.75)) { best = { q, o2, m, full: !m.open }; if (!m.open) break; }
        if (!m.open && !(m.ms > s.median * LCK.LOOSE_X && m.ms > s.median + LCK.LOOSE_MS)) { best = { q, o2, m, full: true }; break; }
        if (m.ms < before * 0.75 && (!best || m.ms < best.m.ms)) best = { q, o2, m };
      }
      if (best) { objs = best.o2; added.push(best.q); done = any = true;
        log.push(`${s.mode} ending ${s.t} s (block ${s.block}): spike at column ${best.q.c}, row ${best.q.r}${best.q.rot ? " (hanging)" : ""}: window ${Math.round(before)} -> ${Math.round(best.m.ms)} ms${best.full ? "" : " (narrower; again next round)"}`); }
      if (!done) log.push(`${s.mode} ending ${s.t} s (block ${s.block}): no spot found that closes it and keeps the route`);
    }
    if (!any) break;
  }
  const w = GD.makeWorld(objs, level.header), run = GD.run(w, events);
  const left = run.done ? (all ? relast(w, events, all) : LCK.lastOf(GD, w, events, o)).filter(s => s.loose) : null;
  return { added, log, left, objects: objs };
}
module.exports = { fix };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const specF = a.find((x, i) => !x.startsWith("--") && !["--level", "--rounds"].includes(a[i - 1]));
  if (!specF) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const spec = JSON.parse(fs.readFileSync(specF, "utf8"));
  const lvlF = opt("--level") || path.join(ROOT, "levels", spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".gdlvl");
  const L = readGdlvl(lvlF), R = require("./shiproom.js").routeOf(L, lvlF);
  if (!R) { console.log("no route for " + lvlF + ": build it first"); process.exit(1); }
  const r = fix(L.level, R.events.filter(e => typeof e === "object"), { rounds: +(opt("--rounds") || 3) });
  for (const l of r.log) console.log("  " + l);
  console.log(`${L.name}: ${r.added.length} spike(s) added; ${r.left ? r.left.length + " loose last click(s) left" : "route broken"}`);
  if (r.added.length && !a.includes("--dry")) {
    spec.objects.push("// tools/lastfix.js: spikes that close loose last clicks of the built level");
    for (const q of r.added) spec.objects.push(["spike", q.c, q.r, q.rot ? { rot: q.rot } : {}]);
    fs.writeFileSync(specF, JSON.stringify(spec, null, 1));
    console.log("wrote " + specF + " (now: node tools/make.js " + specF + ")");
  }
}
