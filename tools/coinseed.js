// node tools/coinseed.js <n | official:N> [--coin k] [--write]
//   Where and how is a coin meant to be taken? (Evgeni 2026-12-12: "some coins are hidden, in stereo madness you have to fly
//   in the last ship into the roof ... somehow reverse the path from a coin"; and: don't simulate backwards, the mode at the
//   coin is unknown.) For each coin of a main level (or each one its saved coin route misses), states are SEEDED AT THE COIN:
//   every mode the level has before the coin's x (start mode + mode portals), each band a portal of that mode would set,
//   gravity both ways, vy in a few steps, and input policies (hold, let go, taps every 6 / 14 / 30 ticks). Each seed runs
//   forward; it lives when it takes the coin and is still alive 600 units past it (or clears). The living seeds name the
//   coin's mode and band, and so its WAY IN: the portal that sets that band (a "gate" the coin route must pass through, long
//   before the coin). Hints of a cheeky coin near the way in: a portal drawn under deco, deco blocks where a wall is
//   expected (fake walls), passable / no-touch keys (134 / 121), groups faded to alpha 0.
//   --write: knowledge/mains/coins.json (numbers only: coin k, x, y, mode, band, gate x / y / id, hints).
//   No heavy slot of its own (a few hundred short runs, seconds).
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const { GD } = require("./io.js");
const O = require("../lib/objects.js");
const ds = require("./difficulty_solve.js");
const args = process.argv.slice(2), has = k => args.includes(k), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BAND = { ship: 300, ufo: 300, wave: 300, swing: 300, ball: 240, spider: 270 };
const bandOf = (mode, py) => BAND[mode] ? [Math.max(0, Math.floor((py - BAND[mode] / 2) / 30) * 30), Math.max(0, Math.floor((py - BAND[mode] / 2) / 30) * 30) + BAND[mode]] : [0, Infinity];
const copy = s => { try { return structuredClone(s); } catch (e) { return JSON.parse(JSON.stringify(s)); } };

function routeEvents(n) {
  const tag = String(n).padStart(2, "0");
  for (const f of [`local/official_${tag}.json`, `local/difficulty/${tag}.json`]) {
    try { const d = JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); const ev = (d.solution || d).events; if (ev) return ev; } catch (e) {}
  }
  return [];
}

function seeds(n, onlyK) {
  const L = GD.parseLevel(ds.levelText(n)), w = GD.makeWorld(L.objects, L.header);
  const coins = GD.coinList(w);
  const base = GD.run(w, routeEvents(n)).path;
  // the saved coin route: a gate is set only for a coin it flies PAST alive without taking (the search went the wrong way there);
  // a coin it never reached says nothing yet, and a coin it takes needs no gate
  let coinPath = null; try { const tg = String(n).padStart(2, "0"), d = JSON.parse(fs.readFileSync(path.join(ROOT, "local", "difficulty", tg + ".coins.json"), "utf8")); coinPath = GD.run(Object.assign(GD.makeWorld(L.objects, L.header), { needCoins: false }), d.events).path; } catch (e) {}
  const passedWithout = c => { if (!coinPath) return false; const e = coinPath[coinPath.length - 1]; return (e.done || e.x > c.o.x + 30) && !((e.coins || 0) & (1 << c.k)); };
  const start = base[0];
  const portals = L.objects.map((o, i) => ({ o, i, d: O.objInfo(o.id) || {} })).filter(p => p.d.kind === "mode" && p.d.mode);
  const out = [];
  for (const c of coins) {
    if (onlyK != null && c.k !== onlyK) continue;
    const cx = c.o.x, cy = c.o.y;
    // a template state from the normal route near the coin's x (all the fields the sim keeps), else the start
    let T = base[0]; for (const s of base) { if (s.x > cx - 300) { T = s; break; } }
    const before = portals.filter(p => p.o.x < cx);
    const combos = [];
    const sm = start.mode || "cube";
    combos.push({ mode: sm, band: [start.floorY, start.ceilY], gate: null });
    for (const p of before) combos.push({ mode: p.d.mode, band: bandOf(p.d.mode, p.o.y), gate: { x: p.o.x, y: p.o.y, id: p.o.id, rot: +(p.o.props && p.o.props[6] || 0) } });
    const uniq = new Map(); for (const k of combos) { const key = k.mode + ":" + k.band.join("-"); if (!uniq.has(key)) uniq.set(key, k); else if (k.gate) uniq.get(key).gates = (uniq.get(key).gates || []).concat([k.gate]); }
    const POL = [["hold", t => true], ["let go", t => false], ["tap 6", t => t % 12 < 6], ["tap 14", t => t % 28 < 14], ["tap 30", t => t % 60 < 30]];
    const live = [];
    let tried = 0;
    for (const k of uniq.values()) {
      if (!(cy > k.band[0] - 15 && cy < k.band[1] + 15)) continue;   // the coin is outside that band: no seed there
      for (const grav of [1, -1]) for (const vy of [-6, -3, 0, 3, 6]) for (const [pn, pol] of POL) {
        tried++;
        const s = copy(T);
        Object.assign(s, { x: cx - 10, y: cy, vy, grav, mode: k.mode, floorY: k.band[0], ceilY: k.band[1], grounded: false, dead: false, done: false, why: null, coins: 0 });
        let ok = false, took = false, held = false;
        for (let t = 0; t < 2400 && !s.dead && !s.done; t++) {
          const want = pol(t); const press = want && !held; held = want;
          GD.step(w, s, { press, held });
          if ((s.coins || 0) & (1 << c.k)) took = true;
          if (took && s.x > cx + 600) { ok = true; break; }
        }
        if (s.done && took) ok = true;
        if (ok) live.push({ mode: k.mode, band: k.band, grav, vy, policy: pn, gates: [k.gate].concat(k.gates || []).filter(Boolean) });
      }
    }
    // the normal route at the coin's x: its band and how far from the coin
    let R = base[base.length - 1]; for (const s of base) if (s.x >= cx) { R = s; break; }
    const modes = [...new Set(live.map(l => l.mode + " band " + l.band.join("-")))];
    const routeBand = [R.floorY, R.ceilY];
    // the normal route already goes the coin's way when a living seed has its mode (and, in a banded mode, its band)
    const same = l => l.mode === R.mode && (!BAND[l.mode] || (l.band[0] === routeBand[0] && l.band[1] === routeBand[1]));
    const needGate = live.length && !live.some(same) && passedWithout(c);
    // the way in: of the seeds the route does not match, the one whose portal stands nearest before the coin
    const cands = live.filter(l => !same(l)).flatMap(l => l.gates.filter(g => g.x < cx).map(g => Object.assign({ mode: l.mode, band: l.band }, g))).sort((p, q) => q.x - p.x);
    out.push({ k: c.k + 1, x: cx, y: cy, coinRoute: !coinPath ? "none" : passedWithout(c) ? "passes it" : ((coinPath[coinPath.length - 1].coins || 0) & (1 << c.k)) ? "takes it" : "dies before", tried, live: live.length, modes, route: { mode: R.mode, band: routeBand, dy: +(R.y - cy).toFixed(0) },
      gate: needGate ? cands[0] || null : null, hints: hints(L, needGate && cands[0] ? [cands[0]] : [], cx, cy) });
  }
  return out;
}

