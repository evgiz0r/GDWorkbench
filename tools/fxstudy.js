// node tools/fxstudy.js <dir | level.gdlvl ...> [--out local/fxstudy.jsonl] [--write knowledge/levels/fxstudy.json] [--sum]
//
// What a level's triggers DO over time, not how many there are (that is tools/modern_look.js). Evgeni 2026-12-23: "go over
// levels again to see what other people are doing with the effects, move triggers, pulses ... mainly even new ones". Per level,
// one JSON line the moment it is done:
//   alive     share of the solid blocks / hazards the player meets that a trigger moves, turns, scales, pulses or fades, and
//             the same for deco and for the deco drawn on the structures (`skin`; a structure's skin or a hazard's dressing counts as it moving); `still` = the share of 1 s windows with nothing at all happening to what is in view
//   moves     each fired move of a group with solids, hazards or deco: units, seconds, easing, how long BEFORE the player
//             reaches it (lead) -- entrances (lead > 0), exits behind the player (lead < 0)
//   pulses    fade in / hold / fade out, channel or group, HSV or colour, the gap between two pulses of one target
//   player    groups that ride the player (901 locks, 1814, 3016), their size; what fires on a jump / landing (3604) and how
//             many objects it touches; particles; trail on / off
//   camera    seconds at each zoom, zooms / offsets / shakes / rotations a minute, static cameras
//   changes   triggers within 0.35 s of a mode change against the level's average rate
// `--sum` prints the medians over the lines in --out. `--write` stores those medians (numbers only) for the repo.
// Times come from x through the speed portals and the spawn triggers' delays; a level that teleports, runs backwards or uses
// platformer play is only roughly timed. Other people's levels: local/ only, never committed.
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const med = a => q(a, 0.5), q = (a, p) => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : null; };
const r2 = v => v == null || !Number.isFinite(v) ? null : Math.round(v * 100) / 100;
const V = { 200: 251.16, 201: 311.58, 202: 387.42, 203: 468, 1334: 576 }, START = [311.58, 251.16, 387.42, 468, 576];
const MODES = { 12: "cube", 13: "ship", 47: "ball", 111: "ufo", 660: "wave", 745: "robot", 1331: "spider", 1933: "swing" };
const EVENTS = { 1: "tiny landing", 2: "feather landing", 3: "soft landing", 4: "landing", 5: "hard landing", 6: "head hit", 7: "orb touched", 8: "orb used", 9: "pad", 10: "gravity turned", 11: "gravity back", 12: "jump", 13: "robot boost start", 14: "robot boost stop", 15: "ufo jump", 16: "ship boost start", 17: "ship boost end", 18: "spider teleport", 19: "ball switch", 20: "swing switch", 69: "press", 70: "release" };
const EASE = { 0: "none", 1: "in-out", 2: "in", 3: "out", 4: "elastic", 5: "elastic", 6: "elastic", 7: "bounce", 8: "bounce", 9: "bounce", 10: "expo in-out", 11: "expo in", 12: "expo out", 13: "sine in-out", 14: "sine in", 15: "sine out", 16: "back", 17: "back", 18: "back" };
const groups = p => p[57] ? String(p[57]).split(".") : p[33] ? [String(p[33])] : [];

