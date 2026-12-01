// node tools/corridorroom.js <level.gdlvl> [...] [--tier T] [--json]   -- ship / wave corridors: room and wall hazards by tier
// node tools/corridorroom.js gen [fly wave] [--tiers easy,hard,harder,insane,extreme] [--seeds 6] [--cols 48]
//
// Evgeni 2026-12-01: "the ship wave corridors still too hard. can we do the easier like 2 gaps wider, then somewhere 1 gap
// wider. and the current is like extreme. a lot of time if i just slide on the wall i die and its really hard to fly. the
// ship on tower level1 is alrerdy demon difficuly". Along the route (a built level: saved route, else its planned presses;
// a generated piece: its planned presses replayed, lib/planreplay.js) in ship and wave, every 4 ticks:
//   room  = the open rows over the player's column, from the nearest solid / hazard under him to the nearest over him
//   brush = a hazard on a corridor wall closer than the tier's WALL_M to the player's box (a player who drifts to that wall
//           near where he flies dies there)
// EMPTY when a ship stretch passes too few hazards (THREAT below). TIGHT when a stretch's median room is under the tier's minimum (ROOM below), BRUSH when more than a fifth of a stretch
// passes a brush hazard. The minimums are today's rows for extreme (the rows Evgeni called "like extreme"), +1 insane,
// +2 up to harder (tools/sectiongen.js WIDEN / WALL_M build to them). EDGE: a spike in a ship corridor on a cliff edge or by a
// slope (edgeSpikes; sectiongen shipEdgeCells strips them from every generated ship). rules.js "corridor room".
"use strict";
if (require.main === module && process.argv[2] !== "gen") require("./heavy.js").claim();
const fs = require("fs");
const TIERS = ["easy", "normal", "hard", "harder", "insane", "extreme"];
// median open rows over the player's column, per mode and tier (ship: room(6,4) + WIDEN measured on pieces minus ~1 row of
// slope and spike; wave: the hugged corridor)
const ROOM = { ship: { easy: 5, normal: 5, hard: 4.5, harder: 4.5, insane: 3.5, extreme: 2.5 },   // easy / normal 6 / 5.5 -> 5 (2026-12-01, +1 row not +2: "a bit too easy")
               wave: { easy: 4.5, normal: 4, hard: 3, harder: 2.5, insane: 2.5, extreme: 1.5 } };   // hard / harder -0.5 / -1 with WIDEN_WAVE off from hard (tower v23 wave "too easy")
// the wave: 22 below extreme (Evgeni 2026-12-01: "the wave ... make some hazard on the sides here and there"; the wave flies
// lines, it does not slide on a wall as the ship does)
const WALL_M = (t, mode) => mode === "wave" ? (t === "extreme" ? 8 : 22) : TIERS.indexOf(t) < 4 ? 45 : t === "insane" ? 22 : 8, BRUSH_MAX = 0.2;
const tierOf = t => TIERS.includes(t) ? t : typeof t === "number" ? (t < 0.2 ? "easy" : t < 0.5 ? "normal" : t < 0.85 ? "hard" : t < 1.1 ? "harder" : t < 1.3 ? "insane" : "extreme") : "harder";

// one point: open rows and the nearest wall-hazard gap (units between the player's box and the hazard's), from a list of
// boxes {kind: solid|hazard, x0, x1, y0, y1} near the player's column; half = the player's half size
function probe(boxes, x, y, half) {
  let below = -1e9, above = 1e9, near = 1e9;
  for (const b of boxes) { if (b.x1 < x - half || b.x0 > x + half) continue;
    if (b.y1 <= y) below = Math.max(below, b.y1); else if (b.y0 >= y) above = Math.min(above, b.y0);
    if (b.kind === "hazard") { const g = b.y1 <= y ? (y - half) - b.y1 : b.y0 >= y ? b.y0 - (y + half) : 0; near = Math.min(near, Math.max(0, g)); } }
  return { room: (above - below) / 30, near };
}
function stretchStats(pts, mode, tier) {
  const rooms = pts.map(p => p.room).filter(Number.isFinite).sort((a, b) => a - b), med = rooms.length ? rooms[Math.floor(rooms.length / 2)] : 99;
  const brush = pts.filter(p => p.near < WALL_M(tier, mode)).length / Math.max(1, pts.length), min = ROOM[mode] ? ROOM[mode][tier] : 0;
  const why = [];
  if (med < min) why.push(`TIGHT: ${med.toFixed(1)} rows open (${tier} wants ${min}+)`);
  if (brush > BRUSH_MAX) why.push(`BRUSH: ${Math.round(brush * 100)}% of it within ${WALL_M(tier, mode)} units of a wall hazard`);
  return { room: +med.toFixed(2), p10: rooms.length ? +rooms[Math.floor(rooms.length / 10)].toFixed(2) : 99, brush: +brush.toFixed(2), why: why.join("; ") };
}

