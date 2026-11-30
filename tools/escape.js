// node tools/escape.js <level.gdlvl> [--every 0.5] [--secs 4] [--unscaled] [--route r.json]  -- can a player get OUT of the level's
//   rooms: from the route's state every `every` s, play on for `secs` s holding, letting go, tapping fast and tapping slow;
//   ESCAPE = the player lives 0.05 s+ more than 6 rows off the route's own band at that column AND where nothing boxes it in
//   (a solid within 30 rows above and below and within 160 columns left and right). --unscaled also plays the level with every portal's scale (key 32 / 128 / 129) taken off, as if
//   GD did not grow a portal's box with its scale (unchecked in the game; the tower v5's ball flew out past its run-out gate).
//
// Evgeni on GDLM 89 v5 (2026-11-30): "in the end of the floor1 i just flew out with the ball" -- "in these towers need to block
// flying off really hard sometimes". The route stays in; any press pattern must too. Used by towergen check and the judge.
//   escapes(GD, objects, header, events, {every, secs, unscaled}) -> [{t, pattern, x, y, mode, unscaled}]
"use strict";
const PORTALS = new Set([10, 11, 12, 13, 47, 99, 101, 111, 286, 287, 660, 745, 1331, 1933, 200, 201, 202, 203, 1334]);

function encloser(GD, objects, endX) {
  // solid cells by column and by row (30-unit grid; a block's own cell)
  const cols = new Map(), rows = new Map(), add = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const o of objects) { const i = GD.objInfo(o.id); if (!i || i.kind !== "solid") continue;
    const c = Math.floor(o.x / 30), r = Math.floor(o.y / 30); add(cols, c, r); add(rows, r, c); }
  for (const m of [cols, rows]) for (const v of m.values()) v.sort((a, b) => a - b);
  const near = (arr, v, lo, hi) => !!arr && arr.some(u => u >= v + lo && u <= v + hi);
  // the level's own start and end are open by design (the way in, the way to the finish): no side test within 160 columns of them
  const x0 = 0, x1 = endX ?? Math.max(...objects.map(o => o.x));
  return (x, y) => { const c = Math.floor(x / 30), r = Math.floor(y / 30); if (x < 160 || x > x1 - 300) return true;   // the last 10 blocks to the finish; the lives' start lane (lib/lives.js, x < 150)
    if (r > 29 && ![c - 1, c, c + 1].some(cc => near(cols.get(cc), r, -30, -1))) return false;   // nothing under (the ground, row -1, counts)
    if (![c - 1, c, c + 1].some(cc => near(cols.get(cc), r, 1, 30))) return false;               // nothing over
    if (x > x0 + 4800 && ![r - 1, r, r + 1].some(rr => near(rows.get(rr), c, -160, -1))) return false;
    if (x < x1 - 4800 && ![r - 1, r, r + 1].some(rr => near(rows.get(rr), c, 1, 160))) return false;
    return true; };
}

function patterns(t0, n) {
  const out = { hold: [{ tick: t0, type: "press" }], release: [{ tick: t0, type: "release" }], tapfast: [], tapslow: [] };
  for (let t = t0; t < t0 + n; t += 30) out.tapfast.push({ tick: t, type: "press" }, { tick: t + 12, type: "release" });
  for (let t = t0; t < t0 + n; t += 96) out.tapslow.push({ tick: t, type: "press" }, { tick: t + 20, type: "release" });
  return out;
}

