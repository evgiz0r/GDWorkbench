// tools/cardtower.js -- GDLM 136 House of Cards: a random tower of five floors, dealt as five playing cards (TOWERS.md section C, RANDOM_LAYOUTS.md).
//   node tools/cardtower.js [--check] [--bare] [--costs] [--probe]
// builds levels/gdlm_136_house_of_cards.gdlvl from the plan (tools/cards/plan.js), the measured difficulty of its twenty cards (specs/136_cards_costs.json,
// measured again with --costs) and the hands that may be dealt (tools/cards/deal.js). --check: every hand played through, a careless session of deaths,
// come-backs and a new deal (session, evening).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, readGdlvl, writeGdlvl } = require("./io.js"), PL = require("./cards/plan.js"), LEV = require("./cards/level.js"), DL = require("./cards/deal.js"), LV = require("../lib/lives.js");
const ROOT = path.resolve(__dirname, ".."), NAME = "GDLM 136 house of cards", BASE = "gdlm_136_house_of_cards", COSTS = path.join(ROOT, "specs/136_cards_costs.json");
const beatOf = tick => +((tick / PL.TPS - PL.T0) / PL.PERIOD).toFixed(2);

// a hand played: the planned presses in the real physics, and how far off the planned way he ever is. v = the start values (items, random seed)
function play(plan, world, hand, start = {}) {
  const w = start.itemStart ? Object.assign(world, { itemStart: start.itemStart, rseed: start.rseed }) : world, r = GD.run(w, start.events || LEV.events(plan, hand), start.opts), e = r.path[r.path.length - 1], p = LEV.pathOf(plan, hand); let worst = 0;
  if (!start.events) for (let i = 0; i < Math.min(r.path.length, p.length); i += 5) worst = Math.max(worst, Math.abs(r.path[i].y - p[i].y));
  return { ok: !!r.done, worst: +worst.toFixed(2), tick: e.tick, beat: beatOf(e.tick), at: [Math.round(e.x), Math.round(e.y)], mode: e.mode, why: r.why, killer: r.killer, it: (r.end && r.end.it) || e.it || {} };
}
const fixed = (plan, hand) => { const L = LEV.level(plan, { fixed: hand }); return GD.playWorld(GD.makeWorld(L.objects, L.header)); };

