// node tools/playtop.js <level.gdlvl> [...] [--fix]  -- portals, orbs and pads drawn under blocks or deco
//
// Evgeni 2026-12-01, ThroughHell v5.11 in GD: "the portal is behind the blocks or the deco" (a structure's corner over a
// ufo portal). GD draws by layer (key 24: B5 -5 .. B1 3, T1 5, T2 7, T3 9, T4 11), then z order (key 25) inside a layer;
// a portal sits on T1 order 10 by default, orbs and pads lower -- and our structure deco is on T1 / T2 with orders past it.
//   COVERED  a play object (portal of any kind, orb, pad, teleport) with a plain block / deco piece over it: that piece on a
//            higher layer, or on its layer with a higher order (blending deco on its layer draws under it, tools/blendlayer.js)
//   check(level) -> [{id, x, y, block, by}]
//   fix(level)   -> n: each covered play object moved to the top covering layer (T1 at least), its order past every piece
//                   over it; make.js runs it on every write, rules.js "play on top" gates on check()
//   A play object that is never drawn (its group taken to alpha 0 and never back: machinery under a scene, a 3D stand-in's real
//   pad) is left where it is: lifting it showed HouseAdventure's real yellow pads through the table's cover (Evgeni 2026-12-03:
//   "some yellow pad not hidden just flashing in the screen").
//   throughCover(level) -> [{id, block, cover}]: a visible play object drawn over a big camera-locked cover (a scene that hides
//                   the 2D level: depth3d, ballroom, tvscene), so it shows through it; rules.js "machinery shows"
"use strict";
const A = require("../lib/objects_art.js"), O = require("../lib/objects.js"), BL = require("./blendlayer.js");
const PLAY = new Set(["mode", "gravity", "speed", "size", "dual", "orb", "pad", "teleport", "special"]);
const art = id => (A.ART || {})[id];
const layerOf = o => { const z = +((o.props || {})[24] || 0); return z || ((art(o.id) || [])[0]) || 5; };
const orderOf = o => { const z = (o.props || {})[25]; return z != null && z !== "" ? +z : ((art(o.id) || [])[1] || 0); };
const chOf = o => +((o.props || {})[21] || 0) || ((art(o.id) || [])[2] || 0);
const isPlay = o => { const d = O.objInfo(o.id); return !!(d && PLAY.has(d.kind)); };
const box = (o, w0, h0) => { const p = o.props || {}, s = +(p[32] || 1), w = w0 * s * +(p[128] || 1), h = h0 * s * +(p[129] || 1), r = Math.max(w, h);
  return +(o.rot || (o.props || {})[6] || 0) % 90 ? [o.x - r, o.x + r, o.y - r, o.y + r] : [o.x - w, o.x + w, o.y - h, o.y + h]; };