function study(file, minSecs) {
  const { GD } = require("./io.js"), L = require("./corpus.js").file(file), kindOf = new Map();
  const kind = id => { if (!kindOf.has(id)) { const i = GD.objInfo(id); kindOf.set(id, i ? i.kind : "?"); } return kindOf.get(id); };
  const hdr = {}; { const p = String(L.header).split(","); for (let i = 0; i + 1 < p.length; i += 2) hdr[p[i]] = p[i + 1]; }
  // time from x
  const sp = L.objects.filter(o => V[o.id] && !(o.props || {})[121]).sort((a, b) => a.x - b.x), tl = [{ x: 0, t: 0, v: START[+hdr.kA4 || 0] }];
  for (const s of sp) { const l = tl[tl.length - 1]; if (V[s.id] !== l.v) tl.push({ x: s.x, t: l.t + (s.x - l.x) / l.v, v: V[s.id] }); }
  const tOf = x => { let lo = 0, hi = tl.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tl[m].x <= x) lo = m; else hi = m - 1; } return tl[lo].t + (x - tl[lo].x) / tl[lo].v; };
  const G = new Map(), trig = [], play = []; let maxX = 0;
  const isTrig = o => (o.props || {})[36] || kind(o.id) === "trigger" || TR.has(o.id);
  for (const o of L.objects) {
    const p = o.props || {}, tr = isTrig(o);
    if (tr) { trig.push(o); }
    const k = tr ? "trigger" : p[121] === "1" || p[134] === "1" ? "deco" : /solid|slab|slope|block/.test(kind(o.id)) ? "solid" : /hazard|spike|saw/.test(kind(o.id)) ? "hazard" : /orb|pad|gravity|mode|speed|size|dual|teleport|modifier|special/.test(kind(o.id)) ? "item" : "deco";
    o.k = k; if ((k === "solid" || k === "hazard")) { play.push(o); }
    for (const g of groups(p)) { let e = G.get(g); if (!e) G.set(g, e = { n: 0, solid: 0, hazard: 0, item: 0, deco: 0, trigger: 0, xs: [], o: [] }); e.n++; e[k]++; if (k !== "trigger") e.o.push(o); if (k !== "trigger" && e.xs.length < 4000) e.xs.push(o.x); if (tr) (e.t ||= []).push(o); }
  }
  // the level's end: the 99.5th percentile of the play objects' x (credits and storage lie past it)
  const xs = play.map(o => o.x).sort((a, b) => a - b); maxX = xs.length ? xs[Math.floor(xs.length * 0.995)] : 0; const secs = tOf(maxX);
  // when each trigger fires: by x, or spawned by one that does (a loop is followed for 400 rounds in all per trigger)
  const fired = [], count = new Map();
  const fire = (o, t, depth) => {
    const n = count.get(o) || 0; if (n > 400 || depth > 60 || t > secs + 5 || fired.length > 400000) return; count.set(o, n + 1); fired.push({ o, t });
    if (o.id === 1268 || o.id === 1912 || o.id === 2068) { const p = o.props, d = +p[63] || 0; for (const g of [p[51], o.id === 1912 ? p[71] : null]) for (const c of (g && G.get(g)?.t) || []) if (c.props[62] === "1") fire(c, t + d, depth + 1); }
  };
  for (const o of trig) { const p = o.props || {}; if (p[62] === "1" || p[11] === "1" || o.x > maxX + 600) continue; fire(o, Math.max(0, tOf(o.x)), 0); }
  fired.sort((a, b) => a.t - b.t);
  const by = {}; for (const f of fired) (by[f.o.id] ||= []).push(f);
  const of = (...ids) => ids.flatMap(i => by[i] || []);
  const out = { file: path.basename(file, ".gdlvl"), name: L.name, secs: r2(secs), objects: L.objects.length, triggers: trig.length, fired: fired.length };
  if (secs < (minSecs || 15)) { out.skip = "short or not timed"; return out; }

  const inLevel = L.objects.filter(o => o.k !== "trigger" && o.x < maxX), solids = inLevel.filter(o => o.k === "solid"), haz = inLevel.filter(o => o.k === "hazard"), deco = inLevel.filter(o => o.k === "deco");
  // `skin`: deco drawn on a solid (its centre within 20 units of the solid's cell): what the player sees as "the structure"
  const cells = new Set(solids.map(o => Math.floor(o.x / 30) + "," + Math.floor(o.y / 30))), skin = deco.filter(o => [0, -20, 20].some(d => cells.has(Math.floor((o.x + d) / 30) + "," + Math.floor(o.y / 30)) || cells.has(Math.floor(o.x / 30) + "," + Math.floor((o.y + d) / 30))));
  const isSkin = new Set(skin), nearHaz = new Map(); { const hc = new Map(); for (const h of haz) { const c = Math.floor(h.x / 30) + "," + Math.floor(h.y / 30); (hc.get(c) || hc.set(c, []).get(c)).push(h); }
    for (const o of deco) for (const h of hc.get(Math.floor(o.x / 30) + "," + Math.floor(o.y / 30)) || []) if (Math.hypot(o.x - h.x, o.y - h.y) < 16) (nearHaz.get(h) || nearHaz.set(h, []).get(h)).push(o); }

  // who is animated, and what happens in view each second
  const tt = new Map(); for (const o of L.objects) if (o.k !== "trigger") o.t = tOf(o.x);
  const touched = { move: new Set(), turn: new Set(), scale: new Set(), fade: new Set(), pulse: new Set(), area: new Set() };
  const chPulse = new Set(), chColour = new Set(), live = new Float64Array(Math.ceil(secs) + 2), liveSolid = new Float64Array(live.length);
  const act = (g, t, dur, set) => { const e = G.get(g); if (!e) return; let any = false, sol = false; if (e.o.length > 20000) return;
    for (const o of e.o) { if (set) set.add(o); if (o.t > t - 1 && o.t < t + dur + 1.2) { any = true; if (o.k === "solid" || o.k === "hazard" || isSkin.has(o)) sol = true; } }
    if (any) for (let s = Math.max(0, Math.floor(t)); s <= Math.min(live.length - 1, t + Math.min(dur, 6)); s++) { live[s]++; if (sol) liveSolid[s]++; } };
  for (const f of of(901, 1346, 2067, 1007, 1006, 1049, 1347, 1585)) { const p = f.o.props, d = +p[10] || 0;
    if (f.o.id === 1006) { if (p[52] === "1") act(p[51], f.t, (+p[45] || 0) + (+p[46] || 0) + (+p[47] || 0), touched.pulse); else chPulse.add(p[51]); }
    else act(p[51], f.t, d, touched[{ 901: "move", 1346: "turn", 2067: "scale", 1007: "fade", 1049: "fade", 1347: "move", 1585: "move" }[f.o.id]]); }
  for (const f of of(3006, 3007, 3008, 3009, 3010)) act(f.o.props[51], f.t, 1, touched.area);
  // what a listener (3604) can set off counts as animated too: its time is the player's, so it is not in the seconds
  { const seen = new Set(), KIND = { 901: "move", 1346: "turn", 2067: "scale", 1007: "fade", 1049: "fade", 1347: "move" }, go = g => { if (g == null || seen.has(g)) return; seen.add(g); for (const c of (G.get(g) || {}).t || []) { if (KIND[c.id]) { const e = G.get(c.props[51]); if (e && e.o.length <= 20000) for (const o of e.o) touched[KIND[c.id]].add(o); } if (c.id === 1268) go(c.props[51]); } }; for (const f of of(3604)) go(f.o.props[51]); }
  for (const f of of(899)) chColour.add(f.o.props[23]);
  const ch = o => [o.props[21], o.props[22]].filter(Boolean), share = (list, fn) => list.length ? r2(list.filter(fn).length / list.length) : null;
  const row = list => ({ n: list.length, move: share(list, o => touched.move.has(o)), turn: share(list, o => touched.turn.has(o)), scale: share(list, o => touched.scale.has(o)), fade: share(list, o => touched.fade.has(o)), pulseGroup: share(list, o => touched.pulse.has(o)), pulseChannel: share(list, o => ch(o).some(c => chPulse.has(c))), area: share(list, o => touched.area.has(o)),
    any: share(list, o => Object.values(touched).some(s => s.has(o)) || ch(o).some(c => chPulse.has(c))) });
  const hazRow = row(haz), on = o => Object.values(touched).some(s => s.has(o)) || ch(o).some(c => chPulse.has(c)); hazRow.any = share(haz, o => on(o) || (nearHaz.get(o) || []).some(on));   // a hazard is alive when it or what is drawn on it is
  out.alive = { solids: row(solids), hazards: hazRow, skin: row(skin), deco: row(deco) };
  const S = Math.floor(secs); out.still = r2([...live].slice(0, S).filter(v => !v).length / S); out.stillStructures = r2([...liveSolid].slice(0, S).filter(v => !v).length / S); out.livePerSec = med([...live].slice(0, S));

  // moves of groups
  const mv = { structures: [], hazards: [], deco: [] };
  for (const f of of(901)) { const p = f.o.props, e = G.get(p[51]); if (!e || !e.o.length || p[58] === "1" || p[59] === "1" || p[141] === "1" || p[142] === "1" || p[100] === "1") continue;
    const d = Math.hypot(+p[28] || 0, +p[29] || 0); if (!d) continue; const lead = med(e.xs.map(x => tOf(x))) - f.t;
    mv[e.solid || (!e.hazard && e.o.length <= 20000 && e.o.some(o => isSkin.has(o))) ? "structures" : e.hazard ? "hazards" : "deco"].push({ d: d / 3 * 1, secs: +p[10] || 0, ease: EASE[+p[30] || 0] || "?", lead, vertical: Math.abs(+p[29] || 0) > Math.abs(+p[28] || 0), n: e.o.length, t: f.t }); }
  const msum = a => { if (!a.length) return { perMin: 0 }; const es = {}; for (const m of a) es[m.ease] = (es[m.ease] || 0) + 1; const near = a.filter(m => Math.abs(m.lead) < 4), slow = a.filter(m => m.secs >= 0.05);
    return { perMin: r2(a.length / secs * 60), blocks: [0.1, 0.5, 0.9].map(k => r2(q(a.map(m => m.d / 10), k))), secs: [0.1, 0.5, 0.9].map(k => r2(q(a.map(m => m.secs), k))), instant: r2(1 - slow.length / a.length), lead: [0.1, 0.5, 0.9].map(k => r2(q(near.map(m => m.lead), k))), ahead: r2(near.filter(m => m.lead > 0.15).length / Math.max(1, near.length)), vertical: r2(a.filter(m => m.vertical).length / a.length), objects: med(a.map(m => m.n)), ease: Object.fromEntries(Object.entries(es).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => [k, r2(v / a.length)])) }; };
  out.moves = { structures: msum(mv.structures), hazards: msum(mv.hazards), deco: msum(mv.deco) };
  const kinds = {}; for (const [n, id] of [["rotate", 1346], ["scale", 2067], ["alpha", 1007], ["toggle", 1049], ["follow", 1347], ["keyframe", 3033], ["areaMove", 3006], ["areaTurn", 3007], ["areaScale", 3008], ["areaFade", 3009], ["areaTint", 3010], ["gradient", 2903]]) if (by[id]) kinds[n] = r2(by[id].length / secs * 60); out.perMin = kinds;

  // pulses
  const pu = of(1006); if (pu.length) { const last = new Map(), gaps = []; for (const f of pu) { const k = f.o.props[52] + "/" + f.o.props[51]; if (last.has(k)) { const g = f.t - last.get(k); if (g > 0.05 && g < 4) gaps.push(g); } last.set(k, f.t); }
    const num = k => pu.map(f => +f.o.props[k] || 0);
    out.pulses = { perMin: r2(pu.length / secs * 60), group: r2(pu.filter(f => f.o.props[52] === "1").length / pu.length), hsv: r2(pu.filter(f => f.o.props[48] === "1").length / pu.length), fadeIn: [0.25, 0.5, 0.75].map(k => r2(q(num(45), k))), hold: [0.25, 0.5, 0.75].map(k => r2(q(num(46), k))), fadeOut: [0.25, 0.5, 0.75].map(k => r2(q(num(47), k))), gap: [0.25, 0.5, 0.75].map(k => r2(q(gaps, k))), targets: last.size, onStructures: r2(pu.filter(f => f.o.props[52] === "1" && (G.get(f.o.props[51]) || {}).solid).length / pu.length) }; }

  // what rides the player, and what a jump sets off
  const ride = []; for (const f of of(901)) { const p = f.o.props; if ((p[58] === "1" || p[59] === "1") && G.get(p[51])) ride.push({ g: p[51], n: G.get(p[51]).o.length, both: p[58] === "1" && p[59] === "1", mod: +p[143] || 1, secs: +p[10] || 0 }); }
  for (const id of [1814, 3016]) for (const f of of(id)) if (G.get(f.o.props[51])) ride.push({ g: f.o.props[51], n: G.get(f.o.props[51]).o.length, both: id === 3016, mod: 1, follow: id });
  const reach = (g, seen = new Set()) => { let n = 0; const kindsHit = {}; const go = (g, d) => { if (seen.has(g) || d > 12) return; seen.add(g); for (const c of (G.get(g)?.t) || []) { if (c.id !== 1268) { const nm = TR.get(c.id) || c.id; kindsHit[nm] = (kindsHit[nm] || 0) + 1; n += G.get(c.props[51])?.o.length || 0; } if (c.props[51]) go(c.props[51], d + 1); } }; go(g, 0); return { n, kindsHit }; };
  const ev = {}, evKinds = {}; let evObj = [];
  for (const f of of(3604)) { const h = reach(f.o.props[51]); evObj.push(h.n); for (const k in h.kindsHit) evKinds[k] = (evKinds[k] || 0) + 1; for (const e of String(f.o.props[430] || "").split(".")) { const n = EVENTS[e] || "event " + e; ev[n] = (ev[n] || 0) + 1; } }
  const riders = [...new Map(ride.map(r => [r.g, r])).values()];
  const partRide = riders.filter(r => G.get(r.g).o.some(o => o.id === 2065)).length;
  out.player = { riders: riders.length, near: riders.filter(r => r.both && r.mod === 1).length, objects: med(riders.filter(r => r.both).map(r => r.n)), withParticles: partRide, particles: L.objects.filter(o => o.id === 2065).length, trailOn: of(32).length, trailOff: of(33).length, events: ev, eventDoes: evKinds, eventObjects: med(evObj), touch: trig.filter(o => (o.props || {})[11] === "1").length };

  // camera
  const zm = of(1913).map(f => ({ t: f.t, z: +f.o.props[371] || 1 })), at = {}; let z = 1, t0 = 0, zs = [];
  for (const m of [...zm, { t: secs, z: 1 }]) { if (m.t > t0) { zs.push([z, Math.min(m.t, secs) - t0]); } z = m.z; t0 = Math.max(t0, Math.min(m.t, secs)); }
  const tot = zs.reduce((a, b) => a + b[1], 0) || 1, zq = p => { const s = zs.slice().sort((a, b) => a[0] - b[0]); let a = 0; for (const [zz, d] of s) { a += d; if (a >= p * tot) return r2(zz); } return null; };
  out.camera = { zoom: [zq(0.1), zq(0.5), zq(0.9)], under1: r2(zs.filter(k => k[0] < 0.98).reduce((a, b) => a + b[1], 0) / tot), over1: r2(zs.filter(k => k[0] > 1.02).reduce((a, b) => a + b[1], 0) / tot), zoomsPerMin: r2(zm.length / secs * 60), offset: r2(of(1916).length / secs * 60), fixed: r2(of(1914).length / secs * 60), turn: r2(of(2015).length / secs * 60), shake: r2(of(1520).length / secs * 60), shaders: r2(fired.filter(f => f.o.id >= 2904 && f.o.id <= 2925).length / secs * 60) };
  const sh = {}; for (const f of fired) if (f.o.id >= 2904 && f.o.id <= 2925) sh[TR.get(f.o.id) || f.o.id] = (sh[TR.get(f.o.id) || f.o.id] || 0) + 1; out.shaders = sh;

  // mode changes
  const mp = L.objects.filter(o => MODES[o.id] && o.x < maxX && (o.props || {})[121] !== "1").sort((a, b) => a.x - b.x), chg = []; let mode = null;
  for (const o of mp) if (MODES[o.id] !== mode) { mode = MODES[o.id]; chg.push({ mode, t: tOf(o.x) }); }
  const look = fired.filter(f => TR.has(f.o.id) && f.o.id !== 1268), nearN = chg.map(c => look.filter(f => Math.abs(f.t - c.t) < 0.35).length), mean = look.length / secs * 0.7;
  out.changes = { n: chg.length, modes: chg.reduce((a, c) => (a[c.mode] = (a[c.mode] || 0) + 1, a), {}), triggers: med(nearN), average: r2(mean), busier: r2(med(nearN) / Math.max(0.1, mean)), sectionSecs: r2(med(chg.slice(1).map((c, i) => c.t - chg[i].t))) };
  return out;
}
const TR = new Map([[901, "move"], [1346, "rotate"], [2067, "scale"], [1007, "alpha"], [1049, "toggle"], [1006, "pulse"], [899, "colour"], [1268, "spawn"], [1347, "follow"], [1585, "animate"], [1814, "follow player y"], [3016, "advanced follow"], [1520, "shake"], [1912, "random"], [2068, "adv random"], [1913, "zoom"], [1914, "static camera"], [1916, "camera offset"], [2015, "camera rotate"], [2062, "camera edge"], [2903, "gradient"], [3006, "area move"], [3007, "area rotate"], [3008, "area scale"], [3009, "area fade"], [3010, "area tint"], [3033, "keyframe"], [3608, "spawn particle"], [3602, "sfx"], [3604, "event"], [1815, "collision"], [1595, "touch"], [1611, "count"], [1811, "instant count"], [1817, "pickup"], [32, "trail on"], [33, "trail off"], [1612, "hide player"], [1613, "show player"], [1932, "player control"], [1935, "time warp"],
  [2904, "shader layers"], [2905, "shock wave"], [2907, "shock line"], [2909, "glitch"], [2910, "chromatic"], [2911, "chromatic glitch"], [2912, "pixelate"], [2913, "lens circle"], [2914, "radial blur"], [2915, "motion blur"], [2916, "bulge"], [2917, "pinch"], [2919, "gray scale"], [2920, "sepia"], [2921, "invert"], [2922, "hue"], [2923, "edit colour"], [2924, "split screen"]]);

