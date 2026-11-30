// node tests/seechecks.js -- the "what the player sees" checks (DESIGN_RULES.md) on committed levels with known answers:
// tools/endscene.js, loosetext.js, beatearly.js, hudcheck.js, deathvis.js. ~30 s.
"use strict";
process.env.GDLM_HEAVY = "off";
const path = require("path"), R = p => path.join(__dirname, "..", p);
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
const E = require("../tools/endscene.js"), T = require("../tools/loosetext.js"), B = require("../tools/beatearly.js"), H = require("../tools/hudcheck.js"), D = require("../tools/deathvis.js");
// Hellgate's gate ending: "the sky goes black" (tools/hellgate_ending.js F) -- the rule it breaks
const he = E.check(R("levels/gdlm_44_hellgate_ending.gdlvl")); ok(he.black, "endscene: Hellgate's gate ending is BLACK");
const dc = E.check(R("levels/gdlm_44_deco_chunk_f_coherent_energetic.gdlvl")); ok(!dc.black && !dc.still, "endscene: deco chunk f ends lit and moving");
// the family's dialogue lines are shown ~2.5 s for 3-5 words
const fam = T.check(R("levels/gdlm_95_the_family.gdlvl")); ok(fam.issues.some(s => /^SHORT/.test(s)) && !fam.issues.some(s => /^LOOSE/.test(s)), "loosetext: the family's lines are on plates but too short to read");
const tow = T.check(R("levels/gdlm_89_tower_of_faces.gdlvl")); ok(!tow.issues.some(s => /^LOOSE/.test(s)) && tow.texts >= 15, "loosetext: the tower's floor labels sit on plates (towergen plateLabel, v5.1)");
const cat = T.check(R("levels/gdlm_90_cat_and_tv.gdlvl")); ok(!cat.issues.length, "loosetext: cat and tv's words are fine");
// the lives HUD sits top left, fixed (lives v8)
const lv = H.check(R("levels/gdlm_87_lives_lab.gdlvl")); ok(lv.huds.length >= 1 && !lv.issues.length && lv.huds[0].x < 0.3 && lv.huds[0].y > 0.7, "hudcheck: the lives lab's HUD is in the top-left corner, fixed");
const hg = H.check(R("levels/gdlm_44_hellgate.gdlvl")); ok(!hg.huds.length, "hudcheck: plain Hellgate has no HUD (backdrops locked to the camera are not one)");
// the depth lab has no death burst; cat and tv (depth3d deathBurst) does
ok(D.check(R("levels/gdlm_depth_lab.gdlvl")).issues.length > 0, "deathvis: the depth lab's hidden player has no on-death burst");
ok(!D.check(R("levels/gdlm_90_cat_and_tv.gdlvl")).issues.length, "deathvis: cat and tv shows a death");
const be = B.check(R("levels/gdlm_95_the_family.gdlvl")); ok(be.beats > 10 && be.early.length <= 3, "beatearly: the family's strong beats are read, few early (" + be.early.length + ")");
console.log(fail ? `${fail} failed` : "all passed"); process.exit(fail ? 1 : 0);
