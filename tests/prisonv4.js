// node tests/prisonv4.js -- the prison escape v4 (built from his sketch v190) passes its own checks on 2 door paths:
// his maze read 2/3/4/3/2, the opening's taps, each door path cleared by its own presses and killed by the others', and the
// code part: all 16 codes clear with their presses, the other door's presses die at each gate.
const { spawnSync } = require("child_process"), path = require("path");
const r = spawnSync(process.execPath, [path.join(__dirname, "../tools/prisonv4.js"), "--check", "--nv", "2", "--out", require("os").tmpdir() + "/pv4test"], { encoding: "utf8", windowsHide: true, timeout: 1800000 }); // ~10-15 min since round 9 (the ship tube): was killed at 10 min
process.stdout.write(r.stdout.split("\n").slice(-6).join("\n") + "\n");
if (r.status === null) { console.error("prisonv4: killed (timeout " + (r.signal || "") + ")"); process.exit(1); }
if (r.status !== 0 || /^\s*FAIL/m.test(r.stdout)) { console.error(r.stderr); process.exit(1); }
console.log("prisonv4 ok");
