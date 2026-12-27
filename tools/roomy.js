// node tools/roomy.js <n ...> [--fix] [--from s --to s] [--under 7] [--jobs 4] [--mins 10] [--debug]   -- hard timings where an easy line is right there
//   Evgeni watching the main levels (2026-12-27), Can't Let Go: "you do some crazy jump instead of falling ... the most unneeded timing
//   ever", "instead of dropping and using an orb, you do some hard timing". For every press of a main level's route in a mode played off
//   the ground whose room on its tighter side is under `--under` ticks (7 = 29 ms) the stretch round it is played again by
//   lib/roomyline.js; a line with clearly more room is printed as HARD FOR NOTHING (exit 1), and --fix takes it (local/official_NN.json;
//   then node tools/mains.js export). The last spot of the level goes first: a route that leans on a one-tick press later on cannot be
//   changed before it. Module: check(GD, w, events, {fix, from, to, under}) -> {events, spots}. ~5-40 s a level. Test: node tests/roomyline.js
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js"); Object.assign(GD, require("../lib/natural.js"));
const RL = require("../lib/roomyline.js"), { solveSeeded } = require("./seedsolve.js"), { seedsOf } = require("./routefix.js");
const CF = require("../lib/calmfly.js"), FH = require("../lib/flyhand.js");
const ROOT = path.join(__dirname, ".."), TPS = 240, tag = n => String(n).padStart(2, "0");
const GROUND = { cube: 1, ball: 1, robot: 1, spider: 1 }, UNDER = 7, TAP = 14, SPOT_MS = 12000;

// how hard a stretch is: each press by its tighter side, steep near nothing (a line with three easy presses beats one of a tick)
const hard = RL.hardOf;
const room = (w, ev, from, to, cap) => RL.roomOf(GD, w, ev, { from, to, cap, live: cap ? 300 : 480 });
const clears = (w, ev) => { const r = GD.run(w, ev); return r.done && !GD.skipCheck(w, r.path, ev) ? r : null; };

const mender = w => v => { const q = solveSeeded(w, seedsOf(v), { repairMs: 8000, maxRepairs: 3 }); return q.ok ? q.events : null; };

// each press in [from, to) moved to the middle of its room and long holds that do nothing let go like a tap
function settle(w, events, from, to) {
  let ev = events.map(e => ({ ...e })), best = hard(room(w, ev, from, to, 16));
  for (let i = 0; i < ev.length; i++) {
    if (ev[i].type !== "press" || ev[i].tick < from || ev[i].tick >= to || !ev[i + 1] || ev[i + 1].tick - ev[i].tick <= TAP + 6) continue;
    for (const len of [TAP, 24, 40, 60]) { if (ev[i].tick + len >= ev[i + 1].tick) break; const v = ev.map(e => ({ ...e })); v[i + 1].tick = v[i].tick + len;
      if (!clears(w, v)) continue; const h = hard(room(w, v, from, to, 16)); if (h <= best + 0.3) { ev = v; best = Math.min(best, h); break; } }
  }
  for (let pass = 0; pass < 2; pass++) for (const x of room(w, ev, from, to)) {
    const d = Math.round((Math.min(x.late, 24) - Math.min(x.early, 24)) / 2); if (!d) continue;
    const i = ev.findIndex(e => e.type === "press" && e.tick === x.tick); if (i < 0) continue;
    const v = ev.map(e => ({ ...e })); v[i].tick += d; if (v[i + 1]) v[i + 1].tick = Math.min(v[i + 1].tick + d, v[i + 2] ? v[i + 2].tick - 4 : Infinity);
    if ((v[i - 1] && v[i].tick <= v[i - 1].tick + 3) || !clears(w, v)) continue;
    const h = hard(room(w, v, from, to, 16)); if (h < best - 0.05) { ev = v; best = h; }
  }
  return { ev, hard: best };
}

