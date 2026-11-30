// node tools/portalreact.js <level.gdlvl> [...]                          -- a finished level along its saved route
//      node tools/portalreact.js gen <type ...> [--tier hard] [--seeds 3] [--cols 48]
//      node tools/portalreact.js mains <levels.local.js> [--out knowledge/mains/react.json]   (PC: RobTop's levels stay local)
//   -> REACTION AFTER A PORTAL (Evgeni 2026-11-30 on ThroughHell's stair path: "its harder than other a lot because of quick
//      reaction after portal swaps we need to do, compared to inputs after portals in other places"). Per press: the time from
//      the last portal switch (mode, speed, size, gravity portal) to the END of its timing window -- how long the player has,
//      once the world has turned, to press. A press whose window opens before the portal needs no reaction (left out).
//      lib/difficulty.js already cuts a window closing under SETTLE (300 ms) after a switch; the stair path's flips sit at
//      370-410 ms, just past it, so they cost nothing. scoreV2's REACT term (V2.REACT_MS, V2.REACT_PEN) prices the stretch
//      from SETTLE up to REACT_MS. `mains` also fits it: v2 with each REACT setting vs Evgeni's ranking (Spearman), numbers
//      only -> knowledge/mains/react.json.
//   Exported: reactOf(GD, world, events) -> [{t, tick, mode, react, ms}] (react in ms), BUCKETS.
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path");
const BUCKETS = [300, 450, 600, 800];
const DF = () => require("../lib/difficulty.js");

// the after-portal presses of a route, from the difficulty model's own actions (its afterSwitchMs)
function reactOfActs(acts) {
  return acts.filter(a => a.afterSwitchMs != null && a.afterSwitchMs < 1000 && !(a.ms > a.afterSwitchMs + 1) && a.routeBug !== "double")
    .map(a => ({ t: +(a.tick / 240).toFixed(2), tick: a.tick, mode: a.mode, react: Math.round(a.afterSwitchMs), ms: Math.round(a.ms) }));
}
function reactOf(GD, w, ev, o = {}) {
  const d = DF().difficulty(w, { events: ev }, Object.assign({ raw: true, route: false }, o));
  return { rows: reactOfActs(d.actions), seconds: d.seconds, presses: d.inputs, d };
}
const counts = (rows, secs) => Object.fromEntries(BUCKETS.map(b => [`under${b}`, rows.filter(r => r.react < b).length]).concat([["perMin600", +(rows.filter(r => r.react < 600).length / Math.max(secs, 1e-9) * 60).toFixed(2)]]));
module.exports = { reactOf, reactOfActs, BUCKETS, counts };

