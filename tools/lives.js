// node tools/lives.js add <level.gdlvl> [--lives 5] [--checkpoints auto | --every <s> | --at x1,x2 (units)] [--out <file>]
// node tools/lives.js check <level.gdlvl> [--attempts 6] [--solve]
// node tools/lives.js spots <level.gdlvl> [--every <s>]
//   Lives and checkpoints on ANY classic level (LIVES.md; lib/lives.js builds the GD 2.2 trigger logic):
//   add    shifts the level right by the start lane (lib/lives.js LANE, ~0.5 s of flat run at the start speed, the player hidden until it is placed; the saved
//          route's ticks shift with it), puts the start logic in the lane, a checkpoint at each spot and the reset before
//          the end. --lives N (default 5). Spots: --at x (units, in the ORIGINAL level), --every s (one about every s seconds
//          of the route), or auto (= --every 15). Each spot is a calm moment of the saved route: a cube on its floor at the
//          start speed and normal gravity, no press for 0.4 s either side, the column above clear.
//   check  plays a session in the sim (every attempt runs the saved route's presses until the death that the route
//          itself never meets, so it dies where the level kills a player who stops pressing -- a session, not a skill
//          model), and with --solve solves the level once from each checkpoint (persistent items set as a respawn
//          there would have them): every checkpoint must be a start the level can be beaten from.
//   spots  prints the candidate spots only.
//   The start lane needs a level that starts as a cube on the ground (no start mode in the header).
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const LV = require("../lib/lives.js");
const args = process.argv.slice(2), cmd = args[0], file = args[1];
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
if (!cmd || !file) { console.log("usage: node tools/lives.js add|check|spots <level.gdlvl> [--lives N] [--every s | --at x,..] [--out f]"); process.exit(2); }

function routeOf(R) {
  const sol = R.level.solution || require("./solutions.js").get(R.levelStr, true);
  return sol && sol.ok && sol.events ? sol.events : null;
}
// calm spots on the route: cube, grounded on a floor, start speed, gravity 1, no press within QUIET ticks, room above
function spots(R, events) {
  const w = GD.makeWorld(R.level.objects, R.level.header), r = GD.run(w, events), P = r.path, TPS = GD.PHYS.TPS, QUIET = 0.4 * TPS;
  const presses = events.filter(e => e.type === "press").map(e => e.tick), sp0 = w.startSpeed;
  const out = [];
  for (let t = Math.round(2 * TPS); t < P.length - 3 * TPS; t += 6) {
    const s = P[t];
    if (s.mode !== "cube" || !s.grounded || s.grav !== 1 || s.sp !== sp0 || s.mini || s.p2) continue;
    if (presses.some(p => Math.abs(p - t) < QUIET)) continue;
    const floor = Math.round(s.y - 15), x = Math.round(s.x / 30) * 30 + 15;
    const clear = !w.items.some(b => (b.kind === "solid" || b.kind === "hazard" || b.kind === "slope") && b.x1 > x - 60 && b.x0 < x + 120 && b.y1 > floor + 1 && b.y0 < floor + LV.EXIT_DY + 60);
    if (clear) out.push({ x, floor, t: +(t / TPS).toFixed(2) });
  }
  return { list: out, endT: P.length / TPS, w };
}
function pick(S, o) {
  if (o.at) return o.at.split(",").map(Number).map(x => S.list.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).filter(Boolean);
  const every = +(o.every || 15), got = [];
  for (let T = every; T < S.endT - 3; T += every) {
    const c = S.list.filter(s => Math.abs(s.t - T) < every / 2 && !got.includes(s));
    if (c.length) got.push(c.reduce((a, b) => Math.abs(b.t - T) < Math.abs(a.t - T) ? b : a));
  }
  return got.filter((s, i) => !i || s.x > got[i - 1].x + 300);
}

