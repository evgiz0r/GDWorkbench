#!/usr/bin/env node
// node tools/decotaste.js data            render every labelled look (Evgeni's verdicts) and measure it -> local/decotaste/
// node tools/decotaste.js fit             fit the judge on his pairs, hold each group out in turn, report agreement
//                                         -> knowledge/deco_taste/model.json + results.md; streams local/decotaste/progress.jsonl
// node tools/decotaste.js labels <dir>   his page ratings (ArtifactData list `ratings` saved to <dir>) -> a group in
//                                         labels.json per round, with the crop's features copied in, so `fit` uses them
// node tools/decotaste.js score <png ...> score pictures with the fitted judge: a 0-10 score and fixable reasons
//
// THE DECO TASTE JUDGE (knowledge/deco_taste/README.md; Evgeni 2026-11-29: "yes" to "a taste judge that agrees with him",
// then: "even if agree i wonder what we can do to close the cycle"). Not a model of everything: a few picture features,
// each one a thing he said about a look (tools/decotaste_feat.py), weighted by a pairwise fit (Bradley-Terry) on the
// verdicts he gave on our labs (knowledge/deco_taste/labels.json). Every reason names the feature, the spot and the
// generator knob that moves it (KNOBS), so the judge can drive a generator (tools/decoround.js) and not only agree.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "local", "decotaste"), KD = path.join(ROOT, "knowledge", "deco_taste");
// whose eye: labels / model / predictions live in the active taste profile (tools/decoprofile.js; "evgeni" = KD itself)
const PR = require("./decoprofile.js");
const FEATS = ["crisp", "soft", "reach", "squareglow", "banding", "edges", "flat", "oddangle", "hueclash", "white", "spread"];
// what each feature means when it pulls a look DOWN, and the generator setting that moves it (tools/decoround.js knobs)
const KNOBS = {
  crisp: { bad: "soft, smeared edges", fix: "fewer soft strips over the outline; keep the bright line on the block edge", knob: "light.opacity / light.where" },
  soft: { bad: "too much of the picture glows", fix: "less light area: thinner or fewer glow pieces", knob: "light.width / light.amount" },
  reach: { bad: "light spills far past the block", fix: "cap the light to the block (inside) or a few units out", knob: "light.where=inside / light.width" },
  squareglow: { bad: "glow in straight rectangular strips (square ends)", fix: "radial falloff: round corner pieces, stacked disks", knob: "light.shape=round" },
  banding: { bad: "light falls off in visible steps (rings, scallops)", fix: "more, fainter rings; closer light points", knob: "light.rings / light.step" },
  edges: { bad: "busy thin lines", fix: "fewer thin details; big flat shapes", knob: "design.detail / backdrop.lines" },
  flat: { bad: "too little calm area", fix: "bigger flat shapes", knob: "design.detail" },
  oddangle: { bad: "shapes at random angles, no pattern", fix: "align to the grid, one ordered fan, a rhythm", knob: "backdrop.angles / props.pattern" },
  hueclash: { bad: "two hues that clash (35-120 degrees apart)", fix: "blocks and sky from one hue family, or true complements", knob: "palette pair" },
  white: { bad: "too much pure white", fix: "tint the hot parts", knob: "hazard.core" },
  spread: { bad: "detail bunched in one place, empty elsewhere", fix: "spread it evenly or in a pattern (every corner, every edge middle)", knob: "light.pattern" },
};
const sh = (cmd, args) => cp.execFileSync(cmd, args, { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { GDLM_HEAVY_NOSYNC: "1" }) });
const PY = process.platform === "win32" ? "python" : "python3";
const log = o => { fs.mkdirSync(OUT, { recursive: true }); fs.appendFileSync(path.join(OUT, "progress.jsonl"), JSON.stringify(Object.assign({ at: new Date().toISOString() }, o)) + "\n"); };