function check(GD_, w, events, o) {
  o = o || {}; const debug = o.debug || (() => {}), spots = [], under = o.under || UNDER;
  const mend = mender(w);
  let ev = events; const tried = new Set();
  const base = GD.run(w, ev); if (!base.done) return { events, spots, dies: true };
  const tightOf = () => room(w, ev, o.from, o.to, 16).filter(x => GROUND[x.mode] && Math.min(x.early, x.late) < under && !tried.has(x.tick)).reverse();
  // a new line can leave a tight press of its own, so with --fix the level is gone through again (3 times at most)
  for (let pass = 0, before = null; pass < (o.fix ? 3 : 1) && before !== ev; pass++) { before = ev; for (const x of tightOf()) {
    tried.add(x.tick);
    const path = GD.run(w, ev).path, i = ev.findIndex(e => e.type === "press" && e.tick === x.tick); if (i < 0) continue;
    // from the press before (it may be the one to change), 2 s back at most, in one of the modes played off the ground
    const P = ev.filter(e => e.type === "press").map(e => e.tick), k = P.indexOf(x.tick);
    const lines = [], until = Date.now() + SPOT_MS; let easy = false;   // a line with room all along: the wider stretches are not asked
    for (const back of [0, 1, 2]) {
      let from = Math.max(x.tick - TPS * 2.5, (P[k - back] || 0) - 40, 1), last = 0; for (let t = x.tick; t >= from; t--) if (!GROUND[path[t].mode] || path[t].dashing) { from = t + 1; break; }
      if (!easy) for (const far of [Math.max(60, P[k + 1] - x.tick < 360 ? P[k + 1] - x.tick + 60 : 0), 480, 840]) {
        const to = x.tick + far; if (to <= last || Date.now() > until || path.slice(x.tick, to).some(s => !GROUND[s.mode])) continue;
        const r = RL.roomy(GD, w, ev, { from, to, mend }); if (!r) continue;
        last = r.back; const shift = r.shift, end = r.back + 240, was = hard(room(w, ev, from, end, 16)), now = hard(room(w, r.events, from, end, 16));
        lines.push({ from, back: r.back, shift, end, was, now, ev: r.events }); debug(`  ${x.tick}, ${from}-${r.back}: ${was.toFixed(1)} -> ${now.toFixed(1)}`);
        if (now < was - 2 && !room(w, r.events, from, r.back, 16).some(y => Math.min(y.early, y.late) < under)) { easy = true; break; }
      }
    }
    // the two most promising lines, each press put in the middle of its room
    let best = null;
    for (const c of lines.sort((p, q) => (p.now - p.was) - (q.now - q.was)).slice(0, 2)) {
      c.ev = settle(w, c.ev, c.from, c.back).ev; c.now = hard(room(w, c.ev, c.from, c.end, 16));
      if (c.now < c.was - 2 && (!best || c.now - c.was < best.now - best.was)) best = c;
    }
    const row = { tick: x.tick, sec: +(x.tick / TPS).toFixed(2), block: +(GD.worldXY(path[x.tick])[0] / 30).toFixed(1), mode: x.mode, room: [x.early, x.late] };
    if (best) { Object.assign(row, { from: best.from, to: best.back, shift: best.shift, was: +best.was.toFixed(1), now: +best.now.toFixed(1),
      line: room(w, best.ev, best.from, best.back).map(y => [y.tick, y.early, y.late]) }); if (o.fix) { ev = best.ev; Object.defineProperty(row, "ev", { value: ev }); } }
    spots.push(row); if (o.each) o.each(row, ev);
  } }
  return { events: ev, spots };
}

// the lines found by the parts of a level (each part began from the same route), put into it one after another, where it still clears. A line
// can leave the rest of the level a tick or two ahead (shift): the lines of the other parts behind it move along
function join(w, events, rows) {
  let ev = events, n = 0; const moves = [];
  for (const x of rows) {
    const off = moves.reduce((m, q) => m + (q.at <= x.from && (q.taken ? q.part !== x.part : q.part === x.part) ? (q.taken ? q.d : -q.d) : 0), 0);
    const from = x.from + off, to = x.to + off, d = x.shift || 0;
    let v = ev.filter(e => e.tick < from).concat(x.ev.map(e => ({ ...e, tick: e.tick + off })), ev.filter(e => e.tick >= to).map(e => ({ ...e, tick: e.tick + d })));
    const order = !v.some((e, i) => i && (e.type === v[i - 1].type || e.tick <= v[i - 1].tick)); if (order && !clears(w, v)) v = RL.nudge(GD, w, v, to + d) || v;
    const taken = order && !!clears(w, v) &&
      hard(room(w, v, from - 240, to + 240 + d, 16)) < hard(room(w, ev, from - 240, to + 240, 16)) - 1;
    if (d) moves.push({ at: x.to, d, part: x.part, taken }); if (taken) { ev = v; n++; }
  }
  return { events: ev, taken: n };
}

