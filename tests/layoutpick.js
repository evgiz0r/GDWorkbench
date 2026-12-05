// node tests/layoutpick.js -- random layouts picked once per run (lib/layoutpick.js, RANDOM_LAYOUTS.md), in the sim:
//   a small level of 2 slots x 3 rooms behind doors. Checks: (1) a fresh run rolls and takes the rolled rooms; (2) every
//   later attempt, under a NEW random seed (GD draws afresh each time), keeps the same rooms; (3) rooms not picked fire
//   nothing (their marker items stay 0); (4) routes remembered per ROOM (presses counted from the room's door) compose into
//   a clearing route for every combination; (5) the end resets the pick, so the next run rolls again; over many runs every
//   room comes up.
const { GD } = require("../tools/io.js"), LV = require("../lib/lives.js"), LP = require("../lib/layoutpick.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const o = (id, x, y, p) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) });

const SLOTS = [3, 3], ITEMS = [30, 31], SEEN = [40, 41], K = 3, ROOM_W = 1500, END = 16000;
const NUM = 50, L = LP.lane({ slots: SLOTS, items: ITEMS, number: NUM, g0: 9000, row: 600 }), G = L.groups;
const objs = L.objects.slice();
const hallX = s => (s === 0 ? 300 : 8000), roomX = (s, v) => (s === 0 ? 1500 : 9000) + (v - 1) * 2000;
let eg = 8000; const exitG = {}; const ex = (k, x) => { exitG[k] = ++eg; objs.push(o(2064, x, 15, { 57: eg, 135: 1 })); };
ex("hall1", hallX(1)); ex("end", END - 400);
SLOTS.forEach((Kk, s) => {
  for (let v = 1; v <= Kk; v++) ex(`${s}.${v}`, roomX(s, v));
  objs.push(...LP.doors({ s, K: Kk, x: hallX(s) + 300, y0: 45, y1: 225, exitGroup: v => exitG[`${s}.${v}`] }, G));
  for (let v = 1; v <= Kk; v++) {
    const x0 = roomX(s, v);
    // the room: a different spike pattern per room, so its presses differ
    for (let j = 0; j < v; j++) objs.push(o(8, x0 + 300 + 240 * j + 60 * v, 15));
    // its x-fired trigger (a marker item), in room_s_v: off unless this room is the run's
    LP.inG(objs[objs.push(o(1817, x0 + 60, 900, { 80: SEEN[s], 77: v })) - 1], G.room(s, v));
    // its own door out, always on
    for (let y = 45; y <= 225; y += 90) objs.push(o(2902, x0 + ROOM_W, y, { 51: s === 0 ? exitG.hall1 : exitG.end, 11: 1, 36: 1, 350: 1, 135: 1 }));
  }
});
objs.push(...LP.sign({ x: 150, y: 400, number: NUM }), ...LP.ends({ x: END - 300, slots: SLOTS, items: ITEMS, number: NUM }, G), o(1, END, 600));   // the level's end, out of the way

const world = (P, seed) => { const w = GD.makeWorld(objs, ""); w.itemStart = Object.assign({}, P); if (seed !== undefined) w.rseed = seed; return w; };
const jumps = p => { const out = []; for (let i = 1; i < p.length; i++) if (Math.abs(p[i].x - p[i - 1].x) > 200) out.push(p[i].tick); return out; };
const toEv = clicks => clicks.flatMap(c => c.type === "release" ? [{ tick: c.tick, type: "release" }] : [{ tick: c.tick, type: "press" }, { tick: c.tick + 1, type: "release" }]);

// (4) solve once per room: combos (v, v) cover every room; keep each room's presses from its door
const roomRoute = {};
for (let v = 1; v <= K; v++) {
  const P = { [ITEMS[0]]: v, [ITEMS[1]]: v }, w = world(P), s = GD.solve(w);
  ok(s.ok, `rooms ${v}-${v} solve (${s.ok ? s.clicks.length : 0} presses)`);
  if (!s.ok) continue;
  const ev = toEv(s.clicks), r = GD.run(world(P), ev), d = jumps(r.path);   // d: door into slot 0, out of it, door into slot 1, out
  ok(d.length >= 4, `rooms ${v}-${v}: four teleports seen (${d.length})`);
  roomRoute[`0.${v}`] = ev.filter(e => e.tick >= d[0] && e.tick < d[1]).map(e => ({ type: e.type, dt: e.tick - d[0] }));
  roomRoute[`1.${v}`] = ev.filter(e => e.tick >= d[2] && e.tick < d[3]).map(e => ({ type: e.type, dt: e.tick - d[2] }));
}
// a run's route from its rooms: the door ticks are the same in every combo up to the slot (halls are fixed), so the
// composed route needs only the run's door ticks, which the plan knows (rooms have fixed time lengths: the slot contract)
function compose(P) {
  const ev = [];
  let w = world(P), r = GD.run(w, []), d = jumps(r.path);              // door 0 tick: the hall is the same for all
  ev.push(...roomRoute[`0.${P[ITEMS[0]]}`].map(e => ({ type: e.type, tick: d[0] + e.dt })));
  r = GD.run(world(P), ev); d = jumps(r.path);                        // door 1 tick, after room 0 is played
  ev.push(...roomRoute[`1.${P[ITEMS[1]]}`].map(e => ({ type: e.type, tick: d[2] + e.dt })));
  return ev;
}
let allClear = true, rows = [];
for (let a = 1; a <= K; a++) for (let b = 1; b <= K; b++) {
  const P = { [ITEMS[0]]: a, [ITEMS[1]]: b }, r = GD.run(world(P), compose(P));
  const seen = (r.end.it || {});
  const good = r.done && !r.dead && seen[SEEN[0]] === a && seen[SEEN[1]] === b;
  if (!good) allClear = false; rows.push(`${a}-${b}:${good ? "clear" : r.dead ? "dead@" + Math.round(r.end.x) : "?"}`);
}
ok(allClear, "routes remembered per room compose into a clear for all 9 layouts, each playing only its own rooms: " + rows.join(" "));

// (1)(2)(3)(5) a session: attempt 1 no presses (dies in its first room), attempts 2-3 the composed route for the layout the
// run has (read from the carried items, as a probe / viewer would), each attempt under a NEW seed
const ses = LV.session(GD, objs, "", { attempts: 3, rseed: k => 1000 + 7 * k,
  events: (k, carry) => k === 1 ? [] : (carry[ITEMS[0]] ? compose({ [ITEMS[0]]: carry[ITEMS[0]], [ITEMS[1]]: carry[ITEMS[1]] }) : []) });
const code = a => LP.code(ITEMS, a.items), seenCode = a => LP.code(SEEN, a.items);
ok(ses[0].deathX !== null && /^[1-3]-[1-3]$/.test(code(ses[0])), `attempt 1 rolls layout ${code(ses[0])} and dies in its room at x ${ses[0].deathX}`);
const start = a => LP.code(ITEMS, a.items0);
ok(ses[1].done && start(ses[1]) === code(ses[0]) && seenCode(ses[1]) === code(ses[0]),
  `attempt 2 (new seed) starts with layout ${start(ses[1])}, plays rooms ${seenCode(ses[1])} and clears`);
ok(start(ses[2]) === "0-0" && /^[1-3]-/.test(seenCode(ses[2])), `after the clear the end reset the pick: attempt 3 rolls afresh (no route given, dies in room ${seenCode(ses[2])})`);
ok(JSON.stringify(ses[1].items0) !== "{}" && Object.keys(ses[2].items0).filter(i => ITEMS.includes(+i)).length === 0,
  "the clear left P at 0 for the next run: " + JSON.stringify(ses[2].items0));

// the tower number: 1 .. 9, one per layout, kept through the run, back to 0 after the clear
const numOk = [[1, 1], [2, 1], [3, 3], [1, 2]].every(p => LP.picks(SLOTS, LP.number(SLOTS, p)).join() === p.join()) && LP.number(SLOTS, [3, 3]) === 9;
const n1 = (ses[0].items || {})[NUM], n2 = (ses[1].items0 || {})[NUM];
ok(numOk && n1 === LP.number(SLOTS, code(ses[0]).split("-").map(Number)) && n2 === n1 && !(ses[2].items0 || {})[NUM],
  `tower number: attempt 1 rolls ${code(ses[0])} = tower number ${n1}, attempt 2 starts with ${n2}, after the clear ${(ses[2].items0 || {})[NUM] || 0}`);

// over many fresh runs every room comes up, roughly evenly
const count = {};
for (let seed = 1; seed <= 300; seed++) { const r = GD.run(world({}, seed), []); const c = LP.code(ITEMS, r.end.it); if (r.end.it[NUM] !== LP.number(SLOTS, c.split("-").map(Number))) count.bad = 1; count[c] = (count[c] || 0) + 1; }
const per = SLOTS.map((Kk, s) => Array.from({ length: Kk }, (_, v) => Object.entries(count).filter(([c]) => +c.split("-")[s] === v + 1).reduce((a, [, n]) => a + n, 0)));
ok(Object.keys(count).length === 9 && per.flat().every(n => n > 60), `300 fresh runs: all 9 layouts come up; per room ${JSON.stringify(per)}`);

console.log(fails ? `${fails} FAILED` : "all ok");
process.exit(fails ? 1 : 0);
