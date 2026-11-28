#!/usr/bin/env node
// usage: node tools/board2_threads.js <threads.json> [--out <doc.json>]
// The work board's rough usage per thread (Evgeni 2026-11-28: "update about usage ... something vague").
// <threads.json> = the project's thread listing ({sessions:[{title, state, created_at, last_activity_at, resolved}]}).
// Writes the db doc threads/now for board2/page.html: open threads with a size light / medium / heavy from how long
// they have run, and relaunch: true when one looks too long. Vague on purpose: threads cannot read real token usage.
const fs = require("fs");
const a = process.argv.slice(2), src = a[0], oi = a.indexOf("--out");
if (!src) { console.error("usage: node tools/board2_threads.js <threads.json> [--out <doc.json>]"); process.exit(1); }
const L = JSON.parse(fs.readFileSync(src, "utf8")), now = Date.now();
const H = 36e5, LIGHT = 6, HEAVY = 24, RELAUNCH = 48;      // hours since the thread started
const rows = (L.sessions || L).filter(s => !s.resolved && s.state !== "done").map(s => {
  const age = (now - Date.parse(s.created_at)) / H, idle = (now - Date.parse(s.last_activity_at)) / H;
  return { title: s.title, state: s.state, age_h: +age.toFixed(1), idle_h: +idle.toFixed(1),
    size: age < LIGHT ? "light" : age < HEAVY ? "medium" : "heavy", relaunch: age >= RELAUNCH && idle < 24 };
}).sort((x, y) => y.age_h - x.age_h);
const doc = { at: new Date(now).toISOString(), rule: `light under ${LIGHT} h, heavy over ${HEAVY} h, relaunch over ${RELAUNCH} h and still active`, rows };
const out = JSON.stringify(doc, null, 1);
if (oi > 0) fs.writeFileSync(a[oi + 1], out); else console.log(out);
