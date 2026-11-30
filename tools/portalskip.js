// node tools/portalskip.js <level.gdlvl> [...] [--route r.json] [--json out.json] [--quiet]
//      node tools/portalskip.js gen <type ...> [--tier hard] [--seeds 4] [--cols 48]
//      node tools/portalskip.js all [--json knowledge/portalskip.json]     (every levels/*.gdlvl with a route)
//   -> SECTIONS A PLAYER CAN ENTER WITHOUT PLAYING THEM (Evgeni 2026-11-30, HouseAdventure's ball: "in the ball i am
//      somewhat stuck in the middle / i think it depends what i clicked in the portal maybe, if i reverse bit early maybe
//      gameplay jumps out" -- "can we identify such sections where we enter portal but we dont play the full gameplay").
//   Per mode change the route takes (a section = until the next mode change, at most 10 s), the inputs round the portal are
//   played the ways a player might: every input within 0.35 s of it moved 0.05-0.2 s earlier / later, the first one dropped,
//   an extra tap 0.1 s before / on / after the portal; then on with the rest of the route, with nothing (let go), or held.
//   tools/portalpass.js asks whether the portal itself can be missed; this asks what happens INSIDE the section after it:
//     OFFPATH  the player lives 0.75 s+ in the section's mode more than 2.5 blocks from the route's height at the same x:
//              another way through (or a place to sit) the section was not built for -- "stuck in the middle"
//     SKIP     with no input or one hold from the portal on, the player gets to the section's end alive, though the route
//              needs 3+ presses there: the gameplay can be left out (a held cube / robot is tools/holds.js's, not this)
//   The way it got there is printed (e.g. "press 0.10 s early, then let go"). rules.js "portal skip"; test node tests/portalskip.js.
//   Exported: skipsOf(GD, w, events, o) -> [{t, x, mode, kind, how, off, presses, endT}]
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const TPS = 240, WIN = Math.round(0.35 * TPS), SHIFTS = [-48, -24, -12, 12, 24, 48], TAPS = [-24, 0, 24];
const OFF = 75, OFF_S = 0.75, SEC_MAX = 10 * TPS, MIN_SEC = TPS;
const clone = s => { const c = { ...s }; c.used = s.used.slice(); return c; };

// the route's height along the way (by progress x, 5-unit bins) and its section cuts
function routeShape(GD, path) {
  const yAt = new Map();
  for (const s of path) { if (s.dead) break; const k = Math.round(GD.progressX(s) / 5), y = GD.worldXY(s)[1]; if (!yAt.has(k)) yAt.set(k, [y, y]); else { const r = yAt.get(k); r[0] = Math.min(r[0], y); r[1] = Math.max(r[1], y); } }
  const near = x => { const k = Math.round(x / 5); for (let d = 0; d <= 3; d++) { const r = yAt.get(k - d) || yAt.get(k + d); if (r) return r; } return null; };
  return { near };
}

// play from the route's state at tick T0 with an input map, at most `max` ticks
function play(GD, w, base, T0, held0, ev, max, stopX) {
  const s = clone(base[T0]), out = [];
  let held = held0;
  for (let t = T0; t < T0 + max && !s.dead && !s.done; t++) {
    const e = ev.get(s.tick); let press = false;
    if (e === "press") { press = true; held = true; } else if (e === "release") held = false;
    GD.step(w, s, { press, held });
    out.push(clone(s));
    if (stopX != null && GD.progressX(s) >= stopX) break;
  }
  return out;
}

