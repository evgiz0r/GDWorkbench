// node tools/patharrows.js <level.gdlvl> [--out f]  -- ship / UFO path arrows: faint chevrons along the route that show
// where the flight goes (and a check of a built level: stretches with none)
//
// Evgeni 2026-12-12 (top-70 extreme reference shots): "shows the 'arrows' in the flying, where we miss a bit of not showing
// the path like in other sections ( ship/ufo can show a general 'path' ), like an indicator. the wave is usually obvious so
// no need there to block the view much". Cube-like modes already get jump indicators (tools/indstyles.js); a ship or UFO
// stretch had nothing that reads ahead.
//   arrows(GD, level, events, o) -> {objs, header, stretches}  chevrons every SPACING units of world x along the route's
//       ship / UFO ticks (never wave / swing), each pointing where the route goes LOOK s later, on channel 838 (a pale tint
//       of the first section's light, half opacity), layer B2 behind the player; none in the first LEAD s of a stretch
//       (the portal reads by itself) or where a teleport / turned frame jumps the path.
//   apply(level, events, spec) -> notes  what make.js runs after the structure pass (spec.pathArrows false = off; on for
//       dressed levels: spec.structures)
//   check(GD, level, events) -> [{t, block, mode, secs}]  ship / UFO stretches over 1.5 s with no arrow (rules.js "path arrows")
// Kept GD-doable: plain 211 bars, no triggers. Channel 838 (839 kept free for a second tint).
"use strict";
const K = require("./scenekit.js");
const MODES = new Set(["ship", "ufo"]);
const SPACING = 75, LOOK = 0.22, LEAD = 0.25, ARM = 13, TH = 3.5, OPEN = 35, CH = 838;

function stretchesOf(GD, P) {
  const TPS = GD.PHYS.TPS, out = []; let cur = null;
  for (let k = 0; k < P.length; k++) { const s = P[k];
    if (MODES.has(s.mode) && !s.dead) { if (cur && cur.mode !== s.mode) { out.push(cur); cur = null; }
      if (!cur) cur = { mode: s.mode, k0: k, k1: k }; else cur.k1 = k; }
    else if (cur) { out.push(cur); cur = null; } }
  if (cur) out.push(cur);
  return out.map(c => Object.assign(c, { secs: (c.k1 - c.k0) / TPS }));
}

function chevron(x, y, ang, o) {   // ">" pointing at angle ang (radians, ccw), tip at x, y
  const res = [];
  for (const sgn of [1, -1]) { const a = ang + Math.PI - sgn * 0.62, cx = x + Math.cos(a) * ARM / 2, cy = y + Math.sin(a) * ARM / 2;
    res.push(K.obj(211, cx, cy, { ch: o.ch || CH, z: "B2", zo: 4, sx: ARM / 30, sy: TH / 30, rot: -a * 180 / Math.PI })); }
  return res;
}

function arrows(GD, level, events, o = {}) {
  const r = GD.run(GD.makeWorld(level.objects, level.header), events), P = r.path, TPS = GD.PHYS.TPS;
  const look = Math.round((o.look || LOOK) * TPS), lead = Math.round((o.lead || LEAD) * TPS), sp = o.spacing || SPACING;
  const OBJ = require("../lib/objects.js"), kind = id => (OBJ.objInfo(id) || {}).kind;
  const play = level.objects.filter(b => { const k = kind(b.id); return k === "solid" || k === "hazard"; });   // gameplay only, not deco
  const near = (x, y) => play.some(b => Math.abs(b.x - x) < OPEN && Math.abs(b.y - y) < OPEN);
  const objs = [], st = stretchesOf(GD, P); let n = 0;
  for (const s of st) { s.arrows = 0; let lastX = -Infinity;
    for (let k = s.k0 + lead; k + look <= s.k1; k++) {
      const [x, y0] = GD.worldXY(P[k]); if (x - lastX < sp) continue;
      // the GENERAL path: the UFO's hops (and a ship's small wiggles) averaged over AVG s each side, so the chevrons follow
      // the flight's line instead of every bounce (first render 2026-12-12: UFO arrows pointed up and down hop by hop)
      const avg = Math.round((s.mode === "ufo" ? 0.3 : 0.12) * TPS), mean = (a, b) => { let t = 0, n = 0;
        for (let j = Math.max(s.k0, a); j <= Math.min(s.k1, b); j++) { t += GD.worldXY(P[j])[1]; n++; } return t / n; };
      const y = mean(k - avg, k + avg), ka = Math.min(s.k1, k + look * (s.mode === "ufo" ? 2 : 1));
      const x2 = GD.worldXY(P[ka])[0], y2 = mean(ka - avg, ka + avg);
      if (x2 <= x || x2 - x > 400) { lastX = x; continue; }   // a jump in the path
      if (P[k].hd || near(x, y) || Math.abs(y - y0) > 45) { lastX = x; continue; }                                                // turned frame / tight spot
      objs.push(...chevron(x, y, Math.atan2(y2 - y, x2 - x), o)); lastX = x; s.arrows++; n++; } }
  return { objs, stretches: st, count: n };
}

function apply(level, events, spec = {}) {
  if (spec.pathArrows === false || !(spec.pathArrows || spec.structures)) return [];
  const { GD } = require("./io.js");
  const pal = (spec.structures && spec.structures.sections && spec.structures.sections[0] && spec.structures.sections[0].pal) || {};
  const light = pal.light || pal.glow || pal.base || [255, 230, 200], tint = light.map(v => Math.round(v + (255 - v) * 0.6));
  const a = arrows(GD, level, events, typeof spec.pathArrows === "object" ? spec.pathArrows : {});
  if (!a.count) return [`path arrows: none (${a.stretches.length} ship / UFO stretches)`];
  level.header = K.channels(level.header, { [CH]: { rgb: tint, opacity: 0.5 } });
  level.objects.push(...a.objs);
  return [`path arrows: ${a.count} chevrons on ${a.stretches.length} ship / UFO stretches (${a.objs.length} objects, channel ${CH})`];
}

function check(GD, level, events) {
  const P = GD.run(GD.makeWorld(level.objects, level.header), events).path, bars = level.objects.filter(b => b.id === 211 && b.props && b.props[21] === String(CH));
  return stretchesOf(GD, P).filter(s => s.secs > 1.5).filter(s => { const x0 = GD.worldXY(P[s.k0])[0], x1 = GD.worldXY(P[s.k1])[0];
    return !bars.some(b => b.x >= x0 && b.x <= x1); }).map(s => ({ t: +(s.k0 / GD.PHYS.TPS).toFixed(2), block: +(GD.worldXY(P[s.k0])[0] / 30).toFixed(1), mode: s.mode, secs: +s.secs.toFixed(2) }));
}
module.exports = { arrows, apply, check, stretchesOf, CH };

if (require.main === module) {
  const f = process.argv[2]; if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { GD, readGdlvl } = require("./io.js"), SOL = require("./solutions.js"), L = readGdlvl(f), S = SOL.get(L.levelStr, true);
  if (!S || !S.events) { console.log(`?     ${L.name}: no saved route`); process.exit(0); }
  const miss = check(GD, L.level, S.events);
  console.log(`${miss.length ? "BARE " : "ok   "} ${L.name}: ${miss.length} ship / UFO stretch(es) over 1.5 s with no path arrow${miss.length ? ": " + miss.map(m => `${m.t} s block ${m.block} (${m.mode}, ${m.secs} s)`).join("; ") : ""}`);
  process.exit(miss.length ? 1 : 0);
}