// Spearman rank correlation
function spearman(x, y) {
  const rk = v => { const o = v.map((a, i) => [a, i]).sort((p, q) => p[0] - q[0]), r = Array(v.length);
    for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; };
  const a = rk(x), b = rk(y), n = x.length, m = (n - 1) / 2; let s = 0, sa = 0, sb = 0;
  for (let i = 0; i < n; i++) { s += (a[i] - m) * (b[i] - m); sa += (a[i] - m) ** 2; sb += (b[i] - m) ** 2; }
  return s / Math.sqrt(sa * sb);
}
module.exports.spearman = spearman;

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const { GD, readGdlvl } = require("./io.js"); Object.assign(GD, DF());
  const line = (name, r) => { const c = counts(r.rows, r.seconds), v = r.rows.map(x => x.react).sort((p, q) => p - q);
    return `${name.padEnd(14)} ${r.seconds.toFixed(1)} s, ${r.presses} presses, after a portal: ${BUCKETS.map(b => `<${b} ms ${c["under" + b]}`).join(", ")}${v.length ? `  (${v.slice(0, 8).join(", ")} ms)` : ""}`; };
  if (a[0] === "gen") {
    const SG = require("./sectiongen.js"), { specOf } = require("./layoutcheck.js"), { build } = require("./make.js");
    const types = a.slice(1).filter((x, i, l) => !x.startsWith("--") && !(l[i - 1] || "").startsWith("--"));
    const tier = opt("--tier", "hard"), n = +opt("--seeds", 3), cols = +opt("--cols", 48);
    const asLevel = z => { const S = specOf(z), lv = build(S.spec, "portalreact:" + z.key, {}).level, w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
      const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
      for (const q of z.presses || []) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
      return { w, ev }; };
    for (const t of types) { const tot = { rows: [], seconds: 0, presses: 0 };
      for (let s = 1; s <= n; s++) { let z; try { z = SG.make(t, { seed: s, tier, cols }); } catch (e) { continue; }
        if (!z || !z.presses || z.planOk === false) continue; const L = asLevel(Object.assign({ key: t }, z)), r = reactOf(GD, L.w, L.ev);
        tot.rows.push(...r.rows); tot.seconds += r.seconds; tot.presses += r.presses; }
      console.log(line(t, tot)); }
    process.exit(0); }
  if (a[0] === "mains") {
    // per main: the after-portal presses, and v2 with each REACT setting; the setting whose v2 ranks the mains closest to
    // Evgeni's ranking (knowledge/difficulty_rank_user.json) is the fit. Numbers only.
    global.window = global; require(path.resolve(a[1]));
    const R = path.join(__dirname, ".."), out = opt("--out", path.join(R, "knowledge", "mains", "react.json"));
    const rank = JSON.parse(fs.readFileSync(path.join(R, "knowledge", "difficulty_rank_user.json"), "utf8")).rank;
    const GRID = [[0, 0]]; for (const ms of [450, 600, 800]) for (const pen of [0.05, 0.1, 0.2, 0.3]) GRID.push([ms, pen]);
    const res = { note: "tools/portalreact.js mains: numbers only (after-portal presses per main level, v2 per REACT setting)", at: new Date().toISOString(), grid: GRID, levels: {} };
    for (const e of window.GD_LEVELS_LOCAL || []) {
      const m = /^official (\d+): ([^(]+)$/.exec(e.name); if (!m || !e.solution || !e.solution.ok) continue;
      const L = GD.parseLevel(e.level), w = GD.makeWorld(L.objects, L.header), t0 = Date.now();
      try { const r = reactOf(GD, w, e.solution.events, { route: undefined, raw: false }), pth = GD.run(w, r.d.events).path, fly = DF().flyRoom(w, pth);
        const v2 = GRID.map(([ms, pen]) => +DF().scoreV2(w, pth, r.d.actions.map(x => ({ ...x })), fly, { v2: { REACT_MS: ms, REACT_PEN: pen } }).score.toFixed(3));
        res.levels[m[1]] = { name: m[2].trim(), seconds: +r.seconds.toFixed(1), presses: r.presses, ...counts(r.rows, r.seconds), react: r.rows.map(x => [x.t, x.mode, x.react, x.ms]), v2 };
        console.log(line(m[2].trim().slice(0, 14), r), `${((Date.now() - t0) / 1000).toFixed(0)} s`);
      } catch (err) { console.log(m[1], "failed:", String(err.message).split("\n")[0]); continue; }
      fs.writeFileSync(out, JSON.stringify(res, null, 1));   // peekable as it goes
    }
    const ns = Object.keys(res.levels).filter(n => rank[n] != null);
    res.fit = GRID.map(([ms, pen], i) => ({ REACT_MS: ms, REACT_PEN: pen, spearman: +spearman(ns.map(n => res.levels[n].v2[i]), ns.map(n => rank[n])).toFixed(4) }));
    fs.writeFileSync(out, JSON.stringify(res, null, 1));
    for (const f of res.fit) console.log(`REACT_MS ${f.REACT_MS} PEN ${f.REACT_PEN}: spearman ${f.spearman}`);
    process.exit(0); }
  const GR = require("./gravrepeat.js");
  for (const f of a.filter(x => x.endsWith(".gdlvl"))) { try {
    const L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header); let ev = null;
    try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; } catch (e) {}
    if (!ev) ev = GR.routeOf(f); if (!ev) { console.log(`${path.basename(f)}: no route`); continue; }
    const r = reactOf(GD, w, ev);
    console.log(line(path.basename(f, ".gdlvl"), r));
    for (const x of r.rows.filter(x => x.react < 600).slice(0, 12)) console.log(`  ${x.react} ms at ${x.t} s (${x.mode}, window ${x.ms} ms)`);
  } catch (e) { console.log(`${f}: ${e.message}`); } }
}
