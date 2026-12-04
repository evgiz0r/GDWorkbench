// usage: require("./skitrail.js").trail({ K, FX, c, x0, y0, secs, variants, xAt }) -- the Snow Games ski trail as GD particles
// (Evgeni 2026-12-04: "can we leave a skating trail where we go" ... "it must follow me"): a particle emitter (2065) at the skis' tail,
// its own group locked to the player (901 lock x + y), so the spray comes from wherever HE goes, not the planned route. The settings
// string (key 145, 72 fields joined by "a") is read from 8 player-locked emitters in rated levels (knowledge/particles/, branch
// project-thread-8hvrqm): 0 max particles, 1 duration (-1 = forever), 2 lifetime, 3 +-, 4 emission / s, 5 angle, 6 +-, 7 speed, 8 +-,
// 9 / 10 position spread x / y, 11 / 12 gravity x / y, 17 / 18 start size +-, 21-28 start R +- G +- B +- A +-, 29 / 30 end size +-,
// 33-40 end RGBA +-, 41 / 43 fade in / out, 51 emitter mode (1 = radius), 52 = 2 in all 8 (taken as the position type: grouped;
// 0 = free is the cocos2d value where emitted particles stay in the world), 57 texture (index N = GJ_ParticleSheet frame particle_NN_001: 0 square, 25 soft glow dot, 28 soft dot, 32 soft line, 158 big soft glow; PC census 2026-12-04). Which of these GD really means, and whether a
// toggled-off emitter stops, is what the trail lab (LABS.md) checks: each variant runs a third of the level, toggled on / off.
"use strict";
const VARIANTS = {
  // a fine snow spray thrown back off the skis, fading out, particles left where they were thrown (52 = 0)
  spray: { max: 60, life: 0.6, lifeV: 0.2, rate: 45, angle: 180, angleV: 25, speed: 40, speedV: 15, spreadX: 3, spreadY: 3, size: 5, sizeV: 2, endSize: 1.5, rgb: [0.9, 0.95, 1], endRgb: [0.75, 0.85, 1], a: 0.9, endA: 0, pos: 0 },
  // the same, as the 8 rated emitters store it (52 = 2)
  sprayGrouped: { max: 60, life: 0.6, lifeV: 0.2, rate: 45, angle: 180, angleV: 25, speed: 40, speedV: 15, spreadX: 3, spreadY: 3, size: 5, sizeV: 2, endSize: 1.5, rgb: [0.9, 0.95, 1], endRgb: [0.75, 0.85, 1], a: 0.9, endA: 0, pos: 2 },
  // a still trail: slow, long-lived flakes that stay on the snow behind him (two lines' worth)
  trail: { max: 200, life: 1.6, lifeV: 0.3, rate: 90, angle: 180, angleV: 8, speed: 6, speedV: 3, spreadX: 2, spreadY: 9, size: 4, sizeV: 1, endSize: 3, rgb: [0.72, 0.8, 0.92], endRgb: [0.8, 0.86, 0.95], a: 0.85, endA: 0, pos: 0 },
  // ski marks (trail lab 2026-12-04 in GD: only "trail" left a line behind him, too pale on the snow): darker blue-grey, bigger and
  // longer-lived, one emitter per ski (trail() puts two, offset across the skis)
  // GD runs (Evgeni 2026-12-04, shots): position type 0 ("Free", cocos FREE) keeps particles in SCREEN space: still ones drew a vertical
  // smear through him, and thrown back at his speed they still shook with the camera's up / down in the ball and wave. 1 = "Relative"
  // (cocos RELATIVE: the emitter's parent, the level's layer) should pin them to the snow, so: pos 1, no speed. Slim: size 3, no spread.
  // "more like ski marks less than a pixel trail": 480 a second, size 4, no jitter: they overlap into one smooth groove (1.2 units apart at 576 u/s).
  // "even softer, ideally actual ski skidmarks instead of small dots" (Evgeni 2026-12-04): texture 25 = GD's soft glow dot (field 57 =
  // index into GJ_ParticleSheet, frame particle_NN_001; texture 0 is a hard square, which read as dots), 720 a second so each overlaps
  // the next by most of its width (0.8 units apart at 576 u/s): one soft groove per ski. A line texture (32) would need "start rot is
  // dir", whose field is not known yet, so a round one.
  // "we will make the markers more soft ... i dont like the hard grey. and can this trail be in lines instead of dots?" (Evgeni
  // 2026-12-04, in GD): GD emits once per drawn frame, so at 576 u/s the particles land in clumps ~9.6 units apart (60 fps), which
  // read as dots whatever the rate. A position spread along x (9 = +-5) scatters each frame's batch over the gap, so they join into
  // one line per ski; lighter, closer to the snow, half the alpha.
  tracks: { max: 1400, life: 1.9, lifeV: 0, rate: 720, angle: 180, angleV: 0, speed: 0, speedV: 0, spreadX: 5, spreadY: 0.4, size: 5, sizeV: 0, endSize: 5, fixed: true, rgb: [0.72, 0.79, 0.9], endRgb: [0.8, 0.85, 0.93], a: 0.4, endA: 0, pos: 1, skis: 2, tex: 25 },
};
function settings(v) { const f = new Array(72).fill(0);
  Object.assign(f, { 0: v.max, 1: -1, 2: v.life, 3: v.lifeV, 4: v.rate, 5: v.angle, 6: v.angleV, 7: v.speed, 8: v.speedV, 9: v.spreadX, 10: v.spreadY,
    17: v.size, 18: v.sizeV, 21: v.rgb[0], 23: v.rgb[1], 25: v.rgb[2], 27: v.a, 29: v.endSize, 33: v.endRgb[0], 35: v.endRgb[1], 37: v.endRgb[2], 39: v.endA,
    41: 0, 43: 0.3, 52: v.pos, 57: v.tex || 0 });
  return f.map(x => String(+(+x).toFixed(4))).join("a"); }
// -> objects: per variant one emitter in its own group, locked to the player; spans [{ name, from, to }] in level x (on from..to, else off)
function trail({ K, FX, c, x0, y0, secs, spans, S }) { const out = [], sc = S || 1;
  for (const sp of spans) { const g = c.group(), v = Object.assign({}, VARIANTS[sp.name], sp.speed != null && !VARIANTS[sp.name].fixed ? { speed: sp.speed } : {}); if (!v) throw new Error("no trail variant " + sp.name);
    for (const dy of v.skis ? [-3, 3] : [0]) { const ob = K.obj(2065, x0 - 14 * sc, y0 - 4 * sc + dy * sc, { z: "T1", groups: [g], zo: 1 }); ob.props["145"] = settings(v); out.push(ob); }
    out.push(FX.T.lockPlayer(x0 - 10, g, secs + 1, { y: true }));
    if (sp.from > x0) out.push(K.toggle(x0 - 16, g, false), K.toggle(sp.from, g, true));
    if (sp.to != null) out.push(K.toggle(sp.to, g, false)); }
  return out; }
module.exports = { trail, settings, VARIANTS };
