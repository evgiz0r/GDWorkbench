#!/usr/bin/env node
// node tools/swapsection.js <spec.json> --sec 9 --type smoothswing [--opts '{"zoom":0.8}'] [--seeds 1-12] [--top 3] [--write] [--route r.json] [--pic out.png]
//
// ONE SECTION OF A BUILT LEVEL MADE AGAIN, EVERYTHING ELSE KEPT (Evgeni 2026-12-23 on the full Hellgate: "if you think you need to
// regenerate and it makes sense, [do] ... I want everything that we are doing again to be for everyone for later"). typebuild --section
// builds the whole song again round the new piece (joins, hand edits, the parts shifted onto the beat: 1-2 h on a four minute level);
// this makes the piece with today's generators at the SAME columns, so nothing after it moves in time, and puts it in the spec:
//   - the piece stands on columns [to - W, to) of sectionsInfo[sec] (its join in front stays); its free objects (smooth walls, hidden
//     saws, zoom pair) and colour channels come along, the old piece's rows go;
//   - a smooth corridor's walls end on the rows the next structure has there (exitFloor / exitRoof), read from the level;
//   - the level's presses before and after stay, the piece's own go between; each seed is replayed in the real physics through the
//     section after it, and a seed whose way out does not carry the rest of the route gets a few small repairs or is dropped;
//   - the seeds are ranked: fewest repairs, then what the type is about (score() below); --write saves the best one.
// The play only: dress it after with `make.js <spec> --look`. Hand edits (specs/<base>.hand.json) inside the swapped columns are gone
// with the old piece: it lists them. Module: swap(specFile, {sec, type, opts, seeds}) -> [{seed, spec, events, repairs, score}].
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), io = require("./io.js"), { GD } = io, M = require("./make.js"), HP = require("./handpolish.js"), SG = require("./sectiongen.js"),
  LC = require("./layoutcheck.js"), PR = require("../lib/planreplay.js"), DT = require("./designthemes.js"), SS = require("./seedsolve.js"), JS = require("./joinseal.js");
const SPEED = { "0.5x": 0.807, "1x": 1, "2x": 1.243, "3x": 1.502, "4x": 1.849 }, TPS = 240, PORTAL_IDS = new Set([13, 1933]), CAM = new Set([1913, 1916]);
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
// the solid edges round a height at a column: the floor's top row under it, the roof's bottom row over it (whole rows; null: none)
function doorRows(w, x, y) { let f = null, c = null; for (const b of w.items) { if (b.kind !== "solid" || b.x0 > x || b.x1 <= x) continue; if (b.y1 <= y + 1 && (f == null || b.y1 > f)) f = b.y1; if (b.y0 >= y - 1 && (c == null || b.y0 < c)) c = b.y0; }
  return { floor: f == null ? null : Math.round(f / 30), roof: c == null ? null : Math.round(c / 30) }; }
// what a piece is about, higher is better: a swing's swings (presses a second and how far it sweeps), a ship's structures to fly round,
// a wave's turns without needless slides, the rest their inputs a second
function score(z, secs) { const P = (z.path || []).map(q => q[1]), n = z.presses.length / secs, span = P.length ? Math.max(...P) - Math.min(...P) : 0; let sweep = 0; for (let i = 1; i < P.length; i++) sweep += Math.abs(P[i] - P[i - 1]); sweep /= secs;
  return z.mode === "ship" ? 1.2 * Math.min(0.8, (z.isles || []).length / secs) * 4 + 1.6 * Math.min(n, 2) + span / 8 : z.mode === "swing" ? sweep / 6 + span / 6 + Math.min(n, 3) / 3 : z.mode === "wave" ? Math.min(n, 3) + span / 8 - (z.slide || 0) / 6 : Math.min(n, 2.6) + span / 14; }