function skipsOf(GD, w, events, o = {}) {
  events = events.filter(e => typeof e === "object").slice().sort((a, b) => a.tick - b.tick);
  const base = GD.run(w, events).path, shape = routeShape(GD, base), out = [];
  // the sections: each mode change along the route
  const cuts = []; for (let i = 1; i < base.length; i++) if (base[i].dead) break; else if (base[i].mode !== base[i - 1].mode || !!base[i].mini !== !!base[i - 1].mini) cuts.push(i);
  for (let ci = 0; ci < cuts.length; ci++) {
    const tE = cuts[ci], tEnd = Math.min(cuts[ci + 1] ?? base.length - 1, tE + SEC_MAX, base.length - 1);
    if (tEnd - tE < MIN_SEC || base[tEnd].dead) continue;
    const K0 = events.filter(e => e.type === "press" && e.tick > tE && e.tick < tEnd).length; if (K0 < 2) continue;   // an auto stretch: stray taps there are tools/autocheck.js's
    const mode = base[tE].mode, endX = GD.progressX(base[tEnd]), K = events.filter(e => e.type === "press" && e.tick > tE && e.tick < tEnd).length;
    const T0 = Math.max(1, tE - WIN), pre = events.filter(e => e.tick < T0), last = pre[pre.length - 1], held0 = !!(last && last.type === "press");
    const inWin = events.filter(e => e.tick >= T0 && e.tick <= tE + WIN), rest = events.filter(e => e.tick > tE + WIN);
    const variants = [];
    for (const d of SHIFTS) if (inWin.length) variants.push([`${inWin[0].type} ${Math.abs(d / TPS).toFixed(2)} s ${d < 0 ? "early" : "late"}`, inWin.map(e => ({ ...e, tick: Math.max(T0, e.tick + d) }))]);
    const fp = inWin.findIndex(e => e.type === "press");
    if (fp >= 0) variants.push(["first press dropped", inWin.filter((e, i) => i !== fp && !(i === fp + 1 && e.type === "release"))]);
    for (const d of TAPS) variants.push([`an extra tap ${d ? Math.abs(d / TPS).toFixed(2) + " s " + (d < 0 ? "before" : "after") : "on"} the portal`, inWin.concat([{ tick: tE + d, type: "press" }, { tick: tE + d + 12, type: "release" }])]);
    variants.push(["as the route", inWin]);
    let worst = null;
    for (const [how, win] of variants) for (const cont of ["route", "none", "hold"]) {
      if (how === "as the route" && cont === "route") continue;   // the route itself
      const tail = cont === "route" ? rest : cont === "none" ? [{ tick: tE + WIN + 1, type: "release" }] : [{ tick: tE + WIN + 1, type: "press" }];
      const ev = new Map(); for (const e of win.concat(tail).sort((a, b) => a.tick - b.tick)) ev.set(e.tick, e.type);
      const p = play(GD, w, base, T0, held0, ev, (tEnd - T0) * 2 + TPS, endX);
      let run = 0, best = 0, bestAt = null, entered = false;
      for (const s of p) {
        if (s.dead) break;
        if (s.mode === mode) entered = true;
        if (!entered || s.mode !== mode || s.hidden) { run = 0; continue; }
        const x = GD.progressX(s), r = shape.near(x), y = GD.worldXY(s)[1];
        if (r && (y < r[0] - OFF || y > r[1] + OFF)) { run++; if (run > best) { best = run; bestAt = s; } } else run = 0;
      }
      const lastS = p[p.length - 1], reached = !!lastS && !lastS.dead && GD.progressX(lastS) >= endX - 1;
      const taps = [...ev.entries()].filter(([t, ty]) => ty === "press" && t > tE + WIN).length;
      const desc = `${how}, then ${cont === "route" ? "the route" : cont === "none" ? "let go" : "held"}`;
      let hit = null;
      if (best >= OFF_S * TPS) hit = { kind: "OFFPATH", off: +(best / TPS).toFixed(2), at: bestAt };
      else if (reached && cont !== "route" && K >= 3 && !(cont === "hold" && (mode === "cube" || mode === "robot"))) hit = { kind: "SKIP", off: 0, at: lastS };
      if (!hit) continue;
      const score = hit.kind === "SKIP" ? 99 : hit.off;
      if (!worst || score > worst.score) worst = { score, t: +(tE / TPS).toFixed(2), x: Math.round(GD.progressX(base[tE])), block: Math.round(GD.progressX(base[tE]) / 30), mode, kind: hit.kind, how: desc, off: hit.off, presses: K, endT: +(tEnd / TPS).toFixed(2), atT: +(hit.at.tick / TPS).toFixed(2), atY: Math.round(GD.worldXY(hit.at)[1]), taps };
    }
    if (worst) { delete worst.score; out.push(worst); }
  }
  return out;
}
module.exports = { skipsOf, routeFor: (...a) => routeFor(...a) };

