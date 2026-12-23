// node tools/shiproom.js <level.gdlvl> [...] [--tier T | --floor-tiers normal,hard,... --pitch 600] [--json] [--all] [--fix [--out x.gdlvl]]
//   (--floor-tiers: a tower's tier per floor, floor k = saw centre y / pitch; UFO saws need MODE_ROOM.ufo more room)
//   SAWS TOO TIGHT FOR A FLYING PLAYER. Evgeni (2026-11-29, GDLM 44 Hellgate lives, the ship at 9%: a big saw hanging into
//   the corridor under a spiked roof): "this hazard almost impossible for my ship". The column gap in lib/difficulty.js
//   (corridor) sees a saw as the box round it, and the route clears it, so nothing flagged it.
//   For every tick of the route in a flying mode (ship, ufo, swing, wave): the band of heights the player's CENTRE may take at
//   its x -- blocks and spike boxes grown by half the player, a saw's circle grown by half the player (Fix Radius Collision:
//   centre distance < half the player + radius) cut at this x -- and the free stretch the player is in. Where a saw bounds
//   that stretch, its ROOM (units; 30 = one row of slack beyond the player itself) is noted; each saw gets its narrowest room
//   while the player passes it. TIGHT when the room is under the tier's rule (SAW_ROOM below; measured on our levels and the
//   ones he called fine / too hard -- the mains still to measure on the PC: knowledge/shiproom.md).
//   Route: the saved one (tools/solutions.js), else the build's planned presses (tools/planned.js).
//   --fix: each tight saw becomes a small one (1707, reach 12) at the same centre, then is taken out (fewer hazards never
//   kill the route); writes --out, else the level itself. typebuild's join check does the same on every build.
//   -> [{x (block), t, mode, room, rule, r}]; report.js / judge note "saw too tight for the ship" (WARN, soft: a level may
//   break it with a stated reason).
"use strict";
const SAW_ROOM = { easy: 45, normal: 40, hard: 30, harder: 24, insane: 18, extreme: 15, demon: 12 };   // units of free centre height at a saw
// a UFO moves in hops, not a smooth line: one tap from rest rises ~43 units (the sim, 2026-11-30), so under a saw it needs a
// whole hop on top of the tier's slack. Evgeni's TowerOfSkill v5.1 run (2026-11-30): both UFO deaths on one saw with 38 units
// of room, which the ship rule passed at floor 2's tier (hard, 30). MODE_ROOM is added to the rule per mode.
const MODE_ROOM = { ufo: 30 };
const HALF = { ship: 15, ufo: 15, swing: 15, wave: 5 }, FLY = new Set(Object.keys(HALF));
function bands(w, s, half) {
  // forbidden centre-y intervals at s.x, each with its source
  const out = [], x = s.x;
  for (let c = Math.floor((x - 150) / 30); c <= Math.floor((x + 150) / 30); c++) for (const b of w.cols.get(c) || []) {
    if (b.kind !== "hazard" && b.kind !== "solid" && b.kind !== "slope") continue;
    if (b.r) { const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, R = b.r + half, dx = x - cx; if (Math.abs(dx) >= R) continue;
      const h = Math.sqrt(R * R - dx * dx); out.push({ lo: cy - h, hi: cy + h, saw: b }); continue; }
    if (x <= b.x0 - half || x >= b.x1 + half) continue;
    out.push({ lo: b.y0 - half, hi: b.y1 + half });
  }
  return out;
}
function room(w, s, half) {
  const B = bands(w, s, half); let lo = -Infinity, hi = Infinity, loB = null, hiB = null;
  // the ground / floor and the flying band's roof
  if (isFinite(s.floorY)) { lo = s.floorY + half; } else { lo = half; }
  if (isFinite(s.ceilY)) hi = s.ceilY - half;
  for (const b of B) {
    if (b.hi <= s.y && b.hi > lo) { lo = b.hi; loB = b; }
    else if (b.lo >= s.y && b.lo < hi) { hi = b.lo; hiB = b; }
  }
  return { room: hi - lo, loB, hiB };
}
function shipRoom(GD, w, path, o = {}) {
  const per = new Map(), TPS = 240;
  for (let t = 0; t < path.length; t += 2) {
    const s = path[t]; if (!s || s.dead) break; if (!FLY.has(s.mode)) continue;
    const half = HALF[s.mode] * (s.mini ? 0.6 : 1), r = room(w, s, half);
    for (const b of [r.loB, r.hiB]) if (b && b.saw) {
      const k = b.saw, cur = per.get(k);
      if (!cur || r.room < cur.room) per.set(k, { x: +(((k.x0 + k.x1) / 2) / 30).toFixed(1), cx: (k.x0 + k.x1) / 2, cy: (k.y0 + k.y1) / 2, t: +(t / TPS).toFixed(2), mode: s.mode, room: +Math.max(0, r.room).toFixed(1), r: +k.r.toFixed(1), side: b === r.hiB ? "above" : "below", other: (b === r.hiB ? r.loB : r.hiB) ? ((b === r.hiB ? r.loB : r.hiB).saw ? "saw" : "block/spike") : "band edge" });
    }
  }
  return [...per.values()].sort((a, b) => a.t - b.t);
}
// tier: a name, or a function of the saw entry (e.g. by floor) -> a name
function ruleOf(q, tier) { const t = typeof tier === "function" ? tier(q) : tier; return (SAW_ROOM[String(t || "normal").toLowerCase()] ?? SAW_ROOM.normal) + (MODE_ROOM[q.mode] || 0); }
function tight(list, tier) { return list.map(q => ({ ...q, rule: ruleOf(q, tier) })).filter(q => q.room < q.rule); }
function routeOf(L, f) {
  const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) return { events: S.events, from: "saved route" };
  const side = f.replace(/\.gdlvl$/, ".planned.json"), fs = require("fs");
  if (fs.existsSync(side)) try { const j = JSON.parse(fs.readFileSync(side, "utf8")); if (j && Array.isArray(j.events)) return { events: j.events, from: "route beside the level" }; } catch (e) {}
  // (the route committed beside the level, <level>.route.json: a level put out of a cloud build has only that)
  const own = f.replace(/\.gdlvl$/, ".route.json"); if (fs.existsSync(own)) try { const j = JSON.parse(fs.readFileSync(own, "utf8")); if (j && Array.isArray(j.events)) return { events: j.events, from: "route beside the level" }; } catch (e) {}
  const P = require("./planned.js"), ev = P.plannedEvents(L.rec && L.rec.k2 || "", f); return ev ? { events: ev, from: "planned presses" } : null;
}
// check(file, tier) -> {from, list, bad} on the level's route (saved, beside it, planned); null with no route (tools/rules.js)
function check(file, tier) { const { readGdlvl, GD } = require("./io.js"), L = readGdlvl(file), R = routeOf(L, file); if (!R) return null;
  const w = GD.makeWorld(L.level.objects, L.level.header), list = shipRoom(GD, w, GD.run(w, R.events).path); return { from: R.from, list, bad: tight(list, tier) }; }
