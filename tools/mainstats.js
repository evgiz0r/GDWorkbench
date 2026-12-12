// node tools/mainstats.js [n ...] [--out knowledge/mains/quirks.jsonl] [--no-skippress]   (PC: RobTop's levels stay local)
//   The 22 main levels' stats and quirks in one row each (Evgeni 2026-12-12: "tell me the stats of the 22 after we finish.
//   lets see if we have bugs/optimizations and see any of our quirks as well, if they still exist"; done = human-like routes
//   with quirks near zero, not only clears). Per level, on the viewer's human route (local/official_NN.json):
//     clear, solveCpu (the newest full solve in knowledge/measurements.jsonl, measure "solved", how "sweep"), presses,
//     v2 (knowledge/mains/hard.json, tools/mainhard.js), tightestMs (knowledge/mains/moments.json hardest jump, mainmoments.js),
//     quirks: everything tools/mainquirks.js counts (hold, tight, tiny / double, jitter, offPattern, orbs at the edge, empty
//     jumps, ride, busyship, longhold) + skippress (tools/skippress.js: SKIP / SKIP2 presses that can be left out) + portals
//     (tools/skips.js: portals the route never touches) + momentQuirk (the quirk line mainmoments.js wrote for the busiest
//     stretch). Card flags: tools/cardcheck.js (run on its own: it reads the committed cards).
//   Numbers only, no level data: each row goes to --out the moment it is done (peekable), with a summary line in
//   local/mains/mainstats.summary.txt. Read-only. Heavy (skippress replays the route once per press): claims a slot.
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const tag = n => String(n).padStart(2, "0");
const readJ = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch (e) { return null; } };

function solveRow(n) {
  let best = null;
  try { for (const l of fs.readFileSync(path.join(ROOT, "knowledge", "measurements.jsonl"), "utf8").split(/\r?\n/)) {
    if (!l.includes(`"official:${n}"`) || !l.includes('"solved"')) continue;
    let r; try { r = JSON.parse(l); } catch (e) { continue; }
    if (r.level !== `official:${n}` || r.measure !== "solved" || !r.detail || r.detail.how !== "sweep") continue;
    if (!best || r.at > best.at) best = r; } } catch (e) {}
  return best ? { cleared: !!best.value, cpu: best.detail.cpu, secs: best.detail.secs, at: best.at, physics: best.stamps && best.stamps.physics } : null;
}

function stats(n, o = {}) {
  const Q = require("./mainquirks.js").quirks(n);
  const hard = readJ("knowledge/mains/hard.json"), mom = readJ("knowledge/mains/moments.json");
  const H = hard && hard.levels && (hard.levels[n] || hard.levels[String(n)]), M = mom && mom.levels && (mom.levels[n] || mom.levels[String(n)]);
  const doc = readJ(`local/official_${tag(n)}.json`), ev = (doc && doc.solution && doc.solution.events) || [];
  const row = { n, name: Q.name, face: Q.face, clear: !Q.notClear && !Q.none && !Q.error, solve: solveRow(n),
    presses: ev.filter(e => e.type === "press").length, v2: H ? H.score : null, stars: H ? H.stars : null,
    tightestMs: M && M.hardest ? M.hardest.ms : null, momentQuirk: M && M.intense && M.intense.quirk || null };
  if (!row.clear) { row.notClear = Q.notClear || Q.none || Q.error; return row; }
  row.q = { hold: Q.hold, tight: Q.tight.length, tiny: Q.tiny.filter(x => x.kind === "tiny").length, double: Q.tiny.filter(x => x.kind === "double").length,
    jitter: Q.jitter, offPattern: Q.offPattern.reduce((m, x) => m + x.off, 0), edgeOrbs: Q.orbs.length, empty: Q.empty.length,
    ride: Q.ride.length, busyship: (Q.busyship || []).length, longhold: (Q.longhold || []).length };
  row.where = { tight: Q.tight, tiny: Q.tiny, orbs: Q.orbs.map(x => ({ kind: x.kind, block: x.block, mode: x.mode })), empty: Q.empty, longhold: Q.longhold, ride: Q.ride, busyship: Q.busyship, holdRuns: Q.holdRuns };
  // portals the route never touches (tools/skips.js; real skips only)
  try { const S = require("./skips.js"), r = S.official(n); row.q.portalSkips = r ? S.realSkips(r).length : null;
    if (r) row.where.portalSkips = S.realSkips(r).map(x => ({ name: x.name, block: x.block })); } catch (e) { row.q.portalSkips = null; row.errors = (row.errors || []).concat("skips: " + e.message.split("\n")[0]); }
  // presses that can be left out (tools/skippress.js)
  if (!o.noSkippress) {
    try { const ds = require("./difficulty_solve.js"), t0 = Date.now();
      const r = require("./skippress.js").skips(ds.levelText(n), ev);
      const sk = r.list.filter(x => x.kind === "SKIP" || x.kind === "SKIP2");
      row.q.skippress = sk.length; row.where.skippress = sk.map(x => ({ kind: x.kind, t: x.t, block: +(x.x / 30).toFixed(1), mode: x.mode }));
      row.skippressSecs = Math.round((Date.now() - t0) / 1000);
    } catch (e) { row.q.skippress = null; row.errors = (row.errors || []).concat("skippress: " + e.message.split("\n")[0]); }
  }
  row.total = Object.values(row.q).reduce((m, v) => m + (v || 0), 0);
  return row;
}

if (require.main === module) {
  const a = process.argv.slice(2), oi = a.indexOf("--out");
  const out = path.resolve(ROOT, oi >= 0 ? a.splice(oi, 2)[1] : "knowledge/mains/quirks.jsonl");
  const noSkippress = a.includes("--no-skippress"), ns = a.filter(x => /^\d+$/.test(x)).map(Number);
  const list = ns.length ? ns : Array.from({ length: 22 }, (_, i) => i + 1);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, "");
  const sumF = path.join(ROOT, "local", "mains", "mainstats.summary.txt");
  let zero = 0, clear = 0, done = 0;
  for (const n of list) {
    const t0 = Date.now(); let row;
    try { row = stats(n, { noSkippress }); } catch (e) { row = { n, error: String(e.message).split("\n")[0] }; }
    row.secs = Math.round((Date.now() - t0) / 1000); row.at = new Date().toISOString(); done++;
    if (row.clear) clear++; if (row.clear && row.total === 0) zero++;
    fs.appendFileSync(out, JSON.stringify(row) + "\n");
    const q = row.q ? Object.entries(row.q).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(", ") || "none" : (row.notClear || row.error);
    console.log(`${String(n).padStart(2)} ${String(row.name || "").padEnd(24)} ${row.clear ? "clear" : "NOT CLEAR"}  cpu ${row.solve ? row.solve.cpu + " s" : "-"}  presses ${row.presses ?? "-"}  v2 ${row.v2 ?? "-"}  tightest ${row.tightestMs ?? "-"} ms  quirks ${row.total ?? "-"}: ${q}  (${row.secs} s)`);
    fs.writeFileSync(sumF, `${done} / ${list.length} done: ${clear} clear, ${zero} with 0 quirks\n`);
  }
  console.log(`${clear} / ${list.length} clear, ${zero} with 0 quirks`);
}
module.exports = { stats };