// how hard each card is, as a cost a second. Two measures, because neither is fair to all eight modes alone: the difficulty model v2 (tools/mainhard.js: it
// was fitted on the main levels, prices a ball's flips high and a wave's turns low) and how often a hand that is off by HAND seconds misses one of its clicks
// (every click moved early and late until the run dies within a second). A card's cost is the geometric mean of the two, on the scale of the model.
const HAND = 0.042, FLOWN = new Set(["ship", "wave", "swing", "ufo"]), HOLDS = new Set(["ship", "wave", "robot"]);
const tail = z => { const t = 1 / (1 + 0.3275911 * z / Math.SQRT2), y = z * z / 2; return 0.5 * t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-y); };
function misses(plan, w, hand) {
  const E = LEV.events(plan, hand), P = LEV.pathOf(plan, hand), out = []; GD.run(w, E);
  const lives = (ids, d) => { const ev = E.map((e, i) => ids.includes(i) ? { type: e.type, tick: e.tick + d } : e); for (const i of [ids[0], ids[ids.length - 1] + 1]) if (ev[i] && ev[i - 1] && ev[i].tick <= ev[i - 1].tick) return false; const next = E[ids[ids.length - 1] + 1], fly = FLOWN.has(P[E[ids[0]].tick].mode), until = Math.min(E[ids[0]].tick + 260, fly && next ? next.tick : 1e9), r = GD.run(w, ev, { until }); return r.path[r.path.length - 1].tick >= until - 1; };
  E.forEach((e, i) => { const mode = P[e.tick].mode, tap = !HOLDS.has(mode) && e.type === "press" && E[i + 1] && E[i + 1].type === "release"; if (!HOLDS.has(mode) && e.type !== "press") return; const ids = tap ? [i, i + 1] : [i]; let a = 0, b = 0; while (a < 48 && lives(ids, -(a + 3))) a += 3; while (b < 48 && lives(ids, b + 3)) b += 3; out.push({ t: e.tick / PL.TPS, early: a / PL.TPS, late: b / PL.TPS, cost: -Math.log(1 - Math.min(0.9, tail((a + 1.5) / PL.TPS / HAND) + tail((b + 1.5) / PL.TPS / HAND))) }); });
  return out;
}
function costs(plan, fresh) {
  const key = plan.floors.map(f => f.rooms.map(r => r.way.events.length + ":" + r.way.events.reduce((s, e) => (s * 31 + e.tick) % 1e9, 7)).join(",")).join("|"), old = fs.existsSync(COSTS) && JSON.parse(fs.readFileSync(COSTS, "utf8")); if (old && old.key === key && !fresh) return old.costs;
  const MH = require("./mainhard.js"), model = [0, 1, 2, 3, 4].map(() => []), miss = [0, 1, 2, 3, 4].map(() => []);
  for (let v = 0; v < 4; v++) { const hand = [v, v, v, v, v], w = fixed(plan, hand), A = MH.itemsOf(w, LEV.events(plan, hand)).items, B = misses(plan, w, hand); for (let k = 0; k < 5; k++) { const F = plan.floors[k].F, a = LEV.tickOf(F.bS) / PL.TPS, b = LEV.tickOf(F.bX) / PL.TPS, sum = q => q.filter(i => i.t >= a && i.t < b).reduce((s, i) => s + i.cost, 0) / (b - a); model[k][v] = +sum(A).toFixed(5); miss[k][v] = +sum(B).toFixed(5); } }
  const g = m => Math.exp(m.flat().reduce((s, x) => s + Math.log(x + 1e-4), 0) / 20), u = g(model) / g(miss), out = model.map((row, k) => row.map((x, v) => +Math.sqrt((x + 1e-4) * (miss[k][v] + 1e-4) * u).toFixed(4)));
  fs.writeFileSync(COSTS, JSON.stringify({ key, costs: out, model, miss }) + "\n"); return out;
}

