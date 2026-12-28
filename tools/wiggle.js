#!/usr/bin/env node
"use strict";
// node tools/wiggle.js <n | c<id>> [--route f.json] [--back 400] [--n 8] [--amp 14] [--secs 60] [--any] [--out f.json]
//   A route that dies because an EARLIER press was a few ticks off: the last --n presses and releases before the death are moved against each other
//   (each by up to --amp ticks, many random tries, the best kept and moved on from), and from every better one new taps or turns are tried where it
//   dies. The beam (tools/beamroute.js) only adds presses, so in a tight wave zigzag it enters the last turn a few units low for ever: Sakupen
//   Circles, "STUCK" at 41 %, 2026-12-28. Writes the best route to --out (local/tmp/wiggle_<key>.json) as it goes; saves nothing else.
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), ROOT = path.join(__dirname, "..");
// toggles: [tick, down?] sorted; played on from state s0 (with the button held0)
function play(w, s0, held0, tog, maxT) {
  const s = GD.cloneState(s0); let h = held0, i = 0;
  while (!s.dead && !s.done && s.tick < maxT) { let pr = false; while (i < tog.length && tog[i][0] <= s.tick) { pr = tog[i][1] && !h; h = tog[i][1]; i++; } GD.step(w, s, { press: pr, held: h, spNow: i < tog.length && tog[i][0] === s.tick + 1 && tog[i][1] }); }
  return s;
}
const clean = t => { const o = []; let h = t.h0; for (const q of t.slice().sort((a, b) => a[0] - b[0])) { if (q[1] === h) continue; if (o.length && q[0] <= o[o.length - 1][0]) continue; o.push(q); h = q[1]; } return o; };
function wiggle(w, events, o = {}) {
  let ev = events.map(e => [e.tick, e.type === "press"]).sort((a, b) => a[0] - b[0]); const t0 = Date.now(), secs = o.secs || 60, amp = o.amp || 14, rnd = GD.wiggleRnd || Math.random;
  const bad = s => !o.any && s.path && GD.skipCheck(w, s.path, []);
  let r = GD.run(w, events), best = { x: GD.progressX(r.end), tick: r.end.tick, why: r.why }, from = best.x, rounds = 0;
  while ((Date.now() - t0) / 1000 < secs && !best.done) {
    const cut = Math.max(1, Math.min(best.tick - (o.back || 400) * (1 + rounds % 3), best.tick - 20)), base = ev.filter(q => q[0] < cut); rounds++;
    const s = GD.startState(w); let h = false, i = 0; while (s.tick < cut && !s.dead) { let pr = false; while (i < base.length && base[i][0] <= s.tick) { pr = base[i][1] && !h; h = base[i][1]; i++; } GD.step(w, s, { press: pr, held: h, spNow: i < base.length && base[i][0] === s.tick + 1 && base[i][1] }); }
    let cur = ev.filter(q => q[0] >= cut), pool = [{ t: cur, x: best.x }], got = false; const tE = Date.now() + Math.min(20, secs / 4) * 1000;
    while (Date.now() < tE) {
      const p = pool[Math.floor(rnd() ** 2 * pool.length)], t = p.t.map(q => q.slice()), k = t.length, last = Math.max(0, k - (o.n || 8)), a = Math.max(1, Math.round(amp * rnd() ** 2));
      const z = Math.floor(rnd() * 4), shift = () => Math.round((rnd() * 2 - 1) * a);
      if (z < 2 && k) for (let i = last; i < k; i++) if (rnd() < 0.5) t[i][0] += shift();
      if (z === 2 && k) { const i = last + Math.floor(rnd() * (k - last)), d = shift(); for (let j = i; j < k; j++) t[j][0] += d; }
      if (z === 3 || rnd() < 0.5) { const at = (p.tick || best.tick) - Math.floor(rnd() * 60) - 1, d = k ? !t[k - 1][1] : !h; if (at > cut) { t.push([at, d]); if (rnd() < 0.5) t.push([at + 2 + Math.floor(rnd() * 40), !d]); } }
      const c = clean(Object.assign(t, { h0: h })), e = play(w, s, h, c, best.tick + 4000), x = GD.progressX(e);
      if (e.done || x > pool[pool.length - 1].x || pool.length < 60) { if (!pool.some(q => Math.abs(q.x - x) < 0.01 && q.t.length === c.length)) { pool.push({ t: c, x, tick: e.tick }); pool.sort((m, n) => n.x - m.x); pool.length = Math.min(pool.length, 60); } }
      if ((e.done && !e.dead) || x > best.x + 0.5) { const full = base.concat(c), evs = full.map(q => ({ tick: q[0], type: q[1] ? "press" : "release" })), rr = GD.run(w, evs); const skip = !o.any && GD.skipCheck(w, rr.path, evs); const xx = GD.progressX(rr.end);
        if (!skip && xx > best.x + 0.5) { best = { x: xx, tick: rr.end.tick, why: rr.why, done: rr.done && !rr.dead, mode: rr.end.mode }; ev = full; got = true; if (o.on) o.on(best, evs); if (best.done) break; } }
    }
    if (o.line) o.line(rounds, best, got);
  }
  return { events: ev.map(q => ({ tick: q[0], type: q[1] ? "press" : "release" })), best, from };
}
module.exports = { wiggle };
if (require.main === module) {
  const a = process.argv.slice(2), val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, key = a[0], K = /^c/.test(key) ? key : key.padStart(2, "0");
  const L = /^c/.test(key) ? readGdlvl(path.join(ROOT, "local", "community", key.slice(1) + ".gdlvl")).level : GD.parseLevel(require("./difficulty_solve.js").levelText(+key));
  const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), out = path.resolve(val("--out", path.join(ROOT, "local", "tmp", `wiggle_${K}.json`))), ev = [];
  for (const e of JSON.parse(fs.readFileSync(val("--route", path.join(ROOT, "local", "difficulty", K + ".json")), "utf8")).events) if (typeof e === "number") ev.push({ type: "press", tick: e }, { type: "release", tick: e + 1 }); else ev.push(e);
  const pc = x => (100 * x / w.endX).toFixed(1) + "%", line = b => `${pc(b.x)} block ${(b.x / 30).toFixed(1)} ${b.mode || ""} ${b.done ? "CLEARS" : b.why}`;
  const q = wiggle(w, ev, { back: +val("--back", 400), n: +val("--n", 8), amp: +val("--amp", 14), secs: +val("--secs", 60), any: a.includes("--any"), on: (b, e) => fs.writeFileSync(out, JSON.stringify({ events: e })), line: (i, b) => console.log(`round ${i}: ${line(b)}`) });
  console.log(`${pc(q.from)} -> ${line(q.best)}${q.best.x > q.from + 1 ? " (" + path.relative(ROOT, out) + ")" : ""}`);
}
