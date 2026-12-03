// node tools/genlab.js [--out dir] [--url <artifact url>]   -- builds the LAYOUT LAB page (LAYOUTLAB.md)
// Evgeni 2026-12-01: "i want to have a workbook specific about the layout generation. each of generations that i can play with
// (like in the current workbook). 2 sections combined, i would be able to select two sides and generate a 2 section. then we
// will see some stats - how long, how long without skips, how to add blockers, how to make them balanced, which layouts are not
// working properly today".
//
// The phone viewer (tools/web.js) with no levels of its own and a panel (tools/genlab_page.html): pick side A and side B (a
// section type, tier, seed, length), ⚡ generate -> both pieces made IN THE PAGE (tools/sectiongen.js via tools/pagebundle.js,
// verified by lib/planreplay.js), joined (lib/combo.js: lib/scenejoin.js joins, a join fix where the two plans don't meet),
// opened in the viewer to replay or 🎮 play. Then, streamed as each is measured: generation time (all seeds / the kept seeds
// only), seeds thrown, skippable presses, blockers (tools/blockers.js) with and without sectiongen's blockers pass, the
// difficulty of each side (lib/difficulty.js v2, tools/secbalance.js's rule) and ⚖ balance. "Not working today": the logs
// (knowledge/genissues, knowledge/gencheck.json, the reject log, his ratings) plus a 🔬 live check of every type in the page.
// Page db: "labruns" (every combo made, for Claude to read), "labcheck" (the live check rows), "notes", "pagework".
// Out: local/genlab/page/ (index.html, levels.js, data.json, the viewer's files) + publish.json with the Artifact call.
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const TIERS = ["easy", "normal", "hard", "harder", "insane", "extreme"];
const BLOCK_SHARE = { easy: 0, normal: 0.15, hard: 0.3, harder: 0.45, insane: 0.6, extreme: 0.7 };   // tools/typebuild.js
const QUICK_FLIP = { hard: 0.25, harder: 0.45, insane: 0.6, extreme: 0.75 };                       // tools/typebuild.js
const ORB_RATE = { easy: 0.2, normal: 0.3, hard: 0.45, harder: 0.55, insane: 0.6, extreme: 0.6 };      // tools/typebuild.js
const HIDDEN = ["dual", "dash"];   // dual: two players (combo.js joins one); dash: "draw here", no generator of its own

function types() {
  const SG = require("./sectiongen.js"), LS = require("./layoutsections.js"), names = {};
  for (const z of LS.SECTIONS) names[z.key] = z.name;
  let ratings = {}; try { ratings = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "gen_ratings.json"), "utf8")); } catch (e) {}
  return SG.KEYS.filter(k => !HIDDEN.includes(k)).map(k => ({ key: k, name: names[k] || k, concept: SG.CONCEPT[k] || "", rating: ratings[k] ? ratings[k].score : null }));
}
// what the logs say about each generator today
function health() {
  const GR = require("./genreject.js"), GI = require("./genissues.js"), rows = GR.load([GR.COMMITTED]), T = GR.tally(rows), ev = GR.events(rows);
  let gc = {}; try { gc = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "gencheck.json"), "utf8")); } catch (e) {}
  const per = {};
  for (const t of types()) {
    const r = T[t.key], g = gc[t.key], e = {};
    for (const [k, v] of Object.entries(ev)) if (v.types && v.types[t.key]) e[k] = v.types[t.key];
    per[t.key] = {
      seeds: r ? r.seeds : 0, clean: r ? r.clean : 0,
      thrown: r ? Object.entries(r.terms).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => [k, Math.round(100 * v / r.seeds)]) : [],
      fixes: Object.entries(e).sort((a, b) => b[1] - a[1]).slice(0, 4),
      gencheck: g ? { at: g.at, pieces: g.pieces, noplan: g.noplan, flags: Object.entries(g.flags || {}).filter(([, f]) => f.share >= 0.25).map(([k, f]) => [k, Math.round(100 * f.share)]) } : null };
  }
  const issues = GI.issues().filter(q => !q.fixedAt || q.fixedAt === "open" || q.fixedAt === "check" || q.fixedAt === "patch")
    .map(q => ({ id: q.id, at: q.at, level: q.level, family: q.family, seen: q.seen, cause: q.cause, fixedAt: q.fixedAt || "open" }));
  return { per, issues, rank: GI.rank().slice(0, 15), seeds: rows.length };
}
// one combo made in node at build time, so the viewer opens with a level (the page makes the rest)
function starter() {
  const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), C = require("../lib/combo.js"), { GD } = require("./io.js");
  const log = console.log; console.log = () => {};
  try { const zA = SG.make("opencube", { cols: 40, seed: 3, tier: "normal" }), zB = SG.make("flappy", { cols: 40, seed: 5, tier: "normal" }), c = C.build(zA, zB, { GD, SJ, PR });
    const r = C.play(c, GD);
    return { name: "lab · open cube corridor + flappy bird corridors (normal)", file: "lab/starter.gdlvl", level: GD.serializeLevel({ header: c.header, objects: c.objects }),
      solution: { ok: r.ok, kind: "plan", events: c.events } }; }
  finally { console.log = log; }
}

