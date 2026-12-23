#!/usr/bin/env node
// node tools/camplan.js <spec.json> --route r.json [--write] [--wide 0.02]      the camera of a whole level, planned from its route
// node tools/camplan.js <spec.json> --route r.json --edges [--write]            the camera it has, with the player kept off the screen's edge
//
// Evgeni 2026-12-23: "we are also zoomed too much all the time. We can use more of the screen", "just playing in the same zoomed in a bit
// all the time", "a lot of times we don't see where we need to dash ... if our next platform is somewhere off screen, it's annoying".
//
//   per part    one zoom by the part's speed (faster = wider), never the neighbour's, set just before its mode portal so GD sizes a
//               flying / ball / spider band for it (lib/physics.js offsetBand); flying pieces keep the zoom they were built with
//   inside      the picture breathes with the song: at the song's moments (spec.moments) it opens a little and settles again; a
//               boom punches in for a blink. Never while a "see it" window is on
//   see it      every landing or dash end that is not in the picture when the player decides (tools/awkward.js unseen) gets a wider
//               zoom, and a camera offset toward the target if that is not enough, on 0.9 s before the click and off after the landing
//
//   edges       where the route comes within EDGE units of the picture's top or bottom, the view goes there ahead of the player and back
//               after (an offset that moves a flying band is kept only when the route still clears): the full Hellgate's wave dipped to the
//               very edge of the screen at 104.7 s, seen once our view followed GD's own (camera_gd.md "Zoomed bands", 2026-12-23)
//
// The plan replaces every zoom (1913) and camera offset (1916) in the spec's objects; make.js, with spec.camera on, drops the ones moments and
// effects bring (they would snap back to zoom 1). --write only when the route still clears. Test: node tests/handtools.js.
"use strict";
const fs = require("fs");
const { GD } = require("./io.js"), SW = require("./swapsection.js"), A = require("./awkward.js"), M = require("./make.js");
const TPS = 240, B = 30, FLY = new Set(["ship", "ufo", "wave", "swing"]), GROUND = new Set(["cube", "robot"]);
const BY_SPEED = [0.88, 0.86, 0.8, 0.76, 0.74], WIDEST = 0.68, SEE_LEAD = 0.9;
const isCam = r => Array.isArray(r) && (r[0] === 1913 || r[0] === 1916) && !((r[3] || {}).props || {})[11];

function partsOf(path, end) { const out = []; let cur = null;
  for (let k = 0; k < end; k++) { const s = path[k]; if (!cur || cur.mode !== s.mode) out.push(cur = { mode: s.mode, a: k, b: k, sp: {} }); cur.b = k; cur.sp[s.sp] = (cur.sp[s.sp] || 0) + 1; }
  for (const p of out) p.speed = +Object.keys(p.sp).sort((x, y) => p.sp[y] - p.sp[x])[0]; return out; }

// the plan as a list of keys [{t, z, secs, dy, dx, ease}] -> spec rows
function rowsOf(keys, path) { const rows = [], X = t => path[Math.max(0, Math.min(path.length - 1, Math.round(t * TPS)))].x;
  for (const k of keys) { const x = k.x != null ? k.x : X(k.t), c = Math.floor(x / B), dx = +(x - c * B - B / 2).toFixed(2), P = { 10: String(k.secs), 30: String(k.ease || 2) };
    rows.push([1913, c, 0, { dx, props: Object.assign({}, P, { 371: String(+k.z.toFixed(3)) }) }], [1916, c, 1, { dx, props: Object.assign({}, P, { 28: String(+(k.ox || 0).toFixed(1)), 29: String(+(k.oy || 0).toFixed(1)), 85: "2" }) }]); }
  return rows; }

