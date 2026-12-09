#!/usr/bin/env node
// node tools/minimal.js <level.gdlvl> [--route route.json] [--spec specs/X.json] [--hue 190] [--shapes tiles|orbs|shards|mix]  (default teal tiles, his pick 2026-12-09)
//                       [--seed N] [--out levels/<name>.gdlvl] [--name "GDLM ..."]
//   -> MINIMAL DECO: one colour concept over a whole level (Evgeni 2026-12-08: "minimal decoration of single colors ... the
//      background is many layers of soft color of whatever the concept of the theme is ... those shapes move in background
//      layers, where the closer, bigger layers are a bit more visible, are moving faster, and the backwards are moving slower
//      ... a 3D background effect. And the gameplay itself with the blocks is some kind of solid structures ... of the same
//      color ... vibrant ... and on top some effects and shapes moving and some other pattern or symmetrical stuff").
//   The style (MINIMAL.md):
//     - one hue: sky, ground, four background layers, blocks, edges and the pattern all from it (value / saturation steps);
//       each song section turns the hue a little (never out of its family), drops a bit brighter
//     - four parallax layers of flat soft shapes (discs 497, squares / diamonds 211, triangles 693), each locked to the
//       player's x at its own share: the far one follows 88% (slides by slowly, faint, big shapes), the near one 30%
//       (slides fast, brighter, smaller); each layer sways up / down on the bars and its colour breathes on the bar's first beat
//     - the blocks one solid flat colour (211 over each run of cells), a lit line on every open top, inner cells a shade
//       darker; slopes a flat triangle; spikes / saws near-white in the hue (the hazards are the brightest thing on screen)
//     - a symmetric pattern per section (two rings of shapes round the view's middle, turning slowly, locked to the camera,
//       behind the play); drops add mirrored light bands at the view's top and bottom that breathe on the beats
//   Everything is plain GD objects and triggers (colour 899, move 901 with lock to player / camera, rotate 1346, alpha 1007):
//   GD-doable. Nothing changes the gameplay.
//   The route (--route, {events}) gives the camera path, so the layers fill the height the view really visits; without it
//   the layers cover the ground view (-90 .. 360).
//   As a module: style(level, {path, hue, shapes, seed, sections, grid, offset, GD}) -> {objects (new), header, notes}
//   make.js: spec "scene": "tools/scenes/minimal.js", "minimal": {hue, shapes, seed, route}
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js");
const FX = require("./effects.js"), T = FX.T;
const ROOT = path.join(__dirname, "..");

// colour channels 850-869 and groups 4001-4199 belong to this style (effects 800-849 / 2001-3999, decoart 700-799)
const CH = { L4: 850, L3: 851, L2: 852, L1: 853, BLOCK: 854, INNER: 855, EDGE: 856, HAZ: 857, PAT: 858, BAND: 859 };
const G0 = 4001;

function hsv(h, s, v) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); v = Math.max(0, Math.min(1, v));
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map(q => Math.round((q + m) * 255));
}
// the palette of one hue: value steps from the sky (dark) through the layers to the blocks (vivid) and the hazards (near white)
function palette(h, lift = 0) {
  return {
    1000: hsv(h, 0.62, 0.22 + lift * 0.5),            // sky
    1001: hsv(h, 0.70, 0.30 + lift),                  // GD's ground (under y 0): the blocks' inner shade
    1002: hsv(h, 0.30, 0.95),                         // ground line
    1004: hsv(h, 0.72, 0.62 + lift),                  // Obj: plain block / slope outlines as the blocks
    1013: hsv(h + 6, 0.55, 0.34 + lift * 0.6),        // GD's middleground hills (MG, MG2): far shapes of the hue
    1014: hsv(h - 6, 0.50, 0.40 + lift * 0.6),
    [CH.L4]: hsv(h + 8, 0.55, 0.30 + lift * 0.6),
    [CH.L3]: hsv(h + 4, 0.55, 0.36 + lift * 0.6),
    [CH.L2]: hsv(h, 0.55, 0.43 + lift * 0.6),
    [CH.L1]: hsv(h - 4, 0.50, 0.50 + lift * 0.6),
    [CH.BLOCK]: hsv(h, 0.72, 0.66 + lift),
    [CH.INNER]: hsv(h, 0.75, 0.52 + lift),
    [CH.EDGE]: hsv(h, 0.32, 0.96),
    [CH.HAZ]: hsv(h, 0.10, 1.00),
    [CH.PAT]: hsv(h - 10, 0.40, 0.70),
    [CH.BAND]: hsv(h, 0.45, 0.85),
  };
}
const OPACITY = { [CH.L4]: 0.45, [CH.L3]: 0.45, [CH.L2]: 0.45, [CH.L1]: 0.4, [CH.PAT]: 0.4, [CH.BAND]: 0.5 };
const BLEND = { [CH.BAND]: true, [CH.PAT]: true };

