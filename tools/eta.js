// How long a new level takes to build, stage by stage, from measured builds only (Evgeni 2026-12-01: "whenever the user asks
// for a task or a level ... lets also say how long the process will take, after suggesting the music breakdowns, the
// gamemodes, difficulty, style"). DESIGN_RULES.md playbook step 2b; INTAKE.md "How long it takes".
//   node tools/eta.js --secs 46 [--sections 4] [--modes cube,ship,ball,wave] [--warm] [--section: one section rebuilt, typebuild --section] [--look section|chunk] [--json]
//   node tools/eta.js intake <key>        the estimate for an intake record (its length, his cuts, the look he picked)
//   require("./eta.js").estimate({ secs, sections, modes, cold, look }, rows) -> { stages: [{ id, name, secs, lo, hi, basis }], secs, lo, hi }
// Measurements: knowledge/timings/builds.jsonl (committed, merge=union): one row per typebuild --run (typebuild writes it at the
// end of every run: its stage times, length, sections with their modes, cold or warm), plus rows taken from PERF.md / CLAUDE.md
// (`source` names where). A stage's estimate = its nearest measured builds by length (up to 3, cold or warm as asked), each
// scaled by length, the median; lo / hi = their spread. No row for a stage -> "not measured", never a guess.
// Runs in node and in the browser (the intake page inlines it): no requires outside node.
(function (root) {
  const STAGES = [
    { id: "preview", name: "pictures to choose from (looks, palettes)", fixed: true },
    { id: "layout", name: "layout: sections generated + checked, joined" },
    { id: "make", name: "solve + deco pass (make.js)" },
    { id: "fixes", name: "fix passes + make again (slides, last clicks, dead ends)" },
    { id: "checks", name: "checks + pictures (judge, secret ways, view, deco sheets)" },
    { id: "chunkdeco", name: "dress in the picked look (decochunk)", only: c => c.look === "chunk" },
  ];
  const fmt = s => s == null ? "not measured" : s < 90 ? Math.round(s) + " s" : s < 5400 ? Math.round(s / 60) + " min" : (s / 3600).toFixed(1) + " h";
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : null; };
  // per mode: a section's layout time over the median section (from typebuild rows that logged each section's mode and time)
  function modeFactor(modes, rows, cold) {
    const by = {}, all = [];
    for (const r of rows) if (r.secTimes && !!r.cold === !!cold) for (const q of r.secTimes) { (by[q.mode] = by[q.mode] || []).push(q.ms); all.push(q.ms); }
    const m0 = med(all); if (!modes || !modes.length || !m0) return null;
    const f = modes.map(m => (by[m] || []).length >= 2 ? med(by[m]) / m0 : null);
    if (f.some(x => x == null)) return null;
    return { f: f.reduce((a, b) => a + b, 0) / f.length, n: all.length };
  }
  function stage(st, c, rows) {
    const cold = c.cold !== false, have = rows.filter(r => r.stages && r.stages[st.id] != null);
    let pool = have.filter(r => st.fixed || !!(r.cold !== false) === cold);
    if (!pool.length) return { secs: null, basis: "not measured" + (have.length ? ` (${cold ? "cold" : "warm"}; only ${cold ? "warm" : "cold"} runs)` : "") };
    if (st.fixed || !c.secs) { const v = pool.map(r => r.stages[st.id]); return { secs: med(v), lo: Math.min(...v), hi: Math.max(...v), basis: pool.slice(-3).map(r => `${r.label || r.brief}: ${fmt(r.stages[st.id])}`).join("; ") }; }
    // the nearest builds by length, and only those within 2x of the nearest one's distance (a 46 s build says little of a 195 s one)
    const d = r => Math.abs(Math.log(r.levelSecs / c.secs));
    pool = pool.filter(r => r.levelSecs).sort((a, b) => d(a) - d(b)); pool = pool.filter(r => d(r) <= d(pool[0]) + Math.LN2).slice(0, 3);
    const v = pool.map(r => r.stages[st.id] * c.secs / r.levelSecs);
    return { secs: med(v), lo: Math.min(...v), hi: Math.max(...v),
      basis: pool.map(r => `${r.label || r.brief} (${Math.round(r.levelSecs)} s level): ${fmt(r.stages[st.id])}`).join("; ") + (pool.length && Math.abs(pool[0].levelSecs - c.secs) > 5 ? ", scaled by length" : "") };
  }
  function estimate(c, rows) {
    c = Object.assign({ cold: true }, c || {}); rows = rows || [];
    // a one-section rebuild (typebuild --section, row.only) is its own kind of build: never mixed into a whole level's estimate
    if (c.section) c.cold = false; rows = rows.filter(r => !!(r.only && r.only.length) === !!c.section);
    const out = [];
    for (const st of STAGES) { if (st.only && !st.only(c)) continue; if (st.id === "preview" && c.preview === false) continue;
      const e = Object.assign({ id: st.id, name: st.name }, stage(st, c, rows));
      if (st.id === "layout" && e.secs != null) { const mf = modeFactor(c.modes, rows, c.cold !== false);
        if (mf) { e.secs *= mf.f; e.lo *= mf.f; e.hi *= mf.f; e.basis += `; x${mf.f.toFixed(2)} for these modes (${mf.n} measured sections)`; }
        else if (c.modes && c.modes.length) e.basis += "; modes not measured apart yet"; }
      out.push(e); }
    const known = out.filter(e => e.secs != null), sum = k => known.reduce((a, e) => a + (e[k] != null ? e[k] : e.secs), 0);
    return { stages: out, secs: sum("secs"), lo: sum("lo"), hi: sum("hi"), missing: out.filter(e => e.secs == null).map(e => e.id), fmt };
  }
  function text(E) {
    return E.stages.map(e => `  ${e.name}: ${fmt(e.secs)}${e.secs != null && e.hi > e.lo * 1.2 ? ` (${fmt(e.lo)}-${fmt(e.hi)})` : ""}  [${e.basis}]`).join("\n") +
      `\n  whole: about ${fmt(E.secs)}${E.hi > E.lo * 1.2 ? ` (${fmt(E.lo)}-${fmt(E.hi)})` : ""}${E.missing.length ? ` + ${E.missing.join(", ")} not measured` : ""}; the heavy-job queue's wait comes on top`;
  }
  const api = { STAGES, estimate, text, fmt };
  if (typeof module === "object" && module.exports) module.exports = api; else root.ETA = api;
})(typeof window !== "undefined" ? window : this);

if (typeof require === "function" && typeof module === "object" && require.main === module) {
  const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), E = module.exports;
  const FILE = path.join(ROOT, "knowledge", "timings", "builds.jsonl");
  const rows = fs.existsSync(FILE) ? fs.readFileSync(FILE, "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean) : [];
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  let c;
  if (a[0] === "intake") c = require("./intake.js").choices(require("./intake.js").load(a[1]));
  else c = { secs: +opt("--secs") || null, sections: +opt("--sections") || null, modes: opt("--modes") ? opt("--modes").split(",") : null, cold: !a.includes("--warm"), section: a.includes("--section"), look: opt("--look") || null, preview: !a.includes("--no-preview") };
  const r = E.estimate(c, rows);
  if (a.includes("--json")) console.log(JSON.stringify(r, null, 1));
  else console.log(`${c.secs || "?"} s level, ${c.sections || "?"} sections${c.modes ? " (" + c.modes.join(", ") + ")" : ""}, ${c.section ? "one section rebuilt" : c.cold ? "cold" : "warm"}${c.look ? ", look " + c.look : ""} (${rows.length} measured builds):\n` + E.text(r));
}
