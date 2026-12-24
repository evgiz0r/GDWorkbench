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
//   spike    imperfect players (each input NOISE_MS off, flying modes flown by an unsteady hand) die here far more often than around it
//   double   a mode that lasts under a second, two mode portals back to back ("some double swing portal, one after the other")
//   useless  a click that changes nothing: the route clears without it
//   ignore   no input / a button held / lazy taps live past MISS_N or more of the route's clicks ("gameplay exists but I don't need it")
//   unseen   the place a click sends the player to is outside the picture when they have to decide ("we don't see where we need to dash")
//   slide    a wave gliding level with room to fly ("sliding way too much with no reason")
//   open     a ship / wave / swing / ufo with no walls near: nothing to do ("the ship is too open")
//   hole     no floor under a grounded mode, or a corridor that stops, for a few columns at a mode change or at the level's end
//   idle     a saw or spike hanging in the air near the route that no mistake ever reaches ("a lot of spikes in the air", "random saws")
//   free     clicks with no timing in them ("too free"): 300 ms and more to press in; a flown part a rough hand cannot die in, not
//            even with every input LATE_MS late or early
//   same     turn after turn at the same two heights ("same height, same gameplay")
//   noflip   7 s and more of a cube / robot / ship / wave / ufo part with gravity never turning ("not even one reverse")
//   short    a part over in under 4 s and 3 clicks ("section way too short")
//   wait     nothing to do across a change of mode ("too long before the first jump")
//   drop     a leap far down on to the first blocks of the next place ("too blind, can't see where you go")
//   rush     a hazard right after a slope ends ("if there is a slope and you instantly die")
//   bare     held up by GD's ground or a band's edge, no block drawn there ("riding a roof without a structure")
//   flip     a portal turns the gravity of a ball / spider / swing: the one thing its click is for, done for the player ("portals replace a click")
//   out      a careless hand gets to the far side of a wall and lives there: under or over the whole picture (PR 836: a wave that let go
//            fell out through a gap in the hidden edge and flew below everything)
//   pit      a flown part whose floor or roof goes away for a moment ("weird holes" at joins; a 24-row hole dug for a second of grace)
//   lost     something moves, turns or teleports and the player cannot see in time where play goes on ("not obvious where the gameplay is
//            going to continue"): the floor of the next landing slides or fades in when they are already in the air; a click needed at once
//            after a mirror, a turn round or a teleport; a turn round in empty air; a hidden player on floors that are not drawn
//   fast     two clicks closer than FAST_S that both have to happen ("impossible double click")
// Module: open(file, {events}) -> L; find(L, {only, trials, say}) -> [{kind, t, block, mode, text, n}].
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const TPS = 240, MS = 1000 / TPS, STEP = 30;
const K = {
  READ_MS: 260, BEYOND: 24, TRAP_SHARE: 0.35, TRAP_MS: 50, NOISE_MS: 26, FLY_NOISE: 7, SPIKE_X: 3, SPIKE_MIN: 0.3,
  DOUBLE_S: 1, MISS_N: 3, IGNORE_S: 0.8, SEE_S: 0.2, LEAD_S: 0.5, SEE_MARGIN: 15, HOLD_N: 5, HOLD_S: 1.5, SLIDE_S: 0.18, SLIDE_ROWS: 2.5, OPEN_ROWS: 8, OPEN_S: 1, HOLE_COLS: 2, FAST_S: 0.13,
  FREE_MS: 300, FREE_ONE_MS: 450, IDLE_N: 3, IDLE_S: 5, SAME_UNITS: 20, SAME_TURNS: 7, SAME_S: 2.5, NOFLIP_S: 7, SHORT_S: 4, WAIT_S: 1.2, FIRST_S: 0.75, DROP_ROWS: 2.5, RUSH_S: 0.35, BARE_S: 0.25, LATE_MS: 100, OUT_S: 0.5, OUT_EVERY: 60, OUT_LOOK: 2.5, PIT_ROWS: 14, PIT_X: 2.5, PIT_S: 0.15,
  THERE_S: 0.5, THERE_UNITS: 10, THERE_BEFORE_S: 0.15, THERE_MOST_S: 0.8, SOON_S: 0.7, TURN_WALL: 4, HIDDEN_N: 5,
};
const FLY = new Set(["ship", "ufo", "wave", "swing"]), GROUND = new Set(["cube", "robot", "ball", "spider"]);
const KINDS = ["trap", "spike", "double", "useless", "ignore", "unseen", "slide", "open", "hole", "idle", "flip", "fast", "free", "same", "noflip", "short", "wait", "drop", "rush", "bare", "out", "pit", "lost"];

function open(file, o = {}) {
  const io = require("./io.js"), { GD } = io; let level, events = o.events, name = path.basename(file), levelStr;
  if (/\.json\.gz$/.test(file)) { const r = JSON.parse(zlib.gunzipSync(fs.readFileSync(file))); levelStr = r.level; name = r.name; events = events || (r.solution || {}).events; }
  else { const R = io.readGdlvl(file); levelStr = R.levelStr; name = R.name; if (!events) { const f = [o.route, file.replace(/\.gdlvl$/, ".route.json"), file.replace(/\.gdlvl$/, ".planned.json")].find(q => q && fs.existsSync(q));
    if (f) { const j = JSON.parse(fs.readFileSync(f, "utf8")); events = j.events || j; } else { const c = require("./solutions.js").get(levelStr, true); events = c && c.events; } } }
  level = GD.parseLevel(levelStr);
  if (!Array.isArray(events)) throw new Error(name + ": no route");
  return fromLevel(GD, level, events, { name, file, ...(o.at ? { within: o.at } : {}) });   // o.at(tick): only the moments it says yes to
}

