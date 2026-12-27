// tools/xmasmadness.js -- GD's first main level played as it is, in a new Christmas dress and lifted off GD's ground (Evgeni 2026-12-27:
// "a new Christmas ... deco ... completely new, both the structures and the deco and the background. Move it from the floor").
//   node tools/xmasmadness.js [--to <s>] [--only A,B] [--out local/xmas/gdlm_xmas.gdlvl] [--coins] [--gd]    needs the level's file in local/levels (or GD)
// RobTop's level is read from this computer and the result stays in local/ and the private viewer: never commit either, never upload.
// How: keep only what plays, a floor of our own 40 rows up under the whole run (header kA36 spawn), the places of
// tools/xmas/places.js drawn on tools/looks/kit.js, then everything moved up. XMAS.md.
"use strict";
const fs = require("fs"), path = require("path"), R0 = path.join(__dirname, "..");
const io = require("./io.js"), { GD } = io, KIT = require("./looks/kit.js"), LD = require("./lookdress.js"), C = require("./corpus.js");
const LIFT = 1200, TPS = 240, ZOOM = 0.85, FLOOR = "9010", SPAWN = 9000, GRID = { t0: 0.2443, bpm: 160.003 };
const PLAYS = /solid|hazard|mode|special|coin/, kind = q => (GD.objInfo(q.id) || {}).kind || "";
// the ship parts' ceilings, in columns (GD draws its own there; ours is built)
const ROOFS = [[266, 417], [764, 795]];
// and the floor of the hidden way over the last flight, which had only a picture of blocks there: our spikes hang from it
const DECKS = [[843, 854]];
const clone = l => l.map(q => Object.assign({}, q, { props: Object.assign({}, q.props) }));
const solid = (x, y) => ({ id: 1, x, y, rot: 0, flipX: false, flipY: false, props: {} });
// a few of the old blocks stand off the grid, and a look draws a block in its grid square: its spike, drawn where it is, then hung beside it
// ("spikes come off", Evgeni 2026-12-27). Such a block goes into its square and the spikes on it go with it (up to half a block; the run is checked after)
function snap(objects) { const mid = v => Math.floor(v / 30) * 30 + 15, moved = []; let n = 0;
  for (const q of objects) if (kind(q) === "solid" && !isSlab(q) && !q.floor && !q.roof) { const dx = mid(q.x) - q.x, dy = mid(q.y) - q.y; if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) moved.push({ x: q.x, y: q.y, dx, dy, q }); }
  for (const q of objects) if (kind(q) === "hazard") { const m = moved.find(m => Math.abs(m.x - q.x) < 2 && Math.abs(m.y - q.y) < 40); if (m) { q.x += m.dx; q.y += m.dy; n++; } }
  for (const m of moved) { m.q.x += m.dx; m.q.y += m.dy; } return n; }
// the run on its own: what plays, our floor and ceilings; `up` = how far it is moved up
function bare(L, up = 0) { const objects = clone(L.objects.filter(q => PLAYS.test(kind(q)))); for (const q of objects) for (const k of ["21", "22", "24", "25", "41", "43", "57"]) delete q.props[k]; snap(objects);
  for (let c = -20; c < 900; c++) objects.push(Object.assign(solid(c * 30 + 15, -15), { floor: true })); for (const [a, b] of ROOFS) for (let c = a; c <= b; c++) objects.push(Object.assign(solid(c * 30 + 15, 315), { roof: true }));
  // the main levels' own coin (142) is not one GD counts in a made level: the coin of made levels (1329) in its place
  for (const q of objects) if (q.id === 142) { q.id = 1329; delete q.props[1]; }
  for (const [a, b] of DECKS) for (let c = a; c <= b; c++) objects.push(solid(c * 30 + 15, 315));
  // GD fits a ship's band to the 30-unit grid round its portal, but never under the ground: down there a portal a unit too low does no harm, up here
  // it puts the whole band a block lower, and the way up to the third coin was shut by its invisible roof (Evgeni 2026-12-27, played in GD)
  for (const q of objects) if (q.id === 13 && q.y < 150) q.y = 150;
  for (const q of objects) q.y += up; return objects; }
