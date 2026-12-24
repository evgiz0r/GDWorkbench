// node tools/fairness.js <level.gdlvl> [...] [--json]   -- deaths that would not be the player's fault
// node tools/fairness.js fit                             -- the thresholds against the user's labelled deaths
//
// The user: "I mostly died deaths not really my fault" (GDLM 46 v2: of 11 real deaths the physics
// session labelled 7 unfair, 3 borderline, 1 fair; local/real_stats.jsonl `fair`). A level must pass
// this before the user sees it (tools/score.js gate "fairness"). Families flagged, each from a
// real death (DIFFICULTY.md "Fairness"):
//   switch     forced right after a portal switch: into a jumping mode, the first new input's strict
//              window (that input moved, every other kept) closes under SWITCH_MS after the portal
//              (GDLM 46 v2 wave exit, 163 ms, 2 deaths); into the wave or swing, the player must
//              change the button within WAVE_DEADLINE (the latest first change, free steering after it,
//              that lives; GDLM 44 v5 267 ms, 4 deaths; v8 350 ms, passed). Ship/UFO: exempt (a
//              player holds into them from the jump that gets there; nobody died there)
//   mark       a jump mark (deco in group 990, tools/decorate.js) with no jump of the natural route
//              within MARK_DIST, where jumping at it kills: it misleads (46 v2 x 825, death at 950).
//              Survivable: WARN only (44 v8 x 3000, beaten first try)
//   floor      a sawtooth (FLOOR_RUNS or more separate slopes) within FLOOR_RANGE of a portal into a
//              ground mode: the exit is unreadable (46 v2, death at 3150; one slope is fine, 44 v8)
//   chain      orb taps in a row, each under CHAIN_MS after the last, CHAIN_LEN or more: nothing is
//              left to correct a late tap (46 v2 end orb chain, deaths at 3732, 3800)
//   blind      a jump with a window under BLIND_MS that has no mark and leads straight into an orb:
//              a two-step opener nobody can read in time (46 v2 first orb, borderline, 436)
//   wave       a wave input with a window under WAVE_MS that is not part of a portal switch (the
//              user's checklist; no death of its own yet: 44 v5's zigzag death follows its entrance)
// FAIL: switch, mark, floor, chain, wave. WARN: blind (borderline in the labels), a survivable stray mark.
// Cost: one solve plus the difficulty windows (~1 min for a 60 s level). One at a time.
if (require.main === module) require("./heavy.js").claim();   // one heavy job at a time (tools/heavy.js)
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const DF = require("../lib/difficulty.js");
const { naturalPlan } = require("../lib/natural.js");

const TH = { SWITCH_MS: 250, WAVE_DEADLINE: 300, MARK_DIST: 60, FLOOR_RANGE: 150, FLOOR_RUNS: 2, CHAIN_MS: 500, CHAIN_LEN: 3, BLIND_MS: 100, WAVE_MS: 150 };
const SEVERITY = { switch: "FAIL", mark: "FAIL", floor: "FAIL", chain: "FAIL", wave: "FAIL", blind: "WARN", markw: "WARN" };
const MARK_GROUP = "990";

