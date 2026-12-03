#!/usr/bin/env node
// node tools/decobook.js base | build [--only a,b] [--group parts|themes|chunk] | page [--url <artifact>] | list
//   -> THE DECO WORKBOOK (DECOBOOK.md; Evgeni 2026-12-02: "see the different intended deco in each part, how they connect ...
//      some new items/background ... play a small snippet with the theme ... and comment ... all collapsible ... efficient so
//      i dont have to wait too long, the layout itself doesnt really matter").
//   ONE short layout (the design-theme scene, tools/designthemes.js SCENE: slopes, a held island over spikes, ceiling masses,
//   ~9 s of cube) is solved ONCE; every look is that layout dressed by make.js --look, so a look costs a deco pass only.
//   base   -> specs/decobook/snippet.json, levels/gdlm_decobook_snippet.gdlvl solved, its route for the extras
//   build  -> every look (LOOKS below) -> local/decobook/levels/<id>.gdlvl (+ specs/decobook/<id>.json, not committed)
//             groups: parts  = each part of a real level in its intended look, and each join of two parts (the switch in the
//                              middle of the snippet), read from that level's spec (structures.sections + decochunk.sections)
//                     themes = the design-theme presets (tools/designthemes.js THEMES)
//                     chunk  = tools/decochunk.js's looks (coherent base, section looks, the five worlds, worldgen W1-W20) run
//                              with --spec on the snippet
//                     new    = new items and backgrounds to try (NEW below)
//   page   -> local/decobook/page/: the phone viewer (tools/web.js) with only these levels + the workbook panel
//             (tools/decobook_page.html): one folding card per look, its parts, ▶ play, 🎮 you play, a note box (db
//             `decobook`), 📨 send. publish.json = the Artifact call.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const SPEC_DIR = path.join(ROOT, "specs", "decobook"), OUT = path.join(ROOT, "local", "decobook"), LV = path.join(OUT, "levels");
const BASE_SPEC = path.join(SPEC_DIR, "snippet.json"), BASE_NAME = "GDLM decobook snippet", BASE_LVL = path.join(ROOT, "levels", "gdlm_decobook_snippet.gdlvl");
const SRC = { throughhell: { spec: "specs/44_hellgate_short_s.json", name: "ThroughHell" } };
const MID = 52;   // the column where the snippet's second section starts (a join look switches here)
const slugOf = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const rd = f => JSON.parse(fs.readFileSync(path.resolve(ROOT, f), "utf8"));

// the snippet: the design-theme scene after a short run-in, two sections (the join in the middle), ThroughHell's song and grid
function baseSpec() {
  const T = require("./designthemes.js"), src = rd(SRC.throughhell.spec), dc = 6;
  const objects = ["// the design-theme scene (tools/designthemes.js SCENE), shifted 6 columns"];
  for (const [k, c, r, ex] of T.SAMPLE) objects.push(ex ? [k, c + dc, r, ex] : [k, c + dc, r]);
  const end = Math.max(...T.SAMPLE.map(o => o[1])) + dc + 8;
  return { name: BASE_NAME, desc: "The deco workbook's snippet: one short layout every look is dressed on (tools/decobook.js).",
    notes: "Evgeni 2026-12-02: 'efficient so i dont have to wait too long, the layout itself doesnt really matter'. DECOBOOK.md.",
    song: src.song, offset: src.offset, grid: src.grid, colours: src.colours, speed: "1x",
    structures: { sections: [{ from: 0, theme: "hellgate" }, { from: MID, theme: "hellgate" }], sky: { continuous: true, moon: false, pulse: { rgb: [255, 120, 50] } }, lights: false, floor: 4 },
    sectionsInfo: [{ i: 0, mode: "cube", kind: "groove", look: "groove", from: 0, to: MID, beat: 1 }, { i: 1, mode: "cube", kind: "drop", look: "drop", from: MID, to: end, beat: 13 }],
    moments: [], fx: [], indicators: { all: true }, signature: false, outro: false, objColour: "auto", session: "decobook", objects };
}