// the world, the route as held spans, every state of the run, and a full state every STEP ticks to start replays from
function fromLevel(GD, level, events, extra = {}) {
  // the play world: thousands of short runs, and none of them asks what the deco does (GD.playWorld; on the full Hellgate 40x faster)
  const w = GD.playWorld(GD.makeWorld(level.objects, level.header)), P = [], ev = events.slice().sort((a, b) => a.tick - b.tick);
  for (const e of ev) if (e.type === "press") P.push({ a: e.tick, b: e.tick + 1 }); else if (P.length) P[P.length - 1].b = Math.max(P[P.length - 1].a + 1, e.tick);
  const clone = s => GD.cloneState(s);
  const snap = [], path = []; let s = GD.startState(w), k = 0; path.push(clone(s));
  while (!s.dead && !s.done && s.tick < 3e5) { const t = s.tick; if (t % STEP === 0) snap[t / STEP] = clone(s);
    while (k < P.length && P[k].b <= t) k++; const p = P[k], held = !!p && t >= p.a && t < p.b;
    GD.step(w, s, { press: held && t === p.a, held }); path.push(clone(s)); }
  while (P.length && P[P.length - 1].a >= path.length - 1) P.pop();   // a route that dies: the clicks after it say nothing
  const L = { GD, level, w, P, ev, snap, path, clone, killers: new Set(), clears: !!s.done, end: path.length - 1, within: () => true, ...extra };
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

// a person's hand flying the route from tick t to `end`: aims `noise` units off it, the error drifting; the state it ends in
function fly(L, mode, t, end, R, noise) { const { GD, w, path } = L, s = L.at(t); let held = false, off = gauss(R) * noise, press = false, cool = 0, down = 0; const click = mode === "ufo" ? require("../lib/flyhand.js").clicks(path, s, R) : null;
  while (!s.dead && !s.done && s.tick < end) { if (s.tick % 24 === 0) off = off * 0.6 + gauss(R) * noise * 0.8;
    const up = path[Math.min(L.end, s.tick + 10)].y + off, e = up - s.y; press = false; cool--;
    if (mode === "wave") { const want = held ? e > -3 : e > 3; press = want && !held; held = want; }
    else if (mode === "ship") { const pr = s.y + s.vy * 12 * 0.9, want = path[Math.min(L.end, s.tick + 24)].y + off > pr; const z = s.grav < 0 ? !want : want; press = z && !held; held = z; }
    else if (mode === "swing") { const N = 40, pr = s.y + 0.225 * (s.vy * N - Math.sign(s.grav) * 0.086 * N * N / 2), miss = path[Math.min(L.end, s.tick + N)].y + off - pr; held = false; if (cool <= 0 && (s.grav > 0 ? miss > 20 : miss < -20)) { press = held = true; cool = 30; } } // where this fall ends up, gravity and all (from lib/flyhand.js, PR 838)
    else if (click) { press = click(s); if (press) down = 10; held = down-- > 0; }
    else { const pr = s.y + s.vy * 20, tgt = path[Math.min(L.end, s.tick + 24)].y + off; held = false; if (cool <= 0 && (s.grav > 0 ? pr < tgt - 14 : pr > tgt + 14)) { press = held = true; cool = 24; } }
    GD.step(w, s, { press, held }); } return s; }

// the level as the viewer draws it, along the route
const viewOf = L => L.view || (L.view = require("./sceneview.js").prepare(L.file, { events: L.ev, R: { level: L.level, name: L.name } }));

const CHECK = {
  // every moment a player could take this jump: which of them clear the thing it is for, and how many of those then die further on
  trap(L, say) { const { P, path } = L, span = Math.round(K.READ_MS / MS); L.traps = [];
    P.forEach((p, i) => { const s = path[p.a]; if (!s || !L.within(p.a) || !s.grounded || (s.mode !== "cube" && s.mode !== "robot")) return;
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
    P.forEach((p, i) => { const s = L.path[p.a]; if (!L.within(p.a)) return; if (FLY.has(s.mode) && s.mode !== "ufo" && s.mode !== "swing") return;
      const rest = P.slice(i + 1), nx = rest[0], q = L.at(p.a); L.play(q, [], nx ? nx.a : L.end); if (q.dead) return;
      // back on the route's own state, or on to the end of the level, with every later input as it is
      let ok = same(q, q.tick); if (!ok) { L.play(q, rest, L.end + 5, z => (z.tick % 24 === 0 && same(z, z.tick) ? (ok = true) : false)); ok = ok || q.done; }
      if (ok) say("useless", p.a, "a click that changes nothing: the level clears without it", 1); }); },

  ignore(L, say) { const { P, path } = L; let covered = -1;
    for (let t = STEP; t < L.end - TPS; t += STEP) { if (t < covered || !L.within(t)) continue; const best = { n: 0 };
      for (const how of ["nothing", "holding", "lazy taps"]) { if (how === "lazy taps" && FLY.has(path[t].mode)) continue;
        const spans = how === "nothing" ? [] : how === "holding" ? [{ a: t, b: 1e9 }] : Array.from({ length: 40 }, (_, i) => ({ a: t + i * 96, b: t + i * 96 + 12 }));
        const q = L.play(L.at(t), spans, L.end), e = q.done ? L.end : q.tick; const m = path[t].mode; let to = t; while (to < e && path[to] && path[to].mode === m) to++;   // inside the part it starts in
        const n = P.filter(p => p.a >= t && p.a < to - 24).length; const mine = how === "lazy taps" ? Math.ceil((to - t) / 96) : 0;
        if (n - mine > best.n) Object.assign(best, { n: n - mine, all: n, how, to, end: to < e || q.done }); }
      const jumper = path[t].mode === "cube" || path[t].mode === "robot", easy = best.how === "holding" && jumper;   // a held run of jumps is a normal thing up to a point
      if (best.n >= (easy ? K.HOLD_N : K.MISS_N) && best.to - t >= (easy ? K.HOLD_S : K.IGNORE_S) * TPS) { say("ignore", t, `${best.how} lives ${((best.to - t) / TPS).toFixed(1)} s, past ${best.all} of the route's clicks, ${best.end ? "to the end of the part" : "then dies"}`, best.n, best.to); covered = best.to; } } },

  // the place the player comes down (or a dash ends): in the picture SEE_S before the click that sends them there, and LEAD_S before
  // they arrive. The view is GD's own camera with its zoom and offsets (tools/sceneview.js); places in world coordinates, so turned play (2900) counts too.
  unseen(L, say) { const V = viewOf(L), { P, path } = L, memo = {}, view = t => memo[t] || (memo[t] = V.view(t / TPS, V.state(t / TPS)));
    let click = 0, was = true, dash = false; for (let k = 1; k < L.end; k++) { const s = path[k]; while (click < P.length && P[click].a < k) click++;
      const land = s.grounded && !was && !FLY.has(s.mode), stop = dash && !s.dashing; was = s.grounded; dash = s.dashing; if (!land && !stop) continue;
      const p = P[click - 1], m = K.SEE_MARGIN, out = t => { const v = view(Math.max(0, Math.round(t / 6) * 6)); const [X, Y] = L.GD.worldXY(s), d = { above: Y + m - v.y1, below: v.y0 - (Y - m), "right of": X - m - v.x1, "left of": v.x0 - X - m }; const w = Object.keys(d).reduce((a, b) => d[a] > d[b] ? a : b); return d[w] > 0 ? { w, n: d[w] / 30 } : null; };
      let lead = 0; while (lead < K.LEAD_S * TPS && !out(k - lead - 12)) lead += 12; const at = p && k - p.a < 2 * TPS && p.a > 30 ? out(p.a - K.SEE_S * TPS) : null;
      if (lead < K.LEAD_S * TPS && k > K.LEAD_S * TPS) say("unseen", p ? p.a : k, `${stop ? "where the dash ends" : "the landing"} comes into the picture only ${(lead / TPS).toFixed(2)} s before the player is there`, +(lead / TPS).toFixed(2));
      else if (at && at.w !== "right of" && at.w !== "left of") say("unseen", p.a, `${stop ? "the dash ends" : "the landing is"} ${at.n.toFixed(1)} blocks ${at.w} the picture ${K.SEE_S * 1000} ms before the click`, +at.n.toFixed(1)); } },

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
    L.air = { all: hz.length, idle: list.length }; list.sort((a, b) => a.k - b.k);   // one is dressing; several close together read as strewn about
    for (let i = 0; i < list.length;) { let j = i; while (j + 1 < list.length && list[j + 1].k - list[j].k < K.IDLE_S * TPS / 2 && list[j + 1].k - list[i].k < K.IDLE_S * TPS) j++; if (j - i + 1 >= K.IDLE_N) say("idle", list[i].k, `${j - i + 1} hazards in the air in ${((list[j].k - list[i].k) / TPS).toFixed(1)} s that no mistake reaches`, j - i + 1, list[j].k); i = j + 1; } },

  flip(L, say) { const { path, P } = L; let i = 0; for (const q of stretches(path)) { if (!["ball", "spider", "swing"].includes(q.mode)) continue;
      for (let k = q.a + 24; k <= q.b; k++) { if (path[k].grav === path[k - 1].grav) continue; while (i < P.length && P[i].a < k - 4) i++; if (i < P.length && P[i].a <= k + 1 || P.some(p => p.a < k && p.b >= k - 1)) continue;   // his own click did it
        const last = P.filter(p => p.a < k).pop(); say("flip", k, last && k - last.a < 60 ? `a portal turns the ${q.mode} ${Math.round((k - last.a) * MS)} ms after his own click did` : `a portal turns the ${q.mode} for the player`, 1); } } },

  fast(L, say) { const { P, path } = L; for (let i = 1; i < P.length; i++) { const d = P[i].a - P[i - 1].a, m = path[P[i].a] && path[P[i].a].mode; if (m && !["ship", "wave"].includes(m) && d < K.FAST_S * TPS) say("fast", P[i - 1].a, `two ${m} clicks ${Math.round(d * MS)} ms apart`, 1); } },

  spike(L, say, o) { const { P, path, GD, w } = L, n = o.trials || 24, R = rng(7), heat = P.map(() => 0), tried = P.map(() => 0);
    // click modes: this click and the ones round it each NOISE_MS off; who dies before the click after next?
    P.forEach((p, i) => { const s = path[p.a]; if (FLY.has(s.mode)) return; const from = Math.max(0, (P[i - 1] ? P[i - 1].b + 1 : 0), p.a - 60), nx = P[i + 1], until = Math.min(L.end, nx ? nx.a - 8 : L.end, p.a + 1.5 * TPS);
      for (let j = 0; j < n; j++) { const d = Math.round(gauss(R) * K.NOISE_MS / MS), h = Math.round(gauss(R) * K.NOISE_MS / MS); const a = Math.max(from, p.a + d), b = Math.max(a + 2, p.b + d + (p.b - p.a > 30 ? h : 0)); const q = L.play(L.at(from), [{ a, b }], until); tried[i]++; if (q.dead) heat[i]++; } });
    // flying: a hand that sees where the route goes, FLY_LAG_MS late and FLY_NOISE units off, from the route's state every half second
    const FH = require("../lib/flyhand.js"), fly = [];   // the one flying hand, the generators use it too
    for (const q of stretches(path)) { if (!FLY.has(q.mode)) continue; for (let t = q.a + 2; t < q.b - 60; t += 120) { let dead = 0; for (let j = 0; j < n; j++) { const s = FH.fly(GD, w, path, q.mode, L.at(t), Math.min(q.b - 2, t + 180), R);
          if (s.dead) { dead++; if (s.killer) L.killers.add(s.killer); } } fly.push({ t, v: dead / n, mode: q.mode }); } }
    const all = P.map((p, i) => tried[i] ? { t: p.a, v: heat[i] / tried[i], mode: path[p.a].mode } : null).filter(Boolean).concat(fly).sort((a, b) => a.t - b.t); L.heat = all;
    const med = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1] || 0; };
    for (const fam of [q => FLY.has(q.mode), q => !FLY.has(q.mode)]) { const list = all.filter(fam); let lastT = -1e9; list.forEach((q, i) => { const m = med(list.slice(Math.max(0, i - 12), i + 13).map(z => z.v)); if (q.v >= K.SPIKE_MIN && q.v > K.SPIKE_X * Math.max(m, 0.06)) { if (q.t - lastT < 300) { lastT = q.t; return; } lastT = q.t; say("spike", q.t, `${Math.round(q.v * 100)}% of imperfect players die here, ${Math.round(m * 100)}% around it`, +q.v.toFixed(2)); } }); } },

  // clicks without a timing: FREE_MS and more in which the click leaves the player where the route is at the next one. A flown
  // part is free where a hand three times as rough as a person's never dies AND the route's own inputs LATE_MS late, or early, live too:
  // walls that can be touched let any hand live that steers, so the hand alone called corridors free that do ask for timing.
  free(L, say) { const { P, path } = L, R = rng(11), run = [], flush = () => { if (run.length > 1 || (run.length && run[0].ms >= K.FREE_ONE_MS)) say("free", run[0].t, `${run.length > 1 ? run.length + " clicks in a row" : "a click"} with ${Math.min(...run.map(r => r.ms))} ms${run.length > 1 ? " or more" : ""} to press in`, run.length, run[run.length - 1].t); run.length = 0; };
    P.forEach((p, i) => { const s = path[p.a], nx = P[i + 1]; if (FLY.has(s.mode) || !nx || p.b - p.a > 60) return flush();
      const from = P[i - 1] ? P[i - 1].b + 1 : 1, b = path[nx.a], good = d => { const a = p.a + d; if (a <= from || a + 2 >= nx.a) return false; const q = L.play(L.at(Math.min(a, p.a)), [{ a, b: a + p.b - p.a }], nx.a); return !q.dead && q.mode === b.mode && q.grav === b.grav && q.grounded === b.grounded && Math.abs(q.y - b.y) < 2; };
      let lo = 0, hi = 0; while (lo > -60 && good(lo - 6)) lo -= 6; while (hi < 60 && good(hi + 6)) hi += 6; const ms = Math.round((hi - lo) * MS); if (ms >= K.FREE_MS) run.push({ t: p.a, ms }); else flush(); }); flush();
    for (const q of stretches(path)) { if (!FLY.has(q.mode)) continue; let a = -1, last = -1; const done = () => { if (a >= 0 && last - a >= 240) say("free", a, `${q.mode} for ${((last - a + 120) / TPS).toFixed(1)} s where even a rough hand hits nothing`, +((last - a + 120) / TPS).toFixed(1), last + 120); a = -1; };
      for (let t = q.a + 2; t < q.b - 60; t += 120) { let dead = 0; for (let j = 0; j < 8; j++) if (fly(L, q.mode, t, Math.min(q.b - 2, t + 180), R, 3 * K.FLY_NOISE).dead) dead++;
        for (const d of [1, -1]) { if (dead) break; const o = Math.round(d * K.LATE_MS / MS); if (L.play(L.at(t), P.filter(p => p.a + o >= t && p.a < q.b).map(p => ({ a: p.a + o, b: p.b + o })), Math.min(q.b - 2, t + 240)).dead) dead++; } if (!dead) { if (a < 0) a = t; last = t; } else done(); } done(); } },

  // the same thing over and over: 3 s and more in one mode whose turns all come at the same two heights
  same(L, say) { const { path } = L; for (const q of stretches(path)) { const T = []; let dir = 0, hi = q.a; for (let k = q.a + 1; k <= q.b; k++) { const d = Math.sign(+(path[k].y - path[hi].y).toFixed(1)); if (!dir) { if (d) { dir = d; hi = k; } continue; } if (d === dir) hi = k; else if (d && Math.abs(path[k].y - path[hi].y) > 12) { T.push({ k: hi, y: path[hi].y, up: dir > 0 }); dir = -dir; hi = k; } }
      let a = 0; const even = (i, j) => [true, false].every(u => { const Y = T.slice(i, j + 1).filter(z => z.up === u).map(z => z.y); return Math.max(...Y) - Math.min(...Y) <= K.SAME_UNITS; });
      for (let j = 1; j <= T.length; j++) { if (j < T.length && even(a, j)) continue; if (j - a >= K.SAME_TURNS && T[j - 1].k - T[a].k >= K.SAME_S * TPS) { say("same", T[a].k, `${q.mode}: ${j - a} turns in a row at the same two heights, ${((T[j - 1].k - T[a].k) / TPS).toFixed(1)} s`, j - a, T[j - 1].k); a = j - 1; } while (a < j && j < T.length && !even(a, j)) a++; } } },

  noflip(L, say) { const { path } = L; for (const q of stretches(path)) { if (["ball", "spider", "swing"].includes(q.mode)) continue; let a = q.a; for (let k = q.a + 1; k <= q.b + 1; k++) if (k > q.b || path[k].grav !== path[k - 1].grav) { if (k - a >= K.NOFLIP_S * TPS) say("noflip", a, `${q.mode} for ${((k - a) / TPS).toFixed(1)} s with gravity never turning`, +((k - a) / TPS).toFixed(1), k); a = k; } } },

  short(L, say) { const S = stretches(L.path); S.forEach((q, i) => { if (!i || i === S.length - 1) return; const d = (q.b - q.a) / TPS, n = L.P.filter(p => p.a >= q.a && p.a < q.b).length; if (d >= K.DOUBLE_S && d < K.SHORT_S && n <= 3) say("short", q.a, `${q.mode} is over after ${d.toFixed(1)} s and ${n} clicks`, n, q.b); }); },

  // a change of mode the player waits through: the last input before it to the first one after it
  wait(L, say) { const { P } = L, S = stretches(L.path); S.slice(1).forEach(q => { const nx = P.find(p => p.a >= q.a), pv = P.filter(p => p.a < q.a).pop(); if (!nx || !pv || pv.b > q.a) return; const after = (nx.a - q.a) / TPS, all = (nx.a - pv.b) / TPS; if (all >= K.WAIT_S || after >= K.FIRST_S) say("wait", pv.b, `${all.toFixed(1)} s with nothing to do across the change to ${q.mode}, the first click ${after.toFixed(1)} s after it`, +all.toFixed(1), nx.a); }); },

  // a leap whose end cannot be judged: far down, on to the first block of the next place
  drop(L, say) { const { P, path } = L, C = cellsOf(L); let up = 0; for (let k = 1; k < L.end; k++) { const s = path[k], b = path[k - 1]; if (FLY.has(s.mode) || s.mode === "ball" || s.mode === "spider") { up = k; continue; } if (s.grounded) { if (!b.grounded && k - up > 0.5 * TPS && path[up].mode === s.mode) { const g = s.grav < 0 ? -1 : 1, d = (path[up].y - s.y) * g / 30, c = Math.floor(s.x / 30), r = Math.floor(s.y / 30) - g; let n = 0; while (n < 4 && (C.solid(c - n, r) || (n === 0 && C.solid(c + 1, r)))) n++;
            if (d >= K.DROP_ROWS && n <= 2) say("drop", up, `a leap ${d.toFixed(0)} rows down on to the first blocks of the next place`, +d.toFixed(1), k); } up = k; } } },

  // up (or down) a slope with no click: how long after its end until something kills? Asked of every slope by the route, also the ones the
  // route jumps over: a player who comes down a bit earlier stands on them.
  rush(L, say) { const { path, level, GD } = L; let k = 1; const sl = level.objects.map(o => ({ o, d: GD.objInfo(o.id, o) })).filter(q => q.d && q.d.kind === "slope" && [0, 180].includes(Math.abs(q.o.rot || 0))).sort((a, b) => a.o.x - b.o.x), seen = [];
    for (const { o, d } of sl) { const turn = Math.abs(o.rot || 0) === 180, ceil = !!o.flipY !== turn, right = !!o.flipX !== turn, x0 = o.x - d.hit.w / 2 - 18; while (k < L.end && path[k].x < x0) k++; if (k >= L.end || x0 < 30) continue;
      const r = path[k], h = r.mini ? 9 : 15; if (FLY.has(r.mode) || (r.grav < 0) !== ceil || Math.abs(r.y - o.y) > 135 || seen.some(x => Math.abs(x - o.x) < 90)) continue;
      const q = L.at(k), face = (right ? 1 : -1) * d.hit.h / 2; Object.assign(q, { y: o.y + (ceil ? -1 : 1) * (face + h), vy: 0, grounded: true, onSlope: false, dashing: false, buffered: false }); let on = 0;
      L.play(q, [], k + 2 * TPS, z => { if (z.onSlope) on = z.tick; return on ? z.tick - on > K.RUSH_S * TPS : z.tick - k > 30; });
      if (on && q.dead && q.killer && q.tick - on <= K.RUSH_S * TPS) { seen.push(o.x); say("rush", k, `without a jump ${what(q.killer)} kills ${Math.round((q.tick - on) * MS)} ms after the slope at block ${Math.floor(o.x / 30)} ends`, Math.round((q.tick - on) * MS)); } } },

  // held up by nothing that is drawn: GD's own ground, or the edge of the mode's band
  bare(L, say) { for (const r of require("./bandride.js").rides(L.w, L.path)) if (r.i1 - r.i0 >= K.BARE_S * TPS) say("bare", r.i0, `${r.mode} on the ${r.e} for ${((r.i1 - r.i0) / TPS).toFixed(1)} s, no block there`, +((r.i1 - r.i0) / TPS).toFixed(1), r.i1); },

  // out of the picture: from every quarter second, five careless hands; one that is OUT_S on the far side of a wall from the route, with
  // nothing further out to hold it in, has found a way past the whole level. (tools/escape.js asks how far off the route a player gets.)
  out(L, say) { const { path, P } = L, C = cellsOf(L), col = []; path.forEach((s, k) => { const c = Math.floor(s.x / 30); if (!col[c]) col[c] = { lo: 1e9, hi: -1e9 }; const r = Math.floor(s.y / 30); col[c].lo = Math.min(col[c].lo, r); col[c].hi = Math.max(col[c].hi, r); });
    const beyond = s => { const c = Math.floor(s.x / 30), r = Math.floor(s.y / 30), b = col[c]; if (!b || (r >= b.lo - 1 && r <= b.hi + 1)) return 0; const g = r > b.hi ? 1 : -1; let wall = false; for (let q = r - g; g > 0 ? q > b.hi : q < b.lo; q -= g) if (C.any(c, q)) { wall = true; break; }
      if (!wall) return 0; for (let q = r + g, n = 0; n < 14; q += g, n++) if (C.any(c, q)) return 0; return g; };
    const seen = []; const stop = P.length ? P[P.length - 1].b : L.end; for (let t = K.OUT_EVERY; t < stop; t += K.OUT_EVERY) { if (!L.within(t)) continue; const taps = (gap, len) => Array.from({ length: Math.ceil(K.OUT_LOOK * TPS / gap) }, (_, i) => ({ a: t + i * gap, b: t + i * gap + len }));
      for (const [how, spans] of [["letting go", []], ["holding", [{ a: t, b: 1e9 }]], ["tapping fast", taps(30, 12)], ["tapping slowly", taps(96, 20)], ["one long press", [{ a: t, b: t + 60 }]]]) { let from = -1, side = 0, hit = null;
        L.play(L.at(t), spans, Math.min(L.end, t + K.OUT_LOOK * TPS), z => { const g = beyond(z); if (g !== side || !g) { side = g; from = z.tick; } if (g && z.tick - from >= K.OUT_S * TPS) hit = { x: z.x, tick: from, g }; return !!hit; });
        if (hit && hit.tick < stop && !seen.some(q => q.g === hit.g && Math.abs(q.x - hit.x) < 900)) { seen.push(hit); say("out", t, `${how} gets ${hit.g > 0 ? "over" : "under"} the whole picture and lives there, from block ${Math.floor((hit.x) / 30)}`, 1, hit.tick); } } } },

  // a flown part whose floor or roof goes away for a moment: a shaft at a join, a hole dug for a second of grace. Dips closer than half a
  // second apart are one spot; a part that is wide all along is "open", not this.
  pit(L, say) { const { path } = L, far = 40; for (const q of stretches(path)) { if (!FLY.has(q.mode)) continue; const rows = []; for (let k = q.a; k <= q.b; k += 6) rows.push(room(L, path[k].x, path[k].y, far)); const med = rows.map(r => r.all).sort((a, b) => a - b)[rows.length >> 1]; if (med >= K.OPEN_ROWS + 4) continue;
      const deep = rows.map(r => r.all >= Math.max(K.PIT_ROWS, K.PIT_X * med)), run = [];
      for (let i = 0; i < rows.length; i++) if (deep[i]) { const l = run[run.length - 1]; if (l && (i - l.b) * 6 < 0.5 * TPS) { l.b = i; l.n++; } else run.push({ a: i, b: i, n: 1 }); }
      for (const r of run) { const d = r.n * 6 / TPS; if (d < K.PIT_S) continue; const cut = rows.slice(r.a, r.b + 1), up = Math.max(...cut.map(z => z.up)), dn = Math.max(...cut.map(z => z.down)), n = Math.max(up, dn), side = up > dn ? "roof" : "floor";
        say("pit", q.a + r.a * 6, n >= far ? `no ${side} at all for ${d.toFixed(2)} s of the ${q.mode}, in a part ${med} rows high` : `the ${side} is ${n} rows away for ${d.toFixed(2)} s of the ${q.mode}, in a part ${med} rows high`, Math.min(n, far), q.a + r.b * 6); } } },
  // where play goes on, at every landing and every turn of the picture or the run: is the floor there, drawn, before the player leaves the
  // last one? Asked of the solid under the feet and of what is drawn at its edge, whichever comes last; a landing nothing moves is not asked.
  lost(L, tell) { const spots = [], say = (...a) => spots.push(a), { path, P, GD } = L, V = viewOf(L), G = V.V, objs = V.objs, VF = GD.VFX, near = new Map(), moving = [], at = k => GD.worldXY(path[Math.max(0, Math.min(L.end, k))]), memo = new Map(), st = k => { k = Math.max(0, Math.round(k / 12) * 12); if (!memo.has(k)) memo.set(k, V.state(k / TPS)); return memo.get(k); };
    objs.forEach((o, i) => { const d = GD.objInfo(o.id, o); if (!d || !d.hit || (d.kind !== "solid" && d.kind !== "slope") || (o.props && o.props[121] === "1")) return; const e = { i, o, w: d.hit.w / 2, h: d.hit.h / 2 };
      if ((G.groups[i] || []).some(g => G.move[g] || G.rot[g] || G.follow[g] || G.toggle[g] || G.alpha[g])) moving.push(e); else for (let c = Math.floor((o.x - e.w - 15) / 90); c <= Math.floor((o.x + e.w + 15) / 90); c++) { if (!near.has(c)) near.set(c, []); near.get(c).push(e); } });
    // for how long before tick k an object has been where it is at k, and to be seen (up to a second and a half)
    const since = (i, k, seen) => { const o = objs[i], p = VF.pose(G, st(k), o, i); let n = 0; if (!p) return 0; for (; n < 1.5 * TPS; n += 12) { const Z = st(k - n - 12), q = VF.pose(G, Z, o, i); if (!q || Math.hypot(q.x - p.x, q.y - p.y) > K.THERE_UNITS || (seen && V.alphaOf(i, Z) < 0.3)) break; } return n; };
    const hidden = k => { let h = false; for (const e of G.hideP || []) if (e.t * TPS <= k) h = e.hide; return h; }, blind = [];
    // the background slides past behind the floor: a thing that goes on moving after the landing is no floor
    const rests = (i, k) => { const a = VF.pose(G, st(k), objs[i], i); return !!a && [12, 36].every(n => { const b = VF.pose(G, st(k + n), objs[i], i); return b && Math.hypot(b.x - a.x, b.y - a.y) < 1; }); };
    const touches = (e, q, x, y) => Math.abs(q.x - x) < e.w + 14 && Math.abs(q.y - y) < e.h + 7;
    let launch = 0; for (let k = 1; k < L.end; k++) { const s = path[k], q = path[k - 1]; if (!s.grounded && q.grounded) launch = k - 1; if (!s.grounded || q.grounded || FLY.has(s.mode)) continue;
      const [x, y] = at(k), side = s.hd > 1 ? 0 : s.grav < 0 ? -1 : 1, h = s.mini ? 9 : 15, fy = y - side * h; if (!side) continue;
      let there = Infinity; if (!(near.get(Math.floor(x / 90)) || []).some(e => touches(e, e.o, x, fy))) { const S = st(k), under = moving.filter(e => { if (Math.abs(e.o.x - x) > 1500) return false; const p = VF.pose(G, S, e.o, e.i); return p && touches(e, p, x, fy); }); if (under.length) there = Math.max(...under.map(e => since(e.i, k))); }
      const S = st(k), drawn = V.inView(k / TPS, S, { x0: x - 20, x1: x + 20, y0: fy - 20, y1: fy + 20 }).filter(e => e.a > 0.3 && e.w >= 8 && Math.abs(e.q.y + side * e.h - fy) < 10 && Math.abs(e.q.x - x) < e.w + 10 && (hidden(k) || rests(e.i, k))); let seen = 0; for (const e of drawn) { seen = Math.max(seen, since(e.i, k, true)); if (seen >= 1.5 * TPS) break; }
      if (hidden(k)) { if (seen < K.THERE_S * TPS) blind.push(k); continue; }   // a hidden player: what is seen is a drawn copy somewhere else
      if (drawn.length) there = Math.min(there, seen); const air = k - launch, need = Math.max(K.THERE_S * TPS, Math.min(K.THERE_MOST_S * TPS, air + K.THERE_BEFORE_S * TPS));
      if (air > 0.12 * TPS && there < need) say("lost", launch, `the floor they land on is in place only ${(there / TPS).toFixed(2)} s before they are on it, ${there < air ? "after they left the last one" : "too late to plan for"}`, +(1 - there / need).toFixed(2), k); }
    for (let i = 0; i < blind.length;) { let j = i; while (j + 1 < blind.length && blind[j + 1] - blind[j] < 5 * TPS) j++; if (j - i + 1 >= K.HIDDEN_N) say("lost", blind[i], `${j - i + 1} landings of a hidden player on floors that are not drawn there: what is seen is a copy, not the play`, 0.5, blind[j]); i = j + 1; }
    // the picture mirrored, the run turned back on itself, a teleport: a first click that comes at once and is needed. A quarter turn is not
    // asked: it follows a ring or a wall that is in the picture (LOOP.md)
    const T = hd => [[1, 0], [-1, 0], [0, -1], [0, 1]][hd || 0] || [1, 0], turns = [], mirrors = L.level.objects.filter(o => o.id === 45 || o.id === 46); let flipped = 0, last = -1e9;
    for (let k = 1; k <= L.end; k++) { const s = path[k], q = path[k - 1], [x, y] = at(k), [X, Y] = at(k - 1), d = Math.hypot(x - X, y - Y); let what = null;
      if ((s.hd || 0) !== (q.hd || 0)) { if (T(q.hd)[0] * T(s.hd)[0] + T(q.hd)[1] * T(s.hd)[1] < -0.5) what = "the run turns round"; }
      else if (d > 60 && s.mode !== "spider") what = "a teleport"; else for (const o of mirrors) if (Math.abs(o.x - x) <= Math.abs(x - X) / 2 + 0.01 && Math.abs(o.y - y) < 60 && flipped !== o.id) { if (o.id === 45 || flipped) what = "the picture is mirrored"; flipped = o.id; }
      if (what && k - last > 0.3 * TPS) { turns.push({ k, what, dir: x - X, x, y }); last = k; } }
    for (const { k, what } of turns) { const p = P.find(p => p.a >= k); if (!p) continue; // no click after it: nothing to get lost in
      if (p.a - k < K.SOON_S * TPS) { const off = L.play(L.at(k), P.filter(q => q.a < k), p.a + 1.5 * TPS); if (off.dead) { say("lost", k, `${what}, and a click is needed ${((p.a - k) / TPS).toFixed(2)} s later`, +(1 - (p.a - k) / (K.SOON_S * TPS)).toFixed(2), p.a); continue; } }
      if (what === "the run turns round" && !path[k].grounded && !FLY.has(path[k].mode)) { const [x, y] = at(k - 1), [x0] = at(k - 2), g = x < x0 ? -1 : 1, S = st(k), wall = e => { const q = VF.pose(G, S, e.o, e.i); return q && Math.abs(q.y - y) < e.h + 30 && (q.x - x) * g > -15 && (q.x - x) * g < K.TURN_WALL * 30 + e.w; };
        let ok = false; for (let c = -2; c <= 2 && !ok; c++) ok = (near.get(Math.floor(x / 90) + c) || []).some(wall); ok = ok || moving.some(e => Math.abs(e.o.x - x) < 1500 && wall(e));
        // a wall may be a picture only: something of a block's size on a layer of the play, right ahead
        ok = ok || V.inView(k / TPS, S, { x0: x - 100, x1: x + 100, y0: y - 20, y1: y + 20 }).some(e => { const far = (e.q.x - x) * g - e.w; return e.z >= 1 && e.a > 0.4 && Math.min(e.w, e.h) >= 10 && far > -15 && far < 75; });
        if (!ok) say("lost", k, "the run turns round in empty air, nothing there to turn at", 0.2); } }
    // a floor that comes late and the turn beside it are one moment
    spots.sort((a, b) => a[1] - b[1]); for (let i = 0; i < spots.length;) { let j = i + 1; const all = [spots[i]]; while (j < spots.length && spots[j][1] - all[all.length - 1][1] < TPS) all.push(spots[j++]); i = j; tell("lost", all[0][1], all.map(q => q[2]).join("; "), Math.max(...all.map(q => q[3])), Math.max(...all.map(q => q[4] || q[1]))); } },
};

