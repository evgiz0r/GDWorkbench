#!/usr/bin/env node
// node tools/leastclicks.js <level.gdlvl> [planned.json] [--parts b0,b1,... (seconds)] [--part i/n] [--json]      HOW FEW CLICKS GET HIM THROUGH, and can a gate be passed by?
//
// Evgeni 2027-01-02 on the Hellgate (GDLM 143): "the ball does some void clicks that you don't need to do ... we need to see how we miss those, as we have a
// judge", "the swing and the ship ... you basically just fly in the middle and click a bit", "we need to see that we cannot skip some of those portals".
// The checks before this one left out ONE click at a time: of a ball that goes up and comes down again, each click is needed once the other is made, and the
// pair does nothing. So here everything he could do is played at once: from the plan's state at the start of a stretch, every 50 ms hold / let go / press,
// states that are the same kept once with the fewest clicks that lead there. Then: least = the fewest clicks with which he comes out alive in the
// right mode; void = the plan's clicks less that; room = how much of the height he may be at (median, rows of 30); past = a gate he lived past without it (and is behind it: one who missed a speed portal is only late).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const { GD } = require("./io.js"), TPS = 240, B = 30, STEP = 12;
const MODE = { 12: "cube", 13: "ship", 47: "ball", 111: "ufo", 660: "wave", 745: "robot", 1331: "spider", 1933: "swing" };
// the plan played once, its state remembered at the ticks asked
function states(w, events, ticks) { const at = new Map(), T = new Set(ticks), q = GD.startState(w); let j = 0, h = false; const last = Math.max(...ticks); for (;;) { if (T.has(q.tick)) at.set(q.tick, { s: GD.cloneState(q), h }); if (q.tick >= last || q.dead || q.done) break; let pr = false; while (j < events.length && events[j].tick === q.tick) { h = events[j].type === "press"; pr = h; j++; } GD.step(w, q, { press: pr, held: h }); } return at; }
// everything he can do from `from` (a state) for `n` steps. each(states, tick) sees what is alive after every step
function flood(w, from, held, till, o = {}) {
  const cap = o.cap || 900, inputs = o.inputs; let live = [{ s: GD.cloneState(from), h: held, n: 0, up: null }];
  while (live.length && live[0].s.tick < till) { const next = new Map();
    for (const a of live) for (const t of [0, 1]) { const s = GD.cloneState(a.s), h = t ? !a.h : a.h; let pr = t && h; for (let i = 0; i < STEP && !s.dead && !s.done; i++) { GD.step(w, s, { press: pr, held: h }); pr = false; } if (s.dead || s.done && s.tick < till - STEP) continue; if (s.done) s.tick = Math.max(s.tick, a.s.tick + STEP); const n = a.n + (t && (h || inputs) ? 1 : 0), fast = Math.max(-9, Math.min(9, s.vy || 0));
      const k = s.mode + (s.grav > 0 ? "+" : "-") + (h ? 1 : 0) + (s.mini ? "m" : "") + (s.grounded ? "g" : "") + (s.dashing ? "d" : "") + Math.round(s.y / 7) + "," + Math.round(fast * 1.4) + "," + Math.round(s.x / 40), was = next.get(k); if (!was || n < was.n) next.set(k, { s, h, n, up: { t: t && h ? a.s.tick : -1, up: a.up } }); }
    live = [...next.values()]; if (live.length > cap) { live.sort((p, q) => p.n - q.n || p.s.y - q.s.y); const few = live.slice(0, cap / 3 | 0), rest = live.slice(cap / 3 | 0), k = rest.length / (cap * 2 / 3); for (let i = 0; i < cap * 2 / 3; i++) few.push(rest[Math.floor(i * k)]); live = few; }
    if (o.each) o.each(live, live.length ? live[0].s.tick : 0); }
  return live;
}
const clicks = a => { const l = []; for (let u = a.up; u; u = u.up) if (u.t >= 0) l.push(u.t); return l.reverse(); };
// parts: [{ id, t0, t1 }] in ticks (none: a stretch between two gates that change the mode). gates: where one mode becomes another, from the plan's own run
function least(w, events, parts, o = {}) {
  const path = GD.run(w, events).path, pr = events.filter(e => e.type === "press").map(e => e.tick), cuts = []; for (let i = 1; i < path.length; i++) if (path[i].mode !== path[i - 1].mode) cuts.push(i);
  if (!parts) { const T = [1, ...cuts, path.length - 1]; parts = T.slice(1).map((t, i) => ({ id: i, t0: T[i], t1: t })).filter(q => q.t1 - q.t0 > 60); }
  if (o.part) parts = parts.filter((q, i) => i % o.part[1] === o.part[0]); const S = states(w, events, parts.map(q => Math.max(1, q.t0))), out = [];
  for (const q of parts) { const a = S.get(Math.max(1, q.t0)); if (!a) { out.push({ ...q, lost: true }); continue; } const t1 = Math.min(path.length - 2, q.t1 + 8), gate = cuts.find(c => Math.abs(c - q.t1) < 40), want = path[Math.min(path.length - 1, q.t1 + 4)].mode, was = path[Math.max(0, q.t1 - 6)].mode, mine = pr.filter(t => t >= q.t0 && t < q.t1), high = [];
    let end = null, past = null; const till = gate ? q.t1 + 150 : t1;
    flood(w, a.s, a.h, till, { ...o, each: (l, t) => { if (t <= t1) { const ys = l.map(z => z.s.y); high.push((Math.max(...ys) - Math.min(...ys)) / B); } if (!end && t >= t1) { const ok = l.filter(z => z.s.mode === want); end = ok.sort((u, v) => u.n - v.n)[0] || {}; } if (gate && !past && t >= q.t1 + 120) past = l.find(z => z.s.mode === was && was !== want && z.s.x > path[q.t1].x + 60) || null; } });
    high.sort((u, v) => u - v); out.push({ ...q, mode: path[q.t0 + 5].mode, clicks: mine.length, least: end && end.n != null ? end.n : null, void: end && end.n != null ? Math.max(0, mine.length - end.n) : 0, his: end && end.s ? clicks(end) : [], room: +(high[high.length >> 1] || 0).toFixed(1), past: past ? { y: Math.round(past.s.y), x: Math.round(past.s.x), clicks: clicks(past) } : null }); }
  return out;
}
// more clicks for nothing than a part may have: one always may (a click to turn round in the air), then a third of them; of a ball or spider, who can only turn, a fifth
const spare = q => Math.max(1, Math.floor(q.clicks * (["ball", "spider"].includes(q.mode) ? 0.2 : 0.34))), tooMany = q => !q.lost && q.void > spare(q);
// one generated piece on its own (tools/typebuild.js, every seed): { clicks, least, void, pen }; pen = what the clicks past the spare ones cost the seed (40 and 20 each: it must lose to a seed that asks for
// its clicks, never to one that dies or is tight)
function ofPiece(z, type) { const p = require("./layoutstats.js").playOf(z, type), w = GD.playWorld(GD.makeWorld(p.lv.objects, p.lv.header)), q = least(w, p.ev, null, { cap: 450 }).filter(r => !r.lost && r.mode === z.mode).sort((a, b) => b.clicks - a.clicks)[0]; if (!q || q.least == null) return null;
  return { clicks: q.clicks, least: q.least, void: q.void, pen: tooMany(q) ? 40 + 20 * (q.void - spare(q)) : 0 }; }