// presses a repair left closer together than a hand presses (0.14 s)
function jitter(ev, a, b) { const P = ev.filter(e => e.type === "press" && e.tick >= a && e.tick <= b).map(e => e.tick); let n = 0; for (let i = 1; i < P.length; i++) if (P[i] - P[i - 1] < 34) n++; return n; }
function load(specFile, routeFile) { const spec = JSON.parse(fs.readFileSync(specFile, "utf8")), b = quiet(() => M.build(JSON.parse(JSON.stringify(spec)), specFile)), objs = HP.playOf(b.level), header = b.level.header;
  const w = GD.makeWorld(objs, header), ev = routeFile ? JSON.parse(fs.readFileSync(routeFile, "utf8")).events : SS.seedEvents(spec.seedPresses || []), r = GD.run(w, ev);
  return { spec, specFile, objs, header, w, ev, run: r }; }
const colOf = e => Array.isArray(e) && e[0] !== "pattern" && typeof e[1] === "number" ? e[1] + ((e[3] && e[3].dx) || 0) / 30 : null;
function swap(L, o) {
  const { spec, run } = L, S = spec.sectionsInfo.find(q => q.i === o.sec || +q.i === +o.sec); if (!S) throw new Error("no section " + o.sec);
  const next = spec.sectionsInfo[spec.sectionsInfo.indexOf(S) + 1], to = o.to ?? S.to, type = o.type || S.type, tier = o.tier || S.tier, speed = SPEED[S.speed] || 1;
  const hb = 60 / ((spec.grid || {}).bpm || 120) / 2, g0 = ((spec.grid || {}).t0 || 0) - (spec.offset || 0), at0 = x => run.path.findIndex(p => p.x >= x), phase = W => { const k = (at0((to - W) * 30) / TPS - g0) / hb; return Math.abs(k - Math.round(k)) * hb; };
  // the piece's width: its own beat grid starts on its column 0, so the column nearest a half beat of the song (three either way)
  const prevS = spec.sectionsInfo[spec.sectionsInfo.indexOf(S) - 1], mt = (() => { let i = prevS ? Math.max(1, at0((prevS.to - 1) * 30)) : 0; const m = run.path[i].mode; while (prevS && run.path[i].mode === m) i++; return i; })(), gate = run.path[mt].x / 30;   // where the join's portal makes the mode
  const W0 = o.W || S.gen.W; let W = W0; for (let d = 1; d <= 3; d++) for (const q of [W0 - d, W0 + d]) if (to - q > gate + 1) if (phase(q) < phase(W) - 0.004) W = q;
  // o.atGate (columns from the mode change to the piece's column 0, 2-4): the piece starts right behind the gate, as its generator
  // flew it, and its presses count from the mode change -- a swing never settles, so one that starts 8 columns on, after a tap or
  // two of the join's own and a second swing portal to set it right, is awkward to fly (Evgeni 2026-12-23: "double swing portal, one
  // after the other, super awkward and hard"); the join's rows between go
  if (o.atGate != null) W = to - Math.round(gate + o.atGate);
  const c0 = to - W, cA = o.atGate != null || /^smooth/.test(type) ? Math.min(c0, S.to - S.gen.W) : c0;   // (cA: where the old piece began: none of it stays; a ground piece that starts a column or two later runs in on the old piece's floor)
  const at = x => run.path.findIndex(p => p.x >= x), t0 = at(c0 * 30), t1 = at(to * 30), pEnd = run.path[t1], dx = (run.path[t0 + 40].x - run.path[t0].x) / 40, secs = (t1 - t0) / TPS;
  const door = doorRows(L.w, to * 30 + 20, pEnd.y); for (let c = 1; c < 12 && (door.floor == null || door.roof == null); c++) { const d = doorRows(L.w, (to + c) * 30 + 15, run.path[at((to + c) * 30)].y); door.floor = door.floor ?? d.floor; door.roof = door.roof ?? d.roof; }
  const inRow = Math.round((run.path[t0].y - 15) / 30);
  const smooth = /^smooth/.test(type), portalC = Math.min(c0, ...L.objs.filter(q => (GD.objInfo(q.id, q) || {}).kind === "mode" && q.x > (c0 - 14) * 30 && q.x < (c0 + 0.5) * 30 && !PORTAL_IDS.has(q.id)).map(q => q.x / 30));
  const GATE = new Set([10, 11, 12, 13, 47, 111, 660, 745, 1331, 1933, 99, 101, 200, 201, 202, 203, 1334, 1859, 1755]), atGate = (id, c) => GATE.has(id) && c > gate - 1.5 && c < Math.min(gate + 1.7, to);   // the mode change's own portals stay, also where the piece's columns begin beside them
  const oldPiece = e => { const c = colOf(e); if (c == null || atGate(typeof e[0] === "string" && e[0] !== "block" ? (M.toObj(e) || {}).id : e[0], c)) return false; if (c >= cA && c < to) return true; if (o.atGate != null && c > gate + 1.2 && c < cA && !(e[0] === "block" && e[2] <= inRow)) return true;   // the piece's own objects before its column 0: the portals that set the band again, the camera pair
    return (PORTAL_IDS.has(e[0]) && c > gate + 1.2 && c < c0) || (CAM.has(e[0]) && S.type && /^smooth/.test(S.type) && c >= c0 - 12 && c < c0); };
  const kept = spec.objects.filter(e => !oldPiece(e)), P0 = HP.pressesOf(L.ev), before = P0.filter(p => p.a < (o.atGate != null ? mt : t0)), after = P0.filter(p => p.a >= t1);
  // the song's half beats as the piece's own clock (seconds from its column 0 at the base speed), so its presses fall on them wherever it starts
  const tC0 = t0 / TPS, zeroT = o.atGate != null ? mt / TPS + 1.533 * 30 / dx / TPS : tC0, beats = (o.bpm || (spec.grid || {}).bpm) ? (() => { const out = [], k0 = Math.ceil((zeroT - g0) / hb); for (let k = k0; g0 + k * hb < t1 / TPS + 0.2; k++) out.push({ t: +((g0 + k * hb - zeroT) * dx * TPS / 30 / (311.58 / 30)).toFixed(4), s: k % 8 === 0 ? 1 : k % 2 === 0 ? 0.7 : 0.35 }); return out; })() : null;
  const seedOf = p => ({ t: p.a / TPS, hold: (p.b - p.a) / TPS }), out = [], beatSec = spec.sync && spec.sync.beat;
  const goalX = ((next ? next.to : to + 60)) * 30, say = o.quiet ? () => {} : console.log;
  say(`s${S.i} ${S.mode} ${S.type} -> ${type} ${tier} ${S.speed}, columns ${c0}-${to} (${secs.toFixed(1)} s), way in row ${inRow} (entry ${S.gen.ent}), way out row ${((pEnd.y - 15) / 30).toFixed(1)} between floor ${door.floor} and roof ${door.roof}`);
  // (an entry far under the piece -- a joined level put it there by hand -- moves the whole piece off its beats: 0 instead)
  for (const seed of o.seeds) {
    const go = Object.assign({ cols: W, seed, tier, entry: S.gen.ent < -3 ? 0 : S.gen.ent, speed, window: false, releaseWin: true }, beats ? { beats, ...(type === "motifwave" ? { bpm: o.bpm || (spec.grid || {}).bpm } : {}) } : {}, spec.swapDesign ? { design: spec.swapDesign } : {},
      smooth && door.floor != null && door.floor * 30 <= pEnd.y - 14 ? { exitFloor: door.floor } : {}, smooth && door.roof != null ? { exitRoof: door.roof } : {}, { exit: Math.round((pEnd.y - 15) / 30) }, o.opts || {});
    const make = () => { let z = null; try { z = quiet(() => SG.make(type, go)); } catch (e) { say(`  seed ${seed}: ${e.message}`); } return z && z.map && z.presses && !z.planDies ? z : null; };
    let z = make(); if (!z) { say(`  seed ${seed}: no piece`); continue; }
    // a piece whose presses all sit the same bit beside the beats (a 3x spider that comes in on the ground: 78 ms) is made again with the beats moved back by it
    if (beats && z.presses.length > 4) { const per = hb * dx * TPS / 30, b0 = beats[0].t * 311.58 / 30, off = z.presses.map(q => { const k = ([].concat(q)[0] - b0) / per; return (k - Math.round(k)) * per; }).sort((a, b) => a - b), mid = off[off.length >> 1];
      if (Math.abs(mid) > 0.2 * per && off.filter(d => Math.abs(d - mid) < 0.08 * per).length >= off.length * 0.4) { go.beats = beats.map(b => Object.assign({}, b, { t: +(b.t - mid / (311.58 / 30)).toFixed(4) })).filter(b => b.t > 0); z = make() || z; } }
    const rows = DT.withOffsets(DT.sampleOf(z.map), z.offsets || {}).filter(Array.isArray).map(e => { const q = e.slice(); q[1] += c0; return q; }), pre = Math.min(0, (portalC - c0) * 30 - 45);
    for (const f of z.free || []) rows.push(...PR.freeCells([f.x < 0 && CAM.has(f.id) ? Object.assign({}, f, { x: Math.min(f.x, pre) }) : f], c0));
    let objs = L.objs.filter(q => { const c = q.x / 30; if (atGate(q.id, c)) return true; return !(c >= cA && c < to) && !(o.atGate != null && c > gate + 1.2 && c < cA && !(q.id === 1 && q.y < run.path[t0].y)) && !(PORTAL_IDS.has(q.id) && c > gate + 1.2 && c < c0) && !(CAM.has(q.id) && c >= c0 - 12 && c < c0 && /^smooth/.test(S.type)); }).concat(rows.map(e => M.toObj(e)));
    const zf = (z.free || []).find(f => f.id === 1913 && f.x < 0), tP = o.atGate != null && zf ? mt - Math.round((zf.x + 45) / dx) : t0, mine = z.presses.map(q => { const a = [].concat(q); return { a: tP + Math.round(a[0] * 30 / dx), b: tP + (a.length > 1 ? Math.max(Math.round(a[1] * 30 / dx), Math.round(a[0] * 30 / dx) + 1) : Math.round(a[0] * 30 / dx) + 2) }; });
    const offB = mine.map(p => { const k = (p.a / TPS - g0) / hb; return (k - Math.round(k)) * hb; }), onBeat = offB.filter(d => Math.abs(d) < 0.045).length / (offB.length || 1);
    let w = GD.makeWorld(objs, L.header); const seeds = before.concat(mine, after).map(seedOf), first = GD.run(w, SS.seedEvents(seeds)), dieC = first.dead ? first.path[first.path.length - 1].x / 30 : null;
    const r = first.dead || !first.done ? quiet(() => SS.solveSeeded(w, seeds, { maxRepairs: o.maxRepairs ?? 4, repairMs: o.repairMs ?? 6000, through: res => res.path[res.path.length - 1].x >= goalX })) : { ok: true, events: SS.seedEvents(seeds), repairs: 0 };
    if (r.ok) { const p = GD.run(w, r.events).path, add = JS.seal(objs, p, c0 - 12, c0 + 6).concat(JS.seal(objs, p, to - 8, to + 14)); if (add.length) { const o2 = objs.concat(add.map(e => M.toObj(e))), w2 = GD.makeWorld(o2, L.header), g = GD.run(w2, r.events), e2 = g.path[g.path.length - 1]; if (g.done || e2.x >= goalX) { objs = o2; w = w2; rows.push(...add); } } }
    const sc = score(z, secs) + onBeat; say(`  seed ${seed}: ${z.presses.length} presses, ${(z.isles || []).length ? z.isles.length + " structures, " : ""}score ${sc.toFixed(2)}, ${Math.round(100 * onBeat)}% on half beats (${offB.slice(0, 6).map(d => Math.round(d * 1000)).join(" ")} ms), ${dieC == null ? "the rest of the route holds" : `dies at column ${dieC.toFixed(1)}`}${r.repairs ? `, ${r.repairs} repair(s)` : ""} ${r.ok ? "ok" : "NO"}`);
    if (!r.ok && o.fails) o.fails.push({ seed, objs, w, events: r.events, c0, to });
    if (r.ok) out.push({ seed, z, rows, objs, w, events: r.events, repairs: r.repairs, score: sc - 0.25 * r.repairs - 0.4 * jitter(r.events, t0, t1), S, c0, to, type, tier, go, kept });
    if (o.enough && out.length >= o.enough) break; }
  return out.sort((a, b) => b.score - a.score); }
