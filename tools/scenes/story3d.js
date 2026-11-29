// Scene: the 3D story level (GDLM 90, tools/story3d.js; DEPTH3D.md "The story level"): part 1 the depth tables
// (tools/scenes/depth.js, spec.depth), part 2 the ship in the TV (tools/tvscene.js, spec.tv), each with its own groups and
// colour channels; part 3 the room (tools/roomscene.js, spec.room).
"use strict";
const FX = require("../effects.js"), TV = require("../tvscene.js");
module.exports = function (args) {
  const r = require("./depth.js")(args), out = r.objects.slice();
  let header = r.header;
  if (args.spec.tv) {
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: args.xOfT(i / TPS), y: 15 });
    const ctx = FX.context({ path, group0: 7001, ch0: 760 });
    // the player's height over time on the last build's saved route (the homing plane is drawn there), if there is one
    let yAt = null;
    try { const fs = require("fs"), p2 = require("path"), f = p2.join(__dirname, "..", "..", "levels", args.spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".gdlvl");
      if (fs.existsSync(f)) { const sol = require("../solutions.js").get(require("../io.js").readGdlvl(f).levelStr, true);
        if (sol && sol.ok) { const P = args.GD.run(args.GD.makeWorld(args.objects, args.header), sol.events).path; yAt = t => (P[Math.min(P.length - 1, Math.round(t * 240))] || P[P.length - 1]).y; } } } catch (e) { console.log("   tvscene: no saved route (" + e.message + ")"); }
    const t = TV.build(ctx, Object.assign({ xOfT: args.xOfT, objects: args.objects, yAt }, args.spec.tv));
    for (const n of t.notes) console.log(`   tvscene: ${n.level} ${n.what}`);
    if (t.notes.some(n => n.level === "FAIL") && !args.spec.tv.force) throw new Error("tvscene: " + t.notes.filter(n => n.level === "FAIL").map(n => n.what).join("; "));
    out.push(...t.objects, ...ctx.prelude()); header = ctx.header(header);
  }
  if (args.spec.room) {
    const TPS = 240, path = []; for (let i = 0; i <= 120 * TPS; i++) path.push({ x: args.xOfT(i / TPS), y: 15 });
    const ctx = FX.context({ path, group0: 8001, ch0: 870 });
    const r3 = require("../roomscene.js").build(ctx, Object.assign({ xOfT: args.xOfT, objects: args.objects }, args.spec.room));
    for (const n of r3.notes) console.log(`   roomscene: ${n.level} ${n.what}`);
    out.push(...r3.objects, ...ctx.prelude()); header = ctx.header(header);
  }
  return { objects: out, header };
};
