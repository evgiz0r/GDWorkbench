// node tools/cutcompare.js [n ...] [--tol 1] [--times] [--rows] [--page out.html]  (--times: our cut times beside his change times)  -- the orchestrator's CUT step against RobTop's main levels
//   (Evgeni 2026-11-28: "lets take the main levels, just cutting. how would the orchestrators split the levels to sections
//   vibe and where exactly"). For each main level's song: our section plan (tools/songplan.js: cuts from tools/sections.js,
//   each typed drop / break / build / entry / groove and given a mode) next to where the real level changes, read from its
//   saved human route replayed in the sim (knowledge/mains/routes.json): game mode, speed, gravity, mini / dual portals the
//   player actually takes, and background colour changes that hold (RobTop marks his sections with them).
//   Scores per level:
//     cuts  recall = real changes we cut within --tol s (default 1), precision = our cuts that land on a real change, F1
//     vibe  per section: does the real level do what our type says? drop: denser or faster than the level's own; break:
//           calmer, not faster; build: rising (busier second half) or dense; entry: a real change at its start; groove: near
//           the level's own density. And our mode against the mode the real level mostly plays there (exact / ground-vs-fly)
//   Streams: one line per level to local/cutcompare/results.jsonl as it finishes, then a summary line. --page writes a
//   private HTML page (timelines per level). RobTop's levels stay local (GD_LEVELS or tools/gdpaths.js); the output holds
//   only times, modes and scores. Light: ~0.2-1 s a level (one route replay, no solve).
"use strict";
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js"); GD.SYNC = require("../lib/sync.js").SYNC;
const C = require("./corpus.js"), SX = require("./sections.js"), SP = require("./songplan.js");
const ROOT = path.join(__dirname, "..");
const KEY = { "Electroman Adventures": "Electroman", "Theory of Everything": "TheoryOfEverything", "Theory of Everything 2": "TheoryOfEverything2" };
const FLY = new Set(["ship", "wave", "ufo", "swing"]);
const SPEED = ["0.5x", "1x", "2x", "3x", "4x"];
const BG = { 29: true };
const r2 = v => Math.round(v * 100) / 100;

