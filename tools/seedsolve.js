// node tools/seedsolve.js <level.gdlvl> <seed.json> [--out route.json]   -- solve a level from its pieces' known presses
//   (Evgeni on v5's 30-min solve, 2026-11-26: "what does it do there exactly?" -- the solver searched the whole level as if
//   nothing were known, though every brick was verified with its own route). A builder that places verified bricks knows
//   roughly when each press comes (tools/brickpick.js picks[].presses, level seconds): this replays them, and where the
//   run dies it searches only from a calm point 1 / 2.5 / 6 s before the death to a bit past it (a flying stretch: to its
//   end), keeps that, and goes on with the seeds after it -- presslib.js solveWithLib's repair loop with the bricks'
//   presses in place of the press library. So only the joins and the stretches with no seed are searched.
//   seed.json: [{ t: <level s>, hold?: <s> }] or [{ x: <player x>, x1?: <x at release> }] (hold default 0.02 s: a tap). make.js uses it when a spec has "seedPresses".
// As a module: solveSeeded(w, seeds, { maxRepairs, cap, through }) -> { ok, events, repairs, ms, log } (ok false: fall back to GD.solveAny).
if (require.main === module) require("./heavy.js").claim();
"use strict";
const { GD } = require("./io.js");
const FLY = { ship: 1, wave: 1, ufo: 1, swing: 1 };

// A REPAIR HAS A TIME LIMIT (Evgeni 2026-11-29, the easy Hellgate's solve "stuck on one spot ... for 40 minutes": "want to
// avoid these, if a section is stuck too long beyond whats needed. we can redo or something else. and report an issue").
// Measured repairs on Hellgate's 180 s layouts: 0.8-65 s; the stuck one ran 40+ min. Default 180 s (opts.repairMs or
// GDLM_REPAIR_MS); past it the solve stops with {stuck: true}: typebuild's join check gives that section another seed,
// make.js / check.js say so and do not fall back to a whole-level solve. Each one goes to local/issues.jsonl.
// a short repair in a flight is kept when the planned presses after it fly on this far past its goal before the next death
const SHORT_ON = +(process.env.GDLM_SEED_SHORT_ON || 30), SHORT_MAX = +(process.env.GDLM_SEED_SHORT_MAX || 4);
// after SHORT_MAX short repairs in a row, MID_MAX longer ones (MID units past the death, kept the same way: the seeds after
// it fly on) before the whole flight is searched as one (g194, Hellgate 1:34 v24: two wave pieces back to back, s4's plan
// kept dying a few blocks on, and the whole-flight search ran to the next ground portal -- s5's plan too -- on a 40-tick
// grid: two wave inputs at 133-142 ms in a piece whose own plan has none under 167)
const MID = +(process.env.GDLM_SEED_MID || 360), MID_MAX = +(process.env.GDLM_SEED_MID_MAX || 3);
const REPAIR_MS = o => +(o.repairMs || process.env.GDLM_REPAIR_MS || 180000);
function issue(q) { try { const fs = require("fs"), path = require("path"), f = path.join(__dirname, "..", "local", "issues.jsonl");
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, JSON.stringify(Object.assign({ at: new Date().toISOString(), tool: "seedsolve" }, q)) + "\n"); } catch (e) {} }
function seedEvents(seeds, fromTick = 0) {
  const ev = []; let last = -1;
  for (const s of seeds.slice().sort((a, b) => a.t - b.t)) {
    const t = Math.round(s.t * GD.PHYS.TPS); if (t < fromTick || t <= last + 1) continue;
    const r = t + Math.max(2, Math.round((s.hold || 0.02) * GD.PHYS.TPS));
    ev.push({ type: "press", tick: t }, { type: "release", tick: r }); last = r;
  }
  return ev;
}
function heldAt(ev, t) { let h = false; for (const e of ev) { if (e.tick >= t) break; h = e.type === "press"; } return h; }
// the seeds after tick T, fitted to the held state there (a release first when the button is down)
function after(seeds, T, held) {
  const ev = seedEvents(seeds, T + 1);
  if (held) ev.unshift({ type: "release", tick: T + 1 });
  return ev.filter((e, i) => !(held && e.type === "release" && i > 0 && e.tick <= T + 1));
}

