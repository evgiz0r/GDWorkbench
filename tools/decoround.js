#!/usr/bin/env node
// node tools/decoround.js [--rounds 3] [--n 12] [--seed 1] [--min-light 0.012]
//   -> a judge-driven round of BLOCK LIGHTS: variants of a light generator with knobs, scored by the deco taste judge
//      (tools/decotaste.js), the best one's reasons turned into knob moves, regenerated, scored again. Every variant and
//      every round's best / median go to local/decotaste/rounds/ as they land (progress.jsonl, peekable), plus a summary
//      knowledge/deco_taste/round_lights.json (scores before -> after) for the page.
//
// Why (Evgeni 2026-11-29): a judge that only agrees with him is "a good chess problem ... rather just self reflection";
// the loop has to close: the judge says what is wrong, where, and which generator setting causes it, and generation uses
// it. And the old lights: "radiates pretty badly ... maybe need much smaller radiation size, and distribute it in a radial
// manner"; "too rectangular compared to real effects which are more radiating"; "the glow is too wide, should be capped to
// the block"; lamps: "distributed evenly or in some pattern (every corner, every middle of edge)".
//
// THE LIGHT GENERATOR (knobs; light(st, out, C, L, k) on one structure, the glow lab's set and palette):
//   where   outside | inside | behind     outside: on the air side of each edge; inside: on the block side (capped to it);
//                                         behind: on a back layer, centred on the edge, the block covers its inner half
//   width   units the light reaches from the edge (2-20)
//   shape   strip | round                 strip: GD's soft strip 1293 (square ends); round: stacked soft disks 1764 along the
//                                         edge (radial falloff, round at every corner)
//   opacity 0.2-0.9                       the light channel's opacity (blending)
//   pattern all | top | corners | mids    every open edge, only the top edges, only the outer corners, the middle of each edge
// Intent before taste: a variant must add light (lit soft area >= --min-light of the crop), or "no light" would win.
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js"), B = require("./blockdesigns.js"), D = require("./structdesign.js"), G = require("./glowlab.js"), T = require("./decotaste.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "local", "decotaste", "rounds");
const SPACE = { where: ["outside", "inside", "behind"], width: [2, 4, 6, 9, 14, 20], shape: ["strip", "round"], opacity: [0.2, 0.35, 0.5, 0.7, 0.9], pattern: ["all", "top", "corners", "mids"] };
// five rings per light point, each a little smaller: their sum falls off radially in small steps (three rings showed bands)
const RINGS = [1, 0.8, 0.6, 0.4, 0.2];
const keyOf = k => `${k.where}/${k.width}/${k.shape}/${k.opacity}/${k.pattern}`;

// the pieces of light for one edge line e = [x0, y0, x1, y1] on side s
function edgeLight(e, s, k, ch, out) {
  const len = Math.max(e[2] - e[0], e[3] - e[1]), along = (t) => s === "N" || s === "S" ? [e[0] + t, e[1]] : [e[0], e[1] + t];
  const n = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }[s];
  const segs = k.pattern === "mids" ? [[len / 2 - Math.min(12, len / 2), len / 2 + Math.min(12, len / 2)]] : [[0, len]];
  for (const [a, b] of segs) {
    if (k.shape === "strip") {
      const q = s === "N" || s === "S" ? [e[0] + a, e[1], e[0] + b, e[1]] : [e[0], e[1] + a, e[0], e[1] + b];
      if (k.where === "outside") out.push(G.grad(G.outside(q, s, k.width), G.FLIP[s], ch, "T1", 3));
      else if (k.where === "inside") out.push(G.grad(G.inside(q, s, k.width, 2.4), s, ch, "T1", 9));
      else out.push(G.grad(G.outside(q, s, k.width), G.FLIP[s], ch, "B1", 2));
    } else {   // round: soft disks every ~width/2 along the edge, three rings each (radial falloff)
      const R = k.width, step = Math.max(2, R * 0.3), off = k.where === "outside" ? R * 0.15 : k.where === "inside" ? -R * 0.9 - 2.4 : 0;
      for (let t = a + (k.where === "inside" ? R : 0); t <= b - (k.where === "inside" ? R : 0) + 0.01; t += step) {
        const [x, y] = along(t), cx = x + n[0] * off, cy = y + n[1] * off;
        for (const f of RINGS) out.push(K.obj(1764, cx, cy, { ch, z: k.where === "inside" ? "T1" : "B1", zo: k.where === "inside" ? 9 : 2, s: (R * f) / 4 }));
      }
    }
  }
}
// a slope's slant (Evgeni 2026-11-29 on every light here: "the slope is weak", "the slopes are not covered ... it should be the
// whole top path"): round disks along the hypotenuse on its air side; with pattern "top" only slants that face up
function slantLight(st, out, ch, w, o = {}) {
  for (const h of D.hyps(st.S)) {
    if (o.upOnly && !h.up) continue;
    const mx = h.mx + st.ox, my = h.my + st.oy, ax = -h.ny, ay = h.nx, off = w * 0.15;   // along the slant; (nx, ny) points into the block
    for (let s = -21; s <= 21.01; s += Math.max(2, w * 0.3)) for (const f of RINGS)
      out.push(K.obj(1764, mx + ax * s - h.nx * off, my + ay * s - h.ny * off, { ch, z: "B1", zo: 2, s: (w * f) / 4 }));
  }
}
function light(st, out, k, ch) {
  if (k.pattern === "all" || k.pattern === "top") slantLight(st, out, ch, k.width, { upOnly: k.pattern === "top" });
  if (k.pattern === "corners") {   // a radial light on each outer corner of the structure
    for (const c of D.corners(st.S).filter(c => !c.inner)) { const x = c.x + st.ox, y = c.y + st.oy, R = k.width * 1.4,
      off = k.where === "inside" ? R * 0.5 : k.where === "outside" ? -R * 0.2 : 0;
      for (const f of RINGS) out.push(K.obj(1764, x + c.dx * off, y + c.dy * off, { ch, z: k.where === "inside" ? "T1" : "B1", zo: k.where === "inside" ? 9 : 2, s: (R * f) / 4 })); }
    return;
  }
  for (const s of k.pattern === "top" ? ["N"] : G.SIDES) for (const e of G.edgeLines(st, s)) edgeLight(e, s, k, ch, out);
}

