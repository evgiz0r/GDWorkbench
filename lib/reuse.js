// lib/reuse.js -- one built place, played several times: a shared set of blocks and hazards (drawn as a text map), several passes through it
// (each its own mode, size and way in), and the checks such a place needs. Evgeni 2026-12-24: "we can reuse our own paths, with different
// modes ... need to be really on top of skips, ideally we would not block everything". Used by tools/concepts/wrap.js and keep.js; CONCEPTS.md.
//   const M = parse(rows, { x, y })                  rows of text, top row first: # block, ^ spike standing, v spike hanging, o saw -> { objs, cells }
//   search(GD, { objs, header, legs, t0, period })   the presses of every pass, found in the real physics in the ONE world all passes share: a beam
//                                                    on the beat grid, every branch flown on time, all early and all late
//   share(M, path, legs)                             how much of the place is really used twice: for each block or hazard, the passes that come near it
//   probes(GD, objs, header, events, path)           the careless player: from every 0.1 s hold, let go or tap at four speeds; what lives on past the
//                                                    presses it left out is a skip
"use strict";
const BP = require("./beatplan.js"), { O, HIDE, saw } = BP, TPS = 240, B = 30;
const FLY = new Set(["ship", "wave", "swing", "ufo"]);

function parse(rows, at) {
  const objs = [], cells = [], n = rows.length;
  rows.forEach((line, r) => { const y = at.y + (n - 1 - r) * B + 15; [...line].forEach((c, i) => { const x = at.x + i * B + 15; if (c === "." || c === " ") return; cells.push({ c, i, j: n - 1 - r, x, y });
    if (c === "#") objs.push(O(1, x, y, HIDE)); else if (c === "^" || c === "v") objs.push(O(8, x, y, HIDE, { rot: c === "v" ? 180 : 0 })); else if (c === "o") objs.push(saw(x, y, 11)); else throw new Error("reuse map: what is " + c); }); });
  return { objs, cells };
}

