#!/usr/bin/env node
// Command line tools of ours in a few lanes side by side, for a caller that has to wait for all of them (a tool that is synchronous itself).
//   const R = require("./lanes.js").lanes([[{ label, args }, ...], [...]], { cwd, env })
//   -> { label: { status, stdout, stderr, ms } }     each lane runs its commands one after another, the lanes run at the same time
// Use as few lanes as the work needs: the judge's lanes in typebuild.js are two (the report alone, the six small checks behind each
// other), so a computer with 16 GB never holds more than two of them at once. Test: node tests/lanes.js.
"use strict";
const { spawn, spawnSync } = require("child_process");

function lanes(list, o) {
  o = o || {};
  const r = spawnSync(process.execPath, [__filename, "--run"], { cwd: o.cwd, env: Object.assign({}, process.env, o.env), input: JSON.stringify(list), encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28, stdio: ["pipe", "pipe", "inherit"] });
  if (r.status !== 0) throw new Error("lanes.js stopped (" + (r.error ? r.error.message : "exit " + r.status) + ")");
  return JSON.parse(r.stdout);
}

const one = c => new Promise(done => {
  const t = Date.now(), p = spawn(process.execPath, c.args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true }), out = [], err = [];
  const end = status => done({ status, stdout: Buffer.concat(out).toString("utf8"), stderr: Buffer.concat(err).toString("utf8"), ms: Date.now() - t });
  p.stdout.on("data", b => out.push(b)); p.stderr.on("data", b => err.push(b));
  p.on("error", e => { err.push(Buffer.from(String(e.message))); end(null); }); p.on("close", end);
});

module.exports = { lanes };

if (require.main === module && process.argv[2] === "--run") {
  const list = JSON.parse(require("fs").readFileSync(0, "utf8")), res = {};
  Promise.all(list.map(async lane => { for (const c of lane) res[c.label] = await one(c); }))
    .then(() => process.stdout.write(JSON.stringify(res)));
}
