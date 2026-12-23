#!/usr/bin/env node
// node tools/beatshift.js <spec.json> --brief <brief.json> [--dry] [--no-columns] [--route-out r.json]   -- a built typebuild spec put exactly on the music
//
// Evgeni 2026-12-23 on the full Hellgate: "not that many transitions ... hit exactly on the" beat. typebuild joins sections in whole
// columns (77-96 ms each), so a change lands up to half a column off its mark, and more when a section came out longer than planned;
// the clicks inside the section are off by the same. This works on the finished layout, in two steps, both checked in the real physics:
//   columns   at each join a flat stretch gets a column more or less (at most 2, 5 when the change is over 0.15 s off), so the section's own clicks fall on the song's half
//             beats again and the portal is near its mark; everything after moves along, routes and look sections too
//   portals   the mode portal and the speed portal are moved (at most MAX_DX units) until both take the player on the mark
// A move that loses the route is taken back and said. Marks: the brief's marks (song seconds, one per change) minus the spec's offset.
// typebuild runs it on every brief with "exactMarks": true. Before / after: tools/beatmarks.js. Then handpolish.js and `make.js <spec> --look`.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), io = require("./io.js"), { GD } = io, M = require("./make.js"), HP = require("./handpolish.js"), SS = require("./seedsolve.js");
const TPS = 240, MAX_DX = 66, MODES = { cube: "cube", ship: "ship", ball: "ball", ufo: "ufo", wave: "wave", robot: "robot", spider: "spider", swing: "swing" };
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
function play(spec, seeds, specFile, asIs) {   // asIs: the presses as given, no search
  const b = quiet(() => M.build(spec, specFile)), objs = HP.playOf(b.level), w = GD.makeWorld(objs, b.level.header);
  if (asIs) { const ev = []; let last = -9; for (const q of seeds) { const a = Math.max(last + 1, Math.round(q.t * TPS)), b = Math.max(a + 1, Math.round((q.t + q.hold) * TPS)); ev.push({ type: "press", tick: a }, { type: "release", tick: b }); last = b; }
    const q = GD.run(w, ev); return { ok: !!q.done, events: ev, repairs: 0, path: q.path, raw: q }; }
  const r = quiet(() => SS.solveSeeded(w, seeds, {})); return { ok: r.ok, events: r.events || [], repairs: r.repairs, path: GD.run(w, r.events || []).path }; }
const seedsOf = ev => HP.pressesOf(ev).map(p => ({ t: p.a / TPS, hold: (p.b - p.a) / TPS }));
const isCell = o => Array.isArray(o) && typeof o[1] === "number";
const colOf = o => Math.floor(o[1] + 1e-6);

// the joins: per section change its portals in the spec, the times the player takes them and its mark
function joins(spec, marks, path) {
  const S = spec.sectionsInfo, out = []; let k = 1;
  for (let i = 1; i < S.length; i++) {
    const near = o => isCell(o) && o[1] >= S[i].from - 1 && o[1] <= S[i].from + 14;
    const mode = spec.objects.find(o => near(o) && o[0] === MODES[S[i].mode] + " portal"); if (!mode) { out.push({ i, none: true }); continue; }
    const speed = spec.objects.find(o => near(o) && / speed$/.test(String(o[0])) && Math.abs(o[1] - mode[1]) <= 3), x = mode[1] * 30;
    let tm = null, ts = null; for (k = 1; k < path.length; k++) { if (path[k].x < x - 150) continue; if (path[k].x > x + 150) break;
      if (tm == null && path[k].mode !== path[k - 1].mode && path[k].mode === S[i].mode) tm = k / TPS; if (ts == null && path[k].sp !== path[k - 1].sp) ts = k / TPS; }
    const v = j => { const p = path.findIndex(q => q.x >= x + j); return p > 6 ? (path[p].x - path[p - 6].x) * TPS / 6 : 311.6; };
    out.push({ i, mode, speed: ts == null ? null : speed, tm, ts, v0: v(-140), v1: v(140), mark: marks[i], col: mode[1] }); }
  return out; }
