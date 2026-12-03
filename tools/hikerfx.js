// node tools/hikerfx.js <level.gdlvl> [--out <file>] [--from <s>] [--to <s>] [--scale 1.3] [--rate 360] [--z T1]
//   -- a hiker that rides with the player and turns to face where the player is going (Evgeni 2026-12-04, Snow Games:
//   "the hiker to look like it is going in the direction of the movement of the player. so if a ball goes to side, i look
//   to the side, if the ball goes down straight, it looks straight. same for the wave ... not too instant but more of a
//   rotation"). The level is read as a TOP view (x = down the run, y = across it), so the heading is the route's own
//   direction of travel, atan2(vy, vx), smoothed over +-0.15 s and turned at most `rate` degrees a second.
//   Needs the level's saved route (make.js saves one). The hiker is deco only: drawn from flat shapes (skis, jacket,
//   backpack, beanie), locked to the player (move 901 keys 58 / 59), turned by rotate triggers (1346) about its own centre
//   object every 0.08 s. Writes <level>.hiker.gdlvl by default; the gameplay is untouched (same route).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { readGdlvl, writeGdlvl, GD } = require("./io.js");
const FX = require("./effects.js"), K = require("./scenekit.js"), SV = require("./sceneview.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TPS = 240, STEP = 0.08;

// heading in degrees (0 = straight down the run, + = towards the top of the screen) at every tick, smoothed
function headings(p, win = 0.15) {
  const n = p.length, w = Math.max(1, Math.round(win * TPS)), raw = new Array(n);
  for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - w)], b = p[Math.min(n - 1, i + w)];
    const dx = b.x - a.x, dy = b.y - a.y; raw[i] = dx * dx + dy * dy < 1 ? (i ? raw[i - 1] : 0) : Math.atan2(dy, dx) * 180 / Math.PI; }
  return raw;
}
// the hiker seen from above, facing +x, centred on (0, 0); size = units across at scale 1
function figure(c, x, y, s, all, centre, z) {
  const jacket = c.channel([235, 70, 60]), pack = c.channel([60, 70, 95]), head = c.channel([70, 150, 255]), ski = c.channel([245, 250, 255]), pole = c.channel([40, 40, 50]);
  const D = (id, dx, dy, o) => K.obj(id, x + dx * s, y + dy * s, Object.assign({ z, groups: [all] }, o));
  return [
    // skis under everything, a pair along the heading
    D(211, 4, 7, { ch: ski, zo: 1, sx: 1.6 * s, sy: 0.14 * s }), D(211, 4, -7, { ch: ski, zo: 1, sx: 1.6 * s, sy: 0.14 * s }),
    // poles: thin dark bars out to the sides, slanting back
    D(211, -2, 12, { ch: pole, zo: 2, sx: 0.7 * s, sy: 0.07 * s, rot: -20 }), D(211, -2, -12, { ch: pole, zo: 2, sx: 0.7 * s, sy: 0.07 * s, rot: 20 }),
    D(211, -9, 0, { ch: pack, zo: 3, sx: 0.36 * s, sy: 0.5 * s }),                 // backpack, behind
    D(497, 0, 0, { ch: jacket, zo: 4, s: 0.5 * s }),                               // jacket (shoulders), a disk
    D(497, 8, 0, { ch: head, zo: 5, s: 0.28 * s }),                                // beanie, ahead: shows the heading
    K.obj(211, x, y, { z, zo: 0, s: 0.05, groups: [all, centre], props: { 21: String(jacket) } }),   // the turn's centre
  ];
}

function build(file, o = {}) {
  const R = readGdlvl(file), lv = R.level, world = GD.makeWorld(lv.objects, lv.header);
  const route = SV.routeOf(file, R); if (!route.events.length) throw new Error("no saved route: make.js the level first");
  const run = GD.run(world, route.events), p = (run.path || run).slice();
  const t0 = o.from || 0, t1 = Math.min(o.to || Infinity, (p.length - 1) / TPS);
  const c = FX.context({ path: p, grid: { t0: 0, period: 0.5 }, ch0: o.ch0 || 760, group0: o.group0 || 6101 });
  const all = c.group(), centre = c.group(), s = o.scale || 1.3, z = o.z || "T1", rate = o.rate || 360;
  const H = headings(p), x0 = c.xAt(t0), y0 = c.yAt(t0), out = figure(c, x0, y0, s, all, centre, z);
  out.push(FX.T.lockPlayer(x0, all, t1 - t0, { y: true }));
  // turn: one rotate trigger per step, by the change of the (rate-limited) heading over the step
  let cur = H[Math.round(t0 * TPS)] || 0, turns = 0;
  if (Math.abs(cur) > 0.5) out.push(K.rotate(x0, all, -cur, 0, { centre }));   // GD turns clockwise for + degrees
  for (let t = t0 + STEP; t < t1; t += STEP) {
    const want = H[Math.min(p.length - 1, Math.round(t * TPS))]; let d = want - cur;
    d = Math.max(-rate * STEP, Math.min(rate * STEP, d)); if (Math.abs(d) < 0.5) continue;
    out.push(K.rotate(c.xAt(t - STEP), all, -d, STEP, { centre })); cur += d; turns++; }
  lv.objects.push(...out, ...c.prelude()); lv.header = c.header(lv.header);
  return { rec: R.rec, level: lv, turns, objs: out.length };
}

if (require.main === module) {
  const file = process.argv[2]; if (!file) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 9).join("\n")); process.exit(1); }
  const r = build(file, { from: +arg("--from", 0), to: arg("--to") ? +arg("--to") : undefined, scale: +arg("--scale", 1.3), rate: +arg("--rate", 360), z: arg("--z", "T1") });
  const out = arg("--out", file.replace(/\.gdlvl$/, ".hiker.gdlvl"));
  writeGdlvl(out, r.rec, r.level); console.log(`${path.relative(process.cwd(), out)}: hiker +${r.objs} objects, ${r.turns} turns`);
}
module.exports = { build, headings };