// where the real level changes, from its route replayed: [{t, what: ["mode ship", "speed 2x", "bg", ...]}], merged within 0.6 s
function realChanges(L, route) {
  const w = GD.makeWorld(L.objects, L.header), res = GD.run(w, route.events), P = res.path;
  const raw = [], spans = [];
  // gravity flips count only through a gravity portal (orbs and pads flip it too: those are gameplay, not section marks)
  const gp = L.objects.filter(o => o.id === 10 || o.id === 11 || o.id === 2926 || o.id === 286 || o.id === 287);
  const byPortal = s => gp.some(o => Math.abs(o.x - s.x) <= 45 && Math.abs(o.y - s.y) <= 75);
  let cur = null;
  for (const s of P) {
    const st = { mode: s.mode, sp: s.sp, grav: s.grav, mini: !!s.mini, dual: !!s.dual };
    if (cur) {
      if (st.mode !== cur.mode) raw.push({ t: s.tick / 240, what: "mode " + st.mode, kind: "mode" });
      if (st.sp !== cur.sp) raw.push({ t: s.tick / 240, what: "speed " + (SPEED[st.sp] || st.sp), kind: "speed" });
      if (st.grav !== cur.grav && byPortal(s)) raw.push({ t: s.tick / 240, what: st.grav < 0 ? "upside down" : "gravity back", kind: "grav" });
      if (st.mini !== cur.mini) raw.push({ t: s.tick / 240, what: st.mini ? "mini" : "big", kind: "size" });
      if (st.dual !== cur.dual) raw.push({ t: s.tick / 240, what: st.dual ? "dual" : "solo", kind: "dual" });
    }
    if (!cur || st.mode !== cur.mode || st.sp !== cur.sp || st.grav !== cur.grav) spans.push({ t: s.tick / 240, mode: st.mode, sp: st.sp, grav: st.grav });
    cur = st;
  }
  const tEnd = P[P.length - 1].tick / 240;
  // background colour: a change that differs from the colour held before and holds 2 s+ (flashes are not section marks)
  const fireAt = x => { let lo = 0, hi = P.length - 1; if (P[hi].x < x) return Infinity; while (lo < hi) { const m = (lo + hi) >> 1; if (P[m].x < x) lo = m + 1; else hi = m; } return P[lo].tick / 240; };
  const bg = [];
  for (const o of L.objects) { const p = o.props || {}; if (p[62] === "1") continue;
    const ch = o.id === 899 ? +(p[23] || 1) : BG[o.id] ? 1000 : 0; if (ch !== 1000) continue;
    const t = fireAt(o.x - 15); if (isFinite(t)) bg.push({ t, c: [+(p[7] || 0), +(p[8] || 0), +(p[9] || 0)] }); }
  bg.sort((a, b) => a.t - b.t);
  const h = L.header || {}; let held = h.kS1 != null ? [+h.kS1, +h.kS2, +h.kS3] : null;
  for (let i = 0; i < bg.length; i++) {
    if (i + 1 < bg.length && bg[i + 1].t - bg[i].t < 0.5) continue;
    const next = i + 1 < bg.length ? bg[i + 1].t : tEnd, d = held ? Math.hypot(...bg[i].c.map((v, k) => v - held[k])) : 999;
    if (next - bg[i].t >= 2 && d >= 60) { if (bg[i].t > 0.5) raw.push({ t: bg[i].t, what: "bg colour", kind: "bg" }); }
    if (next - bg[i].t >= 2) held = bg[i].c;
  }
  if (process.env.GDLM_PLAYCHG !== "0") raw.push(...playChanges(L, route, P, fireAt, tEnd));
  raw.sort((a, b) => a.t - b.t);
  const out = [];
  for (const c of raw) { if (c.t < 0.3) continue; const l = out[out.length - 1];
    if (l && c.t - l.t <= 0.6) { l.what.push(c.what); l.kinds.add(c.kind); } else out.push({ t: c.t, what: [c.what], kinds: new Set([c.kind]) }); }
  const presses = route.events.filter(e => e.type === "press").map(e => e.tick / 240);
  return { changes: out.map(c => ({ t: r2(c.t), what: c.what, kinds: [...c.kinds] })), spans, presses, tEnd, dead: res.dead };
}

// gameplay changes inside one mode (Evgeni 2026-11-29: "robtop doesnt always change modes, but something special happens
// (intense gameplay) introduction for something in the level"): a thing the route meets for the first time (an orb or pad
// kind, saws, dash orbs, teleports) and steps in intensity (inputs + hazards passed per second, the next 3 s against the
// 4 s before: 2x up or down, by 1.2+ a second, 6 s apart)
const EX = require("../lib/objects_extra.js").EXTRA;
function thingOf(o) { const k = (GD.OBJECTS && GD.OBJECTS[o.id] || {}).kind;
  if (k === "orb") return (o.id === 1704 || o.id === 1751) ? "dash orb" : (GD.OBJECTS[o.id].name || "orb");
  if (k === "pad") return GD.OBJECTS[o.id].name || "pad"; if (k === "teleport") return "teleport";
  const e = EX[o.id]; if (e && e[0] === "hazard" && e[5] > 0) return "saw"; return null; }
