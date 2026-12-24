// node tools/report.js <level.gdlvl> [--json] [--out report.json] [--geo <map>.geo.json] [--no-fair]
//   -- the judge report: one short card per level with scores and the top notes (Evgeni, 2026-11-26: "lets add a judge
//      report - not too big, with scores. over layout if exists, and over the deco later"). On the level's saved route
//      (tools/solutions.js; none -> run node tools/solutions.js <level> first), no solve:
//   Difficulty   lib/difficulty.js on the route: ~attempts and the tier word
//   Fairness     tools/fairness.js flags on the route (deaths that are not the player's fault); --no-fair skips it (~1 min)
//   Taste        tools/taste.js: 0-100 against featured levels of the band (static measures)
//   Visual       tools/visualjudge.js: a vision model's notes at each portal / section change (stored per level version) -- WARNINGS, never a score or gate
//   Layout       nine 0-10 sub-scores from tools/judge.js's notes and stats; the total is their mean minus 0.2 per point
//                any of them falls under 6 (GDLM 44 v7: 2.7, it was 6.6 before the v8 checks):
//                  balance  how close the sections' and the pieces' clicks a second and the pieces' tightest windows are,
//                           minus 0.75 per "uneven piece" (3 at most)
//                  modes    cube over 50% of the play, under 15% upside down
//                  transitions  10 - 2 per "walked portal" - 1.5 per "abrupt switch" - 2 for a "ground start"
//                  rests    breathers a minute against 8 (the mains ~11)
//                  flow     10 - 3 per second of gap past 2 s (a shorter one is a rest)
//                  variety  10 - 2.5 per "no variety" / "same corridor" note
//                  pacing   10 - 2 per "long corridor" note
//                  clarity  10 - 3 per "pointless orb" or "unseen roof" note
//                  ending   4 with a "flat ending" note, else 10
//                  height   the route's spread over the rows (tools/heightspread.js): cover + evenness vs 0.6, -1.5 never
//                           at the bottom / top, -1 per mode stuck in <= 3 rows
//   Deco         not judged yet (a second section, to come: the deco thread's checks)
//   Colour       sections that break a GD colour rule (tools/palettecheck.js built: dominant family, one accent, discord, ground)
//   Top notes    judge.js's five worst, each with its time and block (the marks page pins them).
//   The scores go into knowledge/measurements.jsonl (tools/measures.js: "layout"), stamped with the level's version.
if (require.main === module) require("./heavy.js").claim();   // fairness replays the route: one heavy-job slot
"use strict";
const fs = require("fs"), path = require("path");
// no press around a section change for more than this is a dead transition (GDLM 78 v9; the settle a new place gets
// is kept inside it: Evgeni 2026-11-29 found 2.1 s "a bit too long")
const DEAD_GAP = 1.4;   // 1.4 (was 1.6, 2026-11-30 "transitions still feel long"): the mains' input gaps p97 1.37 s
const RANK = { "missing creature": -4, "hidden creature": -3, "unfair wave entry": -6, "no grace": -6, "uneven piece": -4, "tight press": -3, "free press": -2, "busy section": -4, "too much cube": -3, "no reverse": -3, "lazy slide": -5, "off-screen gameplay": -5, "late portal": -3, "walked portal": -2, "flat transition": -2, "dead transition": -2, "rushed arrival": -2, "visible machinery": -3, "floating spike": -3, "unseen arrival": -2, "abrupt switch": -2, "ground start": -2, "no rests": -2, "unseen roof": -1, "pointless orb": 0, "few clicks": 1, "gap": 2, "long corridor": 3, "same corridor": 4, "no variety": 5, "too easy": 6 };