function plan(S, L, o = {}) {
  const path = L.path, end = L.end, parts = partsOf(path, end), old = S.spec.objects.filter(r => Array.isArray(r) && r[0] === 1913).map(r => ({ x: r[1] * B + 15 + ((r[3] || {}).dx || 0), z: +((r[3] || {}).props || {})[371] || 1 }));
  let prev = 1; parts.forEach((p, i) => { const x = path[p.a].x, own = FLY.has(p.mode) && old.find(q => q.x > x - 90 && q.x < x + 30 && q.z < 1);
    let z = own ? own.z : (BY_SPEED[p.speed] || 0.84) - (o.wide || 0) + (i % 2 ? 0.02 : -0.02) - (own ? 0 : (o.band || {})[i] || 0); if (!own && Math.abs(z - prev) < 0.03) z += z < 0.8 ? 0.04 : -0.05; p.z = prev = +z.toFixed(3); p.z0 = !GROUND.has(p.mode) && o.late && o.late.has(i) ? 1 : p.z; });
  const keys = [];
  parts.forEach((p, i) => { const x = path[p.a].x; keys.push(i ? { t: p.a / TPS, x: Math.max(1, x - 32), z: p.z0, secs: 0.4, base: 1 } : { t: 0, x: 1, z: p.z, secs: 0, base: 1 });
    if (p.z0 !== p.z) keys.push({ t: p.a / TPS + 0.12, z: p.z, oy: 0, secs: 0.6, base: 1 }); });   // the band as it was built, then the wider picture
  // where the picture may move inside a part, and by how much
  const see = o.see || [], busy = (a, b) => see.some(w => w.a < b && w.b > a) || parts.some(p => p.a / TPS > a && p.a / TPS < b);
  const at = t => parts.find(p => t * TPS >= p.a && t * TPS <= p.b) || parts[parts.length - 1];
  const offOf = () => 0;   // no centring offset for the breaths: GD's flying / ball / spider band rides with a camera offset (offsetBand)
  const beats = (S.spec.moments || []).map(m => ({ t: m.t, boom: !!m.boom, size: m.size || 1 })).sort((a, b) => a.t - b.t); let last = -9;
  const extra = []; for (const p of parts) { const a = p.a / TPS, b = p.b / TPS; for (let t = a + 2.6; t < b - 1.6; t += 3.31) if (!beats.some(m => Math.abs(m.t - t) < 1.7)) extra.push({ t: GD.SYNC && o.beat ? o.beat(t) : t, size: 0.7 }); }
  for (const m of beats.concat(extra).sort((a, b) => a.t - b.t)) { const p = at(m.t); if (m.t - last < 1.5 || busy(m.t - 0.2, m.t + 1.5)) continue; last = m.t;
    if (m.boom) { const z = p.z * 1.07; keys.push({ t: m.t, z, oy: offOf(p, z), secs: 0.04, ease: 0 }, { t: m.t + 0.1, z: p.z, oy: offOf(p, p.z), secs: 0.6, ease: 9 }); }
    else { const z = p.z * (1 - 0.06 * Math.min(1.3, m.size)); keys.push({ t: m.t, z, oy: offOf(p, z), secs: 0.5, ease: 12 }, { t: m.t + 0.85, z: p.z, oy: offOf(p, p.z), secs: 0.6, ease: 13 }); } }
  // see it: on, then back
  for (const w of see) { const p = at((w.a + w.b) / 2), z = Math.min(p.z, w.z); keys.push({ t: w.a, z, oy: offOf(p, z) + (w.oy || 0), ox: w.ox || 0, secs: 0.45, ease: 13 }, { t: w.b, z: at(w.b).z, oy: offOf(at(w.b), at(w.b).z), ox: 0, secs: 0.6, ease: 13 }); }
  return { keys: keys.sort((a, b) => a.t - b.t), parts };
}

function level(S, L, keys) { const add = rowsOf(keys, L.path).map(r => [].concat(M.toObj(r))[0]), objs = S.objs.filter(q => q.id !== 1913 && q.id !== 1916).concat(add);
  const L2 = A.fromLevel(GD, { objects: objs, header: S.header }, S.ev, { name: "camplan" }); return L2; }

