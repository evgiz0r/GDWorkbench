// node tests/examples_release.js -- examples/release/ holds exactly the release levels, identical to their sources in
// knowledge/release_levels.json, with a current README (tools/examples_sync.js). Fix a failure with: node tools/examples_sync.js
"use strict";
const cp = require("child_process"), path = require("path");
const r = cp.spawnSync(process.execPath, [path.join(__dirname, "..", "tools", "examples_sync.js"), "--check"], { encoding: "utf8", windowsHide: true });
process.stdout.write(r.stdout + r.stderr);
if (r.status !== 0) { console.log("FAIL examples_release"); process.exit(1); }
console.log("ok examples_release");