// the four layers, far to near: the share of the player's motion each follows (1 = stays on screen), shape size (units), how
// many a screen, the layer (key 24) and how far it sways
const LAYERS = [
  { ch: CH.L4, mod: 0.88, size: [260, 380], per: 1.8, z: "B5", sway: 8 },
  { ch: CH.L3, mod: 0.72, size: [170, 260], per: 2.2, z: "B4", sway: 12 },
  { ch: CH.L2, mod: 0.52, size: [110, 170], per: 2.4, z: "B3", sway: 16 },
  { ch: CH.L1, mod: 0.30, size: [70, 110], per: 2.2, z: "B2", sway: 22 },
];
const SCREEN = 570, VIEW_H = 320;

function shape(kind, x, y, size, R, o) {
  const k = kind === "mix" ? ["orbs", "tiles", "shards"][Math.floor(R() * 3)] : kind;
  if (k === "orbs") return K.obj(497, x, y, Object.assign({ s: size / 50 }, o));
  if (k === "tiles") return K.obj(211, x, y, Object.assign({ s: size / 30 / 1.42, rot: R() < 0.5 ? 45 : 0 }, o));
  return K.obj(693, x, y, Object.assign({ s: size / 30 / 1.2, rot: Math.round(R() * 4) * 90, flipX: R() < 0.5 }, o));
}

