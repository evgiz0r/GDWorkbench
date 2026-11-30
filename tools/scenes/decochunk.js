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
//     wave     {per, rest, peak, rgb, speed}  movement INSIDE the structures (Evgeni 2026-11-30: "there is still no movement in
//              the structure (no moving wave, beats, something fiery)"): every block cell (and the designed floor rows) holds
//              a soft fiery glow at the same rest level -- one even tint, big walls and small blocks alike ("the structure is
//              not consistent in colour") -- and every `per` beats a wave of heat rolls through the view left to right,
//              column by column, and dies back slowly. One group per world column (5000+), triggers only near the view.
//              Round 6 ("the patterns on the structures are too soft, i dont see them"): the tint sat on T2 over the panel
//              seams; it is now on T1 zo 9, under the seams (zo 11), and rests at 0 (the even colour is the palette's own
//              base), so where the wave ends nothing changes colour (round 5's floor turned darker past its last column)
//     cracks   {share, seed}  glowing cracks through the rock and the floor, above the panel seams (tools/lavafall.js; round 6:
//              "i still dont see any clear patterns, its too soft"), breathing with the light when `breathe` is on
//     lava     {every, step, seed}  lava falls behind the gameplay where the view is empty, flowing down (tools/lavafall.js;
//              "some lava things flowing from top to bottom here and there in the structures especially where its empty")
//     fill     {seed}  background towers in empty views (tools/bgfill.js; Evgeni 2026-11-30: "some very empty sections"):
//              dark silhouettes of the rock on B2 with a lit outline and glowing windows, on the route's camera
//     rgb      the light colour (default the first look palette's glow)
//   Deco only: no hitbox, no group on a play object, nothing locked to the player.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const K = require("../scenekit.js"), D = require("../structdesign.js"), B = require("../blockdesigns.js");
const SOLID = id => (id >= 1 && id <= 7) || id === 1338;
const CH_LIGHT = 1190, CH_HALO = 1191, CH_GL = [1192, 1193, 1194, 1195], CH_WAVE = 1196, G_WAVE = 5000, CH_FILL = { body: 1197, edge: 1198, win: 1199 }, G_RUN = 4990,
  CH_CRACK = { core: 1170, glow: 1171 }, CH_LAVA = { lava: 1172, hot: 1173, splash: 1174, core: 1170 }, G_LAVA = 4980, CH_FOUNT = { dark: 1175, hot: 1176, white: 1177 }, G_FOUNT = 4984, G_CRACK = 4970;
const GDobj = id => require("../io.js").GD.objInfo(id);   // free: livescene 1101-1140, effects 800-849, structdeco 912-963, signature 960+