// legs: [{ to: beat the leg ends on, grid: slots per beat, tap: true for modes that tap, want: presses a beat, y: height wanted at the end, D: ticks }]
function search(GD, q) {
  const { legs, period, t0 } = q, w0 = GD.makeWorld(q.objs, q.header), w = GD.playWorld ? GD.playWorld(w0) : w0, keep = q.keep || 400, tk = b => Math.round((t0 + b * period) * TPS), s0 = GD.startState(w); s0.used = [];
  let beam = [{ vs: [s0, s0, s0], held: false, ev: [], sc: 0, last: q.state ? q.from - 1 : (q.from || 0) < 0 ? q.from - 1 : 0, prev: 0, idle: 0 }], b = q.from || 0; const Ds = L => Array.isArray(L.D) ? L.D : [L.D || 6], D0 = Ds(legs[0])[0];   // L.D [9, 7, 5]: the widest hand that finds a way through this pass
  { const s = GD.cloneState(q.state || s0);                                                    // q.state: from the middle of a run
    while (s.tick < tk(b) - D0 && !s.dead) GD.step(w, s, { press: false, held: false }); if (s.dead) throw new Error("reuse: dies before the first beat: " + s.why); beam[0].vs = [s, s, s]; }
  const log = [];
  for (const [li, L] of legs.entries()) for (const [di, D] of Ds(L).entries()) {
    const dt = 1 / L.grid, sh = [0, -D, D], start = beam, b1 = b; let far = b, lost = false;
    for (; b < L.to - 1e-6; b += dt) {
      const T = tk(b), Z = tk(b + dt) - (b + dt > L.to - 1e-6 && legs[li + 1] ? Ds(legs[li + 1])[0] : Ds(L)[0]), nx = [], half = Math.abs(b * 2 - Math.round(b * 2)) < 1e-6, on = Math.abs(b - Math.round(b)) < 1e-6;
      for (const n of beam) for (let act = 0; act <= (L.tap && L.holds ? L.holds.length : 1); act++) {
        if (act && (b < (L.quiet || 0) || b > L.to - (L.calm || 0))) continue;
        if (act && L.tap && (b - n.last < (L.gap || 0.5) - 1e-6 || (n.rel ?? -1e9) > T - 14)) continue;
        const len = act && L.holds ? L.holds[act - 1] : 10, m = { vs: [], rel: act ? T + len : n.rel, held: n.held, ev: n.ev, sc: n.sc, last: act ? b : n.last, prev: act ? b - n.last : n.prev, touch: 0 }; let ok = true, min = 99;
        if (act) { if (L.tap) m.ev = n.ev.concat([{ tick: T, type: "press" }, { tick: T + len, type: "release" }]); else { m.held = !n.held; m.ev = n.ev.concat({ tick: T, type: m.held ? "press" : "release" }); } }
        for (let i = 0; i < 3 && ok; i++) { const s = GD.cloneState(n.vs[i]); s.used = (n.vs[i].used || []).slice(); const at = T + sh[i], off = (m.rel ?? -1e9) + sh[i]; let h = L.tap ? !act && s.tick < off && (n.rel ?? -1e9) > 0 : n.held;
          while (s.tick < Z) { let press = false; if (act && s.tick === at) { if (L.tap) { if (!s.grounded && !(L.air && L.air(s))) { ok = false; break; } h = true; press = true; } else { h = !h; press = h; } } if (L.tap && s.tick >= off && s.tick !== at) h = false;
            const vy = s.vy, gr = s.grounded; GD.step(w, s, { press, held: h }); if (press && L.tap && !L.flip && !gr && Math.abs(s.vy - vy) < 2) { ok = false; break; } if (s.dead || s.done) { ok = false; break; } if (!i && !L.tap && s.grounded) m.touch++; if (L.rule && L.rule(s, b) === false) { ok = false; break; } }
          m.vs.push(s); }
        if (!ok) continue;
        const wait = b - n.last;
        if (act) { m.sc += (on ? 1.2 : half ? 0.8 : Math.abs(b * 4 - Math.round(b * 4)) < 1e-6 ? 0 : -0.4) + Math.min(wait, 2) * 0.2 - (wait < (L.min || 0.5) - 1e-6 ? 2.5 : 0) - (Math.abs(m.prev - n.prev) < 1e-6 ? 0.35 : 0); }
        if (wait > (L.max || 1.5)) m.sc -= 1.2 * dt * 4;
        m.sc -= m.touch * 0.03; m.sc -= Math.max(Math.abs(m.vs[0].y - m.vs[1].y), Math.abs(m.vs[0].y - m.vs[2].y)) * 0.002;
        if (L.score) m.sc += L.score(m.vs[0], b);
        if (L.end !== undefined && b + dt > L.to - 1e-6) { const off = Math.max(...m.vs.map(s => Math.abs(s.y - L.end))) / 30; if (off > (L.slack || 0.9)) continue; m.sc -= off; }
        // the way in to the next pass has no clicks: whoever dies there with the button as it is now took the wrong way out here
        if (b + dt > L.to - 1e-6 && (legs[li + 1] ? legs[li + 1].quiet : L.tail)) { const on = tk(legs[li + 1] ? legs[li + 1].quiet : L.to + L.tail) - Z, h = !L.tap && m.held; if (m.vs.some(v => { const s = GD.cloneState(v); s.used = (v.used || []).slice(); for (let i = 0; i < on && !s.done; i++) { GD.step(w, s, { press: false, held: h }); if (s.dead) return true; } return false; })) continue; }
        nx.push(m); }
      if (!nx.length && di < Ds(L).length - 1) { lost = true; break; }
      if (!nx.length) { const e = new Error(`reuse: pass ${li} (${L.name || ""}) finds no way on at beat ${b.toFixed(2)}`); e.at = beam.slice(0, 200).map(n => ({ x: Math.round(n.vs[0].x), y: Math.round(n.vs[0].y), mode: n.vs[0].mode })); e.beam = beam; e.log = log; throw e; }
      nx.sort((a, c) => c.sc - a.sc); const seen = new Map(); beam = [];
      // the best ones first, but no more than a fifth of them at one height (a way out can lie at the other end of the place), then whatever is left
      const rows = new Map(), most = Math.ceil(keep / 5), later = [], key = (m, s) => [s.mode, s.grav, m.held, s.grounded, Math.round(s.y / 5), Math.round(s.vy * 1.5), Math.min(4, Math.round((b - m.last) * 4))].join();
      for (const m of nx) { const s = m.vs[0], k = key(m, s), c = seen.get(k) || 0; if (c >= 2) continue; seen.set(k, c + 1); const r = Math.floor(s.y / 45), n = rows.get(r) || 0; if (n >= most) { later.push(m); continue; } rows.set(r, n + 1); beam.push(m); if (beam.length >= keep) break; }
      for (const m of later) { if (beam.length >= keep) break; beam.push(m); }
      beam.sort((a, c) => c.sc - a.sc);
      far = b; }
    if (lost) { beam = start; b = b1; continue; }
    if (!L.tap && !(legs[li + 1] && !legs[li + 1].tap)) { const q0 = beam.filter(n => !n.held); if (q0.length) beam = q0; }
    b = L.to; log.push({ leg: li, name: L.name, alive: beam.length, score: +beam[0].sc.toFixed(1), D }); break;
  }
  return { events: beam[0].ev, log, beam };
}
const play = (GD, objs, header, events, ticks) => { const w0 = GD.makeWorld(objs, header), w = GD.playWorld ? GD.playWorld(w0) : w0, s = GD.startState(w), out = []; s.used = []; let i = 0, held = false;
  while (s.tick < ticks && !s.dead && !s.done) { let press = false; while (i < events.length && events[i].tick <= s.tick) { held = events[i].type === "press"; press = held; i++; } const [x, y] = GD.worldXY(s); out.push({ x, y, mode: s.mode, grav: s.grav, grounded: s.grounded, mini: !!s.mini, vy: s.vy, tp: s.tpd || 0 }); GD.step(w, s, { press, held }); }
  out.dead = s.dead ? s.why || true : false; return out; };