// the original song is one of GD's own (no custom id): a made-up id names our private copy of it (local/songs/, the private viewer)
const SONG = 990001;
const isSlab = q => { const h = (GD.objInfo(q.id) || {}).hit; return kind(q) === "solid" && h && h.h < 20; };
const spawn = () => ({ id: 3801, x: 15, y: LIFT + 15, rot: 0, flipX: false, flipY: false, props: { 155: "1", 57: String(SPAWN), 135: "1" } });
const zoom = () => ({ id: 1913, x: -2, y: LIFT, rot: 0, flipX: false, flipY: false, props: { 371: String(ZOOM), 10: "0" } });
function build(o = {}) { const PL = require("./xmas/places.js"), L = C.official(1), src = o.events || JSON.parse(fs.readFileSync(path.join(__dirname, "xmas/route.json"), "utf8")).events;   // a route of its own: the end sign and every event are timed by it, and the main levels' routes keep changing
  // the old level's colours were in the 1.9 way (kS29..37): today's list instead, which the places fill
  const head = "kS38,1_28_2_44_3_104_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1|," + L.header.replace(/kS\d+,[^,]*,/g, "");
  const flat = { header: head, objects: bare(L) }, ev0 = src; let plan = PL.PLAN.filter(q => !o.only || o.only.includes(q.id)); if (o.to) plan = plan.filter(q => q.t0 < o.to);
  const at = LD.atTimes(GD, flat, ev0, plan.map(q => q.t0)), pits = new Set();
  // the floor under a pit is a bed: it is there so that GD's ground is never met, and no look draws it as a structure
  const filled = new Set(L.objects.filter(q => kind(q) === "hazard" && q.id === 9 && q.y < 30).map(q => Math.floor(q.x / 30))); for (const c of filled) pits.add(c);
  const r = KIT.dress(flat, Object.assign({ GD, events: ev0, sections: plan.map((q, i) => ({ x0: Math.round(at[i].x0 / 30) * 30, look: PL.PLACES[q.id], palette: 0, seed: q.seed || 7 + i, zoom: ZOOM })), floor: true, thin: isSlab, bed: q => q.floor && pits.has(Math.floor(q.x / 30)), roof: q => q.roof }, LD.beatsOf({ grid: GRID, offset: 0 }, 100)));
  const objects = flat.objects.concat(r.objects); for (const q of objects) { q.y += LIFT; delete q.floor; delete q.roof; } objects.push(spawn(), zoom());
  const level = { header: r.header + ",kA36," + SPAWN, objects }, events = src.map(e => Object.assign({}, e)), notes = r.notes.slice();
  const run = GD.run(GD.makeWorld(level.objects, level.header), events), p = run.path, X = t => p[Math.min(p.length - 1, Math.round(t * TPS))].x, SIG = require("./signature.js"), tEnd = (p.length - 1) / TPS;
  if (!run.done) throw new Error(`the route dies at ${((p.length - 1) / TPS).toFixed(2)} s (${run.why}): nothing is written, a level timed by it would have its end sign and its events in the wrong places (tools/xmas/route.json)`);
  // the sign comes in the moment the last coin is behind him: whole for the last 2 s
  const s = { col: 0, floorY: 0, endX: X(tEnd), xOfT: X, tOfX: x => { let i = p.findIndex(q => q.x >= x); return (i < 0 ? p.length - 1 : i) / TPS; }, secs: tEnd - 84.45, fade: 0.35, scale: 0.7, dx: -70, cam: LIFT + 262 - 160, top: 110 };
  if (!o.to && !o.only) { level.header = SIG.header(level.header, s); level.objects.push(...SIG.overlay(s)); }
  notes.push(...LD.finish(level)); return { level, events, notes, done: run.done, why: run.why, secs: tEnd }; }
// a route that takes every coin (the first two lie on the usual way, the third over the roof of the last flight, in at its hidden portal): the
// usual presses up to column 786, then every hold and let go, 6 ticks at a time, kept apart by height, speed and band. ~10 s; null = no way
function coinRoute(b, from = 786, wide = 3000) { const w = GD.playWorld(GD.makeWorld(b.level.objects, b.level.header)); w.needCoins = true; const path = GD.run(w, b.events, { until: 20000 }).path, D = 6, T0 = path.findIndex(q => q.x >= from * 30), pre = b.events.filter(e => e.tick < T0);
  let on = pre.length > 0 && pre[pre.length - 1].type === "press", L = [{ s: GD.cloneState(path[T0]), h: on, p: null }], best = null;
  for (let k = 0; k < 800 && L.length && !best; k++) { const m = new Map(); for (const n of L) for (const h of [false, true]) { const s = GD.cloneState(n.s); for (let i = 0; i < D && !s.dead && !s.done; i++) GD.step(w, s, { press: h && !n.h && !i, held: h }); if (s.done) { best = { h, p: n }; break; } if (s.dead) continue;
      const key = [Math.round(s.y / 4), Math.round(s.vy / 0.6), h, Math.round(s.floorY), s.coins].join(); if (!m.has(key)) m.set(key, { s, h, p: n }); } L = [...m.values()]; if (L.length > wide) L = L.filter((_, i) => (i * 7919) % L.length < wide); }
  if (!best) return null; const hs = []; for (let n = best; n.p; n = n.p) hs.push(n.h); const ev = pre.slice(); hs.reverse().forEach((h, i) => { if (h !== on) ev.push({ tick: T0 + i * D, type: h ? "press" : "release" }); on = h; });
  const r = GD.run(GD.makeWorld(b.level.objects, b.level.header), ev); return { events: ev, done: r.done, coins: GD.coinCount(r.end), of: GD.coinList(w).length }; }
module.exports = { coinRoute, build, bare, LIFT, ROOFS, isSlab };
if (require.main === module) { const a = process.argv.slice(2), g = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; }, t = Date.now();
  const out = path.resolve(g("--out") || path.join(R0, "local/xmas/gdlm_xmas.gdlvl")), b = build({ to: +g("--to") || 0, only: g("--only") && g("--only").split(",") });
  fs.mkdirSync(path.dirname(out), { recursive: true }); let rec = GD.newRecord("GDLM Xmas", "Made by evgiz0r"); rec = GD.setField(rec, "k2", "s", "GDLM Xmas") || rec; if (a.includes("--gd")) rec = GD.setField(rec, "k8", "i", "0") || rec; else rec = GD.setField(rec, "k45", "i", String(SONG)) || rec;   // --gd: for the game, with its own song
  io.writeGdlvl(out, rec, b.level); fs.writeFileSync(out + ".route.json", JSON.stringify({ events: b.events })); for (const n of b.notes) console.log("  " + n);
  console.log("clears " + b.secs.toFixed(2) + " s, " + b.level.objects.length + " objects, " + ((Date.now() - t) / 1000).toFixed(1) + " s -> " + path.relative(R0, out)); 
  if (a.includes("--coins")) { const c = coinRoute(b); console.log(c ? `coins: ${c.coins} of ${c.of}, the run ${c.done ? "clears" : "DIES"}` : "coins: NO way to all of them"); if (c) fs.writeFileSync(out + ".coins.json", JSON.stringify({ events: c.events })); if (!c || !c.done || c.coins < c.of) process.exitCode = 1; } }
