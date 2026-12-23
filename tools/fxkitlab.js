// node tools/fxkitlab.js [--hue 210] [--check]   -> levels/lab/gdlm_fxkit_lab.gdlvl (+ .planned.json, .probe.json)
//   the .probe.json is its GD run: node tools/probe.js play file:<lvl> --events <that> --launch, then node tools/fxvs.js <that> <log> --shots
//
// Every effect of tools/fxkit.js on one short level that plays (floating platforms, an orb, a ship corridor), to look at
// (node tools/wbshots.js levels/lab/gdlm_fxkit_lab.gdlvl --at 1,2,... --out sheet.png), to try in GD, and for tests/fxkit.js.
// The play is found here with the real physics, then dressed; --check says that the dressed level runs tick for tick as the bare one.
"use strict";
const path = require("path"), fs = require("fs");
const { GD, writeGdlvl } = require("./io.js"); GD.VFX = GD.VFX || require("../lib/vfx.js").VFX;
const FX = require("./effects.js"), K = require("./scenekit.js"), KIT = require("./fxkit.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_fxkit_lab.gdlvl"), B = 30, SPAWN = 9990, BODY = 690;
const HEAD0 = "kS38,1_4_2_6_3_10_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1|1_4_2_6_3_10_11_255_12_255_13_255_4_-1_6_1001_7_1_15_1_18_0_8_1|1_3_2_4_3_7_11_255_12_255_13_255_4_-1_6_" + BODY + "_7_1_15_1_18_0_8_1|,kA13,0,kA15,0,kA16,0,kA14,,kA6,0,kA7,0,kA25,0,kA17,0,kA18,0,kS39,0,kA2,0,kA3,0,kA8,0,kA4,0,kA9,0,kA10,0,kA22,0,kA23,0,kA24,0,kA27,1,kA40,1,kA41,1,kA42,1,kA28,0,kA29,0,kA31,1,kA32,1,kA36," + SPAWN + ",kA43,0,kA44,0,kA45,1,kA33,1,kA34,1,kA35,0,kA37,1,kA38,1,kA39,1,kA19,0,kA26,0,kA20,0,kA21,0,kA11,0";