// passes: [{ name, from, to }] in ticks. A cell counts for a pass when his box comes within `near` of it
function share(cells, path, passes, near = 24) {
  const by = cells.map(c => passes.map(p => { for (let t = p.from; t < Math.min(p.to, path.length); t++) { const q = path[t], h = q.mini ? 9 : q.mode === "wave" ? 5 : 15; if (Math.abs(q.x - c.x) < 15 + h + near && Math.abs(q.y - c.y) < 15 + h + near) return 1; } return 0; }));
  const n = by.map(v => v.reduce((a, c) => a + c, 0)); return { cells: cells.length, used: n.filter(v => v > 0).length, twice: n.filter(v => v > 1).length, most: Math.max(...n), per: passes.map((p, i) => [p.name, by.filter(v => v[i]).length]), n };
}

// what a player gets who stops listening. ends: ticks at which a pass is over; living to the end of the pass having left out `min` presses is a skip
function probes(GD, objs, header, events, ends, o = {}) {
  const w0 = GD.makeWorld(objs, header), w = GD.playWorld ? GD.playWorld(w0) : w0, s = GD.startState(w), out = [], step = o.step || 24, min = o.min || 3; s.used = []; let i = 0, held = false; const N = ends[ends.length - 1];
  const ways = [["holds", () => true], ["lets go", () => false], ...[36, 60, 96, 144].map(p => ["taps every " + Math.round(p / 2.4) / 100 + " s", t => t % p < 12])];
  let tried = 0;
  while (s.tick < N && !s.dead && !s.done) {
    if (s.tick % step === 0) for (const [name, f] of ways) { const q = GD.cloneState(s); q.used = s.used.slice(); let h = held; const T = s.tick, E = ends.find(e => e > T + 12) || N; tried++; while (q.tick < E + (o.over || 60) && !q.dead && !q.done) { const v = f(q.tick - T), press = v && !h; h = v; GD.step(w, q, { press, held: h }); }
      const left = events.filter(e => e.type === "press" && e.tick > T && e.tick < Math.min(q.tick, E)).length; if (left >= min) out.push({ t: +(T / TPS).toFixed(2), name, left, lives: +((q.tick - T) / TPS).toFixed(2), whole: q.tick >= E + (o.over || 60), mode: s.mode, y: Math.round(q.y), x: Math.round(q.x) }); }
    let press = false; while (i < events.length && events[i].tick <= s.tick) { held = events[i].type === "press"; press = held; i++; } GD.step(w, s, { press, held }); }
  return { tried, skips: out.filter(v => v.whole), long: out.filter(v => !v.whole) };
}
// clicks that do nothing, taken out: a press the route lives without goes (the latest first), and the rest is tried again
function prune(GD, objs, header, events, ticks) {
  const lives = ev => !play(GD, objs, header, ev, ticks).dead, gone = []; let ev = events.slice();
  for (let i = ev.length - 2; i >= 0; i--) { if (ev[i].type !== "press") continue; const q = ev.filter((e, k) => k !== i && k !== i + 1); if (lives(q)) { gone.push(ev[i].tick); ev = q; } }
  return { events: ev, gone };
}
module.exports = { parse, search, play, prune, share, probes, FLY, TPS };
// the report: every check in one go, as lines of text
function report(GD, q) {
  const { objs, header, events, legs, t0, period, cells } = q, tk = b => Math.round((t0 + b * period) * TPS), ends = legs.map(L => tk(L.to)), path = play(GD, objs, header, events, ends[ends.length - 1] - 8);
  const passes = legs.map((L, k) => ({ name: L.name, from: k ? ends[k - 1] : 0, to: ends[k] })), sh = share(cells, path, passes), v = BP.vet(GD, objs, header, events, { t0, period, cap: 40 }), pr = probes(GD, objs, header, events, ends, q.probe);
  const kind = (a, key) => { const m = new Map(); for (const x of a) { const k = key(x); m.set(k, (m.get(k) || 0) + 1); } return [...m].map(([k, n]) => n + "x " + k).join(", "); }, leg = t => passes.findIndex(p => t * TPS < p.to);
  return { path, sh, v, pr, text: [`route ${path.dead ? "DIES: " + path.dead : "lives"}; ${events.filter(e => e.type === "press").length} presses`, `the place: ${sh.twice} of ${sh.cells} blocks and hazards met in two or more passes (${sh.used} met at all, one of them ${sh.most} times); per pass ${sh.per.map(p => p.join(" ")).join(", ")}`,
    `left out and it still lives: ${v.skips.join(" ") || "none"}`, `tight presses (under 90 ms): ${v.wins.filter(w => w.ms < 90).map(w => w.b + (w.up ? " up" : "") + " " + w.ms).join(", ") || "none"}`,
    `careless player: ${pr.skips.length} of ${pr.tried} tries reach the end of a pass past ${(q.probe && q.probe.min) || 3}+ presses: ${kind(pr.skips, x => `pass ${leg(x.t)} ${x.mode} ${x.name}`) || "none"}`] };
}
module.exports.report = report;