function sh(args, env) { return cp.execFileSync(process.execPath, args, { cwd: ROOT, stdio: "inherit", windowsHide: true, env: Object.assign({}, process.env, { GDLM_NO_INDEX: "1", GDLM_HEAVY_NOSYNC: "1", GDLM_DECO_STRICT: "1" }, env || {}) }); }
function base() {
  fs.mkdirSync(SPEC_DIR, { recursive: true });
  fs.writeFileSync(BASE_SPEC, JSON.stringify(baseSpec(), null, 1));
  const t0 = Date.now(); sh([path.join(__dirname, "make.js"), BASE_SPEC]);
  console.log(`base: ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.relative(ROOT, BASE_LVL)}`);
  sh([path.join(__dirname, "decochunk.js"), "route", "--spec", path.relative(ROOT, BASE_SPEC)]);
}

// ---- the looks ---------------------------------------------------------------------------------------------------------
// a part of a real level: its structures.sections entry and its decochunk section (extras + light motion), moved to column 0
// (and a second one from MID for a join)
function partsOf(key) {
  const s = rd(SRC[key].spec), S = s.structures.sections, D = (s.decochunk || {}).sections || [], L = (s.sectionLook || {}).sections || [];
  return S.map((q, i) => ({ i, sec: q, dc: D[i] || null, look: L[i] || null }));
}
function partLabel(p) { const L = p.look || {}; return [L.material, p.sec.design, L.energy != null && "energy " + L.energy].filter(Boolean).join(", "); }
function partDetail(p) { const q = p.sec, L = p.look || {}, m = (p.dc || {}).motion;
  return [["Blocks", `${L.material || q.design}: ${q.design}${q.texture ? " / " + q.texture : ""}, ${[].concat(q.effects || []).join(" + ") || "flat"}`],
    ["Spikes", q.spikes], ["Saws", q.saws], ["Holders", q.holders], ["Props", (q.props || []).join(", ") || "none"],
    ["Effects", ((p.dc || {}).extras || []).join(", ") || "none"], ["Light motion", m ? `${[].concat(m.style).join(" / ")}, a step every ${m.step || 1} beat(s), new pattern every ${m.every || 4} bars` : "none"],
    ["Sky", `hue ${q.hue}, rung ${q.rung}, backdrop ${q.backdrop}`], ["Energy", L.energy != null ? `${L.energy} (${L.kind})` : "?"]]
    .map(([k, t]) => ({ k, t })); }

function srcSpecBase(key) { const s = rd(SRC[key].spec); return s; }
// a look spec on the snippet: sections (structures + decochunk) given for column 0 and, for a join, MID
function snippetSpec(id, name, secs, dcs, extra) {
  const s = baseSpec(); s.name = `${BASE_NAME} ${id}`; s.session = "decobook";
  s.structures = Object.assign({}, s.structures, { sections: secs }, extra && extra.structures || {});
  const end = Math.max(...s.objects.filter(o => Array.isArray(o)).map(o => o[1])) * 30 + 600;
  s.scene = "tools/scenes/decochunk.js";
  s.decochunk = Object.assign({ route: "local/decochunk/" + slugOf(BASE_NAME) + ".route.json",
    light: { where: "outside", width: 3, shape: "round", opacity: 0.3, pattern: "all" }, breathe: { per: 4, lo: 0.1, hi: 0.35 }, spikeGlow: true,
    skyPulse: { per: 4, lo: 0.08, hi: 0.5 }, wave: { per: 4, rise: 0.12, fall: 0.35, opacity: 0.6 }, fill: true, cracks: true, lava: true, fountains: true },
    extra && extra.decochunk || {});
  if (dcs) s.decochunk.sections = dcs.map((d, i) => Object.assign({}, d, { x0: secs[i].from * 30, x1: (secs[i + 1] ? secs[i + 1].from * 30 : end) }));
  if (extra && extra.sky) s.structures.sky = Object.assign({}, s.structures.sky, extra.sky);
  return s;
}