// deaths and come-backs as GD runs them: what the items hold is carried from one attempt to the next, and every attempt draws anew
//   run(n, dieOn)   one attempt with the planned presses of whatever tower it is dealt, until a beat into floor `dieOn` (0-4; none = to the end)
function session(plan, L, hands, seed = 1) {
  const keep = LV.persistentItems(L.objects), I = LV.ITEMS, base = GD.playWorld(GD.makeWorld(L.objects, L.header)); let carry = {};
  const run = (n, dieOn) => { const w = Object.assign(Object.create(Object.getPrototypeOf(base)), base, { itemStart: Object.assign({}, carry), rseed: seed * 1000 + 7 * n }), first = GD.run(w, [], { until: 150 }), e0 = first.path[first.path.length - 1], no = ((first.end || {}).it || {})[LEV.DEAL] || 0, hand = hands[no - 1], C = carry[I.C] || 0; if (!hand) return { no };
    // he comes back on the balcony of floor C: that many ticks later than in the whole run is everything after it
    const b = C ? LEV.balcony(plan, C) : null, off = b ? Math.round(b.t + (e0.x - b.x) / b.dx - e0.tick) : 0, from = b ? plan.floors[C].seam.tick - 3 : 0, stop = dieOn == null ? Infinity : LEV.tickOf(plan.floors[dieOn].F.bS + 5);
    const ev = LEV.events(plan, hand).filter(q => q.tick >= from && q.tick < stop).map(q => ({ tick: q.tick - off, type: q.type })), r = GD.run(w, ev), e = r.path[r.path.length - 1], it = (r.end && r.end.it) || {}; carry = Object.fromEntries(Object.entries(it).filter(([i]) => keep.includes(+i)));
    return { no, hand, back: C, done: !!r.done, tick: e.tick + off, beat: beatOf(e.tick + off), at: [Math.round(e.x), Math.round(e.y)], mode: e.mode, why: r.why, killer: r.killer, hearts: carry[I.L] || 0, next: carry[I.C] || 0, over: carry[I.G] || 0 }; };
  return { run, set: q => { carry = q; }, get: () => carry };
}
// a whole evening: dies on every floor in turn, comes back to it, runs out of hearts, gets a new tower. -> a line for everything that is not as it should be
function evening(plan, L, hands, seed, say) {
  const S = session(plan, L, hands, seed), bad = [], want = (ok, m, r) => { if (!ok) bad.push(m + " " + JSON.stringify(r)); }; let n = 0, r = S.run(n++, 0); const no = r.no, on = [r];
  want(!r.done && r.next === 0 && r.hearts === LEV.LIVES, "a fall on the first floor is free", r); r = S.run(n++, 0); want(r.no === no, "the first floor again, in the same tower", r);
  for (let k = 1; k < LEV.FLOORS; k++) { r = S.run(n++, k); on.push(r); want(r.no === no && r.next === k, `falls on floor ${k + 1}, stays in the tower`, r); }
  r = S.run(n++); on.push(r); want(r.done && r.no === no && r.back === LEV.FLOORS - 1, "comes back on the last floor and finishes the tower", r);
  const seen = []; for (let i = 0; i < 6; i++) { r = S.run(n++, 0); seen.push(r.no); S.set({}); } want(new Set(seen).size > 2, "new towers after a finished one: " + seen, r);
  // out of hearts: two floors up, then nothing but falls on the third
  S.set({}); r = S.run(n++, 2); const was = r.no, left = [r.hearts]; for (let i = 0; i < 6; i++) { r = S.run(n++, r.next || 0 ? r.next : 0); left.push(r.hearts); if (r.no !== was) break; } want(r.no !== was, "no hearts left = a new tower", r);
  if (say) say("evening", seed, "tower", no, "falls:", on.map(q => `${q.back ? "back on " + (q.back + 1) + " " : ""}beat ${q.beat} hearts ${q.hearts}`).join(" | "), "| out of hearts:", left.join(" ")); return bad;
}