function report(file, opt = {}) {
  const { readGdlvl, GD } = require("./io.js"), S = require("./solutions.js"), J = require("./judge.js");
  const L = readGdlvl(file), sol = S.get(L.levelStr, true);
  if (!sol || !sol.events) throw new Error("no saved route: node tools/solutions.js " + file);
  const j = J.judge(file), w = GD.makeWorld(L.level.objects, L.level.header), run = GD.run(w, sol.events);
  const last = run.path[run.path.length - 1], secs = run.path.length / 240, presses = sol.events.filter(e => e.type === "press").length;
  const out = { level: L.name, file: path.relative(path.join(__dirname, ".."), path.resolve(file)).replace(/\\/g, "/"), seconds: +secs.toFixed(1),
    presses, beaten: !!(last && last.done && !last.dead), stale: !sol.ok, modes: [...new Set(j.sections.map(s => s.mode))] };
  // difficulty
  // a saved human route with its windows is judged as it is (as tools/score.js does): no natural plan and no window
  // measure again (Two Moons v12: fairness re-planned the human route, 77% of a 13 min report, PERF.md)
  // a human route kept without its windows (a build's own presses: GDLM 95) gets them measured once and saved
  if (out.beaten && sol.kind === "human" && !(sol.windows || []).length) try { S.withWindows(L.level, L.levelStr, sol); } catch (e) {}
  const R = sol.kind === "human" ? S.routeOf(sol, w) : null;
  try { const DF = GD; const d = R ? DF.difficulty(w, R, { raw: true, route: false, actions: R.actions.map(a => Object.assign({}, a)) }) : DF.difficulty(w, sol, {}); out.difficulty = { attempts: Math.round(10 ** d.logAttempts), label: DF.difficultyLabel(d.logAttempts), tightestMs: Math.round(d.tightest) }; }
  catch (e) { out.difficulty = { error: e.message.slice(0, 80) }; }
  // fairness
  if (!out.beaten) out.fairness = { error: "its route dies at " + secs.toFixed(1) + " s on today's physics: re-solve (node tools/solutions.js " + out.file + ")" };
  else if (!opt.noFair) { try { const F = require("./fairness.js"), a = R ? F.analyse(w, R, { natural: true, diff: GD.difficulty(w, R, { raw: true, route: false, chains: false, actions: R.actions.map(a => Object.assign({}, a)) }) })
        : F.analyse(w, Object.assign({ ok: true }, sol, { path: run.path })), fl = F.flags(a);
      out.fairness = { flags: fl.length, worst: fl.slice().sort((a, b) => (b.severity || 0) - (a.severity || 0)).slice(0, 3).map(f => `${f.family} at block ${Math.round((f.x0 || 0) / 30)}`) }; }
    catch (e) { out.fairness = { error: e.message.slice(0, 80) }; } }
  // taste
  try { const cp = require("child_process");
    const t = JSON.parse(cp.execFileSync(process.execPath, [path.join(__dirname, "taste.js"), "score", file, "--json"], { encoding: "utf8", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY_HELD: "1" }), maxBuffer: 1 << 24 }).trim().split("\n").pop());
    out.taste = { score: t.score }; } catch (e) { out.taste = { error: "taste.js failed" }; }
  // transition moments (Evgeni 2026-11-28: a strong beat at a transition must make something happen): tools/moments.js
  try { const song = ((L.rec.fields || []).find(f => f.key === "k45") || {}).value, from = +((/kA13,([\d.]+)/.exec(L.level.header) || [0, 0])[1]);
    if (song) { const M = require("./moments.js"), r = M.check({ objects: L.level.objects, path: run.path, music: require("./sections.js").load(song).music, from });
      out.moments = { strong: r.length, flat: r.filter(m => !m.ok).length };
      for (const m of r) if (!m.ok) j.notes.push({ kind: "flat transition", t: m.t, x: run.path[Math.min(run.path.length - 1, Math.round(m.t * 240))].x / 30,
        note: `a strong beat (${m.kind} ${m.strength}) at a section change and nothing happens` }); } } catch (e) { out.moments = { error: e.message.slice(0, 80) }; }
  // the transitions themselves (Evgeni on GDLM 78 v9): no press for long around a section change, a portal late after the big beat
  // before it (it should land on it, a hair early), and lazy slides (tools/slides.js: hold / let go skips 3+ presses)
  try { const song = ((L.rec.fields || []).find(f => f.key === "k45") || {}).value, from = +((/kA13,([\d.]+)/.exec(L.level.header) || [0, 0])[1]);
    const tr = require("./moments.js").transitions({ objects: L.level.objects, path: run.path, events: sol.events, music: song ? require("./sections.js").load(song).music : null, from });
    const xAt = t => run.path[Math.min(run.path.length - 1, Math.round(t * 240))].x / 30;
    for (const q of tr) { if (q.gap != null && q.gap > DEAD_GAP) j.notes.push({ kind: "dead transition", t: q.t, x: xAt(q.t), note: `${q.gap} s with no press around the section change (want ${DEAD_GAP} s or less)` });
      if (q.late != null && q.late > 0.15) j.notes.push({ kind: "late portal", t: q.t, x: xAt(q.t), note: `the portal comes ${q.late} s after the strong beat (${q.beat}) it belongs to: put it on the beat, a hair early` }); }
    const sl = require("./slides.js").slides(GD, w, sol.events, run.path);
    for (const q of sl) j.notes.push({ kind: "lazy slide", t: q.t0, x: q.x0, note: `${q.mode}: ${q.input} the whole way from here skips ${q.skipped} presses (to ${q.t1} s)` });
    // gameplay out of GD's view (tools/inview.js; Evgeni on GDLM 78 v10's wave: "i hit a structure off screen")
    const iv = require("./inview.js").inview(GD, w, run.path);
    for (const q of iv) j.notes.push({ kind: "off-screen gameplay", t: q.t0, x: q.x0, note: `${q.mode}: ${q.what} for ${(q.t1 - q.t0).toFixed(2)} s` });
    // saws too tight for a flying player (tools/shiproom.js; Evgeni 2026-11-29 on Hellgate's ship at 9%: "this hazard almost impossible for my ship")
    const SR = require("./shiproom.js");
    for (const q of SR.tight(SR.shipRoom(GD, w, run.path), opt.tier || "normal")) j.notes.push({ kind: "saw too tight", t: q.t, x: q.x, note: `${q.mode}: ${q.room} units of room past the saw (want ${q.rule}+ at this tier)` });
    // arrivals without a lead-in (tools/arrival.js; Evgeni 2026-11-29: camera there early, the start marked, a small delay)
    const ar = require("./arrival.js").arrivals(GD, L.level.objects, run.path, sol.events);
    for (const q of ar.filter(q => !q.ok)) j.notes.push({ kind: "arrival without a lead-in", t: q.t, x: q.to[0] / 30, note: [q.calm ? null : `first press ${q.firstPress} s after it${q.hazard ? ", a hazard on the way in" : ""} (want 0.35 s calm)`, q.mark ? null : "nothing marks where you come out", q.camera === "late" ? "the camera moves only after you arrive" : null].filter(Boolean).join("; ") });
    // a feature's machinery left visible (tools/machinery.js; Evgeni 2026-11-29: "we dont want to see the implementation")
    { const m = require("./machinery.js").check(L.level), n = Object.values(m).reduce((a, b) => a + b, 0);
      if (n) j.notes.push({ kind: "visible machinery", t: 0, x: 0, note: Object.entries(m).map(([k, v]) => `${v} x ${k}`).join(", ") + " not hidden (no alpha 0)" }); }
    // spikes off the floor (tools/floatspikes.js; Evgeni 2026-11-29: "the 3d spike is in the air")
    { const fl = require("./floatspikes.js").check(L.level.objects);
      for (const q of fl.slice(0, 5)) j.notes.push({ kind: "floating spike", t: 0, x: q.x / 30, note: `${q.kind === "FLOAT" ? "spike " + q.id + " off the floor by " + q.gap : "small spike " + q.gap + " off its neighbour"} at x ${Math.round(q.x)}` }); }
    // a new place shown before the player gets there (tools/joinarrival.js, at section changes; Evgeni 2026-11-29: "moving the camera early to that
    // location, and marking where the gameplay will begin", "that small delay gives the adjusting")
    const ja = require("./joinarrival.js").arrivals({ w, objects: L.level.objects, path: run.path, events: sol.events });
    for (const q of ja) j.notes.push({ kind: q.kind + " arrival", t: q.t, x: q.x, note: q.what });
    out.transitions = { rushed: ja.filter(q => q.kind === "rushed").length, unseen: ja.filter(q => q.kind === "unseen").length, leadin: ar.filter(q => !q.ok).length, offscreen: iv.length, dead: tr.filter(q => q.gap > DEAD_GAP).length, late: tr.filter(q => q.late > 0.15).length, slides: sl.length }; } catch (e) { out.transitions = { error: e.message.slice(0, 80) }; }
  // layout sub-scores from the judge
  const n = k => j.notes.filter(x => x.kind === k), cl = v => Math.max(0, Math.min(10, +v.toFixed(1)));
  const cps = j.sections.filter(s => s.dur >= 2).map(s => s.clicks / s.dur), mean = cps.reduce((a, b) => a + b, 0) / Math.max(1, cps.length);
  const cv = cps.length > 1 ? Math.sqrt(cps.reduce((a, b) => a + (b - mean) ** 2, 0) / cps.length) / Math.max(mean, 1e-9) : 0;
  // a gap up to REST_MAX s is a rest (Evgeni on v7: "some places just nothing for few seconds"), counted by the rests
  // sub-score; flow loses 3 a second past it
  const REST_MAX = 2.0, gapS = n("gap").reduce((a, g) => a + Math.max(0, (+(/([\d.]+) s with/.exec(g.note) || [0, 0])[1]) - REST_MAX), 0);
  // v8 (Evgeni, 2026-11-26, after v7 scored 6.6: "the judge seems to be too nice"): balance is the spread of the PIECES too
  // (clicks a second and tightest windows), minus 0.75 per uneven piece (3 at most); modes: cube over its share, too little upside down;
  // transitions: walked-in and abrupt portals; rests: breathers a minute. The total is the mean minus 0.2 per point any
  // sub-score falls under 6 (one bad axis pulls the level down, as it does when he plays it)
  const st = j.stats || {};
  const sub = { balance: cl(10 * (1 - Math.min(1, (cv + (st.cpsCv || 0) + 0.8 * (st.winSd || 0)) / 2)) - Math.min(3, 0.75 * n("uneven piece").length) - 1.5 * n("busy section").length),
    modes: cl(10 - (st.cubeShare > 0.5 ? 25 * (st.cubeShare - 0.5) + 2 : 0) - (n("no reverse").length ? 6 * (1 - Math.min(1, (st.upShare || 0) / 0.15)) + 2 : 0)),
    transitions: cl(10 - 2 * n("walked portal").length - 1.5 * n("abrupt switch").length - 2 * n("ground start").length - 1.5 * n("flat transition").length - 1 * n("dead transition").length - 1.5 * n("late portal").length),
    rests: cl(10 * Math.min(1, (st.restsPerMin || 0) / 8)), flow: cl(10 - 3 * gapS), variety: cl(10 - 2.5 * (n("no variety").length + n("same corridor").length)),
    pacing: cl(10 - 2 * n("long corridor").length), clarity: cl(10 - 3 * n("pointless orb").length - 3 * n("unseen roof").length - 2 * n("lazy slide").length - 2 * n("off-screen gameplay").length), ending: n("flat ending").length ? 4 : 10,
    height: heightScore(require("./heightspread.js").spreadOf(run.path)) };
  const vals = Object.values(sub), meanSub = vals.reduce((a, b) => a + b, 0) / vals.length;
  out.layout = Object.assign({ score: cl(meanSub - 0.2 * vals.reduce((a, v) => a + Math.max(0, 6 - v), 0)) }, sub);
  out.deco = null;   // judged later
  // the visual judge (tools/visualjudge.js): a vision model's notes at each portal / section change. WARNINGS only: they
  // never touch a score, a gate or the top notes; stale (the level changed since) is said, not hidden
  try { const v = require("./visualjudge.js").stored(file, L.levelStr);
    if (v) out.visual = { current: v.current, model: v.model, at: v.at, render: v.render, overall: v.overall,
      notes: v.notes.map(x => ({ kind: "visual: " + x.cat, t: x.t, note: x.note })) }; } catch (e) {}
  // the deco sheet's review (visualjudge --sections: 2 frames a song section after the deco pass), the same kind of warnings
  try { const d = require("./visualjudge.js").stored(file, L.levelStr, "deco");
    if (d) out.decoVisual = { current: d.current, model: d.model, at: d.at, overall: d.overall,
      notes: d.notes.map(x => ({ kind: "deco: " + x.cat, t: x.t, note: x.note })) }; } catch (e) {}
  // the joint sheet's review (tools/joints.js: zoomed crops of holders, seams, corners; notes keyed by column, not time)
  try { const d = require("./visualjudge.js").stored(file, L.levelStr, "joints");
    if (d) out.joints = { current: d.current, model: d.model, at: d.at, overall: d.overall,
      notes: d.notes.map(x => ({ kind: "joint: " + x.cat, col: x.t, note: x.note })) }; } catch (e) {}
  // creatures tied to the player's height (tools/grounded.js check; Evgeni 2026-11-28 "animations should somewhat be together
  // with the gameplay objects"): a warning note per group, never a score
  try { for (const c of require("./grounded.js").check(L.level)) j.notes.push({ kind: "floating creature", t: 0, x: c.x / 30,
    note: `group ${c.group} (${c.objects} objects) follows the player's y for ${c.secs} s: put it on the level's blocks (tools/grounded.js runner / glide)` }); } catch (e) {}
  // two gravity portals of the same gravity in a row (tools/gravrepeat.js; Evgeni 2026-11-30: "sometimes i have 2 portals of the
  // same gravity in a row"): a note per REPEAT, at its spot
  try { const tk = 1 / 240; for (const q of require("./gravrepeat.js").repeatsOf(w, run.path)) if (q.kind === "REPEAT") j.notes.push({ kind: "repeated gravity portal", t: +(q.tick * tk).toFixed(1), x: q.x / 30,
    note: `a ${q.grav > 0 ? "normal" : "upside-down"} gravity portal at block ${q.block} sets the gravity the player already has (${q.prevX == null ? "since the start" : "the last one at block " + (q.prevX / 30).toFixed(1)}), nothing in between flips: take it out (tools/gravrepeat.js)` }); } catch (e) {}
  // creatures the player can't see (tools/actorview.js; Evgeni 2026-11-30 after beating Hellgate: "the demons ... hidden in the
  // chase in the end. either offscreen, or something hiding them"): off-screen, covered, too dark on the sky, or cut away
  try { const AV = require("./actorview.js"), o = AV.orphans(L.level);
    if (o.length) j.notes.push({ kind: "missing creature", t: 0, x: o[0].x / 30, note: `${o.length} group(s) are moved by ${o.reduce((a, q) => a + q.n, 0)} triggers but have no objects: a stitch or cut dropped them` });
    for (const c of AV.actorView(L.level, run.path).actors.filter(q => q.hidden)) j.notes.push({ kind: "hidden creature", t: c.t0,
      x: run.path[Math.min(run.path.length - 1, Math.round(c.t0 * 240))].x / 30, note: `group ${c.g} (${c.n} objects, ${c.t0}-${c.t1} s): ${c.why}` }); } catch (e) {}
  // wave entries that kill a player who lets go (tools/waveentry.js; Evgeni 2026-11-29: "cant expect anybody to avoid the ground
  // after wave in a calm transition"): an unfair note per entry, at its spot
  try { for (const q of require("./waveentry.js").entries(GD, w, sol.events, run.path)) if (q.noinput.dies) j.notes.push({ kind: "unfair wave entry", t: q.t, x: q.x,
    note: `the wave entry at ${q.t} s kills a player who does not click (after ${q.noinput.at} s): D blocks on its floor, or room to fall (tools/waveentry.js)` }); } catch (e) {}
  // grace at every mode change (Evgeni 2026-11-30, GDLM 90's ship entry: "cant die in like 0.5 seconds of transition", "in
  // transitions where no gameplay is done i shouldnt be able to die or skip anything", for every level): pressed or not, 0.5 s
  try { for (const q of require("./waveentry.js").entries(GD, w, sol.events, run.path, { all: true })) if (q.to !== "wave" && (q.noinput.dies || q.held.dies)) j.notes.push({ kind: "no grace", t: q.t, x: q.x,
    note: `the ${q.from} -> ${q.to} change at ${q.t} s kills a player who ${q.noinput.dies ? "does not press" : "holds"} within 0.5 s: open room after it, or a closed corridor (tools/waveentry.js --all)` }); } catch (e) {}
  // the structure deco's geometry (tools/decogeom.js; Evgeni 2026-11-28 "a lot of structures have 3d or merging issues",
  // "the blocks sometimes lose their texture"): counts on the Deco line, one note per kind at its first spot; never a score
  try { const g = require("./decogeom.js").check(L.level); out.decogeom = g.counts;
    const seen = new Set(); for (const i of g.issues) if (!seen.has(i.kind)) { seen.add(i.kind);
      j.notes.push({ kind: "deco " + i.kind.toLowerCase(), t: 0, x: i.x / 30, note: `${i.note} (${g.counts[i.kind]} such; tools/decogeom.js)` }); } } catch (e) {}
  // colour combinations (tools/palettecheck.js; Evgeni 2026-11-29: "it's like PowerPoint"): one dominant hue family per
  // section, one accent in a scheme, few families per level -- read from the built level's colours; a warning, never a score
  try { const c = require("./palettecheck.js").judgeLevel(L.level); out.colour = { bad: c.bad, sections: c.sections, hues: c.level.bases, level: c.level.issues.map(i => i.say) };
    if (c.first) j.notes.push({ kind: "colour", t: 0, x: c.first.x0 / 30, note: `${c.first.issues[0].say} (${c.bad} of ${c.sections} sections; tools/palettecheck.js built)` }); } catch (e) {}
  out.notes = j.notes.slice().sort((a, b) => (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9) || a.t - b.t).slice(0, 5);
  out.allNotes = j.notes.length;
  // pins on the level map: --geo <map>.geo.json (tools/levelmap.js writes it) -> fx, fy (0-1 on the picture) per note
  if (opt.geo) { const g = opt.geo, rowOf = x => Math.min(g.rows - 1, Math.max(0, Math.floor(x / g.rowU)));
    for (const nt of out.notes) { const x = nt.x * 30, r = rowOf(x);
      nt.fx = +((10 + (x - r * g.rowU) * g.S) / g.width).toFixed(4);
      nt.fy = +((g.HEAD + r * (g.rowH + g.GAP) + g.TOP + (g.sceneH - g.GROUND * g.S) - ((nt.y || 0) - g.camY0) * g.S) / g.height).toFixed(4); } }
  try { require("./measures.js").record({ level: path.basename(file, ".gdlvl"), name: L.name, levelStr: L.levelStr, file: out.file, measure: "layout", value: out.layout.score, unit: "0-10", detail: sub }); } catch (e) {}
  return out;
}

