#!/usr/bin/env node
"use strict";
// The player's own deaths in real GD against what the judge (lib/rating.js) expects. PC only, reads local files, writes to local/rated/own/ only:
// these are one person's plays, nothing of them goes into git.
//   node tools/mydeaths.js read                       the probe mod's logs of his own play (no bot plays) -> attempts.json; the levels he died on out of GD's save (read only) -> <id>.json
//   node tools/mydeaths.js builds <name> <level name regex> <levels/x.gdlvl ...>   which build in git each try was on: the try replayed, same death tick -> v_<name>.json, b/<name>_<commit>.gdlvl
//   node tools/mydeaths.js measure <key> <file> [--plan <level.gdlvl>] [--is <id | name regex>]   one level measured as tools/ratedscore.js does -> m_<key>.json
//   node tools/mydeaths.js report [--places 12]       the comparison, per level and together
// How it compares: for every death, the judged dying within 2 s of it against the same around each second he had come through in that try. "beats" = how often the
// death's place has the larger share (50 % = chance). Beside it the same by counting clicks only, and what a judge that is exactly right would reach (deaths drawn from
// its own dying: luck keeps that under 100 %).
// A full try counts only when the simulation, with his presses on that build, dies within 24 ticks of GD; practice tries are placed by x alone and told apart.
// A try on another way than the measured route is left out and counted apart (sameWay).
// Nobody can tell a real try from a quick test: say so with the numbers. First use 2027-01-02: 124 full tries 75 % (clicks only 67 %), our own levels 72 % against 70 %, 51 practice tries at chance. Measure every build before reading the report: with half of them it said 82 %.
// Found: clicks in quick succession are priced too low (Two Moons Rising, wave: an input every 0.17 s, each with 0.2-0.3 s of room).
// Test: node tests/mydeaths.js
const fs = require("fs"), path = require("path"), cp = require("child_process"), zlib = require("zlib"), ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "local", "rated", "own");
const J = require("../lib/rating.js"), HZ = 240, NEAR = 24, SPAN = 2, MIN = 3, WAY = 60, LABS = /\blab\b|catalogue/i;
const at = (...p) => path.join(OUT, ...p), load = f => JSON.parse(fs.readFileSync(f, "utf8")), avg = (a, f) => a.reduce((n, x) => n + f(x), 0) / Math.max(1, a.length);
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };

// one log -> {f, level, id, practice, x0, ev: [[tick, down, player 1]], death: [tick, object, x, y], last: [tick, x, y, mode]}, null for a bot's play
function readLog(text, f) {
  const L = text.split("\n"); let h; try { h = JSON.parse(L[0]); } catch (e) { return null; } if (h.t !== "start" || h.playback) return null;
  const a = { f, level: h.level, id: h.id, practice: h.practice ? 1 : 0, x0: h.x, ev: [] }; let last = null;
  for (const l of L) try { if (l.startsWith('{"t":"btn"')) { const b = JSON.parse(l); a.ev.push([b.n, b.down, b.p1]); } else if (l.startsWith('{"t":"tick"')) last = l; else if (l.startsWith('{"t":"death"')) { const d = JSON.parse(l); a.death = [d.n, d.obj, d.x, d.y]; } } catch (e) { /* a line cut off */ }
  if (last) try { const q = JSON.parse(last); a.last = [q.n, q.p[8], q.p[9], q.p[3]]; } catch (e) { /* cut off */ }
  return a;
}
const presses = a => a.ev.filter(b => b[0] > 0).map(b => ({ tick: b[0] - 1, type: b[1] ? "press" : "release", ...(b[2] ? {} : { p2: true }) }));
const same = (GD, w, a) => { const r = GD.run(w, presses(a), { asGame: true }); return r.dead && Math.abs(r.path.length - a.death[0]) <= NEAR ? r : null; };
const world = (GD, L) => GD.playWorld(GD.makeWorld(L.objects, L.header));
// is a try on the way the judge was given? the solver sometimes finds a way round the play (HouseAdventure: no click for its last 21 s). Between 3 and 1 s before the death,
// at the same x: the same mode, and within WAY units in height for most of it. A, B: [{x, y, mode}] per tick
function sameWay(A, B) { const S = A.slice(Math.max(0, A.length - 3 * HZ), Math.max(1, A.length - HZ)); let j = 0, ok = 0; for (const q of S) { while (j < B.length - 1 && B[j].x < q.x) j++; if (B[j].mode === q.mode && Math.abs(B[j].y - q.y) <= WAY) ok++; } return ok >= S.length / 2; }
const levelOf = (io, f) => f.endsWith(".json") ? load(f) : io.readGdlvl(f).level;

