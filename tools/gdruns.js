#!/usr/bin/env node
"use strict";
// The main levels as real GD played them (probe mod, 2026-12-24), against today's simulation, tick by tick.
//   node tools/gdruns.js [n ...]                 one line per level: where sim and game first part, and how far each got
//   node tools/gdruns.js <n> --all [--jump 0.3]  every tick where the gap between them jumps by more than that, one-tick blips too
//   node tools/gdruns.js <n> --at 480-490        both runs side by side
// Files: knowledge/mains/gdruns/NN.tsv.gz (else local/mains/gdruns/): "# {json: level, outcome, tick, events}", then a row a tick
// (tick x y vy mode gravity mini speed held). y is GD's (90 above ours); row n is the sim's step n - 1.
// NN.p2.tsv.gz: the second player of a dual stretch (tick x y vy mode gravity mini ground), compared where the sim is dual too.
// Community levels the same way: names instead of numbers, <id>.<route> (--ladder = all of them), their runs in local/ or knowledge/ladder/gdruns/<name>.tsv.gz
// (written on the PC, tools/probeparts.js) and the levels in local/community/<id>.gdlvl. The levels never go in git: other people's.
// The levels themselves come from local/ (tools/difficulty_solve.js levelText), never from git.
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const { GD, readGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, "..");
const DIRS = ["knowledge", "local"].map(d => path.join(ROOT, d, "mains", "gdruns"));
const LADDERS = ["local", "knowledge"].map(d => path.join(ROOT, d, "ladder", "gdruns")), isMain = n => /^\d{1,2}(\.\w+)?$/.test(String(n));   // "6", or "6.roomy" = another route of it (tools/mainsplay.js)
const two = n => String(n).replace(/^\d(?!\d)/, "0$&");

function list() {
  return [...new Set(DIRS.flatMap(d => fs.existsSync(d) ? fs.readdirSync(d) : []).map(f => (/^(\d\d)\.tsv\.gz$/.exec(f) || [])[1]).filter(Boolean))].map(Number).sort((a, b) => a - b);
}

const ladder = () => [...new Set(LADDERS.flatMap(d => fs.existsSync(d) ? fs.readdirSync(d) : []).map(f => (/^(\d+\.\w+)\.tsv\.gz$/.exec(f) || [])[1]).filter(Boolean))].sort();