function playChanges(L, route, P, fireAt, tEnd) {
  const out = [], yAt = x => { let lo = 0, hi = P.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (P[m].x < x) lo = m + 1; else hi = m; } return P[lo]; };
  const met = [], haz = [];
  for (const o of L.objects) { const p = o.props || {}; if (p[121] === "1" || p[135] === "1") continue;
    const th = thingOf(o), k = (GD.OBJECTS && GD.OBJECTS[o.id] || {}).kind, isHaz = k === "hazard" || th === "saw";
    if (!th && !isHaz) continue; const t = fireAt(o.x); if (!isFinite(t)) continue; const s = yAt(o.x);
    if (Math.abs((s.y || 0) - o.y) > (th ? 90 : 75)) continue;
    if (th) met.push({ t, th }); if (isHaz) haz.push(t); }
  met.sort((a, b) => a.t - b.t); const seen = new Set();
  for (const m of met) { if (seen.has(m.th)) continue; seen.add(m.th); if (m.t > 2 && m.t < tEnd - 2) out.push({ t: m.t, what: "new: " + m.th, kind: "new" }); }
  const press = route.events.filter(e => e.type === "press").map(e => e.tick / 240); haz.sort((a, b) => a - b);
  const cnt = (arr, a, b) => arr.filter(t => t >= a && t < b).length, W = 4;
  const rate = (a, b) => (cnt(press, a, b) + cnt(haz, a, b) * 0.5) / (b - a);
  const cand = [];
  for (let t = W; t < tEnd - W; t += 0.25) { const b = rate(t - W, t), f = rate(t, t + W), d = f - b;
    if (Math.abs(d) >= 1.2 && (f >= 2 * b || b >= 2 * f)) cand.push({ t, d, s: Math.abs(d) * Math.log(Math.max(f, b) / Math.max(0.2, Math.min(f, b))) }); }
  cand.sort((a, b) => b.s - a.s); const pick = [];
  for (const c of cand) if (pick.every(q => Math.abs(q.t - c.t) >= 6)) pick.push(c);
  for (const c of pick) { const t0 = press.find(t => t >= c.t - 0.5) ; const t = c.d > 0 && t0 != null && t0 < c.t + 1 ? t0 : c.t;
    out.push({ t, what: c.d > 0 ? "more intense" : "calmer", kind: "play" }); }
  return out;
}

function modeAt(spans, t) { let m = spans[0]; for (const s of spans) if (s.t <= t) m = s; return m; }
// the mode the real level plays most in [a, b)
function mainMode(spans, a, b) {
  const tot = {}; for (let i = 0; i < spans.length; i++) { const s0 = Math.max(a, spans[i].t), s1 = Math.min(b, i + 1 < spans.length ? spans[i + 1].t : b);
    if (s1 > s0) { const k = spans[i].mode + (spans[i].grav < 0 ? "-ud" : ""); tot[k] = (tot[k] || 0) + s1 - s0; } }
  const s = Object.entries(tot).sort((x, y) => y[1] - x[1]); return s.length ? s[0][0] : modeAt(spans, a).mode;
}
function speedOver(spans, a, b) { let s = 0, st = 0.05; for (let t = a; t < b; t += st) s += modeAt(spans, t).sp * st; return s / Math.max(st, b - a); }

