#!/usr/bin/env node
// Usage: node tools/probecmp.js <logA.jsonl> <logB.jsonl> [--from 14400] [--to 15300] [--every 8] [--tol 2]
// Two probe-mod attempt logs of the same level side by side: one line every N ticks with
// tick, x, y (the physics position p[8], p[9]), mode, gravity (ud = upside down), button held
// (from the btn events), for each log; then the first tick where they differ by more than --tol
// units in x or y (searched from tick 0, not only inside the window). Light: no sim, no heavy slot.
"use strict";
const fs = require("fs");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; };
const files = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (files.length !== 2) { console.error("usage: node tools/probecmp.js <logA> <logB> [--from --to --every --tol]"); process.exit(1); }
const from = opt("--from", 14400), to = opt("--to", 15300), every = opt("--every", 8), tol = opt("--tol", 2);

function load(f) {
  const ticks = new Map(); let held = 0; let end = null;
  const heldAt = new Map();
  for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    if (!line) continue;
    let e; try { e = JSON.parse(line); } catch (_) { continue; }
    if (e.t === "btn" && e.button === 1 && e.p1 !== 0) held = e.down ? 1 : 0;
    else if (e.t === "tick") { const p = e.p; ticks.set(e.n, { x: p[8], y: p[9], vy: p[2], mode: p[3], ud: p[4], gnd: p[5], held }); }
    else if (e.t === "end") end = e;
  }
  return { ticks, end, name: f.split(/[\\/]/).pop() };
}
const A = load(files[0]), B = load(files[1]);
const f2 = (v) => (v == null ? "-" : v.toFixed(2));
const cell = (r) => r ? `${f2(r.x).padStart(10)} ${f2(r.y).padStart(8)} ${r.mode.padEnd(6)} ${r.ud ? "ud" : "  "} ${r.held ? "H" : "."}` : "(no tick)".padEnd(33);
console.log(`A = ${A.name} (end: ${A.end ? A.end.result + " at " + A.end.n : "?"})`);
console.log(`B = ${B.name} (end: ${B.end ? B.end.result + " at " + B.end.n : "?"})`);
console.log(`x, y = physics position (p[8], p[9]); ud = upside down; H = button held`);
console.log(`tick  | A: x y mode grav held${" ".repeat(13)}| B: x y mode grav held${" ".repeat(13)}| dx dy (B - A)`);
for (let n = from; n <= to; n += every) {
  const a = A.ticks.get(n), b = B.ticks.get(n);
  const d = a && b ? `${(b.x - a.x).toFixed(2)} ${(b.y - a.y).toFixed(2)}` : "";
  console.log(`${String(n).padStart(5)} | ${cell(a)} | ${cell(b)} | ${d}`);
}
const last = Math.min(Math.max(...A.ticks.keys()), Math.max(...B.ticks.keys()));
let first = null;
for (let n = 0; n <= last; n++) {
  const a = A.ticks.get(n), b = B.ticks.get(n); if (!a || !b) continue;
  if (Math.abs(a.x - b.x) > tol || Math.abs(a.y - b.y) > tol) { first = n; break; }
}
if (first == null) console.log(`\nno tick with |dx| or |dy| > ${tol} up to tick ${last}`);
else {
  console.log(`\nfirst tick with |dx| or |dy| > ${tol}: ${first}`);
  for (let n = Math.max(0, first - 6); n <= first + 6; n++) {
    const a = A.ticks.get(n), b = B.ticks.get(n);
    console.log(`${String(n).padStart(5)} | ${cell(a)} | ${cell(b)} | ${a && b ? (b.x - a.x).toFixed(2) + " " + (b.y - a.y).toFixed(2) : ""}`);
  }
}
