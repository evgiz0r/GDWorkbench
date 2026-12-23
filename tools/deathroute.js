// node tools/deathroute.js <lives level.gdlvl> [--route r.json] [--out f.json] [--margin 0.6]
//   -> a probe "runs" file (mod v0.9.0: one press list per attempt) that DIES ONCE AFTER EVERY CHECKPOINT and plays on from
//      each respawn, so one GD run shows every respawn: where the player, the camera and the HUD are after each death.
//
// Evgeni 2026-11-30 on TowerOfSkill v11 in GD: "the lives are going crazy", "the respawn is offmap as well", "i hope its not a
// slop plaster fest that will just break on every checkpoint floor and death". The sim's camera after a teleport / respawn is
// a guess; this run measures GD's own, every checkpoint at once (then `node tools/probe.js result --last-batch`).
//
// How (all in our sim first, lib/lives.js session semantics: persistent items carried over, GD's restart per death):
//   attempt 1: from the start, stop pressing before checkpoint 1 -> a death that costs no life (LIVES.md)
//   then, each attempt: find where it respawns (a run with no presses: its first teleport); if that checkpoint was not yet
//   respawned at, play the route from there past the NEXT checkpoint and stop pressing --margin s later (dies -> the next
//   respawn is that checkpoint); a respawn at the start (game over) plays on to the first checkpoint not yet tested.
//   The route's presses are moved onto the respawn's ticks (the best of +-16 ticks that gets past the target in the sim).
//   The last attempt plays to the end.
// Output {level, events (= run 1), runs: [{from, die, ticks, events}], watch}: HUD groups watched every 8 ticks and shots
// 0.25 s and 1.5 s after each respawn (the mod's ticks count from each attempt's start).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const LV = require("../lib/lives.js");
const TPS = 240;