// Everything the thresholds need, measured once (slow part).
function analyse(w, sol, opts = {}) {
  w = GD.playWorld(w);   // everything below asks about play only, so triggers that only move deco never fire (PERF.md "The judge")
  // judged on the route a person plays (lib/natural.js: taps, no empty jumps, flying through the
  // middle) -- the solver's route has jumps nobody needs (the GDLM 46 v2 mark at 825 sits on one).
  // opts.natural: sol IS that route already (a saved human route, tools/score.js); opts.diff: its difficulty
  // report, measured already -- then nothing is planned or measured again
  const nat = opts.natural ? null : naturalPlan(w, sol, w.objects);
  const d = opts.diff || DF.difficulty(w, nat ? { ok: true, events: nat.events } : sol, { chains: false });
  const run = GD.run(w, d.events), P = run.path;
  const orbNames = new Set(Object.values(GD.OBJECTS || {}).filter(o => o.kind === "orb").map(o => o.name));
  // what each input did: the first jump/orb act while it is held
  const inputs = d.actions.map(a => {
    let did = null;
    for (let t = a.tick; t < Math.min(P.length - 1, a.tick + Math.max(a.dur || 0, 1) + 1); t++) {
      const act = P[t + 1].act;
      if (act === "jump" || orbNames.has(act) || /flap|teleport|swing/.test(act || "")) { did = { act, x: P[t + 1].x, t }; break; }
    }
    return { tick: a.tick, type: a.type, ms: a.ms, x: a.x, mode: a.mode, afterSwitchMs: a.afterSwitchMs,
             act: did ? did.act : null, orb: !!(did && orbNames.has(did.act)), actX: did ? did.x : a.x };
  });
  // jump takeoffs on the route (where a mark should be)
  const jumps = [];
  // ... and ball flips off a surface, which carry marks too since 2026-11-30 (decorate.js jumpIndicators)
  for (let t = 1; t < P.length; t++) if (P[t].act === "jump" || (P[t - 1].mode === "ball" && P[t - 1].grounded && (P[t].grav || 1) !== (P[t - 1].grav || 1))) jumps.push(P[t - 1].x);
  const marks = w.objects.filter(o => o.props && String(o.props["57"] || "").split(".").includes(MARK_GROUP))
    .map(o => ({ x: o.x, near: jumps.reduce((m, j) => Math.min(m, Math.abs(j - o.x)), Infinity) }));
  const held = new Array(P.length).fill(false);
  { let h = false, j = 0; const ev = d.events.slice().sort((a, b) => a.tick - b.tick);
    for (let t = 0; t < P.length; t++) { while (j < ev.length && ev[j].tick === t) { h = ev[j].type === "press"; j++; } held[t] = h; } }
  // a player who believes the mark jumps there: does that kill (no way to live after it)?
  for (const m of marks) {
    let t = P.findIndex(st => st.x >= m.x - 15); if (t < 1) { m.jumpKills = false; continue; }
    // kept from an earlier judge of a level with the same stretch here (MARK_CACHE: the same disk cache as the switches;
    // a one-section rebuild, typebuild --section, judges only the marks of what changed -- 2026-12-01)
    const mk = markKey(w, P, held, t, m.x);
    const hit = mk && SWITCH_CACHE.get(mk); if (hit) { m.jumpKills = hit.kills; continue; }
    let kills = true;
    for (const dt of [-8, 0, 8]) { // around the mark, a frame or two either way
      const k = Math.max(1, t + dt), st = GD.cloneState(P[k]);
      if (DF.survivesFrom(w, st, false, { type: "tap", tick: k, dur: 24 }, k + 24 + 16, k + 360, null)) { kills = false; break; }
    }
    m.jumpKills = kills; if (mk) SWITCH_CACHE.set(mk, { kills });
  }
  // portal switches: how long the player lives after it with NO new input (the button stays as it
  // is). Dying soon means an input is forced before the player has settled into the new mode.
  const clone = st => GD.cloneState(st);
  // strict window of one input: shift it (a tap moves whole), keep every other input, live 1 s on
  const strict = a => {
    const span = a.type === "tap" ? (a.dur || 1) : 0, A0 = a.tick;
    const ok = dd => {
      const B = A0 + dd;
      const at = a.type === "tap" ? t => (t >= B && t < B + span) ? true : (t >= A0 && t < A0 + span) ? false : held[t]
        : a.type === "press" ? t => (dd < 0 && t >= B && t < A0) ? true : (dd > 0 && t >= A0 && t < B) ? false : held[t]
        : t => (dd < 0 && t >= B && t < A0) ? false : (dd > 0 && t >= A0 && t < B) ? true : held[t];
      const t0 = Math.max(1, Math.min(A0, B) - 1); if (t0 >= P.length - 1) return false;
      const st = clone(P[t0]); let prev = at(t0 - 1);
      for (let t = t0, end = Math.min(P.length - 1, Math.max(A0, B) + span + 240); t < end; t++) {
        const hv = at(t); GD.step(w, st, { press: hv && !prev, held: hv }); prev = hv;
        if (st.dead) return false; if (st.done) return true;
      }
      return true;
    };
    let lo = 0, hi = 0; while (lo < 72 && ok(-(lo + 1))) lo++; while (hi < 72 && ok(hi + 1)) hi++;
    return { lo: A0 - lo, hi: A0 + hi };
  };
  const acts = DF.actionsOf(d.events);
  const switches = [];
  for (let t = 1; t < P.length; t++) {
    const a = P[t - 1], b = P[t];
    if (!(b.mode !== a.mode || b.sp !== a.sp || !!b.mini !== !!a.mini || (b.grav !== a.grav && /portal/.test(b.act || "")))) continue;
    // kept from an earlier judge of a level with the same stretch here (SWITCH_CACHE below)
    const ck = switchKey(w, P, d.events, held, t);
    if (ck) { const hit = SWITCH_CACHE.get(ck.key); if (hit) { switches.push(unrel(hit, ck)); continue; } }
    const n0 = switches.length;
    // the inputs around it: their strict windows, and how soon after the portal each one closes
    const near = acts.filter(x => x.tick >= t - 24 && x.tick <= t + 144 && !(x.type === "release" && /cube|robot|ball|spider/.test(P[Math.min(x.tick, P.length - 1)].mode)));
    const wins = near.map(x => { const sw = strict(x); return { tick: x.tick, type: x.type, x: P[Math.min(x.tick, P.length - 1)].x, ms: (sw.hi - sw.lo + 1) / 240 * 1000, closeMs: (sw.hi - t) / 240 * 1000, openMs: (sw.lo - t) / 240 * 1000 }; });
    const first = wins.filter(x => x.closeMs >= 0).sort((p, q) => p.closeMs - q.closeMs)[0] || null;
    // held through the portal (a ship entered on the jump that got there): the input is already
    // going, nothing new to start
    // deadline: the latest moment after the portal the player can first change the button (it
    // stays as it was until then; after it the look-ahead may steer freely) and still live. The
    // physics session's "held within ~13 ticks or it slides off" is this.
    let deadline = Infinity;
    { const h = held[t - 1]; let lastOk = -1, failed = false;
      const wait = GD.cloneState(P[t]);   // the player who changes nothing, k ticks on
      for (let k = 0; k <= 360; k += 4) {
        for (let i = 0; k && i < 4 && !wait.dead && !wait.done; i++) GD.step(w, wait, { press: false, held: h });
        if (wait.dead) { failed = lastOk >= 0; break; }
        const st = GD.cloneState(wait), ok = !!(st.done || DF.survivesFrom(w, st, h, { type: h ? "release" : "press", tick: st.tick, dur: 0 }, st.tick + 16, st.tick + 240, null));
        if (ok) lastOk = k; else if (lastOk >= 0) { failed = true; break; }
      }
      if (failed) deadline = lastOk / 240 * 1000;
      else if (lastOk < 0) deadline = 0; }
    switches.push({ x: b.x, tick: t, from: a.mode, to: b.mode, first, heldIn: held[t - 1] && held[t], firstTick: first ? first.tick - t : null, deadlineMs: deadline });
    if (ck && switches.length === n0 + 1) SWITCH_CACHE.set(ck.key, rel(switches[n0], ck));
  }
  SWITCH_CACHE.save();
  // portals the route takes: the floor under them
  const portals = [];
  for (let t = 1; t < P.length; t++) {
    if (P[t].mode === P[t - 1].mode) continue;
    const px = P[t].x, py = P[t - 1].y;
    const surf = x => { let best = 0, slope = false;
      for (const b of w.items) {
        if (b.kind !== "solid" && b.kind !== "slope") continue;
        if (b.x0 > x || b.x1 < x || b.y1 > py + 15) continue;
        if (b.y1 >= best) { slope = b.kind === "slope" && b.y1 > best ? true : (b.y1 === best ? slope || b.kind === "slope" : false); best = b.y1; }
      }
      return { y: best, slope }; };
    const cols = [];
    for (let x = px - 150; x <= px + 150; x += 15) cols.push(Object.assign({ dx: x - px }, surf(x)));
    portals.push({ x: px, from: P[t - 1].mode, to: P[t].mode, cols });
  }
  return { name: w.name, inputs, marks, portals, switches, seconds: d.seconds, complete: d.complete, logAttempts: d.logAttempts,
    tightest: d.tightest, medianMs: d.medianMs, events: d.events, windows: d.actions.map(a => ({ tick: a.tick, ms: a.ms, mode: a.mode })) };
}

