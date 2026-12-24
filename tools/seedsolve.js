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
// THE PLAN NUDGED (g202, 2026-12-22, Hellgate 1:34 v25: a join moved the ship's way in by a few units, its plan then died every few
// blocks, and after the short repairs the whole flight was swept on a 40-tick grid: 10 long holds became 16 jittery taps, tightest
// 42 ms): a flying piece's plan that is off from its way in keeps every one of its inputs, each only a few ticks earlier or later.
// A beam over the plan's inputs from the flight's first tick: every state kept is the plan so far with the smallest sum of squared
// shifts for its height and speed. -> {events (from tick T0 on), shift (the largest, ticks)} or null
const NUDGE = +(process.env.GDLM_SEED_NUDGE || 24), NUDGE_STEP = 2, NUDGE_BEAM = 260;
function nudged(w, s0, held0, plan, goal, o = {}) {
  const copy = s => { const c = GD.cloneState(s); if (s.nudgeDue) c.nudgeDue = s.nudgeDue.slice(); return c; };
  const max = o.max ?? NUDGE, stp = o.step ?? NUDGE_STEP, evs = plan.slice(); if (held0 && evs[0] && evs[0].type === "press") return null;
  let beam = [{ s: copy(s0), held: held0, cost: 0, ev: null, last: -1 }], far = null;   // (far: how far the plan gets when none of it reaches the goal)
  // a portal flown past untaken ends a way (the no-skip rule GD.skipCheck holds the finished route to: a nudged wave that missed its
  // mini portal cleared, was sent back, and the old jittery repairs took over): its effect is there at its middle, or it was used by its end
  const gates = [], has = (b, s) => b.trap || (b.kind === "mode" ? b.d.mode === s.mode : b.kind === "speed" ? b.d.speed === s.sp : b.kind === "gravity" ? b.d.grav === 0 || b.d.grav === s.grav : !!b.d.mini === !!s.mini);
  for (const b of w.items.filter(b => ["mode", "gravity", "speed", "size"].includes(b.kind) && (b.x0 + b.x1) / 2 > s0.x).sort((a, b) => a.x0 + a.x1 - b.x0 - b.x1)) { const cx = (b.x0 + b.x1) / 2;
    const g = gates.find(g => g.kind === b.kind && Math.abs(g.cx - cx) < 30 && ["mode", "grav", "mini", "speed"].every(k => g.b.d[k] === b.d[k]));
    if (g) { g.all.push(b.i); g.x1 = Math.max(g.x1, b.x1); } else gates.push({ kind: b.kind, cx, x1: b.x1, b, all: [b.i] }); }
  const go = (q, inp) => { const xa = q.s.x; GD.step(w, q.s, inp); const s = q.s; if (s.dead) return false;
    for (const g of gates) { if (g.cx > s.x) break;
      if (xa < g.cx && !has(g.b, s)) (s.nudgeDue = s.nudgeDue || []).push(g);
      if (s.nudgeDue && s.nudgeDue.includes(g) && g.all.some(i => s.used.includes(i))) s.nudgeDue = s.nudgeDue.filter(q => q !== g);
      if (s.nudgeDue && xa < g.x1 + 12 && s.x >= g.x1 + 12 && s.nudgeDue.includes(g)) return false; }
    return true; };
  const res = b => { const ev = []; for (let e = b.ev; e; e = e.up) ev.unshift({ type: e.type, tick: e.tick }); return { events: ev, shift: Math.max(0, ...ev.map((e, i) => Math.abs(e.tick - evs[i].tick))) }; };
  for (let k = 0; k <= evs.length; k++) {
    const e = evs[k], next = new Map(), t1 = e ? e.tick + max : Infinity;
    for (const b of beam) { const q = { s: copy(b.s) };
      while (q.s.tick <= t1) {
        if (goal(q.s) || q.s.done) return res(b);   // (the beam is in cost order: the first to reach the goal is the closest to the plan)
        const d = e ? q.s.tick - e.tick : 1e9;
        if (e && Math.abs(d) <= max && d % stp === 0 && q.s.tick > b.last + 1) { const c = copy(q.s), press = e.type === "press";
          if (go({ s: c }, { press, held: press })) { const cost = b.cost + d * d, key = d + "," + Math.round(c.y / 2) + "," + Math.round(c.vy / 0.4) + "," + c.mode + c.grav, old = next.get(key);
            if (!old || old.cost > cost) next.set(key, { s: c, held: press, cost, last: q.s.tick, ev: { type: e.type, tick: q.s.tick, up: b.ev } }); } }
        if (!e && q.s.tick - s0.tick > 60 * GD.PHYS.TPS) break;
        if (!go(q, { press: false, held: b.held })) { if (!far || q.s.x > far.x + 1) far = { x: q.s.x, b, k }; break; }
      } }
    if (!e || !next.size) return far && o.partial ? { ...res(far.b), x: far.x, k: far.k, all: far.k >= evs.length } : null;
    // the cheapest of each height first, so one crowded lane does not fill the beam
    const lanes = new Map(), all = [...next.values()].sort((a, b) => a.cost - b.cost); for (const b of all) { const l = Math.round(b.s.y / 6) + "," + Math.round(b.s.vy); const n = lanes.get(l) || 0; b.rank = n; lanes.set(l, n + 1); }
    beam = all.sort((a, b) => a.rank - b.rank || a.cost - b.cost).slice(0, NUDGE_BEAM).sort((a, b) => a.cost - b.cost);
  }
  return null;
}