function looks() {
  const out = [];
  // 1. ThroughHell's parts and joins
  const src = rd(SRC.throughhell.spec), P = partsOf("throughhell"), worldAll = (src.structures.sky || {}).scene;
  const strip = q => { const o = Object.assign({}, q); delete o.sub; return o; };
  P.forEach(p => out.push({ id: "th-p" + (p.i + 1), group: "parts", level: "ThroughHell", name: `part ${p.i + 1}`, label: partLabel(p), parts: partDetail(p),
    spec: () => snippetSpec("th-p" + (p.i + 1), "", [Object.assign(strip(p.sec), { from: 0 })], p.dc ? [p.dc] : null, { sky: { scene: worldAll } }) }));
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1];
    out.push({ id: `th-j${i + 1}`, group: "joins", level: "ThroughHell", name: `part ${i + 1} → ${i + 2}`, label: `${partLabel(a)}  →  ${partLabel(b)}`,
      parts: [{ k: "Left", t: partLabel(a) }, { k: "Right", t: partLabel(b) }, { k: "Join", t: "the switch is at the middle of the snippet (column " + MID + "), on the same structures, with structdeco's seam" }],
      spec: () => snippetSpec(`th-j${i + 1}`, "", [Object.assign(strip(a.sec), { from: 0 }), Object.assign(strip(b.sec), { from: MID })], a.dc && b.dc ? [a.dc, b.dc] : null, { sky: { scene: worldAll } }) }); }
  // 2. the design-theme presets
  const T = require("./designthemes.js");
  for (const [name, t] of Object.entries(T.THEMES)) out.push({ id: "theme-" + name, group: "themes", name, label: t.mood,
    parts: [["Blocks", `${t.pal} ${t.design}, ${t.effects.join(" + ")}`], ["Spikes", t.spikes], ["Saws", t.saws], ["Holders", t.holders], ["Indicator", t.indicator], ["Backdrop", t.backdrops.a.join(" + ")]].map(([k, v]) => ({ k, t: v })),
    spec: () => { const s = snippetSpec("theme-" + name, "", [{ from: 0, theme: name, backdrop: "a", sky: 0 }], null, { decochunk: { cracks: false, lava: false, fountains: false, wave: false, fill: false, skyPulse: false } }); delete s.structures.sky; return s; } });
  // 3. new items and backgrounds (NEW)
  // the islands on part 12 (its light motion plays over floating structures): lit as one piece, vs the world pattern
  { const p = P[11], one = (id, name, label, parts, extra) => out.push({ id, group: "new", level: "ThroughHell", name, label, parts,
      spec: () => snippetSpec(id, "", [Object.assign(strip(p.sec), { from: 0 })], p.dc ? [p.dc] : null, Object.assign({ sky: { scene: worldAll } }, extra, extra.sky ? { sky: Object.assign({ scene: worldAll }, extra.sky) } : {})) });
    one("isl-unit", "islands: lit as one piece", "part 12 with each floating block strip lit as one piece on the beat (tried 2026-12-02)",
      [{ k: "Change", t: "Every look on this page now runs ONE pattern over the whole board, as if every cell were a brick, and the blocks show their part of it (your note: \"as if the whole board is full of bricks\"). This one is the other way: each floating strip pulses as one piece, the strips taking turns." }, { k: "Knob", t: "texfx islands: \"world\" (default) or \"unit\" (this one)" }],
      { decochunk: { islands: "unit" } });
    for (const w of ["lavasea", "rift", "ruins", "cave"]) one("bg-" + w, "background: " + w, "part 12 in front of the " + w + " world",
      [{ k: "Background", t: { lavasea: "a molten sea to the horizon, ripples of light, black rock islands", rift: "a starry sky torn by glowing cracks, rocks floating in front", ruins: "broken pillars and arches in front of low hills, rubble below", cave: "a ceiling of stalactites over the play, low stalagmites below" }[w] }, { k: "Rest", t: "part 12 as it is (city in the level)" }],
      { sky: { scene: w } });
    // brighter, deliberate backgrounds (2026-12-03, his reference images: symmetric, a focal body, patterns, crystals,
    // lightning, demonic clouds; "very dim compared some levels"): hellsky.js SCENES sanctum / storm / crystals / slices, lit
    // with sky.bright
    const BN = { sanctum: "a framed centrepiece every screen: a glowing body in a hexagon with rays, two mirrored pillars with crystal caps, a diamond row",
      storm: "demonic clouds over the play (dark masses with lit rims) and lightning hanging down to the ridges, on a fixed period",
      crystals: "crystal clusters on the ground, each a fan of five mirrored round its tallest, lit cores, shards over them",
      slices: "the sky cut into tall slices, lit and dark in turn, stepping in height, a chevron row through the middle" };
    for (const [w, t] of Object.entries(BN)) one("bg-" + w, "background: " + w + " (bright)", "part 12 in front of the " + w + " world, lit brighter",
      [{ k: "Background", t }, { k: "Brightness", t: "sky.bright 0.35: every background colour lifted toward its own hue at full value" }, { k: "Rest", t: "part 12 as it is" }],
      { sky: { scene: w, bright: 0.35 } });
    one("bg-bright", "background: lavasea (bright)", "part 12's own lava sea, lit brighter: the same place, not near black",
      [{ k: "Background", t: "the lava sea as on part 12" }, { k: "Brightness", t: "sky.bright 0.35" }], { sky: { scene: "lavasea", bright: 0.35 } }); }
  // sketched spikes and lava saws (Evgeni 2026-12-03, his sketch: "A bit more spike designs. Its very crude. And some saw
  // designs. I imagine spinning or static lava thingies"): tools/spikedesign.js thorns / flame / spires, donut / slash / swirl,
  // and the spinning ones, on part 12 (3D: each spike keeps its solid side face under the design); fire off so every spike wears it
  { const p = P[11], hz = (id, name, label, spikes, saws, how) => out.push({ id, group: "new", level: "ThroughHell", name, label,
      parts: [{ k: "Spikes", t: how[0] }, { k: "Saws", t: how[1] }, { k: "Knob", t: `structures section "spikes": "${spikes}", "saws": "${saws}"` }, { k: "Rest", t: "part 12 as it is" }],
      spec: () => snippetSpec(id, "", [Object.assign(strip(p.sec), { from: 0, spikes, saws, fire: 0 })], p.dc ? [p.dc] : null, { sky: { scene: worldAll } }) });
    hz("hz-thorns", "hazards: thorns + lava donut", "part 12, spikes with inner lines and thorns, saws as a lava ring in a ring", "thorns",
      "donut", ["nested inner lines (copies sharing the base) and small thorns leaning out of both edges (your sketch 1)", "a lava ring with a smaller ring inside, static"]);
    hz("hz-flame", "hazards: flame + spinning swirl", "part 12, flame tongues round the spikes, saws with an S lava swirl that spins", "flame",
      "swirlspin", ["thin flame tongues fanned round the spike, the tallest over its tip (your sketch 2)", "an S-shaped double lava swirl, turning once every 2 s"]);
    hz("hz-spires", "hazards: spires + spinning slashes", "part 12, tall thin spikes beside each spike, saws with crossed slashes that spin", "spires",
      "slashspin", ["inner lines and two tall thin spikes standing beside it, two small ones further out (your sketch 3)", "two pairs of crossed lava slashes, turning once every 2.4 s"]);
    hz("hz-snake", "spike shape: snake", "part 12, every spike drawn as a snake winding up to a forked tongue", "snake",
      "donut", ["the triangle faded out (its hitbox stays, 6 x 12 in the middle, all inside the snake), an S-curved body tapering up, lit rim, forked tongue (your 2nd sketch, 1)", "the lava donut"]);
    hz("hz-vase", "spike shape: vase", "part 12, every spike drawn as a vase with a round head and a forked tip", "vase",
      "swirlspin", ["the triangle faded out, a wide low base, a narrow neck, a round head with a lit core, two prongs on top (2nd sketch, 2)", "the spinning swirl"]);
    hz("hz-totem", "spike shape: totem", "part 12, every spike drawn as a stepped base, a stem and a swirl ball", "totem",
      "slash", ["the triangle faded out, two steps, a thin stem, a ball with a lava swirl in it (2nd sketch, 3)", "crossed slashes, static"]);
    hz("hz-static", "hazards: thorns + static swirl", "part 12, the thorn spikes with the swirl saws standing still", "thorns",
      "swirl", ["as hazards: thorns", "the S swirl, not turning"]); }
  // the lines move (Evgeni 2026-12-02: "the patterns shaking (like some lines might shake at times), the lines might move to the
  // beat, doesnt have to all together ... just needs to be somewhat consistent"): part 2 (cracks in the rock), its cracks jolting
  { const p = P[1], mv = (id, name, label, how, cracks) => out.push({ id, group: "new", level: "ThroughHell", name, label,
      parts: [{ k: "Lines", t: how }, { k: "Knob", t: "decochunk cracks " + JSON.stringify(cracks) }, { k: "Rest", t: "part 2 as it is" }],
      spec: () => snippetSpec(id, "", [Object.assign(strip(p.sec), { from: 0 })], p.dc ? [p.dc] : null, { sky: { scene: worldAll }, decochunk: { cracks } }) });
    mv("mv-turns", "lines: shake in turns", "part 2, a quarter of the cracks jolts on each beat, the next quarter on the next", "the cracks are cut in 4 sets across the board; one set jolts on each beat, never all together", { shake: { per: 1, mode: "turns" } });
    mv("mv-bar", "lines: all shake on the bar", "part 2, every crack jolts together on each bar", "all cracks jolt on the first beat of each bar", { shake: { per: 4, mode: "all", amp: 3 } });
    mv("mv-flow", "lines: light runs on the beat", "part 2, a hot band runs down every crack once a beat", "no shake; the light running down the cracks keeps the beat (it was every 2 beats)", { step: 60 / src.grid.bpm });
    mv("mv-both", "lines: run + shake in turns", "part 2, the beat band and the jolts in turns together", "a band down the cracks every beat and one set jolting each beat", { step: 60 / src.grid.bpm, shake: { per: 1, mode: "turns", amp: 2 } }); }
  for (const n of NEW) out.push(Object.assign({ group: "new" }, n));
  return out;
}
// new things to try, each on part 1's look unless it says otherwise
const NEW = [];

