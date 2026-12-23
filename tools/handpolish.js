// node tools/handpolish.js <spec.json> [--joins [secs]] [--autos [secs]] [--floors] [--grace] [--dry] [--level levels/x.gdlvl]  -- small hand edits on a BUILT level, written into its spec
//
// Evgeni 2026-12-22, for the full Hellgate: "we do by click and with many properties, and then we can iterate by hand and fix stuff.
// Then we can make the gameplay pretty smooth, even around the joins ... making some maybe gameplay there as well, just by hand".
// The generators make the parts; this is the hand after them. Two ways in:
//   specs/<name>.hand.json   the edits a hand (or an AI reading the frames) wants, in order:
//        [{"why": "...", "add": [["block", c, r, {..}], ...], "del": [["spike", c, r] | ["*", c0, c1, r0, r1], ...],
//          "press": [[t, hold], ...], "unpress": [t, ...]}]              seconds of level time, spec cells
//   --joins [0.9]            clicks put into the stretches round a mode / speed change with no input for that long:
//        a cube / robot on level ground gets a spike to jump, a ball / spider two flips over (or under) a spike, on a slab when no
//        roof is there. The press falls on the song's half-beat, the player lands back on the path it was on, so the rest of the
//        level plays exactly as before. Kept only when: the route clears, the press is needed (dies without it), its window is
//        150 ms+ (WIN) with every later input held where it is, and nothing touches the player that did not before.
//        A ship that slides along its floor into its portal gets a hop over a spike; a step down after a cube's jump may move a few
//        columns so that the spike has floor under it. A spike put in always stands on a block.
//   --empty [1.2]            the same for stretches with no input INSIDE a part (tools/playnotes.js EMPTY), with --joins or alone
//   --autos [1.0]            a stretch with no input that long gets a pad the player runs onto, on a half beat, back on its path before the next click
//   --floors                 notches in floors and ceilings filled, wedges between a block and a slope closed, lone blocks in the air joined to a structure or taken out
//   --grace                  a mode change where holding, letting go or a stray tap dies within 0.5 s (tools/transitions.js): the piece that
//        kills is taken out, one at a time (at most GRACE_MAX), only while the route plays exactly as before, no press it needed
//        becomes free, and no hole is cut into a floor. A change it can't open this way is said, for a hand edit.
// Each edit is tried on the built level in the real physics first; one that kills the route is refused and said, never written.
// Writes the spec (objects, seedPresses) and the level's route; then `node tools/make.js <spec> --look` dresses it.
// Applied edits are kept in specs/<name>.hand.json with "done": true, so a level's hand work can be read back.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), io = require("./io.js"), { GD } = io, M = require("./make.js");
const TPS = 240, WIN = 0.15, SETTLE = [0.06, 0.25],   // no new click this close before / after a mode or speed change: the player reads the new mode first
  DECO = new Set([211, 693, 1293, 899, 1007, 914, 1346, 2067, 1520, 1915]);

// the built level without its drawing: what the player can touch or what moves it
function playOf(level) { return level.objects.filter(o => !DECO.has(o.id) && !(o.id === 901 && !level.keepMoves && /^4[0-9]{3}$/.test(String((o.props || {})[51] || "")))); }
const cell = o => [Math.floor(o.x / 30), Math.floor(o.y / 30)];
const KIND = { block: d => d.kind === "solid", slope: d => d.kind === "slope", spike: d => d.kind === "hazard", saw: d => d.kind === "hazard" };
function matches(o, q) { const [c, r] = cell(o), d = GD.objInfo(o.id, o) || {}; if (q[0] === "*") return c >= q[1] && c <= q[2] && r >= q[3] && r <= q[4];
  return c === q[1] && r === q[2] && (typeof q[0] === "number" ? o.id === q[0] : KIND[q[0]] ? KIND[q[0]](d) : d.name === q[0]); }
const specMatch = (e, q) => { if (!Array.isArray(e) || e[0] === "pattern") return false; if (q[0] === "*") return e[1] >= q[1] && e[1] <= q[2] && e[2] >= q[3] && e[2] <= q[4]; const o = M.toObj(e); return !Array.isArray(o) && matches(o, q); };

const evOf = P => P.flatMap(p => [{ type: "press", tick: p.a }, { type: "release", tick: p.b }]).sort((x, y) => x.tick - y.tick || (x.type === "press" ? 1 : -1));
const pressesOf = ev => { const out = []; let a = null; for (const e of ev) { if (e.type === "press") { if (a == null) a = e.tick; } else if (a != null) { out.push({ a, b: e.tick }); a = null; } } if (a != null) out.push({ a, b: a + 2 }); return out; };
function run(objs, header, P) { const r = GD.run(GD.makeWorld(objs, header), evOf(P)); return { ok: !!r.done && !r.dead, path: r.path, why: r.why, end: r.path.length }; }

