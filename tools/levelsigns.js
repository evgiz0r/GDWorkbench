// node tools/levelsigns.js lab [--out levels/lab/gdlm_signs_lab.gdlvl]   -- a short lab level with every sign style
//
// IN-LEVEL TEXT, DESIGNED (Evgeni 2026-11-30, after beating Hellgate: "when we enter auto part, we should mention sign auto
// somehow. but lets not many just sloppy text somewhere. lets design the way we present text as well"). One way every level
// shows a word (AUTO, a checkpoint, a section name, THE END): a sign that belongs to the world, never loose text in the air.
// The rules (knowledge/text_design.md has them with the reasons):
//   - MOUNTED: it hangs on two chains from above the view (style "hang"), stands on a post on a block (style "post"), or sits
//     in the wall as a plate (style "plate"). Never floating. p.still: no arrival / ride / fade, just there (tower floors).
//   - A PLATE BEHIND THE WORD: a dark panel with a thin frame in the theme's line colour, so the word reads on any sky.
//   - READS ON SCREEN: the label at 0.5, the title at 0.75 at zoom 1, scaled by 1 / zoom where the camera is zoomed (p.zoom).
//   - SMALL AND HIGH: about two blocks tall, its bottom 3+ blocks over the player's lane, so it never crowds the play.
//   - ONE TYPE SCALE: a level's words share sizes -- "title" (one word, AUTO / THE END) and "label" (a short line under it).
//   - ARRIVES, NEVER POPS: it drops in on its chains (or rises) with an ease-out and a fade over 0.5 s, about 1.5 s before the
//     player reaches it, its frame brightens once as the player passes under it, and fades away after the player has passed.
//   - LONG ENOUGH TO READ (Evgeni 2026-11-30 on GDLM 93: 'the note "this has to be good..." doesnt stay for enough time to read
//     in vision'): it stays readable (from its fade-in's end to its fade-out) at least 1.5 s + 0.55 s a word (readHold), and a
//     sign that stays longer than the player takes to pass it RIDES with the camera's x from the moment the player is under it,
//     so it never scrolls out of the view while it is read. p.hold can only make it longer.
//   - OUT OF THE PLAY: placed above the player's lane where no block or hazard is (or under it for "post" on the ground),
//     drawn OVER the gameplay (plate T3, words T4: blocks default to T1 and hid B-layer signs; text under a same-layer block never shows in GD), no hitbox.
//   - THE MACHINERY HIDDEN: its triggers are ordinary trusted triggers; no marker objects.
//
//   const SG = require("./levelsigns.js"), kit = SG.kit({ g0: 9600, ch0: 1180, palette: { plate, frame, text, glow } });
//   objects.push(...kit.sign(ctx, { t: 176, text: "AUTO", sub: "sit back", style: "hang", objects }));  // t: level second the
//        player passes under it; objects: the level's objects so it can find open air; returns the sign's objects + triggers
//        p.icon(cx, cy, R) -> objects: an icon left of the plate in the sign's group (tools/diffface.js face)
//   header = kit.header(header);   // once: the sign channels
//   ctx: tools/effects.js FX.context (xAt(t), yAt(t)).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const K = require("./scenekit.js"), FX = require("./effects.js"), OB = require("../lib/objects.js");
const T = FX.T;
const SIZES = { title: 0.75, label: 0.5 };           // text 914 scale per role at zoom 1 (label 0.38 until v4: "font bit too small")
const Z = { plate: "T3", words: "T4", mount: "B2" };     // over the gameplay (blocks / spikes default to T1); the mount behind it
const CHAR_W = 25, LINE_H = 30;                       // units per character at scale 1 (GD's big font, roughly: arcadefx GLYPH_W), line height
// how long a sign must stay after the player passes under it (its readable span starts 1 s before: the fade-in's end)
const readHold = (title, sub) => { const words = (String(title || "") + " " + String(sub || "")).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1.2, 1.5 + 0.55 * words - 1.0); };
// a sign's plate size (units) for its words at text scales sT / sL
const box = (title, sub, sT, sL) => ({ w: Math.max(String(title).length * CHAR_W * sT, sub ? String(sub).length * CHAR_W * sL : 0) + 40,
  h: LINE_H * sT + (sub ? LINE_H * sL + 4 : 0) + 18 });
// the plate size a sign will have: {w, h} (o: {size, zoom}), for finding open air before placing it
const signBox = (title, sub, o = {}) => { const zf = 1 / (o.zoom || 1); return box(title || "AUTO", sub, (o.size || SIZES.title) * zf, SIZES.label * zf); };
const DEF = { plate: [22, 10, 12], frame: [255, 150, 60], text: [255, 226, 170], glow: [255, 110, 40], chain: [90, 60, 50] };

