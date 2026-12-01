#!/usr/bin/env node
// Usage: node tools/genstats.js [--write] [--since <ISO>]   -- per typebuild build in the reject log: how many seeds each section
// tried, the share thrown (every seed but the one kept; fails apart), the top reasons, and minutes per section (first to last
// seed row of the section). Evgeni 2026-12-01: "did that bug elimination speed up or reduce the number we throw?" -- every
// generator fix gets a before / after row: --write puts the table in GENERATOR_ISSUES.md between its STATS marks, with the
// generator commits that landed between builds, so a fix's effect reads off the rows around it.
// Reads knowledge/genissues/rejects.jsonl (tools/genreject.js record; typebuild writes one row per seed it scores).
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), LOG = path.join(ROOT, "knowledge", "genissues", "rejects.jsonl"), MD = path.join(ROOT, "GENERATOR_ISSUES.md");
const termName = t => String(t).split("=")[0];
function builds(rows) {   // a build = one level's rows with no gap over 20 min
  const out = [], by = {}; for (const r of rows.filter(r => r.kind === "seed").sort((a, b) => a.at < b.at ? -1 : 1)) {
    const k = r.level || "?", b = by[k];
    if (!b || Date.parse(r.at) - Date.parse(b.t1) > 20 * 60e3) { by[k] = { level: k, t0: r.at, t1: r.at, rows: [] }; out.push(by[k]); }
    by[k].rows.push(r); by[k].t1 = r.at; }
  return out;
}
function stats(b) {
  const secs = {}; for (const r of b.rows) (secs[r.sec] = secs[r.sec] || []).push(r);
  const S = Object.values(secs), seeds = b.rows.length, kept = S.length, fails = b.rows.filter(r => r.ok === false).length, terms = {};
  for (const r of b.rows) for (const t of r.terms || []) { const n = termName(t); terms[n] = (terms[n] || 0) + 1; }
  const mins = S.map(a => (Date.parse(a[a.length - 1].at) - Date.parse(a[0].at)) / 60e3);
  return { level: b.level, t0: b.t0, t1: b.t1, sections: kept, seeds, triesPerSec: +(seeds / kept).toFixed(1), thrown: +((seeds - kept) / seeds).toFixed(2),
    failShare: +(fails / seeds).toFixed(2), minPerSec: +(mins.reduce((a, b) => a + b, 0) / kept).toFixed(1),
    top: Object.entries(terms).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, c]) => `${n} ${Math.round(100 * c / seeds)}%`) };
}
function commitsBetween(a, b) { try { return execSync(`git log --format=%h\\ %s --since="${a}" --until="${b}" -- tools/sectiongen.js tools/typebuild.js`, { cwd: ROOT, windowsHide: true }).toString().trim().split("\n").filter(Boolean).map(l => l.slice(0, 70)); } catch (e) { return []; } }
function table(list) {
  const L = ["| build | start (UTC) | sections | seeds / section | thrown | fail (no plan) | min / section | top reasons (share of seeds) |", "|---|---|---|---|---|---|---|---|"];
  for (let i = 0; i < list.length; i++) { const s = list[i];
    if (i) for (const c of commitsBetween(list[i - 1].t0, s.t0)) L.push(`| *fix landed: ${c.replace(/\|/g, "/")}* | | | | | | | |`);
    L.push(`| ${s.level} | ${s.t0.slice(5, 16).replace("T", " ")} | ${s.sections} | ${s.triesPerSec} | ${Math.round(s.thrown * 100)}% | ${Math.round(s.failShare * 100)}% | ${s.minPerSec} | ${s.top.join(", ")} |`); }
  return L.join("\n");
}
module.exports = { builds, stats, table };
if (require.main === module) {
  const a = process.argv.slice(2), since = a.includes("--since") ? a[a.indexOf("--since") + 1] : null;
  const rows = fs.readFileSync(LOG, "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean).filter(r => !since || r.at >= since);
  const list = builds(rows).map(stats).filter(s => s.seeds >= 10), t = table(list);
  console.log(t);
  if (a.includes("--write")) { let md = fs.readFileSync(MD, "utf8"); const blk = `<!-- STATS -->\n${t}\n<!-- /STATS -->`;
    md = md.includes("<!-- STATS -->") ? md.replace(/<!-- STATS -->[\s\S]*?<!-- \/STATS -->/, blk) : md.replace("## Evgeni's rating per section type", "## Each fix: seeds thrown and time, before / after\n\nOne row per typebuild build from the reject log (`node tools/genstats.js --write`), with the generator commits that landed\nbetween builds in italics: a fix's effect is the rows before vs after it. Thrown = every seed scored but the kept one;\nfail = seeds whose plan died. Minutes per section from the log's timestamps (other jobs on the PC count in it).\n\n" + blk + "\n\n## Evgeni's rating per section type");
    fs.writeFileSync(MD, md); console.log("written to GENERATOR_ISSUES.md"); }
}
