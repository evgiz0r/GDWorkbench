// node tools/roomsolve.js <level | id> <route.json> [--out f.json] [--seed N] [--max-rooms 6]
//   GLUNGUS's minigame rooms played by the sim itself (GDLM_ROOMS=1 is set here; knowledge/levels/glungus_rooms.md).
//   Replays the route; when the player dies in a room (fishing / duel / hockey / rhythm, found by where it stands), tries
//   that room's families of play from the tick it arrived -- the way a person plays it (fishing: tap the marker up at a
//   steady rate and press player 2's button once; duel: a hold or a tap after the draw; hockey: steer the goalie;
//   rhythm: player 1's / player 2's button on the notes) -- keeps the first that leaves the room alive, and goes on to
//   the next room. Writes the route with the rooms' presses (player 2's as {tick, type, p2: true}) to --out.
//   The rooms are random (hub pick, fish depth, the duel's draw, the cat's patterns): a route is the answer to ONE roll,
//   the roll of the sim's seed (--seed sets the level's random seed: every seed is another set of rolls).
//   Each trial steps from a copy of the state at the room's arrival, not from tick 0 (a whole-level replay is ~8 s).
"use strict";
if (require.main === module) require("./heavy.js").claim();
process.env.GDLM_ROOMS = "1";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const G = require("../lib/physics.js");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
if (a.length < 2) { console.log("usage: node tools/roomsolve.js <level | id> <route.json> [--out f.json] [--seed N]"); process.exit(2); }
let src = a[0];
if (/^\d+$/.test(src)) src = path.join(__dirname, "..", "local", "community", src + ".gdlvl");
const L = GD.parseLevel(readGdlvl(src).levelStr), W = G.makeWorld(L.objects, L.header);
if (opt("--seed", null) != null) W.rseed = +opt("--seed");
const R = JSON.parse(fs.readFileSync(a[1], "utf8")), base = ((R.runs ? R.runs[0] : R).events || []).filter(e => e.type === "press" || e.type === "release");
const out = opt("--out", path.join(__dirname, "..", "local", "demons", "glungus_rooms", "roomsolve.json"));
const maxRooms = +opt("--max-rooms", 8);

// the rooms: where the player stands in each (arrival spots, glungus_rooms.md)
const ROOMS = [
  { name: "fishing", x: 14836, y: 6465 }, { name: "duel", x: 15901, y: 6400 },
  { name: "hockey", x: 16996, y: 6407 }, { name: "rhythm", x: 18150, y: 6472 }];
const roomAt = s => ROOMS.find(r => Math.abs(G.worldXY ? G.worldXY(s)[0] - r.x : s.x - r.x) < 25 && Math.abs(s.y - r.y) < 60);

const cloneS = p => { const c = { ...p }; c.used = (p.used || []).slice(); return c; };
// step from state s0 (a path entry) with events from its tick on; stop at maxT or once out of `room` for good
function runFrom(s0, events, held0, maxT, room) {
  const ev = new Map(), ev2 = new Map();
  for (const e of events) (e.p2 ? ev2 : ev).set(e.tick, e.type);
  const s = cloneS(s0); let held = held0, held2 = false, left = -1;
  while (!s.dead && !s.done && s.tick < maxT) {
    const e = ev.get(s.tick); let press = false;
    if (e === "press") { press = true; held = true; } if (e === "release") held = false;
    const e2 = ev2.get(s.tick);
    if (e2 || held2) { const p2press = e2 === "press"; if (p2press) held2 = true; if (e2 === "release") held2 = false; G.step(W, s, { press, held, p2press, p2held: held2 }); }
    else G.step(W, s, { press, held });
    if (room && left < 0 && roomAt(s) !== room) left = s.tick;
    if (room && left >= 0 && s.tick > left + 120) break;   // out of the room and alive 0.5 s later
  }
  return { s, dead: s.dead, why: s.why, left };
}
const tap = (t, n, p2) => [{ tick: t, type: "press", p2: p2 || undefined }, { tick: t + (n || 4), type: "release", p2: p2 || undefined }];
const taps = (t0, t1, every, p2) => { const o = []; for (let t = t0; t < t1; t += every) o.push(...tap(t, 4, p2)); return o; };