function summary(rows) {
  const ok = rows.filter(r => !r.skip && !r.error), g = f => { const v = ok.map(r => { try { return f(r); } catch { return null; } }).filter(x => x != null); return [r2(q(v, 0.25)), r2(med(v)), r2(q(v, 0.75))]; };
  const useOf = f => r2(ok.filter(r => { try { return f(r); } catch { return false; } }).length / ok.length);
  const adds = f => { const o = {}; for (const r of ok) for (const k of Object.keys(f(r) || {})) o[k] = (o[k] || 0) + 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => [k, r2(v / ok.length)])); };
  const mvs = k => ({ perMin: g(r => r.moves[k].perMin), blocks: g(r => r.moves[k].blocks[1]), farthest: g(r => r.moves[k].blocks[2]), secs: g(r => r.moves[k].secs[1]), instant: g(r => r.moves[k].instant), lead: g(r => r.moves[k].lead[1]), ahead: g(r => r.moves[k].ahead), vertical: g(r => r.moves[k].vertical), ease: (() => { const o = {}; for (const r of ok) for (const [e, v] of Object.entries(r.moves[k].ease || {})) o[e] = (o[e] || 0) + v; const t = Object.values(o).reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([e, v]) => [e, r2(v / t)])); })() });
  const al = k => Object.fromEntries(["move", "turn", "scale", "fade", "pulseGroup", "pulseChannel", "area", "any"].map(m => [m, g(r => r.alive[k][m])]));
  return { note: "quartiles [25%, median, 75%] over the levels, or the share of levels that use it", levels: ok.length, skipped: rows.length - ok.length, secs: g(r => r.secs), objects: g(r => r.objects), objectsPerSec: g(r => r.objects / r.secs), still: g(r => r.still), stillStructures: g(r => r.stillStructures), livePerSec: g(r => r.livePerSec), alive: { solids: al("solids"), hazards: al("hazards"), skin: al("skin"), deco: al("deco") },
    moves: { structures: mvs("structures"), hazards: mvs("hazards"), deco: mvs("deco") }, uses: adds(r => r.perMin), pulses: { use: useOf(r => r.pulses), perMin: g(r => r.pulses.perMin), group: g(r => r.pulses.group), hsv: g(r => r.pulses.hsv), fadeIn: g(r => r.pulses.fadeIn[1]), hold: g(r => r.pulses.hold[1]), fadeOut: g(r => r.pulses.fadeOut[1]), gap: g(r => r.pulses.gap[1]), onStructures: g(r => r.pulses.onStructures) },
    player: { ridden: useOf(r => r.player.near > 0), riders: g(r => r.player.near || null), objects: g(r => r.player.objects), particlesRide: useOf(r => r.player.withParticles > 0), particles: g(r => r.player.particles), trailOff: useOf(r => r.player.trailOff > 0), trailOn: useOf(r => r.player.trailOn > 0), events: useOf(r => Object.keys(r.player.events).length), eventKinds: adds(r => r.player.events), eventDoes: adds(r => r.player.eventDoes), eventObjects: g(r => r.player.eventObjects) },
    camera: { zoom10: g(r => r.camera.zoom[0]), zoom50: g(r => r.camera.zoom[1]), zoom90: g(r => r.camera.zoom[2]), under1: g(r => r.camera.under1), over1: g(r => r.camera.over1), zoomsPerMin: g(r => r.camera.zoomsPerMin), offset: g(r => r.camera.offset), fixed: g(r => r.camera.fixed), turn: g(r => r.camera.turn), shake: g(r => r.camera.shake), shaders: g(r => r.camera.shaders) }, shaders: adds(r => r.shaders),
    changes: { sectionSecs: g(r => r.changes.sectionSecs), busier: g(r => r.changes.busier), triggers: g(r => r.changes.triggers) } };
}
module.exports = { study, summary };