// the same tries over one stretch only: from the route's own state at tick a0 to tick b0. ok = alive at b0 and back on the route.
// The state names objects by their place in the list, so a piece taken out stays in it, far away. A whole 3:51 level replayed for
// each of thousands of tries took over 10 minutes (2026-12-22); a hit is still checked on the whole level.
function stretch(S, R, a0, b0) {
  const p = R.path, list = S.objs, old = new Set(list), away = new Map(); b0 = Math.min(b0, p.length - 2);
  const gone = o => { if (!away.has(o)) away.set(o, { ...o, x: -9000, y: -9000, props: {} }); return away.get(o); };
  return (objs, P) => { const kept = new Set(objs), w = GD.makeWorld(list.map(o => kept.has(o) ? o : gone(o)).concat(objs.filter(o => !old.has(o))), S.header), ev = new Map(); let held = false;
    for (const e of evOf(P)) { ev.set(e.tick, e.type); if (e.tick < a0) held = e.type === "press"; }
    const s = { ...p[a0] }, path = []; s.used = s.used.slice(); path[a0] = { ...s };
    while (!s.dead && !s.done && s.tick < b0) { const e = ev.get(s.tick); if (e === "press") held = true; if (e === "release") held = false; GD.step(w, s, { press: e === "press", held }); path.push({ ...s }); }
    const q = p[b0]; return { ok: !s.dead && s.tick >= b0 && s.mode === q.mode && s.grav === q.grav && Math.abs(s.y - q.y) < 0.01 && Math.abs(s.x - q.x) < 0.01, path, why: s.why, end: path.length }; };
}

const whole = run;

