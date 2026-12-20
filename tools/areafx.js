// node tools/areafx.js <level.gdlvl> [--spec s.json] [--out f] [--styles rise,drop,lean] [--max 300]
//    | census <level.gdlvl | official_NN.json ...>
//
// Area effects: background deco that reacts to the player as it comes near (GD 2.2's area move 3006 / area scale 3008).
// Evgeni 2026-12-13: "we dont use any area move rotate something ... just for more effects, not just for optimizing. those
// are pretty common to make things more lively, no?". Every built level used only timed triggers (move / alpha / pulse on
// the beat); creators also make deco live by DISTANCE: pieces rise into place, swell or lean as the player passes.
//
//   plan(GD, level, spec, o) -> {objs, groups, notes}
//       picks background deco (decoration kind, no group yet, centre 2+ blocks from every solid / hazard / portal / orb, in
//       the play's x range, not in the first 2 s or the signature's last 5 s), cuts it into pieces (deco within 12 units of
//       each other), keeps pieces at most MAXW wide (an area move offsets each object by its OWN distance, so a wide piece
//       would shear), and gives each spec.structures section one style:
//         rise   pieces ahead sit 1.5 blocks low and rise into place as the player comes (3006 inbound, x distance, P1)
//         drop   the same from above
//         swell  pieces swell to 1.3x round the player and settle back (3008, radial, P1) -- ONLY when asked by name
//         lean   pieces ahead lean 1 block back toward the player and settle (3006 inbound, x move)
//       one group per section style, one trigger at the section's start (key 538 -1 = player 1, 262 direction, 222
//       length, 276 inbound, 248 / 249 out ease, 10 = 0.5 s fade in as Dash's own area triggers). A later section's
//       trigger never touches an earlier group, so effects simply carry on.
//   apply(level, events, spec) -> notes   what make.js runs in the deco stage, ONLY for a level that opts in (spec.areafx:
//       true | {styles, max}; the coordinator 2026-12-13: subtle, off by default). Pieces are small details (<= 45 units, <= 6
//       objects) that each move by their own distance, so they come in staggered, never as one big block; rise / drop 1.5
//       blocks, lean 1 block. Lag: GD re-applies an area effect to every object of its group each frame, so the
//       level total is capped (MAX objects, default 300) and levelbudget.js counts it ("area objects").
//   census(levels) -> per id 3006-3024 the count and keys used (verify keys against real levels; Dash 2.2 uses 3006 with
//       538 -1, 262, 276, 222, 282, 283 and 3010 tint with 260 / 265).
//
// GD-doable views: 3006 and 3008 are in lib/physics.js (areaOff, from the 2.2081 decompile) and the viewer draws them; area
// rotate 3007 / fade 3009 / tint 3010 are not drawn yet, so they are not used (GENERATOR_ISSUES / DECOART.md "Area effects").
"use strict";
const K = require("./scenekit.js");

const MAXW = 45, MAXN = 6, NEAR = 60, GAP = 12, MAX = 300, LIFT = 45, LEAN = 30;
// swell (3008) only when a level asks for it by name: Evgeni 2026-12-13, "when i say pulsing i mean that object scale up and
// down" -- objects scaling up and down, many at once, read as crude. Default = small pieces moving, each by its own distance.
const STYLES = ["rise", "drop", "lean"];
const PLAY = new Set(["solid", "hazard", "orb", "pad", "portal", "gravity", "speed", "special", "slope"]);

function groupsOf(o) { const g = o.props && o.props["57"]; return g ? String(g).split(".").filter(Boolean).map(Number) : []; }

function freeGroup(objs, from = 6200) {
  const used = new Set();
  for (const o of objs) { for (const g of groupsOf(o)) used.add(g); const p = o.props || {}; for (const k of ["51", "71"]) if (p[k]) used.add(+p[k]); }
  let g = from; return () => { while (used.has(g)) g++; used.add(g); if (g > 9999) throw new Error("areafx: no free group under 10000"); return g++; };
}

