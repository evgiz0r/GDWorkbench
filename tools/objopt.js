#!/usr/bin/env node
// tools/objopt.js -- fewer objects and triggers, the same picture and the same play (Evgeni 2026-12-12: "lets think a bit about
// object and other optimizations"). Lossless passes only: nothing a player can see or touch changes.
//
//   node tools/objopt.js <level.gdlvl> [...]            report what each pass would save
//   node tools/objopt.js <level.gdlvl> --fix [--out f]  apply them (in place unless --out)
//
// The passes (each skips anything it cannot prove safe):
//   DUP      exact copies of a non-trigger object (same id, place, every key): two identical sprites draw as one.
//   COVERED  static decoration (no group) wholly inside an opaque static square 211 drawn above it (a higher z layer; or the same
//            layer with a later z order, or the deco on a blending channel under a plain square). Opaque = its own opacity 1 and
//            a channel no header / colour trigger makes translucent or blending.
//   MERGE    squares 211 of one look (every key but place, scale, turn and flip) that touch or overlap become one stretched
//            square: rows first, then rows of one span stacked. Overlap is merged only when the squares are opaque and no alpha
//            trigger fades their groups (an overlap of translucent squares draws darker); only touching pieces otherwise. A group is
//            merged only if move (901), alpha (1007), toggle (1049) or pulse (1006) triggers alone use it (rotate / scale / area
//            triggers act per object). Skipped when another object of the same layer and z order overlaps the run (draw order
//            between them is placement order, which a merge would change). 211's sprite is a flat fill, so a stretched one looks
//            the same, minus the faint seams between tiles.
//   GROUPS   groups that only x-triggered move / alpha / rotate / pulse / toggle triggers use, with the very same triggers (same x,
//            same settings) and no object in two of them, become one group; the copies of the triggers go.
// Measured 2026-12-12 (PERF.md "Objects and lag"): tower 105 -6.5k objects, TowerOfSkill -5k, Hellgate 90 -4.8k objects and
// -1.1k triggers. make.js runs it on every write (spec "objopt": false = off).
"use strict";
const fs = require("fs"), path = require("path");
const IO = require("./io.js"), { GD } = IO;
const ART = require("../lib/objects_art.js").ART || {};
const num = (v, d) => v == null || v === "" ? d : +v;

let CAT = null;
function cat() {
  if (CAT) return CAT; CAT = new Map();
  try { for (const l of fs.readFileSync(path.join(__dirname, "..", "knowledge", "objects", "catalogue.tsv"), "utf8").split(/\r?\n/).slice(1)) {
    const c = l.split("\t"); if (c[0]) CAT.set(+c[0], { group: c[1], w: +c[5] || 1, h: +c[6] || 1 }); } } catch (e) {}
  return CAT;
}
const TRIG = new Set([899, 901, 1006, 1007, 1049, 1268, 1346, 1347, 1520, 1585, 1595, 1611, 1612, 1613, 1811, 1812, 1814, 1815, 1816, 1817,
  1818, 1819, 1912, 1913, 1914, 1915, 1916, 1917, 1931, 1932, 1934, 1935, 2015, 2016, 2062, 2066, 2067, 2068, 2899, 2900, 2901, 2903, 2904,
  2905, 2907, 2909, 2910, 2911, 2912, 2913, 2914, 2915, 2916, 2917, 2919, 2920, 2921, 2922, 2923, 2924, 2925, 2999, 3006, 3007, 3008,
  3009, 3010, 3011, 3012, 3013, 3014, 3015, 3016, 3017, 3018, 3019, 3020, 3021, 3022, 3023, 3024, 3029, 3030, 3031, 3032, 3033, 3600,
  3602, 3603, 3604, 3605, 3606, 3607, 3608, 3609, 3610, 3611, 3612, 3613, 3614, 3615, 3617, 3618, 3619, 3620, 3640, 3641, 3642, 3643, 3660, 3661, 3662]);
