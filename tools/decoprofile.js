#!/usr/bin/env node
// node tools/decoprofile.js [list | which | new <name> [--from default|evgeni]]
//   -> taste profiles for the deco judge: whose eye the judge scores with (Evgeni 2026-11-29: deco should be the part
//      others can bridge -- "I am probably not the ultra most efficient iterating on those ... that might be even for
//      others to bridge"). DECOART.md "Open deco: packs and taste profiles".
// A profile = the files fitted on ONE person's verdicts:
//   labels.json        his / her verdict groups on pictures (tools/decotaste.js labels / fit read it)
//   model.json         the fitted still judge, predictions.json its scores
//   anim_ratings.json  ratings of animated clips; profile.json {motion: weights of decoanim's motion score, rules: still-judge rule signs}
// Where: "evgeni" (the first one, today's default) is knowledge/deco_taste/ itself; every other profile is
// knowledge/deco_taste/profiles/<name>/. "default" there is rules only (no one's verdicts): a fresh clone's start.
// Pick one: GDLM_DECO_PROFILE=<name> (env) or local/deco_profile.txt; none set = "evgeni".
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), KD = path.join(ROOT, "knowledge", "deco_taste");
const MOTION = { strength: 0.25, smooth: 0.25, full: 0.25, nopop: 0.15, calm: 0.1 };   // decoanim.motionScore's weights (fitted to Evgeni's round-1 order)
function name() {
  if (process.env.GDLM_DECO_PROFILE) return process.env.GDLM_DECO_PROFILE;
  try { return fs.readFileSync(path.join(ROOT, "local", "deco_profile.txt"), "utf8").trim() || "evgeni"; } catch (e) { return "evgeni"; }
}
const dir = (n = name()) => n === "evgeni" ? KD : path.join(KD, "profiles", n);
const file = (f, n) => path.join(dir(n), f);
function settings(n = name()) {
  let p = {}; try { p = JSON.parse(fs.readFileSync(file("profile.json", n), "utf8")); } catch (e) {}
  return { name: n, motion: Object.assign({}, MOTION, p.motion), rules: p.rules || null, about: p.about || "" };
}
function list() {
  const out = [{ name: "evgeni", dir: path.relative(ROOT, KD) }];
  const pd = path.join(KD, "profiles"); if (fs.existsSync(pd)) for (const n of fs.readdirSync(pd)) if (fs.statSync(path.join(pd, n)).isDirectory()) out.push({ name: n, dir: path.relative(ROOT, path.join(pd, n)) });
  return out.map(p => Object.assign(p, { labels: fs.existsSync(file("labels.json", p.name)), model: fs.existsSync(file("model.json", p.name)), about: settings(p.name).about }));
}
function create(n, from = "default") {
  if (n === "evgeni") throw new Error("evgeni is the built-in profile");
  const d = dir(n); fs.mkdirSync(d, { recursive: true });
  for (const f of ["labels.json", "model.json", "anim_ratings.json"]) if (fs.existsSync(file(f, from))) fs.copyFileSync(file(f, from), path.join(d, f));
  if (!fs.existsSync(path.join(d, "labels.json"))) fs.writeFileSync(path.join(d, "labels.json"), JSON.stringify({ note: `verdicts of ${n}`, groups: [] }, null, 1));
  fs.writeFileSync(path.join(d, "profile.json"), JSON.stringify({ about: `taste profile ${n} (started from ${from})`, motion: settings(from).motion }, null, 1));
  return d;
}
module.exports = { name, dir, file, settings, list, create, MOTION };
if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0] || "list";
  if (cmd === "which") console.log(name(), "->", path.relative(ROOT, dir()));
  else if (cmd === "new") { const i = a.indexOf("--from"); console.log("->", path.relative(ROOT, create(a[1], i >= 0 ? a[i + 1] : "default"))); }
  else for (const p of list()) console.log(`${(p.name === name() ? "* " : "  ") + p.name.padEnd(12)} ${p.dir.padEnd(40)} labels ${p.labels ? "yes" : "no "}  model ${p.model ? "yes" : "no "}  ${p.about}`);
}
