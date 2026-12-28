// node tools/beamroute.js <n | c<id>> [--from-tick T | --back 400] [--beam 14] [--secs 60] [--step 3] [--miny Y] [--route f.json] [--out f.json]
//   --any: a portal may be passed by (a trap: Stalemate Redux, ICE Carbon Diablo X); prints the ones passed, a GD play decides.
//   --miny Y: a run that comes below height Y ends there (where a missed platform drops it onto a floor it can run along for a long way, to a wall: Silent Club).
//   --route: carry on from that route (an earlier run's --out) instead of the saved one.
//   A stuck level's saved route (local/difficulty/) kept up to tick T, then carried on by a beam of routes: each round adds
//   one press to every route of the beam (every --step ticks between its last input and where it dies, a few hold lengths by
//   mode), counts one that skips a portal only up to that portal, and keeps --beam that end in different places: half the
//   furthest, half those that held on (stood on or used something) furthest; presses are tried from --back ticks before the death, and from before a long fall;
//   three rounds with nothing gained: the last presses taken back and a wider beam. Where
//   tools/greedyroute.js keeps one route and so walks into every trap, a beam holds the branch that dies earlier but goes on.
//   Prints a line a round (peek any time) and writes the best route so far to --out (local/tmp/beam_<key>.json); saves nothing
//   else. Says SEARCH when it gets past the saved stop (the way was there, the search lost it) and STUCK when it does not
//   (look at the physics there first).
//   Why (2026-12-25, keep it moving 152388952): the solve ended by itself at 21.7 % on "skipped a portal"; the way down
//   to that portal was there all the time, four presses further it was past it. DIFFICULTY.md "Run 14".
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";   // a level ends where GD ends it: 40 past its last object (lib/physics.js ENDCUT)
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const DS = require("./difficulty_solve.js");
const TAP = [3], HOLD = [3, 9, 18, 32, 55], HOLDS = { cube: [3, 30], ball: TAP, spider: TAP, ufo: TAP, bird: TAP, robot: [3, 20, 50], ship: HOLD, wave: HOLD, dart: HOLD, swing: TAP };

// the no-skip rule as the sweep has it: a portal the run never came within REACH units of (a picture of one, or another
// way's) is no requirement; skipCheck alone, with nothing to ignore, counts those too
const REACH = 60;
function skips(w, p, events, far) {
  for (let k = 0; k < 200; k++) {
    const sk = GD.skipCheck(w, p, events, far); if (!sk) return null;
    const b = w.items.find(q => q.o === sk.killer), h = 15; if (!b || far.has(b.i)) return sk;
    if (p.some(s => s && s.x + h > b.x0 - REACH && s.x - h < b.x1 + REACH && s.y + h > b.y0 - REACH && s.y - h < b.y1 + REACH)) return sk;
    far.add(b.i);
  }
  return null;
}

// how far the run had come when it last stood on something or used an orb, pad or portal (flying modes: to its end)
function lastHold(p) {
  for (let i = p.length - 1; i > 0; i--) { const s = p[i]; if (s && (s.grounded || s.act || HOLDS[s.mode] === HOLD || s.mode === "ufo" || s.mode === "bird" || s.mode === "swing")) return { x: GD.progressX(s), tick: i }; }
  return { x: 0, tick: 0 };
}

