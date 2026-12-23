#!/usr/bin/env node
// node tools/rideover.js <spec.json> --route r.json [--write] [--secs 1]   -- can a careless player get on top of the picture and ride there?
//
// The full Hellgate, 2026-12-23 (tools/awkward.js in the gaps round): a ball that holds at 61.2 s falls up through a stretch with no roof
// and rolls along the band's invisible ceiling for 5 s, past six clicks; a spider at 129.5 s for 6.4 s, past ten. Evgeni: "There are places
// where there is gameplay, but I mean, I don't need to do it". From every input of the route, in every mode (flying ones since GDLM 130: a
// wave held through its gate rose through a hole one column wide in the roof and lived 11 s past 18 clicks) the button is held,
// let go, or tapped slowly; a run that lives --secs with a structure BETWEEN it and the route is over (or under) the picture. The way in is
// the opening in the roof (floor) it went through: that opening gets blocks, level with the roof beside it, a row lower than which nothing
// changes for the route. A closing is kept only while the route clears the whole level and that careless run ends sooner.
// Module: find(GD, L, {secs}) -> [{t, how, lives, from, side}], close(L, {secs, log}) -> {add, left}. Test: node tests/rideover.js.
"use strict";
const { GD } = require("./io.js"), WR = require("./winrun.js");
const MODES = new Set(["ball", "spider", "cube", "robot", "wave", "ship", "swing", "ufo"]), HOWS = ["hold", "let", "slow"], AHEAD = 7, NEAR = 300;   // a roof 10+ blocks off is another structure
const FULL = q => { const d = GD.objInfo(q.id, q); return d && (d.kind === "solid" || d.kind === "slope") && !(q.props && q.props[121] === "1"); };
function grid(objs) { const m = new Map(); for (const q of objs) if (FULL(q)) { const c = Math.floor(q.x / 30), r = Math.floor(q.y / 30); (m.get(c) || m.set(c, new Set()).get(c)).add(r); } return m; }
const inputs = (ev, T, how) => { const e = ev.filter(x => x.tick < T), down = e.length > 0 && e[e.length - 1].type === "press"; if (how === "hold") { if (!down) e.push({ type: "press", tick: T }); return e; }
  if (down) e.push({ type: "release", tick: T }); if (how === "slow") for (let k = T + 30; k < T + AHEAD * 240; k += 96) e.push({ type: "press", tick: k }, { type: "release", tick: k + 8 }); return e; };
// how long a careless run is over (under) the picture: a structure between it and the route's height, and nothing beyond it. row = the outer
// row it got past, entry = the column where it crossed that row; null = it never got out
function ride(L, S, yAt, T, how) { const tr = []; let over = 0, out = null;
  const s = WR.resume(GD, L.w, { run: L.run }, inputs(L.ev, T, how), Math.max(1, T - 2), p => {
    if (p.tick > T && p.tick % 6 === 0) { const c = Math.floor(p.x / 30), y = yAt.get(c), col = S.get(c); tr.push([c, p.y]);
      if (y != null && col) { let under = null, above = null, beyondUp = false, beyondDown = false;
        for (const r of col) { const m = r * 30 + 15; if (m > p.y + 14 && m < p.y + NEAR) beyondUp = true; if (m < p.y - 14 && m > p.y - NEAR) beyondDown = true; if (m > y + 14 && m < p.y - 14) under = Math.max(under ?? -1e9, r); if (m < y - 14 && m > p.y + 14) above = Math.min(above ?? 1e9, r); }
        const hit = under != null && !beyondUp ? 1 : above != null && !beyondDown ? -1 : 0; if (hit) { over++; const r = hit > 0 ? under : above; if (!out) out = { side: hit, row: r, i: tr.length - 1 }; else if (hit === out.side && over < 60) out.row = hit > 0 ? Math.max(out.row, r) : Math.min(out.row, r); } } }
    return p.tick > T + AHEAD * 240; });
  if (!out) return null; let i = out.i; while (i > 0 && (out.side > 0 ? tr[i][1] > out.row * 30 : tr[i][1] < (out.row + 1) * 30)) i--;
  return { t: T / 240, how, lives: (s.tick - T) / 240, over: over / 40, entry: tr[Math.min(i + 1, out.i)][0], row: out.row, side: out.side }; }
function yMap(L) { const m = new Map(); for (const p of L.run.path) { const c = Math.floor(p.x / 30); if (!m.has(c)) m.set(c, p.y); } return m; }
function find(L, o = {}) { const S = grid(L.objs), yAt = yMap(L), out = [];
  const at = L.ev.map(e => e.tick), every = []; for (let t = 60; t < L.run.path.length; t += 60) every.push(t);
  const ticks = [...new Set(at.concat(every))].sort((x, y) => x - y); let quiet = null;   // each input, and every quarter of a second
  for (const tk of ticks) { const p = L.run.path[tk]; if (!p || !MODES.has(p.mode) || o.from && p.x < o.from * 30 || o.to && p.x > o.to * 30) continue;
    const down = L.ev.filter(e => e.tick < tk).pop(), up = !down || down.type === "release", key = down ? down.tick : -1;
    for (const how of HOWS) { if (how === "let" && up) { if (quiet === key) continue; quiet = key; }   // nothing pressed: the same run as a moment ago
      const q = ride(L, S, yAt, tk, how); if (q && q.over >= (o.secs || 1)) out.push(q); } }
  return out; }
