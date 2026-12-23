// node tools/portalpass.js <level.gdlvl> [...] [--route r.json] [--json out.json] [--fix [--out f]]
// PORTALS YOU CAN FLY PAST (Evgeni 2026-11-28 on GDLM 78's wave: "wave portal skips. 2 ways, either the path is blocked, or
// make somehow the bound through the whole corridor, scaling or duplicating"): a portal the route takes that a player can
// get past without taking it -- a secret way that skips the mode / gravity / speed change. tools/skips.js only says whether
// the SAVED route touched each portal; this says whether a nearby route could miss it.
// Per portal the route takes (and that changes something): the route's inputs in the second before it dropped, moved (12-48
// ticks) or the button held / let go for good from a tick there; PASS when one of them lives 2 blocks past the portal
// without the sim firing it (and doesn't die in the sky after), nor a copy of it in the same column (the way it got by is printed). ~10-20 s a level.
// --fix: stretch each PASS portal over its corridor (between the nearest block / slope / hazard below and above: one portal,
// scale y; was a stack of copies, which looked bad), or in ball / spider guard spikes; the generators do the same as they build
// (tools/sectiongen.js gateFill). gencheck flag "pass". Exported: passOf(objects, header, events) -> [{x, y, block, t, kind,
// name, mode, how, passY, portal}], fixGate(objects, header, events) -> {objects, added, rows}.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const PORTAL = ["mode", "gravity", "speed", "size", "dual"];
const FLY = { ship: 1, wave: 1, ufo: 1, swing: 1 };

// the open span [lo, hi] around y at the columns [x0, x1]: the nearest blocker below and above
function corridor(w, x0, x1, y, skip) {
  let lo = 0, hi = Infinity;   // the ground (y 0) is the floor when nothing else is
  for (const b of w.items) {
    if (b === skip || !(b.kind === "solid" || b.kind === "slope" || b.kind === "hazard")) continue;
    if (b.x1 < x0 - 15 || b.x0 > x1 + 15) continue;
    if (b.y1 <= y && b.y1 > lo) lo = b.y1;
    if (b.y0 >= y && b.y0 < hi) hi = b.y0;
  }
  return [lo, hi];
}

