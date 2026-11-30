// Scene: the 3D story level (GDLM 90, tools/story3d.js; DEPTH3D.md "The story level"): part 1 the depth tables
// (tools/scenes/depth.js, spec.depth), part 2 the ship in the TV (tools/tvscene.js, spec.tv), each with its own groups and
// colour channels; part 3 the room (tools/roomscene.js, spec.room).
"use strict";
const FX = require("../effects.js"), TV = require("../tvscene.js");
module.exports = function (args) {
  const r = require("./depth.js")(args), out = r.objects.slice();
  let header = r.header; const partObjs = [];
  if (args.spec.tv) {
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: args.xOfT(i / TPS), y: 15 });
    const ctx = FX.context({ path, group0: 7001, ch0: 800 });
    // the player's height over time on the last build's saved route (the homing plane is drawn there), if there is one
    let yAt = null;
    try { const fs = require("fs"), p2 = require("path"), f = p2.join(__dirname, "..", "..", "levels", args.spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".gdlvl");
      if (fs.existsSync(f)) { const sol = require("../solutions.js").get(require("../io.js").readGdlvl(f).levelStr, true);
        if (sol && sol.ok) { const P = args.GD.run(args.GD.makeWorld(args.objects, args.header), sol.events).path; yAt = t => (P[Math.min(P.length - 1, Math.round(t * 240))] || P[P.length - 1]).y; } } } catch (e) { console.log("   tvscene: no saved route (" + e.message + ")"); }
    const t = TV.build(ctx, Object.assign({ xOfT: args.xOfT, objects: args.objects, yAt }, args.spec.tv));
    for (const n of t.notes) console.log(`   tvscene: ${n.level} ${n.what}`);
    if (t.notes.some(n => n.level === "FAIL") && !args.spec.tv.force) throw new Error("tvscene: " + t.notes.filter(n => n.level === "FAIL").map(n => n.what).join("; "));
    out.push(...t.objects, ...ctx.prelude()); header = ctx.header(header); partObjs.push(["tv", t.objects]);
  }
  if (args.spec.room) {
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: args.xOfT(i / TPS), y: 15 });
    const ctx = FX.context({ path, group0: 8001, ch0: 905 });
    const r3 = require("../roomscene.js").build(ctx, Object.assign({ xOfT: args.xOfT, objects: args.objects }, args.spec.room));
    for (const n of r3.notes) console.log(`   roomscene: ${n.level} ${n.what}`);
    out.push(...r3.objects, ...ctx.prelude()); header = ctx.header(header); partObjs.push(["room", r3.objects]);
  }
  // the parts' colour channels must not overlap (2026-11-30: the table dressing pushed part 1's channels into the TV's 760+
  // and table 2 came out pink): every part's channels by its objects, a throw on a shared one
  const chs = objs => new Set(objs.flatMap(q => [q.props && q.props[21], q.props && q.props[22]]).filter(c => c && +c >= 500).map(Number));
  const parts = [["tables", chs(r.objects)], ...partObjs.map(([n, o]) => [n, chs(o)])];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const both = [...parts[i][1]].filter(c => parts[j][1].has(c));
    if (both.length) throw new Error(`story3d: colour channels ${both.slice(0, 5).join(", ")} used by both ${parts[i][0]} and ${parts[j][0]}: move a part's ch0 (${parts.map(([n, c]) => n + " " + Math.min(...c) + "-" + Math.max(...c) + " (" + c.size + ")").join(", ")})`); }
  return { objects: out, header };
};