// seeds given by place ({x, x1}: the player's centre at the press and the release, level units -- typebuild's sections)
// become times through the level's speed portals (lib/sync.js timeline)
function timed(w, seeds) {
  if (!seeds.some(s => s.x != null)) return seeds;
  const SY = require("../lib/sync.js").SYNC, tl = SY.timeline(w);
  return seeds.map(s => s.x == null ? s : { t: SY.tOfX(tl, s.x), hold: s.x1 != null ? Math.max(0.01, SY.tOfX(tl, s.x1) - SY.tOfX(tl, s.x)) : s.hold });
}
// DESPAM (Evgeni on Hellgate's ufo: "3 clicks too fast in a row", "humans cant do such adjustant clicks"): a local search can
// leave taps 30 ms apart; each press inside a chain of 3 within `win` s is dropped (with its release) when the run still
// clears without it, and the next press of the chain is tried when it does not. -> {events, dropped, left}
function despam(w, events, win = 0.4) {
  const clears = ev => { const r = GD.run(w, ev), e = r.path[r.path.length - 1]; return !r.dead && !!e.done; };
  let ev = events.slice(), dropped = 0;
  const chains = () => { const ps = ev.filter(e => e.type === "press"), out = [];
    for (let i = 0; i + 2 < ps.length; i++) if ((ps[i + 2].tick - ps[i].tick) / GD.PHYS.TPS < win) { out.push(ps.slice(i, i + 3)); i += 2; } return out; };
  for (const ch of chains()) for (const pr of [ch[1], ch[2], ch[0]]) {
    const k = ev.indexOf(pr); if (k < 0) continue; const rel = ev.findIndex((e, i) => i > k && e.type === "release");
    const ev2 = ev.filter((e, i) => i !== k && i !== rel); if (clears(ev2)) { ev = ev2; dropped++; break; } }
  return { events: ev, dropped, left: chains().length };
}
function solveSeeded(w, seeds, opts = {}) {
  seeds = timed(w, seeds);
  const I = require("../lib/incsolve.js").incsolve, t0 = Date.now(), log = [];
  // each repair is printed as it ends with opts.verbose (make.js / check.js pass it), so a long solve shows where it is
  const say = m => { if (opts.verbose) console.log("     seeded: " + m); };
  let events = seedEvents(seeds), repairs = 0, lastDie = -1, sameDie = 0, spotX = -1e9, spotT0 = 0, shorts = 0;
  for (;;) {
    const res = GD.run(w, events), p = res.path, end = p[p.length - 1];
    // opts.through(res): a goal short of the level's end (tools/towergen.js: one floor of a tower whose upper floors are not
    // built yet) -- reached = solved, no skip check (the whole level's check comes later)
    if (opts.through && opts.through(res)) return { ok: true, events, repairs, ms: Date.now() - t0, log };
    const skip = !opts.through && !res.dead && end.done ? GD.skipCheck(w, p, events) : null;
    if (end.done && !skip) { const d = despam(w, events); if (d.dropped) log.push(`despam: ${d.dropped} press(es) of too-fast chains dropped, ${d.left} chain(s) left`); return { ok: true, events: d.events, repairs, ms: Date.now() - t0, log }; }
    if (repairs >= (opts.maxRepairs || 120)) return { ok: false, events, repairs, ms: Date.now() - t0, log, dieX: end.x };
    repairs++;
    const td = skip ? Math.max(0, p.findIndex(q => q.x >= skip.dieAt.x)) : p.length - 1, xd = p[td].x;
    if (Math.abs(xd - lastDie) < 1) sameDie++; else sameDie = 0; lastDie = xd;
    // the limit is per SPOT, not per search: every window and every repeated death within 2 blocks of it share one budget, so
    // many short repairs grinding at one place stop too (each window alone under the limit could add up to minutes)
    if (Math.abs(xd - spotX) > 60) { spotX = xd; spotT0 = Date.now(); }
    let back = Infinity, fixed = false, wall = false, stuck = null;
    for (const secs of sameDie ? [2.5, 6, 12] : [1, 2.5, 6]) {
      let c = Math.max(0, td - Math.round(secs * GD.PHYS.TPS));
      while (c > 0 && !I.calm(w, p[c])) c--;
      if (c >= back) continue; back = c;   // only a calm point further back than the last try
      let goalX = xd + 180, shortX = null, midX = null;   // midX: the longer goals, a list
      // A DEATH JUST PAST A FLYING DOOR, COME IN FROM THE GROUND (g158, 2026-12-13, RainbowRoad v15 s5): the search's goal is the
      // door itself, reached on the ground -- the state the flying piece was checked from (its seeded presses then fly on).
      // A goal past the door took any way there: a ball flipped up in the mouth and met the wave portal mid-air, 1-2 rows off
      const door = w.items.filter(b => b.kind === "mode" && FLY[b.d.mode] && b.x0 <= xd && b.x0 > xd - 90).sort((x, y) => y.x0 - x.x0)[0];
      const doorIn = door ? p[Math.max(0, p.findIndex(q => q.x >= door.x0 - 45))] : null;
      // A FLYING DOOR JUST AHEAD, the death still on the ground before it (g195, Hellgate 1:34 v24: s3's ball died 4 blocks
      // before the wave door, the repair's goal lay past the door, and the sweep's way clicked the ball at the door: the wave
      // came in upside down and both wave pieces' plans died every few blocks): the goal is the door on the ground too
      const ahead = !door && !FLY[p[td].mode] ? w.items.filter(b => b.kind === "mode" && FLY[b.d.mode] && b.x0 > xd && b.x0 <= goalX).sort((x, y) => x.x0 - y.x0)[0] : null;
      if (door && doorIn && !FLY[doorIn.mode] && p[c].x < door.x0 - 60) goalX = door.x0 - 12;
      else if (ahead && !sameDie && ahead.x0 - 12 > xd + 15) goalX = ahead.x0 - 12;
      else if (FLY[p[td].mode] || FLY[p[Math.max(0, td - 60)].mode]) {   // a flying stretch: searched to its end in one go
        const out = w.items.filter(b => b.kind === "mode" && b.x0 > xd && !FLY[b.d.mode]).sort((x, y) => x.x0 - y.x0)[0];
        goalX = Math.max(goalX, out ? out.x1 + 60 : w.endX);
        // ...but first only past the death, back onto the planned presses (g122, GDLM 110: one join repair before the ship made
        // the sweep fly the whole ship its own way, 20 presses where the piece's plan has 9, and the judge then found hold
        // slides the piece never had): a short search to 3 blocks past the death, kept when the seeds after it fly on
        // (at most SHORT_MAX in a row: a plan that keeps dying a few blocks on is off its own piece -- a join's way in moved it --
        // and a chain of short repairs ended in a STUCK whole-flight search on ThumperJumper's ship, 2026-12-06; then the flight
        // is searched as one, as before)
        if (opts.keepPlan !== false && process.env.GDLM_SEED_SHORT !== "0" && shorts < SHORT_MAX + MID_MAX) shortX = xd + (shorts < SHORT_MAX ? 90 : MID);
        // (a short search that finds no way back onto the plan tries the longer goal too, before the whole flight)
        // and goals further on, MID at a time, up to the flight's end (a piece whose plan is off from its way in keeps dying
        // every few blocks: the next piece's plan, past its join, is still good -- Hellgate 1:34 v24's s4 -> s5 waves)
        if (shorts < SHORT_MAX + MID_MAX) midX = [1, 2, 3, 4].map(k => xd + MID * k).filter(x => x > shortX && x < goalX);
      }
      const h = heldAt(events, c);
      const goalAt = gx => st => GD.progressX ? GD.progressX(st) >= gx && (!!st.grounded || !!FLY[st.mode]) : st.x >= gx && (!!st.grounded || !!FLY[st.mode]);
      const goal = goalAt(goalX);
      const px = st => GD.progressX ? GD.progressX(st) : st.x;
      // the short search starts just before the death, in the air (a flying state needs no calm point): the calm point can lie
      // at the ship's portal, and a search from there replaced every planned press before the death too
      for (const sx of [shortX].concat(midX || [])) { if (fixed || sx == null || sx >= goalX) continue; shortX = sx;
      for (const back of [0.3, 0.6, 1]) {
        let cs = Math.max(c, td - Math.round(back * GD.PHYS.TPS));
        // (a death just past a flying door -- the mode portal less than this far back: from the first flying tick, the arrival
        // as it really is; g158, RainbowRoad v15 s5: a ball flipped into a wave door 2 rows higher than its piece was checked
        // from, every planned wave press was off, and the short search never ran -- it starts only in the air)
        if (!FLY[p[cs].mode]) { let k = cs; while (k < td && !FLY[p[k].mode]) k++; if (k >= td || k === cs) continue; cs = k; }
        const sv = GD.solveSweep(w, { start: p[cs], held: heldAt(events, cs), coarse: true, cap: opts.cap || 6000, goal: goalAt(shortX), deadline: spotT0 + REPAIR_MS(opts) });
        if (sv && sv.ok && !sv.timeout) {
          const T = sv.goalTick != null ? sv.goalTick : (sv.events.length ? sv.events[sv.events.length - 1].tick + 1 : cs);
          const prefix = events.filter(e => e.tick < cs).concat(sv.events.filter(e => e.tick >= cs && e.tick < T));
          const ev2 = prefix.concat(after(seeds, T, heldAt(prefix, T + 1))), q = GD.run(w, ev2), e2 = q.path[q.path.length - 1];
          // the planned presses after it hold: the run clears, or flies on 4+ blocks past the short goal before its next death
          if (!q.path[Math.min(T, q.path.length - 1)].dead && (e2.done || px(e2) > shortX + SHORT_ON)) {
            events = ev2; log.push(`block ${(xd / 30).toFixed(1)}: searched from block ${(p[cs].x / 30).toFixed(1)} (${back} s back, in the air) to ${(shortX / 30).toFixed(0)}, back on the plan`);
            say(`block ${(xd / 30).toFixed(1)}: repaired back onto the plan from block ${(p[cs].x / 30).toFixed(1)} (${back} s back${shortX - xd > 90 ? ", to " + ((shortX - xd) / 30).toFixed(0) + " blocks past" : ""})`);
            fixed = true; shorts++; break; } } } }
      if (fixed) break;
      shorts = 0;
      // the coarse ladder first (10-frame presses, refined where it dies: PERF.md "Sweep grain"), then the 1-tick sweep: a
      // repair across a long flying stretch at 1 tick was what kept Hellgate's seeded solve busy for 30+ min (2026-11-29)
      const ts = Date.now(), deadline = spotT0 + REPAIR_MS(opts);
      let sv = opts.fine ? null : GD.solveSweep(w, { start: p[c], held: h, coarse: true, cap: opts.cap || 6000, goal, deadline });
      if (sv && sv.timeout) { stuck = { x: xd, from: p[c].x, secs: (Date.now() - spotT0) / 1000, mode: p[td].mode }; break; }
      // the 1-tick sweep is the slow part (169 s on a Hellgate join): once one has found nothing past the death spot, the
      // further-back windows only try the coarse ladder -- a wall that no 1-tick move gets past is most likely a dead join
      if ((!sv || !sv.ok) && !wall) {
        sv = GD.solveSweep(w, { start: p[c], held: h, cap: opts.cap || 20000, goal, deadline });
        if (sv.timeout) { stuck = { x: xd, from: p[c].x, secs: (Date.now() - spotT0) / 1000, mode: p[td].mode }; break; }
        if (!sv.ok && !(sv.dieAt && (GD.progressX ? GD.progressX(sv.dieAt) : sv.dieAt.x) > xd + 30)) wall = true;
      }
      say(`block ${(xd / 30).toFixed(1)}: ${sv && sv.ok ? "repaired" : "no way"} from block ${(p[c].x / 30).toFixed(1)} (${secs} s back) to ${(goalX / 30).toFixed(0)} in ${((Date.now() - ts) / 1000).toFixed(1)} s${sv && sv.every ? ", grain " + sv.every : ""}`);
      if (!sv || !sv.ok) continue;
      const T = sv.goalTick != null ? sv.goalTick : (sv.events.length ? sv.events[sv.events.length - 1].tick + 1 : c);
      const prefix = events.filter(e => e.tick < c).concat(sv.events.filter(e => e.tick >= c && e.tick < T));
      const pp = GD.run(w, prefix).path, st = pp[Math.min(T, pp.length - 1)];
      if (st.dead) continue;
      // NO REPAIR PAST A PORTAL (g158, 2026-12-13, RainbowRoad v15: a ship repair at block 101 flew over s1's size portal, the
      // player stayed mini for the rest of the level, and four sections on the wave piece -- checked normal size -- died at its
      // door; the skip check ran only once the whole level cleared): a repair whose way misses a portal is no repair
      if (GD.skipCheck) { const sk = GD.skipCheck(w, pp.slice(0, Math.min(T, pp.length - 1) + 1), prefix);
        if (sk && sk.dieAt && sk.dieAt.x <= st.x && sk.dieAt.x >= p[c].x) { log.push(`block ${(xd / 30).toFixed(1)}: a way from block ${(p[c].x / 30).toFixed(1)} skips a portal at block ${(sk.dieAt.x / 30).toFixed(1)}: not taken`); say(`block ${(xd / 30).toFixed(1)}: the repair skips a portal at block ${(sk.dieAt.x / 30).toFixed(1)}, not taken`); continue; } }
      events = prefix.concat(after(seeds, T, heldAt(prefix, T + 1)));
      log.push(`block ${(xd / 30).toFixed(1)}: searched from block ${(p[c].x / 30).toFixed(1)} (${secs} s back) to ${(goalX / 30).toFixed(0)}`);
      fixed = true; break;
    }
    if (stuck) { const m = `block ${(xd / 30).toFixed(1)}: STUCK -- ${stuck.mode} repairs at this spot ran past their ${Math.round(REPAIR_MS(opts) / 1000)} s limit (from block ${(stuck.from / 30).toFixed(1)}): stopped, for the builder to redo that section`;
      log.push(m); say(m); issue({ what: "seeded repair over its time limit", x: +(xd / 30).toFixed(1), from: +(stuck.from / 30).toFixed(1), mode: stuck.mode, secs: Math.round(stuck.secs), level: opts.level || null });
      return { ok: false, stuck: true, events, repairs, ms: Date.now() - t0, log, dieX: xd }; }
    if (!fixed) { log.push(`block ${(xd / 30).toFixed(1)}: no local repair${wall ? " (no 1-tick move gets past it: a dead join?)" : ""}`); say(`block ${(xd / 30).toFixed(1)}: no local repair${wall ? ", nothing gets past it: likely a dead join" : ""}`); return { ok: false, events, repairs, ms: Date.now() - t0, log, dieX: xd, deadJoin: !!wall }; }
  }
}

if (require.main === module) {
  const [f, sf] = process.argv.slice(2);
  if (!sf) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const L = require("./io.js").readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header);
  const r = solveSeeded(w, JSON.parse(require("fs").readFileSync(sf, "utf8")));
  console.log(`${f}: ${r.ok ? "beaten" : "not beaten (dies at block " + (r.dieX / 30).toFixed(1) + ")"}, ${r.repairs} repairs, ${(r.ms / 1000).toFixed(1)} s`);
  const oi = process.argv.indexOf("--out"); if (oi > 0 && r.events) require("fs").writeFileSync(process.argv[oi + 1], JSON.stringify({ ok: r.ok, events: r.events }));
  for (const l of r.log) console.log("  " + l);
}
module.exports = { solveSeeded, seedEvents, despam, timed };