// the flights, each found on its own from the same route: the old inputs behind a flight move along when it leaves a speed portal a tick sooner
function joinFlights(w, events, rows) {
  let ev = events, n = 0; const moves = [];
  for (const x of rows.slice().sort((a, b) => b.from - a.from)) {
    const N = x.ev, d = N[N.length - 1].tick - events[events.length - 1].tick; let k = 0;
    while (k < N.length && k < events.length && N[N.length - 1 - k].tick - d === events[events.length - 1 - k].tick && N[N.length - 1 - k].type === events[events.length - 1 - k].type) k++;
    let i = 0; while (i < N.length - k && i < events.length - k && N[i].tick === events[i].tick && N[i].type === events[i].type) i++;
    const cutA = i < events.length ? events[i].tick : Infinity, a = Math.min(cutA, N[i] ? N[i].tick : Infinity), b = k ? events[events.length - k].tick : Infinity;
    const v = ev.filter(e => e.tick < a).concat(N.slice(i, N.length - k), ev.filter(e => e.tick >= b).map(e => ({ ...e, tick: e.tick + d })));
    if (v.some((e, j) => j && (e.type === v[j - 1].type || e.tick <= v[j - 1].tick)) || !clears(w, v)) continue;
    ev = v; n++; if (d) moves.push([b, d]);
  }
  // shift(t): how far the inputs round tick t of the old route moved
  return { events: ev, taken: n, shift: t => moves.reduce((m, [b, d]) => m + (t >= b ? d : 0), 0) };
}

// what tools/tight.js --fix does last, for the new lines too: jumps that do nothing go, taps a hold takes become the hold
function tidy(w, events) {
  let ev = events; const keep = v => { if (JSON.stringify(v) !== JSON.stringify(ev) && clears(w, v)) ev = v; };
  keep(GD.dropPointless(w, ev, GD.run(w, ev).path)); keep(require("../lib/difficulty.js").holdRoute(w, ev).events || ev);
  return ev;
}