// the winner's whole route (every part after it), then the spec with the piece in it
function finish(L, q, o = {}) { const res = GD.run(q.w, q.events); let ev = q.events;
  if (!res.done) { const r = SS.solveSeeded(q.w, HP.pressesOf(ev).map(p => ({ t: p.a / TPS, hold: (p.b - p.a) / TPS })), { verbose: !o.quiet, maxRepairs: 30, repairMs: 20000 }); if (!r.ok) return null; ev = r.events; }
  const spec = L.spec, { S } = q; spec.objects = q.kept.concat(q.rows); spec.seedPresses = HP.pressesOf(ev).map(p => ({ t: +(p.a / TPS).toFixed(6), hold: +((p.b - p.a) / TPS).toFixed(6) }));
  if (q.z.colours) spec.channels = Object.assign({}, spec.channels || {}, q.z.colours);
  Object.assign(S, { type: q.type, tier: q.tier, seed: q.seed, swapped: Object.assign({}, q.go, { seed: q.seed }) }); return { spec, events: ev }; }
module.exports = { load, swap, finish, doorRows, score };
if (require.main === module) { const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, sf = a[0]; if (!sf || arg("--sec") == null) { console.log("node tools/swapsection.js <spec.json> --sec N --type T [--opts json] [--seeds 1-12] [--write]"); process.exit(1); }
  const L = load(sf, arg("--route")); if (!L.run.done) { console.log("the level's own route does not clear: fix that first (" + L.run.why + ")"); process.exit(1); }
  const [s0, s1] = (arg("--seeds") || "1-8").split("-").map(Number), seeds = Array.from({ length: (s1 || s0) - s0 + 1 }, (_, i) => s0 + i);
  const fails = [], got = swap(L, { fails, atGate: arg("--atgate") ? +arg("--atgate") : null, W: arg("--W") ? +arg("--W") : null, to: arg("--to") ? +arg("--to") : null, sec: +arg("--sec"), type: arg("--type"), tier: arg("--tier"), opts: JSON.parse(arg("--opts") || "{}"), seeds, bpm: arg("--bpm") ? +arg("--bpm") : null, beats: !!arg("--bpm"), maxRepairs: arg("--repairs") ? +arg("--repairs") : undefined });
  if (!got.length && arg("--pic") && fails.length) { const PP = require("./playpic.js"); PP.save(PP.picture(fails.slice(0, 3).map(q => ({ objs: q.objs, header: L.header, w: q.w, events: q.events, a: q.c0 - 14, b: q.to + 14 })), 12), arg("--pic")); }
  if (!got.length) { console.log("no seed fits"); process.exitCode = 1; return; } console.log("best:", got.slice(0, 3).map(q => `seed ${q.seed} (${q.score.toFixed(2)})`).join(", "));
  const hand = sf.replace(/\.json$/, ".hand.json"); if (fs.existsSync(hand)) { const H = JSON.parse(fs.readFileSync(hand, "utf8")), { c0, to } = got[0], n = (H.edits || H).filter(e => JSON.stringify(e.add || []).length && [...(e.add || []), ...(e.del || [])].some(q => q[1] >= c0 && q[1] < to)); if (n.length) console.log(`   ${n.length} hand edit(s) stood in these columns and go with the old piece: ` + n.map(e => e.why || "").join("; ").slice(0, 300)); }
  if (arg("--pic")) { const PP = require("./playpic.js"); PP.save(PP.picture(got.slice(0, +(arg("--top") || 3)).map(q => ({ objs: q.objs, header: L.header, w: q.w, events: q.events, a: q.c0 - 14, b: q.to + 14 })), 12), arg("--pic")); }
  if (a.includes("--write")) { let r = null; for (const q of got.slice(0, 3)) { r = finish(L, q); if (r) { console.log(`seed ${q.seed} in the spec`); break; } } if (!r) { console.log("the rest of the level does not clear after any of them"); process.exit(1); }
    fs.writeFileSync(sf, JSON.stringify(r.spec)); if (arg("--route")) fs.writeFileSync(arg("--route"), JSON.stringify({ events: r.events })); } }
