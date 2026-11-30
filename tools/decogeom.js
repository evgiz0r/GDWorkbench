#!/usr/bin/env node
// tools/decogeom.js -- the structure deco's geometry, checked (Evgeni 2026-11-28, after playing the live scenery lab:
// "still a lot of structures have 3d or merging issues"; the visual judge's 3D sweep found the spots by eye:
// /mnt/project-files/visual_judge/3d_sweep/findings.md). We place every 3D piece ourselves, so a geometry check
// catches these every time, no picture needed:
//   MERGE3D   a 3D side face (structdesign.js depth(): 211 / 693 on layer B1 with an HSV shade) that runs into a solid
//             of ANOTHER structure -- two structures closer than their depth, so one's side sweeps into the other
//             (theme hellgate 17 s / 29 s, Hellgate 17 s)
//   WEDGED    a hazard touching a hazard that faces the other way: an up spike in a ceiling's down-spike row, or
//             two tips meeting (Hellgate 29 s)
//   INTO      a spike's tip pushed into a solid (gap under 4 units): an up spike in a ceiling notch (Hellgate 13 s)
//   BARE      a play block with no design object on it: GD draws its default block (Hellgate 29 s, the ground)
//   HOLLOW3D  a 3D corner wedge in the dark body colour, not its lit face's (a hollow notch); PLAIN3D a lit side face
//             with no groove: the front's pattern not carried onto the sides (Two Moons 46 s, 2026-11-28)
//   GLOW      designed blocks that keep GD's own glow sprite (key 96 not set): a blur round every structure
//   LONG      a deco piece over 300 units (10 blocks) wide: GD likely draws an object only while its CENTRE's section is
//             near the view, so a 160-block floor strip vanishes and the bare blocks show -- "the blocks sometimes lose
//             their texture". scenekit.splitLong cuts them (structdesign dress() does); a LONG piece does not count as
//             a block's design for BARE
// Soft: a warning with a count, never a gate (report.js shows it under deco).
// usage: node tools/decogeom.js <level.gdlvl> [...] [--list N] [--json]
"use strict";
const io = require("./io.js"), GD = io.GD;

const kindOf = id => { const k = GD.objInfo(id); return k ? k.kind : null; };
const isDeco = q => kindOf(q.id) === "decoration" || !kindOf(q.id);
// an object's drawn size in units, from the catalogue (width / height in blocks); 1 block when not listed
const SIZE = {};
try { for (const l of require("fs").readFileSync(require("path").join(__dirname, "..", "knowledge", "objects", "catalogue.tsv"), "utf8").split(/\r?\n/).slice(1)) {
  const c = l.split("\t"); if (c.length >= 7 && +c[5] > 0) SIZE[c[0]] = [+c[5] * 30, +c[6] * 30]; } } catch (e) { /* none */ }
const drawn = q => box(q, ...(SIZE[q.id] || [30, 30]));
function box(q, w = 30, h = 30) {
  const p = q.props || {}, k = +p[32] || 1; let sx = (+p[128] || k) * w, sy = (+p[129] || k) * h;
  if (Math.round((q.rot || 0) / 90) % 2) [sx, sy] = [sy, sx];
  return { x0: q.x - sx / 2, x1: q.x + sx / 2, y0: q.y - sy / 2, y1: q.y + sy / 2 };
}
const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const shift = (b, d) => ({ x0: b.x0 + d, x1: b.x1 + d, y0: b.y0 + d, y1: b.y1 + d });
// facing of a spike: up, turned clockwise by rot, flipped by flipY / flipX
function facing(q) {
  const t = (q.rot || 0) * Math.PI / 180; let fx = Math.sin(t), fy = Math.cos(t);
  if (q.flipY) fy = -fy; if (q.flipX) fx = -fx; return [fx, fy];
}
// a spatial hash of boxes, 60-unit cells
function grid(items) {
  const G = new Map(), C = 60, key = (i, j) => i + "," + j;
  for (const it of items) for (let i = Math.floor(it.b.x0 / C); i <= Math.floor(it.b.x1 / C); i++) for (let j = Math.floor(it.b.y0 / C); j <= Math.floor(it.b.y1 / C); j++) {
    const k = key(i, j); if (!G.has(k)) G.set(k, []); G.get(k).push(it); }
  return b => { const s = new Set(); for (let i = Math.floor(b.x0 / C); i <= Math.floor(b.x1 / C); i++) for (let j = Math.floor(b.y0 / C); j <= Math.floor(b.y1 / C); j++) for (const it of G.get(key(i, j)) || []) s.add(it); return [...s]; };
}