// THE SWITCH CACHE (Evgeni 2026-11-30, "yes, all three": the judge re-measured every portal switch of the level after a
// change to one section; fairness was 25 of report.js's 27 s on short Hellgate). A switch's measures -- its inputs' strict
// windows and the deadline -- replay at most SPAN ticks from a bit before it, so they depend only on: the player's state
// there (lib/incsolve.js entryKey: canon state, no x / tick, with its sub-column phase), the button pattern over that
// stretch, the objects that can touch the player over it (objectsHash, relative to its column) and where the level ends
// when that is inside it. Same key = same numbers; kept per code (this file + lib/) in local/fairness_cache/.
// GDLM_FAIRCACHE=off: measure everything.
const BEFORE = 100, SPAN = 640;
function switchKey(w, P, events, held, t) {
  if (process.env.GDLM_FAIRCACHE === "off") return null;
  try {
    const INC = require("../lib/incsolve.js").incsolve, ta = Math.max(1, t - BEFORE), tb = Math.min(P.length - 1, t + SPAN), A = P[ta];
    const X0 = Math.floor(A.x / 30) * 30, xb = Math.max(...P.slice(ta, tb + 1).map(q => q.x));
    const ev = events.filter(e => e.tick >= ta - 1 && e.tick <= tb + 300).map(e => (e.tick - ta) + (e.type === "press" ? "p" : "r")).join(",");
    const end = tb === P.length - 1 ? "end" + (P.length - ta) + (P[P.length - 1].dead ? "d" : "") : "";
    const key = [INC.entryKey(w, A, held[ta - 1]), +(A.x - X0).toFixed(4), INC.objectsHash(w, A.x - 90, xb + 450, X0), held[ta - 1] ? 1 : 0, ev, end, t - ta].join("|");
    return { key, ta, X0 };
  } catch (e) { return null; }
}
// a mark's "does jumping there kill" check replays from 8 ticks before the mark's tick to 368 after: its key is the state
// there (relative to its column), the route's button over that span (the replays start from route states), the objects
// that can reach the stretch and the mark's offset; the level's end when it falls inside
function markKey(w, P, held, t, mx) {
  if (process.env.GDLM_FAIRCACHE === "off") return null;
  try {
    const INC = require("../lib/incsolve.js").incsolve, ta = Math.max(1, t - 8), tb = Math.min(P.length - 1, t + 8 + 368), A = P[ta];
    const X0 = Math.floor(A.x / 30) * 30, xb = Math.max(...P.slice(ta, tb + 1).map(q => q.x));
    const end = tb === P.length - 1 ? "end" + (P.length - ta) + (P[P.length - 1].dead ? "d" : "") + ":" + +(w.endX - X0).toFixed(2) : "";
    return ["mark", INC.entryKey(w, A, held[ta - 1]), +(A.x - X0).toFixed(4), +(mx - X0).toFixed(2), held.slice(ta - 1, Math.min(P.length, t + 9)).map(h => h ? 1 : 0).join(""),
      INC.objectsHash(w, A.x - 90, xb + 900, X0), end, t - ta].join("|");
  } catch (e) { return null; }
}
const rel = (s, k) => JSON.parse(JSON.stringify(Object.assign({}, s, { x: s.x - k.X0, tick: s.tick - k.ta, deadlineMs: s.deadlineMs === Infinity ? "inf" : s.deadlineMs,
  first: s.first ? Object.assign({}, s.first, { x: s.first.x - k.X0, tick: s.first.tick - k.ta }) : null })));
