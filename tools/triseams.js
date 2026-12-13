#!/usr/bin/env node
// Usage: node tools/triseams.js <level.gdlvl> [...]   -- solid faces drawn from right triangles (693) with nothing under their seams
//
// Evgeni 2026-12-02, HouseAdventure round 15 in GD: "therer are some wierd artifacts on the sofa and i see the ball behind the
// sofa". The sofa's back (tools/ballroom.js box3 -> depth3d.poly) is a parallelogram cut into right triangles; GD draws each
// 693 with soft edges, so every seam between two triangles lets what is behind show through as a thin streak -- the darker
// faces under it, and the ball rolling in the lane behind. The viewer fills polygons exactly, so it never showed. The cure
// is depth3d.under(): strips of 211 in the face's own colour inside it, under the triangles.
//
//   check(level) -> [{block, n}]  clusters (by 3-block column) of big opaque triangles (area >= MIN_AREA) with no square of
//                                 their own channel and layer under their centre; rules.js "triangle seams" lists them (WARN)
"use strict";
const A = require("../lib/objects_art.js");
const MIN_AREA = 300, MIN_N = 6;
const art = id => (A.ART || {})[id];
const layerOf = o => { const z = +((o.props || {})[24] || 0); return z || ((art(o.id) || [])[0]) || 5; };
const chOf = o => +((o.props || {})[21] || 0) || ((art(o.id) || [])[2] || 0);
const sc = (o, k) => { const p = o.props || {}; return 30 * +(p[32] || 1) * +(p[k] || 1); };

function opacityChannels(header) {   // channels with opacity < 1 or blending: a backing would change their look, not checked
  const out = new Set(), m = /(^|,)kS38,([^,]*)/.exec(header || "");
  if (m) for (const d of m[2].split("|").filter(Boolean)) { const a = d.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = a[i + 1];
    if (f[6] == null) continue; if (f[5] === "1" || (f[7] != null && +f[7] < 0.99)) out.add(+f[6]); }
  return out;
}

function check(level) {
  const skip = opacityChannels(level.header), sq = new Map(), key = (L, c) => L + ":" + c;
  for (const o of level.objects) if (o.id === 211 || o.id === 1764) { const k = key(layerOf(o), chOf(o)); if (!sq.has(k)) sq.set(k, []);
    const w = sc(o, 128) / 2, h = sc(o, 129) / 2, r = +(o.rot || 0) % 90 ? Math.max(w, h) : 0; sq.get(k).push(r ? [o.x - r, o.x + r, o.y - r, o.y + r] : [o.x - w, o.x + w, o.y - h, o.y + h]); }
  // seam bars (tools/bgart.js): a thin 211 laid along the leg two right triangles share; a triangle with such a bar of its
  // channel and layer along one of its sides (both ends of the bar inside its box) is backed where it matters, at the seam
  const bars = new Map();
  for (const o of level.objects) { if (o.id !== 211) continue; const w = sc(o, 128), h = sc(o, 129); if (Math.min(w, h) > 6) continue;
    const len = Math.max(w, h) / 2, th = (+(o.rot || 0)) * Math.PI / 180, along = h >= w ? [Math.sin(th), Math.cos(th)] : [Math.cos(th), -Math.sin(th)];
    const k = key(layerOf(o), chOf(o)); if (!bars.has(k)) bars.set(k, []);
    bars.get(k).push([[o.x - along[0] * len, o.y - along[1] * len], [o.x + along[0] * len, o.y + along[1] * len]]); }
  const cl = new Map();
  for (const o of level.objects) { if (o.id !== 693) continue; const ch = chOf(o); if (skip.has(ch)) continue;
    const w = sc(o, 128), h = sc(o, 129); if (w * h / 2 < MIN_AREA) continue;
    // the triangle's centroid sits a sixth of its size in from the box's centre toward the right angle; the box's centre
    // lies on the hypotenuse, the seam itself, so test a point a little inside: the centroid's side is unknown here (rot / flip),
    // so test the four quarter points and call it backed when any square of its channel holds two of them
    const L = layerOf(o), list = sq.get(key(L, ch)) || [], pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [o.x + a * w / 6, o.y + b * h / 6]);
    const hit = pts.filter(([x, y]) => list.some(b => x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3])).length;
    if (hit >= 2) continue;
    const r = Math.max(w, h) / 2 + 4, inBox = ([x, y]) => Math.abs(x - o.x) <= r && Math.abs(y - o.y) <= r;
    if ((bars.get(key(L, ch)) || []).some(([a, b]) => inBox(a) && inBox(b) && Math.hypot(b[0] - a[0], b[1] - a[1]) >= 0.5 * Math.min(w, h))) continue;
    const c = Math.floor(o.x / 90); cl.set(c, (cl.get(c) || 0) + 1); }
  return [...cl].filter(([, n]) => n >= MIN_N).map(([c, n]) => ({ block: c * 3, n })).sort((a, b) => a.block - b.block);
}
module.exports = { check, MIN_AREA };

if (require.main === module) {
  const { readGdlvl } = require("./io.js"), files = process.argv.slice(2).filter(a => !a.startsWith("--"));
  if (!files.length) { console.log("usage: node tools/triseams.js <level.gdlvl> [...]"); process.exit(1); }
  for (const f of files) { const L = readGdlvl(f).level, r = check(L), n = r.reduce((s, e) => s + e.n, 0);
    console.log(`${f}: ${r.length ? n + " big triangles with nothing under their seams, in " + r.length + " spots (GD shows the seams)" : "ok, every big triangle face has a backing"}`);
    for (const e of r.slice(0, 20)) console.log(`  block ${e.block}: ${e.n}`); }
}
