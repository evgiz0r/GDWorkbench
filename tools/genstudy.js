// node tools/genstudy.js [--cycle N] [--seeds 6] [--cols 50] [--tiers easy,normal,...] [--types a,b] [--extras pads=0.5,orbs=0.6] [--no-window: skip the timing knob] [--summary]
//   The generators' study (Evgeni 2026-11-29: "run some experiments with generations and see if we still have things to
//   improve (ball, spider long movements), no empty spaces, requiered cps/timings for the difficulties (they differ
//   gradually ... a path to add more difficulties), balance between gameplay in generations and difficulty ... later with
//   obs, dashes, gravity portals ... reasoning over bad stats and cycling").
//   Every type x tier x seed: the piece made, its planned presses replayed in real physics (gencheck checkPiece) ->
//   inputs a second, the tightest and the median player window (ms), the longest stretch with no input (s), ball / spider
//   flip sizes (rows), the rows the route spans, and every gencheck flag. Broad first: the seed is the outer loop, so a peek
//   after a few minutes already covers every type and tier.
//   Streams to local/genstudy/c<N>/results.jsonl (one line a piece) and rewrites local/genstudy/c<N>/summary.md as it goes
//   (done / total, per type a row per tier, the "gradual" verdict: does each harder tier ask more inputs a second and give
//   smaller windows, the bad stats ranked). --summary: only rewrite the summary from the results so far. Commit the summary
//   of a finished cycle to knowledge/genstudy/c<N>.md (numbers only).
//   Measured: ~2-4 s a 50-column piece (cloud, 2026-11-29); all 17 types x 6 tiers x 6 seeds ~1 h.
"use strict";
const fs = require("fs"), path = require("path");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const SG = require("./sectiongen.js"), GC = require("./gencheck.js");
const CYCLE = +arg("cycle", 1), SEEDS = +arg("seeds", 6), COLS = +arg("cols", 50);
const TIERS = arg("tiers", "easy,normal,hard,harder,insane,extreme").split(",");
const EXTRAS = arg("extras", null) ? Object.fromEntries(arg("extras").split(",").map(kv => { const [k, v] = kv.split("="); return [k, +v]; })) : null;
const OUT = path.join(__dirname, "..", "local", "genstudy", "c" + CYCLE), RES = path.join(OUT, "results.jsonl"), SUM = path.join(OUT, "summary.md");
const quiet = f => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
const med = a => { const b = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
const FLIPPERS = new Set(["ball", "spider", "cube-ud"]);

function summary(rows, total) {
  const by = {}; for (const r of rows) ((by[r.type] = by[r.type] || {})[r.tier] = by[r.type][r.tier] || []).push(r);
  const L = [`# Generator study, cycle ${CYCLE}${EXTRAS ? " (extras " + JSON.stringify(EXTRAS) + ")" : ""}`, "",
    `${rows.length} / ${total} pieces, ${new Date().toISOString().slice(0, 16)} UTC. Medians per tier: inputs/s, tightest window ms, median window ms, longest empty s, route span rows, (ball / spider) median flip rows and share of flips 6+ rows, share of pieces with any flag.`, ""];
  const bad = [];
  for (const [type, T] of Object.entries(by)) {
    L.push(`## ${type}`, "", "| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |", "|---|---|---|---|---|---|---|---|---|---|---|");
    const seq = [];
    for (const tier of TIERS) { const R = T[tier]; if (!R) continue; const ok = R.filter(r => r.st && r.st.ips != null);
      const fl = ok.flatMap(r => r.st.flips || []), flagged = R.filter(r => r.flags && r.flags.length).length / R.length, cnt = {};
      for (const r of R) for (const f of r.flags || []) cnt[f] = (cnt[f] || 0) + 1;
      const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${v}`).join(", ");
      const m = { ips: med(ok.map(r => r.st.ips)), wmin: med(ok.map(r => r.st.winMin)), wmed: med(ok.map(r => r.st.winMed)), gap: med(ok.map(r => r.st.gapS)), span: med(ok.map(r => r.st.spanRows)), flip: fl.length ? med(fl) : null, big: fl.length ? fl.filter(x => x >= 6).length / fl.length : null };
      seq.push([tier, m]);
      L.push(`| ${tier} | ${R.length} | ${m.ips ?? "-"} | ${m.wmin ?? "-"} | ${m.wmed ?? "-"} | ${m.gap ?? "-"} | ${m.span ?? "-"} | ${m.flip ?? "-"} | ${m.big == null ? "-" : Math.round(m.big * 100) + "%"} | ${Math.round(flagged * 100)}% | ${top} |`);
      if (m.gap != null && m.gap > 2) bad.push([m.gap / 2, `${type} ${tier}: an empty stretch of ${m.gap} s (median)`]);
      if (FLIPPERS.has(type) && m.big != null && m.big < 0.2) bad.push([1 + (0.2 - m.big) * 5, `${type} ${tier}: only ${Math.round(m.big * 100)}% of flips 6+ rows (median flip ${m.flip})`]);
      for (const [k, v] of Object.entries(cnt)) if (v / R.length >= 0.5) bad.push([v / R.length, `${type} ${tier}: ${k} on ${v} of ${R.length}`]); }
    // gradual: each harder tier asks at least as many inputs a second and gives no wider windows (5% slack)
    const steps = []; for (let i = 1; i < seq.length; i++) { const [ta, a] = seq[i - 1], [tb, b] = seq[i];
      if (a.ips != null && b.ips != null && b.ips < a.ips * 0.95) steps.push(`inputs/s falls ${ta} -> ${tb} (${a.ips} -> ${b.ips})`);
      if (a.wmed != null && b.wmed != null && b.wmed > a.wmed * 1.05) steps.push(`median window widens ${ta} -> ${tb} (${a.wmed} -> ${b.wmed} ms)`); }
    const span = seq.length > 1 ? `inputs/s ${seq[0][1].ips} -> ${seq[seq.length - 1][1].ips}, median window ${seq[0][1].wmed} -> ${seq[seq.length - 1][1].wmed} ms` : "";
    // cube / robot falls (Evgeni 2026-11-29): per piece, drops after a jump and walk-offs to a lower floor, in rows
    const fr = []; for (const tier of TIERS) { const R = (T[tier] || []).filter(r => r.st && r.st.falls); if (!R.length) continue;
      const jf = R.flatMap(r => r.st.falls), wf = R.flatMap(r => r.st.walkoffs || []), all = jf.concat(wf).sort((a, b) => a - b), per = k => (k / R.length).toFixed(1);
      fr.push(`| ${tier} | ${per(jf.length)} | ${per(wf.length)} | ${all.length ? med(all) : "-"} | ${all.length ? all[all.length - 1] : "-"} | ${(R.reduce((a, r) => a + r.st.inputs, 0) / R.length).toFixed(1)} |`); }
    if (fr.length) L.push("", "Falls (cube / robot, rows):", "", "| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |", "|---|---|---|---|---|---|", ...fr);
    // extras (--extras): pads / orbs a piece got, per tier
    if (EXTRAS) { const ex = TIERS.filter(t => (T[t] || []).length).map(t => { const R = T[t], k = n => (R.reduce((a, r) => a + ((r.extras || {})[n] || 0), 0) / R.length).toFixed(1);
      return `${t} ${k("pads")}p ${k("orbs")}o`; }); L.push("", "Extras a piece (pads p, orbs o): " + ex.join(", ")); }
    L.push("", steps.length ? `Not gradual: ${steps.join("; ")}. (${span})` : `Gradual over the tiers. (${span})`, "");
    for (const s of steps) bad.push([0.8, `${type}: ${s}`]); }
  L.push("## Bad stats, worst first", "", ...bad.sort((a, b) => b[0] - a[0]).slice(0, 40).map(([, t]) => "- " + t), "");
  return L.join("\n");
}

// the tower climb (tools/towergen.js): 5 floors (3 for 3 of 6 seeds), red pad / orb climbs mixed
const TOWER = (seed, tier) => { const z = require("./towergen.js").gen({ floors: seed % 2 ? 5 : 3, seed, tier }); return z.ok ? z : null; };
const readRows = () => fs.existsSync(RES) ? fs.readFileSync(RES, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
if (require.main === module) {
  const types = arg("types", null) ? arg("types").split(",") : Object.keys(SG.GEN).filter(k => k !== "dual" || true).concat(["tower"]);   // tower: tools/towergen.js (its own generator, presses in ticks)
  const total = types.length * TIERS.length * SEEDS;
  fs.mkdirSync(OUT, { recursive: true });
  if (process.argv.includes("--summary")) { fs.writeFileSync(SUM, summary(readRows(), total)); console.log(SUM); process.exit(0); }
  require("./heavy.js").claim();
  const rows = readRows(), done = new Set(rows.map(r => `${r.type}|${r.tier}|${r.seed}`));   // resumes where it stopped
  let n = 0;
  for (let seed = 1; seed <= SEEDS; seed++) for (const tier of TIERS) for (const type of types) {
    if (done.has(`${type}|${tier}|${seed}`)) continue;
    const t0 = Date.now(), row = { type, tier, seed, cycle: CYCLE };
    try { const z = quiet(() => type === "tower" ? TOWER(seed, tier) : SG.make(type, { cols: COLS, seed, tier, window: !process.argv.includes("--no-window"), ...(EXTRAS ? { extras: EXTRAS } : {}) }));
      const plan = z && (z.presses || z.ticks);
      if (!plan || !plan.length) row.flags = ["noplan"];
      else { z.key = type; const st = {}; const f = quiet(() => GC.checkPiece(z, tier, st)); row.st = st; row.flags = Object.keys(f); }
      if (z && (z.pads || z.orbs)) row.extras = { pads: z.pads || 0, orbs: z.orbs || 0 };
    } catch (e) { row.flags = ["error"]; row.err = String(e.message).slice(0, 120); }
    row.ms = Date.now() - t0; rows.push(row); fs.appendFileSync(RES, JSON.stringify(row) + "\n");
    if (++n % 10 === 0) fs.writeFileSync(SUM, summary(rows, total));
    process.stdout.write(`\r${rows.length}/${total} ${type} ${tier} s${seed} ${row.ms} ms   `); }
  fs.writeFileSync(SUM, summary(rows, total)); console.log("\ndone:", SUM);
}
module.exports = { summary };
