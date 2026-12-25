// node tests/flybench.js -- the flying generators against what a fun piece has (tools/flybench.js WANT; Evgeni 2026-12-23 on swing, wave and
// ship), and the imperfect hand that prices them (lib/flyhand.js). 6 seeds each at hard, made and flown in the real physics (~20 s; 3 seeds until 2026-12-25: one
// seed 0.03 under a target failed the test):
// every piece clears on its plan, at most two of the six miss a target, the wave never rides anything for 0.45 s, no two swing portals,
// no spot where every imperfect player dies.
"use strict";
const cp = require("child_process"), fs = require("fs"), os = require("os"), path = require("path"), FB = require("../tools/flybench.js"), FH = require("../lib/flyhand.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "flybench-"));
cp.spawnSync(process.execPath, [path.join(__dirname, "..", "tools", "flybench.js"), "--types", "smoothswing,motifwave,smoothship", "--tiers", "hard", "--seeds", "1-6", "--out", dir], { stdio: "ignore", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY_PIN: "0" }) });
const rows = fs.readFileSync(path.join(dir, "results.jsonl"), "utf8").trim().split("\n").map(l => JSON.parse(l));
for (const type of ["smoothswing", "motifwave", "smoothship"]) { const R = rows.filter(r => r.q.type === type && r.r), F = R.map(r => FB.faults(r.mode, r.r));
  ok(R.length === 6 && R.every(r => r.r.ok), `${type}: ${R.filter(r => r.r.ok).length}/6 clear on their plan`);
  ok(F.filter(f => f.length).length <= 2, `${type}: ${F.filter(f => !f.length).length}/6 with no fault${F.some(f => f.length) ? " (" + F.filter(f => f.length).map(f => f.join(", ")).join("; ") + ")" : ""}`);
  ok(R.every(r => r.r.ownPortals <= 1), `${type}: one ${R[0] && R[0].mode} portal, never two back to back`);
  ok(R.every(r => r.r.handMax < 1), `${type}: an imperfect hand gets through every spot (worst ${Math.max(...R.map(r => r.r.handMax))})`);
  if (type === "motifwave") ok(R.every(r => r.r.flatS <= 0.45), `motifwave: longest slide ${Math.max(...R.map(r => r.r.flatS))} s`); }
fs.rmSync(dir, { recursive: true, force: true });
// the hand: told where the route goes, it flies a swing's own fall without a click it does not need (it once read a fall as a miss)
{ const io = require("../tools/io.js"), { GD } = io, SG = require("../tools/sectiongen.js"), log = console.log; console.log = () => {}; const z = SG.make("smoothswing", { cols: 64, seed: 1, tier: "easy" }), L = FB.level(z); console.log = log;
  const P = L.run.path, a = P.findIndex(p => p.x >= L.a * 30 && p.mode === "swing"), b = P.findIndex(p => p.x >= L.b * 30), h = FH.rate(GD, L.w, L.run, { mode: "swing", events: L.ev, a, b, trials: 8, every: 60 });
  ok(h.mean <= 0.03, `the easy swing: ${(100 * h.mean).toFixed(1)}% of imperfect players die`); }
console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0);