function passOf(objects, header, events, o = {}) {
  const w = GD.makeWorld(objects, header), ev0 = (events || []).filter(e => typeof e === "object").slice().sort((a, b) => a.tick - b.tick);
  const base = GD.run(w, ev0), P = base.path, end = P[P.length - 1].x, out = [];
  const used = new Set(); for (const p of P) for (const i of p.used || []) used.add(i);
  const Y = q => { const v = GD.worldXY ? GD.worldXY(q) : null; return Array.isArray(v) ? v[1] : v && isFinite(v.y) ? v.y : q.y; };
  const tickAt = x => { let k = 0; while (k < P.length - 1 && P[k].x < x) k++; return k; };
  for (const b of w.items) {
    if (!PORTAL.includes(b.kind) || b.x0 > end || !used.has(b.i)) continue;   // a portal the route never took: tools/skips.js
    const kb = tickAt(b.x0 - 20), before = P[kb], d = b.d; if (o.at && !o.at(kb)) continue;   // o.at(tick): only the portals it says yes to
    // a portal that changes nothing for the player coming to it (already that mode / gravity / speed / size): passing it is harmless
    const noop = b.kind === "mode" ? d.mode === before.mode : b.kind === "gravity" ? d.grav === before.grav : b.kind === "speed" ? d.speed === before.sp : b.kind === "size" ? !!d.mini === !!before.mini : false;
    if (noop) continue;
    // try to miss it: the inputs of the last WIN ticks before it dropped, moved, or the button held / let go for good from
    // a tick in that stretch; a miss = alive 2 blocks past the portal without the sim firing it
    const k0 = Math.max(0, kb - (o.win || 240)), kx = tickAt(b.x1 + 60), tries = [];
    const near = ev0.map((e, j) => j).filter(j => ev0[j].tick >= k0 && ev0[j].tick <= kb);
    for (const j of near) { tries.push(["drop " + ev0[j].type + " " + (ev0[j].tick / 240).toFixed(2) + "s", ev0.filter((_, q) => q !== j)]);
      for (const dt of [-48, -24, -12, 12, 24, 48]) tries.push([ev0[j].type + " " + (dt > 0 ? "+" : "") + dt + " ticks", ev0.map((e, q) => q === j ? Object.assign({}, e, { tick: Math.max(0, e.tick + dt) }) : e).sort((a, b) => a.tick - b.tick)]); }
    // JUMPS OVER / UNDER IT (Evgeni 2026-11-30, Tower v9: "we miss some portals sometimes ( they are not always fully on the
    // ground ), and sometimes we skip them"): an extra tap 0.05-0.6 s before it -- a jump over a portal that stops short of
    // the roof, or a fall under one that stops short of the floor
    for (const dt of [12, 30, 48, 72, 96, 144]) { const t = kb - dt; if (t < 0) continue;
      tries.push(["extra tap " + (t / 240).toFixed(2) + "s", ev0.concat([{ type: "press", tick: t }, { type: "release", tick: t + 6 }]).sort((a, b) => a.tick - b.tick)]);
      tries.push(["held jump from " + (t / 240).toFixed(2) + "s", ev0.filter(e => e.tick < t).concat([{ type: "press", tick: t }, { type: "release", tick: t + 40 }], ev0.filter(e => e.tick > t + 40)).sort((a, b) => a.tick - b.tick)]); }
    for (let k = k0; k <= kb; k += 24) for (const hold of [true, false]) {
      const keep = ev0.filter(e => e.tick < k), was = keep.length && keep[keep.length - 1].type === "press";
      const tail = hold ? (was ? [] : [{ type: "press", tick: k }]) : (was ? [{ type: "release", tick: k }] : []);
      tries.push([(hold ? "hold" : "let go") + " from " + (k / 240).toFixed(2) + "s", keep.concat(tail)]); }
    // its twins: copies of the same portal in the same column (a gate of them) -- taking any one is taking it
    const twins = new Set(w.items.filter(c => c.o.id === b.o.id && Math.abs(c.o.x - b.o.x) < 30).map(c => c.i));
    let hit = null; const qk = Math.max(0, Math.min(k0, tickAt(b.x0), kx));   // the first tick read below
    for (const [how, e2] of tries) { const r = GD.run(w, e2, { from: qk, until: kx }), q = { at: t => r.path[t - qk] };   // no further than past the portal
      if (r.end.tick < kx) continue;   // dead before it got past
      let took = false; for (let t = k0; t <= kx && !took; t++) if ((q.at(t).used || []).some(i => twins.has(i))) took = true;
      if (took) continue;
      // falling into the sky is no way past (the lattice's upside-down stretch, 2026-11-28: a missed underside lets the cube
      // fall up past the gate's top copy, alive 2 blocks on, then dead in the sky): GD kills it too ("you cant just fly to the sky")
      const all = GD.run(w, e2, { verdict: true }); if (all.dead && all.why === "sky") continue;
      hit = { how, y: Math.round(Y(q.at(tickAt(b.x0)) || q.at(kx))) }; break; }
    if (hit) out.push({ i: b.i, id: b.o.id, x: b.o.x, y: b.o.y, block: +(b.o.x / 30).toFixed(1), t: +(kb / 240).toFixed(2), kind: b.kind, name: d.name,
      mode: before.mode, how: hit.how, passY: hit.y, portal: [Math.round(b.y0), Math.round(b.y1)] });
  }
  const seen = new Set(); return out.filter(r => { const k = r.id + "@" + Math.round(r.x / 30); if (seen.has(k)) return false; seen.add(k); return true; });
}

