#!/usr/bin/env node
// Usage: node tools/genprejump.js [type ... (type:ud = upside down, as cube-ud sections)] [--tiers normal,hard] [--seeds 6] [--cols 100] [--out f.jsonl] [--no-close]
// -> PREJUMPS IN THE GENERATED PIECES (2026-12-07, GDLM 110 v7: make.js found prejumps at blocks 105.5-107.1, the cube-ud
//    stair path, and 169.7-172.2, the ball: "why didn't the AI catch it?" -- no generator check looked for them, only make.js
//    on the finished level). Each piece made as typebuild makes it (sectiongen.make), its planned presses replayed in the real
//    physics (lib/planreplay.js, the piece behind the join a plain cube run gives it), and tools/sightread.js judges every
//    press of a ground mode (cube, robot, ball, spider): the thing that ends its window must be within 1.5 blocks of the
//    player at the press's latest moment (flying presses are steering, not judged).
//    Streams one line per piece to --out (default local/genprejump/results.jsonl) and a summary per type x tier.
//    Exported: prejumpsOf(z) -> [{from, to, lead, cue, cueAt, col, cueCol}] (cols in the piece) or null (no replay).
"use strict";
const fs = require("fs"), path = require("path");
const GROUND = new Set(["cube", "robot", "ball", "spider"]);

function prejumpsOf(z, o = {}) {
  if (!z || !z.map || !z.presses || !z.presses.length || !GROUND.has(z.mode)) return [];
  const PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), { GD } = require("./io.js"), SR = require("./sightread.js");
  const log = console.log; console.log = () => {};
  try {
    const rp = PR.replay(z, { GD, SJ }, { raw: true, every: 1 }); if (!rp || !rp.ok || !rp.world) return null;
    const ev = []; for (const e of rp.events) if (typeof e === "number") ev.push({ tick: e, type: "press" }, { tick: e + 1, type: "release" }); else ev.push(e);
    ev.sort((a, b) => a.tick - b.tick);
    const L = PR.level(z, SJ), w = rp.world, sync = require("../lib/sync.js"), pw = (sync.SYNC || GD.SYNC).pressWindows(w, ev);
    if (!pw) return null;
    const clicks = pw.windows.map(p => ({ type: "press", tick: p.tick, lo: p.lo, hi: p.hi, x: pw.path[p.tick].x, act: p.act }));
    const s = SR.sightread({ objects: L.objects }, o.limit || 1.5, { world: w, route: { ok: true, events: ev, clicks } });
    if (!s || !s.ok) return null;
    const cellOf = st => [Math.floor(st.x / 30) - L.x0, Math.floor(st.y / 30)];
    return s.presses.filter(p => p.flag).map(p => {
      const out = { from: +(p.from - L.x0).toFixed(2), to: +(p.to - L.x0).toFixed(2), lead: +p.lead.toFixed(2), cue: p.cue, cueAt: p.cueAt != null ? +(p.cueAt - L.x0).toFixed(2) : null, mode: p.mode };
      // what a blocker can work on (sectiongen closePrejumps): where the run WITHOUT this press first lands after leaving the
      // surface it stood on (a spike there makes the walk-off die in its fall, so the ledge itself is the cue), and the
      // hazard that kills the same press made a little LATE (the thing that ends its window too far ahead)
      const c = clicks.find(q => Math.abs(q.x / 30 - p.block) < 0.05); if (!c) return out;
      const before = ev.filter(e => e.tick < c.tick), res = GD.run(w, before);
      let left = false; for (let t = c.hi; t < res.path.length; t++) { const st = res.path[t]; if (st.dead) break;
        if (!st.grounded) left = true; else if (left) { const [col, row] = cellOf(st), g = (st.grav || 1) > 0 ? 1 : -1; out.land = { col, row, hang: g < 0 }; break; } }
      const iP = ev.indexOf(ev.find(e => e.type === "press" && e.tick === c.tick)), late = ev.map((e, j) => j === iP || (j === iP + 1 && e.type === "release") ? Object.assign({}, e, { tick: e.tick + (c.hi - c.tick) + 3 }) : e);
      const lr = GD.run(w, late.slice(0, iP + 2)); if (lr.dead && lr.killer) { const k = lr.killer; out.lateKiller = { col: Math.floor(k.x / 30) - L.x0, row: Math.floor(k.y / 30), id: k.id }; }
      return out; });
  } catch (e) { return null; } finally { console.log = log; }
}

function sweep(type, o = {}) {
  const SG = require("./sectiongen.js"), rows = [];
  for (let seed = 1; seed <= (o.seeds || 6); seed++) {
    const log = console.log; console.log = () => {}; let z;
    try { z = SG.make(type.replace(/:ud$/, ""), Object.assign({ cols: o.cols || 100, seed, tier: o.tier || "normal", window: false, releaseWin: true, knobTier: o.tier }, /:ud$/.test(type) ? { ud: true } : {}, o.close === false ? { closePrejumps: false } : {})); }
    catch (e) { z = null; } finally { console.log = log; }
    if (!z) continue;
    const pj = prejumpsOf(z), row = { type, tier: o.tier, seed, mode: z.mode, n: pj ? pj.length : null, closed: z.prejumpsClosed || 0, list: pj };
    rows.push(row); if (o.onRow) o.onRow(row); }
  return rows;
}
module.exports = { prejumpsOf, sweep };

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
  const vals = new Set(["--tiers", "--seeds", "--cols", "--out"].flatMap(k => { const i = a.indexOf(k); return i >= 0 ? [a[i + 1]] : []; }));
  let types = a.filter(x => !x.startsWith("--") && !vals.has(x));
  if (!types.length) types = ["opencube", "closecube", "staircase", "my-mwz1637w", "my-mwz2haf0", "my-mwzejbmf", "ball", "my-mwz8kaem", "my-mwz7nxue", "closecube:ud", "my-mwz1637w:ud"];
  const tiers = arg("tiers", "normal,hard").split(","), out = arg("out", path.join(__dirname, "..", "local", "genprejump", "results.jsonl"));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let done = 0, total = types.length * tiers.length, pieces = 0, withPj = 0, pjs = 0;
  for (const type of types) for (const tier of tiers) {
    const rows = sweep(type, { tier, seeds: +arg("seeds", 6), cols: +arg("cols", 100), close: !a.includes("--no-close"),
      onRow: r => { fs.appendFileSync(out, JSON.stringify(r) + "\n"); pieces++; if (r.n) { withPj++; pjs += r.n; } } });
    done++;
    const n = rows.filter(r => r.n != null), bad = n.filter(r => r.n > 0);
    console.log(`${type} ${tier}: ${bad.length}/${n.length} pieces with a prejump (${bad.reduce((x, r) => x + r.n, 0)} presses${rows.some(r => r.closed) ? `, ${rows.reduce((x, r) => x + r.closed, 0)} closed in the generator` : ""})` +
      (bad.length ? "  e.g. seed " + bad[0].seed + ": " + bad[0].list.map(p => `${p.from}-${p.to} lead ${p.lead} (${p.cue} at ${p.cueAt})`).join(", ") : ""));
    console.log(`   [${done}/${total}] pieces ${pieces}, with a prejump ${withPj}, prejump presses ${pjs}`); }
}