function build(plan, o = {}) { const C = costs(plan, o.costs), D = DL.deals(C), L = LEV.level(plan, Object.assign({ hands: D.hands }, o.level)); return { C, D, L }; }
function write(plan, B, o = {}) {
  const A = o.bare ? { objects: B.L.objects, header: B.L.header } : require("./cards/art.js").dress(plan, B.L, B.D), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"), file = path.join(ROOT, "levels", BASE + ".gdlvl"); GD.setField(rec, "k45", "i", PL.SONG); writeGdlvl(file, rec, { header: A.header, objects: A.objects });
  // the viewer deals like the game does: the route kept beside the level is the one for the tower a first start gets there (read back from
  // the file: which card a random trigger picks goes by its place among the objects)
  const F = GD.parseLevel(readGdlvl(file).levelStr), S = GD.run(GD.makeWorld(F.objects, F.header), [], { until: 90 }), no = S.end.it[LEV.DEAL], events = LEV.events(plan, B.D.hands[no - 1]); fs.writeFileSync(file.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events }) + "\n"); return { A, file, no };
}
// copies for a real GD play (tools/playtest.js): the level itself, with the hand laid down before the deal, so the game plays the tower the route is for.
// As few hands as show all twenty cards, and one that starts as a come-back on the third floor
function probes(plan, B, file) {
  const F = readGdlvl(file).level, I = LV.ITEMS, dir = path.join(ROOT, "local/cards/probe"), need = new Set([0, 1, 2, 3, 4].flatMap(k => [0, 1, 2, 3].map(v => k * 4 + v))), out = []; fs.mkdirSync(dir, { recursive: true });
  const put = (name, items, events) => { const objects = F.objects.concat(Object.entries(items).map(([i, n], j) => LEV.add(0.4, 1500 + 30 * j, i, n))), r = GD.run(GD.makeWorld(objects, F.header), events), f = path.join(dir, name + ".gdlvl"); writeGdlvl(f, GD.newRecord("GDLM 136 " + name, ""), { header: F.header, objects }); fs.writeFileSync(f.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events }) + "\n"); out.push(name + (r.done ? "" : " DIES in the sim")); };
  while (need.size) { const news = h => h.filter((v, k) => need.has(k * 4 + v)).length, j = B.D.hands.reduce((b, h, i) => news(h) > news(B.D.hands[b]) ? i : b, 0); if (!news(B.D.hands[j])) break; B.D.hands[j].forEach((v, k) => need.delete(k * 4 + v)); put("hand " + (j + 1), { [LEV.DEAL]: j + 1, [I.S]: 1, [I.L]: LEV.LIVES }, LEV.events(plan, B.D.hands[j])); }
  { const b = LEV.balcony(plan, 2), items = { [LEV.DEAL]: 1, [I.S]: 1, [I.L]: 3, [I.C]: 2 }, w = GD.makeWorld(F.objects.concat(Object.entries(items).map(([i, n], j) => LEV.add(0.4, 1500 + 30 * j, i, n))), F.header), p = GD.run(w, [], { until: 150 }).path, e = p[p.length - 1], off = Math.round(b.t + (e.x - b.x) / b.dx - e.tick); put("back on 3", items, LEV.events(plan, B.D.hands[0]).filter(q => q.tick >= plan.floors[2].seam.tick - 3).map(q => ({ tick: q.tick - off, type: q.type }))); }
  return out;
}
module.exports = { probes, play, fixed, costs, misses, build, session, evening, write, NAME, BASE };
if (require.main === module) {
  const a = process.argv.slice(2), has = k => a.includes(k), t0 = Date.now(), say = (...m) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + "s", ...m), plan = PL.cached(); let bad = 0;
  for (let v = 0; v < 4; v++) { const h = [v, v, v, v, v], r = play(plan, fixed(plan, h), h); bad += !r.ok; say(PL.SUITS[v].padEnd(9), r.ok ? "clears, off the plan by at most " + r.worst : "DIES " + JSON.stringify(r)); }
  const B = build(plan, { costs: has("--costs") }), { C, D, L } = B;
  C.forEach((row, k) => say("floor " + (k + 1), row.map((c, v) => `${DL.rankName(D.ranks[k][v])} of ${PL.SUITS[v]} ${c.toFixed(3)} (${D.seen[k][v]}x)`).join("   ")));
  say(`${D.hands.length} hands of ${D.allowed} fair ones; cost ${D.lo.toFixed(3)} to ${D.hi.toFixed(3)} (unchecked deals: ${D.all.lo.toFixed(3)} to ${D.all.hi.toFixed(3)}); points ${Math.min(...D.points)}-${Math.max(...D.points)}`);
  if (has("--check")) { D.hands.forEach((h, i) => { const r = play(plan, fixed(plan, h), h); if (!r.ok) { bad++; say("!! hand", i + 1, JSON.stringify(r)); } }); say("every hand played"); }
  for (let i = 1; i <= (has("--check") ? 6 : 1); i++) for (const m of evening(plan, L, D.hands, i, say)) { bad++; say("!!", m); }
  const W = write(plan, B, { bare: has("--bare") }); say(`${W.A.objects.length} objects`, JSON.stringify(W.A.counts || {}), "tower", W.no, "in the viewer", path.relative(ROOT, W.file)); if (has("--probe")) say("for GD, in local/cards/probe:", probes(plan, B, W.file).join(", ")); process.exitCode = bad ? 1 : 0;
}