function compare(n, o = {}) {
  const tol = o.tol || 1;
  const name = C.NAMES[n - 1], song = KEY[name] || name.replace(/\s+/g, "");
  const route = require(path.join(ROOT, "knowledge", "mains", "routes.json")).levels.find(x => x.n === n);
  if (!route || !route.ok || !route.events.length) return { n, name, skip: "no clean route" };
  let L; try { L = C.official(n); } catch (e) { return { n, name, skip: "no level file (GD_LEVELS)" }; }
  const R = realChanges(L, route);
  let plan; try { plan = SP.plan(song, { to: R.tEnd, grid: o.grid, exactEnd: true }); } catch (e) { return { n, name, skip: "no song notes: " + e.message }; }
  const ours = plan.sections.map(s => ({ t0: s.t0, t1: s.t1, part: s.part, type: s.type, drop: s.drop && s.drop.rank, bridge: s.bridge, mode: s.mode, lead: s.lead, entering: s.entering, heavy: s.heavy }));
  const cutsOurs = ours.slice(1).map(s => s.t0), real = R.changes.filter(c => c.t < R.tEnd - 1);
  // cuts: each side matched to the nearest on the other within tol
  const near = (t, arr) => arr.reduce((b, x) => Math.abs(x - t) < Math.abs(b - t) ? x : b, Infinity);
  const hitReal = real.map(c => Math.abs(near(c.t, cutsOurs) - c.t) <= tol), hitOurs = cutsOurs.map(t => Math.abs(near(t, real.map(c => c.t)) - t) <= tol);
  const recall = real.length ? hitReal.filter(Boolean).length / real.length : 1, precision = cutsOurs.length ? hitOurs.filter(Boolean).length / cutsOurs.length : 1;
  const f1 = recall + precision ? 2 * recall * precision / (recall + precision) : 0;
  // vibe per section
  const lvCps = R.presses.filter(t => t < R.tEnd).length / R.tEnd, lvSp = speedOver(R.spans, 0, R.tEnd);
  let prevSp = null;
  for (const s of ours) {
    const a = s.t0, b = Math.min(s.t1, R.tEnd), ps = R.presses.filter(t => t >= a && t < b), mid = (a + b) / 2;
    const cpsRel = b > a ? (ps.length / (b - a)) / (lvCps || 1) : 0, sp = speedOver(R.spans, a, b), spRel = sp - lvSp;
    const h1 = ps.filter(t => t < mid).length, rising = ps.length >= 4 ? (ps.length - 2 * h1) / ps.length : 0;
    const changeAtStart = real.some(c => Math.abs(c.t - a) <= 1.5);
    const rm = mainMode(R.spans, a, b), om = s.mode;
    const faster = prevSp != null && sp > prevSp + 0.2;
    let ok, why;
    if (s.type === "drop") { ok = cpsRel >= 1.0 || faster || spRel > 0.2; why = `real ${r2(cpsRel)}x clicks${faster ? ", speeds up" : ""}`; }
    else if (s.type === "break") { ok = cpsRel <= 1.0 && !faster; why = `real ${r2(cpsRel)}x clicks${faster ? ", speeds up" : ""}`; }
    else if (s.type === "build") { ok = rising > 0.05 || cpsRel >= 1.05; why = `real ${rising > 0 ? "rising" : "flat/falling"} ${r2(rising)}, ${r2(cpsRel)}x clicks`; }
    else if (s.type === "bridge") { const atEnd = real.some(c => Math.abs(c.t - b) <= 1.5); ok = changeAtStart || atEnd; why = ok ? `a real change at the build-up's ${changeAtStart ? "start" : "end"}` : "no real change around the build-up"; }
    else if (s.type === "entry") { ok = changeAtStart; why = changeAtStart ? "real change at its start" : "no real change at its start"; }
    else { ok = cpsRel >= 0.8 && cpsRel <= 1.25; why = `real ${r2(cpsRel)}x clicks`; }
    const ourBase = om.replace("-ud", ""), rBase = rm.replace("-ud", "");
    Object.assign(s, { real: { mode: rm, cpsRel: r2(cpsRel), speed: r2(sp), rising: r2(rising), changeAtStart }, vibeOk: ok, why,
      modeExact: om === rm, modeClass: FLY.has(ourBase) === FLY.has(rBase) });
    prevSp = sp;
  }
  const share = f => ours.length ? r2(ours.filter(f).length / ours.length) : 0;
  // his COLOUR changes alone (Evgeni 2026-11-30: "a good tell in robtop, where he thinks are transition is the color changes"):
  // our cuts against the lasting background colour changes only -- they come about once a 4-bar phrase, on a bar half the time
  const col = real.filter(c => c.kinds.includes("bg")).map(c => c.t), cHit = col.filter(t => cutsOurs.some(x => Math.abs(x - t) <= tol)).length,
    cOn = cutsOurs.filter(t => col.some(x => Math.abs(x - t) <= tol)).length, cR = col.length ? cHit / col.length : 0, cP = cutsOurs.length ? cOn / cutsOurs.length : 0;
  const colour = { n: col.length, recall: r2(cR), precision: r2(cP), f1: r2(cR + cP ? 2 * cR * cP / (cR + cP) : 0) };
  const byType = {}; for (const s of ours) { const b = byType[s.type] = byType[s.type] || { n: 0, ok: 0, cps: [] }; b.n++; if (s.vibeOk) b.ok++; b.cps.push(s.real.cpsRel); }
  // drum fills (tools/sections.js fills): how many sit within 1 s of one of his changes, against chance
  const fl = (plan.fills || []).filter(t => t < R.tEnd), fillNear = fl.filter(t => real.some(c => Math.abs(c.t - t) <= 1)).length;
  const chanceNear = R.tEnd ? Math.min(1, real.length * 2 / R.tEnd) : 0;
  return { n, name, song, tEnd: r2(R.tEnd), routeDies: R.dead || false, sections: ours, booms: boomsOf(song, R.tEnd), fills: fl.map(r2), layers: (plan.layers || []).filter(l => (l.ta ?? l.t) < R.tEnd).map(l => [r2(l.ta ?? l.t), l.stem, l.d]), fillNear, chanceNear: r2(chanceNear),
    real: real.map((c, i) => ({ ...c, hit: hitReal[i] })), ourCuts: cutsOurs.map((t, i) => ({ t, hit: hitOurs[i] })),
    score: { recall: r2(recall), precision: r2(precision), f1: r2(f1), colour, vibe: share(s => s.vibeOk), modeExact: share(s => s.modeExact), modeClass: share(s => s.modeClass),
      nReal: real.length, nOurs: cutsOurs.length, meanRealGap: real.length > 1 ? r2(R.tEnd / (real.length + 1)) : null, meanOurGap: r2(R.tEnd / (cutsOurs.length + 1)) },
    byType, spans: R.spans.map(x => [r2(x.t), x.mode + (x.grav < 0 ? "-ud" : ""), SPEED[x.sp] || x.sp]) ,
    base: baselines(song, real.map(c => c.t), cutsOurs.length, R.tEnd, tol) };
}
// HELLGATE on top of the page (Evgeni 2026-11-30: "can you add hellgate on top of this workbook"): our split of his song
// his marks -> the changes a split should hit: transitions, changes, releases and the start of each stretch (build, break,
// outro); marks within 1 s merge. An "event" alone (a boom the game reacts to) is a moment, not a cut: kept as kind "play"
// (drawn small, never counted). Old marks with no kind count as cuts.
// the song's big hits (tools/moments.js boomAt's strength): each one gets a deco moment on the hit, with the gameplay already
// going (Evgeni 2026-11-30: "when we have a big boom, we want to time just slightly after gameplay starts, not before")
function boomsOf(song, T) { const MO = require("./moments.js");
  return MO.strongBeats(SX.load(String(song)).music).filter(b => b.s >= MO.BOOM_S && b.t < T).map(b => [r2(b.t), r2(b.s)]); }