function kit(o = {}) {
  let g = o.g0 || 9600, ch = o.ch0 || 1180;
  const P = Object.assign({}, DEF, o.palette || {}), chans = {}, C = {};
  for (const k of ["plate", "frame", "text", "glow", "chain"]) { C[k] = ch++; chans[C[k]] = { rgb: P[k], blend: k === "glow" }; }
  const grp = () => g++;

  // where the sign can hang: the lowest y over the player's lane (yAt over the approach) with a w x h box free of blocks/hazards
  function openY(ctx, objects, x, w, h, lane, gap = 105) {   // gap: the plate's bottom over the lane's top (p.gap)
    const solid = (objects || []).filter(q => Math.abs(q.x - x) < w / 2 + 30 && (() => { const k = (OB.objInfo(q.id) || {}).kind; return k === "solid" || k === "hazard" || k === "slope"; })());
    for (let y = lane + gap + h / 2; y < lane + 300; y += 10)
      if (!solid.some(q => Math.abs(q.x - x) < w / 2 + 20 && q.y > y - h / 2 - 20 && q.y < y + h / 2 + 20)) return y;
    return lane + 120 + h / 2;
  }

  function sign(ctx, p) {
    const out = [], t = p.t, style = p.style || "hang", title = String(p.text || "AUTO"), sub = p.sub ? String(p.sub) : null;
    // sized for the view it is seen in: p.zoom (the camera's zoom there, e.g. 0.5 = zoomed out) scales the words up so they
    // read the same on screen (GDLM 93 v3's "ok ok i am done soon" at zoom 0.5 came out half size: "fotnt bit too small");
    // textcover.js SMALL checks every text's size on screen
    const zf = 1 / (p.zoom || o.zoom || 1), sT = (p.size || SIZES.title) * zf, sL = SIZES.label * zf;
    const { w, h } = box(title, sub, sT, sL);
    const xl = ctx.xAt(t), x = p.x != null ? p.x : xl, lane = Math.max(...[t - 1.5, t - 0.75, t].map(q => ctx.yAt(Math.max(0, q))));
    const y = p.y != null ? p.y : style === "post" ? Math.max(0, lane) + h / 2 + 50 : openY(ctx, p.objects, x, w, h, lane, p.gap);
    const G = grp(), GG = grp(), drop = p.still ? 0 : style === "hang" ? 60 : style === "post" ? -40 : 0;   // the whole sign; its glow
    // (v1: the plate, frame and mount on B2, the words on B1:) GD draws a text object (914) under every plain block of its own
    // layer whatever the z order (z order sorts only within one sprite sheet), so words on a same-layer plate never show in
    // the game (GDLM 93's pong word, Evgeni's run 2026-11-30)
    // v2 (Evgeni 2026-11-30 on GDLM 93: "we need the signs above the gameplay ( the blocks sometimes hide them )"): blocks and
    // spikes draw on T1 by default, so a B-layer plate slid under them. Plate, frame and studs on T3, the words on T4 (still a
    // layer in front of their plate); only the mount (chains, post) stays behind the play on B2. textcover.js COVERED checks.
    const D = (id, xx, yy, op) => K.obj(id, xx, yy + drop, Object.assign({ z: Z.plate, groups: [G] }, op, { groups: [G].concat(op.groups || []) }));
    // glow behind (blending, breathes once on the beat), frame, plate, words
    // (a 1293 glow behind it drew as a hard pink box under the plate in the render: the frame itself breathes instead)
    out.push(D(211, x, y, { ch: C.plate, zo: 1, sx: w / 30, sy: h / 30 }));
    // the frame: lib/plateframe.js, the one frame style for text plates (Evgeni 2026-11-30: "we need frames around texts and such
    // rectangles"): a bevel (light = the frame colour, dark = the mount colour), a thin inner line, notched corners; it breathes (GG)
    for (const q of require("../lib/plateframe.js").frame({ x, y, w, h, light: C.frame, dark: C.chain, line: C.frame, layer: null, zo: 2,
      make: (id, xx, yy, op) => D(id, xx, yy, { ch: op.ch, zo: op.zo, sx: op.sx, sy: op.sy, rot: op.rot, groups: [GG] }) })) out.push(q);
    const ty = sub ? y + (LINE_H * sL + 8) / 2 : y;
    out.push(K.text(x, ty + drop, title, sT, { ch: C.text, z: Z.words, zo: 4, groups: [G] }));
    if (sub) out.push(K.text(x, y - (LINE_H * sT) / 2 + 2 + drop, sub, sL, { ch: C.frame, z: Z.words, zo: 4, groups: [G] }));
    // an icon left of the plate (p.icon(cx, cy, R) -> objects: tools/diffface.js face, a trophy, ...), in the sign's group so it
    // comes, rides and leaves with it (TowerOfSkill v8: each floor's difficulty face beside "FLOOR N")
    if (p.icon) { const R = h * 0.62; for (const q of p.icon(x - w / 2 - R - 10, y + drop, R)) {
      q.props = q.props || {}; q.props[57] = [G].concat(String(q.props[57] || "").split(".").filter(Boolean)).join("."); out.push(q); } }
    // the mount
    if (style === "hang") for (const cx of [-w / 2 + 14, w / 2 - 14]) { const top = y + h / 2, len = 420;
      out.push(D(211, x + cx, top + len / 2, { ch: C.chain, z: Z.mount, zo: 0, sx: 0.1, sy: len / 30 })); }
    if (style === "post") { const foot = Math.max(0, lane - 15), len = y - h / 2 - foot;
      if (len > 0) out.push(D(211, x, foot + len / 2, { ch: C.chain, z: Z.mount, zo: 0, sx: 0.22, sy: len / 30 })); }
    // the arrival: hidden at the start, then at t - 1.5 s it fades in over 0.5 s while it settles (ease out) into place
    // p.still (Evgeni 2026-12-01 on TowerOfSkill v13: "the texts each floor, they are flashing too fast ... just put a sign in the
    // end of each floor ... no need to move it around or fade or something"): a sign that is simply THERE, part of the place --
    // no arrival, no breathing, no ride, no leaving (t only places it)
    if (p.still) return out;
    const tin = Math.max(0, t - (p.lead ?? 1.5)), xin = ctx.xAt(tin);   // p.lead: how long before t it comes in (0: at t, e.g. a sign behind the player that rides with the camera: tools/gatesigns.js)
    out.push(T.alpha(-1, G, 0, 0));
    out.push(T.alpha(xin, G, 1, 0.5));
    if (drop) out.push(T.move(xin, G, 0, -drop, 0.7, 3));
    // the glow breathes once as the player passes under it, then the sign leaves 1.2 s after
    out.push(T.alpha(-1, GG, 0.7, 0));
    out.push(T.alpha(xl, GG, 1, 0.12)); out.push(T.alpha(ctx.xAt(t + 0.15), GG, 0.7, 0.6));
    const hold = Math.max(p.hold || 0, readHold(title, sub)), tout = t + hold;
    // it rides with the camera's x from when the player is under it (p.ride false: stays put), so it stays in the view
    // (a one-word sign holds the minimum 1.2 s: it rides too, else it scrolled out after 1.7 s on screen -- GDLM 93 "AUTO", loosetext SHORT)
    if (p.ride !== false && hold >= 1.2) out.push(T.lockCamera(xl, G, hold + 0.7));
    out.push(T.alpha(ctx.xAt(tout), G, 0, 0.6));
    return out;
  }
  return { sign, header: h => K.channels(h, chans), channels: C, SIZES, readHold, signBox };
}
module.exports = { kit, SIZES, Z, readHold, signBox };

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] !== "lab") { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  const { GD, writeGdlvl } = require("./io.js");
  const outF = path.join(ROOT, a.includes("--out") ? a[a.indexOf("--out") + 1] : "levels/lab/gdlm_signs_lab.gdlvl");
  const objStr = o => { let s = `1,${o.id},2,${(+o.x).toFixed(2)},3,${(+o.y).toFixed(2)}`; if (o.flipX) s += ",4,1"; if (o.flipY) s += ",5,1"; if (o.rot) s += ",6," + o.rot;
    for (const [k, v] of Object.entries(o.props || {})) if (!["1", "2", "3", "4", "5", "6"].includes(k)) s += `,${k},${v}`; return s; };
  // a flat 20 s run with a ceiling stretch: a sign over open air, one with a label, a long word, one on a post, THE END
  const objs = [];
  for (let x = 15; x < 6600; x += 30) objs.push(K.obj(1, x, -15, {}));
  for (let x = 2415; x < 3300; x += 30) objs.push(K.obj(1, x, 255, {}));
  let header = K.channels(GD.DEFAULT_HEADER, { 1000: { rgb: [60, 14, 20] }, 1001: { rgb: [26, 8, 12] } });
  const lv0 = GD.parseLevel(header + ";" + objs.map(objStr).join(";") + ";"), run = GD.run(GD.makeWorld(lv0.objects, lv0.header), []);
  const ctx = FX.context({ path: run.path }), kt = kit();
  const signs = [kt.sign(ctx, { t: 3, text: "AUTO", style: "hang", objects: lv0.objects }),
    kt.sign(ctx, { t: 7, text: "AUTO", sub: "sit back", style: "hang", objects: lv0.objects }),
    kt.sign(ctx, { t: 9.5, text: "CHECKPOINT", size: 0.7, style: "hang", objects: lv0.objects }),
    kt.sign(ctx, { t: 13, text: "HELL", sub: "gate 2", style: "post", objects: lv0.objects }),
    kt.sign(ctx, { t: 17, text: "THE END", style: "hang", objects: lv0.objects })].flat();
  header = kt.header(header);
  const all = objs.concat(signs);
  const rec = GD.newRecord("GDLM signs lab", "Designed in-level signs: hanging, on a post, with a label line (auto). Made by evgiz0r");
  writeGdlvl(outF, rec, { header, objects: all.map(o => GD.parseLevel("h;" + objStr(o) + ";").objects[0]) });
  try { require("./planned.js").writeAuto(outF, "tools/levelsigns.js lab: no gameplay"); } catch (e) {}
  console.log(`wrote ${path.relative(ROOT, outF)}: ${signs.length} sign objects, run ${run.dead ? "DIES" : "clears"}`);
}