const unrel = (s, k) => Object.assign({}, s, { x: s.x + k.X0, tick: s.tick + k.ta, deadlineMs: s.deadlineMs === "inf" ? Infinity : s.deadlineMs,
  first: s.first ? Object.assign({}, s.first, { x: s.first.x + k.X0, tick: s.first.tick + k.ta }) : null });
const SWITCH_CACHE = (() => {
  const m = new Map(), crypto = require("crypto"); let file = null, dirty = false, hits = 0;
  try { const h = crypto.createHash("sha1"); h.update(fs.readFileSync(__filename));
    const lib = path.join(__dirname, "..", "lib"); for (const f of fs.readdirSync(lib).filter(f => /\.js$/.test(f)).sort()) h.update(f).update(fs.readFileSync(path.join(lib, f)));
    file = path.join(__dirname, "..", "local", "fairness_cache", h.digest("hex").slice(0, 16) + ".json");
    for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(file, "utf8")))) m.set(k, v); } catch (e) {}
  return { get: k => { const v = m.get(k); if (v) hits++; return v; }, set: (k, v) => { m.set(k, v); dirty = true; },
    save() { if (!dirty || !file) return; dirty = false; try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(Object.fromEntries(m))); } catch (e) {} },
    stats: () => ({ hits, size: m.size }) };
})();