module.exports = { check, join, joinFlights, tidy, hard, settle };
if (require.main === module) (async () => {
  const a = process.argv.slice(2), opt = (k, d) => a.includes("--" + k) ? +a[a.indexOf("--" + k) + 1] : d;
  const valued = new Set(["--from", "--to", "--under", "--jobs", "--mins"].flatMap(k => a.includes(k) ? [a.indexOf(k) + 1] : []));
  const fix = a.includes("--fix"), jobs = opt("jobs", 4), part = process.env.GDLM_ROOMY_PART, under = opt("under", UNDER);
  const say = x => `   ${x.sec} s block ${x.block} ${x.mode} room -${x.room[0]} +${x.room[1]}` + (x.now !== undefined ? `  ${x.was} -> ${x.now}: ${x.line.map(y => `${(y[0] / TPS).toFixed(2)}(-${y[1]} +${y[2]})`).join(" ")}` : "");
  let bad = 0;
  for (const n of a.filter((x, i) => /^\d+$/.test(x) && !valued.has(i)).map(Number)) {
    const file = path.join(ROOT, "local", `official_${tag(n)}.json`), doc = JSON.parse(fs.readFileSync(file, "utf8")), t0 = Date.now();
    const L = GD.parseLevel(doc.level), w = GD.playWorld(GD.makeWorld(L.objects, L.header)), events = doc.solution.events, r = GD.run(w, events);
    if (!r.done) { console.log(`main ${n}: the route dies`); bad++; continue; }
    const from = opt("from", 0) * TPS, to = Math.min(opt("to", 1e6) * TPS, r.path.length);
    if (part && part[0] === "f") {   // one flight, for the parent
      const [lo, hi] = part.slice(1).split("-").map(Number), q = CF.ease(GD, w, events, { from: lo, to: hi, hand: FH, mend: mender(w), debug: a.includes("--debug") ? m => console.error(lo + m) : null });
      console.log(JSON.stringify({ from: lo, to: hi, ...(q ? { was: q.was, now: q.now, presses: q.presses, ev: q.events } : {}) })); continue;
    }
    if (part) {   // one part of a level, for the parent: a line of JSON per tight press
      const [lo, hi] = part.split("-").map(Number), debug = a.includes("--debug") ? m => console.error(m) : null;
      check(GD, w, events, { fix: true, from: lo, to: hi, under, debug, each: x => console.log(JSON.stringify(Object.assign({}, x, x.ev ? { ev: x.ev.filter(e => e.tick >= x.from && e.tick < x.to) } : {}))) });
      continue;
    }
    // the level in jobs parts with about as many tight presses each
    const tight = room(w, events, from, to, 16).filter(x => GROUND[x.mode] && Math.min(x.early, x.late) < under).map(x => x.tick), per = Math.ceil(tight.length / jobs), cuts = [from];
    for (let i = per; i < tight.length; i += per) cuts.push(tight[i]); cuts.push(to);
    // every flight first (hardest to join later), then the parts: jobs of them at a time
    const flights = CF.stretches(GD, w, events).filter(x => (x.mode === "wave" || x.mode === "ship") && x.to - x.from >= 100 && x.from >= from && x.from < to), rows = [], flown = [];
    const modeAt = new Map(flights.map(x => [x.from, x.mode]));
    const todo = flights.map(x => "f" + x.from + "-" + x.to).concat(tight.length ? cuts.slice(1).map((hi, i) => cuts[i] + "-" + hi) : []);
    // a level gets `mins` minutes: then the parts stop and what they found so far is joined
    const kids = new Set(), stop = setTimeout(() => { todo.length = 0; for (const c of kids) c.kill(); console.log(`   ${opt("mins", 10)} min are over: the rest is left for another run`); }, opt("mins", 10) * 60000);
    const lane = async () => { while (todo.length) { const p = todo.shift(); await new Promise(ok => {
      const c = require("child_process").spawn(process.execPath, [__filename, String(n), "--under", String(under), ...(a.includes("--debug") ? ["--debug"] : [])], { windowsHide: true, stdio: ["ignore", "pipe", "inherit"], env: Object.assign({}, process.env, { GDLM_ROOMY_PART: p }) }); kids.add(c);
      let buf = ""; c.stdout.on("data", d => { buf += d; let k; while ((k = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, k); buf = buf.slice(k + 1); if (l[0] !== "{") continue; const x = JSON.parse(l);
        if (p[0] === "f") { if (x.ev) { flown.push(x); console.log(`   ${(x.from / TPS).toFixed(2)}-${(x.to / TPS).toFixed(2)} s ${modeAt.get(x.from)}: an unsteady hand dies ${x.was} -> ${x.now}, presses ${x.presses.join(" -> ")}`); } } else { x.part = p; rows.push(x); console.log(say(x)); } } });
      c.on("close", () => { kids.delete(c); ok(); }); }); } };
    await Promise.all(Array.from({ length: jobs }, lane)); clearTimeout(stop);
    const easy = rows.filter(x => x.now !== undefined), g = join(w, events, easy); bad += easy.length + flown.length;
    // a flight's inputs are kept as they differ from the old route, so the flights go into that, then the lines
    const f = joinFlights(w, events, flown), q = join(w, f.events, easy.map(x => { const d = f.shift(x.from); return { ...x, from: x.from + d, to: x.to + d, ev: x.ev.map(e => ({ ...e, tick: e.tick + d })) }; }));
    console.log(`main ${n}: ${tight.length} tight presses, ${easy.length} HARD FOR NOTHING, ${flown.length} of ${flights.length} flights have a roomier way${fix ? `, ${f.taken} flights and ${q.taken} of ${g.taken} lines taken: hard ${hard(room(w, events, from, to, 16)).toFixed(0)} -> ${hard(room(w, q.events, from, to, 16)).toFixed(0)}` : ""}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (fix && (q.taken || f.taken)) {
      const T = require("./tight.js"), baits = T.decoysOf(doc.solution), own = T.ownOf(doc.solution);
      doc.solution.events = tidy(w, q.events); const key = T.routeKey(doc.solution.events);
      // what is known of the level's bait orbs and its own tight spots stays with the route
      doc.solution.decoyOrbs = { key, orbs: baits }; doc.solution.ownTight = { key, blocks: own };
      doc.solution.roomy = { at: new Date().toISOString(), spots: easy.map(({ ev, ...x }) => x), flights: flown.map(({ ev, ...x }) => x) }; fs.writeFileSync(file, JSON.stringify(doc));
    }
  }
  process.exit(bad && !fix && !part ? 1 : 0);
})();
