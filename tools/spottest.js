#!/usr/bin/env node
"use strict";
// One spot of a level played in real GD, cut down to a test of one physics rule.
//   node tools/spottest.js <play> <from tick> <to tick> <GDLM_SWITCH> [--rot] [--x] [--dies] [--nosnap] [--moving] [--eps 0.02] [--write]
// Starts from the simulation's state at <from> (it must agree with GD there), plays the run's own presses to <to> and keeps only the objects without
// which the end differs: with the rule every tick lands on GD's, with GDLM_SWITCH=0 it does not. --rot compares the turn as well (needs the play file's
// last column). --moving: the objects that a trigger moves go on moving, their recorded way tick by tick as tiny move
// triggers of the test's own (spot.ways; needs --x). --write puts it in tests/gd_rules_spots.json, which tests/gd_rules_ladder.js replays. Only the few objects right at the spot are kept,
// never more of anybody's level (at most 14, else it is refused).
const fs = require("fs"), path = require("path"), cp = require("child_process"), zlib = require("zlib");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "tests", "gd_rules_spots.json"), MAX = 14;
const SKIP = /^(snapI|tp|off|fired|used|it$|gI|gMy|slopeI|cslEdge|endI|dualReq|p2|prev|why|killer|act$|dead|done)/;   // what points at objects of the whole level, and the triggers' books

// spot.ways = [[places in spot.objs, [[dx, dy] per tick from spot.from + 1 on]], ...]: start before he rides one, his ride is not in the state. one move trigger of a tick's length per tick, just before the x he has then
const way = (spot, i) => { const g = (spot.ways || []).findIndex(q => q[0].includes(i)); return g < 0 ? {} : { 57: String(g + 1) }; };
function movers(spot) {
  const L = [], xs = [spot.state.x].concat(spot.want.map(q => q[3]));
  (spot.ways || []).forEach(([, way], g) => way.forEach(([dx, dy], k) => { if (dx || dy) L.push({ id: 901, x: (xs[k] + xs[k + 1]) / 2, y: spot.state.y, rot: 0, flipX: false, flipY: false, props: { 51: String(g + 1), 28: String(dx), 29: String(dy), 10: "0", 30: "0" } }); }));
  return L;
}
function play(GD, spot) {
  const w = GD.makeWorld(spot.objs.map(([id, x, y, rot, flipX, flipY, props], i) => ({ id, x, y, rot: rot || 0, flipX: !!flipX, flipY: !!flipY, props: { ...props, ...way(spot, i) } })).concat(movers(spot), { id: 1, x: spot.state.x + 3000, y: spot.state.y + 600, rot: 0, flipX: false, flipY: false, props: {} }), spot.header || {});
  const s = Object.assign(GD.startState(w), JSON.parse(JSON.stringify(spot.state))), ev = new Map(spot.events), out = [];
  let held = !!spot.held;
  while (s.tick < spot.to && !s.dead) { const e = ev.get(s.tick); if (e) held = e === "press"; GD.step(w, s, { press: e === "press", held, spNow: e === undefined && ev.get(s.tick + 1) === "press" }); out.push([s.tick, s.x, s.y, s.rot, s.mode]); }
  return out;
}
// the first tick where it is not GD's, or null: spot.want = [[tick, y, rot?], ...]
function off(GD, spot) {
  const L = play(GD, spot), got = new Map(L.map(q => [q[0], q])); if (spot.dies && L.length && L[L.length - 1][0] !== spot.dies) return -1;   // dies on GD's tick
  for (const [t, y, rot, x] of spot.want) { const q = got.get(t); if (!q || (typeof x === "number" && Math.abs(q[1] - x) > 0.05) || Math.abs(q[2] - y) > spot.eps || (typeof rot === "number" && Math.abs(((q[3] - rot) % 360 + 540) % 360 - 180) > 1)) return t; }
  return null;
}
// the spot of a play from tick <from> to <to>: idx = the objects near it, make(L) = the spot with only those of L; a = the flags above
function cut(name, from, to, rule, a = []) {
  const val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, { GD } = require("./io.js"), T = require("./gdruns.js"), { run, sim, w } = T.compare(name), st = sim.path[from];
  const file = ["local", "knowledge"].map(d => path.join(ROOT, d, "ladder", "gdruns", name + ".tsv.gz")).find(q => fs.existsSync(q)), rots = [];
  if (a.includes("--rot")) zlib.gunzipSync(fs.readFileSync(file)).toString().split("\n").forEach(l => { const c = l.split("\t"); if (c.length > 9) rots[+c[0]] = +c[c.length - 1]; });
  const spot = { rule, play: name, from, to, eps: +val("--eps", 0.02), state: {}, held: false, events: [], want: [], objs: [] };
  const s0 = GD.startState(GD.makeWorld([], {})); for (const k of Object.keys(st)) if (!SKIP.test(k) && typeof st[k] !== "object" && st[k] !== undefined && st[k] !== s0[k]) spot.state[k] = st[k];
  if (a.includes("--nosnap")) for (const k of ["snapCx", "snapCy", "snapD"]) delete spot.state[k];   // starts with no block remembered for the jump snap
  if (rots[from + 1] !== undefined) spot.state.rot = rots[from + 1];   // --rot: from GD's own angle
  for (const e of run.events) if (e.tick < from) spot.held = e.type === "press"; else if (e.tick <= to) spot.events.push([e.tick, e.type]);
  for (let k = from + 1; k <= to; k++) if (run.rows[k]) spot.want.push(rots[k + 1] === undefined ? [k, run.rows[k].y] : [k, run.rows[k].y, rots[k + 1]]);
  if (a.includes("--x")) for (const q of spot.want) { q[2] = q[2] === undefined ? null : q[2]; q[3] = run.rows[q[0]].x; }
  if (a.includes("--dies")) spot.dies = sim.path.length - 1;
  const hd = /(?:^|,)kA39,1(?:,|;|$)/.test(w.header || "") ? { kA39: "1" } : {}; spot.header = hd;
  const x0 = Math.min(st.x, run.rows[to] ? run.rows[to].x : st.x) - 90, x1 = Math.max(st.x, run.rows[to] ? run.rows[to].x : st.x) + 90, ys = spot.want.map(q => q[1]).concat(st.y), lo = Math.min(...ys) - 120, hi = Math.max(...ys) + 120;
  const near = new Set(w.items.concat(w.dyn || []).filter(b => b.kind !== "deco" && b.x1 > x0 && b.x0 < x1).map(b => b.o)), W = w.objects, posed = {}; for (const q of GD.posedObjects(w, sim.path[a.includes("--moving") ? from : Math.round((from + to) / 2)] || st)) posed[q.i] = q.off ? { ...q.o, x: 1e9 } : q.o;
  const idx = []; for (let i = 0; i < W.length; i++) { const q = posed[i] || W[i]; if ((near.has(W[i]) || (w.dyn || []).some(b => b.o === W[i])) && q.x > x0 && q.x < x1 && q.y > lo && q.y < hi) idx.push(i); }
  const obj = i => { const q = posed[i] || W[i], p = {}; for (const k of ["32", "128", "129", "54", "24", "25", "20"]) if (W[i].props && W[i].props[k] !== undefined && !/^2[045]$/.test(k)) p[k] = (q.props || W[i].props)[k]; return [q.id, +q.x.toFixed(4), +q.y.toFixed(4), q.rot || 0, q.flipX ? 1 : 0, q.flipY ? 1 : 0].concat(Object.keys(p).length ? [p] : []); };
  const at = {}; if (a.includes("--moving")) for (let t = from; t <= to && sim.path[t]; t++) for (const q of GD.posedObjects(w, sim.path[t])) (at[q.i] = at[q.i] || []).push([q.o.x, q.o.y]);
  const ways = L => { const m = new Map(); L.forEach((i, j) => { const q = at[i]; if (!q || q.length < 2) return; const d = q.slice(1).map((z, k) => [+(z[0] - q[k][0]).toFixed(4), +(z[1] - q[k][1]).toFixed(4)]); if (!d.some(z => z[0] || z[1])) return; const k = JSON.stringify(d); if (!m.has(k)) m.set(k, [[], d]); m.get(k)[0].push(j); }); return m.size ? { ways: [...m.values()] } : {}; };
  // the slope he is on is known to the state by its place among the objects
  const make = L => { const s = Object.assign({}, spot, { objs: L.map(obj), state: Object.assign({}, spot.state) }, ways(L)); for (const k of ["slopeI", a.includes("--nosnap") ? "" : "snapI", "cslEdge", "endI", "gI"]) if (st[k] !== undefined && st[k] !== null) { const j = L.indexOf(st[k]); if (j >= 0) s.state[k] = j; } const u = (st.used || []).map(i => L.indexOf(i)).filter(i => i >= 0); if (u.length) s.state.used = u; return s; };
  return { idx, make, run, sim, w, GD };
}
module.exports = { play, off, cut };