// a built level: path states (GD.run) + the world's items
function ofPath(path, w, tier) {
  const cols = new Map(); for (const b of w.items || []) { if (!["solid", "hazard", "slope"].includes(b.kind)) continue;
    for (let c = Math.floor(b.x0 / 60); c <= Math.floor(b.x1 / 60); c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push(b); } }
  const out = []; let cur = null;
  const close = () => { if (cur && cur.pts.length * 4 / 240 >= 0.75) out.push(Object.assign({ mode: cur.mode, t0: +(cur.k0 / 240).toFixed(2), t1: +(cur.k1 / 240).toFixed(2) }, stretchStats(cur.pts, cur.mode, tier))); cur = null; };
  for (let k = 0; k < path.length; k += 4) { const s = path[k]; if (!s || s.dead) break;
    if (s.mode !== "ship" && s.mode !== "wave") { close(); continue; }
    if (cur && cur.mode !== s.mode) close(); if (!cur) cur = { mode: s.mode, k0: k, pts: [] }; cur.k1 = k;
    const x = s.x, near = [].concat(cols.get(Math.floor(x / 60) - 1) || [], cols.get(Math.floor(x / 60)) || [], cols.get(Math.floor(x / 60) + 1) || []);
    cur.pts.push(probe(near.map(b => ({ kind: b.kind === "hazard" ? "hazard" : "solid", x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 })), x, s.y, s.mode === "wave" ? 5 : 15)); }
  close();
  const th = threatOfPath(path, w);   // EMPTY: a ship stretch passing fewer hazards than its tier's floor (THREAT_MIN)
  for (const q of out) { const z = th.find(e => Math.abs(e.t0 - q.t0) < 0.1); if (!z) continue; q.threat = z.threat;
    const m = (THREAT_MIN[q.mode] || {})[tier]; if (m && z.threat < m) q.why = (q.why ? q.why + "; " : "") + `EMPTY: ${z.threat} hazards near the flight per 10 columns (${tier} wants ${m}+)`; }
  return out;
}
// a generated piece: map rows (top first), path [[col, row]] (row = centre / 30 - 0.5), mode
const SOLID = "#/\\7r:D", HAZ = "^vijmnoqs";
function boxesOfMap(map) { const H = map.length, out = [];
  map.forEach((l, i) => [...l].forEach((ch, c) => { const r = H - 1 - i, x0 = c * 30, y0 = r * 30;
    if (SOLID.includes(ch)) out.push({ kind: "solid", x0, x1: x0 + 30, y0, y1: y0 + 30 });
    else if (ch === "^" || ch === "i" || ch === "m") out.push({ kind: "hazard", x0: x0 + 12, x1: x0 + 18, y0, y1: y0 + (ch === "^" ? 21 : 14) });
    else if (ch === "v" || ch === "j" || ch === "n") out.push({ kind: "hazard", x0: x0 + 12, x1: x0 + 18, y0: y0 + (ch === "v" ? 9 : 16), y1: y0 + 30 });
    else if ("oqs".includes(ch)) out.push({ kind: "hazard", x0: x0, x1: x0 + 30, y0: y0 - 7, y1: y0 + 23 }); }));
  out.push({ kind: "solid", x0: -1e9, x1: 1e9, y0: -1e9, y1: 0 }, { kind: "solid", x0: -1e9, x1: 1e9, y0: H * 30, y1: 1e9 });
  return out; }
