// How hard is a level? Scores a level from a solution (its input events), in node and the browser.
//
// The core number is a timing model: every input the player must make has a window (how much
// earlier or later than the solver's moment it can come and the run still lives). A player whose
// timing error is normal with spread SIGMA hits a window w with p = erf(w/2 / (SIGMA*sqrt 2)).
// The level's difficulty is the expected number of attempts to beat it in one go, 1 / prod(p),
// reported as log10 ("2.0" = about a hundred attempts). Tight inputs dominate it; many easy ones
// add a little; length adds through the number of inputs. DIFFICULTY.md has the evidence.
//
// Windows: the exact cube solver gives them (same number of presses still beats the level).
// For any other solution (the sweep solver, ship parts) they are measured here by replay: shift
// one input by d steps, hold it for a human minimum, then let a short look-ahead search pick any
// inputs: if some continuation survives past the next input, d is inside the window.
(function (GD) {
  "use strict";
  const P = (typeof module !== "undefined" && typeof require !== "undefined")
    ? Object.assign({}, require("./objects.js"), require("./physics.js")) : GD;

  const D = {
    LAPSE: 0.0075,      // chance of fluffing any input whatever its window (tools/difficulty_fit.js on the user's runs)
    SIGMA: 13,          // ms, spread of a player's timing error (tools/difficulty_fit.js on the user's runs)
    SETTLE_LATE_OPEN: false, // exempt late-open windows from the after-portal cut (see settleOf; open question)
    MAX_SHIFT: 48,      // steps (200 ms) searched each way; a wider window counts as 400 ms
    ROUTE_SHIFT: 48,    // steps (200 ms): how far a tight input looks for an easier moment. Further
                        // (600 ms tried) finds fake routes: an early jump the look-ahead rescues with a
                        // free extra jump. Real route choice needs a solver that charges every input
                        // (DIFFICULTY.md, Open 1)
    FREEZE: 16,         // steps (67 ms): after a mistimed input a player cannot correct sooner
    ROBOT_FULL: 67,     // ticks of robot hover (lib/physics.js ROBOT_HOVER): a hold this long is a full hold
    ROBOT_OPEN: 46,     // a robot release free this many ticks on its late side is a full hold too (tools/robotfree.js MAXT)
    TAP: 30,            // a press released within 30 steps (125 ms) is one tap
    TAPLEN: 24,         // how long a person's tap keeps the button down: 100 ms (ASSUMED, typical)
    HORIZON: 120,       // steps (0.5 s) past the next input that a shifted run must survive
    BEAM: 150,          // look-ahead states kept per step
    TIGHT: 60,          // ms: a window this small counts as a tight input
    PREV_SHIFT: 24,     // steps (100 ms): how far a tight input's previous input may move (prevFree)
    PREV_STEP: 2,       // steps between the tried shifts of the previous input
    PREV_REACH: 240,    // steps (1 s): only a previous input this close counts
    STREAK_GAP: 0.6,    // s: tight inputs closer than this are one streak
    SETTLE: 300,        // ms: a window closing this soon after a portal switch loses chance in proportion (fit on 7 real tries, see score())
    CHAIN_GAP: 300,     // ms: jumping-mode inputs closer than this are one chain for chainExtra (ASSUMED; ~ a reaction)
    VIEW_AHEAD: 420,    // units visible ahead of the player at 16:9 (ASSUMED, 19 blocks wide screen)
  };
  const TPS = 240, msOf = ticks => ticks / TPS * 1000;

  function erf(x) { // Abramowitz-Stegun 7.1.26, |error| < 1.5e-7
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  // chance to get one input right: no lapse, and the timing error lands inside the window
  // the after-portal factor of one input (item 5 of DIFFICULTY.md "The measure"); cached inputs without hi count a full
  // 404 ms window as open at the late end. One definition for score(), tools/difficulty.js --cached, quality, balance.
  // a robot release after a FULL hold (Evgeni 2026-11-30: "if a robot does a full hold, it doesnt count as a timing of the
  // hold. its like jumping"): held through the whole hover (ROBOT_FULL ticks from its press) or free on its late side (holding
  // longer changes nothing). Only the take-off is a timing then; a hold cut short by blocks (late side bounded) stays a timing.
  const robotFullHold = (acts, a) => { if (!a || a.mode !== "robot" || a.type !== "release") return false;
    if (a.hi !== undefined && a.hi - a.tick >= D.ROBOT_OPEN) return true;
    for (let j = acts.indexOf(a) - 1; j >= 0; j--) if (acts[j].type === "press" || acts[j].type === "tap") return a.tick - acts[j].tick >= D.ROBOT_FULL;
    return false; };
  const lateOpenOf = a => a.lateOpen !== undefined ? a.lateOpen : a.hi !== undefined ? a.hi - a.tick >= D.MAX_SHIFT : a.ms >= msOf(2 * D.MAX_SHIFT + 1) - 0.5;
  // OPEN (2026-11-25, tools/balance.js): should a late-open window be exempt? It is a measuring artifact (its "close" is the
  // search limit), but the exemption drops the fit with the user's own attempts (Spearman 0.87 -> 0.80; vs stars 0.82 -> 0.84).
  // Off until decided: D.SETTLE_LATE_OPEN = true (or opts.lateOpen) turns it on. DIFFICULTY.md "Balance".
  const settleOf = (a, settle, exemptOpen) => { settle = settle || D.SETTLE; if (exemptOpen === undefined) exemptOpen = D.SETTLE_LATE_OPEN;
    return a.afterSwitchMs !== null && a.afterSwitchMs !== undefined && a.afterSwitchMs < settle && !(exemptOpen && lateOpenOf(a)) ? Math.max(0.02, a.afterSwitchMs / settle) : 1; };
  const hitChance = (ms, sigma, lapse) => (1 - (lapse === undefined ? D.LAPSE : lapse)) * erf(ms / 2 / ((sigma || D.SIGMA) * Math.SQRT2));

  // events [{tick, type}] -> actions: a tap (press + quick release) or a lone press / release
  function actionsOf(events) {
    const ev = events.slice().sort((a, b) => a.tick - b.tick), out = [];
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i], n = ev[i + 1];
      if (e.type === "press" && n && n.type === "release" && n.tick - e.tick <= D.TAP) { out.push({ tick: e.tick, type: "tap", dur: n.tick - e.tick }); i++; }
      else out.push({ tick: e.tick, type: e.type, dur: 0 });
    }
    return out;
  }

  // The solver's fewest-presses route often holds the button through a whole staircase, the cube
  // jumping again on every landing. People tap each jump. This turns every cube-mode hold into
  // one tap per jump or orb it caused (the same moves, so the same path) and keeps the change
  // only when a replay still gets as far. Ship, dash-orb and other holds that matter stay.
  function humanize(w, events, opts) {
    opts = opts || {};
    // a person's tap stays down ~100 ms, so a press a little before landing still jumps;
    // where that long a tap would jump twice, try shorter ones
    const LENS = opts.tapLen ? [opts.tapLen] : [D.TAPLEN, 12, 6];
    const orbNames = new Set(Object.values(P.OBJECTS || {}).filter(d => d.kind === "orb").map(d => d.name));
    const reach = ev => { const r = P.run(w, ev); return { done: r.done, x: r.end.x }; };
    const goal = reach(events);
    let ev = events.slice().sort((a, b) => a.tick - b.tick), changed = 0;
    for (let i = 0; i < ev.length; i++) {
      if (ev[i].type !== "press") continue;
      const p = ev[i].tick, rIdx = ev.findIndex((e, j) => j > i && e.type === "release");
      const path = P.run(w, ev).path;
      const r = rIdx >= 0 ? ev[rIdx].tick : path.length - 1;
      if (r - p <= LENS[LENS.length - 1]) continue; // already a tap
      let cubeOnly = true; const taps = [];
      for (let t = p; t < Math.min(r, path.length - 1); t++) {
        const s = path[t];
        if (s.mode !== "cube" || s.dashing) { cubeOnly = false; break; }
        const act = path[t + 1].act;
        if (act === "jump" || orbNames.has(act)) taps.push(t);
      }
      if (!cubeOnly || !taps.length || (taps.length === 1 && taps[0] === p && r - p <= D.TAP)) continue;
      for (const len of LENS) {
        const repl = taps.flatMap((t, k) => [{ tick: t, type: "press" }, { tick: Math.min(t + len, k + 1 < taps.length ? taps[k + 1] - 1 : t + len), type: "release" }]);
        const next = ev.slice(0, i).concat(repl, rIdx >= 0 ? ev.slice(rIdx + 1) : ev.slice(i + 1));
        const got = reach(next);
        if (got.done === goal.done && got.x >= goal.x - 1) { ev = next; i += repl.length - 1; changed++; break; }
      }
    }
    // solver taps last one step; a person's last ~100 ms (where that changes nothing else)
    for (let i = 0; i + 1 < ev.length; i++) {
      const a = ev[i], b = ev[i + 1];
      if (a.type !== "press" || b.type !== "release" || b.tick - a.tick >= D.TAPLEN) continue;
      const until = Math.min(a.tick + D.TAPLEN, i + 2 < ev.length ? ev[i + 2].tick - 1 : a.tick + D.TAPLEN);
      if (until <= b.tick) continue;
      const next = ev.slice(); next[i + 1] = { tick: until, type: "release" };
      const got = reach(next);
      if (got.done === goal.done && got.x >= goal.x - 1) { ev = next; changed++; }
    }
    return { events: ev, changed };
  }

  // two states with the same key are one to the look-ahead (positions to a unit, vy to a half)
  const fkey = (w, s, held) => {
    let k = Math.round(s.y) + ":" + Math.round(s.vy * 2) + ":" + s.grav + ":" + s.mode + ":" + s.sp + ":" +
      ((s.dashing ? 1 : 0) + (s.grounded ? 2 : 0) + (held ? 4 : 0) + (s.ring ? 8 : 0));
    const O = w.objects, lim = s.x - 40;
    for (const i of s.used) if (O[i].x > lim) k += "." + i;
    return k;
  };
  const cloneS = s => P.cloneState(s);

  // From state s at tick t (input `held` so far): apply action a at tick t (if given), keep the
  // input fixed until `free`, then any inputs at 60 fps frame boundaries. Lives until `until`?
  // shift = how many ticks later than planned the action came (the inputs after it are tried that much later first);
  // null = without findsOne (measureWindows opts.oneRun: false, tests/one_run.js compares the two)
  function survives(w, s0, held0, a, free, until, plan, base, shift = 0) {
    if (plan && follows(w, s0, held0, a, free, until, plan, base)) return true;
    if (plan && a && shift !== null && findsOne(w, s0, a, free, until, plan, base, shift)) return true;
    let front = [{ s: cloneS(s0), held: held0 }];
    const start = s0.tick;
    for (let t = start; t < until; t++) {
      const next = new Map();
      for (const n of front) {
        let choices;
        if (a && t === start) choices = [a.type === "release" ? false : true];
        else if (a && a.type === "tap" && t < start + a.dur) choices = [true];
        else if (a && a.type === "tap" && t === start + a.dur) choices = [false];
        else if (t < free || t % 4 !== 0) choices = [n.held];
        else choices = [n.held, !n.held];
        for (let c = 0; c < choices.length; c++) {
          const held = choices[c], st = c + 1 < choices.length ? cloneS(n.s) : n.s;   // the last choice steps the state itself
          P.step(w, st, { press: held && !n.held, held });
          if (st.dead) continue;
          if (st.done) return true;
          const k = fkey(w, st, held);
          if (!next.has(k)) next.set(k, { s: st, held });
        }
      }
      front = [...next.values()];
      if (!front.length) return false;
      if (front.length > D.BEAM) front.length = D.BEAM;
    }
    return true;
  }

  // every field of two states the same (objects by content), the cheap ones first
  const isObj = x => x !== null && typeof x === "object";
  function sameState(a, b) {
    for (const k in a) { const x = a[k], y = b[k]; if (x !== y && !(isObj(x) && isObj(y))) return false; }
    for (const k in b) if (!(k in a)) return false;
    for (const k in a) if (a[k] !== b[k] && JSON.stringify(a[k]) !== JSON.stringify(b[k])) return false;
    return true;
  }

  // Quick check first: the action, then the solution's own inputs (plan[t] = held), live?
  // base = the solution's own states by tick: once this run stands exactly where the solution stood, with the same button, it
  // goes on as the solution did, so the rest is read off the solution instead of played (2026-12-23)
  function follows(w, s0, held0, a, free, until, plan, base) {
    const s = cloneS(s0), start = s0.tick, goes = base && base[until] && !base[until].dead && base[until].tick === until;
    let held = held0;
    for (let t = start; t < until; t++) {
      if (goes && t >= free && t > start && s.y === base[t].y && s.vy === base[t].vy && held === (t > 0 && t <= plan.length ? plan[t - 1] : false) && sameState(s, base[t])) return true;
      let h;
      if (t === start) h = a.type !== "release";
      else if (a.type === "tap" && t < start + a.dur) h = true;
      else if (a.type === "tap" && t === start + a.dur) h = false;
      else if (t < free) h = held;
      else h = t < plan.length ? plan[t] : false;
      P.step(w, s, { press: h && !held, held: h }); held = h;
      if (s.dead) return false;
      if (s.done) return true;
    }
    return true;
  }

  // ONE run that lives, looked for in depth before survives() plays every run side by side (2026-12-23: 97% of the look-ahead's
  // steps went into searches that end in "yes"): the planned inputs, moved by the same shift, first; where that dies, the last
  // frame with another choice is played the other way. A state seen before is not played twice, a run that stands exactly
  // where the solution stood is home. true = such a run exists; false = none within DEEP steps, survives() then decides.
  const DEEP = 4000;
  function findsOne(w, s0, a, free, until, plan, base, shift) {
    const start = s0.tick, goes = base && base[until] && !base[until].dead && base[until].tick === until, seen = new Set();
    const planned = t => t >= 0 && t < plan.length ? plan[t] : false;
    const todo = [{ s: cloneS(s0), held: false, flip: false }]; let steps = 0;
    while (todo.length) {
      const n = todo.pop(), s = n.s; let held = n.held, flip = n.flip, alive = true;
      for (let t = s.tick; t < until; t++) {
        let h;
        if (t === start) { h = a.type !== "release"; held = !h; }
        else if (a.type === "tap" && t < start + a.dur) h = true;
        else if (a.type === "tap" && t === start + a.dur) h = false;
        else if (t < free || t % 4 !== 0) h = held;
        else {
          h = planned(t - shift);
          if (flip) h = !h;
          else {
            const k = t + "/" + fkey(w, s, held);
            if (seen.has(k)) { alive = false; break; }
            seen.add(k); todo.push({ s: cloneS(s), held, flip: true });
          }
          flip = false;
        }
        P.step(w, s, { press: h && !held, held: h }); held = h;
        if (++steps > DEEP) return false;
        if (s.dead) { alive = false; break; }
        if (s.done) return true;
        if (goes && t + 1 >= free && t + 1 < until && s.y === base[t + 1].y && s.vy === base[t + 1].vy && held === planned(t) && sameState(s, base[t + 1])) return true;
      }
      if (alive) return true;
    }
    return false;
  }

  const WCACHE = new WeakMap(); // world -> Map(key -> window), see measureWindows
  // carryWindowCache(wOld, wNew, ranges, aToB) -> how many windows were carried: after an edit, the windows
  // measured on the old level whose look-ahead span (x of the search's start - 40 .. x at its far end + 40)
  // misses every edited x range [[xa, xb], ...] are valid on the new level, so they go into its cache.
  // aToB[oldIndex] = newIndex (-1 removed; tools' diffObjects) renames the object and trigger indices a cached
  // state holds (used orbs/portals; fired / lockAt per trigger); an entry naming a removed one is dropped.
  // Without aToB, indices must be unchanged. (lib/incsolve.js calls it before re-planning; the user: reuse solves)
  // exportWindowCache(w) -> plain JSON { v, entries: [[key, window], ...] } of a world's measured windows, and
  // importWindowCache(w, data) -> how many went in: so a later process (make.js, solutions.js run one per edit)
  // starts warm. Keys stay whole (a state's JSON): carryWindowCache must read and rename them, a hash could not.
  // The caller keeps the export with the level it was measured on (the same level, or carry it after an edit).
  function exportWindowCache(w) { const c = WCACHE.get(w); return { v: 1, entries: c ? [...c] : [] }; }
  // shareWindowCache(w, map): several worlds of ONE level (the rules each make their own) measure into the same map
  function shareWindowCache(w, map) { WCACHE.set(w, map); }
  function importWindowCache(w, data) {
    if (!data || data.v !== 1 || !Array.isArray(data.entries)) return 0;
    const c = WCACHE.get(w) || (WCACHE.set(w, new Map()), WCACHE.get(w));
    for (const [k, v] of data.entries) c.set(k, v);
    return data.entries.length;
  }
  function carryWindowCache(wOld, wNew, ranges, aToB) {
    const from = WCACHE.get(wOld); if (!from) return 0;
    const to = WCACHE.get(wNew) || (WCACHE.set(wNew, new Map()), WCACHE.get(wNew));
    const obj = i => (aToB ? (aToB[i] === undefined ? -1 : aToB[i]) : i);
    const newK = new Map(); (wNew.trig ? wNew.trig.list : []).forEach((t, k) => newK.set(t.i, k));
    const trig = k => { const [a, n] = String(k).split("."), t = wOld.trig && wOld.trig.list[+a]; if (!t) return null;
      const j = obj(t.i), b = j < 0 ? undefined : newK.get(j); return b === undefined ? null : (n !== undefined ? b + "." + n : String(b)); };
    // a state of the old level in the new one's indices (used orbs / portals, every map keyed by a trigger), or null when it
    // names something the edit took away
    const refs = P.STATE_REFS;
    const objects = st => { if (st.used) st.used = st.used.map(obj); for (const f of refs.object) if (typeof st[f] === "number") st[f] = obj(st[f]);
      return !(st.used && st.used.includes(-1)) && !refs.object.some(f => st[f] === -1); };
    const rename = st => {
      if (st.killer || !objects(st) || (st.p2 && !objects(st.p2))) return null;
      for (const f of refs.trigger) if (st[f] && typeof st[f] === "object") { const o = {};
        for (const k of Object.keys(st[f])) { const m = trig(k); if (m === null) return null; o[m] = st[f][k]; } st[f] = o; }
      for (const f of refs.list) if (Array.isArray(st[f])) { const l = st[f].map(trig); if (l.includes(null)) return null; st[f] = l.map(Number); }
      if (Array.isArray(st.pend)) for (const q of st.pend) { const m = trig(q[1]); if (m === null) return null; q[1] = +m; }
      return st;
    };
    // a key holds the state its search starts from and, after "p1/", the state where the input before it could shift from
    // (prevKey): both are renamed (until 2026-12-23 only the first, so an edit that moved the indices lost most windows)
    let n = 0;
    for (const [key, v] of from) {
      if (v.x0 === undefined || ranges.some(([a, b]) => v.x1 >= Math.min(a, b) && v.x0 <= Math.max(a, b))) continue;
      const cut = key.indexOf("}|") + 1, a = key.indexOf("{", cut), b = key.lastIndexOf("}") + 1;
      const st = rename(JSON.parse(key.slice(0, cut))), pr = a < 0 ? "" : rename(JSON.parse(key.slice(a, b)));
      if (!st || pr === null) continue;
      to.set(JSON.stringify(st) + (a < 0 ? key.slice(cut) : key.slice(cut, a) + JSON.stringify(pr) + key.slice(b)), v); n++;
    }
    return n;
  }
  // One action's window on a given run (path, heldAt, last): the shift scan and, for a tight input, the scan for
  // an easier moment. Sets a.lo, a.hi, a.open, a.ms, a.moved.
  function windowOf(w, a, path, heldAt, last, nextT, gap, done, opts, orbNames) {
      const before = a.tick > 0 ? heldAt[a.tick - 1] : false;
      const ok = (d) => {
        const t = a.tick + d;
        if (t < 0 || t >= last) return false;
        const until = Math.min(done ? last + 1 : last, Math.min(Math.max(t, nextT), t + D.HORIZON) + D.HORIZON); // at most 1 s ahead
        // early: a tap pressed d steps sooner is HELD until its own release (a player holds through a landing or
        // into an orb -- the jump or orb fires on contact; physics, GDLM 50's land-and-jump taps read 1 tick and
        // buffered orb takes read narrow when the early tap let go before the contact)
        if (d <= 0) { const b = a.type === "tap" && d < 0 ? Object.assign({}, a, { dur: a.dur - d }) : a;
          return opts.planOnly ? follows(w, path[t], t > 0 ? heldAt[t - 1] : false, b, t + b.dur + gap, until, heldAt, path)
            : survives(w, path[t], t > 0 ? heldAt[t - 1] : false, b, t + b.dur + gap, until, heldAt, path, opts.oneRun === false ? null : d); }
        // late: the old input carries on for d steps, then the action
        const s = cloneS(path[a.tick]);
        for (let k = 0; k < d; k++) { P.step(w, s, { press: false, held: before }); if (s.dead) return false; if (s.done) return true; }
        return opts.planOnly ? follows(w, s, before, a, t + a.dur + gap, until, heldAt, path) : survives(w, s, before, a, t + a.dur + gap, until, heldAt, path, opts.oneRun === false ? null : d);
      };
      // a frame (4 steps) at a time, then step by step inside the first frame that fails
      const reach = (sign) => {
        let n = 0;
        while (n < D.MAX_SHIFT && ok(sign * Math.min(n + 4, D.MAX_SHIFT))) n = Math.min(n + 4, D.MAX_SHIFT);
        if (n < D.MAX_SHIFT) while (n < D.MAX_SHIFT && ok(sign * (n + 1))) n++;
        return n;
      };
      const lo = reach(-1), hi = reach(1);
      a.lo = a.tick - lo; a.hi = a.tick + hi;
      a.open = lo === D.MAX_SHIFT || hi === D.MAX_SHIFT; // hit the search limit: window at least this
      a.ms = msOf(lo + hi + 1);
      // The solver's route can be needlessly tight (Jumper: it lands on a slab corner past a
      // spike, 8 ms, where the usual route has ~117 ms). A tight input gets a scan of every
      // moment within the search range, and the widest stretch that works is its window: the
      // player picks the best moment the level offers, not the solver's.
      // A moment only counts if the press there does something (a jump or an orb): a press that
      // does nothing, then the look-ahead pressing again, is a free double-tap, not a route.
      const acts0 = new Set(["jump", "tap", "flap", "teleport"]);
      const effective = d => {
        const t = a.tick + d;
        if (t < 0 || t >= last) return false;
        const s = cloneS(path[d <= 0 ? t : a.tick]);
        for (let k = 0; d > 0 && k < d; k++) P.step(w, s, { press: false, held: before });
        for (let k = 0; k <= Math.max(a.dur, 1); k++) {
          P.step(w, s, { press: k === 0, held: true });
          if (acts0.has(s.act) || orbNames.has(s.act)) return true;
          if (s.dead || s.done) return false;
        }
        return false;
      };
      const flying = path[Math.min(a.tick, last)].mode !== "cube"; // flying: any press or release steers
      if (!opts.fast && a.ms < D.TIGHT && (a.type !== "release" || flying)) {
        let rn = 0, best = 0, bestEnd = 0;
        for (let d = -D.ROUTE_SHIFT; d <= D.ROUTE_SHIFT; d += 2) {
          if (d === 0 || ((flying || effective(d)) && ok(d))) { rn += 2; if (rn > best) { best = rn; bestEnd = d; } } else rn = 0;
        }
        if (msOf(best) > a.ms) { a.lo = a.tick + bestEnd - best + 2; a.hi = a.tick + bestEnd; a.ms = msOf(best); a.moved = true; }
      }
  }

  // The previous input free to move too (2026-11-29, the showcase thread: Jumper 71 -> 79 ms, Can't Let Go 50 -> 88,
  // ToE2 33 -> 75): a player times a jump knowing where the earlier one left them, so a tight input's window is the
  // best over small shifts of the input before it (D.PREV_SHIFT each way, in D.PREV_STEP steps), each replayed to
  // the end of the look-ahead. The fixed-earlier window stays as a.fixedMs; a.prevShift = the shift (ticks) used.
  function prevFree(w, a, acts, events, path, last, nextT, gap, done, opts, orbNames) {
    const all = actionsOf(events), k = all.findIndex(x => x.tick === a.tick);
    const p = k > 0 ? all[k - 1] : null, pp = k > 1 ? all[k - 2] : null;
    if (!p || a.tick - p.tick > D.PREV_REACH) return;
    const base = { lo: a.lo, hi: a.hi, open: a.open, ms: a.ms, moved: a.moved };
    let best = null;
    const L = Math.min(path.length - 1, a.tick + D.ROUTE_SHIFT + D.MAX_SHIFT + Math.max(0, nextT - a.tick) + 2 * D.HORIZON + 8);
    for (let e = -D.PREV_SHIFT; e <= D.PREV_SHIFT; e += D.PREV_STEP) {
      const t = p.tick + e;
      if (e === 0 || t < 1 || (pp && t <= pp.tick + pp.dur) || t + p.dur >= a.tick - 1) continue;
      const ev = events.map(x => (x.tick === p.tick && (p.type !== "release" ? x.type === "press" : x.type === "release")) ||
        (p.type === "tap" && x.tick === p.tick + p.dur && x.type === "release") ? { ...x, tick: x.tick + e } : x).sort((x, y) => x.tick - y.tick);
      const held = new Array(path.length).fill(false);
      { let h = false, j = 0; for (let u = 0; u < path.length; u++) { while (j < ev.length && ev[j].tick === u) { h = ev[j].type === "press"; j++; } held[u] = h; } }
      const k0 = Math.max(0, Math.min(p.tick, t) - 1), np = path.slice(0, k0 + 1), s = cloneS(path[k0]);
      let ok = true;
      for (let u = k0; u < L; u++) {
        const h = held[u], hb = u > 0 ? held[u - 1] : false;
        P.step(w, s, { press: h && !hb, held: h });
        if (s.dead) { ok = false; break; }
        np.push(cloneS(s));
        if (s.done) break;
      }
      if (!ok || np.length <= a.tick) continue;
      const b = { tick: a.tick, type: a.type, dur: a.dur };
      const last2 = Math.min(last, np.length - 1);
      windowOf(w, b, np, held, last2, nextT, gap, done && last2 === last, { fast: opts.fast, planOnly: opts.planOnly, oneRun: opts.oneRun }, orbNames);
      if (b.ms > (best ? best.ms : base.ms)) best = Object.assign(b, { prevShift: e });
    }
    if (best && best.ms > base.ms) Object.assign(a, { lo: best.lo, hi: best.hi, open: best.open, ms: best.ms, moved: true, fixedMs: base.ms, prevShift: best.prevShift });
  }

  // Timing window of every action in a solution, by shifting it. path = run(w, events).path.
  // opts.planOnly (typebuild's seed candidates, Evgeni 2026-11-30 "35 s a ship candidate"): a shifted input lives when the
  // route's own later inputs still carry it (follows), no search for a correction -- one replay a shift instead of a
  // search (~1 s an input in a ship); windows read a little tighter; the chosen seed is measured in full.
  // opts.fast: no scan of a tight input's neighbourhood for an easier moment (D.ROUTE_SHIFT) -- cheaper, and a
  // needlessly tight solver timing then reads tight.
  function measureWindows(w, events, opts) {
    opts = opts || {};
    const orbNames = new Set(Object.values(P.OBJECTS || {}).filter(d => d.kind === "orb").map(d => d.name));
    const w0 = w; w = P.playWorld ? P.playWorld(w) : w;   // only play counts here: triggers that move deco are not fired
    const run = P.run(w, events);
    // a run the sim cannot finish is scored up to 1 s before it dies (the inputs just before
    // a forced death have no window at all); living to that point counts as surviving
    const path = run.path, last = run.done ? path.length - 1 : Math.max(0, path.length - 1 - TPS);
    const range = opts.range; // [from, to]: measure only the actions in this stretch
    const only = opts.ticks ? new Set(opts.ticks) : null; // ticks: measure only the actions at these ticks (one replay for all)
    const acts = actionsOf(events).filter(a => a.tick < last &&   // an input after the run is done (a story level's ending taps) has no window
      (!range || (a.tick >= range[0] && a.tick <= range[1])) && (!only || only.has(a.tick)));
    const heldAt = new Array(path.length).fill(false); // input held during step t
    { let h = false, j = 0; const ev = events.slice().sort((a, b) => a.tick - b.tick);
      for (let t = 0; t < path.length; t++) { while (j < ev.length && ev[j].tick === t) { h = ev[j].type === "press"; j++; } heldAt[t] = h; } }
    const allTicks = actionsOf(events).map(a => a.tick);
    // Exact cache (opts.cache !== false): an input's window depends only on the state where its search starts,
    // the button over the span the search can see, the input itself and where the run ends -- so a candidate
    // route that shares them with one measured before reuses the result (humanCost compares many such routes).
    const cache = opts.cache === false ? null : (WCACHE.get(w0) || (WCACHE.set(w0, new Map()), WCACHE.get(w0)));
    const S0 = Math.max(D.MAX_SHIFT, D.ROUTE_SHIFT);
    // prevFree reaches back to the previous input: its offset, length and the state where its shifts start join the key
    const allActs = actionsOf(events);
    // the state as the cache sees it: without what a wave or a spent press left behind and nothing reads any more, so a route
    // that is back on another one after a wave counts as the same (until 2026-12-23 every window after a wave was measured again)
    const stateKey = k => { const s = path[k], cut = { trail: undefined };
      if (s.mode !== "wave") cut.waveDy = 0;                                  // set anew on every tick of a wave before it is read
      if (s.hDead && !(k > 0 && heldAt[k - 1] && heldAt[k])) cut.hDead = false;   // only a button still down since then is spent
      return JSON.stringify(Object.assign({ ...s }, cut)); };
    const prevKey = a => {
      if (opts.fast || opts.prevFree === false) return "p0";
      const k = allActs.findIndex(x => x.tick === a.tick), p = k > 0 ? allActs[k - 1] : null, pp = k > 1 ? allActs[k - 2] : null;
      if (!p || a.tick - p.tick > D.PREV_REACH) return "p-";
      const k0 = Math.max(0, p.tick - D.PREV_SHIFT - 1);
      return ["p1", a.tick - p.tick, p.type, p.dur, pp ? Math.min(999, a.tick - pp.tick - pp.dur) : -1, stateKey(Math.min(k0, path.length - 1)),
        heldAt.slice(k0, a.tick).map(h => h ? 1 : 0).join("")].join("/");
    };
    const take = (a, hit) => { Object.assign(a, { lo: a.tick + hit.dlo, hi: a.tick + hit.dhi, open: hit.open, ms: hit.ms, moved: hit.moved });
      if (hit.fixedMs !== undefined) Object.assign(a, { fixedMs: hit.fixedMs, prevShift: hit.prevShift });
      const s = path[Math.min(a.tick, last)]; a.x = s.x; a.mode = s.mode; a.sp = s.sp; };
    // many windows to measure and each one slow (a long level with a ship or a swing: minutes): the rest on the other cores
    // (P.windowPool = tools/winpar.js, set by tools/io.js; none in the browser). It fills this same cache with the same
    // numbers, so the loop below goes on as if it had measured them. Asked once, when the first few show what one costs. Each
    // helper starts cold (~1.5 s before it is up to speed), so under POOL.ms of work left they only cost time: a generated
    // section, measured dozens of times over, spent 80% of its time waiting for helpers at 4 s (2026-12-23).
    const POOL = { first: 2, ms: 12000 };
    let slow = 0, slowMs = 0, cold = true, pooled = !P.windowPool || !cache;
    const spots = acts.map((a, i) => {
      const nextT = range || only ? (allTicks.find(t => t > a.tick) ?? last) : i + 1 < acts.length ? acts[i + 1].tick : last;
      if (!cache) return { nextT, key: null };
      const k0 = Math.max(0, a.tick - S0), k1 = Math.min(path.length, Math.max(a.tick, nextT) + S0 + 2 * D.HORIZON + 8);
      return { nextT, key: [stateKey(k0), heldAt.slice(k0, k1).map(h => h ? 1 : 0).join(""), a.type, a.dur, nextT - a.tick,
        Math.min(last - a.tick, k1 - a.tick), run.done ? 1 : 0, opts.fast ? 1 : 0, "h1", prevKey(a), opts.planOnly ? "po" : ""].join("|") };
    });
    // the ones no earlier measuring covers, from the i-th on: after an edit a handful out of hundreds
    const toMeasure = i => acts.filter((a, j) => j >= i && !cache.has(spots[j].key)).map(a => a.tick);
    acts.forEach((a, i) => {
      const { nextT, key } = spots[i], gap = Math.min(D.FREEZE, Math.max(1, nextT - a.tick - a.dur));
      if (key) { const hit = cache.get(key); if (hit) { take(a, hit); return; } }
      if (!pooled && slow >= POOL.first) { const left = toMeasure(i);
        if (left.length < 3) pooled = true;
        else if (slowMs / slow * left.length > POOL.ms) { pooled = true;
          P.windowPool(w0, events, opts, left);
          const hit = cache.get(key); if (hit) { take(a, hit); return; } } }
      const t0 = pooled ? 0 : Date.now();
      windowOf(w, a, path, heldAt, last, nextT, gap, run.done, opts, orbNames);
      if (!opts.fast && !opts.planOnly && opts.prevFree !== false && a.ms < D.TIGHT) prevFree(w, a, acts, events, path, last, nextT, gap, run.done, opts, orbNames);
      if (!pooled) { if (cold) cold = false; else { slow++; slowMs += Date.now() - t0; } }   // the very first one also pays for a cold start
      const s = path[Math.min(a.tick, last)];
      a.x = s.x; a.mode = s.mode; a.sp = s.sp;
      if (key) { if (cache.size > 20000) cache.clear();
        const k0 = Math.max(0, a.tick - S0), k1 = Math.min(path.length - 1, Math.max(a.tick, nextT) + S0 + 2 * D.HORIZON + 8);
        cache.set(key, { dlo: a.lo - a.tick, dhi: a.hi - a.tick, open: a.open, ms: a.ms, moved: a.moved, fixedMs: a.fixedMs, prevShift: a.prevShift, x0: Math.min(path[k0].x, path[Math.max(0, k0 - D.PREV_REACH - D.PREV_SHIFT)].x) - 40, x1: path[k1].x + 40 }); }
      if (opts.progress) opts.progress(i, acts.length);
    });
    return acts;
  }

  // Actions straight from the exact cube solver's clicks (they already carry windows).
  function actionsFromExact(w, r) {
    const path = P.run(w, r.events).path;
    return r.clicks.map(c => {
      const s = path[Math.min(c.tick, path.length - 1)];
      return { tick: c.tick, type: c.type === "press" ? "tap" : c.type, lo: c.lo, hi: c.hi, ms: msOf(c.hi - c.lo + 1),
               x: s.x, mode: s.mode, sp: s.sp, exact: true };
    });
  }

  // Route choice like a player (the user: "when there is a hard timing, we avoid it", e.g. the
  // Polargeist jump that skips an orb; the easier timing "should usually be the path"). The
  // solver picks the fewest presses; around each tight input this tries other routes -- drop it,
  // move it up to 600 ms, drop it and tap somewhere else, or add one tap (an orb the solver
  // skipped) -- keeps those that rejoin the original path within 2 s, and takes the one whose
  // inputs, ALL of them charged (so no free rescue taps), have the best chance: max sum log p.
  const REPAIR = { BEFORE: 360, AFTER: 288, SHIFT: 144, PAIR: 288, REJOIN: 480, MAX_MEASURE: 24,
    // the loose rejoin (opts.loose, on with opts.lenient): a candidate that never meets the route's EXACT state may still
    // come back into the same corridor -- same x, mode, gravity, speed, grounded, y within LOOSE_Y units -- and the rest is
    // then re-planned from there (a narrow sweep, LOOSE_CAP states a tick) until it meets the old route exactly, at most
    // REJOIN ticks on. Electrodynamix's 83 ms UFO click: 5 of 1580 tries met the exact state (handoff 2026-11-28)
    LOOSE_Y: 12, LOOSE_CAP: 100, LOOSE_MAX: 8 };
  function heldArray(events, n) {
    const h = new Array(n).fill(false), ev = events.slice().sort((a, b) => a.tick - b.tick);
    let cur = false, j = 0;
    for (let t = 0; t < n; t++) { while (j < ev.length && ev[j].tick === t) { cur = ev[j].type === "press"; j++; } h[t] = cur; }
    return h;
  }
  function eventsOf(h) {
    const ev = []; let prev = false;
    for (let t = 0; t < h.length; t++) if (h[t] !== prev) { ev.push({ tick: t, type: h[t] ? "press" : "release" }); prev = h[t]; }
    return ev;
  }
  const costOf = (acts, from, to, sigma) => acts.filter(a => a.tick >= from && a.tick <= to)
    .reduce((c, a) => c - Math.log10(Math.max(hitChance(a.ms, sigma), 1e-9)), 0);

  // Joint chance of a stretch of route: every input in [lo, hi] gets its own timing error at once
  // (normal, SIGMA; a tap moves whole), none is re-planned, and the run must live 1 s past the
  // stretch or rejoin the route. Routes are compared on this, not on one window at a time: the
  // usual window lets the look-ahead re-plan later inputs, and inputs can be linked (an early jump,
  // then a held press that jumps on landing: the landing spot hangs on the first jump, so both
  // must be right together, though each alone has a wide window). Same random draws for every
  // route (seeded), so the comparison is fair. Lapses are added per input.
  const MC_SAMPLES = 200;
  function jointCost(w, held, path, lo, hi, sigma) {
    const ev = eventsOf(held.slice(0, path.length)), acts = actionsOf(ev).filter(a => a.tick >= lo && a.tick <= hi);
    if (!acts.length) return 0;
    let seed = 12345;
    const rnd = () => { // mulberry32
      seed = (seed + 0x6D2B79F5) | 0; let z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    const sd = (sigma || D.SIGMA) / 1000 * TPS; // steps
    let alive = 0;
    for (let k = 0; k < MC_SAMPLES; k++) {
      const shifted = [];
      const moved = new Set();
      for (const a of acts) {
        const d = Math.round(gauss() * sd);
        const idx = ev.findIndex(e => e.tick === a.tick);
        shifted.push({ tick: a.tick + d, type: ev[idx].type }); moved.add(idx);
        if (a.type === "tap") { shifted.push({ tick: ev[idx + 1].tick + d, type: "release" }); moved.add(idx + 1); }
      }
      const ev2 = ev.filter((_, i) => !moved.has(i)).concat(shifted).sort((x, y) => x.tick - y.tick || (x.type === "release" ? -1 : 1));
      const t0 = Math.max(1, Math.min(...shifted.map(e => e.tick), ...[...moved].map(i => ev[i].tick)) - 1); // before both the old and the new moment
      const end = Math.min(path.length - 1, Math.max(...shifted.map(e => e.tick)) + TPS);
      const h2 = heldArray(ev2, end + 1);
      const s = cloneS(path[t0]); let prev = h2[t0 - 1], ok = true;
      for (let t = t0; t < end; t++) {
        const hv = h2[t];
        P.step(w, s, { press: hv && !prev, held: hv }); prev = hv;
        if (s.dead) { ok = false; break; }
        if (s.done) break;
      }
      if (ok) alive++;
    }
    const p = Math.max(alive, 0.5) / MC_SAMPLES * Math.pow(1 - D.LAPSE, acts.length);
    return -Math.log10(p);
  }

  // opts.orbs = [{ i, tick }] (tools/orbskip.js): orbs the route goes past without using. Each one is searched like a tight
  // press, whatever its windows, but only for routes that USE that orb; the route changes only where that is easier. What is
  // left in the returned `decoys` was tried and is no easier (or leads nowhere): the level's bait, not a skipped path.
  function easierRoute(w, events, acts, opts) {
    opts = opts || {};
    const sigma = opts.sigma || D.SIGMA;
    const orbNames = new Set(Object.values(P.OBJECTS || {}).filter(d => d.kind === "orb").map(d => d.name));
    let run = P.run(w, events), path = run.path;
    if (!run.done) return { events, acts, changed: 0 }; // only finished routes (a partial one has no goal to keep)
    const N = path.length + REPAIR.REJOIN;
    let held = heldArray(events, N), changed = 0, tried = new Set(), log = [];
    const T_START = Date.now();
    const useLoose = opts.loose != null ? !!opts.loose : !!opts.lenient;
    const nearState = (s, o) => o && Math.abs(s.x - o.x) < 0.5 && s.mode === o.mode && s.grav === o.grav && (s.sp || 0) === (o.sp || 0) &&
      !!s.grounded === !!o.grounded && !!s.dashing === !!o.dashing && !!s.ring === !!o.ring && Math.abs(s.y - o.y) <= REPAIR.LOOSE_Y;
    // re-plan the rest of a loosely rejoined candidate until it meets the old route exactly: its held array, or null
    const replanLoose = c => {
      const L = c.loose, T0 = L.t + 1, until = T0 + REPAIR.REJOIN;
      let hit = null, late = false;
      const goal = (st, h) => {
        if (st.tick >= until) { late = true; return true; } // give up: the beam ran past the deadline
        const o = path[st.tick];
        if (!o || held[st.tick - 1] !== h || Math.abs(st.x - o.x) >= 0.5 || fkey(w, st, h) !== fkey(w, o, h)) return false;
        hit = st.tick; return true;
      };
      const sv = P.solveSweep(w, { start: L.s, held: c.h[L.t], goal, cap: REPAIR.LOOSE_CAP });
      if (!sv || !sv.ok || late || hit == null) return null;
      const h2 = c.h.slice(); let cur = c.h[L.t]; const ev = (sv.events || []).filter(e => e.tick >= T0 && e.tick < hit).sort((a, b) => a.tick - b.tick);
      for (let k = T0, j = 0; k < hit; k++) { while (j < ev.length && ev[j].tick === k) { cur = ev[j].type === "press"; j++; } h2[k] = cur; }
      for (let k = hit; k < N; k++) h2[k] = held[k];
      c.rejoin = hit; c.why += " (corridor, re-planned to " + Math.round(msOf(hit - L.t)) + " ms on)";
      return h2;
    };
    const orbQueue = (opts.orbs || []).slice(), decoys = [];
    for (;;) {
      // steering modes (ship, wave, swing) never land back on the same state; their window search
      // already re-plans the steering after a mistimed input
      let a = acts.find(x => x.ms < (opts.below || D.TIGHT) && !tried.has(x.tick) && x.type !== "release" && !/ship|wave|swing/.test(x.mode)), orb = null;
      if (!a) {
        orb = orbQueue.shift(); if (!orb) break;
        if (path.some(s => Math.abs(s.tick - orb.tick) < TPS && (s.used || []).includes(orb.i))) continue;   // an earlier change took it
        const s = path[Math.min(orb.tick, path.length - 1)], nearest = acts.filter(x => x.type !== "release" && Math.abs(x.tick - orb.tick) <= REPAIR.SHIFT)
          .sort((x, y) => Math.abs(x.tick - orb.tick) - Math.abs(y.tick - orb.tick))[0];
        a = nearest || { tick: orb.tick, lo: orb.tick + 5, hi: orb.tick - 5, ms: Infinity, dur: 0, type: "none", mode: s.mode, x: s.x };
        decoys.push(orb);
      } else tried.add(a.tick);
      // time limits (the stuck-spot rule, 3 min a spot; Evgeni 2026-11-30 after a tight.js --fix on Fingerdash held a heavy slot
      // 7 h): a spot past opts.spotMs is left as it is and logged; past opts.totalMs the search stops
      const spotEnd = Date.now() + (opts.spotMs || 180000), over = () => Date.now() > spotEnd;
      if (opts.totalMs && Date.now() - T_START > opts.totalMs) { log.push({ tick: a.tick, x: a.x, was: a.ms, why: "not searched: the whole search ran out of time", stuck: true }); if (orb) orbQueue.unshift(decoys.pop()); break; }
      const from = Math.max(1, a.tick - REPAIR.BEFORE), to = Math.min(path.length - 1, a.tick + REPAIR.AFTER);
      const dur = a.dur || D.TAPLEN;
      const cands = [];
      const without = held.slice(); for (let t = a.tick; t < N && held[t] && t < a.tick + Math.max(dur, 1) + 400; t++) without[t] = false;
      const tapAt = (h, t, len) => { if (h[t - 1] || h[t]) return null; const c = h.slice(); for (let k = t; k < t + len && k < N; k++) { if (h[k]) break; c[k] = true; } return c; };
      cands.push({ why: "drop", h: without });
      for (let d = -REPAIR.SHIFT; d <= REPAIR.SHIFT; d += 4) {
        if (a.tick + d >= a.lo - 4 && a.tick + d <= a.hi + 4) continue;
        const c = tapAt(without, a.tick + d, Math.max(dur, D.TAPLEN)); if (c) cands.push({ why: "move " + Math.round(msOf(d)) + " ms", h: c });
      }
      for (let t = from - (from % 4); t <= to; t += 4) {
        if (!(t >= a.lo - 4 && t <= a.hi + 4)) { const c = tapAt(without, t, D.TAPLEN); if (c) cands.push({ why: "drop, tap " + Math.round(msOf(t - a.tick)) + " ms", h: c }); }
        const c2 = (t >= a.lo - 4 && t <= a.hi + 4) ? null : tapAt(held, t, D.TAPLEN); if (c2) cands.push({ why: "add tap " + Math.round(msOf(t - a.tick)) + " ms", h: c2 });
      }
      // two taps in its place (a jump and an orb onto a platform; onto a platform, then off its end)
      for (let t1 = from - (from % 8); t1 < a.tick + REPAIR.SHIFT; t1 += 8) {
        const c1 = tapAt(without, t1, D.TAPLEN); if (!c1) continue;
        for (let t2 = t1 + D.TAPLEN + 8; t2 <= Math.min(to, t1 + REPAIR.PAIR); t2 += 8) {
          const c = tapAt(c1, t2, D.TAPLEN);
          if (c) cands.push({ why: "two taps " + Math.round(msOf(t1 - a.tick)) + " and " + Math.round(msOf(t2 - a.tick)) + " ms", h: c });
        }
      }
      // simulate each from its first changed step; it must rejoin the original path
      const groups = new Map();
      let timedOut = false;
      for (const c of cands) {
        if (over()) { timedOut = true; break; }
        let t0 = from; while (t0 < N && c.h[t0] === held[t0]) t0++;
        if (t0 >= path.length) continue;
        t0 = Math.max(1, t0);
        let tLast = N - 1; while (tLast > t0 && c.h[tLast] === held[tLast]) tLast--;
        const s = cloneS(path[t0]); let prev = c.h[t0 - 1], rejoin = null, loose = null, took = false; const sig = [];
        const newPress = new Set(), worked = new Set(); let lastPress = -1;
        for (let t = t0; t <= tLast; t++) if (c.h[t] && !c.h[t - 1] && !(held[t] && !held[t - 1])) newPress.add(t);
        for (let t = t0; t < Math.min(path.length - 1, to + REPAIR.REJOIN); t++) {
          if (c.h[t] && !prev) lastPress = t;
          P.step(w, s, { press: c.h[t] && !prev, held: c.h[t] }); prev = c.h[t];
          if (s.dead) break;
          if (orb && !took && s.used.includes(orb.i)) took = true;
          if (s.act && (s.act === "jump" || orbNames.has(s.act) || /flap|teleport/.test(s.act))) { sig.push(Math.round(t / 24) + s.act); if (c.h[t]) worked.add(lastPress); }
          if (s.done) { rejoin = t; break; }
          const o = path[t + 1];
          if (t > tLast && c.h[t] === held[t] && Math.abs(s.x - o.x) < 0.5 && fkey(w, s, c.h[t]) === fkey(w, o, held[t])) { rejoin = t; break; }
          if (useLoose && !loose && t > tLast && c.h[t] === held[t] && nearState(s, o))
            loose = { t, s: cloneS(s), worked: [...newPress].every(p => worked.has(p)) };
        }
        if (orb && !(s.used.includes(orb.i) || took)) continue;
        if (rejoin === null && loose && loose.worked) { c.loose = loose; rejoin = loose.t; sig.push("~loose"); }
        else if (rejoin === null || [...newPress].some(t => !worked.has(t))) continue; // every new tap must do something
        const key = sig.join(",");
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(Object.assign(c, { rejoin }));
      }
      // one route per distinct sequence of jumps/orbs, its middle candidate; fewest inputs first
      // (exact rejoins and loose ones apart: a loose candidate never takes an exact one's place in the measured few)
      const allReps = [...groups.values()].map(g => g[g.length >> 1]).sort((x, y) => eventsOf(x.h).length - eventsOf(y.h).length);
      const reps = allReps.filter(c => !c.loose).slice(0, REPAIR.MAX_MEASURE).concat(allReps.filter(c => c.loose).slice(0, REPAIR.LOOSE_MAX));
      if (opts.debug) opts.debug(`tight ${Math.round(a.ms)} ms at block ${(a.x / 30).toFixed(1)} (${a.mode}, ${a.type}): ${cands.length} tried, ${[...groups.values()].reduce((n, g) => n + g.length, 0)} rejoin, ${groups.size} routes`);
      if (!reps.length && !timedOut) continue;
      let best = null;
      for (const c of reps) {
        if (over()) { timedOut = true; break; }
        if (c.loose) { const h2 = replanLoose(c); if (!h2) { if (opts.debug) opts.debug(`   ${c.why}: corridor rejoin, no re-plan back to the route`); continue; } c.h = h2; }
        const hi = Math.max(c.rejoin, a.tick) + 24, lo = from - TPS;
        const ev = eventsOf(c.h.slice(0, path.length + 1));
        const r = P.run(w, ev);
        if (!r.done) continue;
        // the joint chance decides (every input of the route charged, none re-planned) ...
        const sc = jointCost(w, c.h, r.path, lo, hi, sigma), so = jointCost(w, held, path, lo, hi, sigma);
        if (opts.debug) opts.debug(`   ${c.why}: joint cost ${sc.toFixed(3)} vs ${so.toFixed(3)}`);
        if (!(sc < so - 0.02)) continue;
        // ... and the usual windows, which the score uses, must agree
        const cActs = measureWindows(w, ev, { range: [lo, hi] });
        const cost = costOf(cActs, lo, hi, sigma), orig = costOf(acts, lo, hi, sigma);
        if (opts.debug) opts.debug(`   ${c.why}: ${cActs.length} inputs cost ${cost.toFixed(3)} vs ${orig.toFixed(3)}`);
        // opts.lenient (tools/tight.js, the saved human route): the joint chance decides and the windows need only not get worse --
        // Electrodynamix's 83 ms UFO click: "two taps" was 0.718 vs 0.799 joint, the windows tied, and the strict rule kept the click
        const minMs = L => L.filter(x => x.type !== "release" && x.tick >= lo && x.tick <= hi).reduce((m, x) => Math.min(m, x.ms), Infinity);
        // ...and the tightest press there must really open up (a lenient try on Electrodynamix only added taps, the 83 ms stayed)
        const better = opts.lenient ? cost <= orig + 0.005 && (orb || minMs(cActs) > minMs(acts) + 8) : cost < orig - 0.02, gain = opts.lenient ? sc - so : cost - orig;
        if (better && (!best || gain < best.gain)) best = { c, ev, cActs, lo, hi, gain, orig, cost };
      }
      if (timedOut) { log.push({ tick: a.tick, x: a.x, was: a.ms, why: `stuck: over ${Math.round((opts.spotMs || 180000) / 1000)} s on this spot, left as it is`, stuck: true });
        if (opts.debug) opts.debug(`   stuck: over the spot's time limit`); }
      if (!best) continue;
      if (orb) decoys.pop();
      log.push({ tick: a.tick, x: a.x, was: a.ms, why: (orb ? "takes the orb it went past: " : "") + best.c.why, gain: +(-best.gain).toFixed(3) });
      events = best.ev; held = heldArray(events, N); path = P.run(w, events).path; changed++;
      acts = acts.filter(x => x.tick < best.lo || x.tick > best.hi).concat(best.cActs).sort((x, y) => x.tick - y.tick);
      for (const x of best.cActs) if (x.ms < D.TIGHT) tried.add(x.tick); // no endless re-routing
    }
    return { events, acts, changed, log, decoys, untried: orbQueue };
  }

  // Ship corridor: free height around the ship's path, per step (blocks count their kill box).
  // Room in flying modes: free height around the player's path, hazards AND blocks (a wave dies on
  // blocks, and even the ship needs room to steer), in units (30 = one row), per mode. The user
  // found GDLM 44's wave "slightly too difficult" with the same windows as the rest: it had 2-3
  // rows of room where the ship had 5 (style session).
  // The nearest HAZARD in any direction (units, centre to its box; a saw by its circle), within +-CLEAR_R: the column gap
  // above is blind to what a wave zigzags between (Deadlocked's 3x waves read "no ceiling", 290 units, while the saws and
  // spikes it threads sit a block ahead and beside the path; the user 2026-11-28: "much tighter than anything before").
  // Blocks are left out: a ship or wave sliding a floor is easy, and the column gap already counts them.
  const CLEAR_R = 150;
  const NODYN = typeof process !== "undefined" && process.env && process.env.GDLM_ROOMDYN === "0";   // = the room without the moving pieces, as before 2027-01-02
  function hazClear(w, s, move) {
    let best = CLEAR_R;
    for (const b of move || []) if (b.kind === "hazard") { const dx = Math.max(b.x0 - s.x, 0, s.x - b.x1), dy = Math.max(b.y0 - s.y, 0, s.y - b.y1); best = Math.min(best, b.r ? Math.hypot((b.x0 + b.x1) / 2 - s.x, (b.y0 + b.y1) / 2 - s.y) - b.r : Math.hypot(dx, dy)); }
    for (let c = Math.floor((s.x - CLEAR_R) / 30); c <= Math.floor((s.x + CLEAR_R) / 30); c++) {
      for (const b of w.cols.get(c) || []) {
        if (b.kind !== "hazard") continue;
        let d;
        if (b.r) d = Math.hypot((b.x0 + b.x1) / 2 - s.x, (b.y0 + b.y1) / 2 - s.y) - b.r;
        else { const dx = Math.max(b.x0 - s.x, 0, s.x - b.x1), dy = Math.max(b.y0 - s.y, 0, s.y - b.y1); d = Math.hypot(dx, dy); }
        if (d < best) best = d;
      }
    }
    return Math.max(0, best);
  }
  // `track` = one row per sampled tick: gap (both walls), up / dn (each wall's free height), and safeUp / safeDn: a wall the
  // player can lean on, so a miss that way costs nothing (safeWalls below; 2026-12-24)
  function corridor(w, path, track) {
    const byMode = {};
    for (let t = 0; t < path.length; t += 4) {
      const s = path[t];
      if (s.mode === "cube" || s.mode === "ball" || s.mode === "robot" || s.mode === "spider") continue;
      let up = isFinite(s.ceilY) ? s.ceilY - s.y : 600, down = s.y - (isFinite(s.floorY) ? s.floorY : 0), upK = "band", dnK = "band";
      const half = (FLY_SIZE[s.mode] || 30) * (s.mini ? 0.6 : 1) / 2;
      // what moves, where it is at that moment, and not what a toggle has put away (until 2027-01-02 no moving piece was seen here at all)
      const c0 = Math.floor((s.x - 15) / 30), move = w.dyn && w.dyn.length && GD.nearDyn && s.fired && !NODYN ? GD.nearDyn(w, s, [], true) : [];
      for (let c = c0; c <= Math.floor((s.x + 15) / 30); c++) {
        for (const b of c === c0 && move.length ? (w.cols.get(c) || []).concat(move) : w.cols.get(c) || []) {
          if (b.kind !== "hazard" && b.kind !== "solid" && b.kind !== "slope" || b.oneway) continue;   // (a one-way block lets a flyer through: GhostTown's ships read as 0.2 blocks of room, a 5 star level as an extreme demon, 2027-01-02)
          if (!(s.x - 15 < b.x1 && b.x0 < s.x + 15)) continue;
          if (b.kind === "slope") {   // its surface over the player's centre; a tilted wall leaves a box less room (half / cos)
            if (track === undefined || s.x < b.x0 || s.x > b.x1) continue;
            const lean = half * (Math.hypot(1, b.rise) - 1);
            if (b.ceil) { const y = b.y1 - (b.down > 0 ? s.x - b.x0 : b.x1 - s.x) * b.rise; if (y >= s.y && y - s.y - lean < up) { up = y - s.y - lean; upK = "slope"; } }
            else { const y = b.y0 + (b.up > 0 ? s.x - b.x0 : b.x1 - s.x) * b.rise; if (y <= s.y && s.y - y - lean < down) { down = s.y - y - lean; dnK = "slope"; } }
            continue;
          }
          if (b.y0 >= s.y) { if (b.y0 - s.y < up) { up = b.y0 - s.y; upK = b.kind; } }
          else if (b.y1 <= s.y) { if (s.y - b.y1 < down) { down = s.y - b.y1; dnK = b.kind; } }
        }
      }
      up = Math.max(0, up); down = Math.max(0, down);
      (byMode[s.mode] = byMode[s.mode] || []).push(up + down);
      if (track) track.push({ t, x: s.x, y: s.y, mode: s.mode, mini: !!s.mini, sp: s.sp == null ? 1 : s.sp, gap: up + down, up, dn: down, upK, dnK, clear: hazClear(w, s, move) });
    }
    if (track) safeWalls(track);
    return byMode;
  }
  // A ship / ufo / swing that touches a flat or sloped wall slides along it: only a hazard, or a block's front where the wall
  // steps in, kills. So a wall with neither in the next SAFE_LOOK ticks is safe, and the flight room counts only the deadly
  // side. Until 2026-12-24 both walls always counted: Theory of Everything's first ship (a bare ceiling to lean on, saws well
  // under it) and Blast Processing's ufo in a bare one-block tube (nothing there can kill) read as the hardest seconds of
  // their levels. A wave dies on any wall.
  const SAFE_LOOK = 60, SAFE_STEP = 12;
  function safeWalls(track) {
    for (const [d, k, safe, sgn] of [["up", "upK", "safeUp", 1], ["dn", "dnK", "safeDn", -1]]) {
      let badT = Infinity;   // the next tick at which this wall kills
      for (let i = track.length - 1; i >= 0; i--) {
        const r = track[i], q = track[i + 1], runs = q && q.t === r.t + 4 && q.mode === r.mode;
        if (!runs) badT = Infinity;
        const edge = z => z.y + sgn * z[d];
        if (runs && sgn * (edge(r) - edge(q)) > SAFE_STEP) badT = q.t;
        if (r[k] === "hazard") badT = r.t;
        r[safe] = r.mode !== "wave" && badT - r.t > SAFE_LOOK;
      }
    }
  }

  const flyTrack = (w, path) => { const tr = []; corridor(w, path, tr); return tr; };

  // Flying sections by how open they are (the user, 2026-11-25: "the ship is very open, usually the timings there are
  // almost fake ... the more it is open, the easier it is"). Each second of flight is one "press" whose window is the
  // free height left around the player (gap - its size, tickRoom), against a vertical spread V2.FLY_SPREAD: p = erf(slack/2 /
  // (FLY_SPREAD*sqrt2)), fitted on the mains (DIFFICULTY.md "The flight room, measured again"). Returns one entry per
  // flown second: { t (s), x, mode, slack (units), p, cost }.
  const FLY_SIZE = { ship: 30, ufo: 30, swing: 30, wave: 10 };
  // one sampled tick's room (units): the free height round the player, a wall he can lean on left out (safeWalls: both safe =
  // nothing to miss, one safe = the room to the deadly one counts for both sides, since the hand can aim at the safe one)
  const FLY_FREE = 600;
  function tickRoom(r, size) {
    const slack = Math.min(FLY_FREE, Math.max(0, r.gap - size));
    return r.safeUp && r.safeDn ? FLY_FREE : r.safeUp || r.safeDn ? Math.min(FLY_FREE, 2 * slack) : slack;
  }
  // `slack` is a second's room as a whole: the constant room that would cost what its ticks cost together. (Until 2026-12-24
  // it was the second's narrowest tick, so one spike passed in a wide hall read as a whole second between walls.) minSlack
  // keeps that narrowest tick.
  function flyRoom(w, path) {
    const out = [], K = V2.FLY_SPREAD * Math.SQRT2 * 2, slow = sp => (P.SPEEDS[sp] ? Math.pow(P.SPEEDS[1].x / P.SPEEDS[sp].x, V2.FLY_SPEED) : 1);
    for (const r of flyTrack(w, path)) {
      const sec = Math.floor(r.t / TPS), last = out[out.length - 1], size = (FLY_SIZE[r.mode] || 30) * (r.mini ? 0.6 : 1), slack = tickRoom(r, size);
      // clearSlack: the same slack from the nearest hazard all round (2 x clearance - size, as a centred player in a tube)
      const clearSlack = Math.max(0, 2 * r.clear - size);
      const o = last && last.sec === sec && last.mode === r.mode ? last : { sec, t: sec, x: r.x, mode: r.mode, minSlack: slack, clearSlack, sp: r.sp, n: 0, sum: 0 };
      if (o !== last) out.push(o);
      if (slack < o.minSlack) { o.minSlack = slack; o.x = r.x; }
      o.clearSlack = Math.min(o.clearSlack, clearSlack); o.sp = Math.max(o.sp, r.sp); o.n++;
      o.sum += -Math.log10(Math.max(erf(slack * slow(r.sp) / K), 1e-9));
    }
    for (const o of out) { const frac = Math.min(1, o.n / 60); // a part second counts by its share
      o.slack = roomOf(Math.pow(10, -o.sum / o.n), K / slow(o.sp)); delete o.sum;
      o.p = Math.pow(Math.max(erf(o.slack / 2 / (V2.FLY_SPREAD * Math.SQRT2)), 1e-9), frac); o.cost = -Math.log10(o.p);
      o.slack = Math.round(o.slack * 10) / 10; o.minSlack = Math.round(o.minSlack); o.clearSlack = Math.round(o.clearSlack); }
    return out;
  }
  // the room whose chance is p: erf(room / k) = p, by halving
  function roomOf(p, k) {
    let lo = 0, hi = FLY_FREE;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (erf(m / k) < p) lo = m; else hi = m; }
    return hi;
  }

  // ---- The v2 score (DIFFICULTY.md "Balance: the v2 model"; THE score since 2026-11-28, logAttempts) ----
  // The user (2026-11-25/28): flying timings are "almost fake" (scored by how open the flight is, per second); one lone hard
  // press must not spike a level; gravity and duals add a bit; the after-portal cut only where a press really is forced;
  // "stereo madness 0.9 bigger than cant let go" (v1 summed a slip and an after-portal cut on every ship press, so a long
  // easy level with many ship presses read harder than a short hard one). FITTED by tools/difficulty_fit_v2.js on 21 main
  // levels (his ranking x2, stars, his attempts): Spearman 0.94 / 0.95 / 0.77 (objective 0.897, best 0.900), and his
  // step-ups Stereo Madness < Dry Out < Cant Let Go < Clutterfunk < Clubstep hold. Picked inside the plateau on the side of
  // his reasons (2026-11-28): "dry out is reverse gameplay, which is inherently more difficult" -> GRAV_PEN 0.02 (0.01 fits
  // as well); a lower slip per press so length adds less (LAPSE 0.0025 + 3 slips per flown second). Each jumping press: slip (LAPSE) + timing (SIGMA) + gravity / dual extras +
  // the after-portal cut only when its window opens after the portal and really closes; each flying press: only dual extras;
  // each flown second: FLY_SLIPS slips (route-independent: one stretch can be flown with 2 or 8 presses) + the flight room.
  // FLY_SPREAD 16 -> 20 (Evgeni 2026-12-01: "the ship on tower level1 is alrerdy demon difficuly", a 2.3-row ship the model
  // priced at 0.11 a second): refit on the 21 mains with the press side held at its stored values (knowledge/
  // balance_mains_v2.json; tools/flyfit.js): rank rho 0.79 -> 0.86, stars 0.86 -> 0.93, 24+ worse; that ship's 9 s now 1.56
  // (alone past the Harder cut). The full refit with the presses (difficulty_fit_v2.js) needs the PC's scored_NN.json.
  // Still 20 with the room measured better (2026-12-24: safeWalls, slopes, a second's room over all its ticks): the refit's
  // plateau is 14-24; DIFFICULTY.md "The flight room, measured again".
  const V2 = { SIGMA: 25, LAPSE: 0.0025, FLY_SLIPS: 3, FLY_SPREAD: 20, GRAV_PEN: 0.02, GRAV_RECENT_MS: 1000, DUAL_PEN: 0.01, WAVE_TIMING: 0.5,
    DUAL_ASYM_PEN: 0.02, MIRROR_PEN: 0.02,
    // a dual of a HOLD mode (ship / wave) and a TAP mode (cube, ufo, ball, robot, spider, swing): one press means a hold for
    // one and a tap for the other (Evgeni 2026-11-28 on GDLM 79: "any assymetircal 'hold' vs no hold is very hard") --
    // this slip on top of DUAL_ASYM_PEN, a guess (his word "very hard"), not fitted yet
    DUAL_HOLDTAP_PEN: 0.04,
    // duals whose paths cross (Evgeni 2026-11-28: "if paths intertwine in a dual its a 'bonus' effect, and an increase in
    // diffiulty"): a press within DUAL_CROSS_MS after the two players swapped above / below each other pays this slip too
    // (which one is which has to be read again). A prior: no main level's fit sees it yet.
    DUAL_CROSS_PEN: 0.02, DUAL_CROSS_MS: 1000,
    // the flight room's two new views (2026-11-28, Deadlocked's 3x waves; off until refitted on the PC's re-measure):
    // FLY_CLEAR k > 0 = the slack is min(column slack, k x the all-round hazard slack); FLY_SPEED e = the slack in time,
    // x (1x speed / this speed)^e (the same room passes faster at 3x). flySlack() applies them.
    // FLY_SPEED 2 (Evgeni 2026-11-30 on Thumper v2's 2x ship, built and scored Harder: "this is like extreme ... or even harder"):
    // a PRIOR, not fitted -- the mains' flyRaw (knowledge/balance_mains_v2.json) has no speed yet; re-measure with balance.js
    // mains on the PC and refit (difficulty_fit_v2.js grids SPEED 0-2). At 2x the room counts 0.65 of itself, at 3x 0.44.
    FLY_CLEAR: 0, FLY_SPEED: 2,
    // Per-mode press difficulty (Evgeni 2026-11-28, his notes per mode: DIFFICULTY.md "Modes are not equal"). MODE_K k:
    // that mode's jump-press window reads k times narrower and its slip is k times likelier. ball / robot 1.5 sit on the
    // fit's plateau (0.880 -> 0.878, lifts xStep, which was too easy); spider has no main level: his note's prior.
    MODE_K: { ball: 1.5, robot: 1.5, spider: 1.5 },
    // REVERSE (upside-down) play (Evgeni 2026-12-02: "every reverse gameplay is slightly harder than normal ... in dry out or
    // cant let go, those are the hardest section for players"): a jump press made upside down in a mode that does not flip on
    // a click (cube, robot; ball / spider / swing flip on every press, so theirs is not reverse) reads REV_K times narrower and
    // its slip is REV_K times likelier, on top of MODE_K and GRAV_PEN. Fitted by tools/revfit.js on the 21 mains (his ranking,
    // stars, attempts and the rule that Dry Out's and Cant Let Go's hardest stretch is their reverse one): DIFFICULTY.md
    // "Reverse play is harder" (1.25 with GRAV_PEN 0.02: objective 0.899 vs 0.893 without).
    REV_K: 1.25,
    // ball / spider: the farther the flip carries, the harder ("the further it is the harder"): k x (1 + FLIP_DIST x
    // blocks past FLIP_FREE / 3). Priors, off for ball until the PC re-measures the mains' flip distances.
    FLIP_FREE: 3, FLIP_DIST: { ball: 0, spider: 0.5 },
    // swing: each press pays a slip that grows with the local clicks a second past SWING_CPS0 ("a lot of cps ... becomes
    // impossible to control"), x SWING_MINI when mini ("crazy fast"). No main level has swing: priors.
    SWING_CPS0: 2, SWING_CPS_K: 0.5, SWING_MINI: 1.5,
    // wave: its press timing (WAVE_TIMING) x WAVE_REV upside down ("reverse might be very awkward") and x WAVE_FAST at 3x
    // speed or more. 1 = off until the PC's re-measure carries the mains' wave speeds and gravity (Deadlocked, ToE2, ...).
    WAVE_REV: 1, WAVE_FAST: 1,
    // ufo (Evgeni: fine in open places, "one of the most impossible" when several clicks must be planned, and touchy next to
    // gravity): a ufo press in a chain of UFO_CHAIN0+ presses each under UFO_GAP_MS apart pays a slip x (1 + UFO_CHAIN_K x
    // presses past UFO_CHAIN0 - 1), x UFO_GRAV within GRAV_RECENT_MS / 4 of a gravity flip. Open ufo stays as before. Priors:
    // the mains' ufo is mostly open (longest chains ToE 7, ToE2 6), the fit does not move with them.
    UFO_GAP_MS: 450, UFO_CHAIN0: 3, UFO_CHAIN_K: 0.5, UFO_GRAV: 2,
    // HOLD: the share of its slip + timing a cube press pays when a hold through its staircase takes it (holdableOf; 1 =
    // no change, until refitted on the PC's re-measure, which lists each main's holdable presses)
    HOLD: 1,
    // BLOCK_PEN: the slip a press pays when the gap before it punishes a spammed tap or a held press (Evgeni 2026-11-30:
    // blockers are "an increase in difficulty"); a prior, not fitted (the mains' blockers are not measured yet), used only
    // when the caller passes opts.blocked
    BLOCK_PEN: 0.01,
    // RELEASE: how much of a timing window's cost a release window pays (a prior: 1 = the same as a press timing, unfitted;
    // a window over ~300 ms costs next to nothing), used only when the caller passes opts.release
    RELEASE: 1,
    // REACT: a press that must come soon after a portal switch -- its window closes REACT_MS or less after the switch and
    // did not open before it -- pays lg10(1 - REACT_PEN * (1 - react / REACT_MS)) on top of SETTLE's cut (Evgeni 2026-11-30:
    // the stair path is "harder than other a lot because of quick reaction after portal swaps"; its flips close 370-410 ms
    // after the gravity portal, past SETTLE's 300 ms, so nothing priced them). Fit on the mains: tools/portalreact.js mains.
    REACT_MS: 600, REACT_PEN: 0.1,
    // stars ~ a + b log10(score), least squares on the 21 mains (a reading aid: "about a 6-star level"); and the label cuts,
    // midway between the faces the mains carry (Easy Stereo Madness / Back On Track ... Demon Clubstep, ToE 2, Deadlocked)
    STARS: [9.26, 9.17], CUTS: [[0.25, "Easy"], [0.47, "Normal"], [0.7, "Hard"], [1.25, "Harder"], [1.95, "Insane"]] };
  const FLYM = new Set(["ship", "ufo", "wave", "swing"]);
  const REV_FREE = new Set(["ball", "spider", "swing"]);   // modes that flip on every click: upside down is not "reverse" there
  const lg10 = x => -Math.log10(Math.max(x, 1e-9));
  // the flight room's min slack per second glitches (ToE 2 second 34 reads 0 in a corridor the route flies): a 3-second
  // running median within one mode stretch. raw = [{t, mode, slack, n}] (flyRoom's entries).
  function cleanFly(raw) {
    return raw.map((f, i) => {
      const same = [raw[i - 1], f, raw[i + 1]].filter(g => g && g.mode === f.mode && Math.abs(g.t - f.t) <= 1).map(g => g.slack).sort((a, b) => a - b);
      return { ...f, slack: same.length === 3 ? same[1] : same.length === 2 ? (same[0] + same[1]) / 2 : f.slack };
    });
  }
  // a whole level's v2 from its actions ({tick, ms, mode, afterSwitchMs, hi?, lateOpen?}), its run path and its flight room
  // entries (flyRoom). Marks each action with v2 (its cost), upside, dual, asym, mirror, sinceFlipMs.
  // how far a ball / spider flip carries: blocks of height from the press until the player stands again (2 s at most)
  function flipBlocks(path, t0) {
    const s0 = path[Math.min(t0, path.length - 1)]; if (!s0) return 0;
    for (let t = t0 + 2; t < Math.min(path.length, t0 + 2 * TPS); t++) { const s = path[t];
      if (s.mode !== s0.mode) break; if (s.grounded) return Math.abs(s.y - s0.y) / 30; }
    return 0;
  }
  function scoreV2(w, path, acts, fly, opts) {
    opts = opts || {}; const W = Object.assign({}, V2, opts.v2 || {});
    const flipAt = []; for (let t = 1; t < path.length; t++) if (path[t].grav !== path[t - 1].grav) flipAt.push(t);
    const HOLDM = { ship: 1, wave: 1 };
    // where the two dual players change places (one passes the other's height): the paths intertwine
    const crossAt = []; { let sg = 0; for (let t = 0; t < path.length; t++) { const s = path[t]; if (!s.p2) { sg = 0; continue; }
      const d = Math.sign(Math.round(s.y - s.p2.y)); if (d && sg && d !== sg) crossAt.push(t); if (d) sg = d; } }
    routeBugsOf(acts, opts);
    const mir = (w.objects || []).filter(o => o.id === 45 || o.id === 46).sort((a, b) => a.x - b.x);
    const slip = lg10(1 - W.LAPSE);
    const parts = { slips: 0, timing: 0, settle: 0, grav: 0, dual: 0, flight: 0 };
    let k = 0;
    for (const a of acts) {
      const s = path[Math.min(a.tick, path.length - 1)];
      while (k < flipAt.length && flipAt[k] <= a.tick) k++;
      a.upside = !!(s && s.grav < 0); a.dual = !!(s && s.p2); a.asym = !!(s && s.p2 && s.p2.mode !== s.mode); a.holdtap = a.asym && (HOLDM[s.mode] ? 1 : 0) !== (HOLDM[s.p2.mode] ? 1 : 0);
      a.sinceFlipMs = k ? msOf(a.tick - flipAt[k - 1]) : null;
      let on = false; for (const o of mir) { if (o.x > a.x) break; on = o.id === 45; } a.mirror = on;
      let lc = null; for (const t of crossAt) { if (t > a.tick) break; lc = t; }
      a.sinceCrossMs = a.dual && lc !== null ? msOf(a.tick - lc) : null;
      const cross = a.sinceCrossMs !== null && a.sinceCrossMs < W.DUAL_CROSS_MS ? lg10(1 - W.DUAL_CROSS_PEN) : 0;
      const dual = (a.asym ? lg10(1 - W.DUAL_ASYM_PEN) : a.dual ? lg10(1 - W.DUAL_PEN) : 0) + (a.holdtap ? lg10(1 - (W.DUAL_HOLDTAP_PEN || 0)) : 0) + (a.mirror ? lg10(1 - W.MIRROR_PEN) : 0) + cross;
      let c = dual; parts.dual += dual;
      if (a.routeBug === "double") { a.v2 = c; continue; }   // a jitter tap of the route: no press of the level
      // the wave's press windows are real (it turns on the press, no float to correct with): half their timing cost
      // (the user, 2026-11-28: Deadlocked's 3x waves "much tighter than anything before"; the fit: 0.25-1 alike, 0.897 -> 0.901)
      if (a.mode === "wave" && W.WAVE_TIMING) { const wk = (a.upside ? W.WAVE_REV : 1) * (s && s.sp >= 3 ? W.WAVE_FAST : 1);
        const t = wk * W.WAVE_TIMING * lg10(erf(a.ms / 2 / (W.SIGMA * Math.SQRT2))); c += t; parts.timing += t; }
      if (a.mode === "ufo") { let n = 1, j = acts.indexOf(a);
        for (; j > 0 && acts[j - 1].mode === "ufo" && msOf(acts[j].tick - acts[j - 1].tick) < W.UFO_GAP_MS; j--) n++;
        a.chain = n; const near = a.sinceFlipMs !== null && a.sinceFlipMs < W.GRAV_RECENT_MS / 4;
        if (n >= W.UFO_CHAIN0 || near) { const uk = (1 + W.UFO_CHAIN_K * Math.max(0, n - W.UFO_CHAIN0 + 1)) * (near ? W.UFO_GRAV : 1);
          const sl = lg10(1 - Math.min(0.5, uk * W.LAPSE)); c += sl; parts.slips += sl; } }
      if (a.mode === "swing") { const n = acts.filter(b => b.mode === "swing" && Math.abs(b.tick - a.tick) <= TPS).length / 2;
        a.cps = n; const sk = (1 + W.SWING_CPS_K * Math.max(0, n - W.SWING_CPS0)) * (s && s.mini ? W.SWING_MINI : 1);
        const sl = lg10(1 - Math.min(0.5, sk * W.LAPSE)); c += sl; parts.slips += sl; }
      if (robotFullHold(acts, a)) { a.fullHold = true; a.v2 = c; continue; }   // a full robot hold: the take-off is the timing
      if (!FLYM.has(a.mode)) {
        let mk = (W.MODE_K && W.MODE_K[a.mode]) || 1;
        if (a.upside && W.REV_K && !REV_FREE.has(a.mode)) { mk *= W.REV_K; a.reverse = true; }
        const fd = W.FLIP_DIST && W.FLIP_DIST[a.mode];
        if (fd) { a.flipBlocks = flipBlocks(path, a.tick); mk *= 1 + fd * Math.max(0, a.flipBlocks - W.FLIP_FREE) / 3; }
        a.modeK = mk;
        let timing = a.routeBug ? 0 : lg10(erf(a.ms / mk / 2 / (W.SIGMA * Math.SQRT2)));
        if (a.held) timing *= W.HOLD;   // a press a hold through the staircase takes ("fake cps")
        const grav = a.upside || (a.sinceFlipMs !== null && a.sinceFlipMs < W.GRAV_RECENT_MS) ? lg10(1 - W.GRAV_PEN) : 0;
        const opensBefore = a.afterSwitchMs !== null && a.afterSwitchMs !== undefined && a.ms > a.afterSwitchMs + 1;
        const settle = opensBefore || lateOpenOf(a) ? 0 : lg10(settleOf(a, D.SETTLE, false));
        const sl = mk === 1 ? slip : lg10(1 - Math.min(0.5, mk * W.LAPSE));   // every click pays its slip, held or not (Evgeni 2026-11-28: "its the clicking itself that exists")
        const rms = a.afterSwitchMs, react = W.REACT_MS && rms != null && rms < W.REACT_MS && !opensBefore && !lateOpenOf(a) && !a.routeBug
          ? lg10(1 - W.REACT_PEN * (1 - Math.max(0, rms) / W.REACT_MS)) : 0;
        c += sl + timing + grav + settle + react;
        parts.slips += sl; parts.timing += timing; parts.grav += grav; parts.settle += settle; if (react) parts.react = (parts.react || 0) + react;
      }
      // a press after a gap with a blocker (tools/blockers.js blockersOf: a spammed tap or a held press dies there): the
      // player must also NOT press through that gap; opts.blocked = Set of press ticks (no set: nothing, the mains' fit stands)
      // a press that must be let go fast (tools/releasewin.js: held past its window it jumps / flips again; Evgeni 2026-11-30:
      // "you click and have to release not to jump again ... from a blue orb close to the ground ... really really hard"): the
      // release is a second timing, a window of opts.release.get(tick) ms (no map: nothing, the mains' fit stands)
      if (opts.release && opts.release.has(a.tick) && W.RELEASE) { const ms = opts.release.get(a.tick), t = W.RELEASE * lg10(erf(ms / 2 / (W.SIGMA * Math.SQRT2))); c += t; parts.release = (parts.release || 0) + t; a.releaseMs = ms; }
      if (opts.blocked && opts.blocked.has(a.tick) && W.BLOCK_PEN) { const b = lg10(1 - W.BLOCK_PEN); c += b; parts.blocked = (parts.blocked || 0) + b; }
      a.v2 = c;
    }
    const cf = cleanFly((fly || []).map(f => ({ ...f, slack: flySlack(f, W) }))); let flySec = 0;
    for (const f of cf) { const share = Math.min(1, (f.n || 60) / 60); flySec += share;
      f.v2 = share * (lg10(erf(f.slack / 2 / (W.FLY_SPREAD * Math.SQRT2))) + W.FLY_SLIPS * slip); parts.flight += f.v2; }
    const total = Object.values(parts).reduce((t, x) => t + x, 0);
    for (const key of Object.keys(parts)) parts[key] = +parts[key].toFixed(4);
    return { score: total, parts, flySeconds: flySec, fly: cf, stars: starsOf(total), label: labelV2(total), weights: W };
  }
  // Route bugs (Evgeni, 2026-11-28, of the mains' 8 ms timings: "those are 'bugs' in the human way"): a jumping press
  // with a window under BUG_MS (2-4 ticks: no main level asks that of a player; Hexagon Force's 8 ms ball press,
  // Deadlocked's 8 ms cube and ball taps) is the route's choice of a bad spot, not the level's timing: its timing is not
  // scored (the slip stays). A jumping tap under DOUBLE_MS after the press before it is a jitter double click of the route
  // (Deadlocked 48.57 / 48.60 s, Dash, ToE 2): it is not a press at all. Marks a.routeBug = "tiny" | "double"; returns
  // the marked ones. The route itself still wants a re-plan there (tools/difficulty_solve.js N --replan, on the PC).
  // BY TIER (Evgeni 2026-11-29): the top 1-2 levels ask a few clicks of 2-3 ticks at 240 fps (8-12 ms, "ridiculously
  // hard"), the top human level is 4-5 ticks (17-21 ms, ~one 60 fps frame) on some clicks only. So under 17 ms is a route
  // bug for every main level and every tier below the top demons; for a top demon (opts.top, or opts.bugMs) only a window
  // under 2 ticks (8 ms) is. DIFFICULTY.md "How tight a click can be".
  const BUG_MS = 17, BUG_MS_TOP = 8, DOUBLE_MS = 80;
  function routeBugsOf(acts, opts) {
    opts = opts || {}; const bugMs = opts.bugMs != null ? opts.bugMs : opts.top ? BUG_MS_TOP : BUG_MS;
    const out = [];
    for (let i = 0; i < acts.length; i++) { const a = acts[i], b = acts[i - 1]; a.routeBug = null;
      if (FLYM.has(a.mode)) continue;
      if (b && !FLYM.has(b.mode) && a.type === "tap" && (a.tick - b.tick) / TPS * 1000 < DOUBLE_MS) a.routeBug = "double";
      else if (a.ms < bugMs) a.routeBug = "tiny";
      if (a.routeBug) out.push(a); }
    return out;
  }
  // Holdable staircases (Evgeni, 2026-11-28: "in some staircases in early levels you can just hold and thats the intended
  // human way. pros just click but its like fake cps ... the difficulty of a staircase is surely smaller due to the hold"):
  // a run of cube taps the player can fly through by holding the button from the first press to the last release (GD's
  // cube jumps again on landing while held). Greedy from each cube tap: merge it with the next ones while the whole route,
  // the rest unchanged, still clears. Marks a.held = true on the presses a hold takes (not the first: that one is still
  // pressed) and returns their ticks. Needs the level and the route's events: replays only (one P.run per try).
  const HOLD_GAP_MS = 1500;
  // a hold counts when the level still clears and no portal the route takes is passed by (Deadlocked, 2026-12-24: one hold of 14 went
  // past a portal, so tools/tight.js threw all 14 away and mainquirks.js kept counting them)
  function holdFine(w, ev, r0) {
    const skips = (path, e) => !!(P.skipCheck && P.skipCheck(w, path, e)), was = skips(r0.path, ev);
    return h => { const e = eventsOf(h), r = P.run(w, e); return !!r.done && (was || !skips(r.path, e)); };
  }
  function holdableOf(w, events, acts, opts) {
    opts = opts || {}; const out = [];
    const ev = (events || []).slice().sort((a, b) => a.tick - b.tick);
    const r0 = P.run(w, ev); if (!r0.done || !ev.length) return out;   // the route itself must clear
    const N = r0.path.length + 1, base = heldArray(ev, N);
    const relAfter = t => { for (const e of ev) if (e.tick > t && e.type === "release") return e.tick; return N - 1; };
    const ok = holdFine(w, ev, r0);
    const cube = acts.filter(a => a.mode === "cube" && a.type === "tap").sort((a, b) => a.tick - b.tick);
    for (const a of acts) a.held = false;
    for (let i = 0; i < cube.length; i++) {
      let j = i, h = base;
      while (j + 1 < cube.length && (cube[j + 1].tick - cube[j].tick) / TPS * 1000 < HOLD_GAP_MS) {
        const t = base.slice(), r = relAfter(cube[j + 1].tick);
        for (let k = cube[i].tick; k < r; k++) t[k] = true;
        if (!ok(t)) break;
        h = t; j++;
      }
      for (let k = i + 1; k <= j; k++) { cube[k].held = true; out.push(cube[k].tick); }
      if (j > i && opts.debug) opts.debug(`hold ${(cube[i].tick / TPS).toFixed(2)}-${(cube[j].tick / TPS).toFixed(2)} s: ${j - i} taps held through`);
      i = j;
    }
    return out;
  }
  // the human route WITH those holds (Evgeni 2026-11-29 on the showcase's "busiest stretch" cards: staircases tapped where a
  // person holds are "fake"): the same greedy as holdableOf, but the result is the route itself -- each holdable run of cube
  // taps becomes one press held to the last one's release. Returns { events, merged } (merged = taps folded into holds).
  function holdRoute(w, events) {
    const ev = (events || []).slice().sort((a, b) => a.tick - b.tick);
    const r0 = P.run(w, ev); if (!r0.done || !ev.length) return { events: ev, merged: 0 };
    const N = r0.path.length + 1, ok = holdFine(w, ev, r0); let h = heldArray(ev, N), merged = 0;
    const presses = () => eventsOf(h).filter(e => e.type === "press").map(e => e.tick);
    const modeAt = t => (r0.path[Math.min(t, r0.path.length - 1)] || {}).mode;
    let cube = presses().filter(t => modeAt(t) === "cube");
    for (let i = 0; i < cube.length; i++) {
      let j = i;
      while (j + 1 < cube.length && (cube[j + 1] - cube[j]) / TPS * 1000 < HOLD_GAP_MS) {
        const t = h.slice(); let k = cube[j + 1]; while (k < N && t[k]) k++;   // to the next tap's release
        for (let u = cube[i]; u < k; u++) t[u] = true;
        if (!ok(t)) break;
        h = t; j++; merged++;
      }
      i = j;
    }
    return { events: eventsOf(h), merged };
  }
  // one flown second's slack as the score sees it: {slack, clearSlack?, sp?} -> units (see FLY_CLEAR / FLY_SPEED)
  function flySlack(f, W) {
    W = W || V2; let sl = f.slack;
    if (W.FLY_CLEAR && f.clearSlack != null) sl = Math.min(sl, W.FLY_CLEAR * f.clearSlack);
    if (W.FLY_SPEED && f.sp != null && P.SPEEDS[f.sp]) sl *= Math.pow(P.SPEEDS[1].x / P.SPEEDS[f.sp].x, W.FLY_SPEED);
    return sl;
  }
  const starsOf = v => Math.max(1, Math.min(16, V2.STARS[0] + V2.STARS[1] * Math.log10(Math.max(v, 1e-3))));
  function labelV2(v) { for (const [c, n] of V2.CUTS) if (v < c) return n; return "Demon"; }

  // Trigger-like objects the player cannot see coming (moving, hiding or spawning things).
  // Ids from the 2.x editor (sure:false): 901 move, 1007 alpha, 1049 toggle, 1268 spawn,
  // 1346 rotate, 1347 follow, 1006 pulse (cosmetic, excluded), 29/30 colour (cosmetic, excluded).
  const HIDING = new Set([901, 1007, 1049, 1268, 1346, 1347]);

  function quantile(a, q) { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(q * b.length))]; }

  // Score a level. sol = a solver result ({ok, events, clicks, sweep}) or {events}.
  function score(w, sol, opts) {
    opts = opts || {};
    const sigma = opts.sigma || D.SIGMA;
    // score the route a person would play (taps, not long holds) unless asked for the raw one
    const hu = opts.raw ? { events: sol.events || [], changed: 0 } : humanize(w, sol.events || []);
    let events = hu.events;
    let acts = opts.actions || ((sol.clicks && sol.clicks.length && !sol.sweep && sol.ok && !hu.changed)
      ? actionsFromExact(w, sol) : measureWindows(w, events, opts));
    // a player avoids a tight timing when the level offers an easier route (easierRoute)
    let rerouted = { changed: 0, log: [] };
    if (!opts.raw && !opts.actions && opts.route !== false) {
      rerouted = easierRoute(w, events, acts, opts);
      if (rerouted.changed) { events = rerouted.events; acts = rerouted.acts; }
    }
    const r = P.run(w, events);
    const path = r.done ? r.path : r.path.slice(0, Math.max(1, r.path.length - TPS));
    const secs = (path.length - 1) / TPS, endX = path[path.length - 1].x;
    // Forced right after a portal switch (mode, speed, gravity portal, size): the player has not
    // settled into the new mode yet. Per input, afterSwitchMs = ms from the last switch at or
    // before it to its window's end; under SETTLE the input's chance is scaled by afterSwitchMs /
    // SETTLE. Fitted on the user's first attempts at two GDLM levels (physics session's
    // local/real_stats.jsonl, 2026-11-23): a wave entry closing 54 ms after the portal passed 1 of 5
    // times, a jump closing 171 ms after a wave exit 1 of 2 (a 92 and a 129 ms window, which alone
    // give ~100%). Maximum likelihood 315 ms. opts.settle === false turns it off.
    const switchTicks = [];
    for (let t = 1; t < path.length; t++) {
      const s0 = path[t - 1], s1 = path[t];
      if (s1.mode !== s0.mode || s1.sp !== s0.sp || !!s1.mini !== !!s0.mini || (s1.grav !== s0.grav && /portal/.test(s1.act || ""))) switchTicks.push(t);
    }
    let afterSwitch = 0;
    for (const a of acts) {
      let k = -1; for (let i = 0; i < switchTicks.length && switchTicks[i] <= a.tick; i++) k = i;
      a.afterSwitchMs = k < 0 ? null : msOf((a.hi !== undefined ? a.hi : a.tick) - switchTicks[k]);
      // a window whose late end hit the search limit (MAX_SHIFT) does not close there: its real end is later, so
      // afterSwitchMs is only a floor and the press is not forced (tools/balance.js found it: 6 of FROSTBITE's 9
      // after-portal presses had 404 ms windows "closing" exactly 200 ms after the portal, 1.06 of its 2.66)
      a.lateOpen = lateOpenOf(a);
      a.settle = settleOf(a, D.SETTLE, opts.lateOpen);
      if (a.settle < 1) afterSwitch++;
    }
    // Chains with no time to correct (the physics session, GDLM 46 v2: "can't adjust" orb chains,
    // the user: "I mostly died deaths not really my fault"). Inputs in jumping modes closer than
    // CHAIN_GAP are one chain; its joint chance (every input jittered at once, none re-planned)
    // is set against the product of its windows. Reported only: at a 300 ms gap it adds little on
    // GDLM 46, at 400 ms it predicts 62% deaths in a stretch where the user had 33%.
    // Only on opts.chains: true (tools/balance.js): 200 replays per chain and nothing else reads it.
    const chains = [];
    if (opts.chains === true) {
      const J = acts.filter(a => !/ship|wave|swing/.test(a.mode));
      let ch = [];
      const flush = () => { if (ch.length > 1) chains.push(ch); ch = []; };
      for (const a of J) { if (ch.length && a.tick - ch[ch.length - 1].tick >= D.CHAIN_GAP / 1000 * TPS) flush(); ch.push(a); }
      flush();
    }
    const heldAll = chains.length ? heldArray(events, r.path.length + 1) : null;
    let chainExtra = 0, worstChain = null;
    for (const c of chains) {
      const ind = c.reduce((t, a) => t - Math.log10(Math.max(hitChance(a.ms, sigma, opts.lapse), 1e-9)), 0);
      const j = jointCost(w, heldAll, r.path, c[0].tick - 1, c[c.length - 1].tick + 1, sigma);
      if (j > ind) { chainExtra += j - ind; if (!worstChain || j - ind > worstChain.extra) worstChain = { x: c[0].x, inputs: c.length, extra: j - ind, joint: j }; }
    }
    let logAtt = 0, deaths = 0;
    for (const a of acts) {
      a.p = Math.max(hitChance(a.ms, sigma, opts.lapse) * (opts.settle === false ? 1 : a.settle), 1e-9);
      logAtt += -Math.log10(a.p);
      deaths += 1 / a.p - 1; // practice mode: each input retried from just before it until it works
    }
    // streaks of tight inputs
    let streak = 0, best = 0, prev = -1e9;
    for (const a of acts) {
      if (a.ms < D.TIGHT) { streak = (a.tick - prev) / TPS <= D.STREAK_GAP ? streak + 1 : 1; prev = a.tick; best = Math.max(best, streak); }
    }
    // busiest 5 s of inputs
    let cps5 = 0;
    for (let i = 0, j = 0; i < acts.length; i++) { while (acts[i].tick - acts[j].tick > 5 * TPS) j++; cps5 = Math.max(cps5, (i - j + 1) / 5); }
    // reading: inputs per screen of look-ahead, and seconds of look-ahead at the speeds used
    const ahead = acts.map(a => D.VIEW_AHEAD / (P.SPEEDS[a.sp].x * 60));
    const gaps = corridor(w, path);
    const hidden = w.objects.filter(o => HIDING.has(o.id) && o.x <= endX).length;
    const unsupported = w.objects.filter(o => P.objInfo(o.id).kind === "unsupported" && o.x <= endX).length;
    const ms = acts.map(a => a.ms);
    // recovery: time from landing to the next press. Land-and-jump-again chains under ~150 ms
    // were the wall on the style session's GDLM 42 (all 8 of the user's deaths, mouse, normal
    // mode), even with fair windows. Reported, not in the score yet (one level of data).
    let quick = 0, prevT = -1;
    for (const a of acts) {
      if (a.type === "release" || a.mode !== "cube") { prevT = a.tick; continue; }
      let land = null;
      for (let t = Math.min(a.tick + 1, path.length - 1); t > Math.max(prevT, 0); t--) if (path[t].grounded && !path[t - 1].grounded) { land = t; break; }
      // the latest moment the press still works, counted from the landing: how long the player
      // has to see the landing and react (a press on the landing step itself is just early)
      a.recoveryMs = land === null ? null : msOf((a.hi !== undefined ? a.hi : a.tick) - land);
      if (a.recoveryMs !== null && a.recoveryMs < 150) quick++;
      prevT = a.tick;
    }
    // density and switching (the knowledge session's 91 community levels: Hard differs from
    // Normal by these more than by tight timing): things the path touches, changes of mode,
    // gravity or speed, and rests (1.5 s or more with no input), all per minute
    let touches = 0, switches = 0, rests = 0;
    for (let t = 1; t < path.length; t++) {
      const s0 = path[t - 1], s1 = path[t], act = s1.act || "";
      if (/orb|pad|portal/.test(act)) touches++;
      if (s1.mode !== s0.mode || s1.grav !== s0.grav || s1.sp !== s0.sp) switches++;
    }
    for (let i = 1; i < acts.length; i++) if ((acts[i].tick - acts[i - 1].tick) / TPS >= 1.5) rests++;
    const perMin = x => x / Math.max(secs, 1e-9) * 60;
    // the v2 score is THE score (logAttempts); v1 (the timing model fitted on his runs, every press's slip and after-portal
    // cut) stays as logAttemptsV1. opts.v1 = true returns v1 as logAttempts (the old behaviour).
    if (opts.holds !== false && V2.HOLD !== 1 && r.done) holdableOf(w, events, acts);
    const v2 = scoreV2(w, path, acts, opts.fly || flyRoom(w, path), opts);
    const useV1 = opts.v1 === true;
    return {
      logAttemptsV1: logAtt, v2: { score: v2.score, parts: v2.parts, flySeconds: v2.flySeconds, stars: v2.stars, label: v2.label },
      stars: v2.stars,                             // about how many stars (the main levels' scale), from the v2 score
      touchesPerMin: perMin(touches), switchesPerMin: perMin(switches), restsPerMin: perMin(rests),
      quickRecoveries: quick,                      // presses < 150 ms after a landing
      chainExtra, worstChain,                      // log10 attempts more if quick chains are not corrected (not in the score)
      forcedAfterSwitch: afterSwitch,              // windows closing < SETTLE ms after a portal switch (their chance is scaled)
      actions: acts, events, humanized: hu.changed, rerouted: rerouted.log || [],
      seconds: secs, blocks: endX / 30, complete: !!r.done,
      inputs: acts.length,
      perSecond: acts.length / Math.max(secs, 1e-9),
      peak5s: cps5,
      tightest: ms.length ? Math.min(...ms) : null,
      medianMs: quantile(ms, 0.5),
      tight: ms.filter(m => m < D.TIGHT).length,
      streak: best,
      logAttempts: useV1 ? logAtt : v2.score,      // the score (v2; log10 of expected attempts in v1's reading)
      practiceDeaths: deaths,                      // expected deaths to clear it in practice mode (v1 model)
      perMinute: (useV1 ? logAtt : v2.score) / Math.max(secs, 1e-9) * 60, // the same per minute played (for partial runs)
      lookAhead: quantile(ahead, 0.5),             // s of warning before an input, typical
      // free height (units, 30 = a row) per flying mode, blocks and hazards both: min and median
      room: Object.fromEntries(Object.entries(gaps).map(([m, g]) => [m, { min: Math.min(...g), median: quantile(g, 0.5) }])),
      shipGap: gaps.ship ? { min: Math.min(...gaps.ship), median: quantile(gaps.ship, 0.5) } : null,
      hiddenTriggers: hidden, unsupported,
    };
  }

  // Layout of a level, from its objects alone (no solving, so cheap for hundreds of levels).
  // What separates Easy..Harder (knowledge/levels/modes_low_tier.md, 91 rated community levels):
  // room after each portal (lead-in), the share of columns holding a hazard, section length,
  // orbs/pads per minute and rests. Sections are cut at mode and speed portals; seconds use each
  // section's speed. Static: levels that move their gameplay with triggers (2.2) read as emptier.
  const BPS = [8.4, 10.4, 12.9, 15.6, 19.2]; // blocks per second at 0.5x, 1x, 2x, 3x, 4x
  function layout(w) {
    const cut = w.items.filter(b => b.kind === "mode" || b.kind === "speed").sort((a, b) => a.x0 - b.x0);
    const haz = w.items.filter(b => b.kind === "hazard"), act = w.items.filter(b => b.kind === "orb" || b.kind === "pad");
    const end = w.endX - 90;
    let sp = w.startSpeed, x = 0;
    const secs = [];
    const bounds = cut.map(b => ({ x: (b.x0 + b.x1) / 2, sp: b.kind === "speed" ? b.d.speed : null }));
    bounds.push({ x: end, sp: null });
    const hazCols = new Set(haz.map(b => Math.floor((b.x0 + b.x1) / 60)));
    let total = 0, leadSum = 0, leadN = 0, fast = 0;
    const modes = new Set(["cube"].concat(cut.filter(b => b.kind === "mode").map(b => b.d.mode)));
    for (const bd of bounds) {
      const blocks = (bd.x - x) / 30;
      if (sp >= 2) fast += blocks / BPS[sp];
      if (blocks >= 8) {
        const t = blocks / BPS[sp]; secs.push(t); total += t;
        const first = haz.filter(h => h.x0 >= x && h.x0 < bd.x).reduce((m, h) => Math.min(m, h.x0), bd.x);
        leadSum += Math.min((first - x) / 30, 20); leadN++;
      } else if (blocks > 0) total += blocks / BPS[sp];
      x = bd.x; if (bd.sp !== null) sp = bd.sp;
    }
    const cols = Math.max(1, Math.floor(end / 30));
    let rests = 0, run = 0;
    for (let c = 0; c < cols; c++) { if (hazCols.has(c)) { if (run >= 6) rests++; run = 0; } else run++; }
    const min = Math.max(total, 1e-9) / 60;
    return {
      seconds: total, sections: secs.length, secsPerSection: secs.length ? total / secs.length : total,
      leadIn: leadN ? leadSum / leadN : 0,                 // blocks from a portal to its first hazard (capped 20)
      hazCols: hazCols.size / cols,                         // share of columns with a hazard
      haz10: haz.length / cols * 10,                        // hazards per 10 blocks
      orbsPadsPerMin: act.length / min, restsPerMin: rests / min, switchesPerMin: cut.length / min,
      fastShare: fast / Math.max(total, 1e-9),             // share of the time at 2x or faster
      modes: modes.size,                                    // distinct game modes
    };
  }

  // Tier from layout: a linear model on standardised layout features, fit by
  // tools/difficulty_tiers.js (rated community levels before 2.2 + official 1-8). Returns a
  // continuous tier, 1 = Easy, 2 = Normal, 3 = Hard, 4 = Harder (above 4: harder than Harder).
  const TIER_FEATURES = [
    ["leadIn", r => r.leadIn], ["hazCols", r => r.hazCols], ["haz10", r => r.haz10],
    ["orbsPads", r => Math.log1p(r.orbsPadsPerMin)], ["rests", r => r.restsPerMin],
    ["section s", r => Math.log(Math.max(r.secsPerSection, 0.5))], ["switches", r => r.switchesPerMin],
    ["fast", r => r.fastShare || 0], ["modes", r => r.modes || 1],
  ];
  // fit 2026-11-22 on 81 levels; leave-one-out Spearman 0.55, exact tier 37%, within one tier 89%
  let TIER_MODEL = {"mean":[5.7842,0.5889,15.6255,3.3251,9.2098,1.9964,20.541,0.2172,4.4321],"sd":[4.7211,0.2542,12.4113,1.2171,7.5703,0.8357,19.4128,0.2363,1.6476],"w":[2.5062,-0.1373,0.5851,-0.0605,0.2793,0.0606,0.3699,0.2446,0.2674,0.0064]};
  function tierFromLayout(lay, model) {
    const m = model || TIER_MODEL;
    if (!m) return null;
    return TIER_FEATURES.reduce((t, [, f], j) => t + m.w[j + 1] * (f(lay) - m.mean[j]) / m.sd[j], m.w[0]);
  }

  // humanCost(w, events, opts) -> { cost, terms, actions }: how hard a route is FOR A PERSON, lower is better --
  // the one cost every solver's final pick and the viewer's natural route use (the user, 2026-11-23: "the
  // natural route = the valid route with the lowest human cost"; physics wires it into lib/natural.js).
  // In log10-attempts units, so the main term IS the difficulty score of exactly this route (no humanize, no
  // route choice: the caller's candidates are the choice):
  //   windows   -sum log10 p over every input (lenient windows, measureWindows; settling after a portal)
  //   presses   0.01 a press (0.002 in a flying mode): of two equally safe routes, the one with fewer inputs
  //   centre    0.02 x how far each input sits from the middle of its window (0 = middle, 1 = at an edge):
  //             a route timed at its windows' edges looks wrong when replayed and is not what a person does
  //   marks     0.05 per jump mark (deco group 990; pieces within 45 units are one) with no jump (jump, flap or