function pieces(list) {   // deco within GAP of each other (box distance on centres + half sizes, roughly)
  const n = list.length, par = list.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  const ix = list.map((o, i) => i).sort((a, b) => list[a].x - list[b].x);
  const half = o => 15 * (+(o.props && (o.props["128"] || o.props["32"])) || 1);
  for (let a = 0; a < n; a++) { const A = list[ix[a]];
    for (let b = a + 1; b < n; b++) { const B = list[ix[b]]; if (B.x - A.x > 60 + GAP) break;
      if (Math.abs(B.x - A.x) <= half(A) + half(B) + GAP && Math.abs(B.y - A.y) <= half(A) + half(B) + GAP) par[find(ix[a])] = find(ix[b]); } }
  const m = new Map(); for (let i = 0; i < n; i++) { const r = find(i); if (!m.has(r)) m.set(r, []); m.get(r).push(list[i]); }
  return [...m.values()];
}

function plan(GD, level, spec = {}, o = {}) {
  const O = GD.OBJ || require("../lib/objects.js"), objs = level.objects, notes = [];
  const kind = id => (O.objInfo(id) || {}).kind;
  const play = objs.filter(q => PLAY.has(kind(q.id)) || /slope/.test(kind(q.id) || ""));
  const cell = new Set(); for (const q of play) cell.add(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30));
  const nearPlay = q => { const cx = Math.floor(q.x / 30), cy = Math.floor(q.y / 30), r = Math.ceil(NEAR / 30);
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (cell.has((cx + dx) + "," + (cy + dy))) return true; return false; };
  const xs = play.map(q => q.x), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const speed = 311.6;   // 1x units a second: the start / end margins in x only (the level's own speeds vary)
  const lo = x0 + 2 * speed, hi = x1 - 5 * speed;
  const cand = objs.filter(q => kind(q.id) === "decoration" && !groupsOf(q).length && q.x > lo && q.x < hi && !nearPlay(q));
  const ps = pieces(cand).filter(p => { const a = Math.min(...p.map(q => q.x)), b = Math.max(...p.map(q => q.x)); return b - a <= (o.maxw || MAXW) && p.length <= (o.maxn || MAXN); });
  const secs = ((spec.structures && spec.structures.sections) || [{ from: 0 }]).map(s => s.from * 30).sort((a, b) => a - b);
  const styles = o.styles || STYLES, max = o.max || MAX, next = freeGroup(objs, o.group0);
  // even share of the budget along the level: pieces taken in x order, every k-th, until the cap
  const total = ps.reduce((n, p) => n + p.length, 0), keep = total > max ? max / total : 1;
  let acc = 0; const chosen = [];
  for (const p of ps.sort((a, b) => a[0].x - b[0].x)) { acc += keep * p.length; if (acc >= p.length || keep === 1) { acc -= p.length; chosen.push(p); } }
  const bySec = new Map();
  for (const p of chosen) { const x = p[0].x; let k = 0; while (k + 1 < secs.length && secs[k + 1] <= x) k++; if (!bySec.has(k)) bySec.set(k, []); bySec.get(k).push(p); }
  const out = [], groups = [];
  for (const [k, list] of [...bySec].sort((a, b) => a[0] - b[0])) {
    const style = styles[k % styles.length], g = next(), sx = Math.max(secs[k], lo) - 30;
    for (const p of list) for (const q of p) { q.props = Object.assign({}, q.props, { 57: String(g) }); }
    const base = { 51: String(g), 538: "-1", 10: "0.5", 248: "2", 249: "2" };
    if (style === "rise" || style === "drop") out.push(K.trig(3006, sx, Object.assign(base, { 262: "1", 222: "420", 276: "1", 241: "1", 239: String(style === "rise" ? -LIFT : LIFT), 282: "0.15" })));
    else if (style === "lean") out.push(K.trig(3006, sx, Object.assign(base, { 262: "1", 222: "360", 276: "1", 241: "1", 237: String(LEAN), 282: "0.2" })));
    else out.push(K.trig(3008, sx, Object.assign(base, { 262: "0", 222: "150", 233: "1.3", 235: "1.3" })));
    const n = list.reduce((a, p) => a + p.length, 0);
    groups.push({ section: k, style, group: g, pieces: list.length, objects: n });
  }
  notes.push(`area effects: ${groups.reduce((a, s) => a + s.objects, 0)} deco objects in ${groups.length} groups (${groups.map(s => s.style).join(", ")}), of ${cand.length} background deco`);
  return { objs: out, groups, notes };
}