// how far a section's clicks sit from the half beats (seconds), and how tightly they agree (0..1)
function phase(ev, path, sec, P) { let a = 0, b = 0, n = 0; for (const e of ev) { if (e.type !== "press" || !path[e.tick]) continue; const c = path[e.tick].x / 30; if (c < sec.from + 6 || c >= sec.to) continue; const f = 2 * Math.PI * (e.tick / TPS) / (P / 2); a += Math.cos(f); b += Math.sin(f); n++; }
  return n < 4 ? { off: 0, r: 0, n } : { off: Math.atan2(b, a) / 2 / Math.PI * P / 2, r: Math.hypot(a, b) / n, n }; }
// columns round a join that equal the one after them, where the route runs level with no input: [cut column, how many can go]
function flats(spec, J, ev, path) {
  const by = new Map(); for (const o of spec.objects) if (isCell(o)) { const c = colOf(o); if (c >= J.col - 26 && c <= J.col + 12) { if (!by.has(c)) by.set(c, []); by.get(c).push(o); } }
  const key = c => { const l = by.get(c) || []; if (l.some(o => !["block", "spike", 1755, 211].includes(o[0]))) return null; return l.filter(o => o[0] !== 211).map(o => o[0] + "," + o[2] + "," + JSON.stringify(o[3] || 0)).sort().join(";"); };
  const Y = c => { const p = path.filter(q => q.x >= c * 30 && q.x < c * 30 + 30); return p.length ? [Math.min(...p.map(q => q.y)), Math.max(...p.map(q => q.y))] : [0, 99]; };
  const busy = new Set(); for (const e of ev) if (path[e.tick]) busy.add(Math.floor(path[e.tick].x / 30));
  const good = []; for (let c = J.col - 24; c <= J.col + 9; c++) { const k = key(c); if (k == null || k !== key(c + 1)) continue; const [a, b] = Y(c), [d, e] = Y(c + 1); if (Math.max(b, e) - Math.min(a, d) > 1 || busy.has(c) || busy.has(c + 1)) continue; good.push(c); }
  return good; }
function shiftFrom(spec, seeds, cut, n, tCut, dt) {
  if (n > 0) { const src = spec.objects.filter(o => isCell(o) && colOf(o) === cut).map(o => JSON.stringify(o)); for (const o of spec.objects) if (isCell(o) && colOf(o) > cut) o[1] += n; for (let k = 1; k <= n; k++) for (const s of src) { const o = JSON.parse(s); o[1] += k; spec.objects.push(o); } }
  else { spec.objects = spec.objects.filter(o => !(isCell(o) && colOf(o) > cut && colOf(o) <= cut - n)); for (const o of spec.objects) if (isCell(o) && colOf(o) > cut) o[1] += n; }
  const mv = c => c > cut ? c + n : c; for (const q of spec.sectionsInfo) { q.from = mv(q.from); q.to = mv(q.to); }
  for (const q of ((spec.structures || {}).sections || [])) { if (q.from != null) q.from = mv(q.from); if (q.to != null) q.to = mv(q.to); }
  for (const q of ((spec.decochunk || {}).sections || [])) { q.x0 = mv(q.x0 / 30) * 30; q.x1 = mv(q.x1 / 30) * 30; }
  for (const q of spec.fx || []) { if (q.c0 != null) q.c0 = mv(q.c0); if (q.c1 != null) q.c1 = mv(q.c1); }
  for (const s of seeds) if (s.t > tCut) s.t += dt; }

