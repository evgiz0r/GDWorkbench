#!/usr/bin/env node
// node tools/loosehaz.js <spec.json> --route r.json [--write]     a hazard drawn on a portal, a spike that hangs on nothing
// node tools/loosehaz.js <level.gdlvl>                            only names them
//
// GDLM 141's pictures (2027-01-02): a pillar's saw stood inside the upper half of a size portal, and two spikes hung in the air a block away from their floor or roof. Nobody can read
// either. A hazard on a portal goes out (the portal is there to be taken: nothing may sit in its ring); a spike on nothing gets a block on its base side, or goes out where the route
// needs that place. The route must play exactly on. In tools/handround.js ("loose hazards"); tools/judge.js names both ("hazard on a portal"). Module: find(objs) -> [{kind, x, y, id}],
// fix(spec, L) -> {found, done, lines, clears}, L = swapsection.js load(). Test: node tests/loosehaz.js.
"use strict";
const fs = require("fs"), { GD } = require("./io.js"), M = require("./make.js"), { rowOf } = require("./gatecatch.js"), SB = require("./spikebase.js");
const KIND = new Set(["mode", "gravity", "speed", "size", "dual"]), hid = o => String((o.props || {})[135] || "") === "1" || String((o.props || {})[121] || "") === "1";
function onPortals(objs) { const P = [], H = []; for (const o of objs) { if (hid(o)) continue; const d = GD.objInfo(o.id, o); if (!d) continue; if (KIND.has(d.kind)) P.push(o); else if (d.kind === "hazard") H.push([o, d]); }
  const out = []; for (const p of P) { const s = +((p.props || {})[129] || (p.props || {})[32] || 1); for (const [h, d] of H) { const r = d.r || Math.min(15, (d.h || 20) / 2 + 4), dx = Math.abs(h.x - p.x), dy = Math.abs(h.y - p.y); if (dx < 10 + 0.7 * r && dy < 40 * s + 0.7 * r - 8) out.push({ kind: "hazard on a portal", x: h.x, y: h.y, id: h.id }); } } return out; }
const find = objs => onPortals(objs).concat(SB.floating({ objects: objs }).map(q => ({ kind: "spike on nothing", x: q.x, y: q.y, id: q.id, rot: q.rot })));
function fix(spec, L) {
  const base = GD.run(L.w, L.ev), same = w => { const b = GD.run(w, L.ev); return b.done && b.path.length === base.path.length && [0.25, 0.5, 0.75, 1].every(f => Math.abs(b.path[Math.floor((b.path.length - 1) * f)].y - base.path[Math.floor((b.path.length - 1) * f)].y) < 1e-6); };
  const all = find(L.objs), out = { found: all.length, done: 0, lines: [] };
  for (const q of all) { const i = rowOf(spec.objects, q), say = t => out.lines.push(`block ${(q.x / 30).toFixed(1)}, ${q.kind}: ${t}`); if (i < 0) { say("not a row of the spec, left"); continue; }
    const row = spec.objects[i], parts = [].concat(M.toObj(row)); if (parts.length > 1) { say("one piece of a bigger row, left"); continue; }
    const gone = L.objs.filter(o => !(o.id === q.id && Math.abs(o.x - q.x) < 0.6 && Math.abs(o.y - q.y) < 0.6)), put = (objs, f, t) => { const w = GD.makeWorld(objs, L.header); if (!same(w)) return false; L.objs = objs; L.w = w; f(); out.done++; say(t); return true; };
    if (q.kind === "spike on nothing") { const a = ((q.rot || 0) % 360 + 360) % 360, d = a === 180 ? [0, 1] : a === 90 ? [-1, 0] : a === 270 ? [1, 0] : [0, -1], c = Math.floor(q.x / 30) + d[0], r = Math.floor(q.y / 30) + d[1], e = ["block", c, r], held = L.objs.concat([].concat(M.toObj(e))), near = held.some(o => { const k = (GD.objInfo(o.id, o) || {}).kind; return (k === "solid" || k === "slope") && Math.abs(o.x - (c * 30 + 15)) + Math.abs(o.y - (r * 30 + 15)) > 29 && Math.abs(o.x - (c * 30 + 15)) + Math.abs(o.y - (r * 30 + 15)) < 31; });
      if (r >= 0 && near && put(held, () => spec.objects.push(e), "a block holds it")) continue; }
    if (!put(gone, () => spec.objects.splice(i, 1), "taken out")) say("the route changes without it, left"); }
  out.clears = !!GD.run(L.w, L.ev).done; return out;
}
module.exports = { find, fix, onPortals };
if (require.main === module) { const a = process.argv.slice(2), f = a.find(q => /\.gdlvl$/.test(q)), k = a.indexOf("--route");
  if (f) { for (const q of find(require("./io.js").readGdlvl(f).level.objects)) console.log(`  block ${(q.x / 30).toFixed(1)}, y ${Math.round(q.y)}: ${q.kind}`); process.exit(0); }
  if (!a[0] || k < 0) { console.log("usage: node tools/loosehaz.js <spec.json> --route r.json [--write] | <level.gdlvl>"); process.exit(1); }
  const L = require("./swapsection.js").load(a[0], a[k + 1]), spec = JSON.parse(fs.readFileSync(a[0], "utf8")), r = fix(spec, L); for (const l of r.lines) console.log("  " + l); console.log(`${r.found} loose hazard(s), ${r.done} put right; ${r.clears ? "the route clears" : "THE ROUTE DIES"}`);
  if (a.includes("--write") && r.done && r.clears) require("./specjson.js").write(a[0], spec); }