// ---- clicks in the joins
function joinClicks(S, gap, inside = 0) {
  const added = [], P0 = () => S.P, T = t => t / TPS;
  let R = run(S.objs, S.header, S.P); if (!R.ok) return { added, why: "the route does not clear" };
  const g = S.grid, beatS = g ? 60 / g.bpm : 0.4, half = t => { if (!g) return 0; const b = (t + S.offset - g.t0) / (beatS / 2); return Math.abs(b - Math.round(b)) * beatS / 2; };
  const chg = []; for (let k = 2; k < R.path.length; k++) if (R.path[k].mode !== R.path[k - 1].mode || R.path[k].sp !== R.path[k - 1].sp) chg.push(k);
  const gaps = []; { const all = S.P.flatMap(p => [p.a, p.b]).sort((a, b) => a - b); for (let i = 1; i < all.length; i++) { const n = all[i] - all[i - 1]; if ((n > gap * TPS && chg.some(k => k >= all[i - 1] - 0.4 * TPS && k <= all[i] + 0.4 * TPS)) || (inside && n > inside * TPS)) gaps.push([all[i - 1], all[i]]); } }
  const log = [], clear = k => !chg.some(c => k > c - SETTLE[0] * TPS && k < c + SETTLE[1] * TPS);
  // a new spike or slab must not take a mode change's half second of grace away (hold, let go, a stray tap: tools/transitions.js)
  const kind = (objs, P, k) => { const near = chg.filter(c => k > c - TPS && k < c + 1.5 * TPS); if (!near.length) return true; const w = GD.makeWorld(objs, S.header), ev = evOf(P), end = Math.max(...near) + 3, path = GD.run(w, ev.filter(e => e.tick <= end)).path;
    return near.every(c => !require("./transitions.js").routeChecks(GD, w, ev, path.slice(0, c + 3).map((q, i) => i < c - 3 ? null : q), { secs: 0.5 }).some(q => q.noinput.dies || q.held.dies || (q.tap && q.tap.dies))); };
  for (const [a, b] of gaps) { let hit = null; const why = {};
    const p = R.path, cand = []; for (let k = a + 0.22 * TPS; k < b - 0.4 * TPS; k += 4) { const s = p[Math.round(k)]; if (s && (s.mode === "ship" || (s.grounded && ["cube", "robot", "ball", "spider"].includes(s.mode))) && clear(k)) cand.push(Math.round(k)); }
    cand.sort((x, y) => half(T(x)) - half(T(y)) + (Math.abs(x - (a + b) / 2) - Math.abs(y - (a + b) / 2)) / 4000);
    const pace = k => { let j = k; while (j < p.length - 1 && p[j].mode === p[k].mode && Math.abs(p[j].y - p[k].y) < 0.5 && p[j].grav === p[k].grav) j++; return j; };
    const near = stretch(S, R, Math.max(1, a - 30), b + Math.round(2.5 * TPS)), run = (objs, header, P) => near(objs, P);
    if (!cand.length) { log.push(`   ${T(a).toFixed(2)}-${T(b).toFixed(2)} s (${p[a].mode} to ${p[b].mode}): never on level ground`); continue; }
    for (const k of cand) { if (hit) break; const s = p[k], up = s.grav >= 0 ? 1 : -1, lvl = pace(k), r0 = Math.floor(s.y / 30);
      const tries = [];
      if (s.mode === "cube" || s.mode === "robot") for (const hold of s.mode === "robot" ? [24, 36] : [2]) tries.push({ add: [{ a: k, b: k + hold }] });
      else if (s.mode === "ship") for (const hold of [24, 36, 48, 18]) { if (clear(k + hold)) tries.push({ add: [{ a: k, b: k + hold }] }); }   // a hop over a spike where the ship only slid along the floor into its portal
      else for (const d of [60, 72, 84, 96, 48]) if (k + d < b - 0.2 * TPS && clear(k + d)) tries.push({ add: [{ a: k, b: k + 2 }, { a: k + d, b: k + d + 2 }] });
      for (const q of tries) { const last = q.add[q.add.length - 1]; if (s.mode === "robot" && lvl < last.b + 0.3 * TPS) { why.level = 1; continue; }   // (a cube may come down over a step: the run has to be back on its path before the next click, and the spike needs floor under it, both checked below)
        const P1 = S.P.concat(q.add).sort((x, y) => x.a - y.a); let extra = [], del = [];
        const base = () => del.length ? S.objs.filter(o => !del.some(q => matches(o, q))) : S.objs, go = ob => run(base().concat(ob), S.header, P1);
        let r = go([]);
        if (q.add.length === 2) { // a slab over (under) the player where the flips run, when nothing is there: 4 rows off
          const top = r0 + up * (s.mode === "spider" ? 4 : 4), c0 = Math.floor(GD.progressX(p[k]) / 30) + 1, c1 = Math.floor(GD.progressX(p[last.a]) / 30) + 1; const at = c => S.objs.some(o => { const [x, y] = cell(o); return x === c && y > Math.min(r0, top + up) && y < Math.max(r0, top + up) + (up > 0 ? 0 : 1) && Math.abs(y - r0) > 0; });
          if (!r.ok || !r.path[last.a] || !r.path[last.a].grounded) { let free = true; for (let c = c0; c <= c1; c++) if (at(c)) free = false; if (!free) { why.roof = 1; continue; } for (let c = c0; c <= c1; c++) extra.push(["block", c, top], ["block", c, top + up]);
            // hazards the slab would stand in go with it (a saw drawn over a block reads as a glitch)
            for (const o of S.objs) { const d = GD.objInfo(o.id, o); if (!d || d.kind !== "hazard") continue; const [x, y] = cell(o); if (x >= c0 - 1 && x <= c1 + 1 && y >= Math.min(top, top + up) && y <= Math.max(top, top + up)) del.push(["spike", x, y]); }
            r = go(extra.map(e => M.toObj(e))); } }
        if (!r.ok) { why.dies = 1; continue; }
        const j = Math.min(r.path.length, p.length) - 1; if (Math.abs(r.path[j].y - p[j].y) > 0.01) { why.drift = 1; continue; }
        // the spike under the middle of the arc, on the ground the player left
        // a ship: under the middle of what it slid along, from the press on, while the hop is over it
        const slid = s.mode === "ship" ? (() => { const c = []; for (let m = k; m < b && p[m].mode === "ship"; m++) if (p[m].grounded) { const x = Math.floor(GD.progressX(p[m]) / 30); if (!c.length || c[c.length - 1][0] !== x) c.push([x, Math.floor(p[m].y / 30), p[m].grav >= 0 ? 1 : -1]); } return c; })() : null;
        if (slid && !slid.length) { why["no floor it slid on"] = 1; continue; }
        const mid = Math.round(q.add.length === 1 ? (() => { let m = k; while (m < r.path.length - 1 && !(m > k + 4 && r.path[m].grounded)) m++; return (k + m) / 2; })() : (k + last.a) / 2 + (s.mode === "ball" ? 8 : 0)), cm = Math.floor(GD.progressX(p[mid]) / 30);
        const spots = slid ? slid.map(q => [q]) : [2, 1].map(n => Array.from({ length: n }, (_, i) => [cm - (n > 1 ? 1 : 0) + i, r0, up]));
        const solidAt = (x, y) => S.objs.some(o => { const [c, z] = cell(o); return c === x && z === y && (GD.objInfo(o.id, o) || {}).kind === "solid"; }), slopeAt = (x, y) => S.objs.some(o => { const [c, z] = cell(o); return c === x && z === y && (GD.objInfo(o.id, o) || {}).kind === "slope"; }), emptyAt = (x, y) => !S.objs.some(o => { const [c, z] = cell(o), d = GD.objInfo(o.id, o); return c === x && z === y && d && d.kind !== "deco" && d.kind !== "slope"; }), slab = extra, del0 = del;
        // a cube's jump that comes down over a step: the upper floor goes on under the spike and a column past it (3 blocks at most, each on a block)
        if (s.mode === "cube") for (const c of [cm, cm + 1]) spots.push(Object.assign([[c, r0, up]], { floor: true }));
        for (const spot of spots) { if (hit) break; extra = slab; del = del0;
          if (spot.floor) { const more = [], y = r0 - up; for (let c = Math.floor(GD.progressX(s) / 30); c <= spot[0][0] + 1; c++) if (!solidAt(c, y)) more.push([c, y]); if (!more.length || more.length > 3 || more.some(([c, z]) => !emptyAt(c, z) || !solidAt(c, z - up))) { why.step = 1; continue; } extra = slab.concat(more.map(q => ["block", ...q])); del = del0.concat(more.filter(q => slopeAt(...q)).map(([c, z]) => ["*", c, c, z, z])); }   // a ramp down there becomes a step
          const sp = spot.map(([c, y, u]) => ["spike", c, y, u > 0 ? {} : { rot: 180 }]);
          // a spike never hangs in the air: a player rolling on the band's own floor gets a block under it, flush with the way it rolls on
          const bare = spot.filter(([c, y, u]) => !(u > 0 && y === 0) && !solidAt(c, y - u) && !extra.some(e => e[1] === c && e[2] === y - u));
          if (bare.length && (slid || spot.floor || s.mode === "cube" || s.mode === "robot" || bare.some(([c, y, u]) => !emptyAt(c, y - u) || slopeAt(c, y - u)))) { why["no floor under the spike"] = 1; continue; }
          extra = extra.concat(bare.map(([c, y, u]) => ["block", c, y - u]));
          if (sp.some(e => S.objs.some(o => { const [x, y] = cell(o); return x === e[1] && y === e[2] && GD.objInfo(o.id, o) && GD.objInfo(o.id, o).kind !== "deco"; }))) { why.taken = 1; continue; }
          const ob = extra.concat(sp), o2 = ob.map(e => M.toObj(e)), W = base().concat(o2), t = P => run(W, S.header, P);
          if (!t(P1).ok) { why.spike = 1; continue; } if (t(S.P).ok) { why.free = 1; continue; }
          const win = i => { let lo = 0, hi = 0; for (const sg of [-1, 1]) for (let d = 6; d <= 60; d += 6) { const P2 = S.P.concat(q.add.map((v, m) => m === i ? { a: v.a + sg * d, b: v.b + sg * d } : v)).sort((x, y) => x.a - y.a); if (t(P2).ok) sg < 0 ? lo = d : hi = d; else break; } return (lo + hi) / TPS; };
          const ws = q.add.map((_, i) => win(i)); if (Math.min(...ws) < WIN) { why["window " + Math.round(Math.min(...ws) * 1000)] = 1; continue; }
          if (!kind(W, P1, k)) { why.grace = 1; continue; }
          hit = { why: `a click in the ${T(b - a).toFixed(2)} s with none at ${T(a).toFixed(1)} s`, del: del.slice(), add: ob, press: q.add.map(v => [+T(v.a).toFixed(4), +T(v.b - v.a).toFixed(4)]), ms: ws.map(w => Math.round(w * 1000)), mode: s.mode }; } } }
    if (hit) { const w = applyEdit(S, hit); if (w.ok) { S.objs = w.objs; S.P = w.P; } else { why["on the whole level it " + w.why] = 1; hit = null; } }
    if (hit) { R = whole(S.objs, S.header, S.P); added.push(hit); }
    log.push(`   ${T(a).toFixed(2)}-${T(b).toFixed(2)} s (${p[a].mode} to ${p[b].mode}): ` + (hit ? `${hit.mode} click at ${hit.press.map(q => q[0].toFixed(2)).join(", ")} s, window ${hit.ms.join(" / ")} ms` : `none fits (${cand.length} spots; ${Object.keys(why).join(", ") || "never on level ground"})`)); }
  return { added, log };
}

