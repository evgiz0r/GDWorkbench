#!/usr/bin/env node
// node tools/hazcontrast.js <level.gdlvl ...> [--json]
//   -> HAZARDS TELL APART FROM THE BACKGROUND (Evgeni 2026-12-11 on Hellgate 1:30 v11: "its hard to tell from background to the
//      actual hazards ... super black or those fountains, just look like hazards with their effect, while some spikes are less
//      visible. we need to clearly differentiate"). Colours from the header + colour triggers (each channel's brightest), no render:
//        BLEND   a hazard whose body and brightest drawn part both sit within 80 (RGB distance) of the block dressing next to it
//                (within 1.5 blocks), or whose brightest part has the block's hue (30 deg) and value (luma 80): a red spike on an orange block
//        LOOKALIKE  background deco of a block or more (layers B5-B2, not blending) in the hazards' own body colour (within 60
//                of their median), 5+ pieces on one screen: black towers beside black spikes
//        HOT     big white-hot blending glow (luma >= 225, a block or more) away from every hazard: it reads
//                as a hazard's edge (the white-hot fountains)
//   The fix is in the generators: tools/structdeco.js contrastOf / hazardPal (hazards in their own colours, black = danger by
//   default), tools/scenes/decochunk.js (the board replaces the towers and fountains). rules.js "hazard contrast".
//   Exported: check(level) -> {blend, lookalike, hot, hazards}
"use strict";
const SPK = require("./spikedesign.js"), OBJ = require("../lib/objects.js");
const L = { B5: -5, B4: -3, B3: -1, B2: 1 }, BGZ = new Set(Object.values(L).map(String));
function channels(header, objects) { const m = /(?:^|,)kS38,([^,]*)/.exec(header || ""), out = {}, blend = {};
  if (m) for (const c of m[1].split("|")) { const a = c.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = +a[i + 1]; if (f[6] != null) { out[f[6]] = [f[1] || 0, f[2] || 0, f[3] || 0]; if (f[5] === 1) blend[f[6]] = true; } }
  for (const t of objects) if (t.id === 899 && t.props) { const c = +t.props[23], rgb = [+t.props[7] || 0, +t.props[8] || 0, +t.props[9] || 0];
    if (c && (!out[c] || Math.max(...rgb) > Math.max(...out[c]))) out[c] = rgb; if (c && t.props[17] === "1") blend[c] = true; }
  return { rgb: out, blend }; }
