// node tests/seechecks.js -- the "what the player sees" checks (DESIGN_RULES.md) on committed levels with known answers:
// tools/endscene.js, loosetext.js, beatearly.js, hudcheck.js, deathvis.js. ~30 s.
"use strict";
process.env.GDLM_HEAVY = "off";
const path = require("path"), R = p => path.join(__dirname, "..", p);
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
const E = require("../tools/endscene.js"), T = require("../tools/loosetext.js"), B = require("../tools/beatearly.js"), H = require("../tools/hudcheck.js"), D = require("../tools/deathvis.js");
// Hellgate's gate ending: it went black ("the sky goes black", the first case this rule caught); since PR 215 the gate settles
// into embers, lit and turning, and the cube hops on to the end (tools/hellgate_ending.js F)
const he = E.check(R("levels/gdlm_44_hellgate_ending.gdlvl")); ok(!he.black && !he.empty && !he.still, "endscene: Hellgate's gate ending ends lit and moving");
const dc = E.check(R("levels/gdlm_44_deco_chunk_f_coherent_energetic.gdlvl")); ok(!dc.black && !dc.still, "endscene: deco chunk f ends lit and moving");
// the family v1 showed its lines ~1.3 s for 3-5 words; v2 holds each one long enough (into the play, over the family)
// the end signature built before 2026-11-30 has no plate (tools/signature.js plate(); tests/signature_text.js checks a fresh one):
// these levels get it on their next build, so their own words are what is checked here
const SIGW = /"(MADE BY EVGIZ0R|with Claude|GDWorkbench)"/, own = r => (r.issues = r.issues.filter(s => !SIGW.test(s)), r);
const fam = own(T.check(R("levels/gdlm_95_the_family.gdlvl"))); ok(!fam.issues.length, "loosetext: the family's lines are on plates and long enough to read (" + fam.issues.join("; ") + ")");
const tow = own(T.check(R("levels/gdlm_89_tower_of_faces.gdlvl"))); ok(!tow.issues.some(s => /^LOOSE/.test(s)) && tow.texts >= 15, "loosetext: the tower's floor labels sit on plates (towergen plateLabel, v5.1)");
const cat = own(T.check(R("levels/gdlm_90_cat_and_tv.gdlvl"))); ok(!cat.issues.length, "loosetext: cat and tv's words are fine");
// the lives HUD sits top left, fixed (lives v8)
const lv = H.check(R("levels/gdlm_87_lives_lab.gdlvl")); ok(lv.huds.length >= 1 && !lv.issues.length && lv.huds[0].x < 0.3 && lv.huds[0].y > 0.7, "hudcheck: the lives lab's HUD is in the top-left corner, fixed");
const hg = H.check(R("levels/gdlm_44_hellgate.gdlvl")); ok(!hg.huds.length, "hudcheck: plain Hellgate has no HUD (backdrops locked to the camera are not one)");
// pinned to the screen and cut on a 16:10 one: the turning tower's year sign as it stands is whole, moved to where it was (29 units further out) it is flagged
{ const f = R("levels/gdlm_123_turning_tower.gdlvl"), n = a => a.issues.filter(q => /^NARROW/.test(q)).length; ok(!n(H.check(f)), "hudcheck: the turning tower's year sign is whole on a 16:10 screen");
  const io = require("../tools/io.js"), L = io.readGdlvl(f), lvl = io.GD.parseLevel(L.levelStr), objs = lvl.objects, z = objs.filter(o => { const zl = +(o.props && o.props["24"]); return zl === 11; }); for (const o of z) o.x -= 29;
  const tmp = require("path").join(require("os").tmpdir(), "seechecks_narrow.gdlvl"); io.writeGdlvl(tmp, L.rec, Object.assign(lvl, { objects: objs })); ok(n(H.check(tmp)) === 1, "hudcheck: the same sign 29 units further out is cut there"); }
// the depth lab has no death burst; cat and tv (depth3d deathBurst) does
ok(D.check(R("levels/gdlm_depth_lab.gdlvl")).issues.length > 0, "deathvis: the depth lab's hidden player has no on-death burst");
ok(!D.check(R("levels/gdlm_90_cat_and_tv.gdlvl")).issues.length, "deathvis: cat and tv shows a death");
const be = B.check(R("levels/gdlm_95_the_family.gdlvl")); ok(be.beats > 10 && be.early.length <= 3, "beatearly: the family's strong beats are read, few early (" + be.early.length + ")");
// FamilyGuard v3 (Evgeni 2026-11-30): the town stop right after the play (v2 walked 1.3 s+ after its last press: WALK), every
// wraith marked at the screen edge before it comes in (v2: none), the family on the block tops (v2: locked to the player's y)
const fe = E.check(R("levels/gdlm_95_the_family.gdlvl")); ok(!fe.issues.some(i => /^(WALK|STILL|EMPTY|BLACK)/.test(i)) && (fe.walk || 0) < 1, "endscene: the family's last scene stops right after the play (walk " + (fe.walk || 0) + " s)");
// DRIFT (Evgeni 2026-11-30 on HouseAdventure: "the youwin moves in the end screen"): its end locks now hold 30 s past the end
const hD = E.check(R("levels/gdlm_90_cat_and_tv.gdlvl")); ok(!hD.drift.length, "endscene: HouseAdventure's end scene holds behind the level complete (" + hD.drift.length + " short locks)");
const em = require("../tools/entrymark.js").check(R("levels/gdlm_95_the_family.gdlvl")); ok(em.entries.length === 7 && !em.issues.length, "entrymark: the 7 wraiths (v5: a pair + a boss) are marked before they come in (" + em.issues.join("; ") + ")");
// v4: the moon rode with the view on the trees' layer (B4) and flipped in front of / behind them; the family walked on the
// lanterns' layer (B2). A frame on every line's plate.
const df = require("../tools/depthflip.js").check(R("levels/gdlm_95_the_family.gdlvl")); ok(!df.issues.length, "depthflip: the family's moon and family have layers of their own (" + df.issues.join("; ") + ")");
ok(!/BAREPLATE/.test(fam.issues.join(" ")), "loosetext: the family's lines sit in framed plates");
ok(!require("../tools/grounded.js").check(require("../tools/io.js").readGdlvl(R("levels/gdlm_95_the_family.gdlvl")).level).length, "grounded: the family walks the level, not the player's height");
console.log(fail ? `${fail} failed` : "all passed"); process.exit(fail ? 1 : 0);