function escapes(GD, objects, header, events, o = {}) {
  const TPS = 240, every = Math.round((o.every || 0.5) * TPS), n = Math.round((o.secs || 4) * TPS), out = [];
  const variants = [false].concat(o.unscaled ? [true] : []);
  // the finish: where the route itself ends (as the level is: an unscaled run may die early)
  const routeBase = GD.run(GD.makeWorld(objects, header), events), endX = GD.worldXY(routeBase.path.slice(-1)[0])[0];
  for (const un of variants) {
    const ob = un ? objects.map(q => PORTALS.has(q.id) && q.props && (q.props["32"] || q.props["128"] || q.props["129"]) ? Object.assign({}, q, { props: Object.assign({}, q.props, { 32: undefined, 128: undefined, 129: undefined }) }) : q) : objects;
    for (const q of ob) if (q.props) for (const k of ["32", "128", "129"]) if (q.props[k] === undefined) delete q.props[k];
    const w = GD.makeWorld(ob, header), base = GD.run(w, events).path, enc = encloser(GD, ob, endX), seen = new Set();
    // the route's own band: the rows the route visits at each column (and its neighbours); a player within 6 rows of it is on
    // the level's way, open sides or not (a corridor is open to the right); far from it AND not boxed in = out of the level
    const band = new Map(); for (const st of routeBase.path) { const [X, Y] = GD.worldXY(st), c = Math.floor(X / 30), r = Math.floor(Y / 30);
      for (let d = -3; d <= 3; d++) { const b = band.get(c + d) || [1e9, -1e9]; b[0] = Math.min(b[0], r); b[1] = Math.max(b[1], r); band.set(c + d, b); } }
    const inside = (x, y) => { const b = band.get(Math.floor(x / 30)), r = Math.floor(y / 30); return (b && r >= b[0] - 6 && r <= b[1] + 6) || enc(x, y); };
    for (let t0 = Math.round(0.3 * TPS); t0 < base.length - 1; t0 += every) {
      if (base[t0].dead) break;   // (with --unscaled the route itself may leave or die: every start before that still plays)
      const pre = events.filter(e => e.tick < t0), last = pre[pre.length - 1], held = last && last.type === "press";
      for (const [name, pat] of Object.entries(patterns(t0, n))) {
        const ev = pre.concat(held && name !== "hold" && name !== "release" ? [{ tick: t0, type: "release" }].concat(pat.filter(e => e.tick > t0)) : pat);
        const p = GD.run(w, ev).path; let run = 0;
        for (let i = t0; i < Math.min(p.length, t0 + n); i++) { if (p[i].dead) break; if (p[i].hidden) { run = 0; continue; }
          const [x, y] = GD.worldXY(p[i]);
          if (inside(x, y)) { run = 0; continue; }
          if (++run === 12) { const key = (un ? "u" : "") + Math.round(x / 300) + "," + Math.round(y / 300);
            if (!seen.has(key)) { seen.add(key); out.push({ t: +(t0 / TPS).toFixed(2), at: +(i / TPS).toFixed(2), pattern: name, x: Math.round(x), y: Math.round(y), mode: p[i].mode, unscaled: un }); }
            break; } }
      }
    }
  }
  return out;
}
module.exports = { escapes, encloser };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--") && /\.gdlvl$/.test(x)), opt = (k, d) => a.includes("--" + k) ? a[a.indexOf("--" + k) + 1] : d;
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  require("./heavy.js").claim();
  const fs = require("fs"), { readGdlvl, GD } = require("./io.js"), L = readGdlvl(f);
  let events = null; const rf = opt("route", fs.existsSync(f.replace(/\.gdlvl$/, ".planned.json")) ? f.replace(/\.gdlvl$/, ".planned.json") : null);
  if (rf) events = JSON.parse(fs.readFileSync(rf, "utf8")).events;
  if (!events) { const S = require("./solutions.js").get(L.levelStr, true); events = S && S.events; }
  if (!events) { console.log("no route: a .planned.json or a saved solution"); process.exit(1); }
  const r = escapes(GD, L.level.objects, L.level.header, events, { every: +opt("every", 0.5), secs: +opt("secs", 4), unscaled: a.includes("--unscaled") });
  console.log(`${L.name}: ${r.length ? r.length + " ESCAPE(s)" : "no escape (every pattern stays inside)"}`);
  for (const e of r) console.log(`   from ${e.t} s, ${e.pattern}${e.unscaled ? " (portals unscaled)" : ""}: out at ${e.at} s, x ${e.x} y ${e.y} (${e.mode})`);
  process.exit(r.length ? 2 : 0);
}
