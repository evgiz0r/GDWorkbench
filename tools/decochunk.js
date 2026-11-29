#!/usr/bin/env node
// node tools/decochunk.js build [--only a,b] [--spec specs/X.json] | route | render | page | list
//   --spec: the base level (default specs/44_deco_chunk.json); any built level works, e.g. --spec specs/44_hellgate_short.json --only b
//   -> DECO CHUNK VARIANTS: one 30 s gameplay chunk (GDLM 44 deco chunk, briefs/44_deco_chunk.types.json -> typebuild), the
//      SAME gameplay dressed several ways, so the looks can be compared side by side (Evgeni 2026-11-29: "lets even start on
//      30 second chunk based on all our latest deco ideas, we could have several tries for different patterns/deco/effects and
//      compare"; and "i never saw our latest glow/structure effects/deco on blocks ( skeletons / birds / dunno ) being actually
//      used effectively").
//   route  -> local/decochunk/route.json: the base level's saved route as a run path (livescene places its creatures on it)
//   build  -> per variant: specs/44_deco_chunk_<id>.json (the base spec, its structures / scene changed) and
//             levels/gdlm_44_deco_chunk_<id>.gdlvl through make.js --look (the base build copied first, so the saved route is
//             reused: the gameplay is identical by construction, make.js checks it replays to the end)
//   render [--only a,b] [--fps 30] -> local/decochunk/videos/<id>.mp4 (tools/video.js: the viewer's game look, its saved route;
//             on a computer with GD the art and the song are in it, in the cloud neither)
//   page   -> local/decochunk/page/index.html + v/<id>.mp4: the clips side by side, played in lockstep, a rating and notes per
//             look (db chunknotes, 📨 send). Publish it as the private artifact (link in local/decochunk/url.txt)
//   list   -> the variants and what each changes
// The extras live in tools/scenes/decochunk.js (spec.decochunk). Everything else is the normal structure deco pass
// (tools/structdeco.js) with its knobs moved. Each variant is one idea; the page puts them side by side (DECOART.md "Deco
// chunk variants").
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
// any built level works as the base: --spec specs/X.json (its level is levels/<slug of its name>.gdlvl; --level to name another)
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const BASE_SPEC = path.resolve(ROOT, argOf("--spec") || "specs/44_deco_chunk.json");
const slugOf = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const BASE_NAME = fs.existsSync(BASE_SPEC) ? JSON.parse(fs.readFileSync(BASE_SPEC, "utf8")).name : "GDLM 44 deco chunk", BASE_SLUG = slugOf(BASE_NAME);
const BASE_LVL = path.resolve(ROOT, argOf("--level") || path.join("levels", BASE_SLUG + ".gdlvl"));
const ROUTE = `local/decochunk/${BASE_SLUG}.route.json`;
const BEST_LIGHT = { where: "outside", width: 6, shape: "round", opacity: 0.5, pattern: "all" };   // his best-rated light (anim lab BASE)

// level seconds = song seconds - 27 (the chunk starts at song 27 s; the drop at 40.5 s is level 13.5 s)
const VARIANTS = [
  { id: "a", name: "today", idea: "what the pipeline makes now: the hellgate design theme, hell ladder sky, block lights by section, ember spikes, props, brick holders" },
  { id: "b", name: "breathing light", idea: "his best-rated light round every structure (outside, round, slants lit) breathing on the beat, spikes glowing from their own outline in phase; the per-section block lights off, so one thing moves",
    structures: { lights: false }, decochunk: { light: BEST_LIGHT, breathe: { per: 2, lo: 0.04, hi: 0.4 }, spikeGlow: true } },
  { id: "c", name: "living hell", idea: "today's look + creatures: a zombie horde marching on the ledges in the calm part, a dragon strafing the background on the drop, one more fly-by at the end",
    decochunk: { live: { horde: [{ t0: 2, t1: 11, n: 6 }], strafe: [{ t0: 13.5, t1: 17.5 }], flyby: [{ t0: 24, t1: 28 }] } } },
  { id: "d", name: "dark, lit from above", idea: "very dark hell (the calm rung all through), blocks lit only from above (glow lab 'top light': hot top edge, soft wash, shadow below), no moving light",
    structures: { lights: false }, rung: 0, decochunk: { glow: "top light" } },
  { id: "e", name: "everything, tuned", idea: "b's breathing light and spike glow + c's creatures, the sky heating up the ladder with the song (calm, embers, then inferno on the drop)",
    structures: { lights: false }, rungs: [0, 1, 4, 4, 3, 3, 3], decochunk: { light: BEST_LIGHT, breathe: { per: 2, lo: 0.04, hi: 0.4 }, spikeGlow: true,
      live: { horde: [{ t0: 2, t1: 11, n: 6 }], strafe: [{ t0: 13.5, t1: 17.5 }], flyby: [{ t0: 24, t1: 28 }] } } },
];

function route() {
  const io = require("./io.js"), GD = io.GD, L = io.readGdlvl(BASE_LVL), sol = require("./solutions.js").get(L.levelStr, true);
  if (!sol || !sol.ok) throw new Error("no saved route for the base level: build it first (typebuild --run)");
  const run = GD.run(GD.makeWorld(L.level.objects, L.level.header), sol.events);
  const p = run.path.map(s => ({ x: +s.x.toFixed(1), y: +s.y.toFixed(1), grounded: !!s.grounded }));
  fs.mkdirSync(path.join(ROOT, "local", "decochunk"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, ROUTE), JSON.stringify(p));
  console.log(`route: ${p.length} ticks (${(p.length / 240).toFixed(1)} s), ${run.done ? "clears" : "DOES NOT CLEAR"} -> ${ROUTE}`);
}