const HB = () => require("./barehaz.js");
const groupsOf = q => String((q.props || {})[57] || "").split(".").map(Number).filter(Boolean);
const neverDrawn = (level, hid) => o => groupsOf(o).some(g => hid.has(g));
function covers(level) {
  const bl = BL.blendChannels(level.header), never = neverDrawn(level, HB().hiddenGroups(level.objects)), unseen = o => (o.props || {})[135] === "1", play = level.objects.filter(o => o.x != null && isPlay(o) && !never(o) && !unseen(o));   // 135: never drawn, so neither covered nor covering
  if (!play.length) return [];
  const pb = play.map(o => ({ o, b: box(o, 12, o.id === 35 || o.id === 67 || o.id === 140 || o.id === 1332 ? 6 : 36), L: layerOf(o), z: orderOf(o), ring: ["orb", "pad"].includes(O.objInfo(o.id).kind) }));
  // a sheet (3+ blocks both ways) whose group is faded out or slid away by a trigger: a room's closed front that opens before he
  // comes in, lights that go out once he has left (the doll house, 2026-12-23) -- a scene change, not a piece in front of the play
  const drv = new Set(level.objects.filter(o => (o.id === 1007 && o.props[35] != null && +o.props[35] === 0) || (o.id === 901 && o.props[141] !== "1" && o.props[142] !== "1" && Math.hypot(+(o.props[28] || 0), +(o.props[29] || 0)) >= 90)).map(o => +o.props[51]));
  const wide = d => { const p = d.props || {}, s = +(p[32] || 1); return s * +(p[128] || 1) >= 3 && s * +(p[129] || 1) >= 3; }, front = new Set();
  if (drv.size) for (const d of level.objects) if (d.x != null && d.props && d.props[57] && wide(d)) for (const g of groupsOf(d)) if (drv.has(g)) front.add(g);
  const sheet = d => front.size > 0 && groupsOf(d).some(g => front.has(g));   // with the trim drawn on it
  const xs = pb.map(q => q.o.x), lo = Math.min(...xs) - 120, hi = Math.max(...xs) + 120, out = [];
  for (const d of level.objects) { if (d.x == null || d.x < lo || d.x > hi || isPlay(d) || d.id === 914 || unseen(d) || sheet(d)) continue;
    const p = d.props || {}; if (p[174] === "1" || bl.has(chOf(d))) continue;   // blending: drawn under the plain pieces of its layer
    const k = (O.objInfo(d.id) || {}).kind; if (k === "trigger" || k === "hazard") continue;
    const dl = layerOf(d), dz = orderOf(d); let db = null;
    const s = +(p[32] || 1), thin = 30 * s * Math.min(+(p[128] || 1), +(p[129] || 1)) < 6;   // a line or spark (an orb's flare as he takes it) crosses an orb, it does not hide it
    for (const q of pb) { if (dl < q.L || (dl === q.L && dz <= q.z) || (thin && q.ring)) continue; db = db || box(d, 15, 15);
      if (db[0] < q.b[1] - 2 && db[1] > q.b[0] + 2 && db[2] < q.b[3] - 2 && db[3] > q.b[2] + 2) out.push({ q, d, dl, dz }); } }
  return out;
}
function check(level) { const seen = new Map(); for (const c of covers(level)) if (!seen.has(c.q.o)) seen.set(c.q.o, { id: c.q.o.id, x: Math.round(c.q.o.x), y: Math.round(c.q.o.y), block: +(c.q.o.x / 30).toFixed(1), by: c.d.id }); return [...seen.values()]; }
function fix(level) {
  let n = 0;
  for (let round = 0; round < 3; round++) { const cs = covers(level); if (!cs.length) break; const top = new Map();
    for (const c of cs) { const t = top.get(c.q.o) || { L: Math.max(5, c.q.L), z: c.q.z }; if (c.dl > t.L) { t.L = c.dl; t.z = c.dz; } else if (c.dl === t.L) t.z = Math.max(t.z, c.dz); top.set(c.q.o, t); }
    for (const [o, t] of top) { o.props = o.props || {}; o.props[24] = String(t.L); o.props[25] = String(t.z + 1); n++; } }
  return n;
}
// big deco pieces (T1 or higher: in front of the play layer, so a sky behind is not one) in a group locked to the camera (move trigger 901 with key 141 / 142): over the x the camera moves while
// the lock lasts (key 10 s at the level's 1x 311.6 units a second, a lower bound), a play object drawn above one shows
function throughCover(level) {
  const never = neverDrawn(level, HB().hiddenGroups(level.objects)), locks = new Map(), out = [];
  for (const q of level.objects) if (q.id === 901) { const p = q.props || {}; if (p[141] !== "1" && p[142] !== "1") continue;
    const g = +p[51]; if (!g) continue; (locks.get(g) || locks.set(g, []).get(g)).push([q.x, q.x + 311.6 * +(p[10] || 0)]); }
  const covs = [];
  for (const d of level.objects) { if (d.x == null || isPlay(d)) continue; const p = d.props || {}, s = +(p[32] || 1), w = s * +(p[128] || 1), h = s * +(p[129] || 1);
    if (w * h < 100 || layerOf(d) < 5) continue; for (const g of groupsOf(d)) for (const sp of locks.get(g) || []) covs.push({ d, sp, L: layerOf(d), z: orderOf(d) }); }
  if (!covs.length) return out;
  for (const o of level.objects) { if (o.x == null || !isPlay(o) || never(o)) continue; const L = layerOf(o), z = orderOf(o);
    const c = covs.find(c => o.x >= c.sp[0] && o.x <= c.sp[1] && (L > c.L || (L === c.L && z > c.z)));
    if (c) out.push({ id: o.id, block: +(o.x / 30).toFixed(1), row: +(o.y / 30).toFixed(1), cover: c.d.id }); }
  return out;
}
// PORTALS IN BLOCKS (Evgeni 2026-12-02 on GDLM 101: "portal hidden with half block"): a mode / gravity / speed portal whose drawn
// box (12 x 36 half sizes, its scale) reaches 4+ units into a solid block's cell -- whatever the layers, GD draws the portal's
// back half under the blocks; typebuild's gate seal now fills above the portal's real box (tools/gateseal.js); rules.js "portal in block"
function inBlock(level) {
  const sol = level.objects.filter(o => (O.objInfo(o.id) || {}).kind === "solid" && !((o.props || {})[128] || (o.props || {})[129] || (o.props || {})[32])), out = [];
  for (const o of level.objects) { const k = (O.objInfo(o.id) || {}).kind; if (!["mode", "gravity", "speed", "size", "dual"].includes(k) || (o.props || {})[135] === "1") continue;   // 135: a hidden copy (tools/gatecatch.js), nothing drawn
    const b = box(o, 12, 36); let worst = 0;
    for (const d of sol) { if (Math.abs(d.x - o.x) > 60 || Math.abs(d.y - o.y) > 120) continue;
      const ox = Math.min(b[1], d.x + 15) - Math.max(b[0], d.x - 15), oy = Math.min(b[3], d.y + 15) - Math.max(b[2], d.y - 15);
      if (ox > 4 && oy > 4) worst = Math.max(worst, Math.min(ox, oy)); }
    if (worst) out.push({ id: o.id, block: +(o.x / 30).toFixed(1), row: +(o.y / 30).toFixed(1), depth: Math.round(worst) }); }
  return out;
}
module.exports = { check, fix, isPlay, inBlock, throughCover };
if (require.main === module) {
  const io = require("./io.js"), path = require("path"), args = process.argv.slice(2), doFix = args.includes("--fix"); let bad = 0;
  for (const f of args.filter(a => !a.startsWith("--"))) { const r = io.readGdlvl(f), c = check(r.level); bad += c.length;
    console.log(`${path.basename(f)}: ${c.length ? c.length + " COVERED" : "ok"}`); for (const q of c.slice(0, 12)) console.log(`  COVERED id ${q.id} at block ${q.block} (y ${q.y}) under id ${q.by}`);
    const tc = throughCover(r.level); bad += tc.length; for (const q of tc.slice(0, 12)) console.log(`  SHOWS id ${q.id} at block ${q.block} row ${q.row}: drawn over a camera-locked cover (id ${q.cover}) -- hide it (alpha 0 group)`);
    if (doFix && c.length) { const n = fix(r.level); io.writeGdlvl(f, r.rec, r.level); console.log(`  fixed: ${n} play object(s) lifted`); } }
  process.exit(bad ? 1 : 0);
}
