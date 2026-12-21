// node tools/respawnlook.js <level.gdlvl ...> [--items '{"30":1}'] [--json]
//   -- does the level look the same after a respawn (and at the start) as on a normal run?
//
// Evgeni on GDLM 105 (2026-12-05): "during the respawn (and in the start i think), i see the layout for a bit before the level
// "appears". and i think the background deco is lost on floor2 after respawn". GD restarts every attempt from the header's
// colours with every group shown; a respawn then teleports forward and GD fires the x triggers it jumps over (GDLM 87) -- with
// their durations, and under the respawn's slow motion (a time warp, lib/lives.js) a 1.5 s colour fade crawls for 15 s. So
// for a while the respawned view is the raw layout: blocks in the header's colours, the deco not there yet.
//
// What it does, for each checkpoint of a lives level (lib/lives.js): the persistent items a normal run carries past it are
// put into a fresh attempt (no presses: the lane teleports to the checkpoint), and the drawn view (tools/sceneview.js) is
// compared with the normal run's at the same x -- each object's colour and opacity. And the start: the first 1.5 s against
// the same run with every colour / alpha fade done at once (the look the first triggers aim for).
//   RAW RESPAWN k: after the respawn's cover is gone, more than 15% of the view drawn in another colour / opacity than a
//                  normal run there (the time it lasts, the channels and groups that differ)
//   START FADE:    in the first 1.5 s more than 15% of the view still fading in from the header's colours
// The cure (general, lib/lives.js o.snap via tools/lives.js add): on a respawn at k, every colour channel and alpha group a
// normal run has set by then is set again at once (duration 0), in tp_k. And the header gets the look of the first view
// (tools/lives.js add / make.js: headerLook). rules.js "respawn look".
"use strict";
const SV = require("./sceneview.js"), { GD } = require("./io.js");
const TPS = 240, LIM = 0.15;
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };

// objects that belong to the lives / pick lane (any group a trigger left of x 150 targets): HUD, covers, hearts -- not judged
function laneGroups(level) {
  const s = new Set();
  for (const q of level.objects) if (q.x < 150 && [1007, 1049, 1811, 1817, 899, 901, 1268].includes(q.id)) { const g = +(q.props || {})[51] || 0; if (g) s.add(g); }
  return s;
}
const diff = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

// share of the drawn view (objects in view, lane objects left out) that differs between two prepared runs at two moments
function compare(A, ta, B, tb, lane, chans) {
  const sa = A.state(ta), sb = B.state(tb), va = A.view(ta, sa), vb = B.view(tb, sb);
  // both views: an object hidden in one run and shown in the other is exactly what is looked for (lost deco)
  const seen = new Map();
  for (const e of A.inView(ta, sa, va) || []) seen.set(e.i, e);
  for (const e of B.inView(tb, sb, vb) || []) if (!seen.has(e.i)) seen.set(e.i, Object.assign({}, e, { a: A.alphaOf(e.i, sa) }));
  let n = 0, bad = 0, cover = 0;
  for (const e of seen.values()) {
    const i = e.i, gs = A.V.groups[i] || [];
    if (gs.some(g => lane.has(g))) { const q = A.objs[i], p = q.props || {}; if (q.id === 211 && +(p[128] || 1) >= 20 && e.a > 0.9) cover = 1; continue; }
    n++;
    const q = A.objs[i]; if (!q) continue;   // an index only the other view has (a spawned copy)
    const ca = A.colourOf(q, sa), cb = B.colourOf(q, sb), aa = A.alphaOf(i, sa), ab = B.alphaOf(i, sb);
    if (diff(ca, cb) > 60 || Math.abs(aa - ab) > 0.4) { bad++; const p = q.props || {}; const ch = +(p[21] || 0) || 1004;
      if (diff(ca, cb) > 60) chans.ch[ch] = (chans.ch[ch] || 0) + 1;
      if (Math.abs(aa - ab) > 0.4) for (const g of gs) if (sa.alpha[g] != null || sb.alpha[g] != null) chans.g[g] = (chans.g[g] || 0) + 1; }
  }
  return { n, bad, share: n ? bad / n : 0, cover };
}

// a normal run's persistent items once it is past each checkpoint (lib/lives.js: C counts the checkpoints passed)
function checkpointsOf(P) {
  const LV = require("../lib/lives.js"), keep = LV.persistentItems(P.objs), C = LV.ITEMS.C, out = [];
  let last = 0;
  for (let k = 0; k < P.path.length; k++) { const it = P.path[k].it || {}; const c = it[C] || 0;
    if (c > last) { last = c; const items = {}; for (const i of keep) if (it[i]) items[i] = it[i];
      items[LV.ITEMS.L] = Math.max(2, items[LV.ITEMS.L] || 0); out.push({ k: c, x: P.path[k].x, items }); } }
  return out;
}

