// node tools/diffface.js [--sheet]   -- GD-style difficulty faces and a demon trophy drawn from GD's flat shapes (deco only)
//
// Evgeni 2026-11-30 on TowerOfSkill v7: "lets add the relevant difficulty face on each level on the start", and "something that
// happens on top of towers. like getting the treasure where there is a demon trophy". Our own drawings (no GD art): a disk
// face (497) with an outline, eyes, brows that get angrier tier by tier and a mouth from smile to frown; the demon gets horns,
// fangs and an open mouth. The trophy is a gold cup with a demon face on it, handles, a stem and a base.
//   face(tier, cx, cy, R, ch, o) -> objects   tier: easy | normal | hard | harder | insane | extreme | demon; R = radius in
//                                             units; ch = {body, dark, white} colour channels; o: {z, zo, groups}
//   faceChannels(tier, ch) -> {ch: {rgb}}      the header channels for one face (K.channels(header, ...))
//   trophy(cx, cy, S, ch, o) -> objects       a cup S units tall; ch = {gold, shade, dark, white, body}; its demon face on ch
//   COLOURS                                   the body colour per tier
// levelsigns.js signs take one as their icon (p.icon), left of the plate, in the sign's own group.
"use strict";
const K = require("./scenekit.js");
const COLOURS = { easy: [90, 190, 255], normal: [80, 220, 90], hard: [255, 200, 50], harder: [245, 95, 50], insane: [235, 100, 235], extreme: [215, 30, 30], demon: [215, 30, 30] };
// how angry: the brows' tilt (deg, + = the inner end down) and the mouth (1 smile .. -1 frown)
const MOOD = { easy: [-12, 1], normal: [-6, 0.8], hard: [8, 0], harder: [18, -0.6], insane: [26, -1], extreme: [32, -1], demon: [32, -1] };
const D497 = 50;   // the disk 497 is 50 units across at scale 1 (scenekit's eclipse)

function face(tier, cx, cy, R, ch, o = {}) {
  const out = [], z = o.z || "T4", g = o.groups || [], zo0 = o.zo ?? 10, demon = tier === "extreme" || tier === "demon";
  const [tilt, mood] = MOOD[tier] || MOOD.normal;
  const P = (id, x, y, op) => out.push(K.obj(id, cx + x * R, cy + y * R, Object.assign({ z, groups: g }, op, { zo: zo0 + (op.zo || 0) })));
  const disk = (x, y, r, c, zo) => P(497, x, y, { ch: c, s: 2 * r * R / D497, zo });
  const bar = (x, y, w, h, c, rot, zo) => P(211, x, y, { ch: c, sx: w * R / 30, sy: h * R / 30, rot, zo });
  // the horns first (behind the head): two leaning bars and their tips
  if (demon) for (const s of [-1, 1]) { bar(s * 0.62, 0.82, 0.2, 0.55, ch.dark, -s * 28, 0); bar(s * 0.8, 1.12, 0.11, 0.32, ch.dark, -s * 40, 0);
    bar(s * 0.62, 0.8, 0.12, 0.45, ch.body, -s * 28, 1); }
  disk(0, 0, 1 + (o.ring ?? 6) / R, ch.dark, 2);   // the outline (o.ring units; the HUD's small face 1.2: Evgeni 2026-11-30, a 6-unit ring on an r 7 face read as a black blot over the UI)
  disk(0, 0, 1, ch.body, 3);                     // the head
  disk(-0.56, 0.52, 0.11, ch.white, 4);          // a shine top left
  for (const s of [-1, 1]) {
    disk(s * 0.36, 0.08, 0.21, ch.white, 5); disk(s * 0.33, 0.04, 0.11, ch.dark, 6);   // eyes, pupils looking a little in
    bar(s * 0.36, 0.42 + (demon ? -0.04 : 0), 0.5, 0.11, ch.dark, -s * tilt, 7);       // the brows: + tilt = the inner end down
  }
  if (demon) {   // an open mouth with two fangs
    bar(0, -0.45, 0.78, 0.3, ch.dark, 0, 8);
    for (const s of [-1, 1]) P(211, s * 0.22, -0.33, { ch: ch.white, sx: 0.13 * R / 30, sy: 0.13 * R / 30, rot: 45, zo: 9 });
  } else if (Math.abs(mood) < 0.3) bar(0, -0.45, 0.56, 0.1, ch.dark, 0, 8);   // a flat mouth
  else {   // smile (mood > 0) or frown: a flat middle and two turned sides
    const up = mood > 0 ? 1 : -1, a = 32 * Math.abs(mood);
    bar(0, -0.47 + (up < 0 ? 0 : -0.02), 0.32, 0.1, ch.dark, 0, 8);
    for (const s of [-1, 1]) bar(s * 0.27, -0.47 + up * 0.06, 0.26, 0.1, ch.dark, s * up * -a, 8);
  }
  return out;
}
function faceChannels(tier, ch) {
  return { [ch.body]: { rgb: COLOURS[tier] || COLOURS.normal }, [ch.dark]: { rgb: [28, 14, 18] }, [ch.white]: { rgb: [255, 255, 255] } };
}

