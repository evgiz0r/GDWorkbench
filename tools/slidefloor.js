#!/usr/bin/env node
// node tools/slidefloor.js <spec.json> --route r.json [--write] [--min 24]     no play on GD's bare ground or a band's bare floor or roof
//
// Evgeni 2026-12-14: "i dont want those ground blocks anywhere"; 2027-01-02: "no point doing local fixes ... patch the tool". GDLM 141 slid 1.3 s on GD's ground
// through an empty room into its upside-down wave. The build's own floor pass (typebuild, tools/bandride.js) had looked at the route as the joins were mended, a
// flutter that stayed in the air; the route a person flies (lib/calmfly.js) lies down on the ground there. So here the flights are flown calmly first, then every
// stretch on a bare floor gets a real one: blocks (D tiles on them for a wave, which would die on a bare face), spikes in the way a row up, and a low roof
// over a wave's long slide, so that there is a reason to slide. The player is a row higher then: the input that ends the stretch moves with it, to the middle of
// what clears. Each stretch is kept only when the whole route clears. Run by tools/handround.js on every build. Module: fix(spec, L) -> {found, done, lines, clears},
// L = swapsection.js load(). Test: node tests/slidefloor.js.
"use strict";
const fs = require("fs"), { GD } = require("./io.js"), M = require("./make.js"), BR = require("./bandride.js");
const ROOF_TICKS = 60, GAP = 4, SHIFT = 30;   // a slide this long gets a roof, this many rows over its floor; ticks the next input may move
const cellOf = o => [Math.floor(o.x / 30), Math.floor(o.y / 30)], objsOf = rows => rows.filter(Array.isArray).flatMap(e => [].concat(M.toObj(e)));
const solid = o => { const k = (GD.objInfo(o.id, o) || {}).kind; return k === "solid" || k === "slope"; }, hazard = o => (GD.objInfo(o.id, o) || {}).kind === "hazard", MARK = new Set([211, 1755]);

function stretches(w, path, min) { return BR.rides(w, path).filter(s => (s.i1 - s.i0 + 1 >= min || !/^(ship|wave|swing|ufo)$/.test(s.mode))); }
// one stretch: the rows to put in and the cells to clear; `up` = the floor's row
function plan(s, P, roof) {
  const R = Math.floor(s.y / 30 + 0.01), wave = s.mode === "wave", k = wave ? (P[s.i0].mini ? 3 : 5) : P[s.i0].mini ? 9 : 15, top = (R + 1) * 30;   // (an edge between two rows, y 255: the row it cuts)
  if (s.e === "band roof") { let i = s.i0; while (i > 0 && P[i].y > s.y - k - 1 && P[i].mode === s.mode) i--; const c0 = Math.floor((P[i].x - 10) / 30), c1 = Math.floor((s.x1 + 12) / 30), add = [], clear = new Set();   // over the head: two rows of blocks on the line itself
    for (let c = c0; c <= c1; c++) { for (const r of [R, R + 1]) { add.push(["block", c, r]); clear.add(c + "," + r); } if (wave) { add.push([1755, c, R - 1, { props: { 129: "3" } }]); } } return { R: null, c0, c1, add, clear }; }
  let i = s.i0; while (i > 0 && P[i].y < top + k && P[i].mode === s.mode) i--; const c0 = Math.floor((P[i].x + (wave ? -20 : 15)) / 30), c1 = Math.floor((s.x1 + 20) / 30), add = [], clear = new Set();
  for (let c = c0; c <= c1; c++) { add.push(["block", c, R]); clear.add(c + "," + R); if (wave) add.push([1755, c, R + 1, { props: { 129: "3" } }]); }
  if (roof) { const a = c0 + 2, b = c1 - roof; if (b - a < 4) return null; const q = R + 1 + GAP;
    for (let c = a; c <= b; c++) { for (let r = q; r < q + 4; r++) { add.push(["block", c, r]); clear.add(c + "," + r); } add.push([1755, c, q - 1, { props: { 129: "3" } }]); }
    for (let j = 0; j < 4; j++) { add.push(["slope", b + 1 + j, q + j, { flipX: true, flipY: true }]); clear.add((b + 1 + j) + "," + (q + j)); for (let r = q + j + 1; r < q + 4; r++) { add.push(["block", b + 1 + j, r]); clear.add((b + 1 + j) + "," + r); } } }
  return { R, c0, c1, add, clear };
}
function rowsWith(rows, p) { const out = []; let moved = 0;
  for (const e of rows) { if (!Array.isArray(e) || e[0] === "pattern") { out.push(e); continue; } const o = [].concat(M.toObj(e)), hit = o.length && p.clear.has(cellOf(o[0]).join());
    if (!hit) { out.push(e); continue; } if (o.every(q => MARK.has(q.id) || solid(q))) continue;
    if (o.every(hazard)) { if (cellOf(o[0])[1] === p.R) { const n = e.slice(); n[2] = e[2] + 1; out.push(n); moved++; } continue; } out.push(e); }   // a spike on the old floor stands on the new one; a portal stays
  return out.concat(p.add); }
