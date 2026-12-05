// Scene: 3D-style gameplay on a table (tools/depth3d.js, DEPTH3D.md). spec.depth = { stations: [{ t: [t0, t1], path: [[t, u, v],
// ...], table?: {Lu, Lv, x, y}, pan?: 0..0.3, cube?: {top, front, side, eye} }] }. Each station is checked by the recipe's rules
// first (a FAIL stops the build) and then drawn: a fixed iso view of a table, the marked path, the drawn cube, a stand-in for
// every real object. Camera / player triggers show only in GD; the viewer draws the locks and moves.
"use strict";
const FX = require("../effects.js"), D3 = require("../depth3d.js");
module.exports = function ({ spec, xOfT, header, objects, GD }) {
  const TPS = 240, path = [];
  for (let i = 0; i <= 60 * TPS; i++) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, share: true, group0: 4101, ch0: 500 }), out = [];
  const tOfX = x => { let lo = -1, hi = 120; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (xOfT(m) < x) lo = m; else hi = m; } return (lo + hi) / 2; };
  // when the cube is in the air (for its roll): the saved route of the last build, replayed on this level; else a guess
  // around each spike and pad (a rebuild with --look after the first make uses the real route)
  // a route that holds the button through jumps (the solver's fewest presses: one press held over the whole table) bounces
  // all the time; a player taps, so its roll would be wrong -- then the guess below (a tap at each spike and pad) is used
  const longHold = ev => { for (let i = 0; i + 1 < ev.length; i++) if (ev[i].type === "press" && ev[i + 1].type === "release" && ev[i + 1].tick - ev[i].tick > 120) return true; return false; };
  let air = null, yOf = null;   // yOf: the plan's height at a level second (depth3d fires its height locks by it)
  try {
    const fs = require("fs"), path2 = require("path"), out2 = path2.join(__dirname, "..", "..", "levels", spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".gdlvl");
    if (fs.existsSync(out2)) { const sol = require("../solutions.js").get(require("../io.js").readGdlvl(out2).levelStr, true);
      if (sol && sol.events && sol.events.length) { const r = GD.run(GD.makeWorld(objects, header), sol.events), P = r.path;
        // heights for the locks even from a held route (its ground is the same); the roll only from a tapped one
        yOf = t => (P[Math.max(0, Math.min(P.length - 1, Math.round(t * 240)))] || {}).y;
        if (sol.ok && !longHold(sol.events)) air = D3.airOf(P); } }
  } catch (e) { console.log("   depth3d: no saved route for the roll (" + e.message + ")"); }
  if (!air) { air = [];
    for (const o of objects) { const k = o.id === 8 ? "spike" : o.id === 35 ? "pad" : null; if (!k) continue; const t = tOfX(o.x); air.push(k === "pad" ? [t, t + 0.6] : [t - 0.21, t + 0.21]); } }
  console.log(`   depth3d: ${air.length} air spans for the roll`);
  // stations one after another within JOIN_GAP seconds are joined (DEPTH3D.md "Transitions"): the next one takes over at the
  // first one's end, its table placed so its cube starts on the very spot the first one's cube ends
  const JOIN_GAP = 3, sts = spec.depth.stations.map(s => Object.assign({}, s)), built = [];
  for (let i = 0; i < sts.length; i++) {
    const s = sts[i], prev = built[i - 1];
    if (prev && s.join !== false && s.t[0] - prev.st.t[1] <= JOIN_GAP) {
      s.tL = prev.st.t[1]; prev.o.joinOut = true; s.joinIn = true;
      const probe = D3.station(Object.assign({ xOfT, tOfX, objects, air }, s, { table: Object.assign({}, s.table, { x: 0, y: 0 }) }));
      const want = prev.st.screen(prev.st.t[1]), got = probe.S(...probe.at(s.tL));
      s.table = Object.assign({}, s.table, { x: want[0] - got[0], y: want[1] - got[1] });
      s.inVel = D3.tableVel(prev.st, prev.st.t[1]);
    }
    built.push({ st: D3.station(Object.assign({ xOfT, tOfX, objects, air, yOf }, s)), o: s });
  }
  // the depth part covers the level to its end when its last station ends near it (nothing of the 2D level after it either)
  const xEnd = objects.reduce((m, o) => Math.max(m, o.x), 0), tEnd = tOfX(xEnd + 300), last = built[built.length - 1];
  if (tEnd - last.st.t[1] < 3) last.o.coverUntil = tEnd + 1;
  for (let i = 0; i < built.length - 1; i++) if (built[i].o.joinOut) built[i].o.coverUntil = built[i].st.t[1] + 0.6;
  // the start: GD's camera is not settled before ~0.8 s (and is parked at x 15 on the first attempt), so the cover before the
  // first lock sits IN the level, wide enough for both starts, in small tiles (GD culls an object by its centre)
  const spans = [], first = built[0].st, xFirst = xOfT(first.tL);
  if (first.tL < 4) {
    const gW = ctx.group();
    // v5 (Evgeni on v4: "there is still initial screen. cant we just black everything or something and start from our
    // gameplay"): the start is black, GD's ground / middle ground / attempt text are switched off at load, and the table
    // fades in out of the black
    for (const q of D3.tiles(-420, xFirst + 760, -240, 480, ctx.channel([0, 0, 0]), "T2", -31, [gW])) out.push(q);
    out.push(FX.T.hideGameUI(-2), FX.T.hidePlayer(-2), FX.T.trailOff(-2), FX.T.alpha(xOfT(first.tL), gW, 0, 0.6));
    spans.push([0, first.tL + 0.5]);
  }
  for (const { st, o } of built) {
    const notes = D3.check(st);
    for (const n of notes) console.log(`   depth3d ${o.t.join("-")} s: ${n.level} ${n.what}`);
    if (notes.some(n => n.level === "FAIL") && !spec.depth.force) throw new Error(`depth3d: station ${o.t.join("-")} s breaks the recipe (DEPTH3D.md)`);
    for (const q of D3.build(st, ctx, o)) out.push(q);
    spans.push([st.tL + (o.joinIn ? 0 : 0.4), o.joinOut ? st.t[1] + 0.3 : o.coverUntil != null ? o.coverUntil : st.t[1] + 0.1]);
  }
  // rule 8: from the first station's start to the last one's end, no moment without a cover
  const from = first.tL < 4 ? 0 : first.tL + 0.4, gaps = D3.coverGaps(spans, from, last.o.coverUntil != null ? last.o.coverUntil : last.st.t[1]);
  for (const [a, b] of gaps) console.log(`   depth3d: FAIL rule 8: ${a.toFixed(2)}-${b.toFixed(2)} s the 2D level shows (no cover)`);
  if (gaps.length && !spec.depth.force) throw new Error("depth3d: the 2D level shows between stations (rule 8, DEPTH3D.md)");
  for (const o of ctx.prelude()) out.push(o);
  // GD's own ground and its line are drawn over our cover (Evgeni on v3: "the ground of the real gameplay still seen"): the
  // ground, its second layer and the line take the room's colour from the first tick
  const room = [28, 22, 34];
  return { objects: out, header: require("../decorate.js").setHeaderColours(ctx.header(header), { ground: room, ground2: room, line: room }) };
};