// MOVING STRUCTURES (Evgeni 2026-12-19, Hellgate: "very vibrant ... the structures very moving"): whole structures -- blocks,
// slopes, hazards, orbs, pads and the deco dressing them -- arrive by area move as the player comes: far ahead they sit LIFT
// units low (rise) or high (drop), from LEN units away they glide into place, and inside the rest zone (DZ x LEN, 9 blocks
// ahead and everything behind) they are exactly where the gameplay was built, so the route, the windows and the reading of the
// level do not change (lib/physics.js areaOff models 3006: the route is replayed with it). Each object moves by its OWN
// distance, so a structure comes in column by column, a wave, never as one slab. One group and one 3006 per gameplay
// section, the style turning by section (rise, drop, rise, ...), fired 25 blocks before the section so nothing visible jumps.
// Left out: portals and every trigger-driven object (moved / rotated / followed groups, locks), text, the first 2 s, the
// last 5 s, deco more than 3 blocks from the play. spec.areafx.structures: true | {len, dz, lift, styles, max}.
const S_LEN = 540, S_DZ = 0.5, S_LIFT = 90, S_MAX = 8000;   // lag: GD runs every area group each frame; measured in GD before raising (DECOART.md)
function structPlan(GD, level, spec = {}, o = {}) {
  const O = GD.OBJ || require("../lib/objects.js"), objs = level.objects, kind = id => (O.objInfo(id) || {}).kind || "";
  const MOVERS = new Set([901, 1346, 1347, 2067, 3006, 3007, 3008, 3009, 3010, 1814, 3016, 3032, 3033]);
  const moved = new Set(); for (const q of objs) if (MOVERS.has(q.id)) for (const k of ["51", "71"]) if (q.props && q.props[k]) moved.add(+q.props[k]);
  const BODY = q => { const k = kind(q.id); return k === "solid" || k === "hazard" || /slope/.test(k) || k === "orb" || k === "pad"; };
  const body = objs.filter(q => BODY(q) && !groupsOf(q).some(g => moved.has(g)));
  if (!body.length) return { objs: [], groups: [], notes: ["moving structures: no play objects"] };
  const cell = new Set(), R = 3; for (const q of body) { const cx = Math.floor(q.x / 30), cy = Math.floor(q.y / 30); for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) cell.add((cx + dx) + "," + (cy + dy)); }
  const xs = body.map(q => q.x), x0 = Math.min(...xs), x1 = Math.max(...xs), sp = 311.6, lo = x0 + 2 * sp, hi = x1 - 5 * sp;
  // PLAY OBJECTS STAY PUT unless o.play (g189, 2026-12-20): Hellgate 1:34 v18 and v19 both died in GD inside an area-moved
  // structure group (7527 at 34.2 s, 7524 at 29.3 s) -- the wave flew where the sim has a settled roof, so GD does not put
  // area-moved solids where the sim does (LABS.md "area move on play objects"). Until a lab matches them, only the
  // structures' deco arrives by area move; the blocks, hazards, orbs and pads are where the route meets them.
  const playOk = o.play === true;
  const take = objs.filter(q => q.x > lo && q.x < hi && !groupsOf(q).some(g => moved.has(g)) && ((playOk && BODY(q)) || (kind(q.id) === "decoration" && q.id !== 914 && cell.has(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30)))));
  const secCols = (((spec.sectionsInfo && spec.sectionsInfo.length && spec.sectionsInfo) || (spec.structures && spec.structures.sections) || [{ from: 0 }]).map(s => (s.from != null ? s.from : s.c0 != null ? s.c0 : 0) * 30)).sort((a, b) => a - b);
  const styles = o.styles || ["rise", "drop"], len = o.len || S_LEN, dz = o.dz != null ? o.dz : S_DZ, lift = o.lift || S_LIFT, max = o.max || S_MAX, next = freeGroup(objs, o.group0 || 7400);
  const bySec = new Map(); for (const q of take) { let k = 0; while (k + 1 < secCols.length && secCols[k + 1] <= q.x) k++; if (!bySec.has(k)) bySec.set(k, []); bySec.get(k).push(q); }
  let n = 0; const out = [], groups = [];
  const cap = Math.max(50, Math.floor(max / Math.max(1, bySec.size)));   // an even share per section: every section moves
  for (const [k, all] of [...bySec].sort((a, b) => a[0] - b[0])) {
    const list = all.length <= cap ? all : all.filter(BODY).concat(all.filter(q => !BODY(q))).slice(0, cap); n += list.length; if (!list.length) continue;
    const style = styles[k % styles.length], g = next(), tx = Math.max(x0, Math.min(...list.map(q => q.x)) - 25 * 30);
    for (const q of list) q.props = Object.assign({}, q.props, { 57: groupsOf(q).concat([g]).join(".") });
    out.push(K.trig(3006, tx, { 51: String(g), 538: "-1", 10: "0", 248: "2", 249: "2", 262: "1", 222: String(len), 276: "1", 241: "1", 239: String(style === "rise" ? -lift : lift), 282: String(dz) }));
    groups.push({ section: k, style, group: g, objects: list.length });
  }
  return { objs: out, groups, notes: [`moving structures: ${n} objects in ${groups.length} groups (${groups.map(s => s.style[0]).join("")}), rest ${Math.round(dz * len / 30)} blocks ahead, ${lift / 30} blocks of travel`] };
}