// carry `base` (events) on in world `w`; opts: {beam, secs, step, back, onRound(round, best)} -> {best: {x, y, mode, why, done, events}, rounds}
function beam(w, base, opts = {}) {
  let B = opts.beam || 14;
  const step = opts.step || 3, back = opts.back || 260, t0 = Date.now(), over = () => Date.now() - t0 > 1000 * (opts.secs || 60);
  const play = events => { const r = GD.run(w, events, { keepStates: true }), p = r.path;
    if (opts.low !== undefined) { const i = p.findIndex((s, k) => k > (base.length ? base[base.length - 1].tick : 0) && s.y < opts.low); if (i > 0) { p.length = i + 1; r.done = false; r.why = "too low"; } }
    const l = p[p.length - 1];
    return { events, p, done: !!r.done && !r.dead, why: r.why || l.why || "", x: GD.progressX(l), y: l.y, mode: l.mode, tick: p.length - 1 }; };
  const cutAt = (c, at, why) => { const i = Math.max(1, c.p.indexOf(at)), l = c.p[i]; return { ...c, p: c.p.slice(0, i + 1), done: false, why, x: GD.progressX(l), y: l.y, mode: l.mode, tick: i }; };
  let floor = base.length ? base[base.length - 1].tick + 1 : 1;
  // portals the base itself passed (excused by the solve that made it) are not held against the ones carried on
  const known = new Set();
  for (let sk; (sk = GD.skipCheck(w, play(base).p, base, known)); ) { const b = w.items.find(q => q.o === sk.killer); if (!b || known.has(b.i)) break; known.add(b.i); }
  // orbs on one spot (levels of GD 1.9: yellow, pink and blue in one): each takes a click of its own, so where a press takes one of a stack it is tried as two, three
  // and four quick clicks as well (Silent Club 462797, 49.0 %: three stacks in a row, 2026-12-28)
  const orbs = w.items.filter(b => b.kind === "orb").sort((p, q) => p.x0 - q.x0), stacks = orbs.filter((b, i) => [i - 3, i - 2, i - 1, i + 1, i + 2, i + 3].some(j => orbs[j] && Math.abs(orbs[j].x0 - b.x0) < 12 && Math.abs(orbs[j].y0 - b.y0) < 12));
  const stacked = s => s && stacks.some(b => b.x0 < s.x + 20 && b.x1 > s.x - 20 && b.y0 < s.y + 40 && b.y1 > s.y - 40);
  const clicks = (t, n) => { const e = []; for (let k = 0; k < n; k++) e.push({ tick: t + 2 * k, type: "press" }, { tick: t + 2 * k + 1, type: "release" }); return e; };
  let front = [play(base)], best = front[0], rounds = 0, still = 0, cut = 0, top = -Infinity;
  while (!over() && !best.done) {
    const out = [];
    for (const b of front) {
      const last = b.events.length ? b.events[b.events.length - 1].tick : 0;
      // from --back ticks before the death, and from before a long fall: the press it lacks is where it last held on
      for (let t = Math.max(floor, last + 2, Math.min(b.tick - back, lastHold(b.p).tick - 120)); t < b.tick && !over(); t += step) {
        const hs = HOLDS[b.p[t].mode] || HOLD;
        const tries = hs.map(h => [{ tick: t, type: "press" }, { tick: t + h, type: "release" }]);
        for (let q = 0; q < tries.length; q++) { const c = play([...b.events, ...tries[q]]);
          if (q === 0 && stacks.length && stacked(c.p[t]) && c.p.slice(t, t + 3).some(s => /orb/.test(s.act || ""))) tries.push(clicks(t, 2), clicks(t, 3), clicks(t, 4));
          out.push({ ...c, p: null, held: lastHold(c.p).x, act: c.p.slice(t, t + 200).map(s => s.act).filter(Boolean).slice(0, 2).join("|") }); if (c.done) break; }
      }
    }
    const seen = new Set(), next = [], cells = new Map();
    // half the beam by how far they get, the other half by the last thing they stood on or used: a run that misses a jump
    // often falls on through empty space for a second and ends further than the one that made it
    const take = (list, upTo, cap) => {
      for (const o of list) {
        if (next.length >= upTo) break;
        const k = Math.round(o.x / 6) + "," + Math.round(o.y / 9) + o.act, cell = Math.round(o.x / 90) + "," + Math.round(o.y / 90) + o.mode;
        if (seen.has(k) || (cells.get(cell) || 0) >= cap) continue; seen.add(k);
        let c = play(o.events);
        // a portal missed further on does not spoil the way there: the run counts up to that portal, a press before it may
        // still take it (LiniX Land's ledge under a speed portal). Off over the level is no way on either, but there may be
        // an orb on the way up: such a run counts to a quarter second after it last held on
        const sk = opts.any ? null : skips(w, c.p, c.events, new Set(known));
        if (sk || c.why === "sky") {
          if (sk && !sk.dieAt) continue;
          c = sk ? cutAt(c, sk.dieAt, "skipped a portal") : cutAt(c, c.p[Math.min(c.p.length - 1, lastHold(c.p).tick + 60)], "sky");
          // (a few of these at a time, they crowd the others out)
          const at = "cut" + Math.round(c.x / 90) + "," + Math.round(c.y / 90); if ((cells.get(at) || 0) >= 2) continue; cells.set(at, (cells.get(at) || 0) + 1);
        }
        cells.set(cell, (cells.get(cell) || 0) + 1); next.push(c);
      }
    };
    const half = Math.ceil(B / 2);
    take(out.slice().sort((a, b) => b.done - a.done || b.x - a.x), half, 4);
    take(out.slice().sort((a, b) => b.held - a.held || b.x - a.x), B, 6);
    next.sort((a, b) => b.done - a.done || b.x - a.x);
    rounds++;
    if (next.length && (next[0].done || next[0].x > best.x)) best = next[0];
    front = next;
    // no further for 3 rounds: back to the best route without its last presses (3, then 6, 9 ...), with a wider beam
    if (next.length && best.x > top + 15) { top = best.x; still = 0; cut = 0; B = opts.beam || 14; } else still++;
    if (!best.done && (still >= 3 || !next.length)) {
      const n = best.events.filter(e => e.type === "press").length, own = base.filter(e => e.type === "press").length;
      if (++cut > 6 || n - 3 * (cut - 1) <= own) break;   // every press of its own already taken back once
      const from = best.events.filter(e => e.type === "press")[Math.max(own, n - 3 * cut)], ev = best.events.filter(e => e.tick < from.tick);
      B = Math.min(60, B * 2); still = 0; floor = ev.length ? ev[ev.length - 1].tick + 1 : 1; front = [play(ev)];
    }
    if (!next.length) continue;
    if (opts.onRound) opts.onRound(rounds, next[0], best);
  }
  return { best, rounds };
}
module.exports = { beam, skips };

