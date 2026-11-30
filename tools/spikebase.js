// node tools/spikebase.js [level.gdlvl ...] [--json]  (no args: levels/*.gdlvl)  -- spikes standing on nothing
// node tools/spikebase.js --fix <spec.json> [--level levels/x.gdlvl] [--dry]  -- hold each one in the SPEC: a block on its base
//   side (kept when the saved route still clears and no new lazy slide opens), else the spike taken out (same checks); typebuild
//   --run does it after make
//
// Evgeni 2026-11-30, ThroughHell v5.1 in GD at 74%: "a reversed spike" -- a hanging spike in mid-air, nothing over its base.
// A spike (any hazard whose name says spike, ids 8 / 39 / 103 / 392 / 9 ...) points away from its BASE: rot 0 base down,
// rot 180 base up, 90 / 270 base left / right, flipY turns it over. FLOATING = no solid, slope or other spike touches its base
// (within 4 units past the base edge, over at least a third of its width), and the ground (y 0) does not hold it either.
// A spike on a moving group is skipped (it may be carried to its holder). score.js / rules.js gate "spike base".
//   floating(level) -> [{x, y, rot, id, block}]
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");

const isSpike = o => { const i = GD.objInfo(o.id) || {}; return i.kind === "hazard" && /spike/i.test(i.name || "") && !/saw|blade|orb/i.test(i.name || ""); };
function floating(level) {
  const objs = level.objects, holders = [];
  for (const o of objs) { const i = GD.objInfo(o.id) || {}; if (i.kind === "solid" || i.kind === "slope" || isSpike(o)) {
    const p = o.props || {}, s = +(p[32] || 1), hb = (i.kind === "solid" || i.kind === "slope") ? { w: 30, h: 30 } : { w: 30, h: 30 };
    const w = hb.w * s * +(p[128] || 1), h = hb.h * s * +(p[129] || 1), r = Math.abs(+(o.rot || 0)) % 180 === 90;
    holders.push({ o, x0: o.x - (r ? h : w) / 2, x1: o.x + (r ? h : w) / 2, y0: o.y - (r ? w : h) / 2, y1: o.y + (r ? w : h) / 2 }); } }
  const moved = new Set(); for (const o of objs) if ([901, 1346, 1049].includes(o.id) && o.props && o.props[51]) moved.add(+o.props[51]);
  const out = [];
  for (const o of objs) {
    if (!isSpike(o)) continue;
    const gs = String((o.props || {})[57] || "").split(".").filter(Boolean).map(Number); if (gs.some(g => moved.has(g))) continue;
    let rot = ((Math.round(+(o.rot || 0)) % 360) + 360) % 360; if (o.flipY) rot = (rot + 180) % 360;
    const s = +((o.props || {})[32] || 1), half = 15 * s;
    // the base edge's centre and direction
    const d = { 0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0] }[Math.round(rot / 90) * 90 % 360] || [0, -1];
    const bx = o.x + d[0] * half, by = o.y + d[1] * half;
    if (d[1] === -1 && by <= 4) continue;            // on the ground
    const along = d[0] === 0 ? [bx - half, bx + half] : [by - half, by + half];
    const held = holders.some(h => { if (h.o === o) return false;
      if (d[0] === 0) { const edge = d[1] < 0 ? h.y1 : h.y0; if (Math.abs(edge - by) > 4) return false; return Math.min(h.x1, along[1]) - Math.max(h.x0, along[0]) >= half * 2 / 3; }
      const edge = d[0] < 0 ? h.x1 : h.x0; if (Math.abs(edge - bx) > 4) return false; return Math.min(h.y1, along[1]) - Math.max(h.y0, along[0]) >= half * 2 / 3; });
    if (!held) out.push({ id: o.id, x: +o.x.toFixed(1), y: +o.y.toFixed(1), rot, block: +(o.x / 30).toFixed(1) });
  }
  return out;
}
// each floating spike of a built level: a holder block on its base side, else the spike out of the spec; both only when the
// saved route still clears with no more lazy slides than before
function fixSpec(spec, level, events) {
  const SL = require("./slides.js"), log = []; let objs = level.objects.slice(), n = 0;
  const ok = o2 => { const w2 = GD.makeWorld(o2, level.header), r2 = GD.run(w2, events); return r2.done ? SL.slides(GD, w2, events, r2.path, {}).length : null; };
  const base = ok(objs); if (base == null) return { n, log: ["the saved route no longer clears: nothing done"] };
  for (const f of floating({ ...level, objects: objs })) {
    const c = Math.floor(f.x / 30), r = Math.floor(f.y / 30), d = { 0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0] }[f.rot] || [0, -1];
    const bc = c + d[0], br = r + d[1], blk = { id: 1, x: bc * 30 + 15, y: br * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} };
    const sl = br >= 0 ? ok(objs.concat([blk])) : null;
    if (sl != null && sl <= base) { objs = objs.concat([blk]); spec.objects.push(["block", bc, br]); n++; log.push(`block ${c}, row ${r}: a holder block at column ${bc}, row ${br}`); continue; }
    const i = spec.objects.findIndex(q => Array.isArray(q) && q[0] === "spike" && q[1] === c && q[2] === r);
    const o2 = objs.filter(q => !(isSpike(q) && Math.abs(q.x - f.x) < 1 && Math.abs(q.y - f.y) < 1)), s2 = i >= 0 ? ok(o2) : null;
    if (s2 != null && s2 <= base) { objs = o2; spec.objects.splice(i, 1); n++; log.push(`block ${c}, row ${r}: spike taken out (a holder there breaks the route)`); continue; }
    log.push(`block ${c}, row ${r}: left (${i < 0 ? "not in the spec: the deco pass put it" : "a holder and taking it out both break the route or open a slide"})`); }
  return { n, log };
}
module.exports = { floating, fixSpec };

if (require.main === module) {
  const a = process.argv.slice(2), ROOT = path.join(__dirname, "..");
  if (a.includes("--fix")) { require("./heavy.js").claim();
    const specF = a[a.indexOf("--fix") + 1], spec = JSON.parse(fs.readFileSync(specF, "utf8")), li = a.indexOf("--level");
    const lvlF = li >= 0 ? a[li + 1] : path.join(ROOT, "levels", spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".gdlvl");
    const L = readGdlvl(lvlF), S = require("./solutions.js").get(L.levelStr, true);
    if (!S || !S.events) { console.log("no saved route for " + lvlF); process.exit(1); }
    const r = fixSpec(spec, L.level, S.events); for (const l of r.log) console.log("  " + l);
    console.log(`${L.name}: fixed ${r.n} spike(s) on nothing`);
    if (r.n && !a.includes("--dry")) { fs.writeFileSync(specF, JSON.stringify(spec, null, 1)); console.log("wrote " + specF); }
    process.exit(0);
  }
  let files = a.filter(x => !x.startsWith("--"));
  if (!files.length) files = fs.readdirSync(path.join(ROOT, "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, "levels", f));
  let bad = 0;
  for (const f of files) { let R; try { R = readGdlvl(f); } catch (e) { continue; }
    const r = floating(R.level); if (r.length) bad++;
    if (a.includes("--json")) { console.log(JSON.stringify({ file: path.basename(f), floating: r })); continue; }
    console.log(`${r.length ? "FLOAT" : "ok   "} ${R.name}: ${r.length} spike(s) on nothing${r.length ? ": blocks " + r.slice(0, 8).map(q => q.block + (q.rot ? " (rot " + q.rot + ")" : "")).join(", ") + (r.length > 8 ? " ..." : "") : ""}`); }
  process.exit(bad ? 1 : 0);
}