// the second of the measured route at which it is at x (prog = share of the level at each full second)
function secondAt(d, x) { const p = d.prog, v = x / d.endX; if (v >= p[p.length - 1]) return p.length - 1; let i = 1; while (p[i] < v) i++; return i - 1 + (v - p[i - 1]) / Math.max(1e-9, p[i] - p[i - 1]); }
// I: [{t, w: the judged dying, c: 1 for a click}]; a try from second t0 to its death at t. null when he came through too little to compare
function compare(I, t, t0) {
  const win = (u, f) => I.reduce((n, i) => i.t >= u - SPAN && i.t <= u + SPAN ? n + i[f] : n, 0), S = []; for (let u = t0 + 1; u < t - SPAN; u += 0.5) S.push(u);
  if (t - t0 < MIN || S.length < 2) return null;
  const one = f => { const me = win(t, f), all = S.map(u => win(u, f)); return { me, mean: avg(all, v => v), beat: avg(all, v => me > v ? 1 : me === v ? 0.5 : 0) }; };
  return { w: one("w"), c: one("c") };
}
// deaths drawn from the judge itself: what an exactly right one reaches
function ceiling(I, n, seed) { let s = seed || 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, B = []; for (let k = 0; k < n; k++) { const i = I.find(q => rnd() < 1 - Math.pow(10, -q.w)); const c = i && compare(I, i.t + 0.3, 0); if (c) B.push(c.w.beat); } return B.length ? avg(B, v => v) : null; }