function marksAsChanges(marks) {
  const out = [];
  for (const m of [...marks].sort((a, b) => a.t - b.t)) {
    const cut = m.kind !== "event", what = (m.t1 != null ? `${m.kind} ${m.t}-${m.t1} s: ` : m.kind ? m.kind + ": " : "") + m.what;
    const o = out.find(c => Math.abs(c.t - m.t) <= 1);
    if (o) { o.what.push(what); if (cut && o.kinds[0] === "play") { o.kinds = ["mark"]; o.t = m.t; } continue; }
    out.push({ t: m.t, what: [what], kinds: [cut ? "mark" : "play"] });
  }
  return out;
}

// against HIS marks by ear (knowledge/song_notes/hellgate_marks.json) instead of a RobTop level's changes. No level route:
// no mode lane, no vibe check -- the cuts only. n 0 = shown first, left out of the mains' averages.
function compareMarks(o = {}) {
  const tol = o.tol || 1, M = require(path.join(ROOT, "knowledge", "song_notes", "hellgate_marks.json")), song = String(M.song);
  const { end } = SX.load(song), T = r2(end);
  const plan = SP.plan(song, { to: T, grid: o.grid, exactEnd: true });
  const ours = plan.sections.map(s => ({ t0: s.t0, t1: s.t1, part: s.part, type: s.type, drop: s.drop && s.drop.rank, bridge: s.bridge, mode: s.mode,
    real: { mode: "-", cpsRel: 0 }, vibeOk: true, why: "his marks only (no level to compare the vibe)" }));
  const cutsOurs = ours.slice(1).map(s => s.t0), real = marksAsChanges(M.marks).filter(c => c.t > 1 && c.t < T - 1);
  const near = (t, arr) => arr.reduce((b, x) => Math.abs(x - t) < Math.abs(b - t) ? x : b, Infinity);
  const isCut = c => c.kinds[0] !== "play", rc = real.filter(isCut).map(c => c.t);
  const hitReal = real.map(c => Math.abs(near(c.t, cutsOurs) - c.t) <= tol), hitOurs = cutsOurs.map(t => Math.abs(near(t, rc) - t) <= tol);
  const recall = rc.length ? hitReal.filter((h, i) => h && isCut(real[i])).length / rc.length : 1, precision = cutsOurs.length ? hitOurs.filter(Boolean).length / cutsOurs.length : 1;
  const f1 = recall + precision ? 2 * recall * precision / (recall + precision) : 0;
  return { n: 0, name: "Hellgate · your marks by ear", song, marks: true, tEnd: T, sections: ours, booms: boomsOf(song, T), fills: (plan.fills || []).filter(t => t < T).map(r2),
    layers: (plan.layers || []).filter(l => (l.ta ?? l.t) < T).map(l => [r2(l.ta ?? l.t), l.stem, l.d]),
    real: real.map((c, i) => ({ ...c, hit: hitReal[i] })), ourCuts: cutsOurs.map((t, i) => ({ t, hit: hitOurs[i] })),
    score: { recall: r2(recall), precision: r2(precision), f1: r2(f1), vibe: 0, modeExact: 0, modeClass: 0, nReal: rc.length, nOurs: cutsOurs.length,
      meanRealGap: r2(T / (rc.length + 1)), meanOurGap: r2(T / (cutsOurs.length + 1)) },
    byType: {}, spans: [], base: baselines(song, rc, cutsOurs.length, T, tol) };
}
// what a dumb cutter scores on the same level: the same number of cuts evenly spaced, and a cut every 16 beats (4 bars)
// from the song's first beat -- our cuts are worth something only above these
function f1Of(cuts, real, tol) { const near = (t, arr) => arr.reduce((b, x) => Math.abs(x - t) < Math.abs(b - t) ? x : b, Infinity);
  const rc = real.length ? real.filter(t => Math.abs(near(t, cuts) - t) <= tol).length / real.length : 1, pr = cuts.length ? cuts.filter(t => Math.abs(near(t, real) - t) <= tol).length / cuts.length : 1;
  return rc + pr ? 2 * rc * pr / (rc + pr) : 0; }
