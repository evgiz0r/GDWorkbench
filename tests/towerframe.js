// node tests/towerframe.js -- TowerOfSkill v11's three checks (Evgeni 2026-11-30 on v10): a hazard floor with landing spots
// (tools/spikebed.js), the view after a door teleport (tools/doorcam.js), the HUD never gone (tools/hudcheck.js GAP). ~1-2 min.
"use strict";
process.env.GDLM_HEAVY = "off";
const path = require("path"), R = p => path.join(__dirname, "..", p);
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
const SB = require("../tools/spikebed.js"), SG = require("../tools/sectiongen.js");
// a floor with a saw every other column: half bare -> HOLE; every column -> none
const floor = n => Array.from({ length: n }, (_, c) => ({ id: 1, x: 15 + 30 * c, y: 15 }));
const saws = (step) => { const o = []; for (let c = 2; c < 20; c += step) o.push({ id: 1707, x: 15 + 30 * c, y: 45 }); return o; };
ok(SB.check({ objects: floor(24).concat(saws(2)) }).holes.length === 1, "spikebed: a saw every other column is a bed to hop along");
ok(SB.check({ objects: floor(24).concat(saws(1)) }).holes.length === 0, "spikebed: a saw in every column is closed");
// the stair path's pit (the v10 source): every column of its floor row a saw now
const z = SG.GEN["my-mwz1637w"]({ cols: 60, seed: 3, tier: "normal" }), bot = z.map[z.map.length - 1];
const pit = bot.slice(8, 55); ok(/^o+$/.test(pit.replace(/#/g, "")) && !/\.o\.|o\.o/.test(pit), "sectiongen stair path: the pit floor is saws end to end (" + pit + ")");
// doorcam: the pulse cancels the climb (offset L at once, eased back over 10 ln2 / rate with GD's expo out)
const DC = require("../tools/doorcam.js"), p = DC.pulse(1000, 300, 3, 0);
ok(p[0].props[29] === "300" && p[0].props[10] === "0" && p[1].props[10] === "2.31" && p[1].props[30] === "12", "doorcam: pulse +300 at once, back over 2.31 s (expo out)");
// the built tower: every floor framed from its first moment, the HUD on screen all the way
const T = R("levels/gdlm_89_tower_of_faces.gdlvl");
// v12: the door pulses are cut to GD's measured lag (lib/camera.js TP_FOLLOW, the death run); the viewer's camera (lib/vfx.js
// camY) does not follow a teleport like GD yet, so its HIGH verdicts are not asserted until it does (LIVES.md v16, open)
const d = DC.check(T); ok(d.doors.length >= 4, "doorcam: TowerOfSkill's " + d.doors.length + " doors seen" + (d.issues.length ? " (sim, open: " + d.issues.length + " HIGH with the vfx camera)" : ""));
const h = require("../tools/hudcheck.js").check(T); ok(h.huds.length >= 1 && !h.issues.some(s => /^GAP/.test(s)), "hudcheck: TowerOfSkill's HUD never gone (" + h.issues.filter(s => /^GAP/.test(s)).join("; ") + ")");
const { GD, readGdlvl } = require("../tools/io.js"), L = readGdlvl(T), ev = require("../tools/sceneview.js").routeOf(T, L).events;
ok(ev.length > 50, "sceneview: the tower's route is found (an empty saved route once made the framing checks skip it)");
ok(!SB.check(L.level, { path: GD.run(GD.makeWorld(L.level.objects, L.level.header), ev).path }).holes.length, "spikebed: TowerOfSkill's floors are closed where the route can land");
console.log(fail ? `${fail} failed` : "all passed"); process.exit(fail ? 1 : 0);
