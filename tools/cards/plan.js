// tools/cards/plan.js -- House of Cards (GDLM 136, TOWERS.md section C): the PLAY of every card of every floor.
//   node tools/cards/plan.js --suit 1                   plans one suit's card on every floor (0 hearts, 1 clubs, 2 diamonds, 3 spades) into local/cards/
//   node tools/cards/plan.js --fresh                    all four side by side, put together into specs/136_cards_plan.json.gz (kept in git)
//   node tools/cards/plan.js --join                     puts together what lies in local/cards/, and says which card is missing
//
// Five floors, four cards on each, one of every suit; a suit is a way to move and a look (hearts jump, clubs roll and flip, diamonds fly, spades cut).
// The planner is the doll house's (tools/doll/plan.js): every card of a floor starts and ends in the same place at the same moment, so any five go together.
// The floors run on to the right and up like steps, with no turns: a player who died comes back to his floor by a plain teleport (lib/lives.js).
"use strict";
if (require.main === module) require("../heavy.js").claim();
const path = require("path"), DP = require("../doll/plan.js");
const SUITS = ["hearts", "clubs", "diamonds", "spades"];
// [first beat, rows high, way up at its end, speed, tier, the cards]: nine bars a floor. The fourth lies on the song's break, the fifth on its drop
const card = (hearts, clubs, diamonds, spades) => [hearts, clubs, diamonds, spades].map(([mode, d, more], i) => ({ mode, d, suit: SUITS[i], ...more }));
const FLOORS = [
  [8, 10, "stairs", "1x", 0.1, card(["cube", 0.05], ["ball", 0.2], ["ship", 0.05], ["swing", 0.15])],
  [44, 10, "spring", "1x", 0.25, card(["robot", 0.35], ["spider", 0.25, { clear: 40, guards: 10 }], ["ufo", 0.3], ["wave", 0.1])],
  [80, 10, "orbs", "1x", 0.4, card(["cube", 0.3], ["ball", 0.5], ["ship", 0.3], ["swing", 0.5])],
  [116, 10, "spring", "1x", 0.4, card(["robot", 0.5], ["spider", 0.35, { clear: 40, guards: 10 }], ["ufo", 0.5], ["wave", 0.3])],
  [152, 10, "stairs", "2x", 0.6, card(["cube", 0.7], ["ball", 0.55], ["ship", 0.6], ["wave", 0.5])],
  [188, 10, "roof", "1x", 0.1, ["cube"]],
];
// the roof is a lap of honour: springs throw him from step to step, nothing to press and nothing that kills
const ROOF = (b, row) => [[b, "pad", { y: row + 1 }], [b + 3, "pad", { y: row + 2 }]];
module.exports = Object.assign(DP.planner({ SONG: 753562, PERIOD: 0.374984, T0: 0.2483, END: 200, FLOORS, ROOF, FILE: path.join(DP.ROOT, "specs/136_cards_plan.json.gz") }), { SUITS });

// four plans, one a suit, into one: they share the run between the cards, so all of it must be the same in each
const KEEP = path.join(DP.ROOT, "local/cards"), fs = require("fs"), zlib = require("zlib"), M = module.exports;
function join() {
  const parts = SUITS.map((s, v) => JSON.parse(fs.readFileSync(path.join(KEEP, s + ".json")))), out = parts[0], bad = [];
  const same = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(what); }, at = s => [s.tick, s.x, s.y, s.vy, s.grounded, s.mode, s.grav];
  parts.forEach((p, v) => { same(p.pre.events, out.pre.events, SUITS[v] + " start"); p.floors.forEach((f, k) => {
    same(at(f.seam), at(out.floors[k].seam), `${SUITS[v]} way in ${k}`); same(f.up.events, out.floors[k].up.events, `${SUITS[v]} way up ${k}`);
    if (v && f.rooms.length) out.floors[k].rooms.push(...f.rooms); }); });
  out.floors.forEach((f, k) => { if (f.F.way !== "roof") SUITS.forEach((s, v) => { if (!f.rooms.some(r => r.v === v)) bad.push(`floor ${k} has no ${s}`); }); });
  if (bad.length) { console.log("not put together:", bad.join("; ")); return 1; }
  fs.writeFileSync(M.FILE, zlib.gzipSync(JSON.stringify(out), { level: 9 })); console.log("written", path.relative(DP.ROOT, M.FILE)); return 0;
}
if (require.main === module) {
  const a = process.argv, i = a.indexOf("--suit"); fs.mkdirSync(KEEP, { recursive: true });
  if (i > 0) { const v = +a[i + 1], log = m => console.log(`${SUITS[v].padEnd(9)}${m.slice(0, 240)}`); fs.writeFileSync(path.join(KEEP, SUITS[v] + ".json"), JSON.stringify(M.cached({ only: v, log }))); }
  else if (a.includes("--fresh")) { let left = 4; SUITS.forEach((s, v) => require("child_process").spawn(process.execPath, [__filename, "--suit", v], { stdio: "inherit", windowsHide: true }).on("exit", () => { if (!--left) process.exitCode = join(); })); }
  else process.exitCode = join();
}
