// node tools/assume.js list [area | status] | next [N] | check
//   The assumption ledger (knowledge/assumptions.json, VALIDATION.md): every thing our sim / viewer / generators / deco take as
//   true about GD, with its status, its evidence and the test that checks it against the real game.
//     list   the rows, grouped by status (filter by an area or a status)
//     next   what to check in GD next: differs > open > partial, weighted by the row's priority and by how many of our
//            release / levels/ objects the claim is about (ids) -- the rows a lab or a probe run should take first
//     check  the ledger is sound: fields, statuses, kinds, evidence files and test tools exist (tests/assume.js runs it)
//   Light, no GD, no heavy slot. Built 2026-12-18 (thread "Validate levels against real GD").
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), FILE = path.join(ROOT, "knowledge/assumptions.json");
const STATUS = ["differs", "open", "partial", "known-gap", "confirmed", "taste"];
const KINDS = ["lab", "probeagree", "visualmatch", "camprobe", "intent", "taste", "check"];
const AREAS = ["physics", "trigger", "camera", "render", "deco", "perf", "taste"];
const load = () => JSON.parse(fs.readFileSync(FILE, "utf8"));

function check(d = load()) {
  const errs = [], seen = new Set();
  for (const r of d.rows) {
    const at = r.id || JSON.stringify(r).slice(0, 40);
    for (const k of ["id", "area", "claim", "status", "test"]) if (!r[k]) errs.push(`${at}: no ${k}`);
    if (seen.has(r.id)) errs.push(`${at}: id twice`); seen.add(r.id);
    if (r.status && !STATUS.includes(r.status)) errs.push(`${at}: status ${r.status}`);
    if (r.area && !AREAS.includes(r.area)) errs.push(`${at}: area ${r.area}`);
    if (r.test && !KINDS.includes(r.test.kind)) errs.push(`${at}: test kind ${r.test.kind}`);
    if (r.status === "confirmed" && !r.evidence) errs.push(`${at}: confirmed with no evidence`);
    const ev = [].concat(r.evidence || []).join(" ");
    for (const f of ev.match(/knowledge\/[\w./-]+\.(?:json|jsonl|md)/g) || []) if (!fs.existsSync(path.join(ROOT, f))) errs.push(`${at}: evidence ${f} missing`);
    for (const t of ((r.test && r.test.cmd) || "").match(/tools\/[\w]+\.(?:js|py)/g) || []) if (!fs.existsSync(path.join(ROOT, t))) errs.push(`${at}: tool ${t} missing`);
  }
  return errs;
}

function usage() {   // object ids in the release levels (examples/release): how much of what we ship a claim touches
  const { GD, readGdlvl } = require("./io.js"), n = new Map(), dir = path.join(ROOT, "examples/release");
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".gdlvl"))) {
    try { for (const o of GD.parseLevel(readGdlvl(path.join(dir, f)).levelStr).objects) n.set(o.id, (n.get(o.id) || 0) + 1); } catch (e) {}
  }
  return n;
}

function next(d = load(), N = 10) {
  const W = { differs: 3, open: 2, partial: 1.5 }, u = usage();
  return d.rows.filter(r => W[r.status]).map(r => {
    const objs = (r.ids || []).reduce((s, id) => s + (u.get(id) || 0), 0);
    return { r, objs, score: W[r.status] * (r.priority ? 4 - Math.min(3, r.priority) : 1) * (1 + Math.log10(1 + objs)) };
  }).sort((a, b) => b.score - a.score).slice(0, N);
}

if (require.main === module) {
  const [cmd = "list", arg] = process.argv.slice(2), d = load();
  if (cmd === "check") { const e = check(d); console.log(e.length ? e.join("\n") : `ledger ok: ${d.rows.length} rows`); process.exit(e.length ? 1 : 0); }
  if (cmd === "next") { for (const { r, objs, score } of next(d, +arg || 10))
    console.log(`${score.toFixed(1).padStart(5)}  ${r.status.padEnd(8)} ${r.id.padEnd(22)} ${r.test.kind.padEnd(11)} ${objs ? objs + " objs  " : ""}${r.claim.slice(0, 90)}`); return; }
  if (cmd === "list") {
    for (const st of STATUS) { const rows = d.rows.filter(r => r.status === st && (!arg || r.area === arg || r.status === arg)); if (!rows.length) continue;
      console.log(`\n${st} (${rows.length})`); for (const r of rows) console.log(`  ${r.id.padEnd(22)} ${r.area.padEnd(8)} ${r.claim.slice(0, 100)}`); }
    return;
  }
  console.log(fs.readFileSync(__filename, "utf8").split("\n\"use strict\"")[0]);
}
module.exports = { load, check, next, STATUS, KINDS };