function apply(level, events, spec = {}) {
  if (!spec.areafx) return [];   // opt-in per level (spec / brief "areafx": true | {styles, max}); off by default
  const GD = require("./io.js").GD;
  const o = typeof spec.areafx === "object" ? spec.areafx : {};
  const notes = [];
  try { const r = plan(GD, level, spec, o); level.objects.push(...r.objs); notes.push(...r.notes); }
  catch (e) { notes.push("area effects: skipped (" + e.message + ")"); }
  if (o.structures) try { const r = structPlan(GD, level, spec, typeof o.structures === "object" ? o.structures : {}); level.objects.push(...r.objs); notes.push(...r.notes); }
  catch (e) { notes.push("moving structures: skipped (" + e.message + ")"); }
  return notes;
}

function census(files) {
  const { GD, readGdlvl } = require("./io.js"); const c = {}, keys = {};
  for (const f of files) {
    let L; if (/\.json$/.test(f)) { const j = JSON.parse(require("fs").readFileSync(f, "utf8")); L = GD.parseLevel(j.level); } else L = readGdlvl(f).level;
    for (const q of L.objects) if (q.id >= 3006 && q.id <= 3024) { c[q.id] = (c[q.id] || 0) + 1; for (const k in q.props || {}) (keys[q.id] = keys[q.id] || {})[k] = (keys[q.id][k] || 0) + 1; }
  }
  return { count: c, keys };
}

module.exports = { plan, structPlan, apply, census, STYLES };

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "census") { console.log(JSON.stringify(census(a.slice(1)), null, 1)); process.exit(0); }
  const arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const { GD, readGdlvl, writeGdlvl } = require("./io.js");
  const { rec, level } = readGdlvl(a[0]);
  const spec = arg("--spec") ? JSON.parse(require("fs").readFileSync(arg("--spec"), "utf8")) : {};
  const r = plan(GD, level, spec, { styles: arg("--styles") ? arg("--styles").split(",") : undefined, max: arg("--max") ? +arg("--max") : undefined });
  for (const n of r.notes) console.log(n); for (const g of r.groups) console.log(`  s${g.section} ${g.style}: group ${g.group}, ${g.pieces} pieces, ${g.objects} objects`);
  if (arg("--out")) { level.objects.push(...r.objs); writeGdlvl(arg("--out"), rec, level); console.log("-> " + arg("--out")); }
}