// ---- grace at the mode changes: the pieces that kill a player who holds, lets go or taps right after a portal
const GRACE_MAX = 5;
function graceEdits(S) {
  const TR = require("./transitions.js"), added = [], log = [], ev = evOf(S.P), T = t => t / TPS, world = objs => GD.makeWorld(objs, S.header);
  const R0 = GD.run(world(S.objs), ev); if (!R0.done || R0.dead) return { added, log: ["the route does not clear"] };
  const p0 = R0.path, keyFail = q => q.noinput.dies || q.held.dies || (q.tap && q.tap.dies);
  // the way each failing player goes: the route up to the change, then nothing / the button down / one tap
  const variants = q => { const t = Math.round(q.t * TPS), pre = ev.filter(e => e.tick < t), down = pre.length && pre[pre.length - 1].type === "press", out = [];
    if (q.noinput.dies) out.push(down ? pre.concat({ tick: t, type: "release" }) : pre); if (q.held.dies) out.push(down ? pre : pre.concat({ tick: t, type: "press" }));
    if (q.tap && q.tap.dies) out.push(pre.concat(down ? [{ tick: t, type: "release" }] : [], { tick: q.tap.tick, type: "press" }, { tick: q.tap.tick + 12, type: "release" })); return out; };
  const near = (objs, t) => { const x = GD.progressX(p0[Math.min(p0.length - 1, t)]); return objs.filter(o => o.x > x - 900 && o.x < x + 1800); };
  // the change alone, on the stretch round it (every trigger and portal of the level stays, so the state is the level's own)
  const checkAt = (objs, t) => TR.routeChecks(GD, world(objs), ev.filter(e => e.tick <= t + TPS), p0.slice(0, t + 3).map((q, i) => i < t - 4 ? null : q), { secs: 0.5 }).filter(q => Math.abs(q.t * TPS - t) <= 3).filter(keyFail)[0] || null;
  const same = objs => { const r = GD.run(world(objs), ev); return !!r.done && !r.dead && r.path.length === p0.length; };
  const needed = (objs, t) => S.P.filter(p => p.a >= t - 2 * TPS && p.a <= t + 4 * TPS).map(p => run(objs, S.header, S.P.filter(q => q !== p)).ok ? 0 : 1);
  const fails = TR.routeChecks(GD, world(S.objs), ev, p0, { secs: 0.5 }).filter(keyFail);
  for (const f of fails) { const t = Math.round(f.t * TPS); let need = null, best = null;
    const search = (objs, dels, q) => { if (best || dels.length >= GRACE_MAX) return;
      const w = world(objs), way = variants(q)[0], d = GD.run(w, way).path.find(s => s.dead); if (!d) return; const [dx, dy] = GD.worldXY(d);
      const solid = new Set(near(objs, t).filter(o => (GD.objInfo(o.id, o) || {}).kind === "solid").map(o => cell(o).join()));
      const inside = o => { const [c, r] = cell(o); return (solid.has((c - 1) + "," + r) && solid.has((c + 1) + "," + r)) || (solid.has(c + "," + (r - 1)) && solid.has(c + "," + (r + 1))); };
      const cand = near(objs, t).map(o => ({ o, k: (GD.objInfo(o.id, o) || {}).kind, d: Math.hypot(o.x - dx, o.y - dy) })).filter(c => c.d < 60 && (c.k === "hazard" || (c.k === "solid" && !inside(c.o)))).sort((a, b) => a.d - b.d).slice(0, 3);
      for (const c of cand) { if (best) return; const o2 = objs.filter(o => o !== c.o), n = checkAt(o2, t); if (!same(o2)) continue;
        if (!n) { need = need || needed(S.objs, t); const now = needed(o2, t); if (now.some((v, i) => v < need[i])) continue; best = { dels: dels.concat(c), objs: o2 }; return; }
        search(o2, dels.concat(c), n); } };
    search(S.objs, [], f);
    const how = [f.noinput.dies && "let go", f.held.dies && "held", f.tap && f.tap.dies && "a tap"].filter(Boolean).join(" / ");
    if (best) { const e = { why: `grace after ${f.from} to ${f.change} at ${f.t} s (${how} died)`, del: best.dels.map(c => [c.k === "hazard" ? "spike" : "block", ...cell(c.o)]) }, a = applyEdit(S, e);
      if (a.ok) { S.objs = a.objs; added.push(e); } log.push(`   ${f.t} s ${f.from} to ${f.change} (${how}): ${a.ok ? "opened, " + e.del.map(q => q.join(" ")).join(", ") + " out" : "refused: " + a.why}`); }
    else log.push(`   ${f.t} s ${f.from} to ${f.change} (${how}): no piece to take out, a hand edit`); }
  return { added, log };
}