const outOf = v => path.join(ROOT, "levels", slugOf(`${BASE_NAME} ${v.id} ${v.name}`) + ".gdlvl");
const VID = path.join(ROOT, "local", "decochunk", "videos");

function render(only, fps) {
  fs.mkdirSync(VID, { recursive: true });
  for (const v of VARIANTS) { if (only && !only.includes(v.id)) continue;
    const out = path.join(VID, v.id + ".mp4"), t0 = Date.now();
    cp.execFileSync(process.execPath, [path.join(__dirname, "video.js"), outOf(v), "--fps", String(fps || 30), "--out", out], { stdio: "inherit", windowsHide: true });
    console.log(`   ${v.id}: video ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.relative(ROOT, out)}`);
  }
}

function page() {
  const io = require("./io.js"), dir = path.join(ROOT, "local", "decochunk", "page");
  fs.mkdirSync(path.join(dir, "v"), { recursive: true });
  const variants = VARIANTS.map(v => { const f = outOf(v); let stats = "";
    try { const L = io.readGdlvl(f); stats = `${L.level.objects.length} objects`; } catch (e) { stats = "not built"; }
    if (fs.existsSync(path.join(VID, v.id + ".mp4"))) fs.copyFileSync(path.join(VID, v.id + ".mp4"), path.join(dir, "v", v.id + ".mp4"));
    return { id: v.id, name: v.name, idea: v.idea, video: `v/${v.id}.mp4`, stats }; });
  const data = { at: new Date().toISOString(), variants,
    lead: "The same 30 s of Hellgate gameplay (song 27-57 s: two calm breaks, the drop at 13.5 s here, the 52/53 s marks near the end), dressed five ways. Rate each look, note what works, pin notes to a moment, then send them.",
    how: ["Gameplay: briefs/44_deco_chunk.types.json -> tools/typebuild.js (section generators, slide blocking, timing knob), one solve; every variant reuses that route (make.js --look), so only the deco differs.",
      "Variants: tools/decochunk.js (VARIANTS), extras in tools/scenes/decochunk.js; the rest is the structure deco pass (tools/structdeco.js) with its knobs moved.",
      "Videos: tools/video.js, the viewer's game look. Rendered in the cloud: no GD art and no song (both stay on the PC); colours, lights, triggers and creatures are as built.",
      "His past verdicts used: crisp over radiating (halo out), breathe strong 4/10 'quiet solid vibes', spikes glow from their own outline, depth backdrop, hell ladder by vibe, creatures stand on blocks and fly fixed lines."] };
  let html = fs.readFileSync(path.join(__dirname, "decochunk_page.html"), "utf8");
  html = html.replace("/*HOVER*/", fs.readFileSync(path.join(__dirname, "snippets", "hover.css"), "utf8"))
    .replace("<!--REFRESH-->", fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8"))
    .replace("/*DATA*/", JSON.stringify(data).replace(/</g, "\\u003c"));
  fs.writeFileSync(path.join(dir, "index.html"), html);
  console.log("page -> " + path.relative(ROOT, dir) + "/index.html (" + variants.filter(v => fs.existsSync(path.join(dir, v.video))).length + " videos)");
}

function specOf(v) {
  const s = JSON.parse(fs.readFileSync(BASE_SPEC, "utf8"));
  s.name = `${BASE_NAME} ${v.id} ${v.name}`;
  s.desc = `Deco variant ${v.id.toUpperCase()} (${v.name}) of a 30 s Hellgate stretch.`;
  s.notes = `${v.idea}. Gameplay identical to ${BASE_NAME} (tools/decochunk.js). ` + (s.notes || "");
  s.structures = Object.assign({}, s.structures, v.structures || {});
  if (v.rung != null || v.rungs) s.structures.sections = s.structures.sections.map((q, i) => Object.assign({}, q, { rung: v.rungs ? v.rungs[Math.min(i, v.rungs.length - 1)] : v.rung }));
  s.scene = "tools/scenes/decochunk.js";
  s.decochunk = Object.assign({ route: ROUTE }, v.decochunk || {});
  s.session = "deco-chunk";
  return s;
}

function build(only) {
  if (!fs.existsSync(path.join(ROOT, ROUTE))) route();
  for (const v of VARIANTS) { if (only && !only.includes(v.id)) continue;
    const s = specOf(v), sp = BASE_SPEC.replace(/\.json$/, `_${v.id}.json`);
    fs.writeFileSync(sp, JSON.stringify(s, null, 1));
    const out = outOf(v);
    fs.copyFileSync(BASE_LVL, out);   // make.js --look reuses this file's saved route when the gameplay matches
    const t0 = Date.now();
    console.log(`== ${v.id} ${v.name}`);
    cp.execFileSync(process.execPath, [path.join(__dirname, "make.js"), sp, "--look"], { stdio: "inherit", windowsHide: true });
    console.log(`   ${v.id}: ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.relative(ROOT, out)}`);
  }
}

module.exports = { VARIANTS, specOf };
if (require.main === module) {
  const a = process.argv.slice(2), oi = a.indexOf("--only"), only = oi >= 0 ? a[oi + 1].split(",") : null;
  if (a[0] === "route") route();
  else if (a[0] === "build") build(only);
  else if (a[0] === "render") { const fi = a.indexOf("--fps"); render(only, fi >= 0 ? +a[fi + 1] : 30); }
  else if (a[0] === "page") page();
  else if (a[0] === "list") for (const v of VARIANTS) console.log(`${v.id} ${v.name.padEnd(22)} ${v.idea}`);
  else { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
}
