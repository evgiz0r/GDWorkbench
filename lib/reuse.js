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
  let beam = [{ vs: [s0, s0, s0], held: false, ev: [], sc: 0, last: 0, prev: 0, idle: 0 }], b = q.from || 0; const D0 = legs[0].D || 6;
  { const s = GD.cloneState(s0); while (s.tick < tk(b) - D0 && !s.dead) GD.step(w, s, { press: false, held: false }); if (s.dead) throw new Error("reuse: dies before the first beat: " + s.why); beam[0].vs = [s, s, s]; }
  const log = []; let Dp = D0;
  for (const [li, L] of legs.entries()) {
    const D = L.D || 6, dt = 1 / L.grid, sh = [0, -D, D]; let far = b;
    for (; b < L.to - 1e-6; b += dt) {
      const T = tk(b), Z = tk(b + dt) - (b + dt > L.to - 1e-6 && legs[li + 1] ? legs[li + 1].D || 6 : D), nx = [], half = Math.abs(b * 2 - Math.round(b * 2)) < 1e-6, on = Math.abs(b - Math.round(b)) < 1e-6;
      for (const n of beam) for (const act of [0, 1]) {
        if (act && (b < (L.quiet || 0) || b > L.to - (L.calm || 0))) continue;
        if (act && L.tap && b - n.last < (L.gap || 0.5) - 1e-6) continue;
        const m = { vs: [], held: n.held, ev: n.ev, sc: n.sc, last: act ? b : n.last, prev: act ? b - n.last : n.prev, touch: 0 }; let ok = true, min = 99;
        if (act) { if (L.tap) m.ev = n.ev.concat([{ tick: T, type: "press" }, { tick: T + 10, type: "release" }]); else { m.held = !n.held; m.ev = n.ev.concat({ tick: T, type: m.held ? "press" : "release" }); } }
        for (let i = 0; i < 3 && ok; i++) { const s = GD.cloneState(n.vs[i]); s.used = (n.vs[i].used || []).slice(); let h = n.held; const at = T + sh[i];
          while (s.tick < Z) { let press = false; if (act && s.tick === at) { if (L.tap) { if (!s.grounded && !(L.air && L.air(s))) { ok = false; break; } h = true; press = true; } else { h = !h; press = h; } } if (act && L.tap && s.tick === at + 10) h = false;
            const vy = s.vy, gr = s.grounded; GD.step(w, s, { press, held: h }); if (press && L.tap && !gr && Math.abs(s.vy - vy) < 2) { ok = false; break; } if (s.dead || s.done) { ok = false; break; } if (!i && !L.tap && s.grounded) m.touch++; if (L.rule && L.rule(s) === false) { ok = false; break; } }
          m.vs.push(s); }
        if (!ok) continue;
        const wait = b - n.last;
        if (act) { m.sc += (on ? 1.2 : half ? 0.8 : 0) + Math.min(wait, 2) * 0.2 - (wait < (L.min || 0.5) - 1e-6 ? 2.5 : 0) - (Math.abs(m.prev - n.prev) < 1e-6 ? 0.35 : 0); }
        if (wait > (L.max || 1.5)) m.sc -= 1.2 * dt * 4;
        m.sc -= m.touch * 0.03; m.sc -= Math.max(Math.abs(m.vs[0].y - m.vs[1].y), Math.abs(m.vs[0].y - m.vs[2].y)) * 0.002;
        if (L.score) m.sc += L.score(m.vs[0], b);
        if (L.end !== undefined && b + dt > L.to - 1e-6) { const off = Math.max(...m.vs.map(s => Math.abs(s.y - L.end))) / 30; if (off > (L.slack || 0.9)) continue; m.sc -= off; }
        nx.push(m); }
      if (!nx.length) { const e = new Error(`reuse: pass ${li} (${L.name || ""}) finds no way on at beat ${b.toFixed(2)}`); e.at = beam.slice(0, 200).map(n => ({ x: Math.round(n.vs[0].x), y: Math.round(n.vs[0].y), mode: n.vs[0].mode })); e.beam = beam; e.log = log; throw e; }
      nx.sort((a, c) => c.sc - a.sc); const seen = new Map(); beam = [];
      for (const m of nx) { const s = m.vs[0], k = [s.mode, s.grav, m.held, s.grounded, Math.round(s.y / 5), Math.round(s.vy * 1.5), Math.min(4, Math.round((b - m.last) * 4))].join(), c = seen.get(k) || 0; if (c >= 2) continue; seen.set(k, c + 1); beam.push(m); if (beam.length >= keep) break; }
      far = b; }
    if (!L.tap && !(legs[li + 1] && !legs[li + 1].tap)) { const q0 = beam.filter(n => !n.held); if (q0.length) beam = q0; }
    b = L.to; log.push({ leg: li, name: L.name, alive: beam.length, score: +beam[0].sc.toFixed(1) });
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
