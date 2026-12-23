// A spike with a short gap and then a raised block: the jump clears the spike, lands in the gap and dies on the block.
// Usage: node tools/stepspike.js <level.gdlvl> [--route r.json]            what is there
//        node tools/stepspike.js <spec.json> --route r.json [--write]      each spike moved to the foot of its step
//
// Evgeni 2026-12-23: "spike where there is some gap and there is, I guess, such a block in the distance ... You jump before the spike, but
// you die because you get to the floor and it's hard to calculate. So I hate this". With the spike at the step's foot there is no gap to
// land in: whatever clears the spike is already on the step. Full Hellgate at 168.5 s: 175 -> 242 ms to press in, and nothing after it to predict.
// traps(solid, spikes, seen) -> [{c, e, r, gap, step}]: spikes c..e on row r, `gap` clear cells, then a step of 1-2 blocks the
// route (a cube or robot, right way up: seen(column) says so) goes over. A move is kept only while the route clears and the click has as
// much room as before. handround.js runs it on every new level; the check is rules.js "spike before a step". Test: node tests/stepspike.js.
"use strict";
const GAP = 3, STEP = 2, key = (c, r) => c + "," + r;
function traps(solid, spikes, seen) {
  const has = (c, r) => solid.has(key(c, r)), out = [];
  for (const k of spikes) { const [c, r] = k.split(",").map(Number); if (!has(c, r - 1) || spikes.has(key(c - 1, r)) || !seen(c, r)) continue;
    let e = c; while (spikes.has(key(e + 1, r))) e++;
    let g = 0; while (g <= GAP && !has(e + 1 + g, r) && has(e + 1 + g, r - 1) && !spikes.has(key(e + 1 + g, r))) g++;
    if (!g || g > GAP || !has(e + 1 + g, r)) continue;
    let h = 0; while (h <= STEP && has(e + 1 + g, r + h)) h++;
    if (h <= STEP) out.push({ c, e, r, gap: g, step: h }); }
  return out.sort((a, b) => a.c - b.c);
}
function ofLevel(GD, w, path) {
  const solid = new Set(), spikes = new Set(), at = new Map();
  for (const o of w.objects) { const d = GD.objInfo(o.id, o); if (!d) continue; const k = key(Math.floor(o.x / 30), Math.floor(o.y / 30));
    if (d.kind === "solid") solid.add(k); else if (d.kind === "hazard" && !d.r && !(o.rot || 0) && !(o.props || {})[5]) spikes.add(k); }
  for (const s of path) if ((s.mode === "cube" || s.mode === "robot") && s.grav > 0) { const c = Math.floor(GD.progressX(s) / 30); if (!at.has(c)) at.set(c, GD.worldXY(s)[1] / 30); }
  return traps(solid, spikes, (c, r) => { const y = at.get(c); return y != null && y > r && y < r + 4; });
}
// the ticks a press may move either way with every later input where it is, alive to the next input
function room(GD, objs, header, ev, tick) {
  const w = GD.makeWorld(objs, header), next = ev.find(e => e.type === "press" && e.tick > tick), rel = ev.find(e => e.type === "release" && e.tick >= tick), end = Math.min((next ? next.tick : tick + 160) - 2, tick + 200);
  const lives = d => { const Q = ev.filter(e => e.tick <= end).map(e => e.tick === tick && e.type === "press" ? { ...e, tick: tick + d } : e === rel ? { ...e, tick: e.tick + d } : e).sort((a, b) => a.tick - b.tick); return GD.run(w, Q, { until: end }).path.length >= end; };
  let a = 0, b = 0; while (a > -48 && lives(a - 2)) a -= 2; while (b < 48 && lives(b + 2)) b += 2; return b - a;
}
module.exports = { traps, ofLevel, room };

if (require.main === module) {
  const io = require("./io.js"), GD = io.GD, fs = require("fs"), a = process.argv.slice(2), f = a[0], ri = a.indexOf("--route");
  if (!f) { console.log("node tools/stepspike.js <level.gdlvl | spec.json [--write]> [--route r.json]"); process.exit(1); }
  const rf = ri >= 0 ? a[ri + 1] : f.replace(/\.gdlvl$/, ".route.json"), say = t => `spike at column ${t.c}${t.e > t.c ? "-" + t.e : ""} row ${t.r}, ${t.gap} clear, then a step of ${t.step}`;
  if (!/\.json$/.test(f)) { const L = io.readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header), R = JSON.parse(fs.readFileSync(rf, "utf8")), P = ofLevel(GD, w, GD.run(w, R.events || R).path);
    P.forEach(t => console.log("TRAP " + say(t))); console.log(P.length ? `${P.length} spike(s) before a step` : "no spike before a step"); process.exit(P.length ? 1 : 0); }
  const HP = require("./handpolish.js"), M = require("./make.js"), S = HP.load(f, null, rf), ev = HP.evOf(S.P), base = GD.run(GD.makeWorld(S.objs, S.header), ev);
  if (!base.done) { console.log("the route does not clear"); process.exit(1); }
  const isSpike = (o, t) => { const d = GD.objInfo(o.id, o) || {}, c = Math.floor(o.x / 30); return d.kind === "hazard" && !d.r && Math.floor(o.y / 30) === t.r && c >= t.c && c <= t.e; };
  let objs = S.objs, moved = 0; const spec = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const t of ofLevel(GD, GD.makeWorld(S.objs, S.header), base.path)) {
    const x = t.c * 30, p = ev.filter(e => e.type === "press" && GD.progressX(base.path[e.tick]) <= x).pop(); if (!p) continue;
    const next = objs.map(o => isSpike(o, t) ? { ...o, x: o.x + t.gap * 30 } : o), was = room(GD, objs, S.header, ev, p.tick), now = room(GD, next, S.header, ev, p.tick);
    const entries = spec.objects.filter(e => Array.isArray(e) && e[0] !== "pattern" && typeof e[1] === "number" && e[2] === t.r && e[1] >= t.c && e[1] <= t.e && [].concat(M.toObj(e)).some(o => isSpike(o, t)));
    const ok = entries.length === t.e - t.c + 1 && now >= was && GD.run(GD.makeWorld(next, S.header), ev).done;
    console.log(`${ok ? "MOVED" : "left "} ${say(t)}: ${(was / 0.24).toFixed(0)} -> ${(now / 0.24).toFixed(0)} ms to press in`);
    if (ok) { objs = next; entries.forEach(e => { e[1] += t.gap; }); moved++; } }
  if (moved && a.includes("--write")) fs.writeFileSync(f, JSON.stringify(spec));
  console.log(`${moved} spike(s) moved to the foot of their step`);
}