// close the ways a careless player gets through a pass without playing it, with a few hazards that are there for that pass only, so the blocks
// stay as open as they are for every other pass. Each one stands on a path only such a player takes, `clear` units off the real one.
// q: { objs, header, events, passes: [{ name, a, b (ticks), ok(x, y), put(x, y, kind) -> objects }], solid(x, y), clear, max }
// kind: "up" on a floor, "down" under a roof, "air". -> { added: [{ pass, x, y, kind, objs }], left: [{ pass, ways }] }
function seal(GD, q) {
  const clear = q.clear || 54, max = q.max || 4, added = [], left = [], real = play(GD, q.objs, q.header, q.events, q.passes[q.passes.length - 1].b); if (real.dead) throw new Error("reuse.seal: the route dies itself");
  const ways = [["hold", () => true], ["let go", () => false], ["taps", t => t % 60 < 12], ["slow taps", t => t % 108 < 12]], pressAt = q.events.map((e, i) => [e, i]).filter(([e]) => e.type === "press");
  const all = () => q.objs.concat(...added.map(h => h.objs));
  for (const P of q.passes) {
    const mine = pressAt.filter(([e]) => e.tick >= P.a && e.tick < P.b), bad = new Set(); let ways1 = [];
    for (let n = 0, tries = 0; tries < max * 4; tries++) {
      const w0 = GD.makeWorld(all(), q.header), w = GD.playWorld ? GD.playWorld(w0) : w0, s = GD.startState(w), stops = new Set([P.a + 2, ...mine.map(([e]) => e.tick)]), runs = []; s.used = []; let i = 0, held = false;
      const go = (name, f, lost) => { const c = GD.cloneState(s); c.used = s.used.slice(); const T = s.tick, pts = []; let h = held; while (c.tick < P.b - 4 && !c.dead) { const [v, pr] = f(c.tick - T, c.tick, h); GD.step(w, c, { press: pr, held: v }); h = v; const [x, y] = GD.worldXY(c); pts.push([x, y, c.grounded ? (c.grav < 0 ? "down" : "up") : "air", c.mini ? 9 : 15]); } if (!c.dead) runs.push({ name, t: T, pts, w: lost }); };
      while (s.tick < P.b && !s.dead) {
        if (stops.has(s.tick)) { const later = mine.filter(([e]) => e.tick >= s.tick).length;
          if (s.tick === P.a + 2 || later >= 3) for (const [name, g] of ways) go(name, (t, k, h) => { const v = g(t); return [v, v && !h]; }, later);
          const here = mine.find(([e]) => e.tick === s.tick); if (here) { const ev = q.events, up = ev.findIndex((e, k) => k > here[1] && e.type === "release"); let k = up + 1; go("click left out", (t, T, h) => { let pr = false, v = h && T > s.tick ? h : false; while (k < ev.length && ev[k].tick <= T) { v = ev[k].type === "press"; pr = v; k++; } return [v, pr]; }, q.lost || 2); } }
        let press = false; while (i < q.events.length && q.events[i].tick <= s.tick) { held = q.events[i].type === "press"; press = held; i++; } GD.step(w, s, { press, held }); }
      ways1 = runs.map(r => `${r.name} at ${(r.t / TPS).toFixed(2)}`); if (!runs.length || n >= max) break;
      // the spot most of them go through, off the real path
      const near = real.slice(Math.max(0, P.a - 60), P.b + 60).filter((_, k) => k % 3 === 0), cand = new Map();
      for (const r of runs) for (let k = 0; k < r.pts.length; k += 4) { const [x, y, kind, h] = r.pts[k], X = Math.round(x / 15) * 15, Y = kind === "up" ? Math.round(y - h + 15) : kind === "down" ? Math.round(y + h - 15) : Math.round(y / 15) * 15, key = X + "," + Y; if (cand.has(key) || bad.has(key) || !P.ok(X, Y, kind) || q.solid(X, Y, kind)) continue; cand.set(key, { x: X, y: Y, kind }); }
      let best = null; for (const c of cand.values()) { if (added.some(h => h.pass === P && Math.hypot(h.x - c.x, h.y - c.y) < 60)) continue; let d = 1e9; for (const p of near) d = Math.min(d, Math.hypot(p.x - c.x, p.y - c.y)); if (d < clear) continue; let v = 0; for (const r of runs) if (r.pts.some(([x, y, , h]) => Math.abs(x - c.x) < h && Math.abs(y - c.y) < h + 2)) v += r.w; v += (c.kind === "air" ? 0 : 0.8) + Math.min(d, 90) / 200; if (v > 1 && (!best || v > best.v)) best = { ...c, v }; }
      if (!best) break; const objs = P.put(best.x, best.y, best.kind), test = play(GD, all().concat(objs), q.header, q.events, q.passes[q.passes.length - 1].b); if (test.dead) { bad.add(best.x + "," + best.y); continue; }
      added.push({ pass: P, x: best.x, y: best.y, kind: best.kind, objs }); n++; }
    if (ways1.length) left.push({ pass: P.name, ways: ways1 }); if (q.log) q.log(`${P.name}: ${added.filter(h => h.pass === P).length} put, ${ways1.length} ways left`); }
  return { added, left };
}
module.exports.seal = seal;