function read() {
  fs.mkdirSync(at("b"), { recursive: true }); const D = require("./probe.js").defaultDir(), A = [];
  for (const f of fs.readdirSync(D)) if (f.endsWith(".jsonl")) { const h = Buffer.alloc(400), fd = fs.openSync(path.join(D, f), "r"); fs.readSync(fd, h, 0, 400, 0); fs.closeSync(fd); if (/"playback":1/.test(h.toString())) continue; const a = readLog(fs.readFileSync(path.join(D, f), "utf8"), f); if (a) A.push(a); }
  fs.writeFileSync(at("attempts.json"), JSON.stringify(A)); console.log(A.length, "tries of his own,", A.filter(a => a.death).length, "deaths");
  const io = require("./io.js"), S = path.join(require("./gdpaths.js").SAVE, "CCGameManager.dat"), s = Buffer.from(fs.readFileSync(S).map(b => b ^ 11)).toString("latin1").replace(/\0/g, "").trim();
  const xml = zlib.gunzipSync(Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64")).toString("utf8"); let n = 0;
  for (const id of new Set(A.filter(a => a.death && a.id > 100).map(a => a.id))) { const i = xml.indexOf(`<k>k1</k><i>${id}</i>`), j = i < 0 ? -1 : xml.indexOf("<k>k4</k><s>", i), e = i < 0 ? -1 : xml.indexOf("<k>k1</k><i>", i + 10); if (j < 0 || e > 0 && j > e) continue;   // GD drops old downloads
    try { const L = io.GD.parseLevel(io.unpack(xml.slice(j + 12, xml.indexOf("</s>", j)))); fs.writeFileSync(at(id + ".json"), JSON.stringify({ id, objects: L.objects, header: L.header })); n++; } catch (x) { console.log(id, "unreadable"); } }
  console.log(n, "of those levels are still in GD's save");
}
function builds(name, re, files) {
  const io = require("./io.js"), { GD } = io, git = (...a) => cp.execFileSync("git", a, { cwd: ROOT, windowsHide: true, maxBuffer: 1e9 }), A = load(at("attempts.json")).filter(a => a.death && !a.practice && new RegExp(re).test(a.level) && a.death[0] > MIN * HZ), left = new Set(A), V = new Map(), out = [];
  for (const f of files) for (const l of git("log", "--all", "--format=%H %cI", "--", f).toString().trim().split("\n").filter(Boolean)) { const [h, d] = l.split(" "); let b; try { b = git("rev-parse", h + ":" + f).toString().trim(); } catch (e) { continue; } if (!V.has(b)) V.set(b, { b, h, f, d }); }
  for (const v of [...V.values()].sort((a, b) => a.d < b.d ? -1 : 1)) {   // a build is tried against the plays from a day before its commit to six after
    const near = [...left].filter(a => { const t = +a.f.slice(0, 13) - Date.parse(v.d); return t > -864e5 && t < 6 * 864e5; }); if (!near.length) continue; const key = `${name}_${v.h.slice(0, 8)}`, F = at("b", key + ".gdlvl"); let w; fs.writeFileSync(F, git("cat-file", "blob", v.b));
    try { w = world(GD, io.readGdlvl(F).level); } catch (e) { fs.unlinkSync(F); continue; } const hit = near.filter(a => same(GD, w, a)); for (const a of hit) { left.delete(a); out.push({ f: a.f, key }); } if (hit.length) { console.log(v.d.slice(0, 16), key, hit.length, "tries"); try { fs.writeFileSync(F.replace(/gdlvl$/, "planned.json"), git("show", `${v.h}:${v.f.replace(/\.gdlvl$/, ".planned.json")}`)); } catch (e) { /* no plan at that commit */ } } else fs.unlinkSync(F);
  }
  fs.writeFileSync(at(`v_${name}.json`), JSON.stringify(out)); console.log(`${name}: ${out.length} of ${A.length} tries on a known build; now: measure <key> local/rated/own/b/<key>.gdlvl --plan local/rated/own/b/<key>.gdlvl`);
}
function measure(key, file) {
  const io = require("./io.js"), { GD } = io, L = levelOf(io, file), plan = arg("plan"); let route = null; if (plan) try { route = require("./planned.js").builtRoute(plan); } catch (e) { /* none */ }
  if (route) { const r = GD.run(world(GD, L), route); if (!r.done || r.dead) { console.log("its planned route dies today: the solver's instead"); route = null; } }
  const r = require("./ratedscore.js").one(key, +arg("cap", 400), { objects: L.objects, header: L.header }, route); fs.writeFileSync(at(`m_${key}.json`), JSON.stringify({ ...r, file: path.resolve(file), is: arg("is") || null })); console.log(key, r.ok ? `${r.secs} s, ${r.acts.length} inputs, v2 ${r.v2}` : "no route: " + JSON.stringify(r.stop));
}
function report() {
  const io = require("./io.js"), { GD } = io, A = load(at("attempts.json")).filter(a => a.death && !LABS.test(a.level)), M = [], rows = [], off = [], known = new Map();
  for (const f of fs.readdirSync(OUT)) if (/^v_.*\.json$/.test(f)) { const v = load(at(f)); for (const q of Array.isArray(v) ? v : []) known.set(q.f, q.key); }
  for (const m of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, "knowledge", "levels", "rated_mains.json.gz"))))) if (m.ok) M.push({ key: "main" + m.n, name: m.name, set: "main", d: m, is: a => a.id === m.n, lev: () => GD.parseLevel(load(path.join(ROOT, "local", `official_${String(m.n).padStart(2, "0")}.json`)).level) });
  for (const f of fs.readdirSync(OUT)) if (/^m_.*\.json$/.test(f)) { const d = load(at(f)), key = f.slice(2, -5); if (!d.ok || !d.file || !fs.existsSync(d.file)) continue; const id = +(d.is || key), re = d.is && !id ? new RegExp(d.is) : null; M.push({ key, name: key, set: /^\d+$/.test(key) ? "online" : "ours", d, is: a => known.has(a.f) ? known.get(a.f) === key : id ? a.id === id : re ? re.test(a.level) : false, lev: () => levelOf(io, d.file) }); }
  for (const m of M) { const T = A.filter(m.is); if (!T.length) continue; const I0 = J.items(m.d), s = J.needed(I0), I = I0.map(i => ({ t: i.t, w: J.priced(i, s), c: i.fly ? 0 : 1 })); let w = null; m.best = ceiling(I, 400);
    for (const a of T) { const x = a.last ? a.last[1] : a.death[2], t = secondAt(m.d, x), c = compare(I, t, a.practice && a.x0 > 1 ? secondAt(m.d, a.x0) : 0); if (!c) continue; let on = true; if (!a.practice) { const r = same(GD, w = w || world(GD, m.lev()), a); if (!r) continue; m.way = m.way || m.d.ev && GD.run(w, m.d.ev.map(([tick, k, p2]) => ({ tick, type: k === "p" ? "press" : "release", ...(p2 ? { p2: true } : {}) })), { asGame: true }).path; on = !m.way || sameWay(r.path, m.way); }   // the main levels' pack keeps no route: taken as they are
       if (!on) { off.push(m.name); continue; } rows.push({ m, t, x, practice: a.practice, mode: a.last && a.last[3], obj: a.death[1], ...c }); } }
  const line = (n, R, best) => R.length && console.log(n.padEnd(24), String(R.length).padStart(4), `deaths | beats ${(100 * avg(R, q => q.w.beat)).toFixed(0)} % | clicks only ${(100 * avg(R, q => q.c.beat)).toFixed(0)} % | dying there ${avg(R, q => q.w.me).toFixed(2)}, on average ${avg(R, q => q.w.mean).toFixed(2)}${best ? ` | exactly right: ${(100 * best).toFixed(0)} %` : ""}`);
  for (const p of [0, 1]) { const R = rows.filter(q => q.practice === p); console.log(p ? "\nPRACTICE (placed by x alone)" : "FULL TRIES, the same death in the simulation"); for (const m of M) line(m.name, R.filter(q => q.m === m), m.best); for (const s of ["main", "online", "ours"]) line("= " + s, R.filter(q => q.m.set === s)); line("= all", R); if (!p) line("= all past 8 s", R.filter(q => q.t > 8)); }
  console.log(`\nLEFT OUT, full tries on another way than the judge was given: ${off.length} (${[...new Set(off)].map(n => n + " " + off.filter(q => q === n).length).join(", ")})`);
  const C = []; for (const m of M) { const R = rows.filter(q => q.m === m).sort((a, b) => a.t - b.t); for (let i = 0, j; i < R.length; i = j) { for (j = i; j < R.length && R[j].t - R[i].t < 1.5; j++); const g = R.slice(i, j); C.push({ m, g, of: R.length, beat: avg(g, q => q.w.beat) }); } }
  console.log("\nPLACES IT DID NOT EXPECT"); for (const c of C.filter(c => c.beat < 0.5).sort((a, b) => b.g.length * (0.5 - b.beat) - a.g.length * (0.5 - a.beat)).slice(0, +arg("places", 12))) console.log(`${c.m.name}: ${c.g.length} of ${c.of} at ${avg(c.g, q => q.t).toFixed(1)} s, x ${avg(c.g, q => q.x).toFixed(0)}, ${[...new Set(c.g.map(q => q.mode))].join("/")}, killer ${[...new Set(c.g.map(q => q.obj))].slice(0, 4).join(",")}`);
}
module.exports = { readLog, presses, secondAt, compare, ceiling, sameWay };
if (require.main === module) { const [, , what, ...a] = process.argv; if (what !== "read") { const h = require("./heavy.js"); if (what === "measure" || what === "builds") h.claim(); }
  if (what === "read") read(); else if (what === "builds") builds(a[0], a[1], a.slice(2)); else if (what === "measure") measure(a[0], a[1]); else if (what === "report") report(); else console.log("read | builds | measure | report (see the top of this file)"); }