// one lab level with a station per variant (the glow lab's structures, nested frames, toxic): rects for the judge
function buildLevel(variants) {
  const { GD } = require("./io.js");
  const pal = B.PAL.toxic, P = B.channels(pal, 950), objs = [], rects = [], defs = Object.assign({}, P.defs);
  variants.forEach((k, i) => {
    const c0 = 20 + i * 15, blocks = [], ch = 700 + i;
    defs[ch] = { rgb: pal.glow, blend: true, opacity: +(k.opacity / (k.shape === "round" || k.pattern === "corners" ? 3 : 1)).toFixed(3) };   // rings and overlapping points add up
    for (const [c, r, kind] of G.SET) { const b = K.obj(kind ? 1338 : 1, (c0 + c) * 30 + 15, r * 30 + 15, { props: { 96: "1" } }); objs.push(b); blocks.push({ id: b.id, x: b.x, y: b.y }); }
    objs.push(...D.dress(blocks, "nested frames", P.C, { interior: false }));
    if (!k.none) for (const st of D.structures(blocks)) light(st, objs, k, ch);
    rects.push({ id: k.id, x0: (c0 - 2) * 30, x1: (c0 + 10) * 30, y0: 80, y1: 380 });
  });
  objs.push(K.zoom(5, 0.7, 0), K.obj(1764, (20 + variants.length * 15 + 10) * 30, 1200, {}));
  const header = K.channels(GD.DEFAULT_HEADER, Object.assign(defs, { 1000: { rgb: [8, 14, 22] }, 1001: { rgb: [4, 8, 12] }, 1009: { rgb: [14, 22, 30] } }));
  return { lvl: GD.parseLevel(header + ";" + objs.map(T.objStr).join(";") + ";"), rects };
}

// the judge's reasons -> knob moves (the "fixable" half of the judge)
function moves(k, reasons) {
  const out = [], idx = (n, v) => SPACE[n].indexOf(v), step = (n, d) => { const i = idx(n, k[n]) + d; return i >= 0 && i < SPACE[n].length ? Object.assign({}, k, { [n]: SPACE[n][i] }) : null; };
  for (const r of reasons.slice(0, 3)) {
    if (r.feature === "squareglow") out.push(Object.assign({}, k, { shape: "round" }), step("width", -1));
    if (r.feature === "reach") out.push(Object.assign({}, k, { where: "inside" }), step("width", -1), Object.assign({}, k, { where: "behind" }));
    if (r.feature === "soft" || r.feature === "crisp") out.push(step("opacity", -1), step("width", -1));
    if (r.feature === "spread") out.push(Object.assign({}, k, { pattern: "all" }), Object.assign({}, k, { pattern: "corners" }));
    if (r.feature === "white") out.push(step("opacity", -1));
  }
  return out.filter(Boolean);
}