if (require.main === module) {
  const a = process.argv.slice(2), key = a[0], opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
  if (!key || key.startsWith("--")) { console.log("usage: node tools/beamroute.js <n | c<id>> [--from-tick T | --back N] [--beam 14] [--secs 60] [--step 3] [--miny Y] [--route f.json] [--out f.json]"); process.exit(1); }
  const local = path.join(__dirname, "..", "local"), com = key[0] === "c", tag = com ? key : key.padStart(2, "0");
  const L = com ? readGdlvl(path.join(local, "community", key.slice(1) + ".gdlvl")).level : GD.parseLevel(DS.levelText(+key));
  const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), file = [opt("--route", null), ...[".json", ".part.json"].map(e => path.join(DS.OUT, tag + e))].filter(Boolean).find(f => fs.existsSync(f));   // (.part: a solve its time limit stopped)
  if (!file) { console.log(`no saved route of ${key} in ${DS.OUT}: node tools/difficulty_solve.js ${key} first`); process.exit(1); }
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  const run = GD.run(w, saved.events, {}), stop = run.path[run.path.length - 1], stopX = saved.dieX || GD.progressX(stop);
  // a stop on a skipped portal lets the run go on past it: count back from the tick it passed the stop
  let at = run.path.findIndex(s => GD.progressX(s) >= stopX); if (at < 0) at = run.path.length - 1;
  const T = +opt("--from-tick", Math.max(0, at - +opt("--back", 400)));
  const base = saved.events.filter(e => e.tick < T); if (base.length && base[base.length - 1].type === "press") base.push({ tick: T, type: "release" });
  const pct = x => (100 * x / w.endX).toFixed(1) + "%", out = opt("--out", path.join(local, "tmp", `beam_${tag}.json`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  console.log(`${key}: saved stop ${pct(stopX)} (${saved.skipped ? "skipped " + saved.skipped : saved.why}); carrying on from tick ${T}`);
  const { best } = beam(w, base, { beam: +opt("--beam", 14), secs: +opt("--secs", 60), step: +opt("--step", 3), any: a.includes("--any"), low: opt("--miny", null) === null ? undefined : +opt("--miny"), onRound: (n, r, b) => {
    fs.writeFileSync(out, JSON.stringify({ events: b.events, x: b.x, done: b.done }));
    console.log(`round ${n}: ${r.done ? "CLEARS" : pct(r.x) + ` block ${(r.x / 30).toFixed(1)} y ${r.y.toFixed(0)} ${r.mode} ${r.why}`}`); } });
  if (a.includes("--any") && best.events) { const p = GD.run(w, best.events).path, known = new Set(); for (let k = 0, q; k < 60 && (q = GD.skipCheck(w, p, best.events, known)); k++) { const b = w.items.find(i => i.o === q.killer); if (!b) break; known.add(b.i); const o = q.killer, d = p.reduce((m, t) => Math.min(m, Math.hypot(t.x - o.x, t.y - o.y)), 1e9); if (d < 150) console.log(`passes ${q.skipped} at x ${o.x}, ${d.toFixed(0)} away`); } }
  console.log(best.done ? "CLEARS" : best.x > stopX + 30 ? `SEARCH: ${pct(stopX)} -> ${pct(best.x)} (${path.relative(path.join(__dirname, ".."), out)})` : `STUCK at ${pct(best.x)}: no press gets past, look at the physics there`);
}