function build(only, group) {
  fs.mkdirSync(LV, { recursive: true });
  if (!fs.existsSync(BASE_LVL)) base();
  const L = looks(), done = [];
  for (const v of L) { if (only && !only.includes(v.id)) continue; if (group && v.group !== group) continue;
    const s = v.spec(), sp = path.join(SPEC_DIR, v.id + ".json"); fs.writeFileSync(sp, JSON.stringify(s, null, 1));
    const made = path.join(ROOT, "levels", slugOf(s.name) + ".gdlvl"), t0 = Date.now();
    fs.copyFileSync(BASE_LVL, made);   // make.js --look keeps the snippet's saved route (the gameplay is the same)
    try { sh([path.join(__dirname, "make.js"), sp, "--look"]); fs.renameSync(made, path.join(LV, v.id + ".gdlvl")); done.push(v.id); }
    catch (e) { console.log(`!! ${v.id}: make failed`); try { fs.unlinkSync(made); } catch (e2) {} }
    console.log(`== ${v.id}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  // the decochunk looks on the snippet (tools/decochunk.js --spec)
  if ((!group || group === "chunk")) { const D = require("./decochunk.js").VARIANTS.map(v => v.id).filter(id => !only || only.includes("dc-" + id));
    if (D.length) { sh([path.join(__dirname, "decochunk.js"), "build", "--spec", path.relative(ROOT, BASE_SPEC), "--only", D.join(",")]);
      for (const v of require("./decochunk.js").VARIANTS) { const f = path.join(ROOT, "levels", slugOf(`${BASE_NAME} ${v.id} ${v.name}`) + ".gdlvl");
        if (fs.existsSync(f)) { fs.renameSync(f, path.join(LV, "dc-" + v.id + ".gdlvl")); done.push("dc-" + v.id); } } } }
  console.log(`built ${done.length}: ${done.join(" ")}`);
}

// every look the page can show, with its card data (decochunk looks included)
function cards() {
  const L = looks().map(v => ({ id: v.id, group: v.group, level: v.level, name: v.name, label: v.label, parts: v.parts }));
  for (const v of require("./decochunk.js").VARIANTS) L.push({ id: "dc-" + v.id, group: "chunk", name: v.name, label: v.idea, parts: null });
  return L;
}

function page(o = {}) {
  const out = path.join(OUT, "page");
  const w = cp.spawnSync(process.execPath, [path.join(__dirname, "web.js"), "--out", out], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (w.status !== 0) throw new Error("web.js failed: " + (w.stderr || w.stdout));
  const { readGdlvl } = require("./io.js"), SOL = require("./solutions.js"), base = readGdlvl(BASE_LVL), sol = SOL.get(base.levelStr, true);
  const events = sol && sol.ok ? sol.events : [], entries = [], C = cards().filter(c => fs.existsSync(path.join(LV, c.id + ".gdlvl")));
  const songId = rd(path.relative(ROOT, BASE_SPEC)).song.custom, off = rd(path.relative(ROOT, BASE_SPEC)).offset;
  // each look is its own small .gdlvl file, fetched when it is opened (the panel's loader): the page opens at once instead of
  // loading every look up front (36 looks inline were 19.5 MB)
  fs.rmSync(path.join(out, "db"), { recursive: true, force: true }); fs.mkdirSync(path.join(out, "db"), { recursive: true });
  for (const c of C) { fs.copyFileSync(path.join(LV, c.id + ".gdlvl"), path.join(out, "db", c.id + ".gdlvl"));
    entries.push({ name: `deco · ${c.id} ${c.name}`, file: "db/" + c.id + ".gdlvl", lazy: true, level: null, bytes: fs.statSync(path.join(LV, c.id + ".gdlvl")).size,
      solution: { ok: true, kind: "human", events }, song: { url: "/song/custom/" + songId + ".mp3", id: songId, offset: off } }); }
  fs.writeFileSync(path.join(out, "levels.js"), "// built by tools/decobook.js -- do not edit\nwindow.GD_LEVELS = " + JSON.stringify(entries) + ";\n");
  for (const f of fs.readdirSync(out)) if (/^levels_\d+\.js$/.test(f)) fs.unlinkSync(path.join(out, f));   // the main list's other parts: not on this page
  fs.writeFileSync(path.join(out, "data.json"), JSON.stringify({ at: new Date().toISOString(), cards: C, groups: GROUPS }));
  let html = fs.readFileSync(path.join(out, "index.html"), "utf8");
  const panel = fs.readFileSync(path.join(__dirname, "decobook_page.html"), "utf8"), [top, rest] = panel.split(/<!--DB-SPLIT[^>]*-->/);
  if (!rest || !html.includes("<header>") || !html.includes("\n<main>")) throw new Error("viewer changed: no <header> / <main> to put the panel round");
  html = html.replace("<header>", () => top + "\n<header>").replace("\n<main>", () => "\n" + rest.replace("/*DATA*/null", JSON.stringify({ at: new Date().toISOString(), cards: C, groups: GROUPS }).replace(/</g, "\\u003c")) + "\n<main>");
  html = html.replace(/<title>[^<]*<\/title>/, "<title>Deco workbook</title>").replace(/<script src="levels_\d+\.js"><\/script>\n?/g, "");
  fs.writeFileSync(path.join(out, "index.html"), html);
  const pub = JSON.parse(fs.readFileSync(path.join(out, "publish.json"), "utf8"));
  for (const f of Object.keys(pub.files)) if (/^maps\//.test(f) || /^levels_\d+\.js$/.test(f)) delete pub.files[f];
  for (const c of C) pub.files["db/" + c.id + ".gdlvl"] = { from: "db/" + c.id + ".gdlvl", contentType: "text/plain" };
  pub.description = "Deco workbook: every intended look per part, the joins between parts, new items to try, each playable on one short layout.";
  const uf = path.join(OUT, "url.txt"); if (o.url) fs.writeFileSync(uf, o.url + "\n"); if (fs.existsSync(uf)) pub.url = fs.readFileSync(uf, "utf8").trim();
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify(pub, null, 1));
  console.log(`${out}: ${entries.length} looks, levels.js ${Math.round(fs.statSync(path.join(out, "levels.js")).size / 1024)} KB`);
}
const GROUPS = [["parts", "ThroughHell: each part's look"], ["joins", "ThroughHell: where parts meet"], ["new", "New items and backgrounds"], ["themes", "Design themes"], ["chunk", "Earlier looks (deco chunk, worlds)"]];

module.exports = { baseSpec, looks, cards, MID };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "base") base();
  else if (a[0] === "build") build(opt("--only") ? opt("--only").split(",") : null, opt("--group"));
  else if (a[0] === "page") page({ url: opt("--url") });
  else if (a[0] === "list") for (const c of cards()) console.log(`${c.group.padEnd(7)} ${c.id.padEnd(14)} ${c.name} -- ${String(c.label || "").slice(0, 100)}`);
  else { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
}
