// tools/scenes/decochunk.js -- a scene script (make.js spec "scene") for the DECO CHUNK variants (tools/decochunk.js):
//   the level's own section effects and moments (tools/scenes/typefx.js), then the extras the variant asks for in
//   spec.decochunk, each one of our deco labs put on a real level for the first time (Evgeni 2026-11-29: "i never saw our
//   latest glow/structure effects/deco on blocks ( skeletons / birds / dunno ) being actually used effectively"):
//     light    {where, width, shape, opacity, pattern}  his best-rated block light (tools/decoround.js light(); the anim
//              lab's BASE "outside/6/round/0.5/all"), slants included, on one blending channel in the palette's glow
//     breathe  {per, lo, hi}  that light's opacity rising and falling on the beat (the anim lab's "breathe strong", his 4/10
//              "quiet solid vibes"); per in beats (default 2 beats up, 2 down)
//     spikeGlow true  spike-shaped halos (fake spike 1889) standing on each spike's own base, breathing with the blocks
//              ("radiate from the spike itself, not from the root"; anim round 2 "breathe + spike glow")
//     glow     a glow lab style by name (tools/glowlab.js STYLES: "top light", "inner rim", "neon", "lamps")
//     live     {horde: [{t0, t1, n}], flyby: [{t0, t1}], strafe: [{t0, t1}]}  living scenery (tools/livescene.js) placed
//              on the route spec.decochunk.route (a JSON file of the base level's run path: [{x, y}] per tick)
//     rgb      the light colour (default the first look palette's glow)
//   Deco only: no hitbox, no group on a play object, nothing locked to the player.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const K = require("../scenekit.js"), D = require("../structdesign.js"), B = require("../blockdesigns.js");
const SOLID = id => (id >= 1 && id <= 7) || id === 1338;
const CH_LIGHT = 1190, CH_HALO = 1191, CH_GL = [1192, 1193, 1194, 1195];   // free: livescene 1101-1140, effects 800-849, structdeco 912-963, signature 960+

module.exports = function (args) {
  const { spec, xOfT, objects } = args;
  const r0 = require("./typefx.js")(args);
  const out = (r0.objects || []).slice(); let header = r0.header || args.header;
  const V = spec.decochunk || {}, notes = [];
  const sec0 = ((spec.structures || {}).sections || [])[0] || {}, P0 = typeof sec0.pal === "object" ? sec0.pal : B.PAL[sec0.pal || "charred"] || B.PAL.fire;
  const rgb = V.rgb || (P0 && P0.glow) || [255, 110, 30];
  const g = spec.grid || { bpm: 120, t0: 0 }, beat = 60 / g.bpm, t0g = (g.t0 || 0) - (spec.offset || 0);
  const end = Math.max(...objects.map(o => o.x)) / 311.58 + 1;   // seconds, roughly (only for the trigger timeline's end)
  const blocks = objects.filter(o => SOLID(o.id)).map(o => ({ id: o.id, x: o.x, y: o.y }));
  const sts = blocks.length ? D.structures(blocks) : [];
  const defs = {}, blend = t => { t.props[17] = "1"; return t; };
  const beats = (every) => { const ts = []; for (let k = Math.ceil(-t0g / beat); t0g + k * beat < end; k += every) ts.push(t0g + k * beat); return ts.filter(t => t >= 0); };

  if (V.light) {
    const R = require("../decoround.js"), k = Object.assign({ where: "outside", width: 6, shape: "round", opacity: 0.5, pattern: "all" }, V.light);
    defs[CH_LIGHT] = { rgb, blend: true, opacity: +(k.opacity / 3).toFixed(3) };
    const n0 = out.length; for (const st of sts) R.light(st, out, k, CH_LIGHT);
    notes.push(`light ${k.where}/${k.width}/${k.shape}/${k.opacity}/${k.pattern}: ${out.length - n0} pieces on ${sts.length} structures`);
  }
  if (V.breathe && V.light) {   // up on one beat, down on the next pair: always on the music, never a flash
    const b = Object.assign({ per: 2, lo: 0.04, hi: 0.4 }, V.breathe === true ? {} : V.breathe), ts = beats(b.per);
    ts.forEach((t, i) => out.push(blend(K.colour(xOfT(t), CH_LIGHT, rgb, b.per * beat, i % 2 ? b.lo : b.hi))));
    notes.push(`breathe: ${ts.length} colour triggers, ${b.per} beats a swing, ${b.lo}-${b.hi}`);
  }
  if (V.spikeGlow) {
    defs[CH_HALO] = { rgb, blend: true, opacity: 0.2 };
    let n = 0;
    for (const h of objects) { if (![8, 39, 103].includes(h.id) || (h.rot || 0) % 360) continue;
      const sz = h.id === 39 ? 0.5 : h.id === 103 ? 0.7 : 1, base = h.y + (h.flipY ? 15 : -15) * sz;
      for (const [f, zo] of [[1.35, 2], [1.7, 1]]) { const s = f * sz, o = K.obj(1889, h.x, base + (h.flipY ? -15 : 15) * s, { ch: CH_HALO, z: "B1", zo, s, flipY: !!h.flipY }); if (o.props) delete o.props[155]; out.push(o); }
      n++; }
    const b = Object.assign({ per: 2, lo: 0.03, hi: 0.6 }, V.breathe && V.breathe !== true ? V.breathe : {});
    beats(b.per).forEach((t, i) => out.push(blend(K.colour(xOfT(t), CH_HALO, rgb, b.per * beat, i % 2 ? b.lo * 1.5 : b.hi))));
    notes.push(`spike glow: ${n} spikes`);
  }
  if (V.glow) {
    const G = require("../glowlab.js"), S = G.STYLES[V.glow]; if (!S) throw new Error("decochunk: no glow style " + V.glow);
    const L = { hot: CH_GL[0], soft: CH_GL[1], wash: CH_GL[2], dark: CH_GL[3] }, hi = (P0 && P0.hi) || [255, 200, 150], sh = (P0 && P0.shadow) || [6, 1, 2];
    Object.assign(defs, { [L.hot]: { rgb, blend: true, opacity: 0.8 }, [L.soft]: { rgb, blend: true, opacity: 0.4 }, [L.wash]: { rgb: hi, blend: true, opacity: 0.2 }, [L.dark]: { rgb: sh, opacity: 0.7 } });
    const C = { hi: 912 + B.ROLES.indexOf("hi") }, n0 = out.length;   // neon / lamps: the first palette's highlight (structdeco CH0 912 + its "hi" role)
    for (const st of sts) S.light(st, out, C, L);
    notes.push(`glow "${V.glow}": ${out.length - n0} pieces`);
  }
  if (V.live && V.route) {
    const FX = require("../effects.js"), LS = require("../livescene.js");
    const p = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8"));
    const ctx = FX.context({ path: p, grid: { t0: t0g, period: beat } }), sc = LS.scene({});
    for (const e of V.live.horde || []) out.push(...sc.horde(ctx, Object.assign({ objects }, e)));
    for (const e of V.live.flyby || []) out.push(...sc.flyby(ctx, Object.assign({ objects }, e)).objects);
    for (const e of V.live.strafe || []) out.push(...sc.strafe(ctx, Object.assign({ objects }, e)));
    header = sc.header(header);
    notes.push(`live: ${sc.events.map(e => `${e.kind} ${e.t0}-${e.t1} s${e.n != null ? " x" + e.n : ""}${e.open == null ? " (HIDDEN: no open band)" : ""}`).join(", ")}`);
  }
  header = K.channels(header, defs);
  for (const n of notes) console.log("   decochunk: " + n);
  return { objects: out, header };
};