// a zoom also sizes a ball's / spider's band: too close a zoom puts the band's invisible roof under the real ceiling, and he holds on to
// nothing (the full Hellgate's spider, 10 units under its ceiling, 2026-12-23). Such a part is opened until he reaches the real one.
function solve(S, o = {}) {
  let r = plain(S, o); const band = {}, seen = new Set();
  for (let n = 0; r && n < 8; n++) { const bad = roofs(r); if (!bad.length) break;
    const w = [...new Set(bad.map(q => r.parts.findIndex(p => q.i0 >= p.a && q.i0 <= p.b)))].filter(i => i >= 0 && !FLY.has(r.parts[i].mode) && !seen.has(i) && r.parts[i].z > WIDEST + 0.03); if (!w.length) break;
    for (const i of w) band[i] = (band[i] || 0) + 0.03; const q = plain(S, Object.assign({}, o, { band: Object.assign({}, band) }));
    if (!q || q.n > r.n) { for (const i of w) { band[i] -= 0.03; seen.add(i); } continue; } r = q; }
  if (r) r.roofs = roofs(r); return r;
}
const roofs = r => require("./bandride.js").rides(GD.makeWorld(r.L.level.objects, r.L.level.header), r.L.path).filter(q => q.e === "band roof" && q.i1 - q.i0 > 24);
function plain(S, o = {}) {
  const L0 = A.fromLevel(GD, { objects: S.objs, header: S.header }, S.ev, { name: "camplan" }); let see = [], best = null; const late = new Set(); o = Object.assign({}, o, { late });
  // a part whose route rides the band's own floor or roof keeps the band it was built with: found by where the wide one kills
  for (let n = 0; n < 40; n++) { const { keys, parts } = plan(S, L0, Object.assign({}, o, { see })), L = level(S, L0, keys); if (L.clears) break;
    const k = L.path.length - 1; let i = parts.findIndex(p => k >= p.a && k <= p.b); while (i >= 0 && (GROUND.has(parts[i].mode) || late.has(i))) i--; if (o.say) o.say(`dies at block ${(L.path[k].x / B).toFixed(1)}: part ${i} keeps its band`); if (i < 0) return null; late.add(i); }
  for (let round = 0; round < (o.rounds || 5); round++) { const { keys, parts } = plan(S, L0, Object.assign({}, o, { see })), L = level(S, L0, keys), F = L.clears ? A.find(L, { only: ["unseen"] }) : null;
    if (o.say) o.say(`round ${round + 1}: ${keys.length} camera keys, ${see.length} see-it windows, ${F ? F.length + " landings unseen" : "THE ROUTE DIES at block " + (L.path[L.path.length - 1].x / B).toFixed(1)}`);
    if (F && (!best || F.length < best.n)) best = { n: F.length, keys, parts, left: F, L }; if (!F || !F.length) break;
    const V = require("./sceneview.js").prepare("camplan", { events: L.ev, R: { level: L.level, name: "camplan" } });
    for (const f of F) { const t = f.t; let k = Math.round(t * TPS) + 4, was = L.path[k].grounded, dash = L.path[k].dashing; for (; k < L.end; k++) { const s = L.path[k]; if ((s.grounded && !was) || (dash && !s.dashing)) break; was = s.grounded; dash = s.dashing; }
      const q = L.path[k], w = { a: Math.max(0.05, t - SEE_LEAD), b: Math.min(L.end / TPS, k / TPS + 0.15) }, had = see.find(v => v.a < w.b && v.b > w.a), s = had || Object.assign(w, { z: 1, oy: 0, ox: 0 }); if (!had) see.push(s); else { s.a = Math.min(s.a, w.a); s.b = Math.max(s.b, w.b); }
      s.z = Math.max(WIDEST, Math.min(s.z, 0.8) - 0.05); const ts = Math.max(0, Math.min(t - 0.2, k / TPS - 0.5)), v = V.view(ts, V.state(ts)), up = q.y + 40 - v.y1, dn = v.y0 - (q.y - 40); if (up > 0) s.oy += Math.min(90, up); else if (dn > 0) s.oy -= Math.min(90, dn); } }
  return best;
}
// a planned camera is the only one: what the effects add to it (a zoom punch, a breath) would fight it. -> how many went
function onlyPlan(level, spec) { const mine = new Set((spec.objects || []).filter(isCam).flatMap(r => { const x = Math.round(r[1] * 30 + 15 + ((r[3] || {}).dx || 0)); return [-1, 0, 1].map(d => r[0] + ":" + (x + d)); })), n = level.objects.length;
  level.objects = level.objects.filter(o => !((o.id === 1913 || o.id === 1916) && String((o.props || {})[11]) !== "1" && !mine.has(o.id + ":" + Math.round(o.x)))); return n - level.objects.length; }
// THE PLAYER OFF THE SCREEN'S EDGE. near(): the stretches where he is within `edge` units of the picture's top or bottom -> [{a, b (s), side, m}]
const EDGE = 38, ROOM = 75;
function near(L, edge = EDGE) { const V = require("./sceneview.js").prepare("camplan", { events: L.ev, R: { level: L.level, name: "camplan" } }), out = []; let c = null;
  for (let k = 0; k < L.end; k += 6) { const v = V.view(k / TPS, V.state(k / TPS)), y = GD.worldXY(L.path[k])[1], lo = y - v.y0, hi = v.y1 - y, m = Math.min(lo, hi), side = lo < hi ? -1 : 1;
    if (m >= edge) continue; if (!c || c.side !== side || k / TPS - c.b > 0.6) out.push(c = { a: k / TPS, b: 0, side, m }); c.b = k / TPS; c.m = Math.min(c.m, m); }
  return { out, V }; }
