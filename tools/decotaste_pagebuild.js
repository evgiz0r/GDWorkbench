#!/usr/bin/env node
// node tools/decotaste_pagebuild.js [--out local/decotaste/page]   the deco taste judge's page (tools/decotaste_page.html)
//   -> <out>/index.html + img/*.jpg + clips/*.mp4 (tools/decoanim.js): the judge's agreement with Evgeni, the block-light rounds before -> after, and cards to
//      rate 0-10 with a note and pins (db collection `ratings`, 📨 send to Claude). Publish: Artifact with files img/*.
//   Pull his ratings back: ArtifactData list `ratings` -> a dir, then `node tools/decotaste.js labels <dir>` (labels.json).
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), KD = path.join(ROOT, "knowledge", "deco_taste");
const a = process.argv.slice(2), out = path.resolve(a.includes("--out") ? a[a.indexOf("--out") + 1] : path.join(ROOT, "local", "decotaste", "page"));
const model = JSON.parse(fs.readFileSync(path.join(KD, "model.json"), "utf8"));
const round = fs.existsSync(path.join(KD, "round_lights.json")) ? JSON.parse(fs.readFileSync(path.join(KD, "round_lights.json"), "utf8")) : null;
const all = round ? round.all : [];
// the cards: the glow lab styles he never rated, the judge's top variants (one per where/shape), a few it ranks low
const before = all.filter(x => /^glow lab: (inner rim|top light|neon|today)$/.test(x.id)).map(x => Object.assign({ tag: "glow lab" }, x));
const ok = all.filter(x => x.ok && !/^glow lab/.test(x.id)).sort((p, q) => q.score - p.score), seen = new Set(), top = [];
for (const x of ok) { const k = x.id.split("/").slice(0, 3).join("/"); if (seen.has(k)) continue; seen.add(k); top.push(Object.assign({ tag: "judge's pick" }, x)); if (top.length >= 6) break; }
const low = ok.slice(-3).map(x => Object.assign({ tag: "judge: low" }, x));
const cards = [...top, ...before, ...low].filter((x, i, A) => A.findIndex(y => y.id === x.id) === i)
  .map(x => ({ id: x.id, label: x.id.startsWith("glow lab") ? x.id : "light " + x.id.replace(/\//g, " · "), score: x.score, tag: x.tag, reasons: x.reasons, file: x.file }));
// pictures -> JPEG 640 px
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, "img"), { recursive: true });
const pics = new Map(); for (const x of [...cards, ...(round ? round.rounds.map(r => r.best).filter(Boolean) : [])]) if (x.file) pics.set(x.id, x.file);
const job = [...pics].map(([id, f], i) => ({ id, src: path.join(ROOT, f), dst: path.join(out, "img", "c" + i + ".jpg"), rel: "img/c" + i + ".jpg" }));
fs.writeFileSync(path.join(out, "job.json"), JSON.stringify(job));
cp.execFileSync(process.platform === "win32" ? "python" : "python3", ["-c", "import sys,json\nfrom PIL import Image\nfor j in json.load(open(sys.argv[1])):\n im=Image.open(j['src']).convert('RGB'); w=640; im=im.resize((w,int(im.size[1]*w/im.size[0])),Image.LANCZOS); im.save(j['dst'],quality=86)", path.join(out, "job.json")], { windowsHide: true });
fs.rmSync(path.join(out, "job.json"));
const img = Object.fromEntries(job.map(j => [j.id, j.rel]));
// the animated combos (tools/decoanim.js): looping clips first, rated like the stills (ids "anim:<combo>")
// newest round first: round 2 ("anim2:<combo>") bred from his round-1 ratings, then round 1
const AD = path.join(ROOT, "local", "decotaste", "anim"), clipCards = [];
for (const [r, f, dir, pre] of [[2, "anim_r2.json", path.join(AD, "r2"), "r2_"], [1, "anim.json", AD, ""]]) {
  const animF = path.join(KD, f); if (!fs.existsSync(animF)) continue;
  fs.mkdirSync(path.join(out, "clips"), { recursive: true });
  for (const c of JSON.parse(fs.readFileSync(animF, "utf8")).clips) {
    if (!fs.existsSync(path.join(dir, c.slug + ".mp4"))) continue;
    fs.copyFileSync(path.join(dir, c.slug + ".mp4"), path.join(out, "clips", pre + c.slug + ".mp4"));
    cp.execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(dir, c.slug + ".png"), "-vf", "scale=640:-2", "-q:v", "4", path.join(out, "clips", pre + c.slug + ".jpg")], { windowsHide: true });
    const id = (r === 1 ? "anim:" : `anim${r}:`) + c.id; img[id] = "clips/" + pre + c.slug + ".jpg";
    clipCards.push({ id, label: (r === 1 ? "R1 · " : `R${r} · `) + c.id, score: c.total, look: c.still, motion: c.motion, tag: c.fx.length ? c.fx.join(" + ") : "no motion", reasons: c.reasons, guide: require("./decoguide.js").advise(c), clip: "clips/" + pre + c.slug + ".mp4" });
  }
}
cards.unshift(...clipCards);
// colour combinations (tools/palettecheck.js): each design theme's section palettes today vs harmonised, and a level's sections
const colours = (() => { const C = require("./palettecheck.js"), T = require("./designthemes.js"), kinds = ["calm", "drop", "break", "calm", "drop", "calm", "break", "drop"];
  const themes = Object.keys(T.THEMES).map(k => { const th = T.resolve(k); return { name: k + " (" + th.mood + ")", note: "today: three skies picked for contrast against the blocks, each a different hue; harmonised: sky and ground in the blocks' own family, one small accent at the split complement for orbs / portals",
    rows: th.skies.map((sky, i) => { const before = C.themeSection(th, sky), after = C.harmonSection(th, i); return { before, after, bi: C.check(before).issues, ai: C.check(after).issues }; }) }; });
  const looks = { calm: "void", drop: "hellgate", break: "frost" }, n = {};
  const before = C.checkLevel(kinds.map(kind => { const th = T.resolve(looks[kind]), k = n[kind] = (n[kind] ?? -1) + 1; return C.themeSection(th, th.skies[k % 3]); }));
  const after = C.checkLevel(C.levelPlan(T.resolve("hellgate"), kinds));
  return { themes, level: { before, after } }; })();
const work = [
  { state: "done", title: "Round-1 clip ratings in: motion judge now scores soft / empty / popping like your notes" },
  { state: "waiting", title: "Your ratings of round 2 (R2 clips, on top) -> round 3" },
  { state: "done", title: "Judge fit on your 34 verdicts, held-out agreement measured" },
  { state: "done", title: "Block lights: judge-driven rounds (light generator with knobs)" },
  { state: "waiting", title: "Your ratings here -> refit the judge -> next round" },
  { state: "todo", title: "Then: glow round 2 with what you pick, then hazards and backgrounds" },
];
const data = { built: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC", model: { fitted: model.fitted, pairs: model.pairs, heldout: model.heldout, rulesOnly: model.rulesOnly, byGroup: model.byGroup, weights: model.weights },
  round: round && { minLight: round.minLight, rounds: round.rounds }, cards, img, work, colours };
let html = fs.readFileSync(path.join(__dirname, "decotaste_page.html"), "utf8");
html = html.replace("/*DATA*/null", JSON.stringify(data).replace(/</g, "\\u003c")).replace("<!--REFRESH-->", fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8"));
fs.writeFileSync(path.join(out, "index.html"), html);
console.log(`${out}/index.html: ${cards.length} cards, ${job.length} pictures`);