module.exports = { shipRoom, tight, ruleOf, check, routeOf, SAW_ROOM, MODE_ROOM, room };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--") && /\.gdlvl$/.test(x)), ti = a.indexOf("--tier"), tier = ti >= 0 ? a[ti + 1] : null;
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, GD } = require("./io.js"), all = [];
  for (const f of files) {
    const L = readGdlvl(f), R = routeOf(L, f); if (!R) { console.log(`${f}: no route`); continue; }
    const w = GD.makeWorld(L.level.objects, L.level.header), path = GD.run(w, R.events).path, list = shipRoom(GD, w, path);
    const fi = a.indexOf("--floor-tiers"), pi = a.indexOf("--pitch"), FT = fi >= 0 ? a[fi + 1].split(",") : null, pitch = pi >= 0 ? +a[pi + 1] : 600;
    const tr = FT ? (q => FT[Math.max(0, Math.min(FT.length - 1, Math.floor(q.cy / pitch)))]) : tier || (/easy/i.test(f) ? "easy" : "normal"), bad = tight(list, tr);
    all.push({ f, n: list.length, rooms: list.map(q => q.room), bad });
    if (a.includes("--json")) continue;
    console.log(`${f} (${R.from}, tier ${FT ? FT.join("/") + " by floor" : tr}): ${list.length} saws passed in flight, ${bad.length} too tight`);
    if (a.includes("--fix") && bad.length) {
      let objs = L.level.objects.slice(), n = 0, left = bad;
      for (let k = 0; k < 2 && left.length; k++) {
        for (const q of left) { const i = objs.findIndex(o => (o.id === 1706 || o.id === 1707) && Math.abs(o.x - q.cx) < 2 && Math.abs(o.y - q.cy) < 20);
          if (i < 0) continue; n++; if (objs[i].id === 1706) { const o = Object.assign({}, objs[i], { id: 1707, props: Object.assign({}, objs[i].props, { 1: "1707" }) }); objs[i] = o; } else objs.splice(i, 1); }
        const w2 = GD.makeWorld(objs, L.level.header); left = tight(shipRoom(GD, w2, GD.run(w2, R.events).path), tr); }
      const oi = a.indexOf("--out"), out = oi >= 0 ? a[oi + 1] : f; require("./io.js").writeGdlvl(out, L.rec, { header: L.level.header, objects: objs });
      console.log(`  fixed: ${n} saw changes, ${left.length} still tight -> ${out}`);
    }
    for (const q of a.includes("--all") ? list : bad) console.log(`  block ${q.x} (${q.t} s, ${q.mode}): room ${q.room} (saw r ${q.r} ${q.side}, ${q.other} on the other side)`);
  }
  if (a.includes("--json")) console.log(JSON.stringify(all));
}
