// node tools/flyslides.js [type ...] [--tiers hard,insane] [--seeds 4] [--cols 100] [--out local/flyslides]
//   -> LAZY SLIDES LEFT IN EACH FLYING GENERATOR'S PIECES (g135, 2026-12-13): each piece made as sectiongen.make gives it (its
//   own closeSlides included), then its planned presses replayed and held / let go for good from every input
//   (sectiongen.slidesOfPlan, tools/slides.js); a slide that lives through 3+ planned presses is a secret way. Per piece: the
//   slides and the presses they skip. Streams one line a piece to <out>/results.jsonl and the running summary to
//   <out>/summary.txt (peek any time). Default types: the ship menu typebuild uses (smoothship, my-mwz1s7po, fly).
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
const types = a.filter((x, i) => !x.startsWith("--") && !(i > 0 && a[i - 1].startsWith("--")));
const quiet = f => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
function piece(SG, type, tier, seed, cols) { const t0 = Date.now(); let r;
  try { r = quiet(() => SG.make(type, { cols, seed, tier })); } catch (e) { return { type, tier, seed, err: String(e.message).slice(0, 100) }; }
  if (!r || !r.map) return { type, tier, seed, err: "no piece" };
  const sl = r.planOk ? quiet(() => SG.slidesOfPlan(r)) : null, big = (sl || []).filter(q => q.skipped >= 3);
  return { type, tier, seed, planOk: !!r.planOk, presses: (r.presses || []).length, slides: big.length, skipped: big.reduce((x, q) => x + q.skipped, 0), closed: r.slidesClosed || 0,
    kinds: big.map(q => q.kind || q.how || "?"), ms: Date.now() - t0 }; }
function summary(rows) { const by = {}; for (const q of rows) { const k = q.type + " " + q.tier; const b = by[k] = by[k] || { n: 0, ok: 0, withSlide: 0, skipped: 0 };
    b.n++; if (q.planOk) b.ok++; if (q.slides) b.withSlide++; b.skipped += q.skipped || 0; }
  return Object.entries(by).map(([k, b]) => `${k.padEnd(24)} pieces ${b.n}  plan ok ${b.ok}  with a slide ${b.withSlide}  presses skipped ${b.skipped}`); }
module.exports = { piece, summary };
if (require.main === module) {
  const SG = require("./sectiongen.js"), T = types.length ? types : ["smoothship", "my-mwz1s7po", "fly"], tiers = opt("tiers", "hard,insane").split(","), N = +opt("seeds", 4), cols = +opt("cols", 100);
  const OUT = path.resolve(opt("out", path.join(__dirname, "..", "local", "flyslides"))); fs.mkdirSync(OUT, { recursive: true });
  const RES = path.join(OUT, "results.jsonl"), SUM = path.join(OUT, "summary.txt"), rows = [], total = T.length * tiers.length * N;
  for (const tier of tiers) for (const type of T) for (let s = 1; s <= N; s++) { const q = piece(SG, type, tier, 100 + s * 7, cols); rows.push(q);
    fs.appendFileSync(RES, JSON.stringify(q) + "\n"); fs.writeFileSync(SUM, `done ${rows.length} / ${total}\n` + summary(rows).join("\n") + "\n");
    console.log(`${type} ${tier} seed ${q.seed}: ${q.err || `${q.slides} slide(s), ${q.skipped} presses skipped (closed ${q.closed})`}`); }
  console.log(summary(rows).join("\n")); }