function baselines(song, real, n, T, tol) { const { j } = SX.load(song), even = [], grid = [];
  for (let i = 1; i <= n; i++) even.push(i * T / (n + 1));
  for (let t = SX.barZero(j) + 16 * j.period; t < T - 1; t += 16 * j.period) grid.push(t);
  return { even: r2(f1Of(even, real, tol)), grid16: r2(f1Of(grid, real, tol)) }; }

function summary(rows) {
  const ok = rows.filter(r => !r.skip), m = k => ok.length ? r2(ok.reduce((a, r) => a + r.score[k], 0) / ok.length) : 0;
  const bt = {}; for (const r of ok) for (const [t, v] of Object.entries(r.byType)) { const b = bt[t] = bt[t] || { n: 0, ok: 0, cps: [] }; b.n += v.n; b.ok += v.ok; b.cps.push(...v.cps); }
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  for (const v of Object.values(bt)) { v.okShare = r2(v.ok / v.n); v.cpsMedian = med(v.cps); delete v.cps; }
  const mb = k => ok.length ? r2(ok.reduce((a, r) => a + r.base[k], 0) / ok.length) : 0;
  return { levels: ok.length, evenF1: mb("even"), grid16F1: mb("grid16"), recall: m("recall"), precision: m("precision"), f1: m("f1"), vibe: m("vibe"), modeExact: m("modeExact"), modeClass: m("modeClass"),
    realGap: m("meanRealGap"), ourGap: m("meanOurGap"), colourF1: ok.length ? r2(ok.reduce((a, r) => a + (r.score.colour ? r.score.colour.f1 : 0), 0) / ok.length) : 0, byType: bt };
}

