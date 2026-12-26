// Which physics rule makes a recorded GD play go right or wrong: every GDLM_ switch of lib/physics.js turned to its other
// value, one at a time, and the play compared again; prints the ones that change the result. The first thing to run on a new parting.
//   node tools/switchsweep.js <id.kind | main level n> [--jobs 4]      ~100-200 s a level on 4 cores
"use strict";
const fs = require("fs"), path = require("path"), { execFile } = require("child_process");

function switches(src) {   // ENV.GDLM_X !== "0" -> ["GDLM_X", "0"]
  const out = new Map(); for (const m of src.matchAll(/(GDLM_[A-Z0-9_]+)\s*[!=]==\s*"([^"]*)"/g)) out.set(m[1] + "=" + m[2], [m[1], m[2]]);
  return [...out.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
const last = (id, env) => new Promise(ok => execFile(process.execPath, [path.join(__dirname, "gdruns.js"), id], { env: { ...process.env, ...env }, windowsHide: true, maxBuffer: 1 << 26 },
  (e, so) => ok(String(so).trim().split("\n").pop() || "failed: " + (e && e.message))));

async function sweep(id, jobs, say) {
  const base = await last(id, {}); say("today: " + base);
  const todo = switches(fs.readFileSync(path.join(__dirname, "..", "lib", "physics.js"), "utf8")); let k = 0, hit = 0;
  await Promise.all(Array.from({ length: jobs }, async () => { while (k < todo.length) { const [n, v] = todo[k++], r = await last(id, { [n]: v }); if (r !== base) { hit++; say(`${n}=${v}: ${r}`); } } }));
  say(`${hit} of ${todo.length} switches change it`);
}
module.exports = { switches, sweep };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf("--jobs"), jobs = i < 0 ? 4 : +a.splice(i, 2)[1];
  if (!a[0]) { console.log("node tools/switchsweep.js <id.kind> [--jobs 4]"); process.exit(1); }
  sweep(a[0], jobs, s => console.log(s.slice(0, 220)));
}