// opts: path (sim states: x, y, mode...), cam (window bottom per tick), hue, shapes, seed, sections [{x0, x1, kind}],
//       beats [level s], tOfX, xOfT, GD
function style(level, o) {
  const R = K.rng(o.seed || 7), out = [], notes = [], hue = o.hue ?? 190, kind = o.shapes || "tiles";
  const objs = level.objects, GD = o.GD;
  const info = q => (GD.objInfo(q.id) || {});
  const play = objs.filter(q => { const k = info(q).kind; return k && k !== "decoration" && k !== "trigger" && k !== "deco"; });
  const endX = Math.max(...play.map(q => q.x)) + 120;
  const tOfX = o.tOfX || (x => x / 311.58), xOfT = o.xOfT || (t => t * 311.58);
  const T_END = tOfX(endX) + 2;
  // the view's vertical window by player x (from the camera path), else the ground view
  const camAt = x => { if (!o.path || !o.cam) return [-90, 230];
    let lo = 0, hi = o.path.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (o.path[m].x >= x) hi = m; else lo = m + 1; }
    const b = o.cam[lo] - 93; return [b, b + VIEW_H]; };
  let g = G0; const grp = () => g++;

  // ---- sections: hue turns and lifts
  const secs = (o.sections && o.sections.length ? o.sections : [{ x0: 0, x1: endX, kind: "groove" }]).map((s, i) => {
    const turn = [0, 14, -10, 22, -16, 8, -22, 16][i % 8], drop = /drop/.test(s.kind || "");
    return Object.assign({}, s, { i, hue: hue + turn, lift: drop ? 0.06 : /break|calm/.test(s.kind || "") ? -0.02 : 0, drop });
  });
  const pal0 = palette(secs[0].hue, secs[0].lift);
  const defs = {}; for (const [c, rgb] of Object.entries(pal0)) defs[c] = { rgb, blend: !!BLEND[c], opacity: OPACITY[c] ?? 1 };
  const header = K.channels(level.header, defs);
  for (const s of secs.slice(1)) {   // the new hue fades in over a beat just before the section, so it lands on its first beat
    const P = palette(s.hue, s.lift), x = Math.max(0, s.x0 - xOfT(0.4));
    for (const [c, rgb] of Object.entries(P)) out.push(K.colour(x, +c, rgb, 0.4, OPACITY[c] ?? 1));
  }
  // the builder's own sky / ground colour triggers give way
  for (let k = objs.length - 1; k >= 0; k--) { const q = objs[k]; if (q.id === 899 && q.props && [1000, 1001, 1002, 1004].includes(+q.props[23])) objs.splice(k, 1); }

  // ---- the blocks: one flat colour per run of cells, lit open tops, inner cells darker
  const isBlock = q => info(q).kind === "solid" && q.id !== 1755 && !(q.props && (q.props[121] === "1" || q.props[134] === "1"));
  const cell = q => [Math.round(q.x / 30 - 0.5), Math.round(q.y / 30 - 0.5)];
  const at = new Set(); const blocks = objs.filter(isBlock);
  for (const b of blocks) at.add(cell(b).join(","));
  const slopes = objs.filter(q => info(q).kind === "slope");
  for (const b of slopes) at.add(cell(b).join(","));
  const rows = new Map();
  for (const b of blocks) { const [c, r] = cell(b); if (!rows.has(r)) rows.set(r, []); rows.get(r).push(c); }
  let nFill = 0, nEdge = 0;
  for (const [r, cs0] of rows) {
    const cs = [...new Set(cs0)].sort((a, b) => a - b);
    const open = c => !at.has(c + "," + (r + 1));
    // inner = all 8 neighbours filled: a bevel one cell in from every edge
    const inner = c => [-1, 0, 1].every(dx => [-1, 0, 1].every(dy => at.has((c + dx) + "," + (r + dy))));
    // runs of the same style, at most 8 cells (GD draws an object by its centre's section: LONG PIECES SPLIT, scenekit.js)
    let i = 0;
    while (i < cs.length) {
      let j = i; const st = inner(cs[i]);
      while (j + 1 < cs.length && cs[j + 1] === cs[j] + 1 && inner(cs[j + 1]) === st && j + 1 - i < 8) j++;
      const n = j - i + 1, cx = (cs[i] + cs[j] + 1) * 15;
      out.push(K.obj(211, cx, r * 30 + 15, { ch: st ? CH.INNER : CH.BLOCK, z: "T1", zo: 2, sx: n * 1.02, sy: 1.02 })); nFill++;
      i = j + 1;
    }
    // lit tops
    i = 0; const tops = cs.filter(open);
    while (i < tops.length) { let j = i; while (j + 1 < tops.length && tops[j + 1] === tops[j] + 1 && j + 1 - i < 8) j++;
      const n = j - i + 1; out.push(K.obj(211, (tops[i] + tops[j] + 1) * 15, r * 30 + 28.5, { ch: CH.EDGE, z: "T1", zo: 4, sx: n * 1.02, sy: 0.1 })); nEdge++; i = j + 1; }
  }
  for (const b of slopes) {
    out.push(K.obj(693, b.x, b.y, { ch: CH.BLOCK, z: "T1", zo: 2, flipX: b.flipX, flipY: b.flipY, rot: b.rot || 0, s: +(b.props && b.props[32]) || 1 }));
    out.push(K.obj(211, b.x, b.y, { ch: CH.EDGE, z: "T1", zo: 4, sx: 1.42, sy: 0.1, rot: (!!b.flipX !== !!b.flipY) ? 45 : -45 })); nEdge++;
  }
  // hazards: the brightest thing on screen
  let nHaz = 0; for (const q of objs) if (info(q).kind === "hazard" && q.id !== 1755) { q.props = q.props || {}; q.props[21] = String(CH.HAZ); nHaz++; }
  notes.push(`blocks: ${blocks.length} cells + ${slopes.length} slopes -> ${nFill} fills, ${nEdge} edges; ${nHaz} hazards lit`);

  // ---- the parallax layers
  const P = o.period || 60 / 145;
  let nShapes = 0;
  LAYERS.forEach((L, li) => {
    const gL = grp(), span = (1 - L.mod) * endX + SCREEN * 2, step = SCREEN / L.per;
    for (let x0 = -SCREEN; x0 < span; x0 += step * (0.6 + R() * 0.8)) {
      const Pp = Math.max(0, (x0 - 135) / (1 - L.mod));   // the player's x when this shape crosses the middle of the view
      const [y0, y1] = camAt(Math.min(Pp, endX)), size = L.size[0] + R() * (L.size[1] - L.size[0]);
      const ny = 1 + Math.floor((y1 - y0) / (VIEW_H * 0.9) * (0.6 + R() * 0.8));
      for (let k = 0; k < ny; k++) {
        const y = y0 - size * 0.3 + R() * (y1 - y0 + size * 0.6);
        out.push(shape(kind, x0 + (R() - 0.5) * step * 0.4, y, size, R, { ch: L.ch, z: L.z, zo: li, groups: [gL] })); nShapes++;
      }
    }
    out.push(T.lockPlayer(1, gL, T_END, { modX: L.mod }));
    // sway on the bars (the near layers more), each layer out of phase with the next
    const bar = P * 4; let k = 0;
    for (let t = bar * (li % 2 ? 0.5 : 0); t < T_END - bar; t += bar * 2, k++) out.push(T.move(xOfT(t), gL, 0, (k % 2 ? -1 : 1) * L.sway, bar * 2, 13));
  });
  notes.push(`layers: ${nShapes} shapes in ${LAYERS.length} parallax layers (${kind})`);

  // ---- the colour breathing: on each bar's first beat the near layers lift and settle (drops: every 2 beats, the far ones too)
  const beats = o.beats || []; let nBreath = 0;
  for (const s of secs) {
    const Pal = palette(s.hue, s.lift), up = palette(s.hue, s.lift + 0.08), every = s.drop ? 2 : 4;
    // a breath ends before the next section's colours come in (else it fades back to the old hue: GDLM 110 at 55 s)
    const bs = beats.filter(t => xOfT(t) >= s.x0 && xOfT(t) < s.x1 - xOfT(P * (every + 1)) + xOfT(0));
    bs.forEach((t, k) => { if (k % every) return;
      for (const c of s.drop ? [CH.L1, CH.L2, CH.L3] : [CH.L1, CH.L2]) {
        out.push(K.colour(xOfT(t), c, up[c], 0.06, OPACITY[c]), K.colour(xOfT(t + 0.08), c, Pal[c], P * (every - 0.5), OPACITY[c])); nBreath++; } });
  }

  // ---- a symmetric pattern per section round the view's middle, turning slowly (locked to the camera, behind the play)
  let nPat = 0;
  for (const s of secs) {
    const x0 = Math.max(s.x0, 260), dur = tOfX(s.x1) - tOfX(x0); if (dur < 3) continue;
    const [vb, vt] = camAt(x0), cx = x0 + 135, cy = (vb + vt) / 2 + 10;
    const all = grp(), outer = grp(), innerG = grp(), centre = grp();
    const n = s.drop ? 8 : 6, R1 = 125, R2 = 62;
    out.push(K.obj(1764, cx, cy, { ch: CH.PAT, z: "B3", zo: 9, s: 0.5, groups: [all, centre] }));
    for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n;
      out.push(shape(kind === "mix" ? "tiles" : kind, cx + R1 * Math.cos(a), cy + R1 * Math.sin(a), 34, () => 0.3, { ch: CH.PAT, z: "B3", zo: 9, groups: [all, outer] }));
      const b = a + Math.PI / n;
      out.push(K.obj(497, cx + R2 * Math.cos(b), cy + R2 * Math.sin(b), { ch: CH.PAT, z: "B3", zo: 9, s: 0.32, groups: [all, innerG] })); nPat += 2; }
    out.push(K.alpha(0, all, 0, 0), T.lockCamera(x0, all, dur + 0.5), T.alpha(x0, all, 1, P * 2), T.alpha(s.x1 - xOfT(P * 2), all, 0, P * 2));
    const beatsIn = dur / P;
    out.push(K.rotate(x0, outer, (s.drop ? 22.5 : 11.25) * beatsIn / 4, dur, { centre }), K.rotate(x0, innerG, -(s.drop ? 30 : 15) * beatsIn / 4, dur, { centre }));
    if (s.drop) {   // mirrored bands at the view's top and bottom, breathing on every beat
      const band = grp();
      for (let dx = -330; dx <= 330; dx += 110) {
        out.push(K.obj(1293, cx + dx, vt - 25, { ch: CH.BAND, z: "B2", zo: 9, sx: 7.4, sy: 1.7, flipY: true, groups: [band] }));
        out.push(K.obj(1293, cx + dx, vb + 25, { ch: CH.BAND, z: "B2", zo: 9, sx: 7.4, sy: 1.7, groups: [band] })); nPat += 2; }
      out.push(K.alpha(0, band, 0, 0), T.lockCamera(x0, band, dur + 0.5), T.alpha(x0, band, 0.35, P));
      beats.filter(t => xOfT(t) >= x0 && xOfT(t) < s.x1 - xOfT(P)).forEach(t => out.push(T.alpha(xOfT(t), band, 0.8, 0.05), T.alpha(xOfT(t + 0.06), band, 0.3, P * 0.8)));
      out.push(T.alpha(s.x1 - xOfT(P), band, 0, P));
    }
  }
  notes.push(`patterns: ${nPat} shapes over ${secs.length} sections; ${nBreath} colour breaths; groups ${G0}-${g - 1}`);
  return { objects: out, header, notes };
}