function solveSeeded(w, seeds, opts = {}) {
  if (GD.playWorld) w = GD.playWorld(w);   // triggers that only move deco are not fired: the same play, a fraction of the work on a dressed level
  seeds = timed(w, seeds);
  const I = require("../lib/incsolve.js").incsolve, t0 = Date.now(), log = [];
  // each repair is printed as it ends with opts.verbose (make.js / check.js pass it), so a long solve shows where it is
  const say = m => { if (opts.verbose) console.log("     seeded: " + m); };
  // the limit grows with the level: Hellgate's 3:51 (351 presses, 29 parts joined) needed ~125 small repairs, and a flat 120
  // stopped it in its last part as if the way were closed there (2026-12-22)
  const maxRepairs = opts.maxRepairs || Math.max(120, seeds.length);
  // a level that turns its gameplay (Dash, 2900): a spot is the distance travelled, not world x, and the portals ahead cannot be
  // found by world x, so a repair's goal is just past the death and the whole flight is never searched as one (2026-12-24)
  const px = GD.progressX || (st => st.x), start = GD.run(w, []).path[0], turned = !!start && start.d !== undefined;
  let events = seedEvents(seeds), repairs = 0, lastDie = -1, sameDie = 0, spotX = -1e9, spotT0 = 0, shorts = 0; const nudgedAt = new Set(), tried = new Set();
  for (;;) {
    const res = GD.run(w, events), p = res.path, end = p[p.length - 1];
    // opts.through(res): a goal short of the level's end (tools/towergen.js: one floor of a tower whose upper floors are not
    // built yet) -- reached = solved, no skip check (the whole level's check comes later)
    if (opts.through && opts.through(res)) return { ok: true, events, repairs, ms: Date.now() - t0, log };
    // a missed portal is repaired as soon as the run is past it, not once the whole level clears (Hellgate's 3:51, 2026-12-22: a swing
    // flew over the robot portal at block 867; found at the level's end, 112 later repairs were made twice over)
    const skip = !opts.through ? GD.skipCheck(w, p, events) : null;
    if (end.done && !skip) { const d = despam(w, events); if (d.dropped) log.push(`despam: ${d.dropped} press(es) of too-fast chains dropped, ${d.left} chain(s) left`); return { ok: true, events: d.events, repairs, ms: Date.now() - t0, log }; }
    if (repairs >= maxRepairs) { say(`stopped at block ${(px(end) / 30).toFixed(1)}: ${repairs} repairs, the limit for ${seeds.length} known presses`); return { ok: false, events, repairs, ms: Date.now() - t0, log, dieX: px(end) }; }
    repairs++;
    const td = skip ? Math.max(0, p.findIndex(q => px(q) >= px(skip.dieAt))) : p.length - 1, xd = px(p[td]);
    if (Math.abs(xd - lastDie) < 1) sameDie++; else sameDie = 0; lastDie = xd;
    // the limit is per SPOT, not per search: every window and every repeated death within 2 blocks of it share one budget, so
    // many short repairs grinding at one place stop too (each window alone under the limit could add up to minutes)
    if (Math.abs(xd - spotX) > 60) { spotX = xd; spotT0 = Date.now(); }
    let back = Infinity, fixed = false, wall = false, stuck = null;
    // a flight whose plan dies: first the plan itself, each input nudged a few ticks, from the flight's first tick to its end
    if (opts.keepPlan !== false && NUDGE && FLY[p[td].mode] && !skip && !turned) {
      let c = td; while (c > 0 && FLY[p[c - 1].mode]) c--;
      const flight = c, out = w.items.filter(b => b.kind === "mode" && b.x0 > xd && !FLY[b.d.mode]).sort((x, y) => x.x0 - y.x0)[0], gx = out ? out.x1 + 45 : null;
      const plan = seedEvents(seeds, c + 1);
      if (!nudgedAt.has(flight)) { nudgedAt.add(flight); const ts = Date.now();
        const goal = st => gx != null && px(st) >= gx && !FLY[st.mode], h = heldAt(events, c), pl = h && plan[0] && plan[0].type === "press" ? [{ type: "release", tick: c + 1 }].concat(plan) : plan;
        const tries = [], put = r => { const n = r.events.length, T = n ? r.events[n - 1].tick : c;   // (the seeds past the nudged ones follow as planned)
          const ev = events.filter(e => e.tick < c).concat(r.events, pl.slice(n).filter(e => e.tick > T + 1)), q = GD.run(w, ev); return { ev, n, end: px(q.path[q.path.length - 1]) }; };
        for (const max of [12, NUDGE]) { const r = nudged(w, p[c], h, pl, goal, { max, partial: true }); if (r) tries.push({ r, ...put(r) }); if (r && !r.x && tries[tries.length - 1].end >= gx - 1) break; }
        // (one that gets most of the way is taken too: only its last bit is left to the short repairs below)
        const best = tries.sort((x, y) => y.end - x.end)[0];
        if (best && best.end > xd + 150) { events = best.ev; fixed = true; const part = best.end < gx - 1 ? `, up to block ${(best.end / 30).toFixed(1)}` : "";
          log.push(`block ${(xd / 30).toFixed(1)}: the flight's plan kept, ${best.n} inputs nudged by up to ${best.r.shift} ticks${part}`);
          say(`block ${(xd / 30).toFixed(1)}: the flight from block ${(px(p[c]) / 30).toFixed(1)} keeps its plan, ${best.n} inputs nudged by up to ${best.r.shift} ticks${part} (${((Date.now() - ts) / 1000).toFixed(1)} s)`); }
        if (fixed) continue; say(`block ${(xd / 30).toFixed(1)}: no nudge of the plan gets through (${((Date.now() - ts) / 1000).toFixed(1)} s)`); } }
    for (const secs of sameDie ? [2.5, 6, 12] : [1, 2.5, 6]) {
      let c = Math.max(0, td - Math.round(secs * GD.PHYS.TPS));
      while (c > 0 && !I.calm(w, p[c])) c--;
      if (c >= back) continue; back = c;   // only a calm point further back than the last try
      let goalX = xd + 180, shortX = null, midX = null;   // midX: the longer goals, a list
      // A DEATH JUST PAST A FLYING DOOR, COME IN FROM THE GROUND (g158, 2026-12-13, RainbowRoad v15 s5): the search's goal is the
      // door itself, reached on the ground -- the state the flying piece was checked from (its seeded presses then fly on).
      // A goal past the door took any way there: a ball flipped up in the mouth and met the wave portal mid-air, 1-2 rows off
      const door = turned ? null : w.items.filter(b => b.kind === "mode" && FLY[b.d.mode] && b.x0 <= xd && b.x0 > xd - 90).sort((x, y) => y.x0 - x.x0)[0];
      const doorIn = door ? p[Math.max(0, p.findIndex(q => q.x >= door.x0 - 45))] : null;
      // A FLYING DOOR JUST AHEAD, the death still on the ground before it (g195, Hellgate 1:34 v24: s3's ball died 4 blocks
      // before the wave door, the repair's goal lay past the door, and the sweep's way clicked the ball at the door: the wave
      // came in upside down and both wave pieces' plans died every few blocks): the goal is the door on the ground too
      const ahead = !turned && !door && !FLY[p[td].mode] ? w.items.filter(b => b.kind === "mode" && FLY[b.d.mode] && b.x0 > xd && b.x0 <= goalX).sort((x, y) => x.x0 - y.x0)[0] : null;
      // (twice at most: a third way to the same door dies at the same spot again -- GDLM 111 on newer physics, 2026-12-23: 300
      // repairs at one saw just past a door; then the goal lies past the death as everywhere else)
      if (door && doorIn && !FLY[doorIn.mode] && p[c].x < door.x0 - 60 && sameDie < 2) goalX = door.x0 - 12;
      else if (ahead && !sameDie && ahead.x0 - 12 > xd + 15) goalX = ahead.x0 - 12;
      else if (FLY[p[td].mode] || FLY[p[Math.max(0, td - 60)].mode]) {   // a flying stretch: searched to its end in one go
        const out = turned ? null : w.items.filter(b => b.kind === "mode" && b.x0 > xd && !FLY[b.d.mode]).sort((x, y) => x.x0 - y.x0)[0];
        goalX = turned ? xd + 240 : Math.max(goalX, out ? out.x1 + 60 : w.endX);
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
      // the same search from the same spot to the same goal gives the same way, which has just died here: further back instead
      // (RainbowRoad's old copy went round one spot 900 times, 2026-12-23)
      const same = [c, p[c].x, p[c].y, h, goalX, shortX, midX].join("|"); if (tried.has(same)) continue; tried.add(same);
      const goalAt = gx => st => px(st) >= gx && (!!st.grounded || !!FLY[st.mode]);
      const goal = goalAt(goalX);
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
          // (and no portal missed on the way: the way back onto the plan that flies past it is the same fault again)
          const sk = GD.skipCheck && !opts.through ? GD.skipCheck(w, q.path.slice(0, Math.min(T, q.path.length - 1) + 1), prefix) : null;
          if (sk && sk.dieAt && px(sk.dieAt) >= px(p[cs])) continue;
          if (!q.path[Math.min(T, q.path.length - 1)].dead && (e2.done || px(e2) > shortX + SHORT_ON)) {
            events = ev2; log.push(`block ${(xd / 30).toFixed(1)}: searched from block ${(px(p[cs]) / 30).toFixed(1)} (${back} s back, in the air) to ${(shortX / 30).toFixed(0)}, back on the plan`);
            say(`block ${(xd / 30).toFixed(1)}: repaired back onto the plan from block ${(px(p[cs]) / 30).toFixed(1)} (${back} s back${shortX - xd > 90 ? ", to " + ((shortX - xd) / 30).toFixed(0) + " blocks past" : ""})`);
            fixed = true; shorts++; break; } } } }
      if (fixed) break;
      shorts = 0;
      // the coarse ladder first (10-frame presses, refined where it dies: PERF.md "Sweep grain"), then the 1-tick sweep: a
      // repair across a long flying stretch at 1 tick was what kept Hellgate's seeded solve busy for 30+ min (2026-11-29)
      const ts = Date.now(), deadline = spotT0 + REPAIR_MS(opts);
      let sv = opts.fine ? null : GD.solveSweep(w, { start: p[c], held: h, coarse: true, cap: opts.cap || 6000, goal, deadline });
      if (sv && sv.timeout) { stuck = { x: xd, from: px(p[c]), secs: (Date.now() - spotT0) / 1000, mode: p[td].mode }; break; }
      // the 1-tick sweep is the slow part (169 s on a Hellgate join): once one has found nothing past the death spot, the
      // further-back windows only try the coarse ladder -- a wall that no 1-tick move gets past is most likely a dead join
      if ((!sv || !sv.ok) && !wall) {
        sv = GD.solveSweep(w, { start: p[c], held: h, cap: opts.cap || 20000, goal, deadline });
        if (sv.timeout) { stuck = { x: xd, from: px(p[c]), secs: (Date.now() - spotT0) / 1000, mode: p[td].mode }; break; }
        if (!sv.ok && !(sv.dieAt && px(sv.dieAt) > xd + 30)) wall = true;
      }
      say(`block ${(xd / 30).toFixed(1)}: ${sv && sv.ok ? "repaired" : "no way"} from block ${(px(p[c]) / 30).toFixed(1)} (${secs} s back) to ${(goalX / 30).toFixed(0)} in ${((Date.now() - ts) / 1000).toFixed(1)} s${sv && sv.every ? ", grain " + sv.every : ""}`);
      if (!sv || !sv.ok) continue;
      const T = sv.goalTick != null ? sv.goalTick : (sv.events.length ? sv.events[sv.events.length - 1].tick + 1 : c);
      const prefix = events.filter(e => e.tick < c).concat(sv.events.filter(e => e.tick >= c && e.tick < T));
      const pp = GD.run(w, prefix).path, st = pp[Math.min(T, pp.length - 1)];
      if (st.dead) continue;
      // NO REPAIR PAST A PORTAL (g158, 2026-12-13, RainbowRoad v15: a ship repair at block 101 flew over s1's size portal, the
      // player stayed mini for the rest of the level, and four sections on the wave piece -- checked normal size -- died at its
      // door; the skip check ran only once the whole level cleared): a repair whose way misses a portal is no repair
      if (GD.skipCheck) { const sk = GD.skipCheck(w, pp.slice(0, Math.min(T, pp.length - 1) + 1), prefix);
        if (sk && sk.dieAt && px(sk.dieAt) <= px(st) && px(sk.dieAt) >= px(p[c])) { log.push(`block ${(xd / 30).toFixed(1)}: a way from block ${(px(p[c]) / 30).toFixed(1)} skips a portal at block ${(px(sk.dieAt) / 30).toFixed(1)}: not taken`); say(`block ${(xd / 30).toFixed(1)}: the repair skips a portal at block ${(px(sk.dieAt) / 30).toFixed(1)}, not taken`); continue; } }
      events = prefix.concat(after(seeds, T, heldAt(prefix, T + 1)));
      log.push(`block ${(xd / 30).toFixed(1)}: searched from block ${(px(p[c]) / 30).toFixed(1)} (${secs} s back) to ${(goalX / 30).toFixed(0)}`);
      fixed = true; break;
    }
    if (stuck) { const m = `block ${(xd / 30).toFixed(1)}: STUCK -- ${stuck.mode} repairs at this spot ran past their ${Math.round(REPAIR_MS(opts) / 1000)} s limit (from block ${(stuck.from / 30).toFixed(1)}): stopped, for the builder to redo that section`;
      log.push(m); say(m); issue({ what: "seeded repair over its time limit", x: +(xd / 30).toFixed(1), from: +(stuck.from / 30).toFixed(1), mode: stuck.mode, secs: Math.round(stuck.secs), level: opts.level || null });
      return { ok: false, stuck: true, events, repairs, ms: Date.now() - t0, log, dieX: xd }; }
    if (!fixed) { log.push(`block ${(xd / 30).toFixed(1)}: no local repair${wall ? " (no 1-tick move gets past it: a dead join?)" : ""}`); say(`block ${(xd / 30).toFixed(1)}: no local repair${wall ? ", nothing gets past it: likely a dead join" : ""}`); return { ok: false, events, repairs, ms: Date.now() - t0, log, dieX: xd, deadJoin: !!wall }; }
  }
}

