// node tests/revplay.js -- reverse (upside-down) play costs more (lib/difficulty.js REV_K, Evgeni 2026-12-02), only outside
// the click-flip modes, and typebuild builds reverse sections a tier down; with the mains' data (knowledge/mains/reverse.json)
// Dry Out's and Cant Let Go's hardest 5 s stretch is their reverse play.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const DF = require(path.join(R, "lib", "difficulty.js")), V = DF.DIFF_V2;
if (!(V.REV_K > 1)) throw new Error("REV_K missing or <= 1");
// one cube press of 120 ms, upright vs upside down; and a ball press (flips on every click: no reverse cost)
const press = (mode, grav) => { const path = []; for (let t = 0; t < 400; t++) path.push({ x: t * 2.5, y: 0, grav, mode, sp: 1 });
  const acts = [{ tick: 200, x: 500, type: "tap", ms: 120, mode, afterSwitchMs: null }];
  return DF.scoreV2({ objects: [] }, path, acts, [], {}).score; };
const up = press("cube", 1), rev = press("cube", -1), ball = press("ball", -1), ballUp = press("ball", 1);
if (!(rev > up * 1.2)) throw new Error(`reverse cube press ${rev} not clearly over upright ${up}`);
const noRev = DF.scoreV2({ objects: [] }, Array.from({ length: 400 }, (_, t) => ({ x: t * 2.5, y: 0, grav: -1, mode: "cube", sp: 1 })),
  [{ tick: 200, x: 500, type: "tap", ms: 120, mode: "cube", afterSwitchMs: null }], [], { v2: { REV_K: 1 } }).score;
if (!(rev > noRev)) throw new Error("REV_K does not raise the reverse press");
if (ball - ballUp > (rev - up) / 2) throw new Error(`ball upside down priced like reverse play: ${ball} vs ${ballUp}`);
// typebuild: a reverse section is generated a tier down
const tb = fs.readFileSync(path.join(R, "tools", "typebuild.js"), "utf8");
if (!/isReverse\(s\) \? \(DOWN\[gt0\]/.test(tb)) throw new Error("typebuild no longer builds reverse sections a tier down");
// the mains' anchors (numbers committed by tools/revfit.js --write)
const f = path.join(R, "knowledge", "mains", "reverse.json");
if (fs.existsSync(f)) { const J = JSON.parse(fs.readFileSync(f, "utf8")).levels;
  for (const n of [4, 6]) { const h = J[n] && J[n].hardRevAfter; if (h != null && !(h >= 0.5)) throw new Error(`${J[n].name}: hardest 5 s only ${h} reverse`); } }
console.log(`ok (cube press upright ${up.toFixed(4)}, reverse ${rev.toFixed(4)}; ball upside down ${ball.toFixed(4)})`);
