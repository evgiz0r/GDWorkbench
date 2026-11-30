// node tools/localsync.js [--dry]   -- copy our own numbers from local/ into git (Evgeni 2026-11-29: keep what is worth keeping,
//   numbers and findings only): local/timings.jsonl -> knowledge/timings/pc.jsonl, local/sweepgrain/*.json + local/solveperf/*.json
//   -> knowledge/solveperf/, local/stems/results.jsonl -> knowledge/song_notes/stems_results.jsonl, local/stuckhelp/results.jsonl
//   -> knowledge/stuckhelp_results.jsonl, local/mains/history.jsonl -> knowledge/mains/history.jsonl. Every string has the PC's
//   user folder and scratchpad paths taken out. The .jsonl files are merge=union (.gitattributes), so two PCs' rows join.
//   Labs: tools/labsummary.js. Then commit. tools/rebuild_local.js lists each as "in git".
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), L = p => path.join(ROOT, "local", p), K = p => path.join(ROOT, "knowledge", p);
const dry = process.argv.includes("--dry");
const clean = s => s.replace(/[A-Za-z]:[\\/]+Users[\\/]+[^\\/" ]+[\\/]+((AppData[\\/]+Local[\\/]+Temp[\\/]+claude[\\/]+[^\\/" ]+[\\/]+[^\\/" ]+[\\/]+scratchpad)|OneDrive[\\/]+Documents[\\/]+GDLevelMaker)?[\\/]*/g, "")
  .replace(/\/c\/Users\/[^/" ]+\//g, "~/");
const fix = v => typeof v === "string" ? clean(v) : Array.isArray(v) ? v.map(fix) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)])) : v;
const put = (dst, text) => { if (!dry) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, text); } console.log(`${path.relative(ROOT, dst)}: ${text.length} bytes`); };
const jsonl = (src, dst) => { if (!fs.existsSync(src)) return console.log(`no ${path.relative(ROOT, src)}`);
  const rows = fs.readFileSync(src, "utf8").trim().split(/\r?\n/).map(l => { try { return JSON.stringify(fix(JSON.parse(l))); } catch (e) { return null; } }).filter(Boolean);
  // merge=union in git, and keep rows already committed from another PC: the union of both, in time order
  const had = fs.existsSync(dst) ? fs.readFileSync(dst, "utf8").trim().split(/\r?\n/).filter(Boolean) : [];
  const all = [...new Set(had.concat(rows))];
  put(dst, all.join("\n") + "\n"); };
jsonl(L("timings.jsonl"), K("timings/pc.jsonl"));
jsonl(L("stems/results.jsonl"), K("song_notes/stems_results.jsonl"));
jsonl(L("stuckhelp/results.jsonl"), K("stuckhelp_results.jsonl"));
jsonl(L("mains/history.jsonl"), K("mains/history.jsonl"));
for (const [d, pre] of [["sweepgrain", ""], ["solveperf", "solveperf_"]]) { if (!fs.existsSync(L(d))) continue;
  for (const f of fs.readdirSync(L(d)).filter(f => f.endsWith(".json"))) put(K(`solveperf/${pre}${f}`), JSON.stringify(fix(JSON.parse(fs.readFileSync(L(`${d}/${f}`), "utf8")))) + "\n"); }