// ---- rendering: a built lab -> a clean strip (levelmap --clean --shapes) -> one crop per station, in world units
const S = 2;
function renderCrops(name, lvl, rects) {
  const { GD, writeGdlvl } = require("./io.js");
  fs.mkdirSync(path.join(OUT, "levels"), { recursive: true }); fs.mkdirSync(path.join(OUT, "crops"), { recursive: true });
  const file = path.join(OUT, "levels", name + ".gdlvl");
  writeGdlvl(file, GD.newRecord("GDLM taste " + name, "deco taste judge render. Made by humans, with Claude"), lvl);
  sh(process.execPath, [path.join(__dirname, "levelmap.js"), file, "--clean", "--shapes", "--scale", String(S), "--name", "taste_" + name]);
  const stem = path.join(ROOT, "local", "maps", "taste_" + name + "_shapes"), geo = JSON.parse(fs.readFileSync(stem + ".geo.json", "utf8"));
  const px = (x, y) => [Math.round(x * S), Math.round(geo.sceneH - geo.GROUND * S - (y - geo.camY0) * S)];
  const job = rects.map(r => { const [a, b] = px(r.x0, r.y1), [c, d] = px(r.x1, r.y0); return { box: [a, b, c, d], out: path.join(OUT, "crops", r.id.replace(/[^\w-]+/g, "_") + ".png") }; });
  const jf = path.join(OUT, "levels", name + ".crops.json"); fs.writeFileSync(jf, JSON.stringify(job));
  sh(PY, ["-c", "import sys,json\nfrom PIL import Image\nImage.MAX_IMAGE_PIXELS=None\nim=Image.open(sys.argv[1]).convert('RGB')\nfor j in json.load(open(sys.argv[2])): im.crop(tuple(j['box'])).save(j['out'])", stem + ".png", jf]);
  return job.map(j => j.out);
}
function measure(files) {
  return sh(PY, [path.join(__dirname, "decotaste_feat.py"), ...files]).trim().split(/\r?\n/).map(l => JSON.parse(l));
}

// ---- the labelled sources (each returns [{id, crop rect}] after rendering): the labs he gave verdicts on
const SOURCES = {
  glow() {   // glowlab: 7 lights, 5 hazard looks; a station every 15 blocks from column 20
    const G = require("./glowlab.js"), b = G.build({});
    return b.stations.map((s, i) => { const c0 = 20 + i * 15; return { id: (i < 7 ? "light:" : "hazard:") + s.name, x0: (c0 - 2) * 30, x1: (c0 + 10) * 30, y0: 80, y1: i < 7 ? 380 : 440, _lvl: b.lvl }; });
  },
  backdrop1() { const b = require("./backdroplab.js").build({ round: 1 }); return b.stations.map((s, i) => ({ id: "backdrop1:" + s.name, x0: 600 + i * 900 + 30, x1: 600 + (i + 1) * 900 - 30, y0: 0, y1: 520, _lvl: b.lvl })); },
  hell() { const b = require("./backdroplab.js").build({ round: 3 }); return b.stations.map((s, i) => ({ id: "hell:" + s.name, x0: 600 + i * 900 + 30, x1: 600 + (i + 1) * 900 - 30, y0: 0, y1: 520, _lvl: b.lvl })); },
  hellvoid() { const b = require("./backdroplab.js").build({ round: 3, blocks: "void" }); return b.stations.map((s, i) => ({ id: "hellvoid:" + s.name, x0: 600 + i * 900 + 30, x1: 600 + (i + 1) * 900 - 30, y0: 0, y1: 520, _lvl: b.lvl })); },
  blocks() {   // the single-block designs (blockdesigns.js), each on a little set: a 6-wide shelf and a 2x2 step, fire palette
    const { GD } = require("./io.js"), K = require("./scenekit.js"), B = require("./blockdesigns.js");
    const P = B.channels(B.PAL.fire, 912), objs = [], rects = [];
    B.DESIGNS.forEach((d, i) => { const c0 = 20 + i * 12;
      const cells = [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [4, 4], [5, 4], [4, 5], [5, 5], [1, 7], [2, 7]];
      for (const [c, r] of cells) { const x = (c0 + c) * 30 + 15, y = r * 30 + 15; objs.push(K.obj(1, x, y, { props: { 96: "1" } }), ...d.draw(x, y, P.C)); }
      rects.push({ id: "block:" + d.name, x0: (c0 - 1) * 30, x1: (c0 + 7) * 30, y0: 60, y1: 270 }); });
    objs.push(K.zoom(5, 0.7, 0), K.obj(1764, (20 + B.DESIGNS.length * 12 + 10) * 30, 1200, {}));
    const header = K.channels(GD.DEFAULT_HEADER, Object.assign({}, P.defs, { 1000: { rgb: [10, 14, 30] }, 1001: { rgb: [4, 6, 14] }, 1009: { rgb: [4, 6, 14] } }));
    const lvl = GD.parseLevel(header + ";" + objs.map(objStr).join(";") + ";");
    return rects.map(r => Object.assign(r, { _lvl: lvl }));
  },
};
function objStr(q) { let s = `1,${q.id},2,${(+q.x).toFixed(2)},3,${(+q.y).toFixed(2)}`; if (q.flipX) s += ",4,1"; if (q.flipY) s += ",5,1"; if (q.rot) s += ",6," + q.rot;
  for (const [k, v] of Object.entries(q.props || {})) if (!["1", "2", "3", "4", "5", "6", "155"].includes(k)) s += `,${k},${v}`; return s; }