// the opening it went through: the columns round the entry with nothing in the outer row (one row of slack), between two that have something
function opening(L, q) { const S = grid(L.objs), reach = new Map(), up = q.side > 0; const waveAt = new Set(L.run.path.filter(p => p.mode === "wave").map(p => Math.floor(p.x / 30))); for (const p of L.run.path) for (const c of [Math.floor((p.x - 16) / 30), Math.floor((p.x + 16) / 30)]) { const v = reach.get(c); reach.set(c, v == null ? p.y : up ? Math.max(v, p.y) : Math.min(v, p.y)); }
  const has = c => { const col = S.get(c); return !!col && (col.has(q.row) || col.has(q.row + (up ? -1 : 1)) || col.has(q.row + (up ? 1 : -1))); };
  let b = q.entry; for (const d of [0, 1, -1, 2, -2, 3, -3]) if (!has(q.entry + d)) { b = q.entry + d; break; } if (has(b)) return null;
  let a = b, z = b; while (b - a < 24 && !has(a - 1)) a--; while (z - b < 24 && !has(z + 1)) z++; if (!has(a - 1) || !has(z + 1)) return null;
  const add = []; for (let c = a; c <= z; c++) { let r = q.row; const y = reach.get(c); if (y != null) while (up ? r * 30 < y + 21 : (r + 1) * 30 > y - 21) r += up ? 1 : -1; add.push(["block", c, r, {}]);
    const n = r + (up ? -1 : 1); if (n >= 0 && (y == null || (up ? n * 30 > y + 75 : (n + 1) * 30 < y - 75))) add.push(["block", c, n, {}]);
    // a wave held into a bare roof dies on it: D tiles along the new face, so the closed way is not a trap right after its gate (GDLM 130, 2026-12-23)
    if (waveAt.has(c)) { const f = add.filter(e => e[0] === "block" && e[1] === c).reduce((m, e) => up ? Math.min(m, e[2]) : Math.max(m, e[2]), r) + (up ? -1 : 1); if (f >= 0) add.push([1755, c, f, { props: { 129: "3" } }]); } }   // two rows thick where the flight leaves room
  return { a, z, row: q.row, add }; }
function close(L, o = {}) { const M = require("./make.js"), done = new Set(), add = []; let left = [], guard = 0;
  while (guard++ < 40) { left = find(L, o); const q = left.filter(x => !done.has(x.entry + x.how)).sort((x, y) => y.over - x.over)[0]; if (!q) break; done.add(q.entry + q.how);
    const op = opening(L, q); if (!op || !op.add.length) { if (o.log) o.log(`${q.t.toFixed(2)} s, ${q.how}: rides ${q.over.toFixed(1)} s ${q.side > 0 ? "over" : "under"} the picture from column ${q.entry}: no opening between two roofs to close`); continue; }
    const objs = L.objs.concat(op.add.map(e => M.toObj(e))), w = GD.makeWorld(objs, L.header), run = GD.run(w, L.ev), N = Object.assign({}, L, { objs, w, run }), ok = run.done && !run.dead;
    const now = ok && ride(N, grid(objs), yMap(N), Math.round(q.t * 240), q.how), better = ok && (!now || now.over < q.over * 0.5);
    if (o.log) o.log(`${q.t.toFixed(2)} s, ${q.how}: rides ${q.over.toFixed(1)} s ${q.side > 0 ? "over" : "under"} the picture; columns ${op.a}-${op.z}, row ${op.row}: ${better ? "closed" : ok ? "no help, left" : "the route dies, left"}`);
    if (better) { add.push(...op.add); L = N; } }
  return { add, left, L }; }
// a new block against a slope's low side leaves a thin black wedge of air (holes.js cracks: GDLM 130's roof at 34 s): that slope becomes a block, in
// place, with a D tile on its face where a wave flies; kept only while the route clears. Changes spec.objects -> how many
function square(L, spec) { const H = require("./holes.js"), M = require("./make.js"), waveAt = new Set(L.run.path.filter(p => p.mode === "wave").map(p => Math.floor(p.x / 30))); let n = 0;
  for (const k of H.cracks({ objects: L.objs })) { const i = spec.objects.findIndex(e => Array.isArray(e) && e[0] === "slope" && e[1] === k.block && e[2] === k.row); if (i < 0) continue;
    const face = k.row + ((spec.objects[i][3] || {}).flipY ? -1 : 1), tile = waveAt.has(k.block) ? [[1755, k.block, face, { props: { 129: "3" } }]] : [], neu = [["block", k.block, k.row], ...tile];
    const objs = L.objs.filter(q => !(Math.floor(q.x / 30) === k.block && Math.floor(q.y / 30) === k.row && (GD.objInfo(q.id, q) || {}).kind === "slope")).concat(neu.map(e => M.toObj(e))), w = GD.makeWorld(objs, L.header), run = GD.run(w, L.ev);
    if (!run.done || run.dead) continue; spec.objects.splice(i, 1, ...neu); L = Object.assign({}, L, { objs, w, run }); n++; }
  return n; }
module.exports = { find, close, opening, square };
if (require.main === module) { require("./heavy.js").claim(); const fs = require("fs"), a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0] || !arg("--route")) { console.log("usage: node tools/rideover.js <spec.json> --route r.json [--write] [--secs 1]"); process.exit(2); }
  const L = require("./swapsection.js").load(a[0], arg("--route")); if (!L.run.done) { console.log("!! the route does not clear"); process.exit(1); }
  const q = close(L, { secs: +arg("--secs") || 1, log: s => console.log(s) }); console.log(`${q.add.length} blocks close ways over the picture, ${q.left.length} careless run(s) still ride there${a.includes("--write") ? "" : " (not written)"}`);
  if (a.includes("--write")) { if (q.add.length) L.spec.objects.push("// rideover: openings a careless player got out through", ...q.add); const n = square(q.L, L.spec);
    if (n) console.log(`${n} slope(s) beside a block made square`); if (q.add.length || n) fs.writeFileSync(a[0], JSON.stringify(L.spec)); } }
