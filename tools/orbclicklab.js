// node tools/orbclicklab.js [--tier normal] [--seed 1] [--cols 48] [--types a,b,...] [--out levels/lab/gdlm_orb_clicks_lab.gdlvl]
// ORB CLICKS LAB (Evgeni 2026-12-02: "the no orb play is really felt"; "any click could be orb, or a click in the air for some
// kind of orb"; "start with yellow and then blue"): one piece of each generator with typebuild's orb ask for the tier
// (sectiongen opts.orbs / orbKinds, sectiongen.js orbClicks), joined by lib/combo.js as the layout lab joins them, written as a
// level with its planned presses beside it, so the viewer replays it at once and he can play it. Prints per piece the orbs
// it took (kind, column) and whether the whole level's plan clears.
"use strict";
const fs = require("fs"), path = require("path");
const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), C = require("../lib/combo.js");
const { GD, writeGdlvl } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const tier = arg("tier", "normal"), seed = +arg("seed", 1), cols = +arg("cols", 48);
const types = arg("types", "my-mwz1637w,flappy,my-mwzejbmf,my-mwz7nxue,fly,closecube,staircase").split(",");
const out = path.resolve(__dirname, "..", arg("out", "levels/lab/gdlm_orb_clicks_lab.gdlvl"));
const RATE = { easy: 0.2, normal: 0.3, hard: 0.45, harder: 0.55, insane: 0.6, extreme: 0.6 };   // typebuild.js ORB_RATE
const amt = +arg("orbs", RATE[tier] ?? 0.3) * 2;   // the lab asks twice typebuild's rate: it is there to show them
const kinds = tier === "easy" ? ["Y"] : ["Y", "B"];
// the join fixer (lib/combo.js) cannot clear every pair of pieces, with orbs or without (seed 1 at normal dies in the ufo ->
// robot join with no orb at all): the lab tries seeds until the joined level clears
let zs, c, r, s0 = seed;
for (let round = 0; round < 10; round++, s0 += 1000) { zs = []; let s = s0;
for (const t of types) { let z = null;
  for (let k = 0; k < 6 && !(z && ((z.orbClicks || []).length || +arg("orbs", 1) === 0)); k++) { try { z = SG.make(t, { cols, seed: s + k * 101, tier, orbs: amt, orbKinds: kinds }); } catch (e) { z = null; } }
  if (!z) { console.log(`${t}: no piece`); continue; }
  console.log(`${t.padEnd(13)} ${z.mode.padEnd(7)} orbs: ${(z.orbClicks || []).map(o => o.kind + "@" + o.c).join(" ") || "none"}`); zs.push(z); s += 7; }
c = C.buildN(zs, { GD, SJ, PR }); r = C.play(c, GD);
for (let g = 0; g < zs.length && !r.ok && r.where === "join"; g++) { const f = C.fixJoin(c, GD, { join: r.join }); if (!f.events) break; c.events = c.events.concat(f.events).sort((p, q) => p.tick - q.tick); r = C.play(c, GD); }
if (r.ok) break; console.log(`seeds from ${s0}: dies in a join, next`); }
if (!r.ok) console.log("sections", c.secs.map(q => q.id + ":" + q.mode + " " + q.x0 * 30 + "-" + q.x1 * 30).join(" | "), "join", r.join);
const level = { header: c.header, objects: c.objects };
writeGdlvl(out, GD.newRecord("GDLM orb clicks lab", "Every generator with orb clicks (yellow and blue), " + tier + ". Made by evgiz0r, with Claude"), level);
fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: c.events.map(e => ({ tick: e.tick, type: e.type })), note: "tools/orbclicklab.js: the pieces' planned presses" }));
console.log(`${path.relative(process.cwd(), out)}: ${zs.length} pieces, ${zs.reduce((a, z) => a + (z.orbClicks || []).length, 0)} orbs, plan ${r.ok ? "clears" : "dies at x " + Math.round(r.dieX || 0) + " (" + r.where + ")"}`);