function check(level) {
  const ob = level.objects, issues = [];
  const solids = ob.filter(q => kindOf(q.id) === "solid" || kindOf(q.id) === "slope").map(q => ({ q, b: GD.hitbox(q) }));
  // structures: solids whose boxes touch (edge-sharing counts) are one structure
  const par = solids.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  const nearS = grid(solids.map((s, i) => Object.assign(s, { i })));
  for (const s of solids) for (const t of nearS({ x0: s.b.x0 - 0.5, x1: s.b.x1 + 0.5, y0: s.b.y0 - 0.5, y1: s.b.y1 + 0.5 }))
    if (t.i !== s.i && t.b.x0 <= s.b.x1 + 0.5 && s.b.x0 <= t.b.x1 + 0.5 && t.b.y0 <= s.b.y1 + 0.5 && s.b.y0 <= t.b.y1 + 0.5) {
      // EDGES only: a block meeting a structure at a corner is its own group for the 3D (structdesign.js edgeGroups)
      const ex = Math.min(s.b.x1, t.b.x1) - Math.max(s.b.x0, t.b.x0), ey = Math.min(s.b.y1, t.b.y1) - Math.max(s.b.y0, t.b.y0);
      if (ex > 1 || ey > 1) par[find(s.i)] = find(t.i); }
  // MERGE3D: the owner is the structure the face was swept from (down-left of it by up to 14 units)
  const faces = ob.filter(q => (q.id === 211 || q.id === 693) && q.props && q.props[24] === "3" && q.props[43]);
  for (const f of faces) {
    const b = box(f), own = new Map();
    for (const d of [-14, -7, -3]) for (const s of nearS(shift(b, d))) { const a = ov(shift(b, d), s.b); if (a > 0) own.set(find(s.i), (own.get(find(s.i)) || 0) + a); }
    if (!own.size) continue;
    const owner = [...own].sort((a, c) => c[1] - a[1])[0][0];
    for (const s of nearS(b)) if (find(s.i) !== owner) {
      const ex = Math.min(b.x1, s.b.x1) - Math.max(b.x0, s.b.x0), ey = Math.min(b.y1, s.b.y1) - Math.max(b.y0, s.b.y0);
      if (ex > 3 && ey > 3) { issues.push({ kind: "MERGE3D", x: f.x, y: f.y, note: `3D face of the structure at ${Math.round(solids.find(t => find(t.i) === owner).q.x)} runs into another at ${Math.round(s.q.x)},${Math.round(s.q.y)}` }); break; }
    }
  }
  // HOLLOW3D / PLAIN3D (Evgeni 2026-11-28, Two Moons 46 s: "the 3d looks hollow again, with the sides not having the
  // pattern"). The lit faces are thin strips (one side about d / 3 + 0.5 = 2.8 or 5.2 units) on B1; the sweep under them
  // is whole-cell copies. HOLLOW3D: a corner wedge (693 on B1) in the colour of the dark sweep and of no lit strip it
  // touches -- the dark notch at the top of a side face (the deco dressed before PR 25). PLAIN3D: a lit strip with no
  // groove (211 on B1 at zo 3, structdesign.js depth()) inside it -- a flat side face, the front's pattern not carried on
  const B1 = ob.filter(q => q.props && q.props[24] === "3" && q.props[43]);
  const thin = q => { const b = box(q); return Math.min(b.x1 - b.x0, b.y1 - b.y0) < 6 && Math.max(b.x1 - b.x0, b.y1 - b.y0) > 8; };
  const lit = B1.filter(q => q.id === 211 && thin(q) && +q.props[25] === 1).map(q => ({ q, b: box(q) }));
  const grooves = B1.filter(q => q.id === 211 && +q.props[25] === 3).map(q => ({ q, b: box(q) }));
  const nearL = grid(lit), nearG = grid(grooves), spot = new Set(), once = (k, x, y) => { const s = k + Math.round(x / 90) + "," + Math.round(y / 90); if (spot.has(s)) return false; spot.add(s); return true; };
  for (const w of B1.filter(q => q.id === 693 && +q.props[25] === 1 && +q.props[128] > 0 && +q.props[128] < 0.9)) {
    const b = box(w), pad = { x0: b.x0 - 1, x1: b.x1 + 1, y0: b.y0 - 1, y1: b.y1 + 1 }, touch = nearL(pad).filter(s => ov(pad, s.b) > 0);
    if (touch.length && !touch.some(s => s.q.props[21] === w.props[21]) && once("H", w.x, w.y))
      issues.push({ kind: "HOLLOW3D", x: w.x, y: w.y, note: "3D corner wedge in the dark body colour, not its lit face's: a hollow notch" });
  }
  if (grooves.length || lit.length) for (const s of lit) {
    if (nearG(s.b).some(g => ov(s.b, g.b) > 0)) continue;
    // a strip whose face has a groove in a neighbouring strip of the same stack counts as patterned
    const wide = { x0: s.b.x0 - 6, x1: s.b.x1 + 6, y0: s.b.y0 - 6, y1: s.b.y1 + 6 };
    if (nearG(wide).some(g => ov(wide, g.b) > 0)) continue;
    if (once("P", s.q.x, s.q.y)) issues.push({ kind: "PLAIN3D", x: s.q.x, y: s.q.y, note: "3D side face with no pattern on it (flat fill)" });
  }
  // WEDGED / INTO: spikes (hazards with a spike shape)
  const spikes = ob.filter(q => { const k = GD.objInfo(q.id); return k && k.kind === "hazard" && /spike/.test(k.shape || ""); }).map(q => ({ q, b: box(q), f: facing(q) }));
  const nearH = grid(spikes);
  for (const a of spikes) for (const c of nearH({ x0: a.b.x0 - 2, x1: a.b.x1 + 2, y0: a.b.y0 - 2, y1: a.b.y1 + 2 })) {
    if (c === a || c.q.x < a.q.x || (c.q.x === a.q.x && c.q.y <= a.q.y)) continue;
    if (a.f[0] * c.f[0] + a.f[1] * c.f[1] > -0.9) continue;
    const dx = Math.abs(a.q.x - c.q.x), dy = Math.abs(a.q.y - c.q.y);
    const vertical = Math.abs(a.f[1]) > 0.9;
    // in the same row (side by side) or tip to tip (the up one under the down one, cells touching)
    const row = vertical ? dy < 10 && dx < 31 : dx < 10 && dy < 31;
    const lo = vertical ? (a.q.y < c.q.y ? a : c) : (a.q.x < c.q.x ? a : c);
    const tips = vertical ? dx < 10 && dy < 31 && lo.f[1] > 0 : dy < 10 && dx < 31 && lo.f[0] > 0;
    if (row || tips) issues.push({ kind: "WEDGED", x: (a.q.x + c.q.x) / 2, y: (a.q.y + c.q.y) / 2, note: row ? "spike in a row of spikes facing the other way" : "two spike tips meet" });
  }
  for (const a of spikes) {
    const tip = { x: a.q.x + a.f[0] * 15, y: a.q.y + a.f[1] * 15 }, probe = { x0: tip.x - 3, x1: tip.x + 3, y0: tip.y - 3, y1: tip.y + 3 };
    probe.x0 += a.f[0] * 4; probe.x1 += a.f[0] * 4; probe.y0 += a.f[1] * 4; probe.y1 += a.f[1] * 4;
    const s = nearS(probe).find(t => ov(probe, t.b) > 0);
    if (s) issues.push({ kind: "INTO", x: a.q.x, y: a.q.y, note: `spike tip into a block at ${Math.round(s.q.x)},${Math.round(s.q.y)}` });
  }
  // BARE: a play block with no design object over it
  const wid = q => { const b = drawn(q); return b.x1 - b.x0; };
  for (const q of ob) if (isDeco(q) && !((q.rot || 0) % 180) && wid(q) > 300)
    issues.push({ kind: "LONG", x: q.x, y: q.y, note: `deco ${q.id} ${Math.round(wid(q))} units wide (${Math.round(wid(q) / 30)} blocks)` });
  const decos = ob.filter(q => isDeco(q) && q.props && +q.props[24] >= 5 && wid(q) <= 300).map(q => ({ q, b: drawn(q) }));
  const nearD = grid(decos);
  for (const s of solids) {
    if (s.q.props && (s.q.props[121] || s.q.props[135])) continue; // hidden / no-touch helpers
    const inner = { x0: s.b.x0 + 4, x1: s.b.x1 - 4, y0: s.b.y0 + 4, y1: s.b.y1 - 4 }, need = 0.5 * (inner.x1 - inner.x0) * (inner.y1 - inner.y0);
    const cov = nearD(inner).reduce((t, d) => t + ov(inner, d.b), 0);
    if (cov < need) issues.push({ kind: "BARE", x: s.q.x, y: s.q.y, note: "play block with no design over it" });
    // HALF: part of the block's face shows GD's own block (a black slot: an off-grid block dressed on its neighbour's grid,
    // Thumper jumper 2026-11-30); the uncovered part is measured as a strip, so overlapping design pieces don't hide it
    else { const strips = [[inner.x0, inner.x0 + 8, inner.y0, inner.y1], [inner.x1 - 8, inner.x1, inner.y0, inner.y1], [inner.x0, inner.x1, inner.y0, inner.y0 + 8], [inner.x0, inner.x1, inner.y1 - 8, inner.y1]]
        .map(([x0, x1, y0, y1]) => ({ x0, x1, y0, y1 })).filter(b => { const a = (b.x1 - b.x0) * (b.y1 - b.y0), c = nearD(b).reduce((t, d) => Math.max(t, ov(b, d.b)), 0); return c < 0.6 * a; });
      if (strips.length) issues.push({ kind: "HALF", x: s.q.x, y: s.q.y, note: "a play block partly undressed: GD's own block shows at one side" }); }
  }
  // GLOW: a designed play block that keeps GD's own glow (key 96 not 1): its soft sprite spills past the design's edge,
  // a blur round the structure ("why is our block design not crisp?", 2026-11-28); one count per level, not per spot
  const GLOWS = new Set([1, 2, 3, 4, 6, 7, 40, 1903]);
  const glowing = solids.filter(s => GLOWS.has(s.q.id) && !(s.q.props && s.q.props[96] === "1")).length;
  if (glowing && decos.length) issues.push({ kind: "GLOW", x: 0, y: 0, note: `${glowing} designed blocks keep GD's glow (key 96): a soft halo round every edge` });
  // a level with no design pass at all (a plain lab: over 80% of its blocks bare) is not judged on BARE
  const bare = issues.filter(i => i.kind === "BARE").length, plain = solids.length && bare > 0.8 * solids.length;
  if (plain) for (let k = issues.length - 1; k >= 0; k--) if (issues[k].kind === "BARE") issues.splice(k, 1);
  const counts = {}; for (const i of issues) counts[i.kind] = (counts[i.kind] || 0) + 1;
  return { issues, counts, plain, faces: faces.length, structures: new Set(solids.map(s => find(s.i))).size };
}