// families of play per room, in the order a person would try them; each a list of events from the arrival tick t0
function* families(name, t0) {
  // fishing: tap the marker up, and press player 2's button as soon as a catch listener appears (one listener group at a time)
  if (name === "fishing") for (const every of [30, 24, 36]) for (const lag of [2, 6]) yield { what: `P1 tap every ${every} until the catch, P2 on a listener +${lag}`, listen: lag, p1every: every, once: true };
  if (name === "duel") {
    yield { what: "P1 hold", ev: [{ tick: t0 + 8, type: "press" }, { tick: t0 + 600, type: "release" }] };
    for (const every of [24, 12, 36]) yield { what: `P1 tap every ${every}`, ev: taps(t0 + 8, t0 + 600, every) };
    for (let d = 60; d <= 500; d += 4) yield { what: `P1 tap at +${d}`, ev: tap(t0 + d) };
  }
  if (name === "hockey") {
    yield { what: "nothing", ev: [] };
    for (let h = 20; h <= 200; h += 20) yield { what: `P2 hold ${h}`, ev: [{ tick: t0 + 10, type: "press", p2: true }, { tick: t0 + 10 + h, type: "release", p2: true }] };
    for (const every of [30, 60, 90]) for (const n of [10, 20, 40]) { const o = []; for (let t = t0 + 10; t < t0 + 680; t += every) o.push({ tick: t, type: "press", p2: true }, { tick: t + n, type: "release", p2: true }); yield { what: `P2 hold ${n} every ${every}`, ev: o }; }
  }
  if (name === "rhythm") {
    // the notes: press a column's button after a listener for it appears (glungus_rooms.md "Rhythm"). Mid-window first: a note
    // stays in its zone ~22 ticks, and GD reached the room 2 ticks after the sim, so lag 0 missed every note there (2026-12-18)
    for (const lag of [8, 10, 6, 12, 4, 16, 0]) yield { what: `on the notes, lag ${lag}`, listen: lag, each: true };
    for (const every of [30, 20, 45]) yield { what: `both buttons every ${every}`, ev: taps(t0 + 8, t0 + 2400, every).concat(taps(t0 + 23, t0 + 2400, every, true)) };
  }
}
// rhythm by listening: step tick by tick and press the button of each NEW player-only touch listener
// f.only = press only for listeners of that target group; f.once = one press of player 2's then listen no more; f.p1every =
// player 1 taps at that rate meanwhile (fishing's marker)
function runListen(s0, held0, f, maxT) {
  const lag = f.listen, s = cloneS(s0), T = W.trig, ev = [], t0 = s0.tick, seen = new Set(), room0 = roomAt(s0);
  let done2 = false;
  let prev = new Set(s.tlis || []), q = [], held = held0, h2 = false, rel = new Map(), left = -1;
  while (!s.dead && !s.done && s.tick < maxT) {
    const now = s.tlis || [];
    for (const k of now) if (!prev.has(k)) { const t = T.list[k]; seen.add(t.group);
      if (f.only !== undefined && t.group !== f.only) continue;
      if (f.p1every && !t.p2only) continue;
      if ((t.p1only || t.p2only) && !(f.once && done2)) { q.push([s.tick + lag, t.p2only ? 2 : 1]); if (t.p2only && f.once) done2 = true; } }
    if (f.p1every && !done2 && s.tick >= t0 + 8 && s.tick < t0 + 640 && (s.tick - t0 - 8) % f.p1every === 0) q.push([s.tick, 1]);
    prev = new Set(now);
    if (process.env.ROOMDBG > 1 && q.length) console.log("    q", s.tick, JSON.stringify(q.slice(0, 3)));
    let press = false, p2press = false;
    for (const [tk, who] of q) if (tk === s.tick) { if (who === 1) { press = true; held = true; rel.set(s.tick + 4, 1); ev.push(...tap(s.tick)); } else { p2press = true; h2 = true; rel.set(s.tick + 4 + 0.5, 2); ev.push(...tap(s.tick, 4, true)); } }
    q = q.filter(([tk]) => tk > s.tick);
    if (rel.get(s.tick) === 1) held = false; if (rel.get(s.tick + 0.5) === 2) h2 = false;
    G.step(W, s, { press, held, p2press, p2held: h2 });
    if (left < 0 && roomAt(s) !== room0) left = s.tick;
    if (left >= 0 && s.tick > left + 120) break;
  }
  return { s, dead: s.dead, why: s.why, left, ev, seen };
}