// ---- floors: 1-2 cell notches in a floor or ceiling filled (tools/holes.js), blocks alone in the air joined to the nearest structure
// by a column, or taken out (tools/loneblock.js); a notch with a hazard, orb or portal in it is meant and stays
function floorEdits(S) {
  const added = [], log = [], P = S.P, R0 = run(S.objs, S.header, P); if (!R0.ok) return { added, log: ["the route does not clear"] };
  const xs = R0.path.map(q => GD.progressX(q) / 30), kindOf = o => (GD.objInfo(o.id, o) || {}).kind;
  const grid = () => { const m = new Map(); for (const o of S.objs) { const k = kindOf(o); if (k && k !== "deco") { const q = cell(o).join(); if (m.get(q) !== "solid") m.set(q, k); } } return m; };
  let G = grid();
  // the same run, and every press round it still needed (dies without it) if it was before
  const keeps = (e, c0, c1) => { const a = applyEdit(S, e); if (!a.ok) return null; const t0 = xs.findIndex(x => x >= c0 - 14), t1 = xs.findIndex(x => x >= c1 + 14), end = t1 < 0 ? xs.length - 2 : t1, was = stretch(S, R0, Math.max(1, t0), Math.min(xs.length - 2, end + 2 * TPS));
    if (!was(a.objs, P).ok) return null; for (const p of P) if (p.a > t0 && p.a < end) { const Q = P.filter(q => q !== p); if (was(a.objs, Q).ok && !was(S.objs, Q).ok) return null; } return a; };
  const take = (e, a) => { S.objs = a.objs; added.push(e); G = grid(); R0.path = run(S.objs, S.header, P).path; };
  let filled = 0, left = []; for (const h of require("./holes.js").check({ objects: S.objs }).holes) { const add = []; for (let i = 0; i < h.w; i++) add.push(["block", h.block + i, h.row]);
    if (add.some(q => G.has(q[1] + "," + q[2]))) { left.push(h.block + ":" + h.row + " (something in it)"); continue; }
    const e = { why: `a notch in the ${h.side} at block ${h.block} filled`, add }, a = keeps(e, h.block, h.block + h.w); if (a) { take(e, a); filled++; } else left.push(h.block + ":" + h.row); }
  // a wedge of air between a block and a slope's low side (holes.js cracks): the slope becomes a block
  let shut = 0; for (const k of require("./holes.js").cracks({ objects: S.objs })) { const e = { why: `the crack beside the slope at block ${k.block} closed`, del: [["*", k.block, k.block, k.row, k.row]], add: [["block", k.block, k.row]] };
    if (S.objs.some(o => cell(o).join() === k.block + "," + k.row && !["solid", "slope", "deco"].includes(kindOf(o)))) continue; const a = keeps(e, k.block, k.block); if (a) { take(e, a); shut++; } else left.push(`crack ${k.block}:${k.row}`); }
  log.push(`   cracks closed: ${shut}`);
  log.push(`   notches: ${filled} filled${left.length ? ", left " + left.join(", ") : ""}`);
  for (const comp of require("./loneblock.js").ofLevel(GD, S.objs)) { const c0 = comp[0][0], c1 = comp[comp.length - 1][0], tries = [];
    for (const up of [1, -1]) for (const [c, r] of comp) { const add = []; for (let i = 1; i <= 9; i++) { const k = G.get(c + "," + (r + up * i)); if (k === "solid") { if (add.length) tries.push({ n: add.length, e: { why: `the lone block at ${c}:${r} joined to the structure ${up > 0 ? "above" : "below"}`, add } }); break; } if (k || r + up * i < 0) break; add.push(["block", c, r + up * i]); } }
    tries.sort((x, y) => x.n - y.n); // the spikes that stood on it go too, as small saws: a spike with nothing under it reads as broken (29 of them on the full Hellgate, 2026-12-23)
    const held = comp.flatMap(([c, r]) => [[c, r + 1, 0], [c, r - 1, 180]]).filter(([c, r, rot]) => S.objs.some(o => o.id === 8 && cell(o).join() === c + "," + r && (((o.rot || 0) + (o.flipY ? 180 : 0)) % 360 + 360) % 360 === rot));
    tries.push({ e: { why: `the lone block at ${comp[0].join(":")} out`, del: comp.map(([c, r]) => ["block", c, r]).concat(held.map(([c, r]) => ["spike", c, r])), ...(held.length ? { add: held.map(([c, r]) => [1705, c, r]) } : {}) } });
    let done = null; for (const q of tries) { const a = keeps(q.e, c0, c1); if (a) { take(q.e, a); done = q.e; break; } } log.push(`   ${done ? done.why : `the lone block at ${comp[0].join(":")} stays (the route needs it as it is)`}`); }
  return { added, log };
}