// height (Evgeni 2026-11-27: "distrubution of height in the gameplay will be part of the scoring"): the route's rows over
// the 0..12 band -- 10 * the mean of cover and evenness against the 0.6 target, minus 1.5 for never touching the bottom row
// (rows 0-1) or the top (row >= 9), minus 1 per mode stuck in <= 3 rows over more than 10% of the play
function heightScore(sp) {
  const v = sp.level, base = 10 * Math.min(1, (Math.min(1, v.cover / 0.6) + Math.min(1, v.even / 0.6)) / 2);
  const stuck = Object.values(sp.modes).filter(m => m.hi - m.lo <= 2 && m.share > 0.1).length;
  return Math.max(0, Math.min(10, +(base - (v.lo > 1 ? 1.5 : 0) - (v.hi < 9 ? 1.5 : 0) - stuck).toFixed(1)));
}

function text(r) {
  const f = (k, v) => `${k.padEnd(11)}${v}`, d = r.difficulty || {}, fa = r.fairness;
  const L = [`${r.level}: ${r.seconds} s, ${r.presses} presses, ${r.modes.length} modes${r.beaten ? "" : ", NOT beaten on its route"}${r.stale ? " (route from older physics)" : ""}`,
    f("Layout", `${r.layout.score}/10  balance ${r.layout.balance} · modes ${r.layout.modes} · transitions ${r.layout.transitions} · rests ${r.layout.rests} · flow ${r.layout.flow} · variety ${r.layout.variety} · pacing ${r.layout.pacing} · clarity ${r.layout.clarity} · height ${r.layout.height} · ending ${r.layout.ending}`),
    f("Difficulty", d.error ? "(error) " + d.error : `${d.label} (~${d.attempts} attempts, tightest ${d.tightestMs} ms)`),
    fa ? f("Fairness", fa.error ? "(error) " + fa.error : fa.flags ? `${fa.flags} unfair spot${fa.flags > 1 ? "s" : ""}: ${fa.worst.join(", ")}` : "no unfair spots") : null,
    f("Taste", r.taste.error ? "(error)" : `${r.taste.score}/100`),
    f("Deco", "not judged yet" + (r.decogeom && Object.keys(r.decogeom).length ? "; geometry: " + Object.entries(r.decogeom).map(([k, n]) => k + " " + n).join(", ") : "; geometry clean")),
    r.colour ? f("Colour", `${r.colour.bad} of ${r.colour.sections} sections break a colour rule; hues ${r.colour.hues.join(" > ")}${r.colour.level.length ? "; " + r.colour.level.join("; ") : ""}`) : null,
    r.visual ? f("Visual", `${r.visual.notes.length} warning${r.visual.notes.length === 1 ? "" : "s"} (${r.visual.model}, ${r.visual.render || "?"} render, ${r.visual.at}${r.visual.current ? "" : ", STALE: level changed since"}; never a gate)`) : f("Visual", "not reviewed (node tools/visualjudge.js shots <level>)"),
    r.decoVisual ? f("Deco look", `${r.decoVisual.notes.length} warning${r.decoVisual.notes.length === 1 ? "" : "s"} from the deco sheet (${r.decoVisual.model}, ${r.decoVisual.at}${r.decoVisual.current ? "" : ", STALE"}): ${r.decoVisual.overall || ""}`) : f("Deco look", "no deco sheet review (node tools/visualjudge.js shots <level> --sections)"),
    r.joints ? f("Joints", `${r.joints.notes.length} warning${r.joints.notes.length === 1 ? "" : "s"} from the joint crops (${r.joints.model}, ${r.joints.at}${r.joints.current ? "" : ", STALE"}): ${r.joints.overall || ""}`) : f("Joints", "no joint review (node tools/joints.js <level>)"),
    ...(r.visual ? r.visual.notes.slice(0, 5).map(x => `  ! ${x.t} s ${x.kind}: ${x.note}`) : []),
    ...(r.decoVisual ? r.decoVisual.notes.slice(0, 5).map(x => `  ! ${x.t} s ${x.kind}: ${x.note}`) : []),
    ...(r.joints ? r.joints.notes.slice(0, 5).map(x => `  ! col ${x.col} ${x.kind}: ${x.note}`) : []),
    `Top notes (${r.notes.length} of ${r.allNotes}):`, ...r.notes.map((x, i) => `  ${i + 1}. ${x.t} s, block ${x.x}: ${x.kind}: ${x.note}`)];
  return L.filter(Boolean).join("\n");
}

if (require.main === module) {
  const a = process.argv.slice(2), oi = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const r = report(a[0], { noFair: a.includes("--no-fair"), geo: oi("--geo") ? JSON.parse(fs.readFileSync(oi("--geo"), "utf8")) : null });
  if (a.includes("--json")) console.log(JSON.stringify(r, null, 1)); else console.log(text(r));
  if (oi("--out")) fs.writeFileSync(oi("--out"), JSON.stringify(r, null, 1));
}
module.exports = { report, text };
