// node tools/probeagree.js [--dir <attempts folder>] [--last N] [--level <name part>] [--out f.jsonl]
//   Every probe-mod attempt played from the level start, replayed in today's sim with the attempt's own presses: does
//   the sim end where the game did (cleared / died on the same step, within 2)? One line per attempt to --out (default
//   local/probeagree/<GDLM_* env or "base">.jsonl) as it finishes, a running summary, and the totals at the end.
//   Run it twice around a physics change (an env switch such as GDLM_HOLDDEAD=0 vs default) and compare the files:
//   node tools/probeagree.js --cmp a.jsonl b.jsonl   lists the attempts whose agreement changed.
//   A death 2 steps off still agrees but is flagged ("near", "!! N die 2 steps off"); --strict counts it as a mismatch.
//   Only attempts that pass through a ball / spider / swing / ufo stretch by default (where a press-state rule bites); --all = every one.
//   Built 2026-12-03 for the dead-hold rule (PHYSICS.md "A dead hold"): one physics change checked on every real log.
const fs = require("fs"), path = require("path");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
if (a[0] === "--cmp") {
  const rd = f => new Map(fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map(l => JSON.parse(l)).map(r => [r.file, r]));
  const A = rd(a[1]), B = rd(a[2]); let better = 0, worse = 0;
  for (const [k, r] of A) { const q = B.get(k); if (!q || q.agree === r.agree) continue;
    if (q.agree) better++; else worse++;
    console.log(`${q.agree ? "FIXED" : "BROKE"}  ${r.level}  game ${r.game}  A: ${r.sim}  B: ${q.sim}  ${k}`); }
  console.log(`${better} attempts agree only in B, ${worse} only in A`); process.exit(0);
}
if (require.main === module) require("./heavy.js").claim();
const probe = require("./probe.js"), { GD } = require("./io.js"), { levelOf } = require("./shoot.js");
const dir = opt("--dir", probe.defaultDir()), last = +opt("--last", 0), filt = opt("--level", null);
const tag = Object.keys(process.env).filter(k => k.startsWith("GDLM_") && !/HEAVY|LOCK|PIN/.test(k)).sort().map(k => k + "=" + process.env[k]).join(",") || "base";
const out = opt("--out", path.join(process.cwd(), "local", "probeagree", tag.replace(/[^\w=,.-]/g, "_") + ".jsonl"));
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, "");
let fl = probe.files(dir); if (last) fl = fl.slice(-last);
let CBN = null;
function communityByName() {   // record name -> level string, for every local/community/*.gdlvl
  if (CBN) return CBN; CBN = {}; const dir = path.join(process.cwd(), "local", "community"); const { readGdlvl } = require("./io.js");
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".gdlvl")) : []) { try { const r = readGdlvl(path.join(dir, f)); const n = (r.name || (r.record && r.record.k2) || "").trim(); if (n && !CBN[n]) CBN[n] = r.levelStr; } catch (e) { } }
  return CBN;
}
const cache = new Map(), STRICT = a.includes("--strict"); let n = 0, agree = 0, skip = 0, nearN = 0;
for (const f of fl) {
  let r; try { r = probe.read(f); } catch (e) { skip++; continue; }
  const st = r.start || {};
  if (!st.level || (st.practice && st.lt > 0) || st.dual || st.platformer || !r.end || (filt && !st.level.includes(filt))) { skip++; continue; }
  if (!a.includes("--all") && !r.ticks.some(t => /ball|spider|swing|ufo/.test(t.p[3]))) { skip++; continue; }
  let w = cache.get(st.level);
  if (w === undefined) { let str = null;
    try { str = levelOf(probe.whatOf(st.level)).levelStr; } catch (e) { }
    // a community level played from its file (probe.js play file:local/community/<id>.gdlvl names it "GDLM <name>")
    if (!str) { const c = communityByName()[st.level.replace(/^GDLM /, "").trim()]; if (c) str = c; }
    w = str ? (() => { const lv = GD.parseLevel(str); return GD.makeWorld(lv.objects, lv.header); })() : null; cache.set(st.level, w);
    // keep only the last few worlds: each holds its run cache, and all of them ran the heap out at ~290 attempts (2026-12-12)
    while (cache.size > 4) cache.delete(cache.keys().next().value); }
  if (!w) { skip++; continue; }
  const ev = r.btn.filter(b => b.button === 1 && b.p1).map(b => ({ tick: b.n, type: b.down ? "press" : "release" }));
  const run = GD.run(w, ev), simSteps = run.path.length - 1, gSteps = r.ticks.length;
  const gameOk = r.end.result === "complete", simOk = !!run.done;
  // within 2 steps counts as agreeing (the old rule, kept so runs compare); a death 2 steps off is still flagged ("near"):
  // GLUNGUS run 7 (2026-12-17) died 2 ticks before the sim on a saw, and the solver's route slipped through that gap.
  // --strict counts those as mismatches
  const off = !gameOk && !simOk ? simSteps - gSteps : 0, near = gameOk === simOk && Math.abs(off) === 2;
  const ok = gameOk === simOk && (gameOk || Math.abs(off) <= (STRICT ? 1 : 2));
  n++; if (ok) agree++; if (near) nearN++;
  fs.appendFileSync(out, JSON.stringify({ file: path.basename(f), level: st.level, game: gameOk ? "clear" : "dies " + gSteps, sim: simOk ? "clear" : "dies " + simSteps + " " + run.why, agree: ok, ...(off ? { off } : {}), ...(near ? { near: true } : {}) }) + "\n");
  if (n % 20 === 0) console.log(`${n} attempts, ${agree} agree (${skip} skipped) ...`);
}
console.log(`${n} attempts from the start, ${agree} end where the game did (${skip} skipped: practice, dual, no level) -> ${out}`);
if (nearN) console.log(`!! ${nearN} die 2 steps off the game (${STRICT ? "counted as mismatches" : "counted as agreeing; --strict to count them out"}): "near": true in ${out}`);