// edges(): spec rows with an offset round each of them, tried one at a time -> {rows, fixed, left}
function edges(S, o = {}) {
  const at = r => r[1] * B + 15 + ((r[3] || {}).dx || 0), oy = r => +r[3].props[29] || 0;
  let rows = S.spec.objects.filter(isCam).map(r => JSON.parse(JSON.stringify(r)));
  const tryRows = q => { const objs = S.objs.filter(p => p.id !== 1913 && p.id !== 1916).concat(q.map(r => [].concat(M.toObj(r))[0])); return A.fromLevel(GD, { objects: objs, header: S.header }, S.ev, { name: "camplan" }); };
  let L = tryRows(rows), now = near(L, o.edge).out; const fixed = [], left = [], done = new Set();
  for (let n = 0; n < 30; n++) { const f = now.find(q => !done.has(Math.round(q.a))); if (!f) break; done.add(Math.round(f.a)); let ok = false;
    for (const share of [1, 0.7, 0.45]) { const dy = f.side * (ROOM - f.m) * share, X = t => L.path[Math.max(0, Math.min(L.end - 1, Math.round(t * TPS)))].x, xa = X(f.a - 1), xb = X(f.b + 0.3), q = JSON.parse(JSON.stringify(rows));
      const was = x => { let v = 0, bx = -1e9; for (const r of rows) if (r[0] === 1916 && at(r) <= x && at(r) >= bx) { bx = at(r); v = oy(r); } return v; };
      const row = (x, y, secs) => { const c = Math.floor(x / B); return [1916, c, 1, { dx: +(x - c * B - B / 2).toFixed(2), props: { 10: String(secs), 28: "0", 29: String(+y.toFixed(1)), 30: "2", 85: "2" } }]; };
      for (const r of q) if (r[0] === 1916 && at(r) > xa && at(r) < xb) r[3].props[29] = String(+(oy(r) + dy).toFixed(1));   // a breath inside it keeps the view there
      q.push(row(xa, was(xa) + dy, 0.7), row(xb, was(xb), 0.7));
      const L2 = tryRows(q); if (!L2.clears || L2.end !== L.end) continue; const after = near(L2, o.edge).out, bad = z => z.reduce((s, k) => s + (EDGE + 10 - k.m) * (0.2 + k.b - k.a), 0);
      if (bad(after) >= bad(now)) continue; rows = q; L = L2; now = after; ok = true; fixed.push(Object.assign({ dy: +dy.toFixed(0) }, f)); break; }
    if (!ok) left.push(f); }
  return { rows, fixed, left: now };
}
module.exports = { near, edges, plan, rowsOf, solve, partsOf, isCam, onlyPlan };

if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, rt = arg("--route"); if (!a[0] || !rt) { console.log("usage: node tools/camplan.js <spec.json> --route r.json [--write]"); process.exit(1); }
  if (a.includes("--edges")) { const S = SW.load(a[0], rt), r = edges(S), say = f => `${f.a.toFixed(2)}-${f.b.toFixed(2)} s, ${f.m.toFixed(0)} units from the ${f.side < 0 ? "bottom" : "top"}`;
    for (const f of r.fixed) console.log(`moved ${f.dy}: ${say(f)}`); for (const f of r.left) console.log(`still near the edge: ${say(f)}`); if (!r.fixed.length && !r.left.length) console.log("the player is never near the screen's edge");
    if (a.includes("--write") && r.fixed.length) { const spec = JSON.parse(fs.readFileSync(a[0], "utf8")), i = spec.objects.findIndex(isCam); spec.objects = spec.objects.filter(q => !isCam(q)); spec.objects.splice(i < 0 ? spec.objects.length : i, 0, ...r.rows); spec.camera = true; require("./specjson.js").write(a[0], spec); console.log("written"); }
    process.exit(0); }
  const S = SW.load(a[0], rt), r = solve(S, { wide: +arg("--wide") || 0, say: s => console.log(s) }); if (!r) { console.log("no camera plan keeps the route"); process.exit(1); }
  console.log(r.parts.map(p => `${(p.a / TPS).toFixed(0)}s ${p.mode} ${p.z}`).join(" | ")); for (const f of r.left) console.log(`  still unseen ${f.t} s, block ${f.block}: ${f.text}`);
  for (const q of r.roofs) console.log(`  holds on to an invisible roof ${(q.i0 / TPS).toFixed(1)}-${(q.i1 / TPS).toFixed(1)} s (${q.mode}): needs a block over it`);
  if (a.includes("--write")) { const spec = JSON.parse(fs.readFileSync(a[0], "utf8")); spec.objects = spec.objects.filter(q => !isCam(q) && !/^\/\/ tools\/camplan/.test(q)); spec.objects.push("// tools/camplan.js: the camera, part by part", ...rowsOf(r.keys, r.L.path)); spec.camera = true; require("./specjson.js").write(a[0], spec); console.log("written"); }
}