// his best light ("outside/6/round", decoround.js) puts 5 soft disks every 2 units of edge: 74k objects on a 26 s level. The
// same look from one STRETCHED disk per edge and ring (1764 scaled along the edge: radial falloff across it, rounded ends),
// and one per slope slant turned along it: ~2k objects. k.dense = the original disks
const RINGS = [1, 0.8, 0.6, 0.4, 0.2];
function capsules(st, out, k, ch) {
  const G = require("../glowlab.js"), R = k.width, z = k.where === "inside" ? "T1" : "B1", zo = k.where === "inside" ? 9 : 2;
  const off = k.where === "outside" ? R * 0.15 : k.where === "inside" ? -R * 0.9 - 2.4 : 0;
  for (const side of G.SIDES) for (const e of G.edgeLines(st, side)) {
    const n = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }[side], L = Math.max(e[2] - e[0], e[3] - e[1]);
    const cx = (e[0] + e[2]) / 2 + n[0] * off, cy = (e[1] + e[3]) / 2 + n[1] * off, along = side === "N" || side === "S";
    for (const f of RINGS) { const a = (L / 2 + R * f * 0.5) / 4, b = (R * f) / 4;
      out.push(K.obj(1764, cx, cy, { ch, z, zo, sx: along ? a : b, sy: along ? b : a })); }
  }
  if (k.pattern === "all" || k.pattern === "top") for (const h of D.hyps(st.S)) {
    if (k.pattern === "top" && !h.up) continue;
    const ax = -h.ny, ay = h.nx, rot = -Math.atan2(ay, ax) * 180 / Math.PI, mx = h.mx + st.ox - h.nx * R * 0.15, my = h.my + st.oy - h.ny * R * 0.15;
    for (const f of RINGS) out.push(K.obj(1764, mx, my, { ch, z: "B1", zo: 2, sx: (21.2 + R * f * 0.5) / 4, sy: (R * f) / 4, rot }));
  }
}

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
    const n0 = out.length;
    if (k.shape === "round" && !k.dense) for (const st of sts) capsules(st, out, k, CH_LIGHT); else for (const st of sts) R.light(st, out, k, CH_LIGHT);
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
  if (V.wave) {
    const w = Object.assign({ per: 4, rest: 0, peak: 1, speed: 700, rise: 0.35, fall: 1.4, opacity: 0.4 }, V.wave === true ? {} : V.wave), wrgb = w.rgb || [255, 140, 40];
    defs[CH_WAVE] = { rgb: wrgb, blend: true, opacity: w.opacity };
    const nFloor = +((spec.structures || {}).floor === true ? 4 : (spec.structures || {}).floor) || 0, cols = new Map();
    for (const b of blocks) if (b.id !== 1338) { const c = Math.floor(b.x / 30); (cols.get(c) || cols.set(c, []).get(c)).push(b.y); }
    const xs = objects.map(o => o.x), cMax = Math.ceil((Math.max(...xs) + 300) / 30);   // the wave rests at 0, so where it stops nothing shows; further would push the floor and the sky (and the level end) out
    if (nFloor) for (let c = Math.floor(-600 / 30); c <= cMax; c++) for (let r = 1; r <= nFloor; r++) (cols.get(c) || cols.set(c, []).get(c)).push(15 - r * 30);
    const cs = [...cols.keys()].sort((a, b) => a - b), gOf = c => G_WAVE + (c - cs[0]);
    if (gOf(cs[cs.length - 1]) > 9999) throw new Error("decochunk wave: groups past 9999");
    // one blending square per run of cells in the column, over the design (a soft disk per cell bled into round blobs
    // past the blocks and sat under the walls' interior): the same tint on every cell, big wall or small block
    for (const c of cs) { const ys = [...new Set(cols.get(c))].sort((a, b) => a - b); let i = 0;
      while (i < ys.length) { let j = i; while (j + 1 < ys.length && ys[j + 1] - ys[j] <= 30.5) j++;
        const y0 = ys[i] - 15, y1 = ys[j] + 15; out.push(K.obj(211, c * 30 + 15, (y0 + y1) / 2, { ch: CH_WAVE, z: "T1", zo: 9, sx: 1, sy: (y1 - y0) / 30, groups: [gOf(c)] })); i = j + 1; } }
    for (const c of cs) out.push(K.alpha(-30, gOf(c), w.rest, 0));
    // where the player is at time t, and the view's edges (the player sits ~30% in from the left of a ~570 wide view)
    let n = 0;
    for (const t0 of beats(w.per)) { const xl = xOfT(t0) - 170;
      for (const c of cs) { const xc = c * 30 + 15; if (xc < xl - 30) continue;
        const tc = t0 + (xc - xl) / w.speed; if (xc > xOfT(tc) + 900) break;   // run well past the view: a wave that stopped in view left a hard edge
        out.push(K.alpha(xOfT(tc), gOf(c), w.peak, w.rise), K.alpha(xOfT(tc + w.rise), gOf(c), w.rest, w.fall)); n += 2; } }
    notes.push(`wave: ${cs.length} columns, ${n} alpha triggers, every ${w.per} beats, rest ${w.rest}`);
  }
  // the mountains glow on the beat (Evgeni 2026-11-30: "maybe can try some small pulses on those mountains"): hellsky's
  // o.pulse copies of the ranges, on channel 1159, lifted on a beat and let go over the next
  if (V.skyPulse) {
    const b = Object.assign({ per: 1, lo: 0.04, hi: 0.3, ch: 1159 }, V.skyPulse === true ? {} : V.skyPulse), prgb = b.rgb || [255, 120, 50], ts = beats(b.per);
    ts.forEach(t => out.push(blend(K.colour(xOfT(t), b.ch, prgb, 0.05, b.hi)), blend(K.colour(xOfT(t + 0.06), b.ch, prgb, b.per * beat * 0.8, b.lo))));
    // and the sky itself (Evgeni 2026-11-30 on v5.3 in GD: the background does not pulse; GDLM 97 motion lab: no sky pulse in
    // GD, the blending copy above sits under the mountains' plain pieces of its layer, so only their peaks show it): the hell
    // sky's horizon and far / mid ranges (plain channels 1150-1152, tools/hellsky.js) lit towards the pulse colour on the beat
    // and back, colour triggers on plain channels, which GD draws as the viewer does
    const base = c => { const m = /(^|,)kS38,([^,]*)/.exec(header || ""); if (!m) return null; const d = m[2].split("|").find(x => new RegExp("(^|_)6_" + c + "(_|$)").test(x)); if (!d) return null;
      const a = d.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = +a[i + 1]; return [f[1], f[2], f[3]]; };
    const lit = (c, k) => c.map((v, i) => Math.round(v + (prgb[i] - v) * k));
    let nsky = 0;
    for (const [c, k] of b.sky === false ? [] : [[1150, b.skyK ?? 0.3], [1151, b.farK ?? 0.4], [1152, b.midK ?? 0.3]]) { const c0 = base(c); if (!c0) continue;
      ts.forEach(t => { out.push(K.colour(xOfT(t), c, lit(c0, k), 0.05), K.colour(xOfT(t + 0.06), c, c0, b.per * beat * 0.8)); nsky += 2; }); }
    notes.push(`sky pulse: ${ts.length} beats, ${b.lo}-${b.hi}${nsky ? `, the sky and far / mid ranges lit with it (${nsky} colour triggers)` : " (no hell sky channels in the header: only the blending copy)"}`);
  }
  if (V.live && V.route) {
    const FX = require("../effects.js"), LS = require("../livescene.js");
    const p = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8"));
    const ctx = FX.context({ path: p, grid: { t0: t0g, period: beat } }), sc = LS.scene({});
    for (const e of V.live.horde || []) out.push(...sc.horde(ctx, Object.assign({ objects }, e)));
    // a dense level has no clear strip of sky for a whole fly-by (livescene openBand); then the dragon flies a fixed line in
    // view above the route's highest point there, behind everything (a background silhouette may pass behind blocks)
    const sky = e => { if (e.y != null || LS.openBand(ctx, objects, e.t0, e.t1, e.h ?? 62, "high", 35, 0.4)) return e;
      let hi = -1e9; for (let t = e.t0; t <= e.t1; t += 0.1) hi = Math.max(hi, ctx.yAt(t)); return Object.assign({}, e, { y: hi + (e.above ?? 120) }); };
    for (const e of V.live.flyby || []) out.push(...sc.flyby(ctx, Object.assign({ objects }, sky(e))).objects);
    for (const e of V.live.strafe || []) out.push(...sc.strafe(ctx, Object.assign({ objects }, sky(e))));
    header = sc.header(header);
    notes.push(`live: ${sc.events.map(e => `${e.kind} ${e.t0}-${e.t1} s${e.n != null ? " x" + e.n : ""}${e.open == null ? " (no open band: fixed line at y " + Math.round(e.y) + ")" : ""}`).join(", ")}`);
  }
  if (V.cracks || V.lava || V.fountains) {
    const LF = require("../lavafall.js"), nF = +((spec.structures || {}).floor === true ? 4 : (spec.structures || {}).floor) || 0;
    const cells = blocks.filter(b => b.id !== 1338).slice(), xMax = Math.max(...blocks.map(b => b.x)) + 240;   // the floor's cracks stop with the wave: further would push the deco floor, the sky and the level's end out
    for (let c = -20; c <= Math.ceil(xMax / 30); c++) for (let r = 1; r <= nF; r++) cells.push({ x: c * 30 + 15, y: 15 - r * 30 });
    if (V.cracks) { const C = V.cracks === true ? {} : V.cracks;
      defs[CH_CRACK.core] = { rgb: C.core || [255, 200, 90], blend: true }; defs[CH_CRACK.glow] = { rgb: C.glow || rgb, blend: true, opacity: 0.55 };
      const gEnd = Math.max(...objects.filter(q => SOLID(q.id)).map(q => q.x));
      const r = LF.cracks(cells, { ch: CH_CRACK, seed: C.seed || 5, share: C.share, group: C.flow === false ? null : G_CRACK, times: [0, end], xOfT, step: C.step || beat * 2, endX: gEnd + 240 }); out.push(...r.objects); notes.push(...r.notes); }
    if (V.lava && V.route) { const Lv = V.lava === true ? {} : V.lava, p = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8"));
      defs[CH_LAVA.lava] = { rgb: [255, 120, 30] }; defs[CH_LAVA.hot] = { rgb: [255, 80, 20], blend: true, opacity: 0.35 };
      defs[CH_LAVA.splash] = { rgb: [255, 150, 50], blend: true, opacity: 0.6 }; defs[CH_CRACK.core] = defs[CH_CRACK.core] || { rgb: [255, 200, 90], blend: true };
      const gEnd = Math.max(...objects.filter(q => SOLID(q.id)).map(q => q.x));
      const r = LF.falls({ route: p, cells, ch: CH_LAVA, group: G_LAVA, times: [0, end], xOfT, seed: Lv.seed || 9, every: Lv.every, step: Lv.step || beat * 2, endX: gEnd });
      out.push(...r.objects); notes.push(...r.notes); }
    if (V.fountains && V.route) { const Fo = V.fountains === true ? {} : V.fountains, p = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8"));
      defs[CH_FOUNT.dark] = { rgb: Fo.dark || [205, 52, 12], opacity: 0.75 }; defs[CH_FOUNT.hot] = { rgb: Fo.hot || [255, 205, 90], blend: true, opacity: 1 };
      defs[CH_FOUNT.white] = { rgb: [255, 240, 190], blend: true, opacity: 0.6 };
      const gEnd = Math.max(...objects.filter(q => SOLID(q.id)).map(q => q.x));
      // every block, slope and hazard: a fountain keeps a clear margin round them (Evgeni 2026-11-30 in GD: "like a big mess in
      // that area" -- a fountain behind a floating block and saws, all one orange)
      const OBJ = require("../../lib/objects.js"), play = objects.filter(q => ["solid", "slope", "hazard"].includes((OBJ.objInfo(q.id) || {}).kind)).map(q => ({ x: q.x, y: q.y }));
      const r = LF.fountains({ route: p, cells, play, ch: CH_FOUNT, group: G_FOUNT, times: [0, end], xOfT, seed: Fo.seed || 13, every: Fo.every || 9, step: Fo.step || beat * 2, endX: gEnd });
      out.push(...r.objects); notes.push(...r.notes); }
  }
  if (V.fill && V.route) {
    const BF = require("../bgfill.js"), F = V.fill === true ? {} : V.fill;
    const p = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8"));
    const pdeep = (P0 && P0.deep) || [98, 26, 16], dk = (c, k) => c.map(v => Math.round(v * k));
    defs[CH_FILL.body] = { rgb: F.body || dk(pdeep, 0.55) }; defs[CH_FILL.edge] = { rgb: F.edge || dk(rgb, 0.55) };
    defs[CH_FILL.win] = { rgb: F.win || rgb, blend: true, opacity: 0.85 };
    const gEnd = Math.max(...objects.filter(q => SOLID(q.id) || (GDobj(q.id) || {}).kind === "hazard").map(q => q.x));   // the last gameplay
    const r = BF.fill({ route: p, objects, ch: CH_FILL, seed: F.seed || 44, endX: gEnd, runout: { x0: gEnd, group: G_RUN } });
    out.push(...r.objects); notes.push(...r.notes);
  }
  header = K.channels(header, defs);
  for (const n of notes) console.log("   decochunk: " + n);
  return { objects: out, header };
};