// Flags from the measured features (fast part).
function flags(A, th) {
  th = Object.assign({}, TH, th || {});
  const out = [];
  const add = (family, x0, x1, note) => out.push({ family, severity: SEVERITY[family], x0, x1, note });
  for (const p of A.switches || []) {
    if (/ship|ufo/.test(p.to)) continue; // they fall slowly and are steered; a player holds into them
    if (p.to === "wave" || p.to === "swing") {
      if (p.deadlineMs < th.WAVE_DEADLINE) add("switch", p.x, p.x + 60, `${p.from} -> ${p.to}: the player must change the button within ${Math.round(p.deadlineMs)} ms of the portal or die`);
    } else if (p.first && p.firstTick > 0 && p.first.closeMs < th.SWITCH_MS)
      add("switch", p.x, p.first.x, `${p.from} -> ${p.to}: the ${p.first.type} after it has a ${Math.round(p.first.ms)} ms window that closes ${Math.round(p.first.closeMs)} ms after the portal`);
  }
  for (const m of A.marks) if (m.near > th.MARK_DIST)
    if (m.jumpKills) add("mark", m.x, m.x, `mark with no jump within ${Math.round(m.near)} units, and jumping at it kills`);
    else add("markw", m.x, m.x, `mark with no jump within ${Math.round(m.near)} units (jumping at it is survivable)`);
  for (const p of A.portals) {
    const c = p.cols.filter(k => Math.abs(k.dx) <= th.FLOOR_RANGE);
    const ys = c.map(k => k.y), spread = Math.max(...ys) - Math.min(...ys), slope = c.some(k => k.slope);
    // into a ground mode: a sawtooth (two or more separate slopes) around the portal is unreadable;
    // one slope down to it is fine (GDLM 44 v8, beaten first try)
    let runs = 0; c.forEach((k, i) => { if (k.slope && !(i > 0 && c[i - 1].slope)) runs++; });
    if (/cube|robot|ball|spider/.test(p.to) && runs >= th.FLOOR_RUNS) add("floor", p.x - th.FLOOR_RANGE, p.x + th.FLOOR_RANGE, `${p.from} -> ${p.to} portal: ${runs} separate slopes within ${th.FLOOR_RANGE / 30} blocks of it (a sawtooth)`);
  }
  // chains of orb taps
  let run = [];
  const endRun = () => { if (run.length >= th.CHAIN_LEN) add("chain", run[0].x, run[run.length - 1].actX, `${run.length} orb taps ${run.map(a => Math.round(a.ms)).join("/")} ms windows, under ${th.CHAIN_MS} ms apart`); run = []; };
  for (const a of A.inputs) {
    if (!a.orb) { endRun(); continue; }
    if (run.length && (a.tick - run[run.length - 1].tick) / 240 * 1000 >= th.CHAIN_MS) endRun();
    run.push(a);
  }
  endRun();
  // blind two-step: a tight-ish jump, no mark near it, and the next input is an orb soon after
  for (let i = 0; i + 1 < A.inputs.length; i++) {
    const a = A.inputs[i], b = A.inputs[i + 1];
    if (a.act !== "jump" || a.ms >= th.BLIND_MS || !b.orb || (b.tick - a.tick) / 240 * 1000 > 600) continue;
    if (A.marks.some(m => Math.abs(m.x - a.actX) <= th.MARK_DIST)) continue;
    add("blind", b.x, b.actX, `jump (${Math.round(a.ms)} ms) straight into an orb, no mark`);
  }
  // wave inputs that must be precise (a real window under WAVE_MS), not part of a portal switch
  for (const a of A.inputs) {
    if (a.mode !== "wave" || a.ms >= th.WAVE_MS) continue;
    if ((A.switches || []).some(p => Math.abs(a.tick - p.tick) < 96)) continue;
    add("wave", a.x, a.actX, `wave ${a.type} with a ${Math.round(a.ms)} ms window`);
  }
  return out.sort((p, q) => p.x0 - q.x0);
}