// how bad one spot is, 0 to 1: how far past its line it is, times how much the kind matters (a death nobody saw coming over a dull moment)
const BAD = { trap: n => 0.4 + 0.6 * n, spike: n => 0.3 + 0.7 * n, double: () => 1, useless: () => 0.5, ignore: n => 0.3 + 0.07 * n, unseen: () => 0.6, slide: n => 0.4 + 0.4 * n, open: n => 0.2 + 0.1 * n, hole: n => 0.2 + 0.08 * n,
  idle: n => 0.1 * n, flip: () => 0.3, fast: () => 0.7, free: n => 0.15 + 0.05 * n, same: n => 0.05 * n, noflip: n => 0.02 * n, short: () => 0.5, wait: n => 0.3 * n, drop: n => 0.4 + 0.1 * n, rush: () => 0.8, bare: n => 0.4 + 0.3 * n, out: () => 1, pit: n => Math.min(0.6, 0.02 * n), lost: n => 0.5 + 0.5 * n };

function find(L, o = {}) { const out = [], only = o.only || KINDS;
  for (const k of KINDS) { if (!only.includes(k)) continue; const t0 = Date.now(); CHECK[k](L, (kind, tick, text, n, to) => { if (!L.within(tick)) return; const r = { kind, t: +(tick / TPS).toFixed(2), ...(to ? { to: +(to / TPS).toFixed(2) } : {}), block: +L.block(tick).toFixed(1), mode: L.path[Math.min(L.end, Math.round(tick))].mode, text, n, bad: +Math.min(1, BAD[kind](n || 0)).toFixed(2) }; out.push(r); if (o.say) o.say(r); }, o); if (o.time) o.time(k, Date.now() - t0); }
  return out.sort((a, b) => a.t - b.t); }