if (require.main === module) {
  const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
  if (args[0] === "one") { process.stdout.write(JSON.stringify(study(args[1]))); return; }
  if (!args.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); return; }
  require("./heavy.js").claim();
  const out = opt("--out", "local/fxstudy.jsonl"), write = opt("--write", null), sumOnly = args.includes("--sum");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const files = args.filter(a => !a.startsWith("--")).flatMap(a => fs.statSync(a).isDirectory() ? fs.readdirSync(a).filter(f => f.endsWith(".gdlvl")).map(f => path.join(a, f)) : [a]);
  const read = () => fs.existsSync(out) ? [...new Map(fs.readFileSync(out, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)).map(r => [r.file, r])).values()] : [];
  if (!sumOnly) files.forEach((f, i) => { let r; try { r = JSON.parse(execFileSync(process.execPath, ["--max-old-space-size=5000", __filename, "one", f], { windowsHide: true, encoding: "utf8", maxBuffer: 1 << 26, timeout: 180000 })); } catch (e) { r = { file: path.basename(f, ".gdlvl"), error: String(e.stderr || e.message).split("\n").slice(0, 5).join(" ").slice(0, 300) }; }
    fs.appendFileSync(out, JSON.stringify(r) + "\n"); console.log(`${i + 1}/${files.length} ${r.file} ${r.name || ""} ${r.error ? "FAILED " + r.error : r.skip ? r.skip : r.secs + " s, still " + r.still + ", structures alive " + r.alive.solids.any + ", what is drawn on them " + r.alive.skin.any}`); });
  const s = summary(read()); console.log(JSON.stringify(s, null, 1).replace(/\[\s+([^\]]*?)\s+\]/g, (_, a) => "[" + a.replace(/\s+/g, " ") + "]"));
  if (write) fs.writeFileSync(write, JSON.stringify(s, null, 1) + "\n");
}