// cheeky hints: a portal with deco drawn over it, deco blocks in a wall, passable / no-touch keys, alpha-0 groups
function hints(L, gates, cx, cy) {
  const H = [];
  const objs = L.objects;
  for (const g of gates || []) {
    const over = objs.filter(o => Math.abs(o.x - g.x) <= 30 && Math.abs(o.y - g.y) <= 45 && (O.objInfo(o.id) || {}).kind === "decoration");
    if (over.length) H.push(`portal ${g.id} at ${g.x},${g.y} sits in ${over.length} deco pieces (hidden way in)`);
  }
  const near = objs.filter(o => Math.abs(o.x - cx) < 2400 && Math.abs(o.y - cy) < 240);
  const fake = near.filter(o => (O.objInfo(o.id) || {}).kind === "decoration" && [5, 6, 7, 1, 2, 3, 4, 40].includes(o.id) === false && /block/i.test((O.objInfo(o.id) || {}).name || ""));
  const decoBlocks = near.filter(o => o.id === 5);
  if (decoBlocks.length) H.push(`${decoBlocks.length} deco blocks (id 5, drawn like walls, no collision) within 80 blocks of the coin`);
  if (fake.length) H.push(`${fake.length} other block-like deco near the coin`);
  const pass = near.filter(o => o.props && (+o.props[134] || +o.props[121]));
  if (pass.length) H.push(`${pass.length} passable / no-touch objects near the coin`);
  const alpha0 = objs.filter(o => o.id === 1007 && o.props && +o.props[35] === 0 && Math.abs(o.x - cx) < 3000);
  if (alpha0.length) H.push(`${alpha0.length} alpha triggers to 0 near the coin (hidden groups)`);
  return H;
}

if (require.main === module) {
  const a = args.find(x => !x.startsWith("--") && args[args.indexOf(x) - 1] !== "--coin");
  if (!a) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const ns = a === "all" ? Array.from({ length: 22 }, (_, i) => i + 1) : [+String(a).replace(/^official:/, "")];
  const all = {};
  for (const n of ns) {
    let r; try { r = seeds(n, opt("--coin") != null ? +opt("--coin") - 1 : null); } catch (e) { console.log(`${n}: ${e.message}`); continue; }
    all[n] = r;
    for (const c of r) {
      console.log(`${n} coin ${c.k} at ${c.x},${c.y} (coin route ${c.coinRoute}): ${c.live}/${c.tried} seeds live; taken in ${c.modes.join(" | ") || "nothing found"}; normal route there ${c.route.mode} band ${c.route.band.join("-")}, ${c.route.dy} units off`);
      if (c.gate) console.log(`   WAY IN (${c.gate.mode} band ${c.gate.band.join("-")}): ${c.gate.id} portal at x ${c.gate.x} y ${c.gate.y} (block ${(c.gate.x / 30).toFixed(1)}) -- the route must pass through it`);
      for (const h of c.hints) console.log("   hint: " + h);
    }
  }
  if (has("--write")) {
    const f = path.join(ROOT, "knowledge", "mains", "coins.json");
    let prev = {}; try { prev = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
    prev._about = "Each main level's coins seeded at the coin (tools/coinseed.js): the mode and band they are taken in, the way-in portal when the normal route's band misses them, cheeky hints. Numbers only.";
    for (const [n, r] of Object.entries(all)) prev[n] = r.map(c => ({ k: c.k, x: c.x, y: c.y, coinRoute: c.coinRoute, live: c.live, tried: c.tried, modes: c.modes, route: c.route, gate: c.gate, hints: c.hints }));
    fs.writeFileSync(f, JSON.stringify(prev, null, 1) + "\n");
    console.log("wrote " + f);
  }
}
module.exports = { seeds };
