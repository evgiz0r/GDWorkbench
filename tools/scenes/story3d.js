// Scene: the 3D story level (GDLM 90, tools/story3d.js; DEPTH3D.md "The story level"): part 1 the depth tables
// (tools/scenes/depth.js, spec.depth), part 2 the ship in the TV (tools/tvscene.js, spec.tv), each with its own groups and
// colour channels; part 3 the room (tools/roomscene.js, spec.room).
"use strict";
const FX = require("../effects.js"), TV = require("../tvscene.js"), T = FX.T;
module.exports = function (args) {
  const r = require("./depth.js")(args), out = r.objects.slice();
  let header = r.header; const partObjs = [];
  // the player's height over time on the last build's saved route (the TV's homing plane, the room's drawn ball), if any
  // (built after the TV part: its triggers -- the planes' moves, the slow motion over the hit (time warp 1935) -- move every later press, so the route only
  // replays right with those triggers in -- without them the room's ball checks read another path, 2026-11-30)
  let yAtRoute = null, camAtRoute = null; const routeY = extra => {
  try { const fs = require("fs"), p2 = require("path"), f = p2.join(__dirname, "..", "..", "levels", args.spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".gdlvl");
    if (fs.existsSync(f)) { const sol = require("../solutions.js").get(require("../io.js").readGdlvl(f).levelStr, true);
      if (sol && sol.ok) { const P = args.GD.run(args.GD.makeWorld(args.objects.concat(extra || []), args.header), sol.events).path;
        { const e = P[P.length - 1]; console.log(`   story3d: the saved route replays to ${(args.GD.progressX ? args.GD.progressX(e) : e.x).toFixed(0)} (${e.done ? "clears" : e.dead ? "dies" : "ends"})`); }
        // by x, not tick: the hit's slow motion (time warp) puts ticks off level time after it
        const at = t => { const x = args.xOfT(t); let lo = 0, hi = P.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (P[m].x < x) lo = m + 1; else hi = m; } return lo; };
        yAtRoute = t => P[at(t)].y;
        // GD's camera height (the view's bottom) over the route, for the room's hand-over (ballroom o.camAt, round 21)
        try { const cam = require("../../lib/camera.js").track(P, { look: true, GD: args.GD }); camAtRoute = t => cam[at(t)]; } catch (e) {} } } } catch (e) { console.log("   story3d: no saved route (" + e.message + ")"); } };
  if (args.spec.tv) {
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: args.xOfT(i / TPS), y: 15 });
    const ctx = FX.context({ path, share: true, group0: 7001, ch0: 812 });
    // the player's height over time on the last build's saved route (the homing plane is drawn there), if there is one
    let yAt = null;
    try { const fs = require("fs"), p2 = require("path"), f = p2.join(__dirname, "..", "..", "levels", args.spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".gdlvl");
      if (fs.existsSync(f)) { const sol = require("../solutions.js").get(require("../io.js").readGdlvl(f).levelStr, true);
        if (sol && sol.ok) { const P = args.GD.run(args.GD.makeWorld(args.objects, args.header), sol.events).path; yAt = t => (P[Math.min(P.length - 1, Math.round(t * 240))] || P[P.length - 1]).y; } } } catch (e) { console.log("   tvscene: no saved route (" + e.message + ")"); }
    const t = TV.build(ctx, Object.assign({ xOfT: args.xOfT, objects: args.objects, yAt, grid: args.spec.grid }, args.spec.tv));
    for (const n of t.notes) console.log(`   tvscene: ${n.level} ${n.what}`);
    if (t.notes.some(n => n.level === "FAIL") && !args.spec.tv.force) throw new Error("tvscene: " + t.notes.filter(n => n.level === "FAIL").map(n => n.what).join("; "));
    out.push(...t.objects, ...ctx.prelude()); header = ctx.header(header); partObjs.push(["tv", t.objects]);
  }
  { const GI = id => { try { return args.GD.objInfo(id).kind; } catch (e) { return null; } }; routeY(out.filter(q => GI(q.id) === "trigger")); }
  let roomModel = null;
  if (args.spec.room) {
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: args.xOfT(i / TPS), y: 15 });
    const ctx = FX.context({ path, share: true, group0: 8001, ch0: args.spec.room.ch0 || 100 });
    // the room in 3D (tools/ballroom.js; the side-on tools/roomscene.js before 2026-11-30)
    const r3 = require("../ballroom.js").build(ctx, Object.assign({ xOfT: args.xOfT, objects: args.objects, yAt: yAtRoute, camAt: camAtRoute, zoomCentre: args.spec.zoomCentre !== false }, args.spec.room));
    for (const n of r3.notes) console.log(`   ballroom: ${n.level} ${n.what}`);
    if (r3.notes.some(n => n.level === "FAIL") && !args.spec.room.force) throw new Error("ballroom: " + r3.notes.filter(n => n.level === "FAIL").map(n => n.what).join("; "));
    out.push(...r3.objects, ...ctx.prelude()); header = ctx.header(header); partObjs.push(["room", r3.objects]); roomModel = r3.model;
  }
  // the world inside the computer (round 12, tools/insidepc.js): after the genie's white cut
  if (args.spec.inside) {
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: args.xOfT(i / TPS), y: 15 });
    const ctx = FX.context({ path, share: true, group0: 8800, ch0: args.spec.inside.ch0 || 420 });
    const r4 = require("../insidepc.js").build(ctx, Object.assign({ xOfT: args.xOfT, objects: args.objects }, args.spec.grid || {}, args.spec.inside));
    for (const n of r4.notes) console.log(`   insidepc: ${n.level} ${n.what}`);
    out.push(...r4.objects, ...ctx.prelude()); header = ctx.header(header); partObjs.push(["inside", r4.objects]);
  }
  if (args.spec.monitor) {
    if (roomModel && roomModel.ending) args.spec.monitor = Object.assign({}, args.spec.monitor, { window: roomModel.ending });
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: args.xOfT(i / TPS), y: 15 });
    const ctx = FX.context({ path, share: true, group0: 8601, ch0: args.spec.monitor.ch0 || 330 });
    const m = require("../monitorscene.js").build(ctx, Object.assign({ xOfT: args.xOfT, objects: args.objects }, args.spec.monitor));
    for (const n of m.notes) console.log(`   monitor: ${n.level} ${n.what}`);
    if (m.notes.some(n => n.level === "FAIL") && !args.spec.monitor.force) throw new Error("monitor: " + m.notes.filter(n => n.level === "FAIL").map(n => n.what).join("; "));
    out.push(...m.objects, ...ctx.prelude()); header = ctx.header(header); partObjs.push(["monitor", m.objects]);
  }
  // THE COINS' machinery (tools/story3d.js COINS; tools/coinkit.js): coin 1's real coin hidden (its 3D coin is on the table,
  // tools/depth3d.js), coin 2's switched off until the three parachutes in the desert are caught IN ORDER (a collision chain:
  // catching parachute k switches on the listener of k + 1; the third switches the coin on, and its drawing flies out of the
  // room's TV, tools/ballroom.js tvCoin). Each parachute drifts down into its spot, a small shiny coin hanging under it; caught
  // (the ship touches its box), it pops up and fades whether or not the chain holds.
  if (args.spec.coins) {
    const CO = args.spec.coins, K = require("../scenekit.js"), CK = require("../coinkit.js"), D3 = require("../depth3d.js"), X = args.xOfT;
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: X(i / TPS), y: 15 });
    const ctx = FX.context({ path, share: true, group0: 9300, ch0: CO.ch0 || 360 }), co = [], add = a => { for (const q of [].concat(a)) co.push(q); };
    const C = (rgb, op) => ctx.channel(rgb, op || {});
    ctx.hideAtStart(CO.c1.g); ctx.offAtStart(CO.c2.g);
    const red = C([226, 64, 64]), white = C([246, 244, 238]), cord = C([90, 80, 70]);
    const sp = (q, g) => { q.props["62"] = "1"; q.props["57"] = String(g); delete q.props["36"]; return q; };
    const coll = (x, id, g) => K.trig(1815, x, { 138: "1", 95: String(id), 51: String(g), 56: "1" });
    const L = CO.chutes.map((c, k) => k ? ctx.offAtStart(ctx.group()) : 0);
    CO.chutes.forEach(([tc, y], k) => {
      const x = X(tc) + 30, gP = ctx.group(), gA = ctx.group(), id = 90 + k, y0 = y + CO.fall * CO.lead / (CO.lead + 1), cy = y0 + 34;
      // the canopy: a half dome in 6 slices, red and white, its cords, and a shiny coin hanging under it
      for (let i = 0; i < 6; i++) { const a0 = Math.PI * i / 6, a1 = Math.PI * (i + 1) / 6;
        add(D3.poly([[x, cy - 6], [x + 30 * Math.cos(a0), cy + 20 * Math.sin(a0)], [x + 30 * Math.cos(a1), cy + 20 * Math.sin(a1)]], i % 2 ? white : red, "T2", 26, [gP, gA])); }
      for (const dx of [-28, 0, 28]) { const a = [x + dx, cy], b = [x, y0 + 9], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        add(K.obj(211, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { ch: cord, z: "T2", zo: 25, sx: d / 30, sy: 1.4 / 30, rot: -Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, groups: [gP, gA] })); }
      const A = CK.art({ ctx, x, y: y0, r: 9, C, groups: [gP], z: "T2", zo: 27, xOfT: X, t0: tc - CO.lead - 0.5, t1: tc + 0.6 }); add(A.objects);
      add(K.obj(1816, x, y0, { sx: 54 / 30, sy: 60 / 30, groups: [gP], props: { 80: String(id) } }));
      add(T.move(X(tc - CO.lead), gP, 0, -CO.fall, CO.lead + 1, 0));
      // caught: the canopy pops up and fades, its coin gets the "collected" burst (tools/coinkit.js)
      const gS = ctx.group(); add(coll(X(tc - CO.lead) - 30, id, gS));
      add([sp(T.move(0, gA, 0, 36, 0.35, 2), gS), sp(T.alpha(0, gA, 0, 0.35), gS)]);
      add(CK.anim(ctx, gS, { fx: A.fx }));
      // the chain: this parachute's listener is on (k = 0) or switched on by the one before; caught in turn, it switches on
      // the next one's, the last one the coin
      const gQ = ctx.group(), lis = coll(X(tc) - 0.7 * 311.58, id, gQ); if (L[k]) lis.props[57] = String(L[k]); add(lis);
      add(sp(K.toggle(0, k + 1 < L.length ? L[k + 1] : CO.c2.g, true), gQ));
    });
    out.push(...co, ...ctx.prelude()); header = ctx.header(header); partObjs.push(["coins", co]);
  }
  // the parts' colour channels must not overlap (2026-11-30: the table dressing pushed part 1's channels into the TV's 760+
  // and table 2 came out pink): every part's channels by its objects, a throw on a shared one
  const chs = objs => new Set(objs.flatMap(q => [q.props && q.props[21], q.props && q.props[22]]).filter(c => c && +c >= 1 && +c < 1000).map(Number));
  // and none may reach the signature's 973-999 (round 21: the TV part ran from 812 to 989, so some of its colours were the
  // sign's and the sign took some of the TV's -- effects.js warned, nothing threw)
  const parts = [["tables", chs(r.objects)], ...partObjs.map(([n, o]) => [n, chs(o)]), ["signature", new Set(Array.from({ length: 27 }, (_, k) => 973 + k))]];
  console.log("   story3d: colour channels " + parts.map(([n, c]) => n + " " + Math.min(...c) + "-" + Math.max(...c) + " (" + c.size + ")").join(", "));
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const both = [...parts[i][1]].filter(c => parts[j][1].has(c));
    if (both.length) throw new Error(`story3d: colour channels ${both.slice(0, 5).join(", ")} used by both ${parts[i][0]} and ${parts[j][0]}: move a part's ch0 (${parts.map(([n, c]) => n + " " + Math.min(...c) + "-" + Math.max(...c) + " (" + c.size + ")").join(", ")})`); }
  return { objects: out, header };
};
