// node tests/piecewindows.js -- the windows carried over between measures of one piece (tools/sectiongen.js pieceActions) are
// the same as measured from nothing: each piece made with the carry and without it (GDLM_PIECEWIN=0) must be identical. ~15 s.
"use strict";
const { spawnSync } = require("child_process"), path = require("path"), root = path.join(__dirname, "..");
const PIECES = [["wave", { tier: "normal", seed: 5, cols: 70 }], ["flappy", { tier: "hard", seed: 9, cols: 60 }], ["flappy", { tier: "normal", seed: 2, cols: 60 }], ["smoothship", { tier: "normal", seed: 5, cols: 70 }], ["fly", { tier: "hard", seed: 4, cols: 60 }], ["wave", { tier: "hard", seed: 7, cols: 60 }]];
if (process.argv[2] === "--make") {
  const SG = require("../tools/sectiongen.js");
  for (const [k, o] of PIECES) { const t = Date.now(), z = SG.make(k, Object.assign({ bpm: 145, orbs: 0.2, blockers: 0.6 }, o)); if (z) { delete z.ms; if (z.strain) delete z.strain.ms; }   // (how long it took)
    require("fs").writeSync(1, `##${k}\t${Date.now() - t}\t${JSON.stringify(z)}\n`); }
  process.exit(0);
}
const run = v => spawnSync(process.execPath, [__filename, "--make"], { cwd: root, env: Object.assign({}, process.env, { GDLM_PIECEWIN: v }), encoding: "utf8", maxBuffer: 1 << 28, windowsHide: true })
  .stdout.split("\n").filter(l => l.startsWith("##")).map(l => l.slice(2).split("\t"));
const a = run("1"), b = run("0"); let bad = a.length === PIECES.length && b.length === a.length ? 0 : 1;
a.forEach((x, i) => { const same = b[i] && x[2] === b[i][2] && x[2] !== "null"; if (!same) bad++; console.log(`${same ? "ok  " : "FAIL"} ${x[0]}: ${same ? "the same piece" : "another piece"}, ${x[1]} ms with the carry, ${b[i] && b[i][1]} ms without`); });
console.log(bad ? "FAIL" : "all ok"); process.exit(bad ? 1 : 0);