// one hand edit tried on the built level
// a `del` that finds nothing is refused: it once passed silently, as "ok" ("slope" was no known kind, 2026-12-23)
function applyEdit(S, e) { const miss = (e.del || []).filter(q => !S.objs.some(o => matches(o, q))); if (miss.length) return { ok: false, why: "nothing to take out at " + miss.map(q => q.join(" ")).join(", ") };
  const objs = S.objs.filter(o => !(e.del || []).some(q => matches(o, q))).concat((e.add || []).map(q => M.toObj(q)).flat());
  const un = (e.unpress || []).map(t => Math.round(t * TPS)); let P = S.P.filter(p => !un.some(k => Math.abs(p.a - k) <= 6)); P = P.concat((e.press || []).map(([t, h]) => ({ a: Math.round(t * TPS), b: Math.round((t + (h || 0.0083)) * TPS) }))).sort((x, y) => x.a - y.a);
  const r = run(objs, S.header, P); return { ok: r.ok, objs, P, why: r.ok ? "" : `dies at ${(r.end / TPS).toFixed(2)} s (${r.why})` }; }

function load(specFile, levelFile, routeFile) { const spec = JSON.parse(fs.readFileSync(specFile, "utf8")), base = path.basename(specFile).replace(/\.json$/, ""), lf = levelFile || path.join("levels", "gdlm_" + base + ".gdlvl"), rf = routeFile || lf.replace(/\.gdlvl$/, ".route.json");
  // the play as the spec builds it, not the dressed file: tools/thin.js hollows block insides there, and the floor checks read
  // those as notches and lone blocks (85 wrong edits on the full Hellgate, 2026-12-22); --level x.gdlvl works on that file as it is
  const { rec, level: L0 } = !levelFile && routeFile ? {} : io.readGdlvl(lf); let L = L0; if (!levelFile) { const log = console.log; console.log = () => {}; try { L = M.build(spec, specFile).level; } finally { console.log = log; } }
  const sv = fs.existsSync(rf) ? null : require("./solutions.js").get((io.readGdlvl(lf) || {}).levelStr || "", true), R = sv ? { events: sv.events } : JSON.parse(fs.readFileSync(rf, "utf8")); return { spec, base, lf, rf, R, rec, L, objs: playOf(L), header: L.header, P: pressesOf(R.events), grid: spec.grid, offset: spec.offset || 0 }; }

