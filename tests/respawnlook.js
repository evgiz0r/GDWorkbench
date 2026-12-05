// node tests/respawnlook.js -- a respawn looks like a normal run there (tools/respawnlook.js, lib/lives.js LANE_SAFE)
"use strict";
const LV = require("../lib/lives.js"), RL = require("../tools/respawnlook.js"), { GD } = require("../tools/io.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
// the lane: every trigger lib/lives.js wants on a respawn sits before the respawn teleport is touched
const sys = LV.build({ lives: 3, checkpoints: [{ x: 900 }, { x: 1500 }] }), objs = sys.objects || sys;
const tps = objs.filter(q => q.id === 2902), lateTrig = objs.filter(q => q.x < LV.LANE && q.x > LV.LANE_SAFE && q.id !== 2902 && q.id !== 1613 && q.id !== 1612 && (GD.objInfo(q.id) || {}).kind === "trigger" && String((q.props || {})[62]) !== "1");
ok(tps.length === 2 && tps.every(q => q.x - 16 > LV.LANE_SAFE), `respawn teleports at ${tps.map(q => q.x).join(", ")}, all past LANE_SAFE ${LV.LANE_SAFE} + their touch`);
ok(!lateTrig.length, `no lives lane trigger between LANE_SAFE and the lane's end (${lateTrig.map(q => q.id + "@" + q.x).join(" ") || "none"})`);
// GDLM 105: the room pick in the lane fires on a respawn, so the hall and floor 2 look as on a normal run
const r = RL.check(require("path").join(__dirname, "../levels/gdlm_105_random_tower.gdlvl"));
const lane = r.rows.find(x => x.what === "lane"), rs = r.rows.filter(x => /^respawn/.test(x.what));
ok(lane && lane.late === 0, `GDLM 105: no lane trigger past the respawn teleport (from x ${lane && lane.teleportFrom})`);
ok(rs.length >= 1 && rs.every(x => x.worst <= 0.15), `GDLM 105: respawn views match a normal run (${rs.map(x => x.what + " " + x.worst).join(", ")})`);
process.exit(bad ? 1 : 0);