// the demon trophy: bowl (a disk with its top half squared off), rim, handles, stem, knot, base, and a demon face on the bowl
function trophy(cx, cy, S, ch, o = {}) {
  const out = [], z = o.z || "T3", g = o.groups || [], u = S / 100;   // 100 "trophy units" tall, centred on cy
  const P = (id, x, y, op) => out.push(K.obj(id, cx + x * u, cy + y * u, Object.assign({ z, groups: g }, op)));
  const box = (x, y, w, h, c, zo) => P(211, x, y, { ch: c, sx: w * u / 30, sy: h * u / 30, zo });
  for (const s of [-1, 1]) { P(497, s * 34, 18, { ch: ch.shade, s: 26 * u / D497, zo: 1 }); P(497, s * 34, 18, { ch: ch.dark, s: 13 * u / D497, zo: 2 }); }   // handles: a gold ring with a dark hole
  P(497, 0, 12, { ch: ch.gold, s: 56 * u / D497, zo: 3 });       // the bowl's round bottom
  box(0, 28, 56, 32, ch.gold, 3);                                  // its straight top
  box(0, 45, 64, 6, ch.shade, 4);                                  // the rim
  box(-18, 22, 6, 30, ch.white, 4);                                // a shine down the left side
  box(0, -22, 12, 18, ch.shade, 3); box(0, -31, 22, 6, ch.gold, 4); // stem and knot
  box(0, -40, 40, 10, ch.gold, 3); box(0, -47, 54, 6, ch.shade, 4); // the base in two steps
  out.push(...face("demon", cx, cy + 22 * u, 15 * u, { body: ch.body, dark: ch.dark, white: ch.white }, { z, zo: 6, groups: g }));
  return out;
}
module.exports = { face, faceChannels, trophy, COLOURS };

if (require.main === module) {
  const a = process.argv.slice(2);
  if (!a.includes("--sheet")) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  // the faces and the trophy on a flat run, for the viewer / levelmap.js
  const { GD, readGdlvl, writeGdlvl } = require("./io.js"), path = require("path");
  const tiers = ["easy", "normal", "hard", "harder", "insane", "extreme"], objs = [];
  const R0 = readGdlvl(path.join(__dirname, "..", "levels", "lab", "gdlm_signs_lab.gdlvl")); GD.setField(R0.rec, "k2", "s", "GDLM faces lab");
  let header = R0.level.header;
  tiers.forEach((t, i) => { const ch = { body: 900 + i * 3, dark: 901 + i * 3, white: 902 + i * 3 }; objs.push(...face(t, 300 + i * 150, 150, 50, ch)); header = K.channels(header, faceChannels(t, ch)); });
  const tc = { gold: 930, shade: 931, dark: 932, white: 933, body: 934 };
  objs.push(...trophy(1300, 170, 160, tc)); header = K.channels(header, { 930: { rgb: [255, 200, 60] }, 931: { rgb: [200, 130, 30] }, 932: { rgb: [40, 18, 10] }, 933: { rgb: [255, 250, 220] }, 934: { rgb: COLOURS.demon } });
  for (let x = 15; x < 1800; x += 30) objs.push({ id: 1, x, y: -15, rot: 0, flipX: false, flipY: false, props: {} });
  const out = path.join(__dirname, "..", "levels", "lab", "gdlm_faces_lab.gdlvl");
  writeGdlvl(out, R0.rec, { header, objects: objs });
  console.log("-> " + out);
}
