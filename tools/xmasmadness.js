// tools/xmasmadness.js -- GD's first main level played as it is, in a new Christmas dress and lifted off GD's ground (Evgeni 2026-12-27:
// "a new Christmas ... deco ... completely new, both the structures and the deco and the background. Move it from the floor").
//   node tools/xmasmadness.js [--to <s>] [--only A,B] [--out local/xmas/gdlm_xmas.gdlvl]    needs the level's file in local/levels (or GD)
// RobTop's level is read from this computer and the result stays in local/ and the private viewer: never commit either, never upload.
// How: keep only what plays, a floor of our own 40 rows up under the whole run (header kA36 spawn), the places of
// tools/xmas/places.js drawn on tools/looks/kit.js, then everything moved up. XMAS.md.
"use strict";
const fs = require("fs"), path = require("path"), R0 = path.join(__dirname, "..");
const io = require("./io.js"), { GD } = io, KIT = require("./looks/kit.js"), LD = require("./lookdress.js"), C = require("./corpus.js");
const LIFT = 1200, TPS = 240, ZOOM = 0.85, FLOOR = "9010", SPAWN = 9000, GRID = { t0: 0.2443, bpm: 160.003 };
const PLAYS = /solid|hazard|mode|special/, kind = q => (GD.objInfo(q.id) || {}).kind || "";
// the ship parts' ceilings, in columns (GD draws its own there; ours is built)
const ROOFS = [[266, 417], [764, 797]];
const clone = l => l.map(q => Object.assign({}, q, { props: Object.assign({}, q.props) }));
const solid = (x, y) => ({ id: 1, x, y, rot: 0, flipX: false, flipY: false, props: {} });
// the run on its own: what plays, our floor and ceilings; `up` = how far it is moved up
function bare(L, up = 0) { const objects = clone(L.objects.filter(q => PLAYS.test(kind(q)))); for (const q of objects) for (const k of ["21", "22", "24", "25", "41", "43", "57"]) delete q.props[k];
  for (let c = -20; c < 900; c++) objects.push(Object.assign(solid(c * 30 + 15, -15), { floor: true })); for (const [a, b] of ROOFS) for (let c = a; c <= b; c++) objects.push(Object.assign(solid(c * 30 + 15, 315), { roof: true }));
  for (const q of objects) q.y += up; return objects; }
// the original song is one of GD's own (no custom id): a made-up id names our private copy of it (local/songs/, the private viewer)
const SONG = 990001;
const isSlab = q => { const h = (GD.objInfo(q.id) || {}).hit; return kind(q) === "solid" && h && h.h < 20; };
const spawn = () => ({ id: 3801, x: 15, y: LIFT + 15, rot: 0, flipX: false, flipY: false, props: { 155: "1", 57: String(SPAWN), 135: "1" } });
const zoom = () => ({ id: 1913, x: -2, y: LIFT, rot: 0, flipX: false, flipY: false, props: { 371: String(ZOOM), 10: "0" } });
function build(o = {}) { const PL = require("./xmas/places.js"), L = C.official(1), src = JSON.parse(fs.readFileSync(path.join(R0, "knowledge/mains/routes.json"), "utf8")).levels[0].events;
  // the old level's colours were in the 1.9 way (kS29..37): today's list instead, which the places fill
  const head = "kS38,1_28_2_44_3_104_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1|," + L.header.replace(/kS\d+,[^,]*,/g, "");
  const flat = { header: head, objects: bare(L) }, ev0 = src; let plan = PL.PLAN.filter(q => !o.only || o.only.includes(q.id)); if (o.to) plan = plan.filter(q => q.t0 < o.to);
  const at = LD.atTimes(GD, flat, ev0, plan.map(q => q.t0)), pits = new Set();
  // the floor under a pit is a bed: it is there so that GD's ground is never met, and no look draws it as a structure
  const filled = new Set(L.objects.filter(q => kind(q) === "hazard" && q.id === 9 && q.y < 30).map(q => Math.floor(q.x / 30))); for (const c of filled) pits.add(c);
  const r = KIT.dress(flat, Object.assign({ GD, events: ev0, sections: plan.map((q, i) => ({ x0: Math.round(at[i].x0 / 30) * 30, look: PL.PLACES[q.id], palette: 0, seed: q.seed || 7 + i, zoom: ZOOM })), floor: true, thin: isSlab, bed: q => q.floor && pits.has(Math.floor(q.x / 30)), roof: q => q.roof }, LD.beatsOf({ grid: GRID, offset: 0 }, 100)));
  const objects = flat.objects.concat(r.objects); for (const q of objects) { q.y += LIFT; delete q.floor; delete q.roof; } objects.push(spawn(), zoom());
  const level = { header: r.header + ",kA36," + SPAWN, objects }, events = src.map(e => e.tick > 12702 ? Object.assign({}, e, { tick: e.tick - 1 }) : Object.assign({}, e)), notes = r.notes.slice();
  const run = GD.run(GD.makeWorld(level.objects, level.header), events), p = run.path, X = t => p[Math.min(p.length - 1, Math.round(t * TPS))].x, SIG = require("./signature.js"), tEnd = (p.length - 1) / TPS;
  const s = { col: 0, floorY: 0, endX: X(tEnd), xOfT: X, tOfX: x => { let i = p.findIndex(q => q.x >= x); return (i < 0 ? p.length - 1 : i) / TPS; }, secs: 1.8, scale: 0.7, dx: -70, cam: LIFT + 262 - 160, top: 110 };
  if (!o.to && !o.only) { level.header = SIG.header(level.header, s); level.objects.push(...SIG.overlay(s)); }
  notes.push(...LD.finish(level)); return { level, events, notes, done: run.done, why: run.why, secs: tEnd }; }
module.exports = { build, bare, LIFT, ROOFS, isSlab };
if (require.main === module) { const a = process.argv.slice(2), g = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; }, t = Date.now();
  const out = path.resolve(g("--out") || path.join(R0, "local/xmas/gdlm_xmas.gdlvl")), b = build({ to: +g("--to") || 0, only: g("--only") && g("--only").split(",") });
  fs.mkdirSync(path.dirname(out), { recursive: true }); let rec = GD.newRecord("GDLM Xmas", "Made by evgiz0r"); rec = GD.setField(rec, "k2", "s", "GDLM Xmas") || rec; rec = GD.setField(rec, "k45", "i", String(SONG)) || rec;
  io.writeGdlvl(out, rec, b.level); fs.writeFileSync(out + ".route.json", JSON.stringify({ events: b.events })); for (const n of b.notes) console.log("  " + n);
  console.log((b.done ? "clears" : "DIES " + JSON.stringify(b.why)) + " " + b.secs.toFixed(2) + " s, " + b.level.objects.length + " objects, " + ((Date.now() - t) / 1000).toFixed(1) + " s -> " + path.relative(R0, out)); if (!b.done) process.exitCode = 1; }