function load(n) {
  const f = (isMain(n) ? DIRS : LADDERS).map(d => path.join(d, two(n) + ".tsv.gz")).find(p => fs.existsSync(p));
  if (!f) return null;
  const L = zlib.gunzipSync(fs.readFileSync(f)).toString().split("\n");
  const head = JSON.parse(L[0].replace(/^# /, "")), rows = [];
  for (const l of L.slice(1)) {
    const c = l.split("\t");
    if (c.length < 9 || !/^\d/.test(c[0])) continue;
    rows[+c[0] - 1] = { x: +c[1], y: +c[2] - 90, vy: +c[3], mode: c[4], grav: +c[5] > 0 ? 1 : -1, mini: c[6] === "1", sp: +c[7], held: c[8] === "1" };
  }
  return Object.assign(head, { rows, rows2: load2(n) });
}

function load2(n) {
  const f = DIRS.map(d => path.join(d, two(n) + ".p2.tsv.gz")).find(p => fs.existsSync(p));
  if (!f) return isMain(n) ? null : logP2(n);
  const rows = [];
  for (const l of zlib.gunzipSync(fs.readFileSync(f)).toString().split("\n")) {
    const c = l.split("\t");
    if (/^\d/.test(c[0])) rows[+c[0] - 1] = { x: +c[1], y: +c[2] - 90, vy: +c[3], mode: c[4], grav: +c[5] > 0 ? 1 : -1, mini: c[6] === "1" };
  }
  return rows;
}

// a community play's second player, out of its probe log (local/ladder/logs/, tools/ladderplay.js)
function logP2(n) {
  const f = path.join(ROOT, "local", "ladder", "logs", n + ".jsonl"); if (!fs.existsSync(f)) return null;
  const rows = [];
  for (const l of fs.readFileSync(f, "utf8").split("\n")) if (l.startsWith('{"t":"tick"') && l.includes('"p2":[')) {
    const r = JSON.parse(l), p = r.p2; rows[r.n - 1] = { x: p[8], y: p[9] - 90, vy: p[2], mode: p[3], grav: p[4] ? -1 : 1, mini: p[6] < 1 };
  }
  return rows.length ? rows : null;
}

// the second player's partings, as `partings` counts the first's
function partings2(sim, run, jump = 0.3, all = false) {
  if (!run.rows2) return [];
  // the simulation keeps one x (and one frame) for both players, on the first
  const two = { path: sim.path.map(s => s.p2 ? Object.assign(GD.cloneState(s), s.p2, { x: s.p2.x === undefined ? s.x : s.p2.x }) : null) };
  return partings(two, Object.assign({}, run, { rows: run.rows2 }), jump, all);
}

function world(n) {
  const L = isMain(n) ? GD.parseLevel(require("./difficulty_solve.js").levelText(parseInt(n, 10))) : readGdlvl(path.join(ROOT, "local", "community", String(n).split(".")[0] + ".gdlvl")).level;
  return GD.playWorld(GD.makeWorld(L.objects, L.header));
}

// the two runs on one tick, both in the level's own coordinates (Dash turns its gameplay): [dx, dy], sim - game
const END = 50;   // a cleared run's last ticks are GD's end animation, which the sim does not play
function gapAt(sim, run, t) {
  const p = sim.path[t], g = run.rows[t];
  if (!p || !g || (run.outcome !== "died" && t > sim.path.length - END)) return null;
  const [x, y] = GD.worldXY(p);
  return [x - g.x, y - g.y];
}

// the ticks where that gap moves by more than `jump` and is still there 3 ticks later (`all`: one-tick blips too, such as a
// landing GD shows a tick apart)
function partings(sim, run, jump = 0.3, all = false) {
  const out = [];
  let was = [0, 0];
  for (let t = 1; t < run.rows.length; t++) {
    const d = gapAt(sim, run, t);
    if (!d) continue;
    const moved = v => Math.abs(v[0] - was[0]) > jump || Math.abs(v[1] - was[1]) > jump, later = gapAt(sim, run, t + 3);
    if (!moved(d)) { was = d; continue; }
    if (!all && later && !moved(later)) continue;
    out.push({ t, dx: d[0], dy: d[1], sim: sim.path[t], gd: run.rows[t] });
    was = d;
  }
  return out;
}

// a gap that GROWS slowly: `partings` compares each tick with the one before, so a speed a little wrong (0.2 units a tick) never shows
// there (Bonus #4 28270854, 2026-12-25: "no parting" with the robot 13 units off when GD died). The first tick from which the two are
// more than `jump` apart for 5 ticks running, and the largest such gap; null = they really are together all the way.
function drift(sim, run, jump = 0.3) {
  let n = 0, first = null, max = 0, low = Infinity;
  for (let t = 1; t < run.rows.length; t++) {
    const d = gapAt(sim, run, t); if (!d) continue;
    const g = Math.max(Math.abs(d[0]), Math.abs(d[1]));
    if (g <= jump) { n = 0; low = Infinity; continue; }
    low = Math.min(low, g);
    if (++n >= 5) { if (first === null) first = t - 4; max = Math.max(max, n === 5 ? low : g); }
  }
  return first === null ? null : { t: first, max };
}

const show = (p, [x, y] = [p.x, p.y]) => `${x.toFixed(2).padStart(9)} ${y.toFixed(3).padStart(8)} ${String(+p.vy.toFixed(3)).padStart(7)} ${p.mode}${p.grav < 0 ? "^" : ""}${p.mini ? " mini" : ""}`;
const showSim = p => show(p, GD.worldXY(p));

function compare(n) {
  const run = load(n), w = world(n); w.second = run.attempt === 2 || undefined; if (w.twoPlayer) w.alone2 = !run.both;   // (a two-player level: was player 2's button pressed too)
  const sim = GD.run(w, run.events, { asGame: true });   // (a spider's press, one tick earlier than a plan's)
  return { run, w, sim };
}

module.exports = { list, ladder, load, world, compare, partings, partings2, drift };

if (require.main === module) {
  const A = process.argv.slice(2), opt = k => { const i = A.indexOf("--" + k); return i < 0 ? undefined : A[i + 1]; };
  const ns = []; for (const a of A) { if (a.startsWith("--")) break; ns.push(/^\d{1,2}$/.test(a) ? +a : a); }
  // the recorded plays are in git (knowledge/ladder/gdruns/), the levels are not: a play without its level here is left out, and counted
  const hasLevel = n => fs.existsSync(path.join(ROOT, "local", "community", n.split(".")[0] + ".gdlvl"));
  const all = A.includes("--ladder") && !ns.length ? ladder() : [], here = all.filter(hasLevel);
  if (all.length > here.length) console.log(`${all.length - here.length} of ${all.length} plays left out: their levels are not in local/community`);
  for (const n of ns.length ? ns : A.includes("--ladder") ? here : list()) {
    const { run, sim } = compare(n);
    if (opt("at")) {
      const [a, b] = opt("at").split("-").map(Number);
      console.log(`level ${n}   tick |   sim x        y      vy          |   game x       y      vy`);
      for (let t = a; t <= b; t++) { const p = sim.path[t], g = run.rows[t]; console.log(`${t} ${g && g.held ? "#" : "."} | ${p ? showSim(p) + (p.act ? " (" + p.act + ")" : "") + (p.dead ? " DEAD " + p.why : "") : "-"} | ${g ? show(g) : "-"}`); }
      continue;
    }
    const P = partings(sim, run, +(opt("jump") || 0.3), A.includes("--all")), f = P[0], D = f ? null : drift(sim, run, +(opt("jump") || 0.3));
    console.log(`${two(n)}  game ${run.outcome}${run.outcome === "died" ? " " + run.tick : ""}, sim ${sim.dead ? "dies " + (sim.path.length - 1) : "clears"}; `
      + (f ? `${P.length} partings, first at tick ${f.t} (block ${(f.gd.x / 30).toFixed(1)}, ${f.gd.mode}): ${f.dx.toFixed(2)}, ${f.dy.toFixed(2)}` : D ? `no parting, but drifts from tick ${D.t} up to ${D.max.toFixed(1)}` : "no parting"));
    const Q = partings2(sim, run, +(opt("jump") || 0.3), A.includes("--all"));
    if (run.rows2) console.log(`    second player: ${Q.length ? `${Q.length} partings, first at tick ${Q[0].t}` : "no parting"}`);
    if (A.includes("--all")) for (const p of P.concat(Q)) console.log(`   ${p.t}  sim ${showSim(p.sim)} | game ${show(p.gd)}`);
  }
}