// sections of a typebuild level from its spec (sectionsInfo: columns), else one
function sectionsOf(spec) {
  return (spec && spec.sectionsInfo || []).map(s => ({ x0: s.from * 30, x1: s.to * 30, kind: s.look || s.kind }));
}

function runOf(GD, level, events) {
  const CAM = require("../lib/camera.js"), w = GD.makeWorld(level.objects, level.header);
  const run = GD.run(w, events || []), p = (run.path || run).slice();
  return { path: p, cam: CAM.track(p, { look: true, GD }) };
}

module.exports = { style, palette, hsv, sectionsOf, runOf, CH, LAYERS };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const io = require("./io.js"), GD = io.GD, file = a[0];
  if (!file) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 4).join("\n")); process.exit(1); }
  const R = io.readGdlvl(file), level = R.level;
  const spec = opt("--spec") ? JSON.parse(fs.readFileSync(opt("--spec"), "utf8")) : null;
  const route = opt("--route") ? JSON.parse(fs.readFileSync(opt("--route"), "utf8")) : null;
  const { path: p, cam } = runOf(GD, level, route && route.events);
  const TPS = GD.PHYS ? GD.PHYS.TPS : 240;
  const tOfX = x => { let lo = 0, hi = p.length - 1; if (p[hi].x < x) return hi / TPS + (x - p[hi].x) / 311.58; while (lo < hi) { const m = (lo + hi) >> 1; if (p[m].x >= x) hi = m; else lo = m + 1; } return lo / TPS; };
  const xOfT = t => { const k = Math.round(t * TPS); return k < p.length ? p[Math.max(0, k)].x : p[p.length - 1].x + (k - p.length) / TPS * 311.58; };
  const grid = spec && spec.grid, bpm = grid ? grid.bpm : 145, period = 60 / bpm;
  let first = grid ? (grid.t0 - (spec.offset || 0)) : 0; while (first < 0) first += period; while (first - period >= 0) first -= period; const beats = [];
  for (let t = first; t < p.length / TPS; t += period) if (t >= 0) beats.push(t);
  const r = style(level, { GD, path: p, cam, hue: +(opt("--hue") || 190), shapes: opt("--shapes") || "tiles", seed: +(opt("--seed") || 7),
    sections: sectionsOf(spec), beats, period, tOfX, xOfT });
  level.objects.push(...r.objects); level.header = r.header;
  const name = opt("--name") || (GD.getField(R.rec, "k2") || "GDLM level") + " minimal";
  GD.setField(R.rec, "k2", "s", name);
  const out = opt("--out") || path.join(ROOT, "levels", name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".gdlvl");
  io.writeGdlvl(out, R.rec, level);
  for (const n of r.notes) console.log("   " + n);
  console.log(`${path.relative(ROOT, out)}: ${level.objects.length} objects (${r.objects.length} new)`);
}