// BACK TO THE OLD WAY (2026-12-24, Theory of Everything 2: one tight ball spot broken by a physics change became 32 repairs, because
// every repair left the run a little off its own presses, which then died too; the human route's good stretches were gone):
// a mended route `now` goes back to the route it came from, `old`, wherever the level still clears with it -- first as early as
// possible to the end, then stretch by stretch, whole, then in halves. ticks: how far apart the tried switches lie.
// -> {events, back: share of the changed ticks given back}
function comeBack(w, now, old, o = {}) {
  const step = o.step || 16, plain = ev => ev.map(e => ({ tick: e.tick, type: e.type })).sort((a, b) => a.tick - b.tick);
  const P = plain(now), O = plain(old), down = ev => ev.length > 0 && ev[ev.length - 1].type === "press";
  // `a` until tick T, `b` from there on (null: the button is not the same in both at T)
  const join = (a, b, T) => { const p = a.filter(e => e.tick < T), q = b.filter(e => e.tick >= T); return down(p) === (q.length > 0 && q[0].type === "release") ? p.concat(q) : null; };
  const clears = ev => { const r = GD.run(w, ev), e = r.path[r.path.length - 1]; return !!e.done && !e.dead && !(GD.skipCheck && GD.skipCheck(w, r.path, ev)); };
  const key = e => e.tick + e.type, off = (a, b) => { const A = new Set(a.map(key)), B = new Set(b.map(key)); return a.filter(e => !B.has(key(e))).concat(b.filter(e => !A.has(key(e)))).map(e => e.tick).sort((x, y) => x - y); };
  const first = off(P, O); if (!first.length || !clears(P)) return { events: P, back: 0 };
  let cur = P;
  for (let T = first[0]; T <= first[first.length - 1]; T += step) { const c = join(cur, O, T); if (c && clears(c)) { cur = c; break; } }
  const swap = (a, b) => { const c = join(cur, O, a), d = c && join(c, cur, b); if (d && clears(d)) { cur = d; return; }
    const m = Math.round((a + b) / 2); if (b - a > 8 * step) { swap(a, m); swap(m, b); } };
  const left = off(cur, O), runs = []; for (const t of left) { const g = runs[runs.length - 1]; if (g && t - g[1] < 120) g[1] = t; else runs.push([t, t]); }
  for (const [a, b] of runs) swap(a, b + 1);
  return { events: cur, back: 1 - off(cur, O).length / first.length };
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
module.exports = { solveSeeded, comeBack, nudged, seedEvents, despam, timed };