function analyseFile(file) {
  const L = readGdlvl(file), w = GD.makeWorld(L.level.objects, L.level.header);
  w.name = L.name;
  // the route the level ships with (<level>.route.json) is judged as it is when it still clears: a fresh solve flies another
  // way and reports windows nobody presses (Hellgate 1:34 v24: "a wave press at 121 ms" that is 279 ms on its own route)
  let own = null; try { own = JSON.parse(require("fs").readFileSync(String(file).replace(/\.gdlvl$/, ".route.json"), "utf8")); } catch (e) { /* none */ }
  if (own && own.events) { const q = GD.run(w, own.events); if (q.done && !q.dead) return analyse(w, { ok: true, events: own.events }, { natural: true }); }
  const r = GD.solveAny(w);
  if (!r.ok) return { name: L.name, unbeatable: true, inputs: [], marks: [], portals: [] };
  return analyse(w, r);
}

// a death is explained by a flag that starts at most LEAD units before it (the cause comes first)
const LEAD = 330;
const explains = (f, x) => x >= f.x0 - 45 && x <= f.x1 + LEAD;

module.exports = { TH, analyse, flags, analyseFile, explains, LEAD, SWITCH_CACHE };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === "fit") { require("./fairness_fit.js"); return; }
  const json = args.includes("--json");
  let failed = 0;
  for (const f of args.filter(a => !a.startsWith("--"))) {
    const A = analyseFile(f), F = A.unbeatable ? [] : flags(A);
    if (json) { console.log(JSON.stringify({ file: f, flags: F })); continue; }
    console.log(`== ${A.name}: ${A.unbeatable ? "not beatable, not checked" : F.length ? F.filter(x => x.severity === "FAIL").length + " unfair, " + F.filter(x => x.severity === "WARN").length + " borderline" : "fair"}`);
    for (const x of F) console.log(`   ${x.severity} ${x.family.padEnd(6)} block ${(x.x0 / 30).toFixed(1)}: ${x.note}`);
    if (F.some(x => x.severity === "FAIL")) failed++;
  }
  process.exitCode = failed ? 1 : 0;
}
