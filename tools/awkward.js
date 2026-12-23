#!/usr/bin/env node
// node tools/awkward.js <level.gdlvl | workbench row .json.gz> [--route r.json] [--only trap,ignore,...] [--trials 24] [--json out.json]
//
// THE AWKWARD MOMENTS OF A LEVEL, found by playing it badly (GAPS.md; Evgeni 2026-12-23: "I don't know how to pass those awkward
// moments still ... You think about the methods that also will catch those weird gameplay moments"). A solver's route clears by
// definition, so it says nothing about how a spot feels. Here the route is replayed as people play it -- a bit early, a bit late,
// without a click, with the button just held -- and compared with what the screen shows at that moment. Every spot is printed the
// moment it is found: kind, block (column), second, what is wrong.
//   trap     of the jumps that clear the thing in front of the player, a good share dies on something further on: the landing
//            had to be predicted ("You jump before the spike, but you die because you get to the floor")
//   spike    imperfect players (each input NOISE_MS off, flying modes flown by a lagging hand) die here far more often than around it
//   double   a mode that lasts under a second, two mode portals back to back ("some double swing portal, one after the other")
//   useless  a click that changes nothing: the route clears without it
//   ignore   no input / a button held / lazy taps live past MISS_N or more of the route's clicks ("gameplay exists but I don't need it")
//   unseen   the place a click sends the player to is outside the picture when they have to decide ("we don't see where we need to dash")
//   slide    a wave gliding level with room to fly ("sliding way too much with no reason")
//   open     a ship / wave / swing / ufo with no walls near: nothing to do ("the ship is too open")
//   hole     no floor under a grounded mode, or a corridor that stops, for a few columns at a mode change or at the level's end
//   idle     a saw or spike hanging in the air near the route that no mistake ever reaches ("a lot of spikes in the air", "random saws")
//   flip     a portal turns the gravity of a ball / spider / swing: the one thing its click is for, done for the player ("portals replace a click")
//   fast     two clicks closer than FAST_S that both have to happen ("impossible double click")
// Module: open(file, {events}) -> L; find(L, {only, trials, say}) -> [{kind, t, block, mode, text, n}].
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const TPS = 240, MS = 1000 / TPS, STEP = 30;
const K = {
  READ_MS: 260, BEYOND: 24, TRAP_SHARE: 0.35, TRAP_MS: 50, NOISE_MS: 26, FLY_LAG_MS: 60, FLY_NOISE: 7, SPIKE_X: 3, SPIKE_MIN: 0.3,
  DOUBLE_S: 1, MISS_N: 3, IGNORE_S: 0.8, SEE_S: 0.2, LEAD_S: 0.5, SEE_MARGIN: 15, HOLD_N: 5, HOLD_S: 1.5, SLIDE_S: 0.18, SLIDE_ROWS: 2.5, OPEN_ROWS: 8, OPEN_S: 1, HOLE_COLS: 2, FAST_S: 0.13,
};
const FLY = new Set(["ship", "ufo", "wave", "swing"]), GROUND = new Set(["cube", "robot", "ball", "spider"]);
const KINDS = ["trap", "spike", "double", "useless", "ignore", "unseen", "slide", "open", "hole", "idle", "flip", "fast"];

function open(file, o = {}) {
  const io = require("./io.js"), { GD } = io; let level, events = o.events, name = path.basename(file), levelStr;
  if (/\.json\.gz$/.test(file)) { const r = JSON.parse(zlib.gunzipSync(fs.readFileSync(file))); levelStr = r.level; name = r.name; events = events || (r.solution || {}).events; }
  else { const R = io.readGdlvl(file); levelStr = R.levelStr; name = R.name; if (!events) { const f = [o.route, file.replace(/\.gdlvl$/, ".route.json"), file.replace(/\.gdlvl$/, ".planned.json")].find(q => q && fs.existsSync(q));
    if (f) { const j = JSON.parse(fs.readFileSync(f, "utf8")); events = j.events || j; } else { const c = require("./solutions.js").get(levelStr, true); events = c && c.events; } } }
  level = GD.parseLevel(levelStr);
  if (!Array.isArray(events)) throw new Error(name + ": no route");
  return fromLevel(GD, level, events, { name, file });
}