// our cut times beside his change times, one row each, sorted: a pair when they are within `near` s (Δ = ours - his),
// else a row on one side only. Used by --times and the page.
function pairTimes(ours, real, near = 2) {
  const used = new Set(), rows = [];
  for (const c of real) { let bi = -1;
    ours.forEach((t, i) => { if (!used.has(i) && Math.abs(t - c.t) <= near && (bi < 0 || Math.abs(t - c.t) < Math.abs(ours[bi] - c.t))) bi = i; });
    if (bi >= 0) { used.add(bi); rows.push({ ours: ours[bi], his: c.t, d: r2(ours[bi] - c.t), what: c.what }); } else rows.push({ ours: null, his: c.t, what: c.what }); }
  ours.forEach((t, i) => { if (!used.has(i)) rows.push({ ours: t, his: null }); });
  return rows.sort((a, b) => (a.his != null ? a.his : a.ours) - (b.his != null ? b.his : b.ours));
}
module.exports = { marksAsChanges, compare, compareMarks, realChanges, summary, pairTimes };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const ns = a.filter((x, i) => /^\d+$/.test(x) && !/^--/.test(a[i - 1] || "")).map(Number);
  const list = ns.length ? ns : Array.from({ length: 22 }, (_, i) => i + 1), tol = +(opt("--tol") || 1);
  const dir = path.join(ROOT, "local", "cutcompare"); fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, "results.jsonl"); fs.writeFileSync(out, "");
  const rows = [];
  for (const n of list) {
    const r = compare(n, { tol }); rows.push(r);
    if (!r.skip) { const old = compare(n, { tol, grid: false }); r.before = old.score; } fs.appendFileSync(out, JSON.stringify(r) + "\n");
    const s = summary(rows); fs.writeFileSync(path.join(dir, "summary.txt"), `done ${rows.length}/${list.length}  ${JSON.stringify(s)}\n`);
    if (r.skip) { console.log(`${String(n).padStart(2)} ${r.name.padEnd(22)} skip: ${r.skip}`); continue; }
    const S = r.score;
    console.log(`${String(n).padStart(2)} ${r.name.padEnd(22)} cuts F1 ${S.f1.toFixed(2)} (recall ${S.recall.toFixed(2)} of ${S.nReal} real, precision ${S.precision.toFixed(2)} of ${S.nOurs} ours)  vibe ${S.vibe.toFixed(2)}  mode ${S.modeExact.toFixed(2)} / fly-vs-ground ${S.modeClass.toFixed(2)}${r.routeDies ? "  (route dies)" : ""}`);
    if (a.includes("--times")) for (const x of pairTimes(r.ourCuts.map(c => c.t), r.real))
      console.log(`      ours ${x.ours != null ? x.ours.toFixed(1).padStart(6) : "     -"}  his ${x.his != null ? x.his.toFixed(1).padStart(6) : "     -"}  ${x.d != null ? (x.d >= 0 ? "+" : "") + x.d.toFixed(1) + " s" : "      "}  ${x.what ? x.what.join(", ") : ""}`);
    if (a.includes("--rows")) {
      for (const c of r.real) console.log(`      real ${String(c.t).padStart(6)} ${c.hit ? "✓" : "·"} ${c.what.join(", ")}`);
      for (const s of r.sections) console.log(`      ours ${String(s.t0).padStart(6)}-${String(s.t1).padEnd(6)} ${s.type.padEnd(6)} ${s.mode.padEnd(7)} real ${s.real.mode.padEnd(8)} ${s.vibeOk ? "✓" : "✗"} ${s.why}`);
    }
  }
  const s = summary(rows);
  const bf = rows.filter(r => r.before), bF1 = bf.length ? r2(bf.reduce((a, r) => a + r.before.f1, 0) / bf.length) : 0; s.beforeF1 = bF1;
  console.log(`\nall ${s.levels}: cuts F1 ${s.f1} (free cuts before the phrase grid: ${bF1}; baselines: even ${s.evenF1}, every 4 bars ${s.grid16F1}); against his colour changes alone F1 ${s.colourF1}`);
  console.log(`  cuts F1 ${s.f1} (recall ${s.recall}, precision ${s.precision}; a real change every ${s.realGap} s, ours every ${s.ourGap} s)  vibe ${s.vibe}  mode ${s.modeExact} / fly-vs-ground ${s.modeClass}`);
  for (const [t, v] of Object.entries(s.byType)) console.log(`  ${t.padEnd(6)} ${String(v.n).padStart(3)} sections, real does it ${v.okShare}, real clicks median ${v.cpsMedian}x`);
  console.log(`-> ${path.relative(ROOT, out)}`);
  const pg = opt("--page"); if (pg) { let top = [];
    try { const h = compareMarks({ tol }); h.before = compareMarks({ tol, grid: false }).score; top = [h];
      console.log(`Hellgate vs his marks: cuts F1 ${h.score.f1} (recall ${h.score.recall} of ${h.score.nReal}, precision ${h.score.precision} of ${h.score.nOurs})`); }
    catch (e) { console.log("Hellgate row skipped: " + e.message); }
    require("./cutcompare_page.js").write([...top, ...rows], s, pg, { tol }); console.log("-> " + pg); }
}