function data(only) {
  const items = {}; const fe = path.join(OUT, "features.json");
  const prev = fs.existsSync(fe) ? JSON.parse(fs.readFileSync(fe, "utf8")) : {};
  for (const [name, f] of Object.entries(SOURCES)) {
    if (only && !only.includes(name)) { for (const [k, v] of Object.entries(prev)) if (v.source === name) items[k] = v; continue; }
    const t0 = Date.now(), rects = f(), files = renderCrops(name, rects[0]._lvl, rects), ms = measure(files);
    rects.forEach((r, i) => { const m = ms[i]; items[r.id] = Object.assign({ source: name, file: path.relative(ROOT, files[i]).replace(/\\/g, "/") }, m, { file: path.relative(ROOT, files[i]).replace(/\\/g, "/") }); });
    log({ step: "data", source: name, items: rects.length, s: (Date.now() - t0) / 1000 });
    console.log(`${name}: ${rects.length} looks in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    fs.writeFileSync(fe, JSON.stringify(Object.assign({}, prev, items), null, 1));
  }
  fs.writeFileSync(fe, JSON.stringify(items, null, 1));
  return items;
}

// ---- the fit: Bradley-Terry on feature differences (z-scored), L2; pairs come from ranks inside a group
function pairsOf(labels, items) {
  const P = [];
  for (const g of labels.groups) {
    const its = g.items.filter(i => i.rank != null && items[i.id]);
    for (const a of its) for (const b of its) if (a.rank > b.rank && (!g.pairKey || a[g.pairKey] === b[g.pairKey])) P.push({ group: g.name, win: a.id, lose: b.id, gap: a.rank - b.rank });
  }
  return P;
}
function zstats(items) { const mu = {}, sd = {}; const v = Object.values(items);
  for (const k of FEATS) { const xs = v.map(i => i[k]); mu[k] = xs.reduce((a, b) => a + b, 0) / xs.length; sd[k] = Math.sqrt(xs.reduce((a, b) => a + (b - mu[k]) ** 2, 0) / xs.length) || 1; }
  return { mu, sd }; }
const zv = (it, Z) => FEATS.map(k => (it[k] - Z.mu[k]) / Z.sd[k]);
function fitBT(P, items, Z, lam = 1.0, prior = null) {
  let w = FEATS.map(() => 0); const X = P.map(p => { const a = zv(items[p.win], Z), b = zv(items[p.lose], Z); return a.map((x, i) => x - b[i]); });
  const w0 = prior ? FEATS.map(k => prior[k] || 0) : w.slice();
  for (let it = 0; it < 4000; it++) {
    const g = w.map((wi, i) => lam * (wi - w0[i]));
    X.forEach(x => { const s = x.reduce((a, xi, i) => a + xi * w[i], 0), p = 1 / (1 + Math.exp(-s)); x.forEach((xi, i) => g[i] -= (1 - p) * xi); });
    w = w.map((wi, i) => wi - 0.02 * g[i]);
    if (prior) w = w.map((wi, i) => (w0[i] > 0 ? Math.max(0, wi) : w0[i] < 0 ? Math.min(0, wi) : wi));   // a weight never flips the sign of his rule
  }
  return Object.fromEntries(FEATS.map((k, i) => [k, +w[i].toFixed(3)]));
}
const raw = (it, W, Z) => FEATS.reduce((a, k) => a + (W[k] || 0) * (it[k] - Z.mu[k]) / Z.sd[k], 0);
const agree = (P, items, W, Z) => { const ok = P.filter(p => raw(items[p.win], W, Z) > raw(items[p.lose], W, Z)).length; return { ok, n: P.length, rate: P.length ? ok / P.length : null }; };
// his stated rules, with a sign and no fitting: the honest "do the rules alone agree" baseline
const LAM = +(process.env.DECOTASTE_LAM || 5);   // how hard the fit is pulled back to his rules (33 pairs are few: 1 overfits, see results)
const RULES = { crisp: 1, soft: -0.5, reach: -1, squareglow: -1, banding: -1, edges: -0.5, flat: 0.5, oddangle: -0.5, hueclash: -1, white: -0.3, spread: -0.5 };

function fit() {
  const items = JSON.parse(fs.readFileSync(path.join(OUT, "features.json"), "utf8"));
  const labels = JSON.parse(fs.readFileSync(PR.file("labels.json"), "utf8"));
  const P = pairsOf(labels, items), Z = zstats(items), groups = [...new Set(P.map(p => p.group))];
  const rows = [];
  for (const g of groups) {   // hold this group out: fit on the others (starting from his rules), test on it
    const tr = P.filter(p => p.group !== g), te = P.filter(p => p.group === g);
    const W = fitBT(tr, items, Z, LAM, RULES), r = { group: g, held: agree(te, items, W, Z), rules: agree(te, items, RULES, Z), chance: 0.5 };
    rows.push(r); log({ step: "holdout", ...r }); console.log(`held out ${g.padEnd(10)} judge ${r.held.ok}/${r.held.n}  rules alone ${r.rules.ok}/${r.rules.n}`);
  }
  const W = fitBT(P, items, Z, LAM, RULES), all = agree(P, items, W, Z);
  const held = rows.reduce((a, r) => ({ ok: a.ok + r.held.ok, n: a.n + r.held.n }), { ok: 0, n: 0 }), rules = rows.reduce((a, r) => ({ ok: a.ok + r.rules.ok, n: a.n + r.rules.n }), { ok: 0, n: 0 });
  // 0-10: the raw score through the spread of every look we have
  const raws = Object.values(items).map(i => raw(i, W, Z)).sort((a, b) => a - b), lo = raws[Math.floor(raws.length * 0.05)], hi = raws[Math.floor(raws.length * 0.95)];
  const model = { note: "deco taste judge (tools/decotaste.js); weights on z-scored features; score = 10 * (raw - lo) / (hi - lo), clamped", fitted: new Date().toISOString().slice(0, 10),
    features: FEATS, weights: W, rules: RULES, z: Z, scale: { lo, hi }, pairs: P.length, heldout: held, rulesOnly: rules, inSample: all, byGroup: rows };
  fs.mkdirSync(PR.dir(), { recursive: true }); fs.writeFileSync(PR.file("model.json"), JSON.stringify(model, null, 1));
  // every look with its score, so the unlabelled ones (inner rim, top light, neon, ...) get a prediction
  const pred = Object.entries(items).map(([id, it]) => ({ id, score: +score10(it, model).toFixed(1), reasons: reasons(it, model).slice(0, 2).map(r => r.feature) })).sort((a, b) => b.score - a.score);
  fs.writeFileSync(PR.file("predictions.json"), JSON.stringify(pred, null, 1));
  console.log(`held-out agreement ${held.ok}/${held.n} (${(100 * held.ok / held.n).toFixed(0)}%), his rules alone ${rules.ok}/${rules.n}, in-sample ${all.ok}/${all.n}`);
  log({ step: "fit", heldout: held, rulesOnly: rules, inSample: all });
  return model;
}
function score10(it, M) { const r = raw(it, M.weights, M.z); return Math.max(0, Math.min(10, 10 * (r - M.scale.lo) / (M.scale.hi - M.scale.lo))); }
// reasons: the features pulling this look down the most against an average look, each with its spot and knob
function reasons(it, M) {
  return M.features.map(k => ({ feature: k, pull: (M.weights[k] || 0) * (it[k] - M.z.mu[k]) / M.z.sd[k] }))
    .filter(r => r.pull < -0.15).sort((a, b) => a.pull - b.pull)
    .map(r => Object.assign(r, { pull: +r.pull.toFixed(2), value: +(+it[r.feature]).toFixed(3), where: (it.where || {})[r.feature] || null }, KNOBS[r.feature]));
}
// his 0-10 ratings from the judge's page become one group (pairs inside it), the rated crops' features join features.json
function labels(dir) {
  const files = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : f.endsWith(".json") && files.push(p); } })(dir);
  const rows = files.map(f => { const j = JSON.parse(fs.readFileSync(f, "utf8")); return j.data || j; }).filter(r => r.id && r.rating != null);
  const R = JSON.parse(fs.readFileSync(path.join(KD, "round_lights.json"), "utf8")), fe = path.join(OUT, "features.json"), items = JSON.parse(fs.readFileSync(fe, "utf8"));
  const L = JSON.parse(fs.readFileSync(PR.file("labels.json"), "utf8")), name = "page " + new Date().toISOString().slice(0, 10);
  const g = { name, source: "his ratings on the deco taste judge page", items: [] };
  for (const r of rows) { const x = R.all.find(a => a.id === r.id); if (!x) continue; const id = "page:" + r.id;
    if (!items[id]) items[id] = Object.assign({ source: "page" }, measure([path.join(ROOT, x.file)])[0], { file: x.file });
    g.items.push({ id, rank: r.rating, said: r.note || undefined, pins: r.pins && r.pins.length ? r.pins : undefined }); }
  L.groups = L.groups.filter(x => x.name !== name).concat(g.items.length ? [g] : []);
  fs.writeFileSync(PR.file("labels.json"), JSON.stringify(L, null, 1)); fs.writeFileSync(fe, JSON.stringify(items, null, 1));
  console.log(`${g.items.length} ratings -> labels.json group "${name}"; now: node tools/decotaste.js fit`);
}
// a profile with no fitted model yet (a new person, or "default"): the rules alone, on Evgeni's feature scales
function load() {
  if (fs.existsSync(PR.file("model.json"))) return JSON.parse(fs.readFileSync(PR.file("model.json"), "utf8"));
  const base = JSON.parse(fs.readFileSync(PR.file("model.json", "evgeni"), "utf8")), W = PR.settings().rules || RULES;
  return Object.assign({}, base, { weights: W, fitted: null, note: "rules only (profile " + PR.name() + " has no verdicts yet)" });
}
function judge(files, M = load()) { return measure(files).map(f => ({ file: f.file, score: +score10(f, M).toFixed(2), features: f, reasons: reasons(f, M) })); }

module.exports = { FEATS, KNOBS, renderCrops, measure, judge, load, score10, reasons, objStr };
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "data") data(a.slice(1).length ? a.slice(1) : null);
  else if (a[0] === "fit") fit();
  else if (a[0] === "labels") labels(a[1]);
  else if (a[0] === "score") for (const r of judge(a.slice(1))) console.log(`${r.score.toFixed(1)}  ${r.file}\n` + r.reasons.slice(0, 3).map(x => `   - ${x.bad} (${x.feature} ${x.value}) -> ${x.fix} [${x.knob}]`).join("\n"));
  else console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n"));
}