module.exports = { autoPads, joinClicks, graceEdits, floorEdits, applyEdit, load, playOf, pressesOf, evOf, run };
// --autos: a stretch with no input gets a pad the player simply runs onto, on the song's half beat -- a small auto bit (Evgeni 2026-12-23:
// "maybe some small auto parts ... of 1 second or something in transitions"). The pad must bring the player back onto the very path it left
// before the next input, so no press and no portal time changes. Neighbouring bits use different pads; after a spider's change with
// 1 s of floor and roof ahead, a run of spider pads throws it up and down on every half beat.
const PADS = { ship: ["yellow pad", "pink pad"], cube: ["yellow pad", "red pad", "blue pad", "pink pad"], ball: ["yellow pad", "red pad", "pink pad"], robot: ["yellow pad", "red pad", "pink pad"], spider: ["spider pad", "yellow pad", "red pad", "pink pad"] };
function autoPads(S, least) {
  const bpm = (S.grid || (S.spec || {}).grid || {}).bpm; if (!bpm) return { added: [], log: ["no grid in the spec"] }; const HB = 30 / bpm, ev = evOf(S.P), T = ev.map(e => e.tick), log = [], added = [];
  const same = GD.run(GD.makeWorld(S.objs, S.header), ev); if (!same.done || same.dead) return { added, log: ["the route does not clear"] }; const p0 = same.path; let last = "";
  const padAt = (n, s, up) => { const y = up ? s.y + 12 : s.y - 12, c = Math.floor(s.x / 30), r = Math.floor(y / 30); return [n, c, r, { dx: +(s.x - c * 30 - 15).toFixed(1), dy: +(y - r * 30 - 15).toFixed(1), ...(up ? { flipY: true } : {}) }]; };
  const play = es => GD.run(GD.makeWorld(S.objs.concat(es.map(e => M.toObj(e)).flat()), S.header), ev);
  for (let i = 1; i < T.length; i++) { const a = T[i - 1], b = T[i]; if (ev[i].type !== "press" || b - a < least * TPS) continue;
    const fits = r => { if (!r.done || r.dead || r.path.length !== p0.length) return 0; let up = 0; for (let t = a; t < b + 90; t++) { const d = Math.abs(r.path[t].y - p0[t].y); if (t >= b - 1 && d > 0.6) return 0; if (t < b) up = Math.max(up, d); } return up; };
    if (S.objs.some(o => (GD.objInfo(o.id, o) || {}).kind === "pad" && o.x > p0[a].x && o.x < p0[b].x)) { log.push(`   ${(a / TPS).toFixed(2)}-${(b / TPS).toFixed(2)} s: has a pad already`); continue; }
    const ks = []; for (let k = Math.ceil((a / TPS + 0.1) / HB); k * HB < b / TPS - 0.2; k++) ks.push(k);
    let best = null; const take = (es, r, score, what) => { if (!best || score > best.score) best = { es, score, what }; };
    for (const k of ks) { const s = p0[Math.round(k * HB * TPS) - 1]; if (!s || !s.grounded || !PADS[s.mode]) continue; const ups = S.objs.length && s.grav === true || s.grav < 0;
      if (s.mode === "spider") { let es = [], r = same; for (let q = k; ks.includes(q); q++) { const z = r.path[Math.round(q * HB * TPS) - 1]; if (!z || !z.grounded) break; const y1 = es.length % 2 === 1; es = es.concat([padAt("spider pad", z, y1)]); r = play(es); const u = es.length % 2 === 0 && fits(r); if (u > 40) take(es, r, 120 + es.length * 40 + u / 4, "spider pads"); } }
      for (const n of PADS[s.mode]) { if (n === "spider pad") continue; const e = padAt(n, s, ups), r = play([e]), u = fits(r); if (u > 30) take([e], r, u + (k % 2 === 0 ? 15 : 0) + (n !== last ? 45 : 0), n); } }
    if (!best) { log.push(`   ${(a / TPS).toFixed(2)}-${(b / TPS).toFixed(2)} s: no pad fits`); continue; }
    last = best.what; S.objs = S.objs.concat(best.es.map(e => M.toObj(e)).flat()); const why = `auto bit at ${(a / TPS).toFixed(2)}-${(b / TPS).toFixed(2)} s: ${best.es.length} x ${best.what} on the beat`; log.push("   " + why); added.push({ why, add: best.es, del: [] }); }
  return { added, log };
}