const isTrig = o => TRIG.has(o.id) || (GD.objInfo(o.id) || {}).kind === "trigger";
const groupsOf = o => { const s = (o.props || {})[57]; return s ? String(s).split(".").filter(Boolean) : []; };
const layerOf = o => num((o.props || {})[24], 0) || (ART[o.id] || [])[0] || 5;
const orderOf = o => num((o.props || {})[25], (ART[o.id] || [])[1] || 0);
const chOf = o => num((o.props || {})[21], 0) || (ART[o.id] || [])[2] || 0;
const sheetOf = o => (ART[o.id] || [])[6] || "";
// key 32 (one scale) and 128 / 129 (x / y) read differently across GD versions and our own tools: only objects without a 32
// are changed or used as a cover
const hasZ = o => { const p = o.props || {}; return p[24] != null && p[24] !== "" && p[24] !== "0" && p[25] != null && p[25] !== ""; };
const plainScale = o => num((o.props || {})[32], 1) === 1;
function box(o) {
  const p = o.props || {}, c = cat().get(o.id) || { w: 1, h: 1 }, r = num(p[6], 0);
  let w = 30 * c.w * Math.abs(num(p[128], 1)), h = 30 * c.h * Math.abs(num(p[129], 1));
  const q = ((r % 180) + 180) % 180;
  if (q === 90) [w, h] = [h, w]; else if (q) { const d = Math.hypot(w, h); w = h = d; }
  return { x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - h / 2, y1: o.y + h / 2 };
}

// channels that are ever translucent or blending (header kS38, colour triggers), and groups any alpha trigger touches
function looks(level) {
  const bad = new Set([1005, 1006, 1007]), m = /(^|,)kS38,([^,]*)/.exec(level.header || "");
  if (m) for (const d of m[2].split("|").filter(Boolean)) { const a = d.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = a[i + 1];
    if (f[6] == null) continue; if (f[5] === "1" || num(f[7], 1) < 1) bad.add(+f[6]); else bad.delete(+f[6]); }
  const faded = new Set(), use = new Map();
  for (const o of level.objects) { const p = o.props || {};
    if (o.id === 899 && (num(p[35], 1) < 1 || p[17] === "1" || p[60] === "1")) bad.add(num(p[23], 1));
    if (o.id === 1007 && p[51]) faded.add(String(p[51]));
    if (!isTrig(o)) continue;
    // every group a trigger names (the target, a centre, a target-of-move, follow ...): any key that is not the trigger's own
    // groups (57) and holds a whole number is counted, so an unknown key keeps its group out of the merges
    for (const [k, v] of Object.entries(p)) { if (k === "57" || !/^\d+$/.test(String(v))) continue;
      if (!["51", "71", "395", "401"].includes(k)) continue;
      const g = String(v); if (!use.has(g)) use.set(g, new Set()); use.get(g).add(k === "51" ? o.id : "ref" + k); } }
  // the furthest object sets the level's end (GD and the sim: endX = max x + 90) and the sim's sky (max y + 300): keep them
  let mx = -Infinity, my = -Infinity; for (const o of level.objects) { if (o.x > mx) mx = o.x; if (o.y > my) my = o.y; }
  return { bad, faded, use, edge: o => o.x >= mx - 1e-6 || o.y >= my - 1e-6 };
}
// GD (and the viewer) cull an object by where its CENTRE is: a long merged strip whose centre is off screen vanishes while its
// ends are still in view (seen on TowerOfSkill's rims, 2026-12-12). A merge never grows a piece past this span (units), or past
// the biggest piece it is made of.
const SPAN = 150;
const SHARED_OK = new Set([901, 1007, 1049, 1006]);   // act on a group as a whole (a merged square moves / fades / hides the same)

function dups(level) {
  const seen = new Set(), keep = [];
  let n = 0;
  for (const o of level.objects) {
    if (isTrig(o) || (GD.objInfo(o.id) || {}).kind !== "decoration" && !["solid", "hazard"].includes((GD.objInfo(o.id) || {}).kind)) { keep.push(o); continue; }
    const k = o.id + "|" + o.x + "|" + o.y + "|" + JSON.stringify(Object.entries(o.props || {}).filter(([a]) => a !== "1" && a !== "2" && a !== "3").sort());
    if (seen.has(k)) { n++; continue; } seen.add(k); keep.push(o);
  }
  return { n, keep };
}

