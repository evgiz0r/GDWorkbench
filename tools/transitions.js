// node tools/transitions.js <level.gdlvl> [...] | all [--secs 0.5] [--static] [--json] [--fix] [--route r.json]
//   -> EVERY transition is safe (Evgeni 2026-11-30: "we have a check on a level has ok transitions? doesnt die instantly after
//      some portal if on the ground normally"; before: 2026-11-30 on GDLM 90's ship entry, "cant die in like 0.5 seconds of
//      transition"). A transition = any portal that changes the player: mode, gravity, speed, size, dual. After it, a player who
//      does NOTHING (lets go) and a player who HOLDS must both live `secs` (0.5 s), until the next change. A gravity or speed
//      portal alone (a section's own flip, the cube on the ground) gets `secs` x 0.6 (0.3 s: not "instantly"; a press is
//      often planned right after a flip, that is its gameplay).
//   With a saved route (the viewer's, tools/solutions.js or <level>.planned.json events): at every tick the route's state
//   changes (mode / gravity / speed / mini / dual), the route is played to there and the button let go or held from there.
//   With none (a fresh build, the cloud): each portal gate from its way in -- a jumping mode (cube, robot, ball, spider) from
//   the ground under the portal (its floor's top, or the roof upside down), a flying one from each 10 units of the portal's
//   span -- the player put 45 units before it in the state before it. A gate FAILs when the ground start dies, or a flying
//   start dies at its middle height or at a third of its heights.
//   Covers wave entries too (tools/waveentry.js stays for its own report note). In tools/rules.js ("transitions"), score.js
//   gate "transitions" (FAIL; WARN on an auto level), report.js note "no grace" (waveentry --all).
//   Into a ball / spider / robot the HELD player lives 1.5x as long (0.75 s): a flip's death comes later (RainbowRoad v19's ball
//   died 0.52 s after the portal, 2026-12-14), and the flip's own gravity change does not end the window.
//   The joins that make it pass (tools/typebuild.js, 2026-11-30): a full jump's room over the floor through the gate and the
//   next section's first columns (cube 4 rows, robot 6, into or out of either), and a slope up onto the gate's one-block step.
//   A gravity / speed portal alone gets 0.3 s (0.6 x secs): a press is often planned right after a section's own flip.
//   Exported: routeChecks(GD, w, events, path, {secs}), staticChecks(GD, w, objects, header, {secs}), checkLevel(file, o)
"use strict";
const TPS = 240;
const KINDS = new Set(["mode", "gravity", "speed", "size", "dual"]);
const GROUNDED = new Set(["cube", "robot", "ball", "spider"]);
const FLIPS = new Set(["robot", "ball", "spider"]);   // a hold into these must live secs x 1.5 (0.75 s)
const keyOf = s => [s.mode, s.grav, s.sp, !!s.mini, !!s.p2].join("|");
const what = (a, b) => { const o = []; if (a.mode !== b.mode) o.push(a.mode + " -> " + b.mode); if (a.grav !== b.grav) o.push(b.grav > 0 ? "gravity normal" : "upside down");
  if (a.sp !== b.sp) o.push("speed " + b.sp); if (!!a.mini !== !!b.mini) o.push(b.mini ? "mini" : "big"); if (!!a.p2 !== !!b.p2) o.push(b.p2 ? "dual" : "solo"); return o.join(", "); };