function check(file, o = {}) {
  const P = SV.prepare(file, o.items ? { items: o.items } : {}), lane = laneGroups(P.level), out = { file, issues: [], rows: [] };
  // the start: the run against itself with every fade done at once
  {
    const L2 = JSON.parse(JSON.stringify(P.level));
    for (const q of L2.objects) if ((q.id === 899 || q.id === 1007) && q.props) q.props[10] = "0";
    const fs = require("fs"), tmp = require("path").join(require("os").tmpdir(), "respawnlook_" + process.pid + ".gdlvl");
    require("./io.js").writeGdlvl(tmp, P.R.rec, L2);
    let S = null;
    try { S = SV.prepare(tmp, { events: P.route.events, items: o.items }); } catch (e) { S = null; }
    try { fs.unlinkSync(tmp); } catch (e) {}
    if (S) { let worst = 0, at = 0; const chans = { ch: {}, g: {} };
      for (let t = 0.1; t <= 1.5; t += 0.2) { const c = compare(P, t, S, t, lane, chans); if (!c.cover && c.share > worst) { worst = c.share; at = t; } }
      out.rows.push({ what: "start", worst: +worst.toFixed(2), at: +at.toFixed(1), chans: top(chans) });
      if (worst > LIM) out.issues.push(`START FADE: ${Math.round(worst * 100)}% of the view still fading in from the header at ${at.toFixed(1)} s (channels ${top(chans).ch.join(",")})`); }
  }
  // the respawns
  let raced = false;
  for (const c of checkpointsOf(P)) {
    const R = SV.prepare(file, { items: c.items, events: [] });
    let a = R.path.findIndex((s, i) => i && s.x - R.path[i - 1].x > 200); if (a < 0) continue;
    // LANE RACE: lane triggers (x < 150) the respawn never reaches -- it teleports from x0 first (lib/lives.js LANE_SAFE)
    if (!raced) { raced = true; const x0 = R.path[a - 1].x, late = P.objs.filter(q => q.x > x0 && q.x < 150 && (q.props || {})["62"] !== "1" && (GD.objInfo(q.id) || {}).kind === "trigger" && ![1612, 1613, 2902].includes(q.id)
        // a trigger in the same group as its own respawn teleport (lib/lives.js: checkpoint k's seek rides tp(k)) races only
        // that teleport, which sits further right than respawn 1's (GDLM 120: 4 checkpoints, seeks at 85 / 87 vs teleports 104 / 106)
        && !(gs => { const own = P.objs.filter(t => t.id === 2902 && String((t.props || {})["57"] || "").split(".").some(g => gs.includes(g)));
          return own.length && own.every(t => t.x - 16 > q.x); })(String((q.props || {})["57"] || "").split(".").filter(Boolean)));
      out.rows.push({ what: "lane", teleportFrom: Math.round(x0), late: late.length });
      if (late.length) out.issues.push(`LANE RACE: ${late.length} lane triggers at x ${Math.round(Math.min(...late.map(q => q.x)))}+ are past where a respawn teleports (x ${Math.round(x0)}): they never fire on a respawn (ids ${[...new Set(late.map(q => q.id))].join(",")}; lib/lives.js LANE_SAFE)`); }
    const chans = { ch: {}, g: {} }; let first = null, lastBad = null, worst = 0, seen = 0;
    for (let dt = 0.1; dt <= 6; dt += 0.25) {
      const k = a + Math.round(dt * TPS); if (k >= R.path.length || R.path[k].dead) break;
      const x = R.path[k].x, tn = P.tOfX(x); if (!isFinite(tn)) break;
      const cmp = compare(R, k / TPS, P, tn, lane, chans); if (cmp.cover) continue; seen++;
      if (cmp.share > LIM) { if (first == null) first = dt; lastBad = dt; }
      worst = Math.max(worst, cmp.share);
    }
    out.rows.push({ what: "respawn " + c.k, x: Math.round(c.x), worst: +worst.toFixed(2), from: first, to: lastBad, samples: seen, chans: top(chans) });
    if (first != null) out.issues.push(`RAW RESPAWN ${c.k} (x ${Math.round(c.x)}): up to ${Math.round(worst * 100)}% of the view unlike a normal run, ${first.toFixed(1)}-${lastBad.toFixed(1)} s after the respawn (channels ${top(chans).ch.join(",") || "-"}; groups ${top(chans).g.join(",") || "-"})`);
  }
  return out;
}
function top(chans) { const f = m => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => e[0]); return { ch: f(chans.ch), g: f(chans.g) }; }

module.exports = { check, checkpointsOf };
if (require.main === module) {
  const files = process.argv.slice(2).filter(a => !a.startsWith("--") && !/^\{/.test(a));
  const items = arg("items") ? JSON.parse(arg("items")) : undefined;
  for (const f of files) { const r = check(f, { items });
    if (process.argv.includes("--json")) { console.log(JSON.stringify(r)); continue; }
    console.log(`${r.issues.length ? "!!" : "ok"} ${f}`);
    for (const row of r.rows) console.log("   " + JSON.stringify(row));
    for (const s of r.issues) console.log("   " + s); }
}