const COVER_FAM = new Set(["deco-shapes", "deco-blocks"]);
function covered(level, L) {
  const O = level.objects, cells = new Map(), C = 60;
  const cover = [];
  O.forEach((o, i) => { if (o.id !== 211) return; const p = o.props || {};
    if (groupsOf(o).length || num(p[35], 1) < 1 || L.bad.has(chOf(o)) || !plainScale(o) || num(p[6], 0) % 90) return;
    const b = Object.assign(box(o), { i, z: layerOf(o), zo: orderOf(o), ex: hasZ(o) }); cover.push(b);
    for (let cx = Math.floor(b.x0 / C); cx <= Math.floor(b.x1 / C); cx++) for (let cy = Math.floor(b.y0 / C); cy <= Math.floor(b.y1 / C); cy++) {
      const k = cx + "," + cy; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(b); } });
  const drop = new Set();
  O.forEach((o, i) => {
    const c = cat().get(o.id); if (!c || !COVER_FAM.has(c.group) || (GD.objInfo(o.id) || {}).kind !== "decoration") return;
    if (groupsOf(o).length || !plainScale(o) || (GD.ART_GLOW || {})[o.id] || L.edge(o)) return;
    const a = box(o), z = layerOf(o), zo = orderOf(o), k = Math.floor((a.x0 + a.x1) / 2 / C) + "," + Math.floor((a.y0 + a.y1) / 2 / C);
    for (const b of cells.get(k) || []) {
      if (b.i === i || drop.has(b.i)) continue;
      if (a.x0 < b.x0 - 0.05 || a.x1 > b.x1 + 0.05 || a.y0 < b.y0 - 0.05 || a.y1 > b.y1 + 0.05) continue;
      // layers and orders only as written on both (a missing key 24 / 25 is read differently by GD's per-object default and
      // the viewer's 0: TowerOfSkill's door lost its fill on that)
      if (!b.ex || !hasZ(o)) continue;
      const above = b.z > z || (b.z === z && sheetOf(o) === "d" && (b.zo > zo || (b.zo === zo && b.i > i)));
      if (above) { drop.add(i); break; }
    }
  });
  return drop;
}