// WHICH CHANGES COUNT: a mode, size or dual change (a transition between sections) -- a player who lets go AND one who holds
// must live; a gravity or speed portal alone only in a jumping mode (the cube walking on the ground into it: "if on the ground
// normally") -- the player who lets go must live (holding a cube is jumping, its own choice). A gravity or speed portal inside
// a flying section (the wave's turns) is that section's gameplay, not a transition.
const scope = q => { q.fail = q.noinput.dies || (q.big && q.held.dies) || !!(q.tap && q.tap.dies); return true; };
function routeChecks(GD, w, events, path, o = {}) {
  const N = Math.round((o.secs ?? 0.5) * TPS), out = [];
  // THE WHOLE ROUTE ONCE, FIRST: every try below is the route up to t and then something else, and lib/runcache.js goes on from a run it has
  // seen. On a fresh world (a moved portal, a tried block) it had none, and each of the ~150 tries a change replayed the level from its start
  // (2026-12-23: tools/portalstack.js on a 1:34 level, 293 s of the 298 s hand's round; now 1 s a check).
  GD.run(w, events);
  for (let t = 1; t < path.length; t++) {
    const a = path[t - 1], b = path[t];
    if (!a || !b || b.dead || keyOf(a) === keyOf(b) || (o.at && !o.at(t))) continue;   // o.at(tick): only the changes it says yes to
    const pre = events.filter(e => e.tick < t), down = pre.length && pre[pre.length - 1].type === "press";
    const big = a.mode !== b.mode || !!a.mini !== !!b.mini || !!a.p2 !== !!b.p2, NN = big ? N : Math.round(N * 0.6);
    // INTO A FLIPPING MODE THE HOLD LIVES 0.75 s (2026-12-14, RainbowRoad v19's ball: a press held on from the ufo flipped the ball
    // into roof spikes and died 0.52 s after the portal, just past 0.5 s): a held press there is one flip (ball, spider) or the
    // biggest jump (robot), and its landing comes later than a cube's
    const tryIt = hold => { const ev = pre.slice(); if (down && !hold) ev.push({ tick: t, type: "release" }); if (!down && hold) ev.push({ tick: t, type: "press" });
      const NH = hold && big && FLIPS.has(b.mode) ? Math.round(NN * 1.5) : NN, p = GD.run(w, ev, { until: t + NH }).path, k1 = keyOf(b);
      for (let k = t; k < Math.min(p.length, t + NH); k++) { if (p[k].dead) return { dies: true, at: +((k - t) / TPS).toFixed(2), why: p[k].why }; if (k > t && keyOf(p[k]) !== k1 && !(NH > NN && p[k].mode === b.mode && keyOf(Object.assign({}, p[k], { grav: b.grav })) === k1)) break; }   // (its own flip is not the next change)
      return { dies: false }; };
    // A STRAY TAP RIGHT AFTER A FLIP PORTAL (2026-12-14, RainbowRoad v20: a tap 0.15 s after robot -> spider teleported the spider
    // into the corner of the gate's roof 0.15 s in -- a 1-2 tick window, so every tick is tried; held and let go both lived):
    // into a ball / spider, one short tap at any tick of the first 0.3 s after the portal (the route's later presses dropped)
    // must live 0.35 s past the tap -- a death later than that the player could still have answered (a reaction), and with the
    // route's later presses dropped it is the dropped route's, not the tap's (v20.1, every mode change: 6 tap deaths at 0.5 s, 5 of
    // them 0.41-0.5 s after the tap -- a cube / robot needing its next jump; the one at 0.29 s, cube -> ufo, is a hop into the roof)
    const tapIt = () => { if (!big) return { dies: false };   // every mode change (v20.1 coordinator: cube -> ufo at 27.2 s died on a tap 0.13 s in)
      for (let t0 = t + 1; t0 <= t + Math.round(0.3 * TPS); t0++) { const ev = pre.slice(); if (down) ev.push({ tick: t, type: "release" });
        ev.push({ tick: t0, type: "press" }, { tick: t0 + 12, type: "release" });
        const p = GD.run(w, ev, { until: t0 + Math.round(0.35 * TPS) }).path;
        for (let k = t; k < Math.min(p.length, t0 + Math.round(0.35 * TPS)); k++) { if (p[k].dead) return { dies: true, at: +((k - t) / TPS).toFixed(2), off: +((t0 - t) / TPS).toFixed(3), tick: t0, why: p[k].why }; if (k > t && p[k].mode !== b.mode) break; } }
      return { dies: false }; };
    if (!big && !GROUNDED.has(b.mode)) continue;   // a gravity / speed portal inside a flying section is its gameplay
    // a gravity change the player's own press made (a ball / spider flip, a blue orb) is gameplay, not a transition: GDLM 110 v7's
    // "no input dies" at 20.62 / 22.06 s were two ball flips with the next flip 0.23 s later (2026-12-06; a portal flip still counts)
    if (!big && a.sp === b.sp && events.some(e => e.type === "press" && e.tick >= t - 3 && e.tick < t) && !(w.items || []).some(q => q.kind === "gravity" && b.x >= q.x0 - 30 && a.x <= q.x1 + 30 && b.y >= q.y0 - 30 && b.y <= q.y1 + 30)) continue;
    out.push({ t: +(t / TPS).toFixed(2), x: +((GD.progressX ? GD.progressX(b) : b.x) / 30).toFixed(1), change: what(a, b), from: a.mode, big, noinput: tryIt(false), held: big ? tryIt(true) : { dies: false }, tap: tapIt() });
  }
  return out.filter(scope);
}