function ofMap(map, path, mode, tier) {
  const B = boxesOfMap(map), pts = (path || []).map(([c, r]) => probe(B, c * 30, (r + 0.5) * 30, mode === "wave" ? 5 : 15));
  return stretchStats(pts, mode, tierOf(tier));
}
// EDGE SPIKES (Evgeni 2026-12-01: "there is like a mega impossible ship corridor. lets do so that in ship corridors , we dont
// have spikdes on the edge of a cliff ( if you slide the slope you done instantly die )"): on a built level, a spike (floor
// or roof) whose holder is not a plain block, or with a slope or the end of its holder within 2 columns either side.
// edgeOf(objs) -> (x, y, up) => true at an edge; the ship's own stretches: edgeSpikes(objs, path).
const SPIKES = new Set([8, 39, 103, 392, 9, 61, 243, 244, 363, 364, 365, 366, 367, 368, 446, 447, 667]);
function edgeOf(objs, GD) {
  const cell = new Map(); for (const q of objs) { const k = (GD.objInfo(q.id) || {}).kind; if (k !== "solid" && k !== "slope") continue;
    cell.set(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30), k); }
  const at = (c, r) => r < 0 ? "solid" : cell.get(c + "," + r) || null;
  return (x, y, up) => { const c = Math.floor(x / 30), r = Math.floor(y / 30), b = up ? r - 1 : r + 1;
    if (at(c, b) !== "solid") return true;
    for (let k = 1; k <= 2; k++) for (const xx of [c - k, c + k]) if (at(xx, r) === "slope" || at(xx, b) !== "solid") return true;
    return false; };
}
function edgeSpikes(objs, path, GD) {
  const edge = edgeOf(objs, GD), shipX = []; let a = null;
  for (let k = 0; k < path.length; k += 4) { const s = path[k]; if (!s || s.dead) break; if (s.mode === "ship") { if (a == null) a = s.x; } else if (a != null) { shipX.push([a, path[k - 4].x]); a = null; } }
  if (a != null) shipX.push([a, path[path.length - 1].x]);
  const out = [];
  for (const q of objs) { if (!SPIKES.has(q.id) && (GD.objInfo(q.id) || {}).kind !== "hazard") continue; if (!shipX.some(([x0, x1]) => q.x >= x0 - 30 && q.x <= x1 + 30)) continue;
    const rot = ((+q.rot || 0) % 360 + 360) % 360, up = !(q.flipY ? rot < 90 || rot > 270 : rot > 90 && rot < 270);
    if (((GD.objInfo(q.id) || {}).name || "").match(/saw|blade/i)) continue;
    if (edge(q.x, q.y, up)) out.push({ x: q.x, y: q.y, block: +(q.x / 30).toFixed(1), up }); }
  return out;
}
// THREAT (Evgeni 2026-12-01: "the ship on the last floor is too empty again, need to add spikes", "the wave on floor is too
// easy ... make some hazard on the sides here and there"): hazards the flight passes close to, per 10 columns of flight --
// a hazard counts once when the route passes its column within NEAR rows (centre to centre). The cliff-edge ban
// (shipEdgeCells) emptied ship corridors; sectiongen hazFill puts hazards back on safe spots (flat walls, open air) up to
// THREAT_MIN, typebuild rejects a try under it ("empty corridor").
const NEAR = { ship: 3.5, wave: 2.5 },
  // the fill target (sectiongen hazFill) and the reject floor (typebuild "empty corridor": 0.6 of it). Ship: tower v23's
  // last ship 1.0 "too empty", its first 3.1 (and tight) "demon". The wave: its corridor hugs the flight (hugWave), so a
  // hazard on its side only fits where it opens up -- the wave's difficulty is its width (WIDEN_WAVE, ROOM); no reject floor
  THREAT_FILL = { ship: { easy: 1, normal: 1.5, hard: 2, harder: 2.2, insane: 2.5, extreme: 2.5 },
                  wave: { easy: 0.5, normal: 1, hard: 1.5, harder: 1.5, insane: 2, extreme: 2 } },
  THREAT_MIN = { ship: Object.fromEntries(Object.entries(THREAT_FILL.ship).map(([k, v]) => [k, +(0.6 * v).toFixed(2)])), wave: {} };
function threatOfCells(haz, pts, mode = "ship") { const near = NEAR[mode] || 3;   // haz: [{c, r}] hazard centres in columns / rows; pts: [[col, row]] the route
  if (!pts.length) return 0; const seen = new Set(), byC = new Map();
  for (const p of pts) { const c = Math.round(p[0]); if (!byC.has(c)) byC.set(c, []); byC.get(c).push(p[1]); }
  haz.forEach((h, i) => { for (const dc of [-1, 0, 1]) for (const r of byC.get(Math.round(h.c) + dc) || []) if (Math.abs(r - h.r) <= near) seen.add(i); });
  const span = Math.max(1, Math.max(...pts.map(p => p[0])) - Math.min(...pts.map(p => p[0])));
  return 10 * seen.size / span;
}
function threatOfMap(map, path, mode) { const H = map.length, haz = [];
  map.forEach((l, i) => [...l].forEach((ch, c) => { if (HAZ.includes(ch)) haz.push({ c, r: H - 1 - i }); }));
  return threatOfCells(haz, path || [], mode); }
