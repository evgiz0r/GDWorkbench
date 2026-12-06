// node tools/layoutlab.js [--check] [--out levels/lab/gdlm_104_layout_lab.gdlvl]
//   -> GDLM 104 random layout lab (RANDOM_LAYOUTS.md, LABS.md): lib/layoutpick.js in the real game, played hands-off by the
//   probe mod over 3 attempts (no presses). 2 slots x 3 rooms behind doors, the "TOWER NUMBER" sign at the start with counter
//   labels for the number, both picks and the attempt count. Each room ends in a door; the slot-1 rooms have a spike (group
//   KILL) that is on until the persistent attempt count D reaches 2, so:
//     attempt 1  rolls a layout (tower number 1-9), plays its two rooms, dies at the slot-1 room's spike
//     attempt 2  the SAME layout (no new roll), dies at the same spike
//     attempt 3  the same layout, the spike off -> clears; the end resets the picks and the number to 0
//   Play it a second time: a fresh run, so a new roll (1 in 9 that it is the same number).
//   What it asks GD: does the 1912 chain with spawn-only links (62) and spawn-only pickups (62) write the pick; do persistent
//   items keep it across respawns; do the toggled doors (2902 in a door group) send each attempt to the same rooms; do the
//   x triggers of rooms not picked stay off (marker labels); does the counter label (1615) show the tower number; do the
//   end reset pickups take everything back (second play). If no door opens (the roll wrote nothing), a wall after the doors
//   kills the player: "NO DOOR".
//   Then: node tools/probe.js play file:levels/lab/gdlm_104_layout_lab.gdlvl --launch --attempts 3 --events levels/lab/gdlm_104_layout_lab.probe.json
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const LV = require("../lib/lives.js"), LP = require("../lib/layoutpick.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_104_layout_lab.gdlvl"));
const NAME = "GDLM 104 layout lab";
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const o = (id, x, y, p) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) });
const txt = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");

const LANE_X = 300;   // v2: the lane past the first ~0.8 s (v1 run: the roll did nothing on attempt 1, see LABS.md)
const SLOTS = [3, 3], ITEMS = [30, 31], NUM = 50, SEEN = [40, 41], D = 45, KILL = 9690, ROOM_W = 1500, END = 16000;

function make() {
  const B = quiet(() => build({ name: NAME, desc: "Random layout lab. Play it hands-off.", objects: [["block", 600, 20]] }, "layoutlab", {}));
  const L = B.level; L.objects = [];
  const lane = LP.lane({ slots: SLOTS, items: ITEMS, number: NUM, g0: 9000, row: 600, x0: LANE_X }), G = lane.groups, objs = lane.objects.slice();
  // the attempt count D (persistent): D == 2 -> KILL off, then D += 1 (attempt 1 sees 0, 2 sees 1, 3 sees 2)
  objs.push(o(3641, LANE_X + 3, 540, { 80: D, 491: 1 }), o(1811, LANE_X + 45, 540, { 80: D, 77: 2, 51: KILL, 56: 0, 88: 0 }), o(1817, LANE_X + 51, 540, { 80: D, 77: 1 }));
  const hallX = s => (s === 0 ? 900 : 8000), roomX = (s, v) => (s === 0 ? 1800 : 9200) + (v - 1) * 2000;
  let eg = 8000; const exitG = {}; const ex = (k, x) => { exitG[k] = ++eg; objs.push(o(2064, x, 15, { 57: eg, 135: 1 })); };
  ex("hall1", hallX(1)); ex("end", END - 600);
  SLOTS.forEach((K, s) => {
    for (let v = 1; v <= K; v++) ex(`${s}.${v}`, roomX(s, v));
    const dx = hallX(s) + 300;
    objs.push(...LP.doors({ s, K, x: dx, y0: 15, y1: 285, exitGroup: v => exitG[`${s}.${v}`] }, G));
    for (let y = 15; y <= 285; y += 30) objs.push(o(1, dx + 120, y));      // NO DOOR: a wall after the doors
    objs.push(o(914, dx + 120, 330, { 31: txt("NO DOOR"), 32: 0.5 }));
    for (let v = 1; v <= K; v++) {
      const x0 = roomX(s, v);
      objs.push(o(914, x0 + 150, 150, { 31: txt(`FLOOR ${s + 1} ROOM ${v}`), 32: 0.6 }));
      LP.inG(objs[objs.push(o(1817, x0 + 60, 900, { 80: SEEN[s], 77: v })) - 1], G.room(s, v));
      if (s === 1) objs.push(o(8, x0 + 600, 15, { 57: KILL }));
      for (let y = 15; y <= 285; y += 90) objs.push(o(2902, x0 + ROOM_W, y, { 51: s === 0 ? exitG.hall1 : exitG.end, 11: 1, 36: 1, 350: 1, 135: 1 }));
    }
  });
  // the sign and the item labels, in view at the start
  objs.push(...LP.sign({ x: 150, y: 210, number: NUM }));
  [["FLOOR 1", ITEMS[0]], ["FLOOR 2", ITEMS[1]], ["ATTEMPT", D], ["SEEN 1", SEEN[0]], ["SEEN 2", SEEN[1]]].forEach(([t, it], i) => {
    objs.push(o(914, 60 + 110 * i, 120, { 31: txt(t), 32: 0.3 }), o(1615, 60 + 110 * i, 90, { 80: it, 32: 0.5 }));
  });
  objs.push(...LP.ends({ x: END - 300, slots: SLOTS, items: ITEMS, number: NUM }, G), o(1, END, 600));
  L.objects.push(...objs);
  return { B, L, G };
}

const M = make(), S = LV.session(GD, M.L.objects, M.L.header, { attempts: 3, rseed: k => 104 + 11 * k });
const code = (it) => LP.code(ITEMS, it);
for (const a of S) console.log(`attempt ${a.k}: in ${code(a.items0)} tower ${a.items0[NUM] || 0} D ${a.items0[D] || 0} -> played rooms ${LP.code(SEEN, a.items)}, `
  + `${a.done ? "CLEARS" : "dies x " + Math.round(a.deathX)}; out ${code(a.items)} tower ${a.items[NUM] || 0}`);
const c1 = code(S[0].items);
const ok = !S[0].done && !S[1].done && S[2].done && /^[1-3]-[1-3]$/.test(c1) && code(S[1].items0) === c1 && code(S[2].items0) === c1
  && LP.code(SEEN, S[1].items) === c1 && S[0].items[NUM] === LP.number(SLOTS, c1.split("-").map(Number)) && !(S[2].items[NUM]) && code(S[2].items) === "0-0";
console.log(ok ? "sim session as planned" : "!! sim session NOT as planned");
if (process.argv.includes("--check")) process.exit(ok ? 0 : 1);
const G = M.G, watch = { groups: [G.roll(0), G.roll(1), ...[1, 2, 3].flatMap(v => [G.door(0, v), G.door(1, v), G.room(0, v), G.room(1, v)]), KILL],
  every: 0, ticks: [10, 40, 120], shots: [30, 120, 240], half: true };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
writeGdlvl(OUT, M.B.rec, M.L);
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/layoutlab.js", attempts: 3, events: [],
  note: "GD rolls its own layout: compare the rooms each attempt plays with each other (all 3 the same), not with the sim's code",
  stations: S.map(a => ({ n: a.k, label: `attempt ${a.k}`, sim: { done: a.done, deathX: a.deathX, itemsIn: a.items0, itemsOut: a.items } })),
  items: { picks: ITEMS, number: NUM, seen: SEEN, attempts: D }, watch }, null, 1));
console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
