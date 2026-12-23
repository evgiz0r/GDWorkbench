// node tests/page_prefs.js [--list] -- the mechanical part of PREFERENCES.md, checked on every page we make (Evgeni 2026-11-28,
// after the Effects tab came out with sections that did not fold, twice: "lets make some project or repo rule, that we
// could iterate over my interaction preferences"). Each page template / page module gets every check below; a new page
// file under viewer/, board*/, workboard/ or tools/*_page.* / tools/*_tab.js is picked up by itself.
//   folds     -- the page has a fold mechanism (data-fold, <details>, or a FOLD state) AND every <h2>/<h3> it renders as a
//                section header is clickable (role="button", fold-h or a <summary>), except the one page / tab title
//                (class stitle / title, or an <h1>)
//   dialogs   -- no alert( / confirm( / prompt( (tests/no_dialogs.js has the full rule)
//   workpanel -- MAIN pages only (Evgeni 2026-11-28: "on the main pages have the done/in-progress/todo relevant to that page"):
//                a "this page's work" panel (db collection pagework, by tab; lego_page.html "THIS PAGE'S WORK" is the example)
// A page that breaks one on purpose lists it in ALLOW with the reason.
"use strict";
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const dirs = ["viewer", "board", "board2", "workboard", "features", "release"].filter(d => fs.existsSync(path.join(R, d)));
const files = dirs.flatMap(d => fs.readdirSync(path.join(R, d)).filter(f => f.endsWith(".html")).map(f => path.join(d, f)))
  .concat(fs.readdirSync(path.join(R, "tools")).filter(f => /_page\.(js|html)$|_tab\.js$/.test(f)).map(f => path.join("tools", f)));
const ALLOW = {
  "tools/logo_page.js": ["folds"],      // a builder, not a page: its page is one grid of logo cards, no sections
  "viewer/draw.html": ["folds"],        // a drawing board: its panels are tool palettes, not sections
};
// A RATCHET for the pages that broke a check when this test was written (2026-11-28; owned by other threads, or sub-headers
// inside an already folding section): the number of problems they had then. A page may only get better: lower its number
// here when you fix one. Every other page (and every new one) must pass outright.
const BASELINE = { "viewer/balance.html": { folds: 1 }, "viewer/catalogue.html": { folds: 1 }, "viewer/compare.html": { folds: 1 },
  "viewer/polish.html": { folds: 1 }, "board/page.html": { folds: 13 },
  "tools/deco_page.js": { folds: 1 },
  // workpanel: main pages owned by other threads when the rule came (2026-11-28)
  "viewer/index.html": { folds: 10, workpanel: 1 }, "board2/page.html": { folds: 1, workpanel: 1 }, "workboard/board.html": { workpanel: 1 }, "tools/lego_page.html": { folds: 1 }, "tools/lego_page.js": { folds: 1 } };
const MAIN = ["features/page.html", "tools/lego_page.html", "tools/levelpage_page.html", "viewer/index.html", "board2/page.html", "workboard/board.html"];
const checks = {
  workpanel(s, f) { return MAIN.includes(f) && !/pagework|THIS PAGE'S WORK/.test(s) ? "no done / in progress / to do panel for this page (PREFERENCES.md)" : null; },
  folds(s) {
    if (!/data-fold|<details|\bFOLD\b|fold-h|\bfolded\b/.test(s)) return { n: 1, msg: "no fold mechanism (data-fold, <details> or a FOLD state)" };
    const bad = [];
    for (const m of s.matchAll(/<h([23])\b([^>]*)>/g)) { const a = m[2];
      if (/role=\\?["']button|fold-h|stitle|class=\\?["']title/.test(a)) continue;
      const before = s.slice(Math.max(0, m.index - 40), m.index); if (/<summary[^>]*>\s*$/.test(before)) continue;
      bad.push(`<h${m[1]}${a}>`); }
    return bad.length ? { n: bad.length, msg: `${bad.length} section header(s) that do not fold: ${bad.slice(0, 3).join(" ")}` } : null;
  },
  dialogs(s) { return /[^.\w](alert|confirm|prompt)\(/.test(s.replace(/\/\/.*$/gm, "")) ? "a native dialog" : null; },
};
let bad = 0, known = 0;
for (const f of files) { const s = fs.readFileSync(path.join(R, f), "utf8");
  for (const [k, fn] of Object.entries(checks)) { if ((ALLOW[f] || []).includes(k)) continue; let r = fn(s, f.replace(/\\/g, "/")); if (!r) continue; if (typeof r === "string") r = { n: 1, msg: r };
    const base = (BASELINE[f] || {})[k] || 0;
    if (r.n <= base) { known++; if (process.argv.includes("--list")) console.log(`(known) ${k}: ${f}: ${r.msg}`); continue; }
    console.log(`${k.toUpperCase()}: ${f}: ${r.msg}${base ? ` (was ${base})` : ""}`); bad++; } }
if (known) console.log(`${known} known older problem(s) held by the ratchet (--list shows them)`);
console.log(bad ? `${bad} problem(s) in ${files.length} pages (PREFERENCES.md)` : `ok: ${files.length} pages follow PREFERENCES.md's checks`);
process.exit(bad ? 1 : 0);