function threatOfPath(path, w) {   // a built level: per ship / wave stretch
  const haz = (w.items || []).filter(b => b.kind === "hazard").map(b => ({ c: (b.x0 + b.x1) / 60 - 0.5, r: (b.y0 + b.y1) / 60 - 0.5 }));
  const out = []; let cur = null; const close = () => { if (cur && cur.pts.length > 30) out.push({ mode: cur.mode, t0: +(cur.k0 / 240).toFixed(2), threat: +threatOfCells(haz, cur.pts, cur.mode).toFixed(2) }); cur = null; };
  for (let k = 0; k < path.length; k += 4) { const s = path[k]; if (!s || s.dead) break;
    if (s.mode !== "ship" && s.mode !== "wave") { close(); continue; } if (cur && cur.mode !== s.mode) close();
    if (!cur) cur = { mode: s.mode, k0: k, pts: [] }; cur.pts.push([s.x / 30 - 0.5, s.y / 30 - 0.5]); }
  close(); return out; }
module.exports = { ofPath, ofMap, probe, ROOM, WALL_M, tierOf, edgeOf, edgeSpikes, NEAR, THREAT_MIN, THREAT_FILL, threatOfMap, threatOfPath, threatOfCells };

if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "gen") {
    const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), { GD } = require("./io.js"), SJ = require("../lib/scenejoin.js");
    const types = a.slice(1).filter((x, i, A) => !x.startsWith("--") && !(A[i - 1] || "").startsWith("--")), tiers = (opt("--tiers") || "easy,hard,harder,insane,extreme").split(",");
    const seeds = +(opt("--seeds") || 6), cols = +(opt("--cols") || 48);
    for (const ty of types.length ? types : ["fly", "wave"]) for (const t of tiers) { const rs = [];
      for (let s = 1; s <= seeds; s++) { let z = null; try { z = SG.make(ty, { seed: s, tier: t, cols }); } catch (e) {} if (!z || !z.map) continue;
        let path = z.path; try { const p = PR.replay(z, { GD, SJ }); if (p && p.path) path = p.path; } catch (e) {}
        rs.push(Object.assign(ofMap(z.map, path, z.mode, t), { threat: +threatOfMap(z.map, path, z.mode).toFixed(2) })); }
      const med = k => { const v = rs.map(r => r[k]).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
      console.log(`${ty.padEnd(5)} ${t.padEnd(8)} pieces ${rs.length}  room ${med("room")}  p10 ${med("p10")}  brush ${med("brush")}  threat ${med("threat")}  flagged ${rs.filter(r => r.why).length}${rs.find(r => r.why) ? "  e.g. " + rs.find(r => r.why).why : ""}`); }
    process.exit(0);
  }
  const { readGdlvl, GD } = require("./io.js"), files = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const f of files) { const R = readGdlvl(f), w = GD.makeWorld(R.level.objects, R.level.header);
    let events = null; const S = require("./solutions.js").get(R.levelStr, true); if (S && S.events) events = S.events;
    else try { events = require("./planned.js").plannedEvents(R.name, f); } catch (e) {}
    if (!events) { console.log(`${R.name}: no route`); continue; }
    const path = GD.run(w, events).path, st = ofPath(path, w, tierOf(opt("--tier") || "harder")), eg = edgeSpikes(R.level.objects, path, GD);
    if (a.includes("--json")) { console.log(JSON.stringify({ level: R.name, stretches: st, edges: eg })); continue; }
    console.log(`${R.name}: ${st.length} ship / wave stretch(es), ${st.filter(s => s.why).length} flagged, ${eg.length} EDGE spike(s) in ship corridors${eg.length ? " at blocks " + eg.slice(0, 12).map(e => e.block).join(", ") : ""}`);
    for (const s of st) console.log(`  ${s.mode.padEnd(4)} ${s.t0}-${s.t1} s  room ${s.room} (p10 ${s.p10})  brush ${Math.round(s.brush * 100)}%  threat ${s.threat}${s.why ? "  " + s.why : ""}`); }
}
