// node tools/ratedscore.js [--jobs 4] [--cap 90] [--only ladder|learn|test] [--steps 2,3,easy] [--ids a,b] [--again]   -- measure the rated levels (tools/ratedlevels.js) as a player meets them
// node tools/ratedscore.js ours <level.gdlvl> ...  -- levels of ours, on their planned route, the same way -> local/rated/ours/<name>.json
// node tools/ratedscore.js mains [1,2,...]  -- RobTop's 22 main levels on the routes real GD cleared (only on a computer that has them: local/official_NN.json), numbers only -> knowledge/levels/rated_mains.json.gz
// node tools/ratedscore.js cleared [--jobs 2] [--ids a,b] [--unrated: only those without a known rating]  -- every community level real GD cleared (knowledge/ladder), rated or not, on its cleared route; what was measured on another route or failed is measured again; packs after every 10
// node tools/ratedscore.js pack  -- what is measured -> knowledge/levels/rated_cleared.json.gz: cleared levels (+ gd: GD plays to the clear, logged search minutes) and the drawn ones, numbers, names and ids only
// node tools/ratedscore.js dash [--of 4 --part 0]  -- marks the dash-orb presses in levels measured before that was kept
// node tools/ratedscore.js one <id> [--cap 90]                                       -- one level, in this process
//   Each level: a clearing route (ours from knowledge/ladder when there is one, else the solver's, --cap seconds), made into the way a
//   person plays it (lib/natural.js), then every press with its window and what is going on around it, every flown second with its
//   room, and how a stray click ends. Written to local/rated/scored/<id>.json the moment it is done; a run carries on where it stopped.
//   tools/ratedfit.js reads them. Nothing here knows the rating: what it means is fitted later, in seconds.
// (only in the rating tools' own processes: set inside typebuild, which asks for a seed's rating, it reached the children that make the pieces,
// they kept them under another code key, and the parent made every one again itself: a 47 s build took over 15 min, 2027-01-01)
if (/^(ratedscore|ratesections|ratelevel)\.js$/.test(require("path").basename((require.main || {}).filename || ""))) {
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";
process.env.GDLM_WINPAR = process.env.GDLM_WINPAR || "0";   // one thread a level: the levels run side by side, and four of them splitting again is half the speed
}
if (require.main === module && !["one", "pack"].includes(process.argv[2])) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), zlib = require("zlib"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), OUT = process.env.GDLM_SCOREDIR || path.join(ROOT, "local", "rated", "scored"), COMM = path.join(ROOT, "local", "community"), K = path.join(ROOT, "knowledge", "ladder");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; }, r2 = x => x == null ? null : Math.round(x * 100) / 100;

