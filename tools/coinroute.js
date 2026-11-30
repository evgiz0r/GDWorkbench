// node tools/coinroute.js <level.gdlvl> [--spec specs/NN.json] [--save]   -- does a route take EVERY coin, and the main one none?
//
// Evgeni 2026-11-30, HouseAdventure's 3 coins: each coin is a choice off the main route (skip a pad, catch 3 parachutes, a flip
// at the sofa's end). This proves both sides on today's sim:
//   main  the saved route clears and takes no coin it was not meant to (prints the coins it takes)
//   coins a route that takes every coin (lib/physics.js w.needCoins: passing a coin without it is a dead end), solved from the
//         saved route's presses (tools/seedsolve.js), searching only where it misses one. Waypoints a coin depends on but the
//         sim can't demand by itself (the parachutes that switch coin 2 on) come from the spec's coins.chutes ([t, y]: the ship
//         must be there): each is a temporary coin in the solve's world only; the route found is then replayed on the REAL
//         level with needCoins, which must clear with every coin.
// --save writes the coin route to local/coins/<level base>.json (events), for the viewer's ghost or a probe run.
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const SS = require("./seedsolve.js");
const TPS = 240, V1 = 311.58;

function seedsOf(events) {
  const out = []; let p = null;
  for (const e of events) { if (e.type === "press") p = e.tick; else if (e.type === "release" && p != null) { out.push({ t: p / TPS, hold: Math.max(0.02, (e.tick - p) / TPS) }); p = null; } }
  return out;
}

function check(file, o = {}) {
  const lv = readGdlvl(file), L = lv.level, sol = require("./solutions.js").get(lv.levelStr, true);
  const out = { name: lv.name, coins: 0, main: null, route: null };
  const w = GD.makeWorld(L.objects, L.header); out.coins = GD.coinList(w).length;
  if (!sol || !sol.events) { out.main = { ok: false, why: "no saved route" }; return out; }
  const r = GD.run(w, sol.events); out.main = { ok: !!r.done, why: r.why, coins: GD.coinCount(r.end) };
  if (!out.coins) return out;
  // the solve's world: the real objects + a temporary coin at each waypoint
  const spec = o.spec ? JSON.parse(fs.readFileSync(o.spec, "utf8")) : null, wp = (spec && spec.coins && spec.coins.chutes) || [];
  const objs = L.objects.concat(wp.map(([t, y]) => ({ id: 1329, x: t * V1 + 30, y, rot: 0, props: {} })));
  const ws = GD.makeWorld(objs, L.header); ws.needCoins = true;
  const t0 = Date.now(), s = SS.solveSeeded(ws, seedsOf(sol.events), { maxRepairs: 40 });
  out.route = { ok: !!s.ok, repairs: s.repairs, ms: Date.now() - t0, presses: (s.events || []).filter(e => e.type === "press").length };
  if (!s.ok) { out.route.why = (s.log || []).slice(-2).join(" | "); return out; }
  const wr = GD.makeWorld(L.objects, L.header); wr.needCoins = true;
  const rr = GD.run(wr, s.events); Object.assign(out.route, { real: !!rr.done, why: rr.why, coins: GD.coinCount(rr.end) });
  if (o.save && rr.done) { const f = path.join(__dirname, "..", "local", "coins", path.basename(file).replace(/\.gdlvl$/, ".json"));
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ level: lv.name, events: s.events, coins: out.route.coins }, null, 1)); out.route.saved = f; }
  return out;
}

if (require.main === module) {
  const a = process.argv.slice(2), file = a.find(x => x.endsWith(".gdlvl")), sp = a.indexOf("--spec");
  const r = check(file, { spec: sp >= 0 ? a[sp + 1] : null, save: a.includes("--save") });
  console.log(`${r.name}: ${r.coins} coin(s)`);
  console.log(`  main route: ${r.main.ok ? "clears" : "DIES (" + r.main.why + ")"}, takes ${r.main.coins || 0} coin(s)`);
  if (r.route) console.log(`  coin route: ${!r.route.ok ? "NOT FOUND (" + r.route.why + ")" : r.route.real ? `clears with ${r.route.coins}/${r.coins} coins` : "found with waypoints, but DIES on the real level (" + r.route.why + ")"}` +
    ` -- ${r.route.presses} presses, ${r.route.repairs} repairs, ${(r.route.ms / 1000).toFixed(1)} s${r.route.saved ? ", saved " + r.route.saved : ""}`);
  process.exit(r.main.ok && (!r.route || (r.route.real && r.route.coins === r.coins)) ? 0 : 1);
}
module.exports = { check };