// An object's turn and flips live in o.rot / o.flipX / o.flipY (what lib/gd.js writes); keys 6 / 4 / 5 are only there on objects
// read from a file. The passes read the keys, so objects a builder has just made (scenekit obj, make.js) counted as unturned:
// two pieces turned apart on one spot went as "copies", and the two sides of a 1-block notch became one line down its middle
// (the looks demo, 2026-12-23). Write the keys from the fields first.
function syncTurn(objects) {
  for (const o of objects) { if (o.rot === undefined && o.flipX === undefined && o.flipY === undefined) continue;
    const p = o.props = o.props || {}, want = { 6: o.rot ? String(o.rot) : null, 4: o.flipX ? "1" : null, 5: o.flipY ? "1" : null };
    for (const k of ["6", "4", "5"]) if (want[k] == null) { if (p[k] != null) delete p[k]; } else if (num(p[k], 0) !== +want[k]) p[k] = want[k]; }
}
function merge(level, L) {
  const O = level.objects, cand = [];
  const groupOk = (gs, overlap) => gs.every(g => { const u = L.use.get(g); if (u && [...u].some(t => !SHARED_OK.has(t))) return false;
    return !(overlap && L.faded.has(g)); });
  O.forEach((o, i) => { if (o.id !== 211) return; const p = o.props || {};
    if (L.edge(o) || !plainScale(o) || num(p[35], 1) < 1 || (((num(p[6], 0) % 90) + 90) % 90) > 1e-6) return;
    const gs = groupsOf(o); if (!groupOk(gs, false)) return;
    const opaque = !L.bad.has(chOf(o)) && groupOk(gs, true);
    const rest = Object.assign({}, p); for (const k of ["2", "3", "4", "5", "6", "128", "129"]) delete rest[k];
    cand.push(Object.assign(box(o), { i, z: layerOf(o), zo: orderOf(o), ov: opaque, key: JSON.stringify(Object.entries(rest).sort()) })); });
  if (!cand.length) return { n: 0 };
  // other objects by layer, to keep draw order between a run and what is drawn among it
  const idx = new Map(), C = 120, mine = new Set(cand.map(c => c.i));
  O.forEach((o, i) => { if (mine.has(i) || isTrig(o)) return; const b = box(o), z = layerOf(o), zo = orderOf(o);
    for (let cx = Math.floor(b.x0 / C); cx <= Math.floor(b.x1 / C); cx++) for (let cy = Math.floor(b.y0 / C); cy <= Math.floor(b.y1 / C); cy++) {
      const k = z + ":" + cx + "," + cy; if (!idx.has(k)) idx.set(k, []); idx.get(k).push(Object.assign(b, { zo })); } });
  const clashes = r => { for (let cx = Math.floor(r.x0 / C); cx <= Math.floor(r.x1 / C); cx++) for (let cy = Math.floor(r.y0 / C); cy <= Math.floor(r.y1 / C); cy++)
    for (const b of idx.get(r.z + ":" + cx + "," + cy) || []) if (b.zo === r.zo && b.x1 > r.x0 + 0.01 && b.x0 < r.x1 - 0.01 && b.y1 > r.y0 + 0.01 && b.y0 < r.y1 - 0.01) return true;
    return false; };
  const touches = (a, b, lo, hi) => (a.ov && b.ov) ? b[lo] <= a[hi] + 0.05 : Math.abs(b[lo] - a[hi]) < 0.05;
  const run = (list, lo, hi, kfn) => { const by = new Map(), out = [];
    for (const c of list) { const k = kfn(c); if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
    for (const a of by.values()) { a.sort((p, q) => p[lo] - q[lo]); let cur = null;
      for (const c of a) {
        if (cur && touches(cur, c, lo, hi) && Math.max(cur[hi], c[hi]) - cur[lo] <= Math.max(SPAN, cur.big, c[hi] - c[lo])) { const nx = Object.assign({}, cur, { big: Math.max(cur.big, c[hi] - c[lo]), [hi]: Math.max(cur[hi], c[hi]), ov: cur.ov && c.ov, parts: cur.parts.concat(c.parts) });
          if (!clashes(nx)) { cur = nx; continue; } }
        if (cur) out.push(cur); cur = Object.assign({}, c, { parts: c.parts || [c.i], big: c[hi] - c[lo] }); }
      if (cur) out.push(cur); }
    return out; };
  const rows = run(cand.map(c => Object.assign({}, c, { parts: [c.i] })), "x0", "x1", c => c.key + "|" + c.y0.toFixed(2) + "|" + c.y1.toFixed(2));
  const rects = run(rows, "y0", "y1", c => c.key + "|" + c.x0.toFixed(2) + "|" + c.x1.toFixed(2));
  const drop = new Set(); let n = 0;
  for (const r of rects) { if (r.parts.length < 2) continue;
    const first = Math.min(...r.parts), o = O[first], p = o.props;
    o.x = (r.x0 + r.x1) / 2; o.y = (r.y0 + r.y1) / 2; p[2] = String(+o.x.toFixed(3)); p[3] = String(+o.y.toFixed(3));
    p[128] = String(+((r.x1 - r.x0) / 30).toFixed(4)); p[129] = String(+((r.y1 - r.y0) / 30).toFixed(4));
    for (const k of ["4", "5", "6"]) delete p[k];
    if (o.rot !== undefined) o.rot = 0; if (o.flipX !== undefined) o.flipX = false; if (o.flipY !== undefined) o.flipY = false;   // the box is already the turned one
    for (const j of r.parts) if (j !== first) drop.add(j); n += r.parts.length - 1; }
  return { n, drop };
}

const SIG_TRIG = new Set([901, 1007, 1346, 1006, 1049, 2067]);
function groups(level, L) {
  const O = level.objects, sig = new Map();
  for (const o of O) { const p = o.props || {}; if (!SIG_TRIG.has(o.id) || !p[51]) continue;
    if (o.id === 1006 && p[52] !== "1") continue;   // a pulse on a channel
    const g = String(p[51]); const u = L.use.get(g); if (u && [...u].some(t => typeof t === "string")) continue;
    const q = Object.assign({}, p); delete q[51]; delete q[2]; delete q[3]; if (!p[11]) delete q[3];
    const s = o.id + "@" + Math.round(o.x * 1000) + (p[11] ? "@" + Math.round(o.y * 1000) : "") + JSON.stringify(Object.entries(q).sort());
    if (!sig.has(g)) sig.set(g, []); sig.get(g).push(s); }
  // groups some object holds together with another, or with parent / special keys, stay out
  const members = new Map(), noMerge = new Set();
  for (const o of O) { const gs = groupsOf(o); const p = o.props || {};
    if (isTrig(o) && gs.length) for (const g of gs) noMerge.add(g);   // spawned / toggled triggers: their group is a spawn target
    if (p[34] === "1" || p[279] === "1") for (const g of gs) noMerge.add(g);
    for (const g of gs) { if (!members.has(g)) members.set(g, []); members.get(g).push(o); } }
  for (const o of O) { const p = o.props || {}; if (isTrig(o) && !SIG_TRIG.has(o.id)) for (const k of ["51", "71", "395", "401"]) if (p[k]) noMerge.add(String(p[k])); }
  const cls = new Map();
  for (const [g, a] of sig) { if (noMerge.has(g) || !members.has(g) || +g >= 10000) continue;
    const k = a.sort().join("|"); if (!cls.has(k)) cls.set(k, []); cls.get(k).push(g); }
  const rename = new Map(); let trig = 0;
  for (const gs of cls.values()) { if (gs.length < 2) continue;
    const keep = [gs[0]];
    for (const g of gs.slice(1)) { // no object may hold two groups of one class (alpha multiplies, moves add up)
      if (members.get(g).some(o => groupsOf(o).some(h => h !== g && (keep.includes(h) || gs.includes(h))))) continue;
      rename.set(g, gs[0]); }
  }
  if (!rename.size) return { groups: 0, triggers: 0, drop: new Set() };
  const drop = new Set();
  O.forEach((o, i) => { const p = o.props || {};
    if (SIG_TRIG.has(o.id) && p[51] && rename.has(String(p[51])) && !(o.id === 1006 && p[52] !== "1")) { drop.add(i); trig++; return; }
    const gs = groupsOf(o); if (gs.some(g => rename.has(g))) p[57] = [...new Set(gs.map(g => rename.get(g) || g))].join("."); });
  return { groups: rename.size, triggers: trig, drop };
}

// AN OBJECT'S TURN AND FLIP LIVE IN ITS FIELDS (rot, flipX, flipY); lib/gd.js writes keys 4-6 from them. An object a builder has
// just made has no key 6 yet, so every pass here read it as unturned: in Hellgate 1:34 v25's first make (2026-12-21) rows of
// slanted stripes were merged into bars three blocks long that stuck out of the structures, and the two bars of an X counted as
// duplicates. The keys are set from the fields before any pass looks. Test: tests/objopt.js "turned pieces".
function sameTurn(objects) {
  for (const o of objects) { const p = o.props || (o.props = {});
    if (o.rot != null) { if (+o.rot) p[6] = String(+o.rot); else delete p[6]; }
    if (o.flipX != null) { if (o.flipX) p[4] = "1"; else delete p[4]; }
    if (o.flipY != null) { if (o.flipY) p[5] = "1"; else delete p[5]; } }
}

// opt(level, {dry}) -> {before, after, dup, covered, merged, groups, triggers}; changes level.objects unless dry
function opt(level, o = {}) {
  const before = level.objects.length; sameTurn(level.objects);
  const work = o.dry ? { header: level.header, objects: level.objects.map(x => Object.assign({}, x, { props: Object.assign({}, x.props) })) } : level;
  const on = k => !o.passes || o.passes.includes(k);
  syncTurn(work.objects);
  const d = on("dup") ? dups(work) : { n: 0, keep: work.objects }; work.objects = d.keep;
  let L = looks(work);
  const cv = on("covered") ? covered(work, L) : new Set(); work.objects = work.objects.filter((_, i) => !cv.has(i));
  L = looks(work);
  const m = on("merge") ? merge(work, L) : { n: 0 }; if (m.n) work.objects = work.objects.filter((_, i) => !m.drop.has(i));
  L = looks(work);
  const g = on("groups") ? groups(work, L) : { groups: 0, triggers: 0 }; if (g.triggers) work.objects = work.objects.filter((_, i) => !g.drop.has(i));
  return { before, after: work.objects.length, dup: d.n, covered: cv.size, merged: m.n, groups: g.groups, triggers: g.triggers };
}
const line = r => `${r.before} -> ${r.after} objects (-${r.before - r.after}, ${(100 * (r.before - r.after) / Math.max(1, r.before)).toFixed(1)}%): ` +
  `${r.dup} duplicate(s), ${r.covered} covered deco, ${r.merged} square(s) merged, ${r.groups} group(s) joined = ${r.triggers} trigger(s) dropped`;
module.exports = { opt, line, dups, covered, merge, groups, looks };

if (require.main === module) {
  const a = process.argv.slice(2), fix = a.includes("--fix"), oi = a.indexOf("--out"), out = oi >= 0 ? a[oi + 1] : null;
  const files = a.filter((x, i) => !x.startsWith("--") && !(oi >= 0 && i === oi + 1) && a[i - 1] !== "--passes");
  if (!files.length) { console.log("usage: node tools/objopt.js <level.gdlvl> [...] [--fix [--out f]]"); process.exit(1); }
  for (const f of files) { const R = IO.readGdlvl(f); const pi = a.indexOf("--passes"); const r = opt(R.level, { dry: !fix, passes: pi >= 0 ? a[pi + 1].split(",") : null });
    console.log(`${path.basename(f)}: ${line(r)}`);
    if (fix) IO.writeGdlvl(out || f, R.rec, R.level); }
}