function build(o = {}) {
  const out = o.out || path.join(ROOT, "local", "genlab", "page");
  const w = spawnSync(process.execPath, [path.join(__dirname, "web.js"), "--out", out], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (w.status !== 0) throw new Error("web.js failed: " + (w.stderr || w.stdout));
  const pub = JSON.parse(fs.readFileSync(path.join(out, "publish.json"), "utf8"));
  // no pushed levels: the lab's own combos only (levels.js holds the starter; the rest are made in the page)
  for (const f of fs.readdirSync(out)) if (/^levels_\d+\.js$/.test(f)) { fs.unlinkSync(path.join(out, f)); delete pub.files[f]; }
  for (const f of Object.keys(pub.files)) if (/^maps\//.test(f)) delete pub.files[f];
  fs.rmSync(path.join(out, "maps"), { recursive: true, force: true });
  fs.writeFileSync(path.join(out, "levels.js"), "// built by tools/genlab.js -- do not edit\nwindow.GD_LEVELS = " + JSON.stringify([starter()]) + ";\n");
  // the page's code: the joins, the plan replay, the combo, the generators
  for (const f of ["scenejoin.js", "planreplay.js", "combo.js"]) { fs.copyFileSync(path.join(ROOT, "lib", f), path.join(out, "lib", f)); pub.files["lib/" + f] = "lib/" + f; }
  fs.writeFileSync(path.join(out, "sectiongen.js"), "// built by tools/genlab.js (tools/pagebundle.js) -- do not edit\n" + require("./pagebundle.js").sectionGen());
  pub.files["sectiongen.js"] = "sectiongen.js";
  const data = { at: new Date().toISOString(), types: types(), tiers: TIERS, blockShare: BLOCK_SHARE, quickFlip: QUICK_FLIP, orbRate: ORB_RATE, health: health() };
  fs.writeFileSync(path.join(out, "data.json"), JSON.stringify(data)); pub.files["data.json"] = "data.json";
  let html = fs.readFileSync(path.join(out, "index.html"), "utf8");
  for (let i = 2; i < 20; i++) html = html.replace(`<script src="levels_${i}.js"></script>\n`, "").replace(`<script src="levels_${i}.js"></script>`, "");
  const panel = fs.readFileSync(path.join(__dirname, "genlab_page.html"), "utf8"), [top, rest] = panel.split(/<!--LAB-SPLIT[^>]*-->/);
  if (!rest || !html.includes("<header>") || !html.includes("\n<main>")) throw new Error("genlab_page.html or the viewer changed: no split / <header> / <main>");
  const libs = ["scenejoin.js", "planreplay.js", "combo.js"].map(f => `<script src="lib/${f}"></script>`).join("\n") + `\n<script src="sectiongen.js"></script>\n`;
  html = html.replace("<header>", () => top + "\n<header>").replace("\n<main>", () => "\n" + rest.replace("<!--LAB-LIBS-->", libs) + "\n<main>");
  html = html.replace(/<title>[^<]*<\/title>/, "<title>Layout lab</title>");
  fs.writeFileSync(path.join(out, "index.html"), html);
  pub.description = "Layout lab: two generated sections joined, played in the viewer, with generation time, skips, blockers, balance and what is broken today.";
  if (o.url) pub.url = o.url;
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify(pub, null, 1));
  return { out, pub, data };
}
module.exports = { build, health, types, BLOCK_SHARE, QUICK_FLIP, ORB_RATE };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const uf = path.join(ROOT, "local", "genlab", "url.txt");
  let url = opt("--url"); if (!url && fs.existsSync(uf)) url = fs.readFileSync(uf, "utf8").trim();
  if (opt("--url")) { fs.mkdirSync(path.dirname(uf), { recursive: true }); fs.writeFileSync(uf, url + "\n"); }
  const r = build({ out: opt("--out") ? path.resolve(opt("--out")) : null, url });
  console.log(`${r.out}: ${r.data.types.length} generators, ${r.data.health.issues.length} open issues\npublish: ${path.join(r.out, "publish.json")}${url ? "\npage: " + url : "  (first publish: then node tools/genlab.js --url <its url>)"}`);
}