// the world, the route as held spans, every state of the run, and a full state every STEP ticks to start replays from
function fromLevel(GD, level, events, extra = {}) {
  const w = GD.makeWorld(level.objects, level.header), P = [], ev = events.slice().sort((a, b) => a.tick - b.tick);
  for (const e of ev) if (e.type === "press") P.push({ a: e.tick, b: e.tick + 1 }); else if (P.length) P[P.length - 1].b = Math.max(P[P.length - 1].a + 1, e.tick);
  const clone = s => { const c = { ...s }; c.used = s.used.slice(); return c; };
  const snap = [], path = []; let s = GD.startState(w), k = 0; path.push(clone(s));
  while (!s.dead && !s.done && s.tick < 3e5) { const t = s.tick; if (t % STEP === 0) snap[t / STEP] = clone(s);
    while (k < P.length && P[k].b <= t) k++; const p = P[k], held = !!p && t >= p.a && t < p.b;
    GD.step(w, s, { press: held && t === p.a, held }); path.push(clone(s)); }
  while (P.length && P[P.length - 1].a >= path.length - 1) P.pop();   // a route that dies: the clicks after it say nothing
  const L = { GD, level, w, P, ev, snap, path, clone, killers: new Set(), clears: !!s.done, end: path.length - 1, ...extra };
  L.block = t => GD.progressX(path[Math.max(0, Math.min(path.length - 1, Math.round(t)))]) / 30;
  // the state just before tick t, the route's own inputs up to there
  L.at = t => { const q = clone(snap[Math.floor(Math.max(0, t) / STEP)]); let j = 0; while (q.tick < t) { const u = q.tick; while (j < P.length && P[j].b <= u) j++; const p = P[j], h = !!p && u >= p.a && u < p.b; GD.step(w, q, { press: h && u === p.a, held: h }); } return q; };
  // play spans (sorted) from state q until a tick or until stop(q) says so
  L.play = (q, spans, until, stop) => { let j = 0; while (!q.dead && !q.done && q.tick < until) { const u = q.tick; while (j < spans.length && spans[j].b <= u) j++; const p = spans[j], h = !!p && u >= p.a && u < p.b;
    GD.step(w, q, { press: h && u === p.a, held: h }); if (stop && stop(q)) break; } if (q.dead && q.killer) L.killers.add(q.killer); return q; };
  return L;
}
const stretches = path => { const out = []; let a = 1; for (let k = 2; k <= path.length; k++) if (k === path.length || path[k].mode !== path[a].mode) { out.push({ a, b: k - 1, mode: path[a].mode }); a = k; } return out; };
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const what = o => o ? "block " + (o.x / 30).toFixed(0) : "the ground";

// a solid / hazard map in 30-unit cells, for the room round the player (moving objects left out)
function cellsOf(L) { if (L.cells) return L.cells; const solid = new Map(), haz = new Map(), GD = L.GD, put = (m, c, r, v) => { if (!m.has(c)) m.set(c, new Map()); m.get(c).set(r, v); };
  for (const o of L.level.objects) { const d = GD.objInfo(o.id, o); if (!d || (d.kind !== "solid" && d.kind !== "slope" && d.kind !== "hazard")) continue; const p = o.props || {}; if (+p[121] || +p[134]) continue;
    const sc = +(p[32] || 1), hw = Math.max(1, (d.w || d.r * 2 || 30) * sc / 2 - 2), hh = Math.max(1, (d.h || d.r * 2 || 30) * sc / 2 - 2);
    for (let c = Math.floor((o.x - hw) / 30); c <= Math.floor((o.x + hw) / 30); c++) for (let r = Math.floor((o.y - hh) / 30); r <= Math.floor((o.y + hh) / 30); r++) put(d.kind === "hazard" ? haz : solid, c, r, 1); }
  const has = (m, c, r) => { const q = m.get(c); return !!q && q.has(r); };
  return L.cells = { solid: (c, r) => has(solid, c, r), hazard: (c, r) => has(haz, c, r), any: (c, r) => has(solid, c, r) || has(haz, c, r) }; }
// how far right the obstacle that starts at killer o goes on (hazards / blocks at most one free column apart, near its height)
function reachOf(L, o, x) { if (!o) return x; const C = cellsOf(L); let c = Math.floor(o.x / 30), r = Math.floor(o.y / 30), end = o.x; const hz = (L.GD.objInfo(o.id, o) || {}).kind === "hazard"; if (!hz) return end + 15;
  for (let miss = 0, k = c + 1; miss < 2; k++) { if ([-1, 0, 1].some(d => C.hazard(k, r + d))) { end = k * 30 + 15; miss = 0; } else miss++; } return end; }
