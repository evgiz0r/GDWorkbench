// node tools/samelab.js [--out levels/gdlm_88_same_attempt_lab.gdlvl]
//   -> GDLM 88 same-attempt lab (LIVES.md "Same attempt or a new one?"; Evgeni 2026-11-29: "i want it to be the same if
//   possible", "removing the death trigger and replacing with our own that has an effect of death or teleport"). ONE
//   attempt, no presses: lives without a real death.
//     the spike at col 60 is made harmless (121 No Touch) and carries a hidden collision block (1816, block id BID, the
//     spike's 6 x 12 box); ONE collision trigger (1815: 80 = BID, 93 = 1 player 1 ASSUMED) spawns the fake death FX:
//     L -= 1, a shake, the player hidden 0.3 s, a teleport trigger 3022 to the checkpoint's hidden exit (2064 at col 40).
//     Past the checkpoint: L == 0 -> group GO on: L += 3, G += 1, a hidden 2902 back to the start's exit (game over, still
//     the same attempt); at the start G == 1 switches the spike (and its block) off, so the run then clears.
//   Predicted in GD (by hand: the sim has no collision trigger and no 3022 yet): start -> spike (L 2) -> checkpoint ->
//   spike (L 1) -> checkpoint -> spike (L 0) -> checkpoint -> game over -> start -> spike off -> CLEARS, all in attempt 1.
//   Shots show the LIVES HUD (top left, locked to the camera). Questions: does 121 keep the spike harmless; does 1815 / 93
//   fire on the player touching the block; does a spawned 3022 teleport to the 2064; does the HUD show L.
//     node tools/probe.js play file:levels/gdlm_88_same_attempt_lab.gdlvl --launch --attempts 1   (Evgeni's go first)
const fs = require("fs"), path = require("path");
const { writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/gdlm_88_same_attempt_lab.gdlvl"));
const NAME = "GDLM 88 same attempt lab", N = 3;
const L_ = 20, G_ = 21, C_ = 22;                           // items (plain: one attempt, nothing has to persist)
const BID = 50, FX = 9800, SHOW = 9801, GO = 9802, KILL = 9803, CPX = 9804, STX = 9805, HUD = 9806;
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const b64 = s => Buffer.from(s).toString("base64");
const B = quiet(() => build({ name: NAME, desc: "Same-attempt lives lab: no real death. Play it hands-off.", objects: [["block", 100, 8]] }, "samelab", {}));
const Lv = B.level, o = (id, x, y, props) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(props || {}).map(([k, v]) => [k, String(v)])) });
const CP = 40 * 30 + 15, SPIKE = 60 * 30 + 15, R = 600, sp = { 62: 1, 36: 1 };
Lv.objects.push(
  // start: lives, the HUD, the collision listener; G == 1 -> the spike and its block off
  o(1817, 3, R, { 80: L_, 77: N }),
  o(1817, 3, R + 30, { 80: L_, 77: 0 }),
  o(1811, 9, R, { 80: G_, 77: 1, 88: 0, 51: KILL, 56: 0 }),
  o(1815, 9, R + 30, { 80: BID, 93: 1, 51: FX, 10: 0.5, 36: 1 }),
  o(2064, 45, 15, { 57: STX, 135: 1 }),                     // the start's exit (game over lands here)
  o(914, -175, 200, { 31: b64("LIVES"), 32: 0.55, 24: 9, 25: 60, 57: HUD }),
  o(1615, -103, 200, { 80: L_, 32: 0.9, 24: 9, 25: 60, 57: HUD }),
  o(901, -2, R + 60, { 51: HUD, 28: 0, 29: 0, 10: 9999, 85: 2, 141: 1, 143: 1, 142: 1, 144: 1 }),
  // the checkpoint: its hidden exit, C = 1, and the game-over check (GO off before it, on after it when L == 0)
  o(2064, CP, 15, { 57: CPX, 135: 1 }),
  o(1049, CP - 30, R, { 51: GO, 56: 0 }),
  o(1817, CP - 20, R, { 80: C_, 77: 1, 139: 1 }),
  o(1811, CP + 6, R, { 80: L_, 77: 0, 88: 0, 51: GO, 56: 1 }),
  o(1817, CP + 12, R, { 80: L_, 77: N, 57: GO }), o(1817, CP + 12, R + 30, { 80: G_, 77: 1, 57: GO }),
  o(2902, CP + 60, 45, { 51: STX, 11: 1, 36: 1, 350: 1, 135: 1, 57: GO }),
  // the spike, harmless, with its collision block (the spike's box), both in KILL
  o(8, SPIKE, 15, { 121: 1, 57: KILL }),
  o(1816, SPIKE, 12, { 80: BID, 94: 1, 128: 0.2, 129: 0.4, 57: KILL }),
  // the fake death, spawned by the collision trigger: L -= 1, shake, hide 0.3 s, teleport to the checkpoint
  o(1817, -60, R, Object.assign({ 80: L_, 77: -1, 57: FX }, sp)),
  o(1520, -60, R + 30, Object.assign({ 75: 2, 10: 0.25, 57: FX }, sp)),
  o(1612, -60, R + 60, Object.assign({ 57: FX }, sp)),
  o(3022, -60, R + 90, Object.assign({ 51: CPX, 350: 1, 13: 1, 57: FX }, sp)),
  o(1268, -60, R + 120, Object.assign({ 51: SHOW, 63: 0.3, 57: FX }, sp)),
  o(1613, -90, R, Object.assign({ 57: SHOW }, sp)),
  o(914, CP, 90, { 31: b64("CHECKPOINT"), 32: 0.5 }),
);
writeGdlvl(OUT, B.rec, Lv);
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/samelab.js", attempts: 1, events: [],
  predict: "one attempt: start -> spike (L 2) -> checkpoint x " + CP + " -> spike (L 1) -> checkpoint -> spike (L 0) -> checkpoint -> game over -> start -> spike off -> clears",
  watch: { groups: [FX, SHOW, GO, KILL, HUD], every: 0, ticks: [60, 600, 1200, 1800, 2400, 3000], shots: [120, 700, 1400, 2100, 2800], half: true },
  items: { L: L_, G: G_, C: C_ }, groups: { FX, SHOW, GO, KILL, CPX, STX, HUD }, blockId: BID }, null, 1));
console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