function plan(file, o = {}) {
  const R = readGdlvl(file), objs = R.level.objects, hdr = R.level.header;
  const base = file.replace(/\.gdlvl$/, "");
  const P = JSON.parse(fs.readFileSync(o.route || base + ".planned.json", "utf8"));
  const cps = (P.checkpoints || []).map(c => c.x).sort((a, b) => a - b);
  if (!cps.length) throw new Error("no checkpoints in " + (o.route || base + ".planned.json"));
  const keep = LV.persistentItems(objs), worlds = new Map();
  const world = carry => { const k = JSON.stringify(carry); if (!worlds.has(k)) { const w = GD.makeWorld(objs, hdr); w.itemStart = Object.assign({}, carry); worlds.set(k, w); } return worlds.get(k); };
  const X = s => GD.worldXY(s)[0];
  // the full route from the start, and the tick it passes each x
  const full = GD.run(world({}), P.events).path;
  const tickAt = x => { for (let i = 0; i < full.length; i++) if (X(full[i]) >= x && !full[i].dead) return i; return -1; };
  // the route's presses from route tick T0 on, moved by `sh`, cut at route tick Tcut
  const slice = (T0, sh, Tcut) => {
    const ev = [], held = P.events.filter(e => e.tick <= T0).reduce((h, e) => e.type === "press" ? true : e.type === "release" ? false : h, false);
    if (held) ev.push({ tick: T0 + sh, type: "press" });
    for (const e of P.events) if (e.tick > T0 && (Tcut == null || e.tick <= Tcut)) ev.push({ tick: e.tick + sh, type: e.type });
    if (Tcut != null && ev.length && ev[ev.length - 1].type === "press") ev.push({ tick: Tcut + sh, type: "release" });
    return ev.filter(e => e.tick >= 0);
  };
  const margin = Math.round((o.margin || 0.6) * TPS), tested = new Set(), runs = [];
  let carry = {};
  const step = (ev, note) => {
    const r = GD.run(world(carry), ev), p = r.path, tp = p.find(s => s.tpd);
    const items = Object.assign({}, r.end.it || {}), next = {};
    for (const i of keep) if (items[i]) next[i] = items[i];
    carry = next;
    return { dead: !!r.dead, done: !!r.done, endX: Math.round(X(r.end)), why: r.dead ? r.why : "", ticks: p.length, startTick: tp ? tp.tick : 0, startX: tp ? Math.round(tp.x) : 0, note };
  };
  // attempt 1: die before checkpoint 1 (the route cut 1 s before it, or earlier when the player rolls on past it alive)
  const t1 = tickAt(cps[0]);
  { const start = carry; let ev, r;
    for (let back = 1; back <= 12; back++) {
      carry = start; ev = slice(-1, 0, Math.max(0, t1 - back * TPS)); r = step(ev, "dies before checkpoint 1 (no life lost)");
      if (r.dead && r.endX < cps[0]) break;
    }
    runs.push(Object.assign({ from: "start", events: ev }, r)); }
  for (let guard = 0; guard < 3 * cps.length + 4; guard++) {
    // where does this attempt respawn? (a run with no presses, on a copy of carry)
    const save = carry, probe = GD.run(world(carry), []).path, tp = probe.find(s => s.tpd);
    const sx = tp ? X(tp) : 0;
    // the respawn's countdown runs under a time warp (lib/lives.js o.respawn): align on the first tick the player moves at
    // full speed again (over 40 units in the next 40 ticks), where the route is at the same x
    let st = tp ? tp.tick : 0;
    if (tp) for (let k = probe.indexOf(tp); k + 40 < probe.length; k++) if (X(probe[k + 40]) - X(probe[k]) > 40) { st = k; break; }
    const at = tp ? cps.findIndex(c => Math.abs(c - sx) < 60) : -1;    // -1 = from the start
    let target;
    if (at >= 0 && !tested.has(at)) { tested.add(at); target = at + 1; }
    else target = cps.findIndex((c, i) => !tested.has(i) && i > at);
    const last = target < 0 || target >= cps.length;
    // the route moved onto this attempt's ticks
    const T0 = at >= 0 ? tickAt(X(probe[st])) : -1, Tt = last ? null : tickAt(cps[target]) + margin;
    let best = null;
    for (const d of at >= 0 ? [0, 1, -1, 2, -2, 4, -4, 8, -8, 12, -12, 16, -16] : [0]) {
      const sh = at >= 0 ? st - T0 + d : 0, ev = slice(T0, sh, Tt);
      carry = save; const r = GD.run(world(carry), ev); const far = X(r.end);
      const ok = last ? r.done : far >= cps[target];
      if (!best || far > best.far) best = { ev, far, ok, d };
      if (ok) break;
    }
    carry = save;
    const r = step(best.ev, (at >= 0 ? `respawn at checkpoint ${at + 1}` : "from the start") + (last ? ", plays to the end" : `, dies past checkpoint ${target + 1}`) + (best.ok ? "" : " -- !! the sim does not get there"));
    runs.push(Object.assign({ from: at >= 0 ? "cp" + (at + 1) : "start", events: best.ev, nudge: best.d }, r));
    if (last || r.done) break;
  }
  const shots = new Set();
  for (const r of runs) for (const dt of [0.25, 1.5]) shots.add(r.startTick + Math.round(dt * TPS));
  let groups = [];
  try { groups = (JSON.parse(fs.readFileSync(base + ".probe.json", "utf8")).watch || {}).groups || []; } catch {}
  return { level: R.name, from: "tools/deathroute.js", events: runs[0].events, runs: runs.map(r => ({ from: r.from, note: r.note, die: r.dead ? r.endX : null, done: r.done, ticks: r.ticks, startTick: r.startTick, events: r.events })),
    watch: { groups, every: 8, shots: [...shots].sort((a, b) => a - b), half: true }, tested: [...tested].map(i => i + 1) };
}
module.exports = { plan };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => x.endsWith(".gdlvl")), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!f) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const out = plan(f, { route: opt("--route"), margin: opt("--margin") && +opt("--margin") });
  const outF = opt("--out") || f.replace(/\.gdlvl$/, ".deaths.json");
  fs.writeFileSync(outF, JSON.stringify(out));
  out.runs.forEach((r, i) => console.log(`  ${i + 1}. ${r.note}: ${r.done ? "clears" : r.die != null ? "dies at x " + r.die : "?"} (${(r.ticks / TPS).toFixed(1)} s)`));
  console.log(`checkpoints respawned at: ${out.tested.join(", ")} -> ${outF}\nplay: node tools/probe.js play file:${f} --events ${outF} --launch   (mod v0.9.0+, GD closed)`);
}