// free rows over and under a point, up to `far`
function room(L, x, y, far = 14, kind = "any") { const C = cellsOf(L)[kind], c = Math.floor(x / 30), r = Math.floor(y / 30); let u = 0, d = 0; while (u < far && !C(c, r + u + 1)) u++; while (d < far && !C(c, r - d - 1)) d++; return { up: u, down: d, all: u + d + 1 }; }

const CHECK = {
  // every moment a player could take this jump: which of them clear the thing it is for, and how many of those then die further on
  trap(L, say) { const { P, path } = L, span = Math.round(K.READ_MS / MS); L.traps = [];
    P.forEach((p, i) => { const s = path[p.a]; if (!s || !s.grounded || (s.mode !== "cube" && s.mode !== "robot")) return;
      const nx = P[i + 1], until = Math.min(nx ? nx.a : L.end, p.a + 1.4 * TPS), prev = P[i - 1] ? P[i - 1].b + 1 : 0;
      const none = L.play(L.at(p.a), [], until + 40); if (!none.dead) return;   // left out, nothing kills: "useless" says so
      const end = reachOf(L, none.killer, none.x); let clear = 0, trap = 0, kill = null, near = 1e9;
      for (let d = -span; d <= span; d += 2) { const t = p.a + d; if (t <= prev || !path[t] || !path[t].grounded || path[t].mode !== s.mode) continue;
        if (d > 0 && none.tick <= t) break;
        const q = L.play(L.at(Math.min(t, p.a)), [{ a: t, b: t + p.b - p.a }], until - 4); if (q.dead && q.x <= end + 15) continue;   // did not clear it
        clear++; if (!q.dead) continue; const kx = q.killer ? q.killer.x : q.x; if (kx <= end + K.BEYOND) continue; trap++; if (Math.abs(d) < near) { near = Math.abs(d); kill = { o: q.killer, kx, why: q.why, d }; } }
      const share = clear ? trap / clear : 0; L.traps.push({ t: p.a, share, clear, trap });
      if (trap * 2 * MS >= K.TRAP_MS && share >= K.TRAP_SHARE) say("trap", p.a, `${Math.round(share * 100)}% of the jumps that clear ${what(none.killer)} die ${((kill.kx - end) / 30).toFixed(1)} blocks further on ${what(kill.o)} (${kill.why}), from ${Math.round(Math.abs(kill.d) * MS)} ms ${kill.d < 0 ? "early" : "late"}`, +share.toFixed(2)); }); },

  double(L, say) { const S = stretches(L.path); S.forEach((q, i) => { if (!i || i === S.length - 1) return; const d = (q.b - q.a + 1) / TPS; if (d < K.DOUBLE_S) say("double", q.a, `${q.mode} for only ${d.toFixed(2)} s, then ${S[i + 1].mode}`, +d.toFixed(2)); });
    // two portals of a mode the route meets within 12 columns, even when both give the same mode
    const ms = L.level.objects.filter(o => (L.GD.objInfo(o.id, o) || {}).kind === "mode").sort((a, b) => a.x - b.x);
    for (let i = 1; i < ms.length; i++) { const a = ms[i - 1], b = ms[i], g = (b.x - a.x) / 30; if (g > 0.5 && g < 8 && Math.abs(b.y - a.y) < 300) { const k = L.path.findIndex(s => s.x >= b.x); if (k > 0) say("double", k, `two mode portals ${g.toFixed(1)} blocks apart (${L.GD.objInfo(a.id).mode}, ${L.GD.objInfo(b.id).mode})`, g); } } },

  useless(L, say) { const { P } = L, same = (q, t) => { const b = L.path[t]; return b && Math.abs(q.y - b.y) < 0.6 && Math.abs(q.vy - b.vy) < 0.3 && q.grav === b.grav && q.mode === b.mode; };
    P.forEach((p, i) => { const s = L.path[p.a]; if (FLY.has(s.mode) && s.mode !== "ufo" && s.mode !== "swing") return;
      const rest = P.slice(i + 1), nx = rest[0], q = L.at(p.a); L.play(q, [], nx ? nx.a : L.end); if (q.dead) return;
      // back on the route's own state, or on to the end of the level, with every later input as it is
      let ok = same(q, q.tick); if (!ok) { L.play(q, rest, L.end + 5, z => (z.tick % 24 === 0 && same(z, z.tick) ? (ok = true) : false)); ok = ok || q.done; }
      if (ok) say("useless", p.a, "a click that changes nothing: the level clears without it", 1); }); },

  ignore(L, say) { const { P, path } = L; let covered = -1;
    for (let t = STEP; t < L.end - TPS; t += STEP) { if (t < covered) continue; const best = { n: 0 };
      for (const how of ["nothing", "holding", "lazy taps"]) { if (how === "lazy taps" && FLY.has(path[t].mode)) continue;
        const spans = how === "nothing" ? [] : how === "holding" ? [{ a: t, b: 1e9 }] : Array.from({ length: 40 }, (_, i) => ({ a: t + i * 96, b: t + i * 96 + 12 }));
        const q = L.play(L.at(t), spans, L.end), e = q.done ? L.end : q.tick; const m = path[t].mode; let to = t; while (to < e && path[to] && path[to].mode === m) to++;   // inside the part it starts in
        const n = P.filter(p => p.a >= t && p.a < to - 24).length; const mine = how === "lazy taps" ? Math.ceil((to - t) / 96) : 0;
        if (n - mine > best.n) Object.assign(best, { n: n - mine, all: n, how, to, end: to < e || q.done }); }
      const jumper = path[t].mode === "cube" || path[t].mode === "robot", easy = best.how === "holding" && jumper;   // a held run of jumps is a normal thing up to a point
      if (best.n >= (easy ? K.HOLD_N : K.MISS_N) && best.to - t >= (easy ? K.HOLD_S : K.IGNORE_S) * TPS) { say("ignore", t, `${best.how} lives ${((best.to - t) / TPS).toFixed(1)} s, past ${best.all} of the route's clicks, ${best.end ? "to the end of the part" : "then dies"}`, best.n, best.to); covered = best.to; } } },

  // the place the player comes down (or a dash ends): in the picture SEE_S before the click that sends them there, and LEAD_S before
  // they arrive. The view is GD's own camera with its zoom and offsets (tools/sceneview.js).
  unseen(L, say) { const V = L.view || (L.view = require("./sceneview.js").prepare(L.file, { events: L.ev, R: { level: L.level, name: L.name } })), { P, path } = L, memo = {}, view = t => memo[t] || (memo[t] = V.view(t / TPS, V.state(t / TPS)));
    let click = 0, was = true, dash = false; for (let k = 1; k < L.end; k++) { const s = path[k]; while (click < P.length && P[click].a < k) click++;
      const land = s.grounded && !was && !FLY.has(s.mode), stop = dash && !s.dashing; was = s.grounded; dash = s.dashing; if (!land && !stop) continue;
      const p = P[click - 1], m = K.SEE_MARGIN, out = t => { const v = view(Math.max(0, Math.round(t / 6) * 6)); const d = { above: s.y + m - v.y1, below: v.y0 - (s.y - m), "right of": s.x - m - v.x1 }; const w = Object.keys(d).reduce((a, b) => d[a] > d[b] ? a : b); return d[w] > 0 ? { w, n: d[w] / 30 } : null; };
      let lead = 0; while (lead < K.LEAD_S * TPS && !out(k - lead - 12)) lead += 12; const at = p && k - p.a < 2 * TPS && p.a > 30 ? out(p.a - K.SEE_S * TPS) : null;
      if (lead < K.LEAD_S * TPS && k > K.LEAD_S * TPS) say("unseen", p ? p.a : k, `${stop ? "where the dash ends" : "the landing"} comes into the picture only ${(lead / TPS).toFixed(2)} s before the player is there`, +(lead / TPS).toFixed(2));
      else if (at && at.w !== "right of") say("unseen", p.a, `${stop ? "the dash ends" : "the landing is"} ${at.n.toFixed(1)} blocks ${at.w} the picture ${K.SEE_S * 1000} ms before the click`, +at.n.toFixed(1)); } },

  slide(L, say) { const { path } = L; for (const q of stretches(path)) { if (q.mode !== "wave") continue; let a = -1, sum = 0;
      for (let k = q.a + 1; k <= q.b + 1; k++) { const flat = k <= q.b && Math.abs(path[k].y - path[k - 1].y) < 0.02; if (flat && a < 0) a = k; if (!flat && a >= 0) { const d = (k - a) / TPS; sum += k - a;
          if (d >= K.SLIDE_S) { let wide = 0; for (let j = a; j < k; j += 4) { const r = room(L, path[j].x, path[j].y); if (r.all >= K.SLIDE_ROWS) wide++; } const share = wide / Math.ceil((k - a) / 4);
            if (share > 0.4) say("slide", a, `the wave slides ${d.toFixed(2)} s with ${room(L, path[(a + k) >> 1].x, path[(a + k) >> 1].y).all} open rows`, +d.toFixed(2)); } a = -1; } }
      const sh = sum / (q.b - q.a); if (sh > 0.2) say("slide", q.a, `this wave part slides ${Math.round(sh * 100)}% of its time`, +sh.toFixed(2), q.b); } },

  open(L, say) { const { path } = L; for (const q of stretches(path)) { if (!FLY.has(q.mode)) continue; let a = -1;
      for (let k = q.a; k <= q.b + 1; k += 6) { const r = k <= q.b ? room(L, path[k].x, path[k].y, 16) : { all: 0 }, wide = r.all >= K.OPEN_ROWS; if (wide && a < 0) a = k; if (!wide && a >= 0) { if (k - a >= K.OPEN_S * TPS) say("open", a, `${q.mode} with ${K.OPEN_ROWS}+ open rows for ${((k - a) / TPS).toFixed(1)} s`, +((k - a) / TPS).toFixed(1), k); a = -1; } } } },

  hole(L, say) { const { path } = L, C = cellsOf(L), S = stretches(path), seen = new Set();
    const near = S.slice(1).map(q => q.a).concat(L.end);
    for (const t of near) { const c0 = Math.floor(path[Math.min(t, L.end)].x / 30), last = t === L.end; let run = [];
      const row = []; for (let c = c0 - 10; c <= c0 + (last ? 0 : 10); c++) { const k = path.findIndex(s => s.x >= c * 30 + 15); if (k < 0) continue; const s = path[k], r = Math.floor(s.y / 30), flip = s.grav < 0; let d = 0; while (d < 9 && !C.any(c, flip ? r + 1 + d : r - 1 - d)) d++; let bed = false; if (d >= 6 && GROUND.has(s.mode)) for (let e = d; e < 16 && !bed; e++) bed = C.any(c, flip ? r + 1 + e : r - 1 - e);   // a jump over a pit with a floor in it
        row.push({ c, k, d: bed && !last ? 0 : d, m: s.mode }); }
      for (let i = 0; i <= row.length; i++) { const q = row[i]; if (q && q.d >= 6) { run.push(q); continue; }
        if (run.length >= K.HOLE_COLS && (run[0].c > c0 - 10) && !seen.has(run[0].c)) { seen.add(run[0].c); say("hole", run[0].k, `no ${path[run[0].k].grav < 0 ? "roof" : "floor"} for ${run.length} columns ${last ? "at the level's end" : "at the change to " + path[t].mode}`, run.length); }
        run = []; }
      } },

  // hazards in the air that do no job: from the route 0.15-0.9 s before them, let go / hold / tap / click early: does any of it end there?
  idle(L, say) { const { path, GD, level } = L, C = cellsOf(L), hz = [], list = []; const at = []; path.forEach((s, k) => { const c = Math.floor(s.x / 30); if (at[c] == null) at[c] = k; });
    for (const o of level.objects) { const d = GD.objInfo(o.id, o), p = o.props || {}; if (!d || d.kind !== "hazard" || +p[121] || +p[134] || +p[135] || o.y < 60) continue; const c = Math.floor(o.x / 30), r = Math.floor(o.y / 30), k = at[c]; if (k == null) continue;
      if ([-1, 0, 1].some(i => [-1, 0, 1].some(j => C.solid(c + i, r + j))) || Math.abs(path[k].y - o.y) > 150) continue;
      const g = hz.find(q => [...q.all].some(z => Math.abs(z.x - o.x) < 50 && Math.abs(z.y - o.y) < 50)); if (g) { g.all.add(o); continue; } hz.push({ x: o.x, y: o.y, k, all: new Set([o]) }); }
    for (const h of hz.filter(h => h.all.size < 4)) { let hit = false; for (let b = 36; b <= 216 && !hit; b += 30) { const t = Math.max(1, h.k - b); if (path[t].mode !== path[h.k].mode && b > 36) break;
        for (const how of [[], [{ a: t, b: 1e9 }], [{ a: t, b: t + 10 }], [{ a: t, b: t + 40 }], Array.from({ length: 12 }, (_, i) => ({ a: t + i * 40, b: t + i * 40 + 12 }))]) { const q = L.play(L.at(t), how, h.k + 60); if (q.dead && q.killer && h.all.has(q.killer) || (q.killer && Math.hypot(q.killer.x - h.x, q.killer.y - h.y) < 50)) { hit = true; break; } } }
      if (!hit) list.push(h); }
    L.air = { all: hz.length, idle: list.length }; for (const h of list) say("idle", h.k, `a hazard in the air ${Math.abs((h.y - path[h.k].y) / 30).toFixed(1)} blocks ${h.y > path[h.k].y ? "over" : "under"} the route that no mistake reaches`, 1); },

  flip(L, say) { const { path, P } = L; let i = 0; for (const q of stretches(path)) { if (!["ball", "spider", "swing"].includes(q.mode)) continue;
      for (let k = q.a + 24; k <= q.b; k++) { if (path[k].grav === path[k - 1].grav) continue; while (i < P.length && P[i].a < k - 4) i++; if (i < P.length && P[i].a <= k + 1 || P.some(p => p.a < k && p.b >= k - 1)) continue;   // his own click did it
        const last = P.filter(p => p.a < k).pop(); say("flip", k, last && k - last.a < 60 ? `a portal turns the ${q.mode} ${Math.round((k - last.a) * MS)} ms after his own click did` : `a portal turns the ${q.mode} for the player`, 1); } } },

  fast(L, say) { const { P, path } = L; for (let i = 1; i < P.length; i++) { const d = P[i].a - P[i - 1].a, m = path[P[i].a] && path[P[i].a].mode; if (m && !["ship", "wave"].includes(m) && d < K.FAST_S * TPS) say("fast", P[i - 1].a, `two ${m} clicks ${Math.round(d * MS)} ms apart`, 1); } },

  spike(L, say, o) { const { P, path, GD, w } = L, n = o.trials || 24, R = rng(7), heat = P.map(() => 0), tried = P.map(() => 0);
    // click modes: this click and the ones round it each NOISE_MS off; who dies before the click after next?
    P.forEach((p, i) => { const s = path[p.a]; if (FLY.has(s.mode)) return; const from = Math.max(0, (P[i - 1] ? P[i - 1].b + 1 : 0), p.a - 60), nx = P[i + 1], until = Math.min(L.end, nx ? nx.a - 8 : L.end, p.a + 1.5 * TPS);
      for (let j = 0; j < n; j++) { const d = Math.round(gauss(R) * K.NOISE_MS / MS), h = Math.round(gauss(R) * K.NOISE_MS / MS); const a = Math.max(from, p.a + d), b = Math.max(a + 2, p.b + d + (p.b - p.a > 30 ? h : 0)); const q = L.play(L.at(from), [{ a, b }], until); tried[i]++; if (q.dead) heat[i]++; } });
    // flying: a hand that sees where the route goes, FLY_LAG_MS late and FLY_NOISE units off, from the route's state every half second
    const lag = Math.round(K.FLY_LAG_MS / MS), fly = [];
    for (const q of stretches(path)) { if (!FLY.has(q.mode)) continue; for (let t = q.a + 2; t < q.b - 60; t += 120) { let dead = 0; for (let j = 0; j < n; j++) { const s = L.at(t); let held = false, off = gauss(R) * K.FLY_NOISE, seenY = s.y, seenV = s.vy, hist = [], press = false, cool = 0; const end = Math.min(q.b - 2, t + 180);
          while (!s.dead && !s.done && s.tick < end) { if (s.tick % 24 === 0) off = off * 0.6 + gauss(R) * K.FLY_NOISE * 0.8; hist.push([s.y, s.vy, s.grav]); if (hist.length > lag) [seenY, seenV] = hist.shift();
            const up = path[Math.min(L.end, s.tick + 10)].y + off, e = up - s.y; press = false; cool--;
            if (q.mode === "wave") { const want = held ? e > -3 : e > 3; press = want && !held; held = want; }
            else if (q.mode === "ship") { const pr = s.y + s.vy * 12 * 0.9, want = path[Math.min(L.end, s.tick + 24)].y + off > pr; const z = s.grav < 0 ? !want : want; press = z && !held; held = z; }
            else if (q.mode === "swing") { const N = 40, pr = s.y + 0.225 * (s.vy * N - Math.sign(s.grav) * 0.086 * N * N / 2), miss = path[Math.min(L.end, s.tick + N)].y + off - pr; held = false; if (cool <= 0 && (s.grav > 0 ? miss > 20 : miss < -20)) { press = held = true; cool = 30; } } // where this fall ends up, gravity and all (from lib/flyhand.js, PR 838)
            else { const pr = s.y + s.vy * 20, tgt = path[Math.min(L.end, s.tick + 24)].y + off; held = false; if (cool <= 0 && (s.grav > 0 ? pr < tgt - 14 : pr > tgt + 14)) { press = held = true; cool = 24; } }
            GD.step(w, s, { press, held }); }
          if (s.dead) { dead++; if (s.killer) L.killers.add(s.killer); } } fly.push({ t, v: dead / n, mode: q.mode }); } }
    const all = P.map((p, i) => tried[i] ? { t: p.a, v: heat[i] / tried[i], mode: path[p.a].mode } : null).filter(Boolean).concat(fly).sort((a, b) => a.t - b.t); L.heat = all;
    const med = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1] || 0; };
    for (const fam of [q => FLY.has(q.mode), q => !FLY.has(q.mode)]) { const list = all.filter(fam); let lastT = -1e9; list.forEach((q, i) => { const m = med(list.slice(Math.max(0, i - 12), i + 13).map(z => z.v)); if (q.v >= K.SPIKE_MIN && q.v > K.SPIKE_X * Math.max(m, 0.06)) { if (q.t - lastT < 300) { lastT = q.t; return; } lastT = q.t; say("spike", q.t, `${Math.round(q.v * 100)}% of imperfect players die here, ${Math.round(m * 100)}% around it`, +q.v.toFixed(2)); } }); } },
};

