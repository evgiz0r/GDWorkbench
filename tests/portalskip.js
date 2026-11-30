// node tests/portalskip.js -- tools/portalskip.js and tools/portalframe.js on HouseAdventure's ball room (Evgeni 2026-11-30:
// "in the ball i am somewhat stuck in the middle" / "the screen should center around the entrance portal"), and a clean level
"use strict";
process.env.GDLM_HEAVY = "off";
const assert = require("assert"), path = require("path"), R = path.join(__dirname, "..");
const SV = require(R + "/tools/sceneview.js"), { GD } = require(R + "/tools/io.js");
const PS = require(R + "/tools/portalskip.js"), PF = require(R + "/tools/portalframe.js");
const run = f => { const P = SV.prepare(path.join(R, f)), ev = P.route.events; return { P, skips: PS.skipsOf(GD, GD.makeWorld(P.level.objects, P.level.header), ev), frames: PF.framesOf(P) }; };
const ha = run("levels/gdlm_90_cat_and_tv.gdlvl");
assert(ha.skips.some(q => q.mode === "ball" && q.kind === "OFFPATH" && Math.abs(q.t - 45.4) < 0.5), "HouseAdventure's ball entry: a player off the route");
assert(ha.frames.some(q => q.mode === "ball" && q.kind === "EDGE"), "HouseAdventure's ball portal at the view's edge");
const hs = run("levels/gdlm_44_hellgate_short.gdlvl");
assert.strictEqual(hs.skips.length, 0, "short Hellgate plays every section as built");
assert.strictEqual(hs.frames.length, 0, "short Hellgate frames every way in");
console.log("ok portalskip / portalframe");