// level time of an x, from the speed portals (approximate: the start speed only when no route)
function timeOf(level) {
  try { const SY = GD.SYNC; if (SY && SY.xToTime) return x => SY.xToTime(level, x); } catch (e) { /* none */ }
  return null;
}

if (require.main === module) {
  const args = process.argv.slice(2), files = args.filter(a => !a.startsWith("--") && !/^\d+$/.test(a));
  const N = args.includes("--list") ? +args[args.indexOf("--list") + 1] : 8;
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  const all = {};
  for (const f of files) {
    const L = io.readGdlvl(f).level, r = check(L); all[f] = r.counts;
    if (args.includes("--json")) continue;
    console.log(`${f}: ${r.structures} structures, ${r.faces} 3D faces${r.plain ? " (no design pass)" : ""} -> ` + (Object.entries(r.counts).map(([k, n]) => `${k} ${n}`).join(", ") || "clean"));
    const by = {}; for (const i of r.issues) (by[i.kind] = by[i.kind] || []).push(i);
    for (const [k, list] of Object.entries(by)) for (const i of list.slice(0, N)) console.log(`  ${k.padEnd(8)} x ${Math.round(i.x)} (col ${Math.round(i.x / 30)}) y ${Math.round(i.y)}: ${i.note}`);
  }
  if (args.includes("--json")) console.log(JSON.stringify(all, null, 1));
}
module.exports = { check, drawn };