function find(L, o = {}) { const out = [], only = o.only || KINDS;
  for (const k of KINDS) { if (!only.includes(k)) continue; const t0 = Date.now(); CHECK[k](L, (kind, tick, text, n, to) => { const r = { kind, t: +(tick / TPS).toFixed(2), ...(to ? { to: +(to / TPS).toFixed(2) } : {}), block: +L.block(tick).toFixed(1), mode: L.path[Math.min(L.end, Math.round(tick))].mode, text, n }; out.push(r); if (o.say) o.say(r); }, o); if (o.time) o.time(k, Date.now() - t0); }
  return out.sort((a, b) => a.t - b.t); }
module.exports = { open, fromLevel, find, stretches, room, KINDS, K };

if (require.main === module) { const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const f = a.find(x => /\.(gdlvl|json\.gz)$/.test(x)); if (!f) { console.log("usage: node tools/awkward.js <level.gdlvl | row.json.gz> [--only trap,ignore] [--trials 24] [--json out.json]"); process.exit(1); }
  const L = open(f, { route: arg("--route") }); console.log(`${L.name}: ${(L.end / TPS).toFixed(1)} s, ${L.P.length} presses, the route ${L.clears ? "clears" : "DIES at " + (L.end / TPS).toFixed(2) + " s"}`);
  const R = find(L, { only: arg("--only") && arg("--only").split(","), trials: +(arg("--trials") || 24), say: r => console.log(`${r.kind.padEnd(8)} block ${String(r.block).padStart(7)}  ${r.t.toFixed(2).padStart(7)} s  ${r.mode.padEnd(6)} ${r.text}`), time: (k, ms) => console.log(`  -- ${k}: ${(ms / 1000).toFixed(1)} s`) });
  const by = {}; for (const r of R) by[r.kind] = (by[r.kind] || 0) + 1; console.log(`${R.length} awkward spots (${(R.length / (L.end / TPS / 60)).toFixed(1)} a minute): ${Object.entries(by).map(([k, n]) => k + " " + n).join(", ")}`);
  if (arg("--json")) fs.writeFileSync(arg("--json"), JSON.stringify({ name: L.name, dur: +(L.end / TPS).toFixed(2), clears: L.clears, spots: R }, null, 1)); }