function staticChecks(GD, w, objects, header, o = {}) {
  const N = Math.round((o.secs ?? 0.5) * TPS), info = ob => GD.objInfo(ob.id) || {}, out = [];
  const ps = objects.filter(ob => KINDS.has(info(ob).kind)).sort((a, b) => a.x - b.x);
  // gates: portals within 45 units of the first one in x count as one change
  const gates = []; for (const p of ps) { const g = gates[gates.length - 1]; if (g && p.x - g[0].x <= 45) g.push(p); else gates.push([p]); }
  const st0 = GD.startState(w);
  let mode = st0.mode, grav = st0.grav, sp = st0.sp, mini = !!st0.mini;
  for (const g of gates) {
    const p = g[0], d = info(p), span = ((d.hit && d.hit.h) || 86) * (+((p.props && (p.props["129"] || p.props["32"])) || 1));
    const lo = p.y - span / 2, hi = p.y + span / 2, x0 = p.x - 45;
    const before = { mode, grav, sp, mini };
    for (const q of g) { const e = info(q);   // the state after this gate (for the next one)
      if (e.kind === "mode") mode = e.mode; else if (e.kind === "gravity") grav = e.grav === 0 ? -grav : e.grav; else if (e.kind === "speed") sp = e.speed; else if (e.kind === "size") mini = e.mini; }
    const big = g.some(q => ["mode", "size", "dual"].includes(info(q).kind) && (info(q).kind !== "mode" || info(q).mode !== before.mode));
    if (!big && !GROUNDED.has(before.mode)) continue;
    const NN = big ? N : Math.round(N * 0.6), starts = [];
    if (GROUNDED.has(before.mode)) {   // the floor under the way in (the roof when upside down), inside the portal's span
      let best = null;
      for (const b of w.items) { if (b.kind !== "solid" && b.kind !== "slope") continue; if (b.x1 < x0 - 15 || b.x0 > x0 + 15) continue;
        const top = before.grav > 0 ? b.y1 : b.y0; if (top < lo - 15 || top > hi) continue;
        if (!best || (before.grav > 0 ? top > best : top < best)) best = top; }
      if (best == null && before.grav > 0 && lo <= 0) best = 0;   // the ground
      if (best != null) starts.push({ y: best + before.grav * (before.mini ? 9 : 15), ground: true });
    }
    if (!starts.length) for (let y = lo + 5; y <= hi - 5; y += 10) if (y > 6) starts.push({ y, ground: false });
    const res = [];
    for (const s0 of starts) for (const hold of big ? [false, true] : [false]) {
      const s = Object.assign(GD.startState(w), { x: x0, y: s0.y, vy: 0, sp: before.sp, mode: before.mode, grav: before.grav, mini: before.mini, grounded: s0.ground, floorY: 0, ceilY: Infinity });
      const r = (() => { let t0 = -1, k0 = keyOf(s);
        let k = 0; for (; k < NN + 120 && !s.dead && !s.done; k++) { GD.step(w, s, { press: hold && k === 0, held: hold }); const kk = keyOf(s);
          if (t0 < 0) { if (kk !== k0) { t0 = k; k0 = kk; } else if (k > 60) return null; continue; }
          if (kk !== k0 || k - t0 >= NN) break; }
        if (t0 < 0) return null; return s.dead ? { dies: true, at: +((k - t0) / TPS).toFixed(2), why: s.why } : { dies: false }; })();
      if (r) res.push({ y: Math.round(s0.y), ground: s0.ground, hold, ...r });
    }
    if (!res.length) continue;
    const dead = res.filter(q => q.dies), mid = res.filter(q => !q.ground).sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
    const fail = res.some(q => q.ground && q.dies) || (!res[0].ground && ((mid && mid.dies) || dead.length * 3 >= res.length));
    out.push({ x: +(p.x / 30 - 0.5).toFixed(1), change: g.map(q => info(q).name).join(" + "), from: before.mode, ground: res[0].ground, tried: res.length, dies: dead.length,
      big, noinput: { dies: dead.some(q => !q.hold) }, held: { dies: dead.some(q => q.hold) }, why: dead[0] && dead[0].why, fail });
  }
  return out;
}

