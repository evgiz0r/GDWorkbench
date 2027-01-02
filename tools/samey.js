#!/usr/bin/env node
// node tools/samey.js <level.gdlvl> [planned.json] [--json]      IS IT ALL THE SAME? how near the walls are, how big the structures, how alike the parts play, portals with a way past them
//
// Evgeni 2027-01-02 on the Hellgate (GDLM 143, round one): "way too open in most times, it should feel also sometimes claustrophobic", "these blocks across the whole level ... without
// any bigger structures", "the gameplay itself is pretty similar across all sections", "the swing and the ship ... you basically just fly in the middle", "we need to see that we cannot skip
// some of those portals after flying" -- and: "we want to patch the tools, not just local fixes". Nothing that judges a level measured any of these. Measured on the plan's own run:
//   gap      how far it is from wall to wall where he is (rows; what kills or carries him, straight over and under him)
//   parts    the run cut at its portals that change the mode; each part's own way of playing: gap, clicks a second, how even the clicks are, how far he goes up and down, what he presses
//   blocks   every ledge he lands on with what it is joined to: how tall and how long
//   gates    at every portal that changes the mode: the rows of the passage where nothing is drawn beside or over the portal (it cannot be passed by, tools/leastclicks.js says, but looks it)
// Notes (tools/judge.js takes them in for every level): "all open", "all one height", "small blocks", "plays alike", "flies the middle", "portal looks skippable".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const { GD } = require("./io.js"), O = require("../lib/objects.js"), TPS = 240, B = 30, MODE = { 12: "cube", 13: "ship", 47: "ball", 111: "ufo", 660: "wave", 745: "robot", 1331: "spider", 1933: "swing" }, AIR = new Set(["ship", "wave", "swing", "ufo"]);
// what they have to be (calibrated on round one of GDLM 143, which has to be caught, and on levels he liked; tests/samey.js)
const LIM = { open: 8.5, tight: 5.5, tightShare: 0.12, spread: 0.28, tall: 6, tallShare: 0.15, alike: 0.22, same: 0.1, alikeShare: 0.65, bare: 1.6, far: 20, amp: 0.34, travel: 1.2 };
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }, mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length), sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
function columns(items, W = 60) { const c = new Map(); for (const q of items) for (let k = Math.floor(q.x0 / W); k <= Math.floor(q.x1 / W); k++) { if (!c.has(k)) c.set(k, []); c.get(k).push(q); } return x => c.get(Math.floor(x / W)) || []; }
function measure(level, events) {
  const w = GD.playWorld(GD.makeWorld(level.objects, level.header)), path = GD.run(w, events).path, n = path.length, pr = events.filter(e => e.type === "press").map(e => e.tick);
  const hard = w.items.filter(q => q.kind === "solid" || q.kind === "hazard" || q.kind === "slope" || q.kind === "saw"), at = columns(hard);
  // from wall to wall, straight over and under him
  const gap = []; for (let t = 24; t < n; t += 24) { const p = path[t]; let lo = p.y - LIM.far * B, hi = p.y + LIM.far * B; for (const q of at(p.x)) { if (q.x0 > p.x || q.x1 < p.x) continue; if (q.y1 <= p.y + 4 && q.y1 > lo) lo = q.y1; if (q.y0 >= p.y - 4 && q.y0 < hi) hi = q.y0; } gap.push({ t, x: p.x, lo, hi, g: (hi - lo) / B, mode: p.mode, pos: (p.y - lo) / Math.max(1, hi - lo) }); }
  // the parts, each with its way of playing
  const cuts = [0]; for (let i = 1; i < n; i++) if (path[i].mode !== path[i - 1].mode) cuts.push(i); cuts.push(n - 1); const parts = [], orbs = w.items.filter(q => q.kind === "orb" || q.kind === "pad" || q.kind === "ring");
  const near = columns(orbs); for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i], s = (b - a) / TPS; if (s < 2.5) continue; const c = pr.filter(t => t >= a && t < b), gs = gap.filter(q => q.t >= a && q.t < b), ys = []; for (let t = a; t < b; t += 12) ys.push(path[t].y / B);
    const iv = c.slice(1).map((t, k) => (t - c[k]) / TPS), onOrb = c.filter(t => near(path[t].x).some(q => Math.abs((q.x0 + q.x1) / 2 - path[t].x) < 40 && Math.abs((q.y0 + q.y1) / 2 - path[t].y) < 45)).length; let turns = 0, dir = 0; for (let k = 4; k < ys.length; k++) { const d = ys[k] - ys[k - 4]; if (Math.abs(d) > 0.5 && Math.sign(d) !== dir) { dir = Math.sign(d); turns++; } }
    parts.push({ t0: a / TPS, t1: b / TPS, mode: path[a + 2].mode, gap: med(gs.map(q => q.g)), cps: c.length / s, even: iv.length > 2 ? sd(iv) / mean(iv) : 1, tall: Math.max(...ys) - Math.min(...ys), step: mean(ys.slice(1).map((y, k) => Math.abs(y - ys[k]))) * 20, orbs: c.length ? onOrb / c.length : 0, speed: (path[b].x - path[a].x) / s / B, turns: turns / s, amp: sd(gs.map(q => q.pos)) * 2 }); }
  // the structures he lands on: a solid with every solid it touches
  const solid = w.items.filter(q => q.kind === "solid"), sAt = columns(solid), of = new Map(), ends = new Map(), find = q => { while (of.has(q)) q = of.get(q); return q; };
  const seen = new Set(), blocks = []; for (let t = 2; t < n; t++) { const p = path[t]; if (!p.grounded || path[t - 1].grounded) continue; const h = p.mode === "spider" || p.mode === "ball" ? 15 : 15, foot = p.y - Math.sign(p.grav || 1) * h, on = sAt(p.x).find(q => q.x0 <= p.x + 15 && q.x1 >= p.x - 15 && Math.abs((p.grav > 0 ? q.y1 : q.y0) - foot) < 6); if (!on || seen.has(on)) continue;
    const all = [on], mine = new Set(all); for (let k = 0; k < all.length && k < 4000; k++) { const u = all[k]; for (const X of [u.x0, (u.x0 + u.x1) / 2, u.x1]) for (const q of sAt(X)) if (!mine.has(q) && q.x0 <= u.x1 + 2 && q.x1 >= u.x0 - 2 && q.y0 <= u.y1 + 2 && q.y1 >= u.y0 - 2) { mine.add(q); all.push(q); } } for (const q of all) seen.add(q);
    // how tall it is where he lands (not the whole joined mass: a wall that runs along the level would make every step of it tall)
    const col = all.filter(q => q.x0 < p.x + 20 && q.x1 > p.x - 20); blocks.push({ t: t / TPS, tall: (Math.max(...col.map(q => q.y1)) - Math.min(...col.map(q => q.y0))) / B, long: (Math.max(...all.map(q => q.x1)) - Math.min(...all.map(q => q.x0))) / B }); }
  // the portals: what is drawn of the passage beside them
  const shown = level.objects.filter(o => !(o.props && (o.props["135"] === "1")) && O.objInfo(o.id).kind !== "trigger").map(o => { const s = O.scaleOf(o), r = Math.max(...s) * 15, c = Math.abs(Math.cos((o.rot || 0) * Math.PI / 180)), v = Math.abs(Math.sin((o.rot || 0) * Math.PI / 180)), hw = 15 * (s[0] * c + s[1] * v), hh = 15 * (s[0] * v + s[1] * c); return { x0: o.x - hw, x1: o.x + hw, y0: o.y - hh, y1: o.y + hh, o }; }).filter(q => q.x1 - q.x0 < 700), sh = columns(shown), gates = [];
  for (const c of cuts.slice(1, -1)) { const g = w.items.find(q => MODE[q.o.id] === path[c].mode && q.x0 - 30 < path[c].x && q.x1 + 30 > path[c].x); if (!g) continue; const x = (g.x0 + g.x1) / 2, y = (g.y0 + g.y1) / 2, k = gap.reduce((b, q) => Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b, gap[0]); let bare = 0, run = 0; for (let yy = k.lo + 8; yy < k.hi; yy += 15) { const cov = yy > g.y0 && yy < g.y1 || [-24, 0, 24].some(d => sh(x + d).some(q => q.x0 <= x + d && q.x1 >= x + d && q.y0 <= yy && q.y1 >= yy && q.y1 - q.y0 < 400 && q.x1 - q.x0 < 200)); run = cov ? 0 : run + 0.5; bare = Math.max(bare, run); } gates.push({ t: c / TPS, mode: path[c].mode, bare, pass: k.g, y }); }
  return { secs: n / TPS, gap, parts, blocks, gates };
}
// how unlike two parts play (0 = the same): every trait by how much it usually differs
const dist = (a, b) => mean([Math.min(1, Math.abs(Math.log((a.gap + 1) / (b.gap + 1)))), Math.min(1, Math.abs(Math.log((a.cps + 0.3) / (b.cps + 0.3)))), Math.min(1, Math.abs(a.even - b.even) * 1.5), Math.min(1, Math.abs(Math.log((a.tall + 2) / (b.tall + 2)))), Math.min(1, Math.abs(a.orbs - b.orbs) * 1.5), Math.min(1, Math.abs(Math.log(a.speed / b.speed)) * 2), Math.min(1, Math.abs(Math.log((a.turns + 0.3) / (b.turns + 0.3))))]);
function notes(m) {
  const out = [], g = m.gap.map(q => q.g), open = med(g), tight = g.filter(v => v <= LIM.tight).length / Math.max(1, g.length), at = (t, kind, note) => out.push({ t, kind, note }), long = m.secs > 40;
  const spread = sd(g.map(v => Math.log(v + 1))); m.stats = { open: +open.toFixed(1), tight: +tight.toFixed(2), spread: +spread.toFixed(2) };
  if (long && (open > LIM.open && tight < LIM.tightShare * 2 || tight < LIM.tightShare)) at(0, "all open", `from wall to wall ${open.toFixed(1)} rows in the middle of the level's own range, ${Math.round(tight * 100)}% of it under ${LIM.tight}: nowhere close (want ${Math.round(LIM.tightShare * 100)}%+)`);
  if (long && spread < LIM.spread) at(0, "all one height", `the passage is nearly always equally high (spread ${spread.toFixed(2)}, want ${LIM.spread}+): tight pipes and wide halls in turn`);
  const big = m.blocks.filter(q => q.tall >= LIM.tall).length / Math.max(1, m.blocks.length); m.stats.big = +big.toFixed(2); m.stats.blocks = m.blocks.length;
  if (long && m.blocks.length > 12 && big < LIM.tallShare) at(0, "small blocks", `${Math.round(big * 100)}% of the ${m.blocks.length} structures he lands on are ${LIM.tall}+ rows tall, the middle one is ${med(m.blocks.map(q => q.tall)).toFixed(1)}: no bigger structures`);
  const pairs = []; for (let i = 0; i < m.parts.length; i++) for (let j = 0; j < i; j++) if (m.parts[i].mode === m.parts[j].mode) pairs.push({ a: m.parts[j], b: m.parts[i], d: dist(m.parts[i], m.parts[j]) });
  const like = pairs.filter(q => q.d < LIM.alike), hit = new Set(like.map(q => q.b)); m.stats.alike = +(like.length / Math.max(1, pairs.length)).toFixed(2); m.stats.unlike = +med(pairs.map(q => q.d)).toFixed(2);
  if (long && pairs.length > 5 && m.stats.alike > LIM.alikeShare) at(0, "plays alike", `${Math.round(m.stats.alike * 100)}% of the pairs of parts in one mode play alike (want under ${Math.round(LIM.alikeShare * 100)}%; levels he liked 0-62%)`);
  for (const b of hit) { const q = like.filter(u => u.b === b).sort((u, v) => u.d - v.d)[0]; if (q.d >= LIM.same) continue; at(b.t0, "plays alike", `this ${b.mode} plays like the one at ${q.a.t0.toFixed(0)} s (${q.d.toFixed(2)}, want ${LIM.same}+): gap ${q.a.gap.toFixed(0)} / ${b.gap.toFixed(0)} rows, ${q.a.cps.toFixed(1)} / ${b.cps.toFixed(1)} clicks a second`); }
  for (const p of m.parts) if (AIR.has(p.mode) && p.mode !== "wave" && p.amp < LIM.amp && p.gap > 6 && p.tall < p.gap * LIM.travel) at(p.t0, "flies the middle", `the ${p.mode} keeps to the middle of a passage ${p.gap.toFixed(0)} rows high (moves over ${Math.round(p.amp * 100)}% of it)`);
  for (const q of m.gates) if (q.bare > LIM.bare) at(q.t, "portal looks skippable", `${q.bare.toFixed(1)} rows of the passage beside the ${q.mode} portal are empty: looks as if he could fly past it`);
  return out.sort((a, b) => a.t - b.t);
}
const samey = (level, events) => { const m = measure(level, events), n = notes(m); return { ...m, notes: n }; };
module.exports = { samey, measure, notes, dist, LIM };
if (require.main === module) {
  const fs = require("fs"), a = process.argv.slice(2), file = a.find(q => /\.gdlvl$/.test(q)), plan = a.find(q => /\.json$/.test(q)) || file.replace(/\.gdlvl$/, ".planned.json"), { level } = require("./io.js").readGdlvl(file), r = samey(level, JSON.parse(fs.readFileSync(plan, "utf8")).events);
  if (a.includes("--json")) { console.log(JSON.stringify({ stats: r.stats, parts: r.parts, blocks: r.blocks, gates: r.gates, notes: r.notes })); process.exit(); }
  for (const p of r.parts) console.log(`${p.t0.toFixed(0).padStart(4)}-${p.t1.toFixed(0).padEnd(4)}${p.mode.padEnd(7)} gap ${p.gap.toFixed(1).padStart(4)}  clicks/s ${p.cps.toFixed(1)}  even ${p.even.toFixed(2)}  up and down ${p.tall.toFixed(0).padStart(2)} rows  of the passage ${Math.round(p.amp * 100)}%  orbs ${Math.round(p.orbs * 100)}%  turns/s ${p.turns.toFixed(1)}  speed ${p.speed.toFixed(0)}`);
  console.log(JSON.stringify(r.stats)); for (const q of r.notes) console.log(`${q.t.toFixed(1).padStart(6)} s  ${q.kind}: ${q.note}`); console.log(r.notes.length + " notes");
}