// platforms: [first col, last col, top row, rows deep]; the solid blocks sit on B1 so the panels (T1) are drawn over them
const PLAT = [[0, 13, 8, 2], [16, 24, 9, 3], [32, 42, 9, 1], [45, 59, 10, 2]], SPIKES = [[9, 8], [20, 9], [36, 9], [50, 10], [51, 10]], ORB = [28.2, 10.9], PORTAL = 61, SHIP = [58, 104];
const mid = c => 10.6 + 1.5 * Math.sin((c - 60) / 5.6);   // the ship's way through its corridor, in rows
function layout() {
  const o = [], add = (id, x, y, q) => o.push(K.obj(id, x, y, q));
  for (const [a, b, top, d] of PLAT) for (let c = a; c <= b; c++) for (let r = 1; r <= d; r++) add(1, c * B + 15, (top - r) * B + 15, { ch: BODY, ch2: BODY, z: "B1" });
  for (const [c, r] of SPIKES) add(8, c * B + 15, r * B + 15, { ch: BODY, ch2: BODY, z: "B2" });
  add(36, ORB[0] * B, ORB[1] * B, {}); add(13, PORTAL * B, 11 * B, {});
  const walls = []; for (let c = SHIP[0] + 6; c <= SHIP[1]; c += 6) { const m = Math.round(mid(c + 3)); walls.push([c, c + 5, m + 3, m + 6], [c, c + 5, m - 6, m - 3]); }
  for (const [a, b, y0, y1] of walls) for (let c = a; c <= b; c++) for (let r = y0; r < y1; r++) add(1, c * B + 15, r * B + 15, { ch: BODY, ch2: BODY, z: "B1" });
  o.push(Object.assign(K.obj(3801, 15, PLAT[0][2] * B + 15, {}), {})); o[o.length - 1].props[57] = String(SPAWN); o[o.length - 1].props[135] = "1";
  return { o, walls };
}
// the play: a tap a little before each spike / edge / at the orb, then a ship that steers to the corridor's middle
function play(o) {
  const w = GD.makeWorld(o, HEAD0), ev = [], TAPS = [7.6, 13.4, 18.6, 24.2, ORB[0] - 0.15, 34.6, 42.4, 48.6];
  let run = GD.run(w, ev); const tick = (P, x) => P.findIndex(s => s.x >= x);
  for (const c of TAPS) { const t = tick(run.path, c * B); if (t < 0) throw new Error("the plan dies before col " + c + ": " + run.why); ev.push({ tick: t, type: "press" }, { tick: t + 5, type: "release" }); run = GD.run(w, ev); }
  let k = tick(run.path, PORTAL * B) + 4, down = false; if (k < 4) throw new Error("the plan never reaches the ship: " + run.why);
  for (; ; k += 6) { const s = run.path[k]; if (!s || run.done && k >= run.path.length - 8) break; const want = s.y + s.vy * 9 < mid(s.x / B + 1.5) * B; if (want !== down) { ev.push({ tick: k, type: want ? "press" : "release" }); down = want; run = GD.run(w, ev); } }
  return { ev, run };
}
function dress(L, P, hue) {
  const c = FX.context({ path: P.path, hue, group0: 5200, ch0: 700, share: true, grid: { t0: 0.2, period: 0.42 } }), out = [], byFx = {}, add = (name, a) => { (byFx[name] = byFx[name] || []).push(...a); out.push(...a); }, t = x => c.tAt(x * B);
  const motif = ["facets", "plates", "strata", "facets"];
  PLAT.forEach(([a, b, top, d], i) => add("panel", KIT.panel(c, { x0: a * B, x1: (b + 1) * B, top: top * B, bottom: (top - d) * B, motif: motif[i], hang: [0.7, 0.5, 1, 0.7][i] })));
  L.walls.forEach(([a, b, y0, y1], i) => add("panel", KIT.panel(c, { x0: a * B, x1: (b + 1) * B, top: y1 * B, bottom: y0 * B, motif: motif[(i >> 1) % 3], hang: i % 2 ? 0.6 : 0.9, react: false, seed: i + 5 })));
  add("wake", KIT.wake(c, { hazards: SPIKES.map(([x, y]) => ({ x: x * B + 15, y: y * B + 15 })) }));
  add("streak", KIT.streak(c, { t0: 0.1 }));
  add("pathMarks", KIT.pathMarks(c, { t0: t(24.6), t1: t(31), clear: [{ x: ORB[0] * B, y: ORB[1] * B }] })); add("flare", KIT.flare(c, { x: ORB[0] * B, y: ORB[1] * B }));
  add("shed", KIT.shed(c, { x0: 32 * B, x1: 43 * B, y: 8 * B }));
  add("gate", KIT.gate(c, { x: PORTAL * B, y: 11 * B, h: 70 }));
  const tb = t(16); add("bolt", KIT.bolt(c, { x0: 20 * B, y0: 15 * B, x1: 22.4 * B, y1: 9 * B, times: [tb, tb + 0.55], seed: 4 }));
  // dim ribs behind the corridor that slide to their place, and lean with the ship's button
  const lean = c.group(), tn = KIT.tones(c, {}), rib = c.channel(tn.q.low, { opacity: 0.4 }), edge = c.channel(tn.q.mid, { opacity: 0.4 }); for (let i = 0; i < 9; i++) { const x = (65 + i * 4.6) * B, m = mid(65 + i * 4.6) * B, w = 16 + (i * 7) % 5 * 5, k = 40 + (i * 13) % 30, Z = { z: "B4" };
    add("arrive", KIT.arrive(c, { x, lead: 0.7, dy: i % 2 ? 60 : -60, objects: [...KIT.poly([[x - k, m - 420], [x - k + w, m - 420], [x + w + k, m + 420], [x + k, m + 420]], rib, 1, [lean], Z), KIT.bar(x - k, m - 420, x + k, m + 420, 2, edge, 2, [lean], Z)] })); }
  add("lean", KIT.lean(c, { t0: t(62), t1: t(103), group: lean, dx: 9, secs: 0.5 }));
  add("zooms", KIT.zooms(c, { plan: [{ t: 0.3, z: 0.9, secs: 0.8 }, { t: t(43), z: 0.8, secs: 0.9 }, { t: t(63), z: 0.8, knock: 0.03 }, { t: t(84), z: 0.88, secs: 1 }] }));
  const p2 = FX.palette((hue + 150) % 360), mixc = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  add("impact", KIT.impact(c, { t: t(62), colours: { 1000: mixc(p2.bg, [0, 0, 0], 0.35), [tn.body]: mixc(p2.bg, [0, 0, 0], 0.7), [tn.low]: mixc(p2.bg, p2.deep, 0.75), [tn.mid]: mixc(p2.deep, p2.soft, 0.45), [tn.rim]: p2.light, [rib]: mixc(p2.bg, p2.deep, 0.75), [edge]: mixc(p2.deep, p2.soft, 0.45), [tn.glow]: p2.accent }, blend: [tn.glow], opacity: { [tn.glow]: 0.9, [rib]: 0.4, [edge]: 0.4 } }));
  return { byFx, bolt: tb, impact: t(62), gate: t(PORTAL), objects: out.concat(c.prelude()), header: c.header(HEAD0.replace("kS38,1_4_2_6_3_10", "kS38," + c.pal.bg.map((v, i) => `${i + 1}_${Math.round(v * 0.65)}`).join("_"))) };
}
function build(hue = 210) { const L = layout(), P = play(L.o), F = dress(L, P.run, hue); return { bare: L.o, events: P.ev, run: P.run, objects: L.o.concat(F.objects), fx: F.objects, header: F.header, watch: plan(P, F, L) }; }
// the GD run: per effect its smallest moving groups to follow, and a picture where each effect happens
function plan(P, F, L) {
  const N = P.run.path.length, E = GD.VFX.playEvents(P.run.path, L.o), size = new Map(), gs = o => String((o.props || {})[57] || "").split(".").map(Number).filter(g => g >= 5200 && g < 9000), isT = o => (GD.objInfo(o.id) || {}).kind === "trigger" || o.props[62] || [901, 899, 1007, 1049, 1268, 1346, 1006, 1913, 3016, 3604, 1520].includes(o.id);
  for (const o of F.objects) if (!isT(o)) for (const g of gs(o)) size.set(g, (size.get(g) || 0) + 1);
  const targets = new Set(F.objects.filter(isT).flatMap(o => [+o.props[51] || 0])), small = (a, b) => size.get(a) - size.get(b),
    pick = (g, name) => name === "panel" ? g.slice(0, 12) : g.some(q => size.get(q) <= 24) ? g.filter(q => size.get(q) <= 24).sort(small).slice(0, 6) : g.sort(small).slice(0, 1),
    stations = Object.entries(F.byFx).map(([name, os], n) => ({ n: n + 1, name, note: KIT.doc[name], sim: "vfx", span: [2, N - 2],
    groups: pick([...new Set(os.filter(o => !isT(o)).flatMap(gs))].filter(g => targets.has(g)), name) }));
  const k = s => Math.round(s * 240), land = E.filter(e => e.codes.includes(1)).map(e => e.k), jump = E.filter(e => e.codes.includes(12)).map(e => e.k);
  const shots = [...new Set([90, ...land.flatMap(q => [q + 4, q + 40]), ...jump.slice(0, 3).map(q => q + 14), ...[2, 10, 26, 50].map(d => (E.find(e => e.codes.includes(8)) || { k: N / 3 | 0 }).k + d), k(F.bolt) + 3, k(F.bolt) + 14, k(F.gate) - 130, k(F.gate) - 60, k(F.gate) - 8, k(F.impact) + 12, k(F.impact) + 60, k(F.impact) + 150, ...[0.7, 0.8, 0.9, 0.97].map(q => Math.round(N * q))])].filter(q => q > 0 && q < N - 4).sort((a, b) => a - b);
  return { stations, groups: [...new Set(stations.flatMap(s => s.groups))], every: 4, shots, half: true };
}
module.exports = { build, HEAD0, OUT };
if (require.main === module) {
  const a = process.argv, b = build(a.includes("--hue") ? +a[a.indexOf("--hue") + 1] : 210), r = GD.run(GD.makeWorld(b.objects, b.header), b.events);
  // zooms are left out of the comparison: GD (and the sim) sizes a flying band by the camera's zoom, so they do touch the ship's band
  const q = GD.run(GD.makeWorld(b.objects.filter(o => o.id !== 1913), b.header), b.events), same = q.path.length >= b.run.path.length && b.run.path.every((p, i) => { const s = q.path[i]; return s.x === p.x && s.y === p.y; });
  console.log(`fxkit lab: ${b.objects.length} objects (${b.fx.length} effects), ${b.events.filter(e => e.type === "press").length} presses, ${r.done ? "clears" : "DIES at x " + Math.round(r.path[r.path.length - 1].x) + " " + r.why}, ${(r.path.length / 240).toFixed(1)} s, run ${same ? "unchanged" : "CHANGED"} by the effects`);
  if (a.includes("--check")) process.exit(r.done && same ? 0 : 1);
  const rec = GD.newRecord("GDLM fxkit lab", "Effects lab. Made by evgiz0r");
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); const lv = { header: b.header, objects: b.objects }; require("./zoomcentre.js").fix(lv);
  writeGdlvl(OUT, rec, lv); fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: b.events }));
  const { stations, ...watch } = b.watch; fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: "GDLM fxkit lab", from: "tools/fxkitlab.js", stations, events: b.events, watch })); console.log("wrote " + path.relative(ROOT, OUT));
}