module.exports = { ofPiece, spare, tooMany, least, flood, states, clicks };
if (require.main === module) {
  const fs = require("fs"), a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, file = a.find(q => /\.gdlvl$/.test(q)), plan = a.find(q => /\.json$/.test(q)) || file.replace(/\.gdlvl$/, ".planned.json");
  const { level } = require("./io.js").readGdlvl(file), w = GD.playWorld(GD.makeWorld(level.objects, level.header)), ev = JSON.parse(fs.readFileSync(plan, "utf8")).events, cut = (arg("--parts") || "").split(",").filter(Boolean).map(t => Math.round(t * TPS));
  const r = least(w, ev, cut.length ? cut.slice(1).map((t, i) => ({ id: i, t0: cut[i], t1: t })) : null, { part: arg("--part") ? arg("--part").split("/").map(Number) : null }); if (a.includes("--json")) { console.log(JSON.stringify(r)); process.exit(); }
  for (const q of r) console.log(`${(q.t0 / TPS).toFixed(1).padStart(6)}-${(q.t1 / TPS).toFixed(1).padEnd(6)} ${String(q.mode).padEnd(7)} ${String(q.clicks).padStart(3)} clicks, ${q.least == null ? "?" : q.least} are enough${q.void ? " (" + q.void + " void)" : ""}, room ${q.room} rows${q.past ? `   !! FLIES PAST THE GATE at y ${q.past.y}` : ""}`);
  const n = r.reduce((s, q) => s + q.clicks, 0), v = r.reduce((s, q) => s + q.void, 0); console.log(`${n} clicks, ${v} void (${Math.round(100 * v / n)}%), ${r.filter(q => q.past).length} gates can be passed by`);
}