// play the route on from a checkpoint (the last room's arrival), keeping only the state of the arrival in the room the player
// is in now: a whole path of the 82k-object level ran out of memory
function track(ck, events) {
  const ev = new Map(), ev2 = new Map();
  for (const e of events) if (e.tick >= ck.s.tick) (e.p2 ? ev2 : ev).set(e.tick, e.type);
  const s = cloneS(ck.s); let held = ck.held, held2 = false, inRoom = null, arr = null, max = G.maxTicksOf(W);
  while (!s.dead && !s.done && s.tick < max) {
    const rm = roomAt(s);
    if (rm !== inRoom) { inRoom = rm; arr = rm ? { s: cloneS(s), held } : null; }
    const e = ev.get(s.tick); let press = false;
    if (e === "press") { press = true; held = true; } if (e === "release") held = false;
    const e2 = ev2.get(s.tick);
    if (e2 || held2) { const p2press = e2 === "press"; if (p2press) held2 = true; if (e2 === "release") held2 = false; G.step(W, s, { press, held, p2press, p2held: held2 }); }
    else G.step(W, s, { press, held });
  }
  return { s, arr, room: roomAt(s) };
}
let events = base.slice(), log = [], ck = { s: G.startState(W), held: false };
for (let round = 0; round < maxRooms; round++) {
  const r = track(ck, events), endS = r.s, room = r.room;
  console.log(`round ${round}: ${endS.done ? "CLEARS" : endS.why} at tick ${endS.tick}, x ${endS.x.toFixed(0)} y ${endS.y.toFixed(0)}${room ? " in the " + room.name + " room" : ""}`);
  if (endS.done || !room || !r.arr) break;
  const s0 = r.arr.s, t0 = s0.tick, held0 = r.arr.held, before = events.filter(e => e.tick < t0), maxT = t0 + 3600;
  ck = r.arr;
  if (process.env.ROOMDBG) console.log("   t0", t0, "s0", s0.x.toFixed(1), s0.y.toFixed(1), "held0", held0, "tlis", (s0.tlis || []).length);
  let won = null, tries = 0;
  for (let f of families(room.name, t0)) {
    tries++;
    let res = f.listen !== undefined ? runListen(s0, held0, f, maxT) : runFrom(s0, f.ev, held0, maxT, room);
    if (process.env.ROOMDBG) console.log("   ", f.what, res.dead ? "dies " + res.s.tick : "lives", res.seen ? [...res.seen].join(",") : "");
    // a listener family that loses: try it again on each listener group alone (the catch, not the miss)
    // the groups come from a pass that presses for no listener (a press on the miss listener hides the catch's: fishing)
    let groups = [];
    if (res.dead && f.listen !== undefined && f.only === undefined) { tries++; groups = [...runListen(s0, held0, { ...f, only: -1 }, maxT).seen, ...res.seen].filter((g, i, A) => A.indexOf(g) === i); }
    if (process.env.ROOMDBG && groups.length) console.log("    listener groups", groups.join(","));
    for (const g of groups) {
      tries++; const r2 = runListen(s0, held0, { ...f, only: g }, maxT);
      if (process.env.ROOMDBG) console.log("      only", g, r2.dead ? "dies " + r2.s.tick : "lives", "left", r2.left, JSON.stringify(r2.ev.filter(e => e.p2)));
      if (!r2.dead && r2.left >= 0) { res = r2; f = { ...f, what: f.what + ` (group ${g} only)` }; break; } }
    if (!res.dead && res.left >= 0) { won = { ...f, ev: f.ev || res.ev, left: res.left }; break; }
  }
  if (!won) { console.log(`  ${room.name}: no family wins (${tries} tried) -- stopping`); log.push({ room: room.name, t0, won: false, tries }); break; }
  console.log(`  ${room.name} from tick ${t0}: "${won.what}" wins (${tries} tried), out at ${won.left}`);
  log.push({ room: room.name, t0, won: won.what, tries, left: won.left });
  events = before.concat(won.ev.filter(e => e.tick >= t0)).sort((x, y) => x.tick - y.tick || (x.type === "release" ? -1 : 1));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ level: a[0], seed: W.rseed || 0, rooms: log, events }, null, 0));
}
console.log(`rooms: ${log.map(l => l.room + (l.won ? " ok" : " LOST")).join(", ")}; route -> ${out}`);
