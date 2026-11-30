// node tools/waveentry.js <level.gdlvl> [...] [--secs 0.5] [--all]  -- wave entries that kill a player who does not click
//   --all (Evgeni 2026-11-30, GDLM 90's ship entry: "on every transition ... we need to give some grace time. cant die in like
//   0.5 seconds of transition"): EVERY mode change on the route, and both no input and held must live `secs` (a FAIL either way).
//   Evgeni 2026-11-29 (Hellgate): "in the wave transitions, sometimes there are no D blocks on the floors so if i dont click i
//   just die. its very bad practive for waves. they either have to enter with some room so the can fall a bit. but cant expect
//   anybody to avoid the ground after wave in a calm transition." At every tick the saved route turns into a wave (a portal from
//   another mode), the route is played up to there and the button then let go (NOINPUT) -- or held (HELD) -- for `secs`
//   (default 0.5 s): a death in that time is a FAIL for no input, a note for held. lib/scenejoin.js puts D blocks (1755) on the
//   floors and roofs around a wave portal and leaves room to fall; the wave generators start with room under the entry row.
//   With no saved route (a fresh build, the cloud) every wave portal is tried the same way from its whole height: the player
//   put a few units before it in the mode before it, at each 10 units of the portal's span, at the speed there, let go (STATIC;
//   triggers before that x are not played, so a moving block there is where it was built).
//   entries(GD, w, events, path, {secs}); staticEntries(GD, w, objects, {secs}) -> [{x, y, dies, at, why}] -> [{t, x, noinput: {dies, at}, held: {dies, at}}]; report.js notes a FAIL.
"use strict";
function entries(GD, w, events, path, o = {}) {
  const TPS = 240, N = Math.round((o.secs ?? 0.5) * TPS), out = [];
  for (let t = 1; t < path.length; t++) {
    if (!path[t] || !path[t - 1] || path[t].dead) continue;
    if (o.all ? path[t].mode === path[t - 1].mode : (path[t].mode !== "wave" || path[t - 1].mode === "wave")) continue;
    const mode = path[t].mode;
    const pre = events.filter(e => e.tick < t), down = pre.length && pre[pre.length - 1].type === "press";
    const tryIt = hold => { const ev = pre.slice(); if (down && !hold) ev.push({ tick: t, type: "release" }); if (!down && hold) ev.push({ tick: t, type: "press" });
      const p = GD.run(w, ev).path; for (let k = t; k < Math.min(p.length, t + N); k++) { if (p[k].dead) return { dies: true, at: +((k - t) / TPS).toFixed(2) }; if (p[k].mode !== mode) break; }
      return { dies: false }; };
    out.push({ t: +(t / TPS).toFixed(2), from: path[t - 1].mode, to: mode, x: +((GD.progressX ? GD.progressX(path[t]) : path[t].x) / 30).toFixed(1), noinput: tryIt(false), held: tryIt(true) });
  }
  return out;
}
function staticEntries(GD, w, objects, o = {}) {
  const OBJ = require("../lib/objects.js"), TPS = 240, N = Math.round((o.secs ?? 0.5) * TPS), out = [];
  const info = ob => OBJ.objInfo(ob.id) || {}, modes = objects.filter(ob => info(ob).kind === "mode").sort((a, b) => a.x - b.x);
  const speeds = objects.filter(ob => info(ob).kind === "speed").sort((a, b) => a.x - b.x);
  for (const p of modes) { if (info(p).mode !== "wave") continue;
    const before = modes.filter(q => q.x < p.x - 5).pop(), prevMode = before ? info(before).mode : ((w.start && w.start.mode) || "cube");
    if (prevMode === "wave") continue;
    const spd = speeds.filter(q => q.x < p.x).pop(), sp = spd ? info(spd).speed : w.startSpeed;
    const h = ((info(p).hit && info(p).hit.h) || 86) * (+((p.props && p.props["32"]) || 1)), rows = [];
    for (let y = p.y - h / 2 + 5; y <= p.y + h / 2 - 5; y += 10) rows.push(y);
    for (const y of rows) { if (y < 6) continue;
      const s = Object.assign(GD.startState(w), { x: p.x - 12, y, vy: 0, sp, mode: prevMode, grounded: false, floorY: 0, ceilY: Infinity });
      let t0 = -1, dies = false, at = 0, why = "";
      for (let k = 0; k < N + 60 && !s.dead && !s.done; k++) { GD.step(w, s, { press: false, held: false });
        if (t0 < 0 && s.mode === "wave") t0 = k; if (t0 >= 0 && k - t0 >= N) break; if (t0 < 0 && k > 40) break; }
      if (s.dead && t0 >= 0) { dies = true; at = +((s.tick - t0) / TPS).toFixed(2); why = s.why; }
      if (t0 >= 0) out.push({ x: +(p.x / 30).toFixed(1), y: Math.round(y), from: prevMode, dies, at, why }); } }
  return out;
}
module.exports = { entries, staticEntries };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--") && !/^[0-9.]+$/.test(x)), secs = a.includes("--secs") ? +a[a.indexOf("--secs") + 1] : 0.5;
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  require("./heavy.js").claim();
  const { readGdlvl, GD } = require("./io.js"); let fails = 0;
  for (const f of files) { const L = readGdlvl(f), S = require("./solutions.js").get(L.levelStr, true);
    const w = GD.makeWorld(L.level.objects, L.level.header);
    if (!S || !S.events || a.includes("--static")) { const r = staticEntries(GD, w, L.level.objects, { secs }), por = new Map();
      for (const q of r) { const k = q.x; if (!por.has(k)) por.set(k, []); por.get(k).push(q); }
      let nb = 0; for (const [x, qs] of por) if (qs.some(q => q.dies)) nb++; fails += nb;
      console.log(`${L.name} (no saved route: each wave portal from its whole height): ${por.size} wave portal(s), ${nb} kill a player who lets go`);
      for (const [x, qs] of por) { const d = qs.filter(q => q.dies); console.log(`   ${d.length ? "FAIL" : "ok  "} block ${x} from ${qs[0].from}: ${d.length ? d.length + " of " + qs.length + " heights die (y " + d.map(q => q.y).join(",") + "; first after " + d[0].at + " s, " + d[0].why + ")" : "every height lives"}`); }
      continue; }
    const all = a.includes("--all"), path = GD.run(w, S.events).path, r = entries(GD, w, S.events, path, { secs, all });
    const bad = r.filter(q => q.noinput.dies || (all && q.held.dies)); fails += bad.length;
    console.log(`${L.name}: ${r.length} wave entr${r.length === 1 ? "y" : "ies"}, ${bad.length} kill with no input in ${secs} s, ${r.filter(q => q.held.dies).length} when held`);
    for (const q of r) console.log(`   ${q.noinput.dies || (all && q.held.dies) ? "FAIL" : "ok  "} ${q.t} s, block ${q.x}${all ? " " + q.from + " -> " + q.to : ""}: no input ${q.noinput.dies ? "dies after " + q.noinput.at + " s" : "lives"}, held ${q.held.dies ? "dies after " + q.held.at + " s" : "lives"}`); }
  process.exitCode = fails ? 1 : 0;
}
