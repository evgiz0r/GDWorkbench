// node tools/genlab.js [--out dir] [--url <artifact url>]   -- builds the LAYOUT LAB page (LAYOUTLAB.md)
// Evgeni 2026-12-01: "i want to have a workbook specific about the layout generation. each of generations that i can play with
// (like in the current workbook). 2 sections combined, i would be able to select two sides and generate a 2 section. then we
// will see some stats - how long, how long without skips, how to add blockers, how to make them balanced, which layouts are not
// working properly today".
//
// A page of its own (tools/genlab_page.html) around THE shared layout player (lib/layoutplayer.js, LAYOUTPLAYER.md; since
// 2026-12-03 no viewer build): pick the sections (a type, tier, seed, length), ⚡ generate -> the pieces made IN THE PAGE (tools/sectiongen.js via tools/pagebundle.js,
// verified by lib/planreplay.js), joined (lib/combo.js: lib/scenejoin.js joins, a join fix where the two plans don't meet),
// drawn in the player to replay, mark, edit or 🎮 play. Then, streamed as each is measured: generation time (all seeds / the kept seeds
// only), seeds thrown, skippable presses, blockers (tools/blockers.js) with and without sectiongen's blockers pass, the
// difficulty of each side (lib/difficulty.js v2, tools/secbalance.js's rule) and ⚖ balance. "Not working today": the logs
// (knowledge/genissues, knowledge/gencheck.json, the reject log, his ratings) plus a 🔬 live check of every type in the page.
// Page db: "labruns" (every combo made, for Claude to read), "labcheck" (the live check rows), "notes", "pagework", "lpwork" (his layout edits in progress, restored on every load).
// Out: local/genlab/page/ (index.html, lib/*.js, sectiongen.js, data.json) + publish.json with the Artifact call.
"use strict";
const fs = require("fs"), path = require("path");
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
  return SG.KEYS.filter(k => !HIDDEN.includes(k)).map(k => ({ key: k, name: names[k] || { shipmoves: "ship moves (new)" }[k] || k, concept: SG.CONCEPT[k] || "", rating: ratings[k] ? ratings[k].score : null }));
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
// the page's code: the physics and the shared layout player (tools/layoutpage.js LIBS), the difficulty model the combo's balance
// uses, the joins, the plan replay, the combo; then the generators as page code (tools/pagebundle.js)
const LIBS = require("./layoutpage.js").LIBS.filter(f => f !== "layoutplayer.js").concat(["sync.js", "natural.js", "windows.js", "difficulty.js", "layoutplayer.js", "scenejoin.js", "planreplay.js", "combo.js"]);

function build(o = {}) {
  const out = o.out || path.join(ROOT, "local", "genlab", "page");
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, "lib"), { recursive: true });
  const files = {};
  for (const f of LIBS) { fs.copyFileSync(path.join(ROOT, "lib", f), path.join(out, "lib", f)); files["lib/" + f] = "lib/" + f; }
  fs.writeFileSync(path.join(out, "sectiongen.js"), "// built by tools/genlab.js (tools/pagebundle.js) -- do not edit\n" + require("./pagebundle.js").sectionGen());
  files["sectiongen.js"] = "sectiongen.js";
  const data = { at: new Date().toISOString(), types: types(), tiers: TIERS, blockShare: BLOCK_SHARE, quickFlip: QUICK_FLIP, orbRate: ORB_RATE, health: health() };
  fs.writeFileSync(path.join(out, "data.json"), JSON.stringify(data)); files["data.json"] = "data.json";
  let html = fs.readFileSync(path.join(__dirname, "genlab_page.html"), "utf8");
  if (!html.includes("<!--LAB-LIBS-->")) throw new Error("genlab_page.html: no <!--LAB-LIBS-->");
  const libs = LIBS.map(f => `<script src="lib/${f}"></script>`).join("\n") + `\n<script src="sectiongen.js"></script>`;
  html = "<title>Layout lab</title>\n" + html.replace("<!--LAB-LIBS-->", () => libs) + "\n" + fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8");
  fs.writeFileSync(path.join(out, "index.html"), html);
  const pub = { file_path: path.join(out, "index.html"), root: out, files, capabilities: { db: {}, comments: {} },
    description: "Layout lab: generated sections joined in the page, in the shared layout player, with generation time, skips, blockers, balance and what is broken today." };
  if (o.url) pub.url = o.url;
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify(pub, null, 1));
  return { out, pub, data };
}
module.exports = { build, health, types, LIBS, BLOCK_SHARE, QUICK_FLIP, ORB_RATE };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const uf = path.join(ROOT, "local", "genlab", "url.txt");
  let url = opt("--url"); if (!url && fs.existsSync(uf)) url = fs.readFileSync(uf, "utf8").trim();
  if (opt("--url")) { fs.mkdirSync(path.dirname(uf), { recursive: true }); fs.writeFileSync(uf, url + "\n"); }
  const r = build({ out: opt("--out") ? path.resolve(opt("--out")) : null, url });
  console.log(`${r.out}: ${r.data.types.length} generators, ${r.data.health.issues.length} open issues\npublish: ${path.join(r.out, "publish.json")}${url ? "\npage: " + url : "  (first publish: then node tools/genlab.js --url <its url>)"}`);
}