module.exports = { open, fromLevel, find, stretches, room, KINDS, K };

if (require.main === module) { const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const f = a.find(x => /\.(gdlvl|json\.gz)$/.test(x)); if (!f) { console.log("usage: node tools/awkward.js <level.gdlvl | row.json.gz> [--only trap,ignore] [--trials 24] [--json out.json]"); process.exit(1); }
  const L = open(f, { route: arg("--route") }); console.log(`${L.name}: ${(L.end / TPS).toFixed(1)} s, ${L.P.length} presses, the route ${L.clears ? "clears" : "DIES at " + (L.end / TPS).toFixed(2) + " s"}`);
  const R = find(L, { only: arg("--only") && arg("--only").split(","), trials: +(arg("--trials") || 24), say: r => console.log(`${r.kind.padEnd(8)} block ${String(r.block).padStart(7)}  ${r.t.toFixed(2).padStart(7)} s  ${r.mode.padEnd(6)} ${r.text}`), time: (k, ms) => console.log(`  -- ${k}: ${(ms / 1000).toFixed(1)} s`) });
  const by = {}; for (const r of R) by[r.kind] = (by[r.kind] || 0) + 1; console.log(`${R.length} awkward spots (${(R.length / (L.end / TPS / 60)).toFixed(1)} a minute): ${Object.entries(by).map(([k, n]) => k + " " + n).join(", ")}`);
  if (arg("--json")) fs.writeFileSync(arg("--json"), JSON.stringify({ name: L.name, dur: +(L.end / TPS).toFixed(2), clears: L.clears, spots: R }, null, 1)); }
