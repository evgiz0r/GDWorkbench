#!/usr/bin/env node
// node tools/gatecatch.js <spec.json> --route r.json [--write]     portals inside flying parts that a badly timed press can't miss
//
// A speed, gravity or size portal inside a ship / wave / swing / UFO part stands on the route, one portal high, in a corridor that is much
// higher: a press a tenth of a second off flies over it and the part plays at the wrong speed or gravity from there (GDLM 130, 2026-12-23:
// 7 of its portals, found by tools/portalpass.js). A stretched portal, a stack of them or one that slides to the player all look bad (his
// notes, tools/typebuild.js "STATIC NOW"), so the drawn portal stays as it is and HIDDEN copies of it (key 135, as the corridors' saws are)
// stand over and under it, from the corridor's floor to its roof: past the ring is through it. At one x they fire on the same tick, so the
// route plays on exactly as before (checked). A mode portal sets the flying band from its own height, so it gets no copies: it is scaled up
// to 1.3 at most, by the least that closes the way past. Module: fix(spec, L) -> { found, done, lines, clears }, L = swapsection.js load().
// Test: node tests/gatecatch.js.
"use strict";
const fs = require("fs");
const { GD } = require("./io.js"), M = require("./make.js"), PP = require("./portalpass.js");
const FLY = new Set(["ship", "wave", "ufo", "swing"]), COPY = new Set(["speed", "gravity", "size"]), MAXS = 1.3;

// the spec row that makes the object at x, y with this id
function rowOf(rows, r) {
  for (let i = 0; i < rows.length; i++) { const e = rows[i]; if (!Array.isArray(e) || typeof e[1] !== "number" || Math.abs(e[1] * 30 + 15 - r.x) > 60) continue;
    if ([].concat(M.toObj(e)).some(q => q.id === r.id && Math.abs(q.x - r.x) < 0.6 && Math.abs(q.y - r.y) < 0.6)) return i; }
  return -1;
}
const same = (a, b) => b.done && a.path.length === b.path.length && [0.25, 0.5, 0.75, 1].every(f => { const k = Math.floor((a.path.length - 1) * f); return Math.abs(a.path[k].x - b.path[k].x) < 1e-6 && Math.abs(a.path[k].y - b.path[k].y) < 1e-6; });

function fix(spec, L) {
  const base = GD.run(L.w, L.ev), at = k => FLY.has((base.path[k] || {}).mode), lines = [], out = { found: 0, done: 0, lines };
  const rows0 = PP.passOf(L.objs, L.header, L.ev, { at }); out.found = rows0.length;
  for (const r of rows0) {
    const i = rowOf(spec.objects, r), say = t => lines.push(`${r.t} s, ${r.name} in the ${r.mode}: ${t}`); if (i < 0) { say("not a row of the spec, left"); continue; }
    const row = spec.objects[i], ex = row[3] || {}, me = o => o.id === r.id && Math.abs(o.x - r.x) < 0.6 && Math.abs(o.y - r.y) < 0.6;
    const still = objs => PP.passOf(objs, L.header, L.ev, { at: k => at(k) && Math.abs(k - r.t * 240) < 30 }).some(q => Math.abs(q.x - r.x) < 30 && q.id === r.id);
    const tryIt = (objs, w = GD.makeWorld(objs, L.header)) => same(base, GD.run(w, L.ev)) ? w : null;
    if (COPY.has(r.kind)) {
      const [y0, y1] = r.portal, H = y1 - y0, half = Math.max(15, (base.path[Math.round(r.t * 240)] || {}).half || 15), open = PP.corridor(L.w, r.x - 10, r.x + 10, r.y, null), hi = Math.min(open[1], r.y + 16 * 30), lo = Math.max(open[0], r.y - 16 * 30), add = [];
      for (let n = 1; y1 + (n - 1) * (H - 2) < hi - half; n++) add.push(n * (H - 2)); for (let n = 1; y0 - (n - 1) * (H - 2) > lo + half; n++) add.push(-n * (H - 2));
      if (!add.length) { say("no room for a copy, left"); continue; }
      const news = add.map(d => { const y = r.y + d, rr = Math.floor(y / 30); return [row[0], row[1], rr, Object.assign({}, ex, { dy: +(y - rr * 30 - 15).toFixed(3), props: Object.assign({}, ex.props || {}, { 135: "1" }) })]; });
      const objs = L.objs.concat(news.flatMap(e => [].concat(M.toObj(e)))), w = tryIt(objs); if (!w) { say("the route changes with copies, left"); continue; }
      const left = still(objs); L.objs = objs; L.w = w; spec.objects.push(`// tools/gatecatch.js: ${r.name} at ${r.t} s, hidden copies over and under it`, ...news); out.done++; say(`${add.length} hidden copies${left ? ", a way past is still there" : ""}`);
    } else if (r.kind === "mode") {
      const s0 = +((ex.props || {})[129] || (ex.props || {})[32] || 1); let ok = null;
      for (const s of [1.05, 1.1, 1.15, 1.2, 1.25, MAXS]) { if (s <= s0 + 0.001) continue;
        const e = [row[0], row[1], row[2], Object.assign({}, ex, { props: Object.assign({}, ex.props || {}, { 129: String(s) }) })], objs = L.objs.filter(o => !me(o)).concat(M.toObj(e)), w = tryIt(objs); if (!w || still(objs)) continue;
        ok = { s, e, objs, w }; break; }
      if (!ok) { say("no size up to 1.3 closes the way past with the route as it was, left"); continue; }
      L.objs = ok.objs; L.w = ok.w; spec.objects[i] = ok.e; out.done++; say("a little taller, x " + ok.s);
    } else say("left");
  }
  out.clears = !!GD.run(L.w, L.ev).done; return out;
}
module.exports = { fix };

if (require.main === module) {
  require("./heavy.js").claim(); const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0] || !arg("--route")) { console.log("usage: node tools/gatecatch.js <spec.json> --route r.json [--write]"); process.exit(1); }
  const L = require("./swapsection.js").load(a[0], arg("--route")), spec = JSON.parse(fs.readFileSync(a[0], "utf8")), r = fix(spec, L);
  for (const l of r.lines) console.log("  " + l);
  console.log(`${r.found} portal(s) in flying parts could be missed, ${r.done} closed; ${r.clears ? "the route clears" : "THE ROUTE DIES"}`);
  if (a.includes("--write") && r.done && r.clears) fs.writeFileSync(a[0], JSON.stringify(spec));
}
