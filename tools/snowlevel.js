// node tools/snowlevel.js [--seed N] [--tier normal]
//   -- the Snow Games run (sketches/snow_games.html, DEPTH3D.md round 4) as a plain 2D GD level with its real game modes and
//   portals, so it opens in THE layout player (LAYOUTPLAYER.md; Evgeni 2026-12-03: "i dont see the gamemode. can we use the
//   main layout viewer now"). One generated section per event, joined by lib/combo.js buildN:
//   Ball hike = ball, Robot stunt = staircase (cube: no robot generator yet), Wave slalom = wave, Bank carve = fly (ship),
//   Classic ball = ball. Writes levels/gdlm_snow_games.gdlvl + .planned.json (the joined plan, join fixes included).
"use strict";
const fs = require("fs"), path = require("path");
const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), C = require("../lib/combo.js");
const { GD, writeGdlvl } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TIER = arg("--tier", "normal"), SEED0 = +arg("--seed", 1);
const EVENTS = [["Ball hike", "ball"], ["Robot stunt", "staircase"], ["Wave slalom", "wave"], ["Bank carve", "fly"], ["Classic ball", "ball"]];
const rp = (z, o) => PR.replay(z, Object.assign({ GD, SJ }, o || {}));
const mk = (k, seed) => SG.make(k, { cols: 40, seed, tier: TIER, verify: false, replayer: rp, pageSim: true, window: false, blockers: 0.3, releaseWin: true });
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
let best = null;
for (let s = SEED0; s < SEED0 + 12 && !(best && best.r.ok); s++) {
  const c = quiet(() => C.buildN(EVENTS.map(([, k], i) => mk(k, s * 10 + i)), { GD, SJ, PR }));
  let r = C.play(c, GD);
  for (let g = 0; g < 6 && !r.ok && r.where === "join"; g++) { const f = C.fixJoin(c, GD, { join: r.join }); if (!f || !f.events) break;
    c.events = c.events.concat(f.events).sort((p, q) => p.tick - q.tick); r = C.play(c, GD); }
  console.log(`seed ${s}: ${r.ok ? "clears" : "dies in " + r.where} ${r.seconds ? r.seconds.toFixed(1) + " s" : ""}`);
  if (!best || r.ok) best = { c, r, s };
}
const { c, r, s } = best, out = path.join(__dirname, "..", "levels", "gdlm_snow_games.gdlvl");
const rec = GD.newRecord("GDLM Snow Games", "The Snow Games run in 2D: ball, cube, wave, ship, ball. Made by evgiz0r, with Claude");
writeGdlvl(out, rec, { header: c.header, objects: c.objects });
fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: c.events, seed: s, tier: TIER,
  sections: c.secs.map((q, k) => ({ name: EVENTS[k][0], mode: q.mode, x0: q.x0, x1: q.x1 })) }));
console.log(`${path.relative(process.cwd(), out)}: seed ${s}, ${r.ok ? "plan clears" : "plan dies (" + r.where + ")"}, ${c.events.filter(e => e.type === "press").length} presses, modes ${c.secs.map(q => q.mode).join(" > ")}`);