function run(o = {}) {
  fs.mkdirSync(OUT, { recursive: true });
  const R = K.rng(o.seed || 1), pick = a => a[Math.floor(R() * a.length)], minLight = o.minLight || 0.012, M = T.load();
  const seen = new Map(), log = x => fs.appendFileSync(path.join(OUT, "progress.jsonl"), JSON.stringify(Object.assign({ at: new Date().toISOString() }, x)) + "\n");
  const judgeBatch = (name, variants) => {
    variants = variants.filter(v => !seen.has(v.id));
    if (!variants.length) return [];
    const b = buildLevel(variants), files = T.renderCrops("round_" + name, b.lvl, b.rects), js = T.judge(files, M);
    return variants.map((v, i) => { const j = js[i], r = { id: v.id, knobs: v, score: j.score, lit: +j.features.soft.toFixed(4), ok: v.none || j.features.soft >= minLight,
      reasons: j.reasons.slice(0, 3).map(x => ({ feature: x.feature, bad: x.bad, knob: x.knob, where: x.where })), file: path.relative(ROOT, files[i]).replace(/\\/g, "/") };
      seen.set(v.id, r); log(Object.assign({ round: name }, r)); return r; });
  };
  const mk = k => Object.assign(k, { id: k.none ? "no light" : keyOf(k) });
  // round 0 (before): the glow lab's own styles as they are, judged the same way, + no light
  const before = T.judge(T.renderCrops("round_before", require("./glowlab.js").build({}).lvl,
    Object.keys(G.STYLES).map((n, i) => ({ id: "before:" + n, x0: (20 + i * 15 - 2) * 30, x1: (20 + i * 15 + 10) * 30, y0: 80, y1: 380 }))), M)
    .map((j, i) => ({ id: "glow lab: " + Object.keys(G.STYLES)[i], score: j.score, lit: +j.features.soft.toFixed(4), ok: i === 0 || j.features.soft >= minLight, reasons: j.reasons.slice(0, 3).map(x => ({ feature: x.feature, bad: x.bad, knob: x.knob })), file: path.relative(ROOT, j.file).replace(/\\/g, "/") }));
  before.forEach(b => log(Object.assign({ round: "before" }, b)));
  const rounds = [{ name: "before", best: before.filter(b => b.ok && b.id !== "glow lab: today").sort((a, b) => b.score - a.score)[0], all: before }];
  // round 1: a broad random sample of the knob space
  let batch = [];
  for (let i = 0; i < (o.n || 12); i++) batch.push(mk({ where: pick(SPACE.where), width: pick(SPACE.width), shape: pick(SPACE.shape), opacity: pick(SPACE.opacity), pattern: pick(SPACE.pattern) }));
  let res = judgeBatch("r1", batch), best = res.filter(r => r.ok).sort((a, b) => b.score - a.score)[0];
  rounds.push({ name: "r1", best, all: res });
  console.log(`r1: ${res.length} variants, best ${best && best.score} ${best && best.id}`);
  // later rounds: the best's reasons -> knob moves, plus one random neighbour per knob for the rest
  for (let r = 2; r <= (o.rounds || 3); r++) {
    const k = best.knobs, cand = moves(k, best.reasons.map(x => Object.assign({}, x)));
    for (const n of Object.keys(SPACE)) cand.push(Object.assign({}, k, { [n]: pick(SPACE[n]) }));
    res = judgeBatch("r" + r, cand.map(c => mk(Object.assign({}, c))));
    const nb = [best, ...res.filter(x => x.ok)].sort((a, b) => b.score - a.score)[0];
    rounds.push({ name: "r" + r, best: nb, all: res, from: best.id, moved: best.reasons.map(x => x.knob) });
    console.log(`r${r}: ${res.length} variants from ${best.id} (fixing ${best.reasons.map(x => x.feature).join(", ") || "nothing"}), best ${nb.score} ${nb.id}`);
    best = nb;
  }
  const med = a => { const s = a.filter(x => x.ok).map(x => x.score).sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const summary = { note: "tools/decoround.js: block lights driven by the deco taste judge", at: new Date().toISOString(), minLight,
    rounds: rounds.map(r => ({ name: r.name, best: r.best && { id: r.best.id, score: r.best.score, file: r.best.file, reasons: r.best.reasons }, median: med(r.all), n: r.all.length, from: r.from, moved: r.moved })),
    all: [...before, ...seen.values()] };
  fs.mkdirSync(path.join(ROOT, "knowledge", "deco_taste"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "knowledge", "deco_taste", "round_lights.json"), JSON.stringify(summary, null, 1));
  return summary;
}

module.exports = { SPACE, light, slantLight, buildLevel, moves, run };
if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? +a[i + 1] : d; };
  const s = run({ rounds: opt("--rounds", 3), n: opt("--n", 12), seed: opt("--seed", 1), minLight: opt("--min-light", 0.012) });
  for (const r of s.rounds) console.log(`${r.name.padEnd(7)} best ${r.best ? r.best.score.toFixed(1) + "  " + r.best.id : "-"}   median ${r.median}`);
}
