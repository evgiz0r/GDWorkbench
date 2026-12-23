#!/usr/bin/env node
// node tools/specjson.js <specs/x.json | specs/x.hand.json> ...  -- write a big spec or its hand edits the way git holds them:
// one object (or one hand entry) a line. The full Hellgate's spec is 2.8 MB so, 4.9 MB with every number on its own line, and a
// change of one block stays one line in the diff. text(spec), hand(list), write(file, spec): what every tool that edits a spec writes with.
"use strict";
const fs = require("fs");
const MARK = "@@objects@@";
function text(spec) {
  if (!Array.isArray(spec.objects)) return JSON.stringify(spec, null, 1);
  const rows = spec.objects.map(o => "  " + JSON.stringify(o)).join(",\n");
  return JSON.stringify(Object.assign({}, spec, { objects: MARK }), null, 1).replace(`"${MARK}"`, () => rows ? `[\n${rows}\n ]` : "[]");
}
const hand = list => `[\n${list.map(e => " " + JSON.stringify(e)).join(",\n")}\n]\n`;
// write(file, spec): every tool that changes a built level's spec writes it here, so one section made again is a small diff
// (2026-12-23: one swapsection.js on the full Hellgate was 46,770 changed lines, the whole file in another format)
const write = (file, spec) => fs.writeFileSync(file, text(spec) + "\n");
module.exports = { text, hand, write };
if (require.main === module) for (const f of process.argv.slice(2)) {
  const old = fs.readFileSync(f, "utf8"), v = JSON.parse(old), s = Array.isArray(v) ? hand(v) : text(v) + "\n";
  if (JSON.stringify(JSON.parse(s)) !== JSON.stringify(v)) { console.log(`${f}: would change, left alone`); process.exitCode = 1; continue; }
  fs.writeFileSync(f, s); console.log(`${f}: ${(old.length / 1e6).toFixed(2)} -> ${(s.length / 1e6).toFixed(2)} MB`);
}
