#!/usr/bin/env node
// node tools/airhaz.js <level.gdlvl | version.json.gz> [...] [--route r.json] [--reach 125]
//   -> INVISIBLE HAZARDS IN THE WAY: a spike or saw that is not drawn (hidden, or faded out) and has nothing drawn where it stands, near enough to
//      the route to be flown into. Evgeni 2026-12-24 on the turning tower, with GD's hitboxes on: "we cannot have ... something in the path [that]
//      is completely invisible. That's like a showstopper". A hidden saw UNDER a drawn wall, thorn or drawing is how the smooth walls work and is
//      fine: from the player towards the hazard something drawn must come first, or lie over its near half.
//      Drawn = a block, slope or hazard one can see, or decoration on B2 and in front of it (scenery behind the play does not count). Only a whole
//      row of hidden saws (an edge) may have its drawing further back, when nearly all of the row lies on it and he does not (a ski bank, from above).
//   AIR <seconds> block <n>: ... in a flown part (exit 1: nobody gets such a level), "on foot" = a line to look at. rules.js "invisible hazards" (FAIL), tools/wip.js put refuses such a level. Test: node tests/airhaz.js
"use strict";
const io = require("./io.js"), GD = io.GD, VFX = require("../lib/vfx.js").VFX, LOOK = require("../lib/look.js").LOOK, TPS = 240;
const info = o => GD.objInfo(o.id) || {}, num = (o, k) => +((o.props || {})[k]) || 0;
const scale = o => { const s = num(o, 32) || 1; return [s * (num(o, 128) || 1), s * (num(o, 129) || 1)]; };
const DISC = { 1764: 4, 1765: 4, 497: 25 };
// does the drawing of o cover the point? squares, right triangles (693: the corner is bottom right, before flips), discs; anything else by its box
function covers(o, x, y) {
  const [sx, sy] = scale(o), a = (o.rot || 0) * Math.PI / 180, dx = x - o.x, dy = y - o.y, c = Math.cos(a), s = Math.sin(a);
  let u = (dx * c - dy * s) / Math.abs(sx || 1), v = (dx * s + dy * c) / Math.abs(sy || 1); if (o.flipX) u = -u; if (o.flipY) v = -v;
  const I = info(o); if (DISC[o.id]) return Math.hypot(u, v) <= DISC[o.id]; if (I.shape === "saw") return Math.hypot(u, v) <= (I.r || 15) * 1.1;
  if (Math.abs(v) > 15 || Math.abs(u) > (o.id === 1293 ? 7.5 : 15)) return false; return o.id === 693 ? v <= u + 1 : true;
}
function check(L, o = {}) {
  const reach = o.reach ?? 125, objs = L.level.objects, V = L.vfx, path = L.path, n = path.length, out = [];
  const hazards = objs.filter(q => info(q).kind === "hazard" && (num(q, 135) === 1 || (q.props && q.props[57]))); if (!hazards.length || n < 2) return out;
  const items = objs.filter(q => info(q).kind !== "trigger" && num(q, 135) !== 1 && !["portal", "orb", "pad", "coin"].includes(info(q).kind) && !(info(q).kind === "decoration" && +(q.props || {})[32] === 0)).sort((a, b) => a.x - b.x), xs = items.map(q => q.x);
  const at = x => { let a = 0, b = xs.length; while (a < b) { const m = (a + b) >> 1; if (xs[m] < x) a = m + 1; else b = m; } return a; };
  const ticks = []; for (let k = 0; k < n; k += 4) ticks.push(k); const cells = new Map(); for (const k of ticks) { const c = Math.floor(path[k].x / 100); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(k); }
  const memo = new Map(), state = k => { if (!memo.has(k)) { if (memo.size > 40) memo.clear(); const LS = LOOK.stateAt(L.look, k / TPS); memo.set(k, V ? VFX.stateAt(V, k / TPS, LS) : LS); } return memo.get(k); };
  const pose = (q, k) => V && L.dyn.has(q._i) ? VFX.pose(V, state(k), q, q._i) : q, alpha = (q, k) => LOOK.objAlpha(q, state(k).alpha);
  for (const h of hazards) {
    let best = null; const c = Math.floor(h.x / 100), [sx, sy] = scale(h), I = info(h), r = I.r ? I.r * Math.max(Math.abs(sx), Math.abs(sy)) : Math.max((I.hit || {}).w * Math.abs(sx), (I.hit || {}).h * Math.abs(sy)) / 2 || 6;
    for (let d = -3; d <= 3; d++) for (const k of cells.get(c + d) || []) { const D = Math.hypot(path[k].x - h.x, path[k].y - h.y); if (!best || D < best.D) best = { D, k }; }
    if (!best || best.D > reach + 60 + r) continue; const k = best.k, hp = h.props && (h.props[57] || h.props[33]) ? pose(h, k) : h; if (!hp || (num(h, 135) !== 1 && alpha(hp, k) > 0.3)) continue;
    if (path[k].off && String((h.props || {})[57] || "").split(".").some(g => path[k].off[g])) continue;   // switched off just then (a door that is open for this pass: tools/concepts/wrap.js)
    const P = path[k], D = Math.hypot(P.x - hp.x, P.y - hp.y); if (D > reach + 60 + r || D < 1) continue;
    // on foot a jump ends about 70 units up, and what lies deep under the way only ends a fall that is lost already (kept until the rows are known)
    const flown = q => ["ship", "wave", "swing", "ufo"].includes(q.mode), fly = flown(P) && flown(path[Math.min(n - 1, k + 108)]) && flown(path[Math.max(0, k - 24)]), far = D > reach + r || !fly && D - r > ((hp.y - P.y) * (P.grav < 0 ? -1 : 1) < 0 ? 75 : 100);
    const pts = [], to = D - r * 0.5; for (let d = Math.min(12, to); d <= to + 0.01; d += Math.max(2, (to - 12) / 40)) pts.push([P.x + (hp.x - P.x) * d / D, P.y + (hp.y - P.y) * d / D]); pts.push([hp.x, hp.y]);
    const mid = pts[Math.floor(pts.length * 0.4)]; let seen = false, back = false; for (let i = at(h.x - 700); !seen && i < items.length && xs[i] < h.x + 700; i++) { const q = items[i], p = pose(q, k); if (!p) continue; const [a, b] = scale(p), R = 22 * Math.max(Math.abs(a), Math.abs(b), 1);
      if (Math.abs(p.x - hp.x) > R + D || Math.abs(p.y - hp.y) > R + D || alpha(p, k) < 0.35) continue; if (info(p).kind === "decoration" && num(p, 24) < 1) { if (!back && pts.slice(-4).some(([x, y]) => covers(p, x, y)) && !covers(p, P.x, P.y) && !covers(p, mid[0], mid[1])) back = true; } else if (pts.some(([x, y]) => covers(p, x, y))) seen = true; }
    if (!seen) out.push({ fly, far, back, t: +(k / TPS).toFixed(2), x: Math.round(hp.x), y: Math.round(hp.y), id: h.id, r: Math.round(r), gap: Math.round(D - r - 15) });
  }
  // rows: hidden hazards that touch one another; one whose length is drawn, further back, is an edge he can see
  out.sort((a, b) => a.x - b.x); const row = out.map((q, i) => i), root = i => { while (row[i] !== i) i = row[i] = row[row[i]]; return i; };
  out.forEach((q, i) => { for (let j = i + 1; j < out.length && out[j].x - q.x < q.r + 80; j++) if (Math.hypot(out[j].x - q.x, out[j].y - q.y) < q.r + out[j].r + 12) row[root(j)] = root(i); });
  const n2 = new Map(); out.forEach((q, i) => { const e = n2.get(root(i)) || { n: 0, back: 0 }; e.n++; e.back += q.back ? 1 : 0; n2.set(root(i), e); });
  return out.filter((q, i) => { const e = n2.get(root(i)); return !q.far && !(e.n >= 4 && e.back >= 0.8 * e.n); }).sort((a, b) => a.t - b.t);
}
const say = q => `${q.fly ? "AIR" : "on foot,"} ${q.t} s block ${Math.round(q.x / 30)}: a hidden hazard (id ${q.id}, radius ${q.r}) stands in the open ${q.gap} units from the player, nothing is drawn there`;
// the ones that stop a level from being shown: in the open in a flown part
const stops = L => check(L).filter(q => q.fly);
module.exports = { check, stops, covers, say };
if (require.main === module) { const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, vals = ["--route", "--reach"], files = a.filter((q, i) => !q.startsWith("--") && !vals.includes(a[i - 1])); let bad = 0;
  for (const f of files) { const row = require("./wbshots.js").loadRow(f, opt("--route")), L = require("../lib/scene.js").prepare(row.level, (row.solution || {}).events || []), r = check(L, { reach: +opt("--reach") || undefined }); bad += r.filter(q => q.fly).length;
    console.log(`${row.name || f}: ${r.length ? r.length + " invisible hazard(s) in the way" : "no invisible hazard in the way"}`); for (const q of r.slice(0, 12)) console.log("  " + say(q)); if (r.length > 12) console.log(`  ... and ${r.length - 12} more`); }
  process.exit(bad ? 1 : 0); }
