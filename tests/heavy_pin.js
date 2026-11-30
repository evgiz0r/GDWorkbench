// node tests/heavy_pin.js -- a heavy job runs from a pinned copy of tools/ + lib/ (tools/heavy.js pin()):
// the copy exists, the rest of the worktree is linked back to the live one, an unchanged tree reuses its pin,
// a changed file makes a new one, and a job started from tools/ really runs from the pin.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), assert = require("assert");
const ROOT = path.join(__dirname, ".."), H = require("../tools/heavy.js");
delete process.env.GDLM_HEAVY_PINNED; delete process.env.GDLM_HEAVY_PIN;
const a = H.pin(path.join(ROOT, "tools", "heavy.js"));
assert(a && fs.existsSync(a), "pinned script exists");
const P = path.dirname(path.dirname(a));
assert(fs.lstatSync(path.join(P, "specs")).isSymbolicLink(), "specs/ is a link to the live worktree");
assert.strictEqual(fs.realpathSync(path.join(P, "specs")), fs.realpathSync(path.join(ROOT, "specs")));
assert(!fs.lstatSync(path.join(P, "lib")).isSymbolicLink(), "lib/ is a copy");
if (fs.existsSync(path.join(ROOT, "local", "pins"))) assert.strictEqual(fs.realpathSync(path.join(P, "local")), fs.realpathSync(path.join(ROOT, "local")), "local/ (a link itself after link_local.js) is linked by its real path, never copied");
assert.strictEqual(H.pin(path.join(ROOT, "tools", "heavy.js")), a, "an unchanged tree reuses its pin");
assert.strictEqual(H.pin(path.join(ROOT, "tests", "heavy.js")), null, "a script outside tools/ lib/ is not pinned");
// a heavy job from tools/: it re-runs itself from the pin
const probe = path.join(ROOT, "tools", "_pin_probe.js");
fs.writeFileSync(probe, 'require("./heavy.js").claim(); console.log("DIR " + __dirname); console.log("TOP " + require("child_process").execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: require("path").join(__dirname, ".."), encoding: "utf8", windowsHide: true }).trim()); console.log("LOG " + require("child_process").execFileSync("git", ["log", "-1", "--format=%h", "--", "lib/physics.js"], { cwd: require("path").join(__dirname, ".."), encoding: "utf8", windowsHide: true }).trim());\n');
try {
  const env = Object.assign({}, process.env, { GDLM_HEAVY_NOSYNC: "1", GDLM_LOCKDIR: path.join(require("os").tmpdir(), "pin_test_lock"), GDLM_HEAVY_FREE_MB: "9000", GDLM_SESSION: "test", GDLM_GAME: "0", GDLM_HEAVY_NOREC: "1" });
  delete env.GDLM_HEAVY_HELD; delete env.GDLM_HEAVY; delete env.GDLM_HEAVY_PINNED;
  const r = cp.spawnSync(process.execPath, [probe], { env, encoding: "utf8", windowsHide: true });
  const dir = (/DIR (.*)/.exec(r.stdout) || [])[1];
  assert(dir && dir.startsWith(path.dirname(path.dirname(path.dirname(a)))), "the job ran from the pin: " + r.stdout + r.stderr);
  const top = (/TOP (.*)/.exec(r.stdout) || [])[1];
  assert.strictEqual(top && fs.realpathSync(top), fs.realpathSync(ROOT), "git inside the pinned job acts on the live worktree");
  // a git pathspec in the pinned job sees the live tree from its top (the empty physics stamps of 2026-11-29)
  const r2 = cp.spawnSync(process.execPath, [probe], { env, encoding: "utf8", windowsHide: true });
  assert(/LOG [0-9a-f]{6,}/.test(r2.stdout), "git log -- lib/physics.js inside a pinned job finds the commit: " + r2.stdout + r2.stderr);
} finally { fs.unlinkSync(probe); }
console.log("ok: heavy jobs run from pinned code");