// grace(GD, level, events) -> {removed: [{x, y, id, t}], left: [...]}: for a level whose route is fixed (an auto, a planned
// level), every transition where a held (or let-go) button dies within the grace: the hazard the player dies on is taken out,
// as long as the route still clears without it. Changes level.objects in place; up to 8 rounds. (GDLM 93 v6: a UFO portal
// under a hanging spike row killed a held button 0.2 s in.)
function grace(GD, level, events = [], o = {}) {
  const removed = []; const kill = (hold, t, ev) => { const e = ev.slice(); const pre = e.filter(q => q.tick < t), down = pre.length && pre[pre.length - 1].type === "press";
    if (down && !hold) e.push({ tick: t, type: "release" }); if (!down && hold) e.push({ tick: t, type: "press" }); return e.filter(q => q.tick <= t).concat([]).sort((a, b) => a.tick - b.tick); };
  // o.keep(ob): hazards never taken out (a sketch level's hidden seal rows); o.all: go on past a transition it cannot fix
  // (RGB dream v42, 2026-12-17) instead of stopping at the first
  const stuck = new Set();
  for (let round = 0; round < (o.rounds || 8); round++) {
    const w = GD.playWorld(GD.makeWorld(level.objects, level.header)), path = GD.run(w, events).path;
    const bad = routeChecks(GD, w, events, path, o).filter(q => q.fail), open = bad.filter(q => !stuck.has(q.t));
    if (!bad.length) return { removed, left: [] };
    if (!open.length) return { removed, left: bad };
    const q = open[0], t = Math.round(q.t * TPS), hold = q.held.dies && !q.noinput.dies;
    const give = () => { if (!o.all) return true; stuck.add(q.t); return false; };
    const p = GD.run(w, kill(hold, t, events)).path, d = p.findIndex((s, k) => k >= t && s.dead);
    if (d < 0) { if (give()) return { removed, left: bad }; continue; }
    const s = p[d], hs = level.objects.map((ob, i) => ({ ob, i, k: (GD.objInfo(ob.id) || {}).kind })).filter(h => h.k === "hazard" && !(o.keep && o.keep(h.ob)))
      .map(h => ({ ...h, dist: Math.hypot(h.ob.x - s.x, h.ob.y - s.y) })).filter(h => h.dist < 45).sort((a, b) => a.dist - b.dist);
    if (!hs.length) { if (give()) return { removed, left: bad }; continue; }
    const h = hs[0], keep = level.objects.slice(); level.objects.splice(h.i, 1);
    const w2 = GD.playWorld(GD.makeWorld(level.objects, level.header)), r2 = GD.run(w2, events), last = r2.path[r2.path.length - 1];
    if (last.dead) { level.objects = keep; if (give()) return { removed, left: bad }; continue; }
    removed.push({ x: Math.round(h.ob.x), y: Math.round(h.ob.y), id: h.ob.id, t: q.t });
  }
  return { removed, left: ["rounds"] };
}