// our own clearing routes of a level, the ones real GD cleared first
function ownRoutes(id) {
  const out = [];
  for (const f of fs.readdirSync(path.join(K, "gdruns"))) if (f.startsWith(id + ".") && f.endsWith(".gz")) { const h = zlib.gunzipSync(fs.readFileSync(path.join(K, "gdruns", f))).toString("utf8").split("\n", 1)[0]; try { const j = JSON.parse(h.slice(2)); if (j.outcome === "cleared") out.unshift(j.events); } catch (e) { /* not a run */ } }
  const f = path.join(K, "routes", `c${id}.clear.json`); if (fs.existsSync(f)) out.push(JSON.parse(fs.readFileSync(f, "utf8")).events);
  return out;
}
// along a route: at every 1/10 s, a click that should not be there. Shares of moments where it kills within a second (the rest of the route as planned)
function strayOf(GD, w, events) {
  const m = new Map(); for (const e of events) if (!e.p2) m.set(e.tick, e.type);
  const s = GD.startState(w), at = []; let held = false, guard = 0;
  while (!s.dead && !s.done && guard++ < 240 * 400) {
    if (s.tick % 24 === 0 && !held) {
      let next = 1e9; for (let t = s.tick; t < s.tick + 48; t++) if (m.has(t)) { next = t; break; }
      if (next === 1e9) { const c = GD.cloneState(s); let h = false; for (let i = 0; i < 240 && !c.dead && !c.done; i++) { const e = m.get(c.tick); let p = i === 0; if (p) h = true; if (i === 24) h = false; if (e === "press") { p = true; h = true; } if (e === "release") h = false; GD.step(w, c, { press: p, held: h }); } at.push([s.tick, c.dead ? 1 : 0]); }
    }
    const e = m.get(s.tick); let p = false; if (e === "press") { p = true; held = true; } if (e === "release") held = false; GD.step(w, s, { press: p, held });
  }
  return at;
}
// HOW EARLY A PRESS MAY COME, HELD: a click you can buffer (press before the landing or the orb and hold) asks for no timing on its early side. Evgeni on Claude Slop's hard part, 2027-01-02:
// "that blue orb timings that you cannot buffer". For each press in a jumping mode: [tick, ms it may come early and be held], tried at 50, 100, 150, 200, 300 ms, the rest of the play as planned.
function buffers(GD, w, events) {
  const E = events.filter(e => !e.p2).sort((a, b) => a.tick - b.tick), P = E.filter(e => e.type === "press"), out = [], T = [12, 24, 36, 48, 72], MAX = 72;
  const m = new Map(); for (const e of E) m.set(e.tick, (m.get(e.tick) || "") + e.type[0]);
  const ring = [], s = GD.startState(w); let held = false, i = 0, guard = 0;
  while (!s.dead && !s.done && i < P.length && guard++ < 240 * 500) {
    ring.push([s.tick, GD.cloneState(s), held]); if (ring.length > MAX + 1) ring.shift();
    if (P[i].tick === s.tick) {
      if (!/^(ship|wave|swing|ufo)$/.test(s.mode)) { const prev = i ? E.filter(e => e.tick < s.tick).pop().tick : -1; let ok = 0;
        for (const e of T) { const r = ring.find(q => q[0] === s.tick - e); if (!r || r[2] || s.tick - e <= prev) break; const c = GD.cloneState(r[1]); let h = true; GD.step(w, c, { press: true, held: true });
          const end = s.tick + 240; while (c.tick < end && !c.dead && !c.done) { const q = c.tick > s.tick ? m.get(c.tick) : ""; let p = false; if (q) { if (q.includes("r")) h = false; if (q.includes("p")) { p = true; h = true; } } GD.step(w, c, { press: p, held: h }); }
          if (c.dead) break; ok = e; }
        out.push([s.tick, Math.round(ok / 0.24)]); }
      i++; }
    const q = m.get(s.tick); let p = false; if (q) { if (q.includes("r")) held = false; if (q.includes("p")) { p = true; held = true; } } GD.step(w, s, { press: p, held });
  }
  return out;
}
// a play recorded in GD takes a spider's press one tick earlier than a plan does (lib/physics.js asGame): the same play as a plan
function asPlan(GD, w, ev) {
  const r = GD.run(w, ev, { asGame: true }); if (!r.done || r.dead) return null;
  return ev.map(e => (r.path[Math.min(e.tick, r.path.length - 1)] || {}).mode === "spider" && e.type === "press" ? { ...e, tick: e.tick - 1 } : e);
}
function one(id, cap, file, route, o) {
  const { GD, readGdlvl } = require("./io.js"), DF = require("../lib/difficulty.js"), t0 = Date.now(), L = file && file.objects ? { level: file } : readGdlvl(file || path.join(COMM, id + ".gdlvl"));
  const w = GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)); if (o && o.endX) w.endX = o.endX;   // (a level cut off: tools/wallread.js)
  let sol = null, from = null, skip = null; 
  for (const ev of route ? [route] : ownRoutes(id)) { for (const e of [ev, asPlan(GD, w, ev)]) if (e && !sol) { const r = GD.run(w, e); if (r.done && !r.dead) { sol = { ok: true, events: e }; from = "ours"; } } if (sol) break; }
  if (!sol && route) return { id, ok: false, stop: { why: "its planned route dies" } };
  if (!sol) { const r = GD.solveSweep(w, { coarse: process.env.GDLM_COARSE !== "0", deadline: Date.now() + cap * 1000 });   // the coarse search first: 4 of the first 5 levels the exact one gave up on, in 1 to 6 s
    sol = { ok: r.ok, events: r.ok ? r.events : r.trail || [] }; from = "solver"; skip = r.ok ? null : { why: r.why, at: r2(r.dieAt && GD.progressX(r.dieAt) / w.endX) }; }
  const solved = (Date.now() - t0) / 1000, res = { id, from, ok: sol.ok, stop: skip, endX: Math.round(w.endX), solveSecs: r2(solved), layout: GD.layout ? GD.layout(w) : null };
  if (!sol.ok) return res;
  let ev = route || null; if (!route) try { const p = require("../lib/natural.js").naturalPlan(w, sol, L.level.objects, { cost: true, stars: 10, budgetMs: 20000 }); if (p && p.path[p.path.length - 1].done) ev = p.events; } catch (e) { res.planError = String(e.message).slice(0, 100); }
  res.route = ev ? "human" : "humanized"; const d = ev ? DF.difficulty(w, { ok: true, events: ev }, { raw: true, route: false }) : DF.difficulty(w, sol, { route: false });
  const run = GD.run(w, d.events), P = run.path, at = t => P[Math.min(t, P.length - 1)]; if (!run.done) { res.ok = false; res.stop = { why: "the played route dies" }; return res; }
  const seen = new Set(), fl = [], turn = []; for (let t = 1; t < P.length; t++) { const a = P[t - 1], b = P[t]; if (a.mode !== b.mode || a.sp !== b.sp || !!a.mini !== !!b.mini || a.grav !== b.grav || !!a.p2 !== !!b.p2) turn.push([t, b.mode, b.sp, b.mini ? 1 : 0, b.grav, b.p2 ? 1 : 0]); }
  Object.assign(res, { secs: r2(d.seconds), v2: r2(d.logAttempts), parts: d.v2.parts, hidden: d.hiddenTriggers, quick: d.quickRecoveries, start: [P[0].mode, P[0].sp, P[0].mini ? 1 : 0, P[0].grav, P[0].p2 ? 1 : 0], turns: turn.slice(0, 4000),
    // tick, kind, window ms, mode, sp, upside, mini, dual, ms since a switch to the window's end, late open, bug, held, ms from landing, v2 cost, 1 = it takes a dash orb
    acts: d.actions.map(a => { const s = at(a.tick); return [a.tick, a.type[0], r2(a.ms), a.mode, s.sp, s.grav < 0 ? 1 : 0, s.mini ? 1 : 0, s.p2 ? 1 : 0, r2(a.afterSwitchMs), a.lateOpen ? 1 : 0, a.routeBug || 0, a.held ? 1 : 0, r2(a.recoveryMs), r2(1000 * (a.v2 || 0))].concat(dashed(P, a.tick, a.type) ? [1] : []); }),
    room: 2,   // 2 = the room in the air sees what moves and leaves one-way blocks out (2027-01-02)
    ev: d.events.map(e => [e.tick, e.type[0]].concat(e.p2 ? [1] : [])),   // the play itself: what is measured along it can be measured again in seconds
    buf: buffers(GD, w, d.events),
    fly: DF.flyRoom(w, P).map(f => [r2(f.t), f.mode, r2(f.slack), r2(f.clearSlack), f.sp, f.n, r2(f.minSlack)]), stray: strayOf(GD, w, d.events), prog: P.filter((_, i) => i % 240 === 0).map(s => r2(GD.progressX(s) / w.endX)), totalSecs: r2((Date.now() - t0) / 1000) });
  return res;
}
// does this press take a dash orb: dashing within two ticks of it, not before
function dashed(P, t, type) { return type[0] !== "r" && P[t] && !P[t].dashing && [1, 2].some(k => P[t + k] && P[t + k].dashing); }
// every community level a play in real GD has cleared
function clearedIds() {
  const ids = new Set(); for (const f of fs.readdirSync(path.join(K, "routes"))) { const m = /^c(\d+)\.clear\.json$/.exec(f); if (m) ids.add(+m[1]); }
  for (const f of fs.readdirSync(path.join(K, "gdruns"))) if (/^\d+\..*gz$/.test(f) && /"outcome":"cleared"/.test(zlib.gunzipSync(fs.readFileSync(path.join(K, "gdruns", f))).toString("utf8", 0, 600))) ids.add(+f.split(".")[0]);
  return ids;
}
const scored = id => { try { return JSON.parse(fs.readFileSync(path.join(OUT, id + ".json"), "utf8")); } catch (e) { return null; } };
function pack() {
  const ids = clearedIds(), set = new Map(require("./ratedlevels.js").list().map(r => [r.id, r])), { counts } = require("./ladderlab/clearcounts.js"), rows = [], miss = [];
  for (const id of new Set([...ids, ...set.keys()])) { const q = scored(id), m = set.get(id), c = ids.has(id); if (!q || !q.ok || c && q.from !== "ours") { if (c) miss.push(id); continue; }
    const n = c ? counts(id) : null; rows.push({ name: m ? m.name : n && n.name, set: c ? "ladder" : m.set, step: m ? m.step : null, ...q, ...(n ? { gd: { plays: n.plays, searchMin: n.searchMin } } : {}) }); }
  fs.writeFileSync(path.join(ROOT, "knowledge", "levels", "rated_cleared.json.gz"), zlib.gzipSync(JSON.stringify(rows), { level: 9 }));
  console.log(`packed ${rows.length} levels (${rows.filter(r => r.set === "ladder").length} of ${ids.size} cleared ones, ${rows.filter(r => r.step === null).length} without a known rating); cleared but not measured: ${miss.length} ${miss.slice(0, 12).join(" ")}`);
}
async function main() {
  if (process.argv[2] === "pack") return pack();
  if (process.argv[2] === "dash") { const { GD, readGdlvl } = require("./io.js"); let n = 0, m = 0, fly = 0;   // mark the dash-orb presses in what was measured before 2027-01-02 (about a second a level)
    for (const f of fs.readdirSync(OUT)) { const q = JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8")), L0 = path.join(COMM, q.id + ".gdlvl"); if (!q.ok || !q.ev || q.dash || !fs.existsSync(L0) || q.id % +arg("of", 1) !== +arg("part", 0)) continue;
      try { const L = readGdlvl(L0), w = GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)), P = GD.run(w, q.ev.map(e => ({ tick: e[0], type: e[1] === "p" ? "press" : "release", ...(e[2] ? { p2: true } : {}) }))).path; if (!P[P.length - 1].done) { console.log(q.id, "its play no longer clears"); continue; }
        for (const a of q.acts) if (dashed(P, a[0], a[1])) { a[14] = 1; m++; if (/ship|wave|swing|ufo/.test(a[3])) fly++; } q.dash = 1; fs.writeFileSync(path.join(OUT, f), JSON.stringify(q)); n++; } catch (e) { console.log(q.id, String(e.message).slice(0, 80)); } } console.log(`${n} levels, ${m} dash-orb presses, ${fly} of them in flight`); return; }
  const cap = +arg("cap", 90); fs.mkdirSync(OUT, { recursive: true });
  if (process.argv[2] === "one") { const id = +process.argv[3], r = one(id, cap); fs.writeFileSync(path.join(OUT, id + ".json"), JSON.stringify(r)); console.log(`${id}: ${r.ok ? `v2 ${r.v2}, ${r.secs} s, ${r.acts.length} inputs (${r.from}, ${r.route})` : `no route: ${JSON.stringify(r.stop)}`} ${r.totalSecs || r.solveSecs} s`); return; }
  if (process.argv[2] === "ours") { const D = path.join(ROOT, "local", "rated", "ours"); fs.mkdirSync(D, { recursive: true });
    for (const f of process.argv.slice(3)) try { const n = path.basename(f, ".gdlvl"), ev = require("./planned.js").builtRoute(f), r = one(n, cap, f, ev); fs.writeFileSync(path.join(D, n + ".json"), JSON.stringify(r)); console.log(`${n}: ${r.ok ? `v2 ${r.v2}, ${r.secs} s, ${r.acts.length} inputs` : r.stop.why}`); } catch (e) { console.log(f, String(e.message).slice(0, 150)); } return; }
  if (process.argv[2] === "mains") { const Z = path.join(ROOT, "knowledge", "levels", "rated_mains.json.gz"), had = fs.existsSync(Z) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(Z)).toString("utf8")) : [], { GD } = require("./io.js"), RT = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "mains", "routes.json"), "utf8")).levels;
    for (const r of RT) { if (process.argv[3] && !process.argv[3].split(",").includes(String(r.n))) continue; try { const o = JSON.parse(fs.readFileSync(path.join(ROOT, "local", `official_${String(r.n).padStart(2, "0")}.json`), "utf8")), L = GD.parseLevel(o.level); let q = null; for (const e of [r.events, r.raw && r.raw.events]) if (e && !(q && q.ok)) q = one("main" + r.n, cap, { objects: L.objects, header: L.header }, e);
      const k = had.findIndex(x => x.n === r.n), row = { n: r.n, name: r.name, ...q }; if (k < 0) had.push(row); else if (q.ok) had[k] = row; fs.writeFileSync(Z, zlib.gzipSync(JSON.stringify(had.sort((a, b) => a.n - b.n)), { level: 9 })); console.log(`${r.n} ${r.name}: ${q.ok ? `v2 ${q.v2}, ${q.secs} s, ${q.acts.length} inputs` : q.stop.why}`); } catch (e) { console.log(r.n, r.name, String(e.message).slice(0, 150)); } } return; }
  const { list } = require("./ratedlevels.js"), only = arg("only"), ids = arg("ids"), steps = arg("steps"), again = process.argv.includes("--again");
  let todo = list().filter(r => (!only || r.set === only) && (!steps || steps.split(",").includes(r.step)) && (!ids || ids.split(",").includes(String(r.id))) && (again || !fs.existsSync(path.join(OUT, r.id + ".json"))) && fs.existsSync(path.join(COMM, r.id + ".gdlvl")));
  if (process.argv[2] === "cleared") { const M = new Map(list().map(r => [r.id, r])), sz = id => { try { return fs.statSync(path.join(COMM, id + ".gdlvl")).size; } catch (e) { return 0; } };   // small files first; a level whose rating is not known has step null, never a guess
    todo = [...clearedIds()].filter(id => (!ids || ids.split(",").includes(String(id))) && (!process.argv.includes("--unrated") || !M.has(id)) && sz(id) && (again || (q => !q || !q.ok || q.from !== "ours")(scored(id)))).map(id => ({ ...(M.get(id) || { id, name: String(id), step: null }), set: "ladder", objects: sz(id) })).sort((a, b) => a.objects - b.objects); }
  const nth = {}; if (process.argv[2] !== "cleared") todo = todo.map(r => [nth[r.set + r.step] = (nth[r.set + r.step] || 0) + 1, r]).sort((a, b) => a[0] - b[0] || a[1].objects - b[1].objects).map(q => q[1]);   // one of every step first
  let n = 0, ok = 0; const N = todo.length; console.log(`${N} levels to measure`);
  await Promise.all(Array.from({ length: +arg("jobs", 4) }, async () => { while (todo.length) { const r = todo.shift(); await new Promise(done => {
    const c = cp.spawn(process.execPath, ["--max-old-space-size=3000", __filename, "one", String(r.id), "--cap", String(cap)], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); let o = ""; c.stdout.on("data", d => o += d); c.stderr.on("data", d => o += d);
    const k = setTimeout(() => { o += " out of time"; c.kill("SIGKILL"); }, cap * 1000 + 170000);   // a windows measure or a plan that never ends
    c.on("close", code => { clearTimeout(k); n++; if (code !== 0) fs.writeFileSync(path.join(OUT, r.id + ".json"), JSON.stringify({ id: r.id, ok: false, stop: { why: "crash: " + o.trim().split("\n").filter(l => /Error|time/.test(l)).join(" ").slice(0, 200) } })); else if (/: v2/.test(o)) ok++;
      console.log(`${n}/${N} (${ok} measured) ${r.step} ${r.name}: ${o.trim().split("\n").pop().slice(0, 160)}`); if (process.argv[2] === "cleared" && n % 10 === 0) pack(); done(); }); }); } })); if (process.argv[2] === "cleared") pack();
}
module.exports = { one, OUT, buffers };
if (require.main === module) main();