function fix(spec, L, o) {
  o = o || {}; const lines = [], out = { found: 0, done: 0, lines }, left = new Set(); let ev = L.ev.slice().sort((a, b) => a.tick - b.tick), w = L.w, P = GD.run(w, ev).path;
  // (mode changes where holding, letting go or a tap dies at once: no stretch may add one, tools/transitions.js, as tools/handround.js asks of every step)
  const grace = (w, e) => require("./transitions.js").routeChecks(GD, w, e, GD.run(w, e).path, { secs: 0.5 }).filter(q => q.fail).length, bad = o.grace === false ? null : grace(w, ev);
  for (let n = 0; n < 40; n++) {
    const s = stretches(w, P, o.min || 24).find(q => !left.has(Math.round(q.x0 / 30))); if (!s) break; out.found++; let got = null, why = "the route dies with a floor there";
    const say = t => lines.push(`${(s.i0 / 240).toFixed(2)}-${(s.i1 / 240).toFixed(2)} s, ${s.mode} on the ${s.e}, blocks ${Math.floor(s.x0 / 30)}-${Math.floor(s.x1 / 30)}: ${t}`);
    for (const roof of s.mode === "wave" && s.e !== "band roof" && s.i1 - s.i0 >= ROOF_TICKS ? [1, 2, 3, 4, 0] : [0]) { if (!roof && got) break; const p = plan(s, P, roof); if (!p) continue;
      const rows = rowsWith(spec.objects, p), objs = objsOf(rows), keepHidden = L.objs.length && o.objsOf ? o.objsOf(rows) : objs, w2 = GD.makeWorld(keepHidden, L.header);
      // the input that ends it: the first one from a little before its end on
      let k = ev.findIndex(e => e.tick >= s.i1 - 12); if (k < 0) k = ev.length; const ok = [];
      for (let d = -SHIFT; d <= SHIFT; d++) { const e2 = ev.map((e, i) => i === k ? { ...e, tick: e.tick + d } : e), e = e2[k]; if (e && ((k && e.tick <= e2[k - 1].tick) || (e2[k + 1] && e.tick >= e2[k + 1].tick))) { if (d) continue; } if (!e && d) continue; if (GD.run(w2, e2).done) ok.push(d); }
      if (!ok.length) continue; const runs = []; for (const d of ok) { const r = runs[runs.length - 1]; if (r && r[r.length - 1] === d - 1) r.push(d); else runs.push([d]); }
      const best = runs.sort((a, b) => b.length - a.length)[0], d = best[best.length >> 1]; if (got && best.length < got.n + 2) continue; if (bad != null && grace(w2, ev.map((e, i) => i === k ? { ...e, tick: e.tick + d } : e)) > bad) { why = "a mode change gets no grace with it"; continue; } got = { rows, w: w2, d, roof, n: best.length, ev: ev.map((e, i) => i === k ? { ...e, tick: e.tick + d } : e), objs: keepHidden }; }   // (the roof may end a few columns sooner when that gives the player more time to let go)
    if (!got) { left.add(Math.round(s.x0 / 30)); say("LEFT, " + why); continue; }
    spec.objects = got.rows; w = got.w; ev = got.ev; L.objs = got.objs; L.w = w; L.ev = ev; P = GD.run(w, ev).path; out.done++; left.add(Math.round(s.x0 / 30)); say(`a ${s.e === "band roof" ? "roof" : "floor"}${got.roof ? " and a low roof" : ""}, its last input ${got.d >= 0 ? "+" : ""}${got.d} ticks (${got.n} clear)`);
  }
  out.events = ev; out.clears = !!GD.run(L.w, ev).done; return out;
}
module.exports = { fix, stretches };

if (require.main === module) {
  require("./heavy.js").claim(); const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, rf = arg("--route");
  if (!a[0] || !rf) { console.log("usage: node tools/slidefloor.js <spec.json> --route r.json [--write]"); process.exit(1); }
  const L = require("./swapsection.js").load(a[0], rf), spec = JSON.parse(fs.readFileSync(a[0], "utf8")), HP = require("./handpolish.js"), R = JSON.parse(fs.readFileSync(rf, "utf8")), n0 = L.ev.length;
  const objs2 = rows => { const log = console.log; console.log = () => {}; try { return HP.playOf(M.build(JSON.parse(JSON.stringify({ ...spec, objects: rows })), a[0]).level); } finally { console.log = log; } };
  let c = a.includes("--nocalm") ? { ok: false } : require("./flycalm.js").calmIn(L.w, L.ev);
  // a calm flight that leaves a mode change without grace stays as it was there (the hand's round drops the whole step for one such change: GDLM 141, 2027-01-02)
  if (c.ok) { const TR = require("./transitions.js"), bad = ev => { const P = GD.run(L.w, ev).path; return TR.routeChecks(GD, L.w, ev, P, { secs: 0.5 }).filter(q => q.fail).map(q => P.findIndex(p => p.x >= q.x * 30)); }, b0 = bad(L.ev), b1 = bad(c.events), near = (t, l) => l.some(u => Math.abs(u - t) < 60), worse = b1.filter(t => !near(t, b0));
    if (b1.length > b0.length) { const c2 = require("./flycalm.js").calmIn(L.w, L.ev, { keep: worse }); c = c2.ok && bad(c2.events).length <= b0.length ? c2 : { ok: false }; console.log(`  ${worse.length} mode change(s) lost their grace flown calmly: ${c.ok ? "the flights there stay as they were" : "the route stays as it was"}`); } }
  if (c.ok) L.ev = c.events;
  const r = fix(spec, L, { objsOf: objs2, min: +arg("--min") || 24 }); for (const l of r.lines) console.log("  " + l);
  console.log(`${r.found} stretch(es) on a bare floor, ${r.done} given a real one; flown calmly, ${n0} -> ${r.events.length} inputs; ${r.clears ? "the route clears" : "THE ROUTE DIES"}`);
  if (a.includes("--write") && r.clears) { if (r.done) require("./specjson.js").write(a[0], spec); fs.writeFileSync(rf, JSON.stringify(Array.isArray(R) ? r.events : { ...R, events: r.events })); }
}
