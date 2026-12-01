#!/usr/bin/env node
// Usage: node tools/share.js "<Name GDWB>" [--no-wait]
//   Shares a release level from the RUNNING game through the probe mod's share inbox (mod v0.11.0+, PUBLISH.md "Share
//   from the command line"): writes <mod save dir>/share/<id>.req.json, the mod calls GD's own uploadLevel on that local
//   level (its own settings: unlisted, description, song) on a menu, and writes <id>.result.json with the server's reply.
//   Waits up to 6 min for it (the mod keeps 150 s between Shares), then prints it and the upload log's block
//   (tools/uploadlog.js). Only "... GDWB" levels; each run is one real upload attempt, so only on Evgeni's go.
"use strict";
const fs = require("fs");
const path = require("path");

const DIR = path.join(process.env.LOCALAPPDATA || "", "GeometryDash", "geode", "mods", "gdlm.probe", "share");

async function main() {
  const args = process.argv.slice(2);
  const name = args.find(a => !a.startsWith("--"));
  if (!name || !/ GDWB$/.test(name)) { console.log('usage: node tools/share.js "<Name GDWB>"'); process.exit(2); }
  const ready = require("./hotinstall.js").modReady();
  if (!ready.ok) { console.log("not ready: " + ready.why); process.exit(1); }
  fs.mkdirSync(DIR, { recursive: true });
  const id = `${Date.now()}_${name.replace(/\W+/g, "_")}`;
  fs.writeFileSync(path.join(DIR, id + ".req.json.tmp"), JSON.stringify({ name }));
  fs.renameSync(path.join(DIR, id + ".req.json.tmp"), path.join(DIR, id + ".req.json"));
  console.log(`share asked: ${name} (${id})`);
  if (args.includes("--no-wait")) return;
  const res = path.join(DIR, id + ".result.json");
  const t0 = Date.now();
  while (!fs.existsSync(res)) {
    if (Date.now() - t0 > 6 * 60000) { console.log("no result in 6 min (is GD on a menu?)"); process.exit(1); }
    await new Promise(r => setTimeout(r, 2000));
  }
  const r = JSON.parse(fs.readFileSync(res, "utf8"));
  console.log(`${r.status}: reply "${r.response}"${r.online_id ? ", online ID " + r.online_id : ""}${r.why ? " (" + r.why + ")" : ""}${r.saved ? ", saved" : ""}`);
  process.exit(r.status === "uploaded" ? 0 : 4);
}
main();