function checkLevel(f, o = {}) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(f), w = GD.playWorld(GD.makeWorld(L.level.objects, L.level.header));
  let ev = null;
  if (!o.static && o.route) ev = require("./gravrepeat.js").routeOf(f, o.route);   // --route r.json: a handed-over route
  if (!o.static && !ev) { const GR = require("./gravrepeat.js"); try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; } catch (e) {}
    if (!ev) ev = GR.routeOf(f); }
  if (ev) { const p = GD.run(w, ev).path; return { file: f, name: L.name, route: true, presses: ev.filter(e => e.type === "press").length, checks: routeChecks(GD, w, ev, p, o) }; }
  return { file: f, name: L.name, route: false, checks: staticChecks(GD, w, L.level.objects, L.level.header, o) };
}
module.exports = { routeChecks, staticChecks, checkLevel, keyOf, grace };

if (require.main === module) {
  const fs = require("fs"), path = require("path"), a = process.argv.slice(2), secs = a.includes("--secs") ? +a[a.indexOf("--secs") + 1] : 0.5;
  let files = a.filter(x => x.endsWith(".gdlvl"));
  if (a.includes("all")) files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => path.join("levels", f));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  require("./heavy.js").claim();
  if (a.includes("--fix")) {   // --fix: grace() on a built level with its saved route, plus the removed hazard's own design pieces (GDLM 100 v3)
    const { GD, readGdlvl, writeGdlvl } = require("./io.js");
    for (const f of files) { const L = readGdlvl(f), S = require("./solutions.js").get(L.levelStr, true);
      if (!S || !S.events) { console.log(`${f}: no saved route, nothing fixed`); continue; }
      const r = grace(GD, L.level, S.events);
      for (const h of r.removed) L.level.objects = L.level.objects.filter(o => !(Math.abs(o.x - h.x) < 16 && Math.abs(o.y - h.y) < 16 && (GD.objInfo(o.id) || {}).kind === "decoration"));
      writeGdlvl(f, L.rec, L.level);
      console.log(`${f}: took out ${r.removed.length} hazard(s) ${JSON.stringify(r.removed)}; ${r.left.length} left -- save the route again (tools/routesave.js)`); }
    return; }
  let fails = 0;
  for (const f of files) {
    let c; try { c = checkLevel(f, { secs, static: a.includes("--static"), route: a.includes("--route") ? a[a.indexOf("--route") + 1] : null }); } catch (e) { console.log(`${f}: error ${e.message}`); continue; }
    const bad = c.checks.filter(q => q.fail); fails += bad.length;
    if (a.includes("--json")) { console.log(JSON.stringify({ file: f, route: c.route, n: c.checks.length, fail: bad })); continue; }
    console.log(`${c.name} (${f})${c.route ? "" : " [no route: each portal from its way in]"}: ${c.checks.length} transition(s), ${bad.length} kill within ${secs} s`);
    for (const q of bad) console.log(`   FAIL ${q.t != null ? q.t + " s, " : ""}block ${q.x} ${q.change}${q.from ? " (from " + q.from + (q.ground ? ", on the ground" : "") + ")" : ""}: ${q.noinput.dies ? "no input dies" : ""}${q.noinput.dies && q.held.dies ? ", " : ""}${q.held.dies ? "held dies" : ""}${q.tap && q.tap.dies ? (q.noinput.dies || q.held.dies ? ", " : "") + "a tap " + q.tap.off + " s in dies" : ""}${q.why ? " (" + q.why + ")" : ""}`);
  }
  process.exitCode = fails ? 1 : 0;
}