function routeFor(GD, f, L, given) {
  if (given) { const j = JSON.parse(fs.readFileSync(given, "utf8")); return Array.isArray(j) ? j : j.events; }
  try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) return S.events; } catch (e) {}
  try { global.window = global.window || {}; if (!window.GD_LEVELS) require("../viewer/levels.js");
    const e = (window.GD_LEVELS || []).find(l => l.file && f.endsWith(l.file)); if (e && e.solution && e.solution.events) return e.solution.events; } catch (e) {}
  return require("./gravrepeat.js").routeOf(f);
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const { GD, readGdlvl } = require("./io.js"), quiet = a.includes("--quiet"), res = {};
  const show = (name, r, secs) => { console.log(`${name}: ${r.length ? r.length + " section(s) not fully played" : "every section played as built"}${secs ? `  (${secs} s)` : ""}`);
    if (!quiet) for (const e of r) console.log(`   ${e.kind} ${e.mode} from ${e.t} s (block ${e.block}, ${e.presses} presses to ${e.endT} s): ${e.how}${e.kind === "OFFPATH" ? ` -> ${e.off} s off the route at ${e.atT} s, y ${e.atY}` : " -> reaches the section's end"}`); };
  if (a[0] === "gen") {
    const SG = require("./sectiongen.js"), { specOf } = require("./layoutcheck.js"), { build } = require("./make.js");
    const types = a.slice(1).filter((x, i, l) => !x.startsWith("--") && !(l[i - 1] || "").startsWith("--"));
    const tier = opt("--tier", "hard"), n = +opt("--seeds", 4), cols = +opt("--cols", 48);
    for (const t of types) { let bad = 0, tot = 0;
      for (let s = 1; s <= n; s++) { let z; try { z = SG.make(t, { seed: s, tier, cols }); } catch (e) { continue; }
        if (!z || !z.presses || z.planOk === false) continue;
        const S = specOf(Object.assign({ key: t }, z)), lv = build(S.spec, "portalskip:" + t, {}).level, w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
        const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
        for (const q of z.presses) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
        const r = skipsOf(GD, w, ev); tot++; if (r.length) bad++; show(`${t} seed ${s}`, r); }
      console.log(`== ${t} (${tier}): ${bad} of ${tot} seeds with a section not fully played`); }
    process.exit(0); }
  let files = a.filter(x => x.endsWith(".gdlvl"));
  if (a[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => f.endsWith(".gdlvl") && !/arrival_test/.test(f)).map(f => path.join("levels", f));
  for (const f of files) { const t0 = Date.now(); try {
    const L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header), ev = routeFor(GD, f, L, opt("--route"));
    if (!ev) { if (a[0] !== "all") console.log(`${path.basename(f)}: no route`); continue; }
    if (GD.run(w, ev.filter(e => typeof e === "object")).dead) { console.log(`${path.basename(f)}: its route dies (skipped)`); continue; }
    const r = skipsOf(GD, w, ev); res[path.basename(f, ".gdlvl")] = r; show(path.basename(f, ".gdlvl"), r, ((Date.now() - t0) / 1000).toFixed(0));
    if (opt("--json")) fs.writeFileSync(opt("--json"), JSON.stringify(res, null, 1));   // peekable as it goes
  } catch (e) { console.log(`${f}: ${String(e.message).split("\n")[0]}`); } }
  process.exit(Object.values(res).some(r => r.length) ? 2 : 0);
}