// stretch each PASS portal over its corridor (one portal, scale y), keeping its keys;
// in a ball / spider stretch spikes on the surfaces in its column instead
function fixGate(objects, header, events, o = {}) {
  const rows = passOf(objects, header, events, o), add = [], w = GD.makeWorld(objects, header), stretched = new Map();
  for (const r of rows) {
    const b = w.items.find(q => q.i === r.i); [r.lo, r.hi] = corridor(w, b.x0, b.x1, r.passY, b);
    if (!isFinite(r.hi)) r.hi = Math.max(r.passY, b.y1) + 60;
    const src = objects.find(q => q.id === r.id && q.x === r.x && q.y === r.y); if (!src) continue;
    // BALL / SPIDER: no floor-to-roof gate (Evgeni 2026-11-28: "in these dual gravity modes 'skipping' or trying to skip is
    // common. we should block it, but forcing on the whole corridor is bit ugly"): the portal stays one portal and the
    // surfaces in its column get a spike (on the floor, hanging from the roof), each kept only if the route still clears
    if (r.mode === "ball" || r.mode === "spider") {
      for (const [yy, rot] of [[r.lo + 15, 0], [isFinite(r.hi) && r.hi - 15 > r.lo + 45 ? r.hi - 15 : null, 180]]) { if (yy == null || Math.abs(yy - src.y) < 45) continue;
        const sp = { id: 8, x: src.x, y: yy, rot, flipX: false, flipY: false, props: {} }, trial = objects.concat(add, [sp]), run = GD.run(GD.makeWorld(trial, header), events);
        if (run.done && !run.dead) { add.push(sp); r.guards = (r.guards || 0) + 1; } }
      continue; }
    // ONE portal stretched over the corridor (Evgeni 2026-11-28 on a stack of copies: "will need to worry about visuals of
    // such portal chain"): centred on [lo, hi], scale y so its sprite (90 tall) spans it and its 75-tall box covers all
    // but ~1/12 at each end (the player's 30-tall box still meets it there). Was: copies 60 apart
    const span = r.hi - r.lo; if (span <= 90) continue;
    const big = Object.assign({}, src, { y: +((r.lo + r.hi) / 2).toFixed(2), props: Object.assign({}, src.props || {}, { "129": String(+(span / 85).toFixed(3)) }) });
    stretched.set(src, big); r.stretched = +(span / 85).toFixed(2);
  }
  return { objects: objects.map(q => stretched.get(q) || q).concat(add), added: add.length + stretched.size, rows };
}
module.exports = { passOf, fixGate, corridor };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const files = a.filter(x => /\.gdlvl$/.test(x)); if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const all = {};
  for (const f of files) {
    const L = readGdlvl(f), rf = opt("--route");
    let ev = rf ? (j => Array.isArray(j) ? j : j.events)(JSON.parse(fs.readFileSync(rf, "utf8"))) : require("./autoclose.js").routeOf(f, L.levelStr);
    if (!ev || !ev.length) try { ev = require("./portalskip.js").routeFor(GD, f, L); } catch (e) {}   // the planned route, the viewer's
    if (!ev) { console.log(f + ": no saved route"); continue; }
    if (a.includes("--fix")) { const { writeGdlvl } = require("./io.js"), fx = fixGate(L.level.objects, L.level.header, ev); L.level.objects = fx.objects;
      writeGdlvl(opt("--out") || f, L.rec, L.level); console.log(`${path.basename(f)}: ${fx.rows.length} gates stretched over their corridor (${fx.added} portals stretched or guard spikes) -> ${opt("--out") || f}`); continue; }
    const r = passOf(L.level.objects, L.level.header, ev); all[f] = r;
    console.log(`${path.basename(f)}: ${r.length} portal${r.length === 1 ? "" : "s"} you can pass by`);
    for (const p of r) console.log(`  PASS ${p.name} at block ${p.block} (${p.t}s, ${p.mode}): ${p.how} passes it at y ${p.passY} (portal ${p.portal[0]}-${p.portal[1]})`);
  }
  if (opt("--json")) fs.writeFileSync(opt("--json"), JSON.stringify(all, null, 1));
}