if (require.main === module) {
  const a = process.argv.slice(2), val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  if (a[0] === "--off") { const { GD } = require("./io.js"); process.stdout.write(JSON.stringify(JSON.parse(fs.readFileSync(0, "utf8")).map(s => off(GD, s)))); process.exit(0); }
  const [name, f, t, rule] = a, { idx, make, GD } = cut(name, +f, +t, rule, a);
  let L = idx; const bad = off(GD, make(L)); console.log(`${name} ${rule}: ${L.length} objects near, with the rule ${bad === null ? "as GD" : "off at " + bad}`);
  if (bad !== null) { if (a.includes("-v")) for (const q of play(GD, make(L))) console.log(q.join(" "), "|", (make(L).want.find(z => z[0] === q[0]) || []).join(" ")); process.exit(1); }
  const without = LL => JSON.parse(cp.execFileSync(process.execPath, [__filename, "--off"], { input: JSON.stringify(LL), env: { ...process.env, [rule]: "0" }, windowsHide: true, maxBuffer: 1 << 26 }).toString());
  if (without([make(L)])[0] === null) { console.log("the same without the rule: no test"); process.exit(1); }
  for (let again = true; again;) { again = false; const ok = L.map((_, k) => L.filter((__, j) => j !== k)).map(make).map((s, k) => ({ s, k })).filter(q => off(GD, q.s) === null), r = ok.length ? without(ok.map(q => q.s)) : [];
    // several can go at once when they do nothing together either
    let drop = ok.filter((q, i) => r[i] !== null).map(q => q.k); while (drop.length) { const N = L.filter((_, j) => !drop.includes(j)), s = make(N); if (off(GD, s) === null && without([s])[0] !== null) { L = N; again = true; break; } drop = drop.slice(0, Math.floor(drop.length / 2)); } }
  const s = make(L); console.log(`  ${L.length} objects: ${s.objs.map(q => q.join(",").replace("[object Object]", "")).join(" | ")}; without the rule off at ${without([s])[0]}`);
  if (L.length > MAX) { console.log("too many objects: not written"); process.exit(1); }
  if (a.includes("--write")) { const all = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")).filter(q => !(q.rule === rule && q.play === name)) : []; all.push(s); fs.writeFileSync(OUT, "[\n" + all.map(q => JSON.stringify(q)).join(",\n") + "\n]\n"); }
}