if (require.main === module) {
  const a = process.argv.slice(2), sf = a[0], dry = a.includes("--dry"), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!sf) { console.log("node tools/handpolish.js <spec.json> [--joins [secs]] [--empty [secs]] [--autos [secs]] [--floors] [--grace] [--dry] [--level x.gdlvl] [--route r.json]"); process.exit(1); }
  const S = load(sf, opt("--level"), opt("--route")), hf = sf.replace(/\.json$/, ".hand.json"), hand = fs.existsSync(hf) ? JSON.parse(fs.readFileSync(hf, "utf8")) : [];
  const r0 = run(S.objs, S.header, S.P); console.log(`${S.base}: route ${r0.ok ? "clears" : `DIES at ${(r0.end / TPS).toFixed(2)} s (${r0.why})`}, ${S.P.length} presses, ${S.objs.length} play objects`); if (!r0.ok && !hand.some(e => !e.done)) process.exit(1);
  const done = []; let bad = 0;
  for (const e of hand) { if (e.done) continue; const r = applyEdit(S, e); if (r.ok) { S.objs = r.objs; S.P = r.P; e.done = true; done.push(e); } else bad++; console.log(`   ${r.ok ? "ok     " : "REFUSED"} ${e.why || ""}${r.why ? ": " + r.why : ""}`); }
  if (a.includes("--joins") || a.includes("--empty")) { const g = a.includes("--joins") ? +opt("--joins") || 0.9 : 1e9, q = joinClicks(S, g, a.includes("--empty") ? +opt("--empty") || 1.2 : 0); (q.log || [q.why]).forEach(l => console.log(l)); for (const e of q.added) { e.done = true; hand.push(e); done.push(e); } console.log(`${q.added.length} stretch(es) with a click in them now`); }
  if (a.includes("--autos")) { const q = autoPads(S, +opt("--autos") || 1); q.log.forEach(l => console.log(l)); for (const e of q.added) { e.done = true; hand.push(e); done.push(e); } console.log(`${q.added.length} auto bit(s)`); }
  if (a.includes("--floors")) { const q = floorEdits(S); q.log.forEach(l => console.log(l)); for (const e of q.added) { e.done = true; hand.push(e); done.push(e); } console.log(`${q.added.length} floor edit(s)`); }
  if (a.includes("--grace")) { const q = graceEdits(S); q.log.forEach(l => console.log(l)); for (const e of q.added) { e.done = true; hand.push(e); done.push(e); } console.log(`${q.added.length} mode change(s) opened`); }
  if (!dry && done.length) { for (const e of done) { S.spec.objects = S.spec.objects.filter(o => !(e.del || []).some(q => specMatch(o, q))); S.spec.objects.push("// by hand: " + (e.why || ""), ...(e.add || [])); }
    S.spec.seedPresses = S.P.map(p => ({ t: +(p.a / TPS).toFixed(6), hold: +((p.b - p.a) / TPS).toFixed(6) })); S.R.events = evOf(S.P);
    // the level file too, so the next look at it (and the next edit) starts from this one; its drawing round the edit is the old one until make --look
    for (const e of done) S.L.objects = S.L.objects.filter(o => DECO.has(o.id) || !(e.del || []).some(q => matches(o, q))).concat((e.add || []).map(q => M.toObj(q)).flat());
    if (S.rec) io.writeGdlvl(S.lf, S.rec, S.L);   // (--route alone: a spec with no level file yet, tools/handround.js)
    fs.writeFileSync(sf, require("./specjson.js").text(S.spec)); fs.writeFileSync(S.rf, JSON.stringify(S.R)); { const pf = S.rf.replace(/\.route\.json$/, ".planned.json"); if (pf !== S.rf && fs.existsSync(pf)) fs.writeFileSync(pf, JSON.stringify(S.R)); } fs.writeFileSync(hf, require("./specjson.js").hand(hand)); console.log(`written: ${sf}, ${S.rf}, ${hf}; now node tools/make.js ${sf} --look`); }
  process.exit(bad ? 1 : 0);
}