function beatshift(specFile, briefFile, o = {}) {
  let spec = JSON.parse(fs.readFileSync(specFile, "utf8")); const brief = JSON.parse(fs.readFileSync(briefFile, "utf8")), off = spec.offset, P = 60 / spec.grid.bpm;
  const marks = o.marks || [0].concat(brief.marks.map(t => t - off)); if (marks.length !== spec.sectionsInfo.length) throw new Error(`${marks.length} marks, ${spec.sectionsInfo.length} sections`);
  let seeds = spec.seedPresses.map(q => ({ ...q })), R = play(spec, seeds, specFile); if (!R.ok) throw new Error("the spec's route does not clear");
  const report = [], say = s => { report.push(s); console.log("   " + s); };
  // ---- 1. columns
  if (o.columns !== false) for (let i = 1; i < spec.sectionsInfo.length; i++) {
    const J = joins(spec, marks, R.path)[i - 1]; if (J.none || J.tm == null) { say(`s${i}: no change found at its portal`); continue; }
    const ph = phase(R.events, R.path, spec.sectionsInfo[i], P), em = J.tm - J.mark, F = flats(spec, J, R.events, R.path);
    const wrap = x => { const h = P / 2; return x - h * Math.round(x / h); }; let best = null;
    for (const c of F) { const before = c < J.col - 1, v = before ? J.v0 : J.v1; if (c >= J.col - 1 && c <= J.col + 1) continue; const far = Math.abs(em) > 0.15 ? 5 : 2; let run = 1; while (F.includes(c + run)) run++;
      for (let n = -Math.min(far, run); n <= far; n++) { const dt = n * 30 / v, e2 = em + (before ? dt : 0); if (Math.abs(e2) * J.v0 > MAX_DX) { if (Math.abs(e2) > Math.abs(em)) continue; }
        const cost = (ph.r > 0.35 ? ph.r * 1.5 : 0) * Math.abs(wrap(ph.off + dt)) + 0.8 * Math.abs(e2) + (Math.abs(e2) * J.v0 > MAX_DX ? 1 : 0) + 0.012 * Math.abs(n) + (n > 0 ? 0.01 * n : 0);
        if (!best || cost < best.cost - 1e-9) best = { cost, c, n, dt, before }; } }
    // nothing flat to take or give and the change is far off: try the columns that hold no slope, portal or orb, and let the route decide
    if ((!best || !best.n || Math.abs(em + (best.before ? best.dt : 0)) > 0.12) && Math.abs(em) > 0.12) { let got = null, tries = 0; const want = -em * J.v0 / 30, plain = c => spec.objects.every(q => !isCell(q) || colOf(q) !== c || ["block", "spike", 1755, 211].includes(q[0]) || /saw/.test(q[0]));
      const ns = [...new Set([Math.round(want), Math.trunc(want), Math.trunc(want) - Math.sign(want)])].filter(n => n && Math.sign(n) === Math.sign(want) && Math.abs(n) <= 5);
      for (const n of ns) { for (let c = J.col - 3; c >= J.col - 26 && !got && tries < 45; c--) { let ok = plain(c); for (let k = 0; k <= (n < 0 ? -n + 1 : 0); k++) ok = ok && plain(c + k); if (!ok) continue; tries++;
          const s2 = JSON.parse(JSON.stringify(spec)), sd = seedsOf(R.events), kt = R.path.findIndex(q => q.x >= (c + 1) * 30) / TPS; shiftFrom(s2, sd, c, n, kt, n * 30 / J.v0); const r2 = play(s2, sd, specFile, true); if (!r2.ok) continue;
          const j2 = joins(s2, marks, r2.path)[i - 1]; if (j2.tm == null || Math.abs(j2.tm - j2.mark) > Math.abs(em) - 0.05) continue; got = { s2, r2, c, n, j2 }; } if (got) break; }
      if (got) { spec = got.s2; R = got.r2; seeds = seedsOf(R.events); say(`s${i} ${J.mode[0]}: ${got.n} column(s) at ${got.c}, tried in play: ${(em * 1000).toFixed(0)} -> ${((got.j2.tm - got.j2.mark) * 1000).toFixed(0)} ms`); continue; } }
    if (!best || !best.n) { say(`s${i} ${J.mode[0]}: ${(em * 1000).toFixed(0)} ms off, clicks ${(ph.off * 1000).toFixed(0)} ms (agree ${ph.r.toFixed(2)})${F.length ? "" : ", no flat column"}: columns kept`); continue; }
    const s2 = JSON.parse(JSON.stringify(spec)), sd = seedsOf(R.events), kt = R.path.findIndex(q => q.x >= (best.c + 1) * 30) / TPS; shiftFrom(s2, sd, best.c, best.n, kt, best.dt);
    const r2 = play(s2, sd, specFile); if (!r2.ok || r2.repairs > 3) { say(`s${i}: ${best.n} column(s) at ${best.c} lose the route: kept`); continue; }
    spec = s2; seeds = seedsOf(r2.events); R = r2; const j2 = joins(spec, marks, R.path)[i - 1], p2 = phase(R.events, R.path, spec.sectionsInfo[i], P);
    say(`s${i} ${J.mode[0]}: ${best.n > 0 ? "+" : ""}${best.n} column(s) at ${best.c}: ${(em * 1000).toFixed(0)} -> ${j2.tm == null ? "?" : ((j2.tm - j2.mark) * 1000).toFixed(0)} ms, clicks ${(ph.off * 1000).toFixed(0)} -> ${(p2.off * 1000).toFixed(0)} ms`); }
  // ---- 2. portals
  for (let i = 1; i < spec.sectionsInfo.length; i++) { let done = false;
    for (const share of [1, 0.6, 0.3]) { const s2 = JSON.parse(JSON.stringify(spec)); let sd = seedsOf(R.events), r2 = null, moved = [];
      for (let round = 0; round < 3; round++) { const J = joins(s2, marks, (r2 || R).path)[i - 1]; if (!J || J.none || J.tm == null) break;
        const lim = d => Math.max(-MAX_DX, Math.min(MAX_DX, d)); const dm = lim(-(J.tm - J.mark) * J.v0) * share, ds = J.speed ? lim(-(J.ts - J.mark) * J.v0) * share : 0;
        if (Math.abs(dm) < 2 && Math.abs(ds) < 2) break; const put = (q, d) => { q[3] = q[3] || {}; q[3].dx = +(((q[3].dx) || 0) + d).toFixed(2); }; put(J.mode, dm); if (J.speed) put(J.speed, ds); moved.push([dm, ds]);
        const dt = J.speed ? ds * (1 / J.v0 - 1 / J.v1) : 0; for (const q of sd) if (q.t > J.mark) q.t += dt; r2 = play(s2, sd, specFile); if (!r2.ok) break; sd = seedsOf(r2.events); }
      if (!moved.length) { done = true; break; } if (!r2 || !r2.ok || r2.repairs > 3) continue;
      spec = s2; R = r2; done = true; const J = joins(spec, marks, R.path)[i - 1]; say(`s${i} ${J.mode[0]}: moved ${moved.map(m => m.map(x => x.toFixed(0)).join("/")).join(", ")}: mode ${J.tm == null ? "?" : ((J.tm - J.mark) * 1000).toFixed(0)} ms${J.speed ? `, speed ${((J.ts - J.mark) * 1000).toFixed(0)} ms` : ""}`); break; }
    if (!done) say(`!! s${i}: its portals can't move without losing the route`); }
  spec.seedPresses = seedsOf(R.events).map(q => ({ t: +q.t.toFixed(6), hold: +q.hold.toFixed(6) }));
  const J = joins(spec, marks, R.path), bad = J.filter(q => q.tm == null || Math.abs(q.tm - q.mark) > 0.045 || (q.speed && Math.abs(q.ts - q.mark) > 0.06));
  console.log(`${J.length - bad.length} of ${J.length} changes on their mark${bad.length ? "; off: " + bad.map(q => "s" + q.i).join(", ") : ""}`);
  if (!o.dry) fs.writeFileSync(specFile, JSON.stringify(spec, null, 1) + "\n");
  if (o.routeOut && !o.dry) fs.writeFileSync(o.routeOut, JSON.stringify({ events: R.events }));
  return { spec, bad, report }; }
module.exports = { beatshift, joins, phase, flats, shiftFrom };
if (require.main === module) { const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
  if (!a[0] || !opt("--brief")) { console.log("node tools/beatshift.js <spec.json> --brief <brief.json> [--dry] [--no-columns]"); process.exit(1); }
  const r = beatshift(a[0], opt("--brief"), { dry: a.includes("--dry"), columns: !a.includes("--no-columns"), routeOut: opt("--route-out") }); process.exit(r.bad.length ? 1 : 0); }