const R = readGdlvl(file);
if (/(^|,)kA2,[1-7]/.test(R.level.header)) { console.log("!! the level starts in another mode than cube: the start lane is not built for that yet"); process.exit(1); }
if (cmd === "spots" || cmd === "add") {
  const ev = routeOf(R);
  if (!ev) { console.log("no saved route: node tools/solutions.js " + file + " first"); process.exit(1); }
  const S = spots(R, ev), chosen = pick(S, { at: opt("at"), every: opt("every") });
  console.log(`${S.list.length} calm spots; checkpoints at: ${chosen.map(c => `x ${c.x} (${c.t} s, floor ${c.floor})`).join(", ") || "none"}`);
  if (cmd === "spots") process.exit(0);
  const N = +opt("lives", 5), dx = LV.LANE, L = R.level;
  for (const o of L.objects) o.x += dx;
  const endX = Math.max(...L.objects.map(o => o.x)) + 90;
  const sys = LV.build({ lives: N, checkpoints: chosen.map(c => ({ x: c.x + dx, floor: c.floor })), endX });
  L.objects.push(...sys.objects.map(o => Object.assign({ rot: 0, flipX: false, flipY: false }, o)));
  // the route's ticks move by the lane's run time: the ticks the original start takes to reach x = LANE (no press)
  const P0 = GD.run(GD.makeWorld([{ id: 1, x: dx + 3000, y: 300, props: {} }], L.header), []).path, shift = P0.findIndex(q => q.x >= dx);
  const out = opt("out", file.replace(/\.gdlvl$/, "_lives.gdlvl"));
  writeGdlvl(out, R.rec, L);
  // the old route, shifted by the lane, as the new level's planned presses (the viewer replays it at once)
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: ev.map(e => ({ tick: e.tick + shift, type: e.type })), from: "tools/lives.js add", lives: N, checkpoints: sys.marks }, null, 1));
  console.log(`wrote ${out} (+ .planned.json): ${N} lives, ${sys.marks.length} checkpoints, route shifted ${shift} ticks`);
  process.exit(0);
}
if (cmd === "check") {
  const L = R.level, keep = LV.persistentItems(L.objects);
  if (!keep.length) { console.log("no persistent items: not a lives level (node tools/lives.js add first)"); process.exit(1); }
  const pl = file.replace(/\.gdlvl$/, ".planned.json"), ev = fs.existsSync(pl) ? JSON.parse(fs.readFileSync(pl, "utf8")).events : (routeOf(R) || []);
  // each attempt: the route's presses, cut a little earlier every time, so attempts die further and further on
  const n = +opt("attempts", 6), presses = ev.filter(e => e.type === "press").length;
  const S = LV.session(GD, L.objects, L.header, { attempts: n, events: (k, it) => {
    if (it[LV.ITEMS.C]) return [];   // from a checkpoint the route's ticks no longer fit: no presses (dies at the first need)
    const keepN = Math.round(presses * (k / n)); let seen = 0; return ev.filter(e => e.type !== "press" || ++seen <= keepN).filter((e, i, a) => e.type === "press" || a.slice(0, i).some(q => q.type === "press")); } });
  for (const a of S) console.log(`attempt ${a.k}: lives ${a.items[LV.ITEMS.L] || 0} checkpoint ${a.items0[LV.ITEMS.C] || 0} -> starts x ${a.startX}, ${a.done ? "clears" : "dies x " + a.deathX}`);
  if (args.includes("--solve")) {
    const K = L.objects.filter(o => o.id === 2902).length;
    for (let k = 0; k <= K; k++) {
      const w = GD.makeWorld(L.objects, L.header); w.itemStart = { [LV.ITEMS.L]: 2, [LV.ITEMS.S]: 1, [LV.ITEMS.C]: k };
      const t0 = Date.now(), r = GD.solve(w);
      console.log(`from ${k ? "checkpoint " + k : "the start"}: ${r.ok ? "beatable, " + r.clicks.length + " presses" : "NOT beatable: dies x " + Math.round((r.dieAt || {}).x || 0) + " " + (r.why || "")} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }
  }
}