const hsvOf = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; };
const luma = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
// the edge (a hazard's brightest part) reads against the block when its hue is far off, or its value is: a red-orange rim on an
// orange block does not (v11 at 74 s)
const sameLook = (e, b) => { const E = hsvOf(e), Bh = hsvOf(b); if (E[1] < 0.35 || Bh[1] < 0.35) return Math.abs(luma(e) - luma(b)) < 50;
  const dh = Math.min(Math.abs(E[0] - Bh[0]), 360 - Math.abs(E[0] - Bh[0])); return dh < 30 && Math.abs(luma(e) - luma(b)) < 80; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function check(level) {
  const O = level.objects, C = channels(level.header, O);
  const colOf = o => { const p = o.props || {}, c = +(p[21] || 0); if (!c) return null; const rgb = C.rgb[c]; if (!rgb) return null;
    const v = String(p[43] || "").split("a"), v2 = v.length >= 3 && v[2] !== "" ? +v[2] : 1, val = isFinite(v2) ? v2 : 1;
    if (v[4] === "1") return rgb.map(q => Math.max(0, Math.min(255, q + val * 255)));   // additive value (tools/bgart.js tones)
    return rgb.map(q => q * val); };
  const size = o => { const p = o.props || {}, s = +(p[32] || 1); return [30 * s * +(p[128] || 1), 30 * s * +(p[129] || 1)]; };
  const kind = id => (OBJ.objInfo(id) || {}).kind;
  const H = O.filter(o => SPK.kindOf(o.id)), solids = O.filter(o => kind(o.id) === "solid");
  const deco = O.filter(o => o.id !== 899 && !SPK.kindOf(o.id) && kind(o.id) !== "solid" && kind(o.id) !== "trigger");
  const grid = (arr, n) => { const g = new Map(); for (const o of arr) { const k = Math.floor(o.x / n) + "," + Math.floor(o.y / n); (g.get(k) || g.set(k, []).get(k)).push(o); } return g; };
  const near = (g, n, o, r) => { const out = [], cx = Math.floor(o.x / n), cy = Math.floor(o.y / n), k = Math.ceil(r / n);
    for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) for (const q of g.get((cx + a) + "," + (cy + b)) || []) if (Math.hypot(q.x - o.x, q.y - o.y) <= r) out.push(q); return out; };
  const gD = grid(deco, 60), gS = grid(solids, 60), gH = grid(H, 90);
  // a hazard's drawn parts = deco inside its cell; a block's dressing = deco inside its cell, not blending
  const blend = [], bodies = [];
  for (const h of H) { const r = SPK.kindOf(h.id) === "saw" ? 15 * SPK.sizeOf(h) : 15 * SPK.sizeOf(h);
    const parts = near(gD, 60, h, r).filter(o => !BGZ.has(String((o.props || {})[24] || ""))).map(colOf).filter(Boolean), own = colOf(h), cols = [own, ...parts].filter(Boolean); if (!cols.length) continue;
    const body = parts.length ? parts.reduce((a, c) => luma(c) < luma(a) ? c : a) : own;   // the darkest part = the body
    const edge = cols.reduce((a, c) => luma(c) > luma(a) ? c : a); bodies.push(body);
    const bs = near(gS, 60, h, 45); if (!bs.length) continue;
    const dress = bs.flatMap(b => near(gD, 60, b, 12)).filter(o => { const c = +((o.props || {})[21] || 0); return !C.blend[c] && !near(gH, 90, o, 18).length; }).map(colOf).filter(Boolean);   // a hazard's own parts are not the block's dressing
    if (!dress.length) continue;
    const avg = [0, 1, 2].map(i => dress.reduce((s, c) => s + c[i], 0) / dress.length);
    if (process.env.HC_DEBUG && +process.env.HC_DEBUG && Math.abs(h.x - +process.env.HC_DEBUG) < 300) console.log(h.id, h.x, h.y, body.map(Math.round), edge.map(Math.round), avg.map(Math.round));
    if ((dist(body, avg) < 80 && dist(edge, avg) < 80) || sameLook(edge, avg)) blend.push({ x: h.x, y: h.y, body: body.map(Math.round), block: avg.map(Math.round) }); }
  const med = bodies.length ? [0, 1, 2].map(i => bodies.map(b => b[i]).sort((a, b) => a - b)[bodies.length >> 1]) : null;
  // a hazard's own design parts (small, on it) are not background
  const screens = new Map(), hot = [];
  for (const o of deco) { const p = o.props || {}, c = +(p[21] || 0), rgb = colOf(o); if (!rgb) continue; const [w, hgt] = size(o); if (w * hgt < 900) continue;
    if (med && !C.blend[c] && BGZ.has(String(p[24] || "")) && dist(rgb, med) < 60 && !(w * hgt <= 1800 && near(gH, 90, o, 18).length)) { const k = Math.floor(o.x / 600); screens.set(k, (screens.get(k) || 0) + 1); }
    if (C.blend[c] && luma(rgb) >= 225 && !near(gH, 90, o, 90).length) hot.push({ x: o.x, y: o.y }); }
  const lookalike = [...screens].filter(([, n]) => n >= 5).map(([k, n]) => ({ x: k * 600, n }));
  return { blend, lookalike, hot, hazards: H.length, body: med && med.map(Math.round) };
}
module.exports = { check };
if (require.main === module) { const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(readGdlvl(f).level), b = (r.blend.length > 0) + (r.lookalike.length > 0) + (r.hot.length > 0); if (b) bad++;
    if (process.argv.includes("--json")) { console.log(JSON.stringify(Object.assign({ file: f }, r))); continue; }
    console.log(`${b ? "WARN" : "ok  "} ${f}: ${r.hazards} hazards (body ${r.body ? r.body.join(",") : "-"}); BLEND ${r.blend.length} in their block's colour, LOOKALIKE ${r.lookalike.length} screens of background in the hazards' colour, HOT ${r.hot.length} white-hot glows away from hazards`
      + (r.blend.length ? ` (first blend at block ${(r.blend[0].x / 30).toFixed(1)})` : "") + (r.lookalike.length ? ` (first lookalike screen at block ${(r.lookalike[0].x / 30).toFixed(0)})` : "")); }
  process.exit(bad ? 1 : 0); }
