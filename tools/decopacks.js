#!/usr/bin/env node
// node tools/decopacks.js [list | show <name> | check <name>]
//   -> deco packs: a whole deco style as data, so a creator who is better at deco than us can plug theirs in and every
//      generator and lab uses it (Evgeni 2026-11-29: deco should be the part others can bridge). DECOART.md "Open deco:
//      packs and taste profiles". A pack is a JSON file in knowledge/decopacks/<name>.json (the built-in one is below):
//   { name, author, about,
//     palette: a blockdesigns PAL key ("toxic", "ice", ...) or a palette object {base, deep, inner, line, inline, glow, ...},
//     block: a structdesign design name ("nested frames", "layered", ...), spike: a spikedesign design ("layers", ...),
//     light: decoround light knobs {where, width, shape, opacity, pattern},
//     motion: { breathe: {per, lo, hi}, wave: {per, rest}, flow: {gap, speed, colour: "inner" | "glow"}, spike: "glow" | "ripple" } }
// Every field is optional: what a pack leaves out comes from the built-in pack. Loaded by decoanim (`--pack <name>`); the
// structure deco pass and the generators read it next (DECOART.md says what is wired).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), PD = path.join(ROOT, "knowledge", "decopacks");
// the built-in pack: what Evgeni rated best so far (2026-11-29): his best still light, the strong breathe, spikes matching it
const BUILTIN = {
  name: "workbench", author: "GDWorkbench (Evgeni's ratings)", about: "toxic nested frames, outside round light, strong breathe, spike glow in phase",
  palette: "toxic", block: "nested frames", spike: "layers",
  light: { where: "outside", width: 6, shape: "round", opacity: 0.5, pattern: "all" },
  motion: { breathe: { per: 2, lo: 0.02, hi: 0.4 }, wave: { per: 2, rest: 0.35 }, flow: { gap: 36, speed: 36, colour: "inner" }, spike: "glow" },
};
const deep = (a, b) => { const o = Object.assign({}, a); for (const k in b || {}) o[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object" ? deep(a[k], b[k]) : b[k]; return o; };
function list() { const out = [BUILTIN.name]; if (fs.existsSync(PD)) for (const f of fs.readdirSync(PD)) if (f.endsWith(".json")) out.push(f.slice(0, -5)); return out; }
function load(name = "workbench") {
  if (!name || name === BUILTIN.name) return deep(BUILTIN, {});
  const f = path.join(PD, name + ".json"); if (!fs.existsSync(f)) throw new Error(`no deco pack "${name}" (have: ${list().join(", ")})`);
  return deep(BUILTIN, JSON.parse(fs.readFileSync(f, "utf8")));
}
// the palette object a pack names
function palette(p) { const B = require("./blockdesigns.js"); return typeof p.palette === "string" ? B.PAL[p.palette] : p.palette; }
// what is wrong with a pack before a generator trips on it
function check(p) {
  const errs = [], B = require("./blockdesigns.js"), D = require("./structdesign.js"), SD = require("./spikedesign.js");
  if (typeof p.palette === "string" && !B.PAL[p.palette]) errs.push(`palette "${p.palette}" unknown (${Object.keys(B.PAL).join(", ")})`);
  if (typeof p.palette === "object") for (const k of ["base", "deep", "inner", "line", "glow"]) if (!Array.isArray(p.palette[k])) errs.push(`palette.${k} missing (an [r, g, b])`);
  if (D.DESIGNS && !D.DESIGNS[p.block]) errs.push(`block design "${p.block}" unknown (${Object.keys(D.DESIGNS).join(", ")})`);
  if (SD.list && !SD.list().some(d => (d.name || d) === p.spike)) errs.push(`spike design "${p.spike}" unknown`);
  const b = p.motion.breathe; if (!(b.lo >= 0 && b.hi <= 1 && b.lo < b.hi && b.per > 0)) errs.push("motion.breathe needs 0 <= lo < hi <= 1, per > 0");
  if (!["glow", "ripple", "none"].includes(p.motion.spike)) errs.push(`motion.spike must be glow | ripple | none`);
  return errs;
}
module.exports = { BUILTIN, list, load, palette, check };
if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0] || "list";
  if (cmd === "list") for (const n of list()) { const p = load(n); console.log(`${n.padEnd(14)} ${p.author.padEnd(32)} ${p.about}`); }
  else if (cmd === "show") console.log(JSON.stringify(load(a[1]), null, 1));
  else if (cmd === "check") { const e = check(load(a[1])); console.log(e.length ? e.join("\n") : "ok"); process.exit(e.length ? 1 : 0); }
}
