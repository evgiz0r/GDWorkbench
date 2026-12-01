// node tools/needstudy.js [type ...] [--seeds 4] [--tiers normal,hard] [--cols 60] [--out local/needstudy]
//   Which section generators make pieces the post-build fixers would have to patch (tools/needs.js ofCheck: dead ends,
//   unplanned landings, spikes on nothing, confusing drops, no flat ground before an inner portal), per type and tier.
//   Each piece is generated, checked alone (tools/layoutcheck.js) and its findings counted. Streams one line per piece to
//   <out>/results.jsonl and the running summary to <out>/summary.txt (peek any time); run it before and after a generator
//   change. Evgeni 2026-12-01: "generating something good ... without just generating tons and throwing".
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path");
const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), N = require("./needs.js");
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const types = a.filter((x, i) => !x.startsWith("--") && !(i > 0 && a[i - 1].startsWith("--"))), keys = types.length ? types : SG.KEYS.filter(k => k !== "dual" && k !== "entrance");
const seeds = +(opt("--seeds") || 4), tiers = (opt("--tiers") || "normal,hard").split(","), cols = +(opt("--cols") || 60);
const out = path.resolve(opt("--out") || path.join(process.env.GDLM_LIVE_ROOT || process.cwd(), "local", "needstudy")); fs.mkdirSync(out, { recursive: true });
const fr = path.join(out, "results.jsonl"); fs.writeFileSync(fr, "");
const sum = {}, total = keys.length * seeds * tiers.length; let done = 0;
const writeSum = () => { const lines = [`done ${done} / ${total}`, "type            tier     pieces  solve  with-need  " + N.KINDS.filter(k => !/lastclick|slides/.test(k)).join(" ")];
  for (const [k, s] of Object.entries(sum)) lines.push(`${k.split("|")[0].padEnd(15)} ${k.split("|")[1].padEnd(8)} ${String(s.n).padStart(6)} ${String(s.ok).padStart(6)} ${String(s.need).padStart(10)}  ` + N.KINDS.filter(x => !/lastclick|slides/.test(x)).map(x => String(s.k[x] || 0).padStart(x.length)).join(" "));
  fs.writeFileSync(path.join(out, "summary.txt"), lines.join("\n") + "\n"); return lines; };
for (const t of keys) for (const tier of tiers) for (let sd = 1; sd <= seeds; sd++) {
  const key = t + "|" + tier, s = sum[key] = sum[key] || { n: 0, ok: 0, need: 0, k: {} }; let row = { type: t, tier, seed: sd };
  try { const z = SG.make(t, { seed: sd, cols, tier }); if (!z) row.why = "no piece"; else { z.key = z.key || t; const c = LC.check(z); row.ok = !!c.ok;
      if (c.ok) { const r = N.ofCheck(c, z); row.n = r.n; row.total = r.total; row.list = r.list.map(q => ({ kind: q.kind, col: q.x == null ? null : +(q.x / 30 - c.x0).toFixed(1), why: q.why })); } else row.why = c.why; } }
  catch (e) { row.why = "error: " + e.message; }
  s.n++; if (row.ok) s.ok++; if (row.total) { s.need++; for (const [k, v] of Object.entries(row.n)) s.k[k] = (s.k[k] || 0) + v; }
  done++; fs.appendFileSync(fr, JSON.stringify(row) + "\n"); writeSum();
}
console.log(writeSum().join("\n") + "\n-> " + path.relative(process.cwd(), out));