//             orb firing -- a held button jumps on landing too) within 60 units: off the indicated path
  //   beat      opts.beats (level-time seconds): 0.005 x distance to the nearest beat in beats, per press (off
  //             unless given; the user: sync loosely)
  // opts.actions: windows already measured for these events (skips the measuring).
  //   clearance 0.1 a second that a flying mode (ship, UFO, wave, swing) spends nearer a wall, hazard or the band's
  //             floor/roof than the corridor forces: closer than min(12, room / 4) units to the nearest one, room =
  //             the free height around it (physics, Stereo Madness's first ship: the solver's line rides floor and
  //             ceiling 62% of the time; the user: "just flying somewhat straight through the paths")
  //   presses   in a flying mode 0.002 a press, not 0.01: hover taps are how a person flies
  //   pointless 0.05 per cube jump over nothing (lib/natural.js pointlessJumps: from the ground, lands no higher,
  //             nothing under or near the arc) -- the user: "just dropping in the staircases is usually the intended
  //             way", a jump there "creates a timing"; walking off costs nothing
  const HC = { ORB_OFF: 0.03, ORB_SLACK: 12, POINTLESS: 0.05, PRESS: 0.01, PRESS_FLY: 0.002, CENTRE: 0.02, MARK: 0.05, BEAT: 0.005, MARK_DIST: 60, CLEAR: 0.1, CLEAR_MAX: 12, CLEAR_ROOM: 0.25 };
  const FLY = /^(ship|ufo|wave|swing)$/;
  // lib/natural.js's pointlessJumps, looked up when called (natural.js uses humanCost: no load-time cycle)
  function pointlessOf(w, events) {
    const N = typeof module !== "undefined" && typeof require !== "undefined" ? require("./natural.js") : GD;
    const f = N.pointlessJumps || (typeof GD !== "undefined" && GD.pointlessJumps);
    try { return f ? f(w, events).length : 0; } catch (e) { return 0; }
  }
  // seconds a route's flying ticks spend nearer a surface than the corridor forces (see HC.CLEAR)
  function clearanceSeconds(w, path) {
    let close = 0;
    for (let t = 0; t < path.length; t += 2) {
      const s = path[t];
      if (!FLY.test(s.mode)) continue;
      const h = s.mode === "wave" ? (s.mini ? 3 : 5) : (s.mini ? 9 : 15);
      let up = isFinite(s.ceilY) ? s.ceilY - s.y : 600, down = s.y - (isFinite(s.floorY) ? s.floorY : 0);
      for (let c = Math.floor((s.x - h) / 30); c <= Math.floor((s.x + h) / 30); c++) {
        for (const b of w.cols.get(c) || []) {
          if (b.kind !== "hazard" && b.kind !== "solid" && b.kind !== "slope") continue;
          if (!(s.x - h < b.x1 && b.x0 < s.x + h)) continue;
          if (b.y0 >= s.y) up = Math.min(up, b.y0 - s.y); else if (b.y1 <= s.y) down = Math.min(down, s.y - b.y1);
        }
      }
      const eu = Math.max(0, up - h), ed = Math.max(0, down - h), room = Math.min(eu + ed, 600);
      if (Math.min(eu, ed) < Math.min(HC.CLEAR_MAX, room * HC.CLEAR_ROOM)) close += 2;
    }
    return close / TPS;
  }
  function humanCost(w, events, opts) {
    opts = opts || {};
    const d = score(w, { events }, Object.assign({ raw: true, route: false, chains: false }, opts));
    const presses = events.filter(e => e.type === "press");
    let centre = 0;
    for (const a of d.actions) if (a.lo != null && a.hi != null && a.hi > a.lo) { const mid = (a.lo + a.hi) / 2, half = (a.hi - a.lo) / 2; centre += Math.min(1, Math.abs(a.tick - mid) / half); }
    const r = P.run(w, events), xAt = t => (r.path[Math.min(t, r.path.length - 1)] || {}).x;
    // where the player jumps (a jump, flap or orb fires: a held button jumps again on landing), not where it presses
    const orbNames = new Set(Object.values(P.OBJECTS || {}).filter(o => o.kind === "orb").map(o => o.name)), JUMPS = new Set(["jump", "tap", "flap"]);
    const pressX = r.path.filter(q => q.act && (JUMPS.has(q.act) || orbNames.has(q.act))).map(q => q.x);
    const marks = (w.objects || []).filter(o => o.props && String(o.props[57] || "").split(".").includes("990"));
    // a mark is often several objects (arrow + glow): pieces within 45 units in x are one mark
    const xs = marks.map(m => m.x).filter(x => x < r.end.x).sort((a, b) => a - b), cl = [];
    for (const x of xs) { if (cl.length && x - cl[cl.length - 1].x1 <= 45) cl[cl.length - 1].x1 = x; else cl.push({ x0: x, x1: x }); }
    const missed = cl.filter(c => !pressX.some(x => x >= c.x0 - HC.MARK_DIST && x <= c.x1 + HC.MARK_DIST)).length;
    let beat = 0;
    if (opts.beats && opts.beats.length) for (const e of presses) { const t = e.tick / TPS; let b = Infinity; for (const q of opts.beats) b = Math.min(b, Math.abs(q - t)); beat += b; }
    const flyPress = presses.filter(e => FLY.test((r.path[Math.min(e.tick, r.path.length - 1)] || {}).mode || "")).length;
    // an orb taken off its centre (Evgeni 2026-11-28, Electroman: the route took each blue orb 28-34 units past its centre, at
    // the edge of its reach, so it "skips an orb" and its windows read too tight): per orb fired, how far past ORB_SLACK units
    // from the orb's centre the player was, in orb half-widths
    let orbOff = 0;
    const orbsW = (w.items || []).filter(b => b.kind === "orb");
    for (const q of r.path) if (q.act && orbNames.has(q.act)) {
      let best = Infinity;
      for (const b of orbsW) { const dx = q.x - (b.x0 + b.x1) / 2, dy = q.y - (b.y0 + b.y1) / 2; if (Math.abs(dx) < 60 && Math.abs(dy) < 60) best = Math.min(best, Math.hypot(dx, dy)); }
      if (isFinite(best)) orbOff += Math.max(0, best - HC.ORB_SLACK) / 18;
    }
    const terms = { windows: d.logAttempts, orbOff: HC.ORB_OFF * orbOff, presses: HC.PRESS * (presses.length - flyPress) + HC.PRESS_FLY * flyPress,
      clearance: HC.CLEAR * clearanceSeconds(w, r.path),
      pointless: HC.POINTLESS * pointlessOf(w, events), centre: HC.CENTRE * centre, marks: HC.MARK * missed, beat: HC.BEAT * beat };
    return { cost: Object.values(terms).reduce((a, b) => a + b, 0), terms, actions: d.actions, complete: d.complete };
  }
  const TIER_NAMES = ["Easy", "Normal", "Hard", "Harder"];
  const tierName = t => t === null ? null : t < 1.5 ? "Easy" : t < 2.5 ? "Normal" : t < 3.5 ? "Hard" : t < 4.5 ? "Harder" : "beyond Harder";

  // A rough name for a score, on the official levels' scale (DIFFICULTY.md: where the cut-offs come from)
  // the tier word for a score: v2 cuts (V2.CUTS) by default; v1 = true for a v1 logAttempts
  function label(logAtt, v1) {
    if (!v1) return labelV2(logAtt);
    const cuts = [[0.3, "Easy"], [0.8, "Normal"], [1.5, "Hard"], [2.5, "Harder"], [4, "Insane"]];
    for (const [c, n] of cuts) if (logAtt < c) return n;
    return "Demon";
  }

  Object.assign(GD, { DIFF: D, DIFF_V2: V2, scoreV2, cleanFlyRoom: cleanFly, flySlack, routeBugsOf, holdableOf, holdRoute, ROUTE_BUG: { BUG_MS, BUG_MS_TOP, DOUBLE_MS }, difficultyStars: starsOf, settleOf, lateOpenOf, robotFullHold, flyTrack, flyRoom, FLY_SIZE, survivesFrom: survives, layout, TIER_FEATURES, tierFromLayout, tierName, humanize, hitChance, actionsOf, measureWindows, actionsFromExact, easierRoute, jointCost: (w, events, lo, hi, sigma) => { const r = P.run(w, events); return jointCost(w, heldArray(events, r.path.length + 1), r.path, lo, hi, sigma); }, difficulty: score, difficultyLabel: label, humanCost, HUMAN_COST: HC, carryWindowCache, exportWindowCache, shareWindowCache, importWindowCache });
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
