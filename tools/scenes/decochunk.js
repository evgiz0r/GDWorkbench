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
//     cracks   {share, seed, shake}  glowing cracks through the rock and the floor, above the panel seams (share 0.4 by
//              default; shake: true | {per beats, amp units, mode "turns" | "all"} = the lines jolt on the beat; tools/lavafall.js; round 6:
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
const CH_TEXL = 1189, CH_BOARD = 1188, CH_LIGHT = 1190, CH_HALO = 1191, CH_GL = [1192, 1193, 1194, 1195], CH_WAVE = 1196, G_WAVE = 5000, CH_FILL = { body: 1197, edge: 1198, win: 1199 }, G_RUN = 4990,
  CH_CRACK = { core: 1170, glow: 1171 }, CH_LAVA = { lava: 1172, hot: 1173, splash: 1174, core: 1170 }, G_LAVA = 4980, CH_FOUNT = { dark: 1175, hot: 1176, white: 1177 }, G_FOUNT = 4984, G_CRACK = 4970;
const GDobj = id => require("../io.js").GD.objInfo(id);   // free: livescene 1101-1140, effects 800-849, structdeco 912-963, signature 960+

// his best light ("outside/6/round", decoround.js) puts 5 soft disks every 2 units of edge: 74k objects on a 26 s level. The
// same look from one STRETCHED disk per edge and ring (1764 scaled along the edge: radial falloff across it, rounded ends),
// and one per slope slant turned along it: ~2k objects. k.dense = the original disks
const RINGS = [1, 0.8, 0.6, 0.4, 0.2];
// THE 3D GLOWS TOO (Evgeni 2026-11-30, ThroughHell: "its glowing only on the front and all its other sections look dim", "the
// 3d behind looks weak without any glow or impact"): with a depth effect (`d` units pushed up-right, structdesign.js depth())
// the halo of the top and right edges goes round the BACK edge the side faces end on (the structure's real silhouette), a
// soft wash lies on the lit faces themselves, and a hot thin line runs along the far rim; the front's left and bottom halos
// stretch up / right along the depth so the outline is one closed glow
function capsules(st, out, k, ch, d = 0) {
  const G = require("../glowlab.js"), R = k.width, z = k.where === "inside" ? "T1" : "B1", zo = k.where === "inside" ? 9 : 2;
  // a small piece (a slab, a floating block, 3 x 3 cells or less) gets one round glow, smaller than the edge halo (Evgeni
  // 2026-11-30: the square halo round a block above the ground "feels too strong and too squary ... much more small, or radial")
  { const cs = [...st.S].map(q => q.split(",").map(Number)); if (cs.length && k.where !== "inside") {
    const xs = cs.map(c => c[0]), ys = cs.map(c => c[1]), w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
    if (w <= 3 && h <= 3) { const ox = st.ox != null ? st.ox : (st.x0 || 0), oy = st.oy != null ? st.oy : 0;
      const cx = ox + (Math.min(...xs) + w / 2) * 30 + d / 2, cy = oy + (Math.min(...ys) + h / 2) * 30 + d / 2, rad = Math.max(w, h) * 15 + R * 0.5;
      for (const f of [1, 0.6]) out.push(K.obj(1764, cx, cy, { ch, z, zo, s: (rad * (0.55 + 0.45 * f)) / 4 * 0.42 }));   // two soft rings: five stacked blazed white (\"too bright compared to the surrounding\")
      return; } } }
  const off = k.where === "outside" ? R * 0.15 : k.where === "inside" ? -R * 0.9 - 2.4 : 0, back = k.where !== "inside" && d > 0;
  for (const side of G.SIDES) for (const e of G.edgeLines(st, side)) {
    const n = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }[side], far = back && (side === "N" || side === "E");
    const L = Math.max(e[2] - e[0], e[3] - e[1]), along = side === "N" || side === "S";
    const sh = far ? d : 0;   // far edges: out to the back
    const cx = (e[0] + e[2]) / 2 + n[0] * off + sh, cy = (e[1] + e[3]) / 2 + n[1] * off + sh;
    for (const f of RINGS) { const a = (L / 2 + R * f * 0.5) / 4, b = (R * f) / 4;
      out.push(K.obj(1764, cx, cy, { ch, z, zo, sx: along ? a : b, sy: along ? b : a })); }
    // near edges end in a DIAGONAL up-right along the depth, front corner to back corner (the bottom edge at its right
    // end, the left edge at its top): stretched straight along the edge they stuck out past the silhouette as two
    // spikes, top-left and bottom-right (Evgeni 2026-11-30: "some wierd spikes coming out on the top left and bottom right")
    if (back && !far && (side === "S" || side === "W")) {
      const qx = side === "S" ? e[2] : e[0], qy = side === "S" ? e[1] : e[3], dn = side === "S" ? [0.7071, -0.7071] : [-0.7071, 0.7071];
      const mx = qx + d / 2 + dn[0] * off, my = qy + d / 2 + dn[1] * off, Ld = d * Math.SQRT2;
      for (const f of RINGS) out.push(K.obj(1764, mx, my, { ch, z, zo, sx: (Ld / 2 + R * f * 0.5) / 4, sy: (R * f) / 4, rot: 315 })); }
    if (far) {   // the wash on the lit face (between the front edge and the back one) and the hot rim at the back
      const wx = (e[0] + e[2]) / 2 + d / 2, wy = (e[1] + e[3]) / 2 + d / 2, wa = (L / 2 + d / 2) / 4, wb = (d * 1.6) / 4;
      out.push(K.obj(1764, wx, wy, { ch, z: "B1", zo: 3, sx: along ? wa : wb, sy: along ? wb : wa }));
      const ra = (L / 2 + 1) / 4, rb = 2.2 / 4;
      out.push(K.obj(1764, cx - n[0] * off, cy - n[1] * off, { ch, z: "B1", zo: 3, sx: along ? ra : rb, sy: along ? rb : ra }));
    }
  }
  if (k.pattern === "all" || k.pattern === "top") for (const h of D.hyps(st.S)) {
    if (k.pattern === "top" && !h.up) continue;
    const ax = -h.ny, ay = h.nx, rot = -Math.atan2(ay, ax) * 180 / Math.PI, mx = h.mx + st.ox - h.nx * R * 0.15, my = h.my + st.oy - h.ny * R * 0.15;
    for (const f of RINGS) out.push(K.obj(1764, mx, my, { ch, z: "B1", zo: 2, sx: (21.2 + R * f * 0.5) / 4, sy: (R * f) / 4, rot }));
  }
}

// a run path [{x, y}] from the build's planned presses (spec.seedPresses, tools/seedsolve.js) on the level's gameplay, written
// to local/decochunk/<name>.auto.route.json; past a death the path goes on flat at the last height (a ghost), so the extras
// placed on it never stop early. No seeds: a flat ghost at the first section's floor.
function autoRoute(spec, objects, header) {
  const { GD } = require("../io.js"), SS = require("../seedsolve.js"), slug = String(spec.name || "level").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const play = objects.filter(o => { const k = (GD.objInfo(o.id) || {}).kind; return k && k !== "decoration" && k !== "deco"; });
  const w = GD.makeWorld(play, header || ""), ev = spec.seedPresses && spec.seedPresses.length ? SS.seedEvents(SS.timed(w, spec.seedPresses)) : [];
  let p = []; try { const run = GD.run(w, ev); p = run.path.map(q => ({ x: +GD.progressX(q).toFixed(1), y: +q.y.toFixed(1) })); } catch (e) {}
  const xEnd = Math.max(...play.map(o => o.x)) + 300, last = p[p.length - 1] || { x: 0, y: 75 }, dx = 10.4;
  for (let x = last.x + dx; x < xEnd; x += dx) p.push({ x: +x.toFixed(1), y: last.y });
  const f = path.join(ROOT, "local", "decochunk", slug + ".auto.route.json"); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(p));
  console.log(`   decochunk: route from ${ev.length / 2} planned presses, ${p.length} ticks -> ${path.relative(ROOT, f)}`);
  return path.relative(ROOT, f);
}
module.exports = function (args) {
  const { spec, xOfT, objects } = args;
  const r0 = require("./typefx.js")(args);
  const out = (r0.objects || []).slice(); let header = r0.header || args.header;
  const V = Object.assign({}, spec.decochunk || {}), notes = [];
  // PER SECTION (tools/sectionlook.js, Evgeni 2026-11-30: "each section might have its unique items or deco"): V.sections =
  // [{x0, x1, extras: [...]}]; an extra runs where some section asks for it and its pieces / triggers are kept only inside
  // those sections. The hell sky's own colour fades between sections stay (the sky pulse then lights only its blending copy).
  const SECX = V.sections && V.sections.length ? V.sections : null, EXTRAS = ["light", "breathe", "spikeGlow", "glow", "wave", "skyPulse", "cracks", "lava", "fountains", "fill"];
  if (SECX) for (const e of EXTRAS) { const want = SECX.some(q => (q.extras || []).some(x => x === e || x.startsWith(e + ":"))); V[e] = want ? (V[e] && V[e] !== false ? V[e] : (e === "glow" ? "top light" : true)) : false; }
  if (SECX && V.skyPulse) V.skyPulse = Object.assign({}, V.skyPulse === true ? {} : V.skyPulse, { sky: false });
  // THE BOARD TAKES THEIR PLACE (Evgeni's pick 2026-12-11, C): with a screen-wide board the halo light round the structures,
  // its breathe, the fiery wave through them and the lava fountains go (the fountains "just look like hazards"; the rest is the
  // board's job now, and a dressed level must fit GD's 40k object cap). spec.contrast.keep = ["fountains", ...] keeps some.
  { const C0 = require("../structdeco.js").contrastOf(spec);
    if (C0 && C0.board) { const keep = new Set(C0.keep || []), off = ["light", "breathe", "wave", "fountains", "cracks", "lava", "glow"].filter(e => V[e] && !keep.has(e));
      for (const e of off) V[e] = false; if (off.length) notes.push(`board: ${off.join(", ")} off (the board lights the screen; contrast.keep brings one back)`); } }
  if (SECX && V.breathe && !V.light) V.light = { where: "outside", width: 3, shape: "round", opacity: 0.3, pattern: "all" };
  const cut = (name, n0) => { if (!SECX) return; const R = SECX.filter(q => (q.extras || []).includes(name) || (name === "light" && (q.extras || []).includes("breathe")));
    // the first section runs on to the left of the level and the last to its end (Evgeni 2026-12-02, deco workbook: "there is a
    // black thingy in the start, all the structure should have the same orange color" -- the first view shows the floor left of
    // x 0, and an extra cut at section 0's x0 left those columns without it)
    const x0all = Math.min(...SECX.map(q => q.x0)), x1all = Math.max(...SECX.map(q => q.x1)), lo = q => q.x0 <= x0all ? -1e9 : q.x0 - 15, hi = q => q.x1 >= x1all ? 1e9 : q.x1 + 15;
    const kept = out.splice(n0).filter(o => R.some(q => o.x >= lo(q) && o.x < hi(q))); out.push(...kept); };
  // the route the extras need (lava, fountains, fill): V.route, or "auto" = the build's planned presses replayed on its gameplay
  if (V.route === "auto" || (!V.route && (V.lava || V.fountains || V.fill || V.live))) V.route = autoRoute(spec, objects, args.header);
  const sec0 = ((spec.structures || {}).sections || [])[0] || {}, P0 = typeof sec0.pal === "object" ? sec0.pal : B.PAL[sec0.pal || "charred"] || B.PAL.fire;
  const rgb = V.rgb || (P0 && P0.glow) || [255, 110, 30];
  const g = spec.grid || { bpm: 120, t0: 0 }, beat = 60 / g.bpm, t0g = (g.t0 || 0) - (spec.offset || 0);
  const end = Math.max(...objects.map(o => o.x)) / 311.58 + 1;   // seconds, roughly (only for the trigger timeline's end)
  const blocks = objects.filter(o => SOLID(o.id)).map(o => ({ id: o.id, x: o.x, y: o.y, props: o.props }));
  const sts = blocks.length ? D.structures(blocks) : [];
  const defs = {}, blend = t => { t.props[17] = "1"; return t; };
  const beats = (every) => { const ts = []; for (let k = Math.ceil(-t0g / beat); t0g + k * beat < end; k += every) ts.push(t0g + k * beat); return ts.filter(t => t >= 0); };

{ const n0_light = out.length;
    if (V.light) {
    const R = require("../decoround.js"), k = Object.assign({ where: "outside", width: 6, shape: "round", opacity: 0.5, pattern: "all" }, V.light);
    defs[CH_LIGHT] = { rgb, blend: true, opacity: +(k.opacity / 3).toFixed(3) };
    const n0 = out.length;
    let secs = []; try { secs = spec.structures ? require("../structdeco.js").normalise(spec.structures, spec).secs : []; } catch (e) {}   // the theme presets fill in each section's effects
    const depthAt = x => { let q = secs[0] || {}; for (const s of secs) if (s.from * 30 <= x + 15) q = s; const fx = [].concat(q.effects || []).join("+");
      return /long depth/.test(fx) ? 14 : /depth/.test(fx) ? 7 : 0; };
    const xOf = st => Math.min(...require("../glowlab.js").edgeLines(st, "W").map(e => e[0]));
    if (k.shape === "round" && !k.dense) for (const st of sts) capsules(st, out, k, CH_LIGHT, depthAt(xOf(st))); else for (const st of sts) R.light(st, out, k, CH_LIGHT);
    notes.push(`light ${k.where}/${k.width}/${k.shape}/${k.opacity}/${k.pattern}: ${out.length - n0} pieces on ${sts.length} structures`);
  }
  cut('light', n0_light); }
{ const n0_breathe = out.length;
    if (V.breathe && V.light) {   // up on one beat, down on the next pair: always on the music, never a flash
    const b = Object.assign({ per: 2, lo: 0.04, hi: 0.4 }, V.breathe === true ? {} : V.breathe), ts = beats(b.per);
    ts.forEach((t, i) => out.push(blend(K.colour(xOfT(t), CH_LIGHT, rgb, b.per * beat, i % 2 ? b.lo : b.hi))));
    notes.push(`breathe: ${ts.length} colour triggers, ${b.per} beats a swing, ${b.lo}-${b.hi}`);
  }
  cut('breathe', n0_breathe); }
{ const n0_spikeGlow = out.length;
    if (V.spikeGlow) {
    defs[CH_HALO] = { rgb, blend: true, opacity: 0.2 };
    let n = 0;
    // a 3D spike (spikedesign.js prism: solid side faces, from the deco pass after this scene) gets no flat halo copies: over its side they read as "two 2d spikes"
    // (Evgeni 2026-12-03)
    const is3d = (() => { const f = require("../structdeco.js").depthAt(spec); return h => f(h.x); })();
    let n3 = 0;
    for (const h of objects) { if (![8, 39, 103].includes(h.id) || (h.rot || 0) % 360) continue;
      if (is3d(h)) { n3++; continue; }
      const sz = h.id === 39 ? 0.5 : h.id === 103 ? 0.7 : 1, base = h.y + (h.flipY ? 15 : -15) * sz;
      for (const [f, zo] of [[1.35, 2], [1.7, 1]]) { const s = f * sz, o = K.obj(1889, h.x, base + (h.flipY ? -15 : 15) * s, { ch: CH_HALO, z: "B1", zo, s, flipY: !!h.flipY }); if (o.props) delete o.props[155]; out.push(o); }
      n++; }
    const b = Object.assign({ per: 2, lo: 0.03, hi: 0.6 }, V.breathe && V.breathe !== true ? V.breathe : {});
    beats(b.per).forEach((t, i) => out.push(blend(K.colour(xOfT(t), CH_HALO, rgb, b.per * beat, i % 2 ? b.lo * 1.5 : b.hi))));
    notes.push(`spike glow: ${n} spikes (${n3} 3D spikes left without)`);
  }
  cut('spikeGlow', n0_spikeGlow); }
{ // a glow style per section (Evgeni 2026-11-30: "different effects on the blocks"): a section's extras may name its own
  // style as "glow:<style>" (sectionlook.js materials); plain "glow" = V.glow; each style is cut to the sections that want it
  const styles = SECX ? [...new Set(SECX.flatMap(q => (q.extras || []).filter(e => e === "glow" || e.startsWith("glow:")).map(e => e === "glow" ? (V.glow || "top light") : e.slice(5))))] : V.glow ? [V.glow] : [];
  const G = require("../glowlab.js"), L = { hot: CH_GL[0], soft: CH_GL[1], wash: CH_GL[2], dark: CH_GL[3] }, hi = (P0 && P0.hi) || [255, 200, 150], sh = (P0 && P0.shadow) || [6, 1, 2];
  if (styles.length) Object.assign(defs, { [L.hot]: { rgb, blend: true, opacity: 0.8 }, [L.soft]: { rgb, blend: true, opacity: 0.4 }, [L.wash]: { rgb: hi, blend: true, opacity: 0.2 }, [L.dark]: { rgb: sh, opacity: 0.7 } });
  for (const style of styles) { const S = G.STYLES[style]; if (!S) throw new Error("decochunk: no glow style " + style);
    const C = { hi: 912 + B.ROLES.indexOf("hi") }, n0 = out.length;   // neon / lamps: the first palette's highlight (structdeco CH0 912 + its "hi" role)
    for (const st of sts) S.light(st, out, C, L);
    if (SECX) { const R = SECX.filter(q => (q.extras || []).some(e => e === "glow:" + style || (e === "glow" && (V.glow || "top light") === style)));
      const keep = out.splice(n0).filter(o2 => R.some(q => o2.x >= (q.x0 <= Math.min(...SECX.map(r => r.x0)) ? -1e9 : q.x0 - 15) && o2.x <= (q.x1 >= Math.max(...SECX.map(r => r.x1)) ? 1e9 : q.x1 + 15))); out.push(...keep); }
    notes.push(`glow "${style}": ${out.length - n0} pieces`); }
}
{ const n0_wave = out.length;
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
    // slopes light up with their column (Evgeni 2026-11-30, ash wastes: "still some black on slope" -- the wave skipped the
    // slope blocks, so on a dark material each slope cell stayed charcoal while the squares around it glowed): a triangle in
    // the slope's own turn, in the group of its column
    for (const b of blocks) if (b.id === 1338) { const c = Math.floor(b.x / 30); if (!cols.has(c)) continue;
      out.push(K.obj(693, b.x, b.y, { ch: CH_WAVE, z: "T1", zo: 9, flipX: !!+(b.props && b.props[4]), flipY: !!+(b.props && b.props[5]), groups: [gOf(c)] })); }
    for (const c of cs) out.push(K.alpha(-30, gOf(c), w.rest, 0));
    // where the player is at time t, and the view's edges (the player sits ~30% in from the left of a ~570 wide view)
    let n = 0;
    // no sweep at the very start (Evgeni 2026-11-30, W10 forge ruins at 0 s: half the floor lit, half dark): a sweep that
    // begins with the level fires every trigger the player is already past at once, so the columns ahead flash on together
    for (const t0 of beats(w.per).filter(t => t >= (w.from ?? 1))) { const xl = xOfT(t0) - 170;
      for (const c of cs) { const xc = c * 30 + 15; if (xc < xl - 30) continue;
        const tc = t0 + (xc - xl) / w.speed; if (xc > xOfT(tc) + 900) break;   // run well past the view: a wave that stopped in view left a hard edge
        out.push(K.alpha(xOfT(tc), gOf(c), w.peak, w.rise), K.alpha(xOfT(tc + w.rise), gOf(c), w.rest, w.fall)); n += 2; } }
    notes.push(`wave: ${cs.length} columns, ${n} alpha triggers, every ${w.per} beats, rest ${w.rest}`);
  }
  cut('wave', n0_wave); }
  // texfx: a light layer over the structures moves as a fixed shape (Evgeni 2026-11-30: a dip sliding along columns felt
  // "stuck sometimes and moves on very big structures"; "strips, or chess style, or up down ... with clear visibility";
  // then "can do many variances of those and probably all ok"). One blending square per block cell (squares, slope
  // triangles, the floor rows) in a group of EVERY pattern family by its cell (column, row, chess, big chess, row pairs,
  // diagonal, anti-diagonal). An object's opacity is the product of its groups', so a family not in use rests at 1 and
  // only the playing one shapes the light. Straight stripes (strips, stripsleft) are kept but out of the defaults: Evgeni
  // 2026-11-30 "stright stripes are a bit weak for me". Styles (PATTERNS below): chess, bigchess, rowswap, colswap, strips, stripsleft,
  // rise, fall, updown, diagonal, antidiag, breathe. texfx: "<style>" | {style: [styles...], every: bars} = the styles
  // take turns, one per `every` bars (default 4), so a section's motion changes with the music's phrases.
  // per section (sectionlook "new" with worlds): each section's own motion {style, every, step, opacity} plays over its span
  const SECM = SECX ? SECX.filter(q => q.motion && q.motion.style) : [];
  if (SECM.length && !V.texfx) V.texfx = { style: [...new Set(SECM.flatMap(q => [].concat(q.motion.style)))], opacity: Math.max(...SECM.map(q => +q.motion.opacity || 0.2)) };
  // CONTRAST (Evgeni 2026-12-11 on Hellgate 1:30 v11: "the patterns on the structures are barely visible and seem to be moving
  // very slow, it feels just not fast paced"; "as if the whole screen is one big board with holes"): spec.contrast =
  // {pace, board, hazards} -- pace: the light steps every half beat, rests near dark (so the step reads) and is near full
  // strength; board: the same light pattern on a screen-wide board of background tiles behind the play ("bands" = sweeping
  // bands instead of the section's styles); hazards: tools/structdeco.js gives the hazards their own colours (black = danger,
  // or a reserved hue). The background's black towers and white-hot fountains go: black and white-hot belong to hazards only.
  const CT = require("../structdeco.js").contrastOf(spec);   // C by default on dressed levels (Evgeni's pick 2026-12-11)
  if (CT && CT.board === "bands" && SECM.length) SECM.forEach(q => { q.motion = Object.assign({}, q.motion, { style: ["diagonal", "rise", "antidiag", "fall"] }); });
  if (V.texfx) { const st = Object.assign({}, typeof V.texfx === "string" ? { style: V.texfx } : V.texfx), M8 = v => ((v % 8) + 8) % 8, P2 = v => ((v % 2) + 2) % 2;
    // ONE BOARD (Evgeni 2026-12-02, deco workbook: "it should be consistent, as if the whole board is full of bricks"; "if there
    // is a block or the screen, it should be part of the pattern ... you project the pattern only the existing blocks, that
    // way you dont skip any"): every family is a function of the world cell, the same for every structure, island or floor
    // row, and the row family counts ABSOLUTE rows over the cells' whole height (it was row mod 8, so a band sweep reached
    // the 8th row and showed again from the bottom: "it stops in the middle instead of going over all the structure blocks")
    const nFloor = +((spec.structures || {}).floor === true ? 4 : (spec.structures || {}).floor) || 0, cells = new Map();
    for (const b of blocks) cells.set(Math.floor(b.x / 30) + "," + Math.floor(b.y / 30), b);
    const xs = objects.map(o => o.x), cMax = Math.ceil((Math.max(...xs) + 300) / 30);
    if (nFloor) for (let c = -20; c <= cMax; c++) for (let r = 1; r <= nFloor; r++) { const k = c + "," + (-r); if (!cells.has(k)) cells.set(k, { id: 1, x: c * 30 + 15, y: 15 - r * 30 }); }
    const RS = [...cells.keys()].map(k => +k.split(",")[1]), R0 = Math.max(-nFloor, Math.min(...RS)), NR = Math.max(1, Math.min(40, Math.max(...RS) - R0 + 1)), RI = r => Math.max(0, Math.min(NR - 1, r - R0));
    const FAM = { col: [(c, r) => M8(c), 8], row: [(c, r) => RI(r), NR], chess: [(c, r) => P2(c + r), 2], big: [(c, r) => P2((c >> 1) + (r >> 1)), 2],
      rows: [(c, r) => P2(r >> 1), 2], cols: [(c, r) => P2(c >> 1), 2], diag: [(c, r) => M8(c + r), 8], anti: [(c, r) => M8(c - r), 8] };
    const FB = {}; let g0 = 6230; for (const f of Object.keys(FAM)) { FB[f] = g0; g0 += FAM[f][1]; }
    if (g0 > 9999) throw new Error("texfx groups past 9999");
    // glide, never blink (Evgeni 2026-11-30: "as long as the movement is cohesive and not jumpy"): each step fades in over
    // ~40% of its own length and out over ~70%, so the light flows from cell to cell instead of snapping
    // ALWAYS RUNNING (Evgeni 2026-12-02: "always some pattern running ... it stops sometimes and kills the flow, needs to be
    // constant"; "nothing happens on the structure in the start"): an "off" cell rests at LO (st.lo, 0.3 of the peak), never
    // dark, the layer is on from the first tick, and a pattern hands over to the next at LO -- no dark gap between them
    if (CT && CT.pace) { st.lo = st.lo != null ? st.lo : 0.06; st.opacity = Math.max(st.opacity || 0, 0.85); st.rgb = st.rgb || CT.light || [255, 150, 70]; }   // the light in the fire hue, never white: white-hot is the hazards' edge
    const PACE = CT && CT.pace ? (CT.pace === true ? 2 : +CT.pace) : 1;   // steps per beat
    const peak = st.peak || 1, LO = st.lo != null ? st.lo : 0.3 * peak, bar = beat * 4, dur = st.dur || Math.max(0.15, 0.4 * (st.step || 1) * beat), durOff = st.dur ? st.dur * 2 : Math.max(0.25, 0.7 * (st.step || 1) * beat);
    // VIBRANT, A QUARTER LIT AT ALL TIMES (Evgeni 2026-12-03 on part 1: "still nothing happens in the start, no effects. they
    // should always be on the screen somehow, ideally the pattern should be like at least on like 1/4 of the blocks ... always
    // ... some repeating pattern that we always see ... needs to be fully vibrant from the start"): the layer at 0.55 at least
    // (0.3 read as nothing), every style keeps 1/4+ of the cells at peak at every moment (the band repeats every 8 rows, 3 lit;
    // breathe rests at 0.65), and the first pattern is already in its first step at the level's start. Check: tools/islandmotion.js DIM
    defs[CH_TEXL] = { rgb: st.rgb || [255, 190, 120], blend: true, opacity: Math.max(0.55, st.opacity || 0.55) };
    // ISLANDS (Evgeni 2026-12-02: "i want the blocks in the middle to be part of the movements on the structure. if something
    // moves on them but not on the blocks themselves which are on air or something, it looks wierd"): st.islands = "unit" (default) --
    // a floating structure (no cell on the ground row, so not one with the floor) lights as ONE piece on the beat (the two
    // halves of the islands take turns), instead of carrying a slice of the world-wide pattern. The SAME evening he asked for
    // the opposite reading ("as if the whole board is full of bricks"): the default is "world" again (the island carries its
    // slice of the one board pattern), "unit" stays as an option
    const isIsland = cs => cs.length <= 60 && Math.max(...cs.map(c => c[1])) - Math.min(...cs.map(c => c[1])) < 3;   // a strip or a small piece; a big floating structure keeps the pattern (it is a structure, not a block in the middle)
    const ISL = (st.islands || V.islands || "world") === "unit", islOf = new Map(), G_ISL = g0;
    if (ISL) { if (G_ISL + 2 > 9999) throw new Error("texfx groups past 9999");
      D.structures(blocks).forEach((s0, i) => { const cs = [...s0.S].map(q => q.split(",").map(Number)); if (cs.some(([, r]) => r <= 0) || !isIsland(cs)) return;
        for (const [c, r] of cs) islOf.set(Math.floor((s0.ox + c * 30 + 15) / 30) + "," + Math.floor((s0.oy + r * 30 + 15) / 30), i % 2); }); }
    for (const [k, b] of cells) { const [c, r] = k.split(",").map(Number), groups = islOf.has(k) ? [G_ISL + islOf.get(k)] : Object.keys(FAM).map(f => FB[f] + FAM[f][0](c, r));
      out.push(b.id === 1338 ? K.obj(693, b.x, b.y, { ch: CH_TEXL, z: "T1", zo: 10, flipX: !!+(b.props && b.props[4]), flipY: !!+(b.props && b.props[5]), groups })
        : K.obj(211, c * 30 + 15, r * 30 + 15, { ch: CH_TEXL, z: "T1", zo: 10, sx: 1.01, sy: 1.01, groups })); }
    // THE BOARD: background tiles (BT units square, a seam between them) on the same world grid and the same pattern groups as
    // the structures, over the band the camera shows along the route, cut out where a play object stands: one board with holes
    // where the play is. One blending square each, so a resting tile is a faint panel and a lit one glows; behind everything.
    let nBoard = 0;
    if (CT && CT.board && V.route) { const BF = require("../bgfill.js"), BT = CT.tile || 120, route = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8")), vw = BF.views(route);
      const occ = new Set(); for (const q of objects) { const i = GDobj(q.id) || {}; if (!(SOLID(q.id) || i.kind === "hazard" || i.kind === "hazard" || i.kind === "orb" || i.kind === "pad" || i.kind === "mode" || i.kind === "gravity" || i.kind === "speed" || i.kind === "teleport" || i.kind === "size")) continue;
        for (let dx = -14; dx <= 14; dx += 14) for (let dy = -14; dy <= 14; dy += 14) occ.add(Math.floor((q.x + dx) / BT) + "," + Math.floor((q.y + dy) / BT)); }
      const xEnd = Math.max(...objects.filter(q => SOLID(q.id)).map(q => q.x)), seen = new Set(); let vi = 0;
      for (let x = -BT * 4; x < xEnd; x += BT) { while (vi + 1 < vw.length && vw[vi + 1].x < x + 330) vi++;
        let y0 = 1e9, y1 = -1e9; for (let j = Math.max(0, vi - 30); j < Math.min(vw.length, vi + 30); j++) { y0 = Math.min(y0, vw[j].y0); y1 = Math.max(y1, vw[j].y1); }
        const bc = Math.floor(x / BT); for (let br = Math.floor(Math.max(-60, y0) / BT) - 1; br <= Math.floor(y1 / BT) + 1; br++) { const k = bc + "," + br; if (seen.has(k) || occ.has(k)) continue; seen.add(k);
          const cx = bc * BT + BT / 2, cy = br * BT + BT / 2, c = Math.floor(cx / 30), r = Math.floor(cy / 30);
          // a resting panel (no group: always there, so the board reads as one surface) and its light on the pattern's groups
          out.push(K.obj(211, cx, cy, { ch: CH_BOARD - 1, z: "B3", zo: -21, sx: (BT - 6) / 30, sy: (BT - 6) / 30 }));
          out.push(K.obj(211, cx, cy, { ch: CH_BOARD, z: "B3", zo: -20, sx: (BT - 6) / 30, sy: (BT - 6) / 30, groups: Object.keys(FAM).map(f => FB[f] + FAM[f][0](c, r)) })); nBoard++; } }
      defs[CH_BOARD - 1] = { rgb: CT.boardRgb || st.rgb || [255, 150, 70], blend: true, opacity: CT.restOpacity || 0.09 };
      defs[CH_BOARD] = { rgb: CT.boardRgb || st.rgb || [255, 150, 70], blend: true, opacity: CT.boardOpacity || 0.5 };
      notes.push(`board: ${nBoard} background tiles of ${BT} on the structures' pattern`); }
    let n = 0; const A = (t, f, i, a, d) => { out.push(K.alpha(xOfT(t), FB[f] + i, a, d)); n++; }, N = f => FAM[f][1], A0 = (t, i, a, d) => { out.push(K.alpha(xOfT(t), G_ISL + i, a, d)); n++; };
    // each style: its family, and play(t0, t1) = its triggers between t0 and t1
    let stp = st.step || 1; const swap = f => (t0, t1) => beats(stp).filter(t => t >= t0 && t < t1).forEach((t, k) => { A(t, f, k % 2, peak, dur); A(t, f, 1 - k % 2, LO, durOff); });
    const march = (f, dir) => (t0, t1) => beats(stp).filter(t => t >= t0 && t < t1).forEach((t, k) => { for (let i = 0; i < 8; i++) { const on = (((i - dir * k) % 4) + 4) % 4 < 2; A(t, f, i, on ? peak : LO, on ? dur : durOff); } });
    // bands sweep EVERY row of the board, bottom to top (or down): a band of 3 rows in every 8 (so 3/8 of the board is lit at
    // every moment, never one band lost up in the sky), moving one row a step, a whole period over one bar
    const BP = 8, BW = 3, bandOn = (i, ph) => (((i - ph) % BP) + BP) % BP < BW;
    const band = mode => (t0, t1) => beats(4).filter(t => t >= t0 && t < t1).forEach((t, j) => { const sl = bar / BP; for (let s = 0; s < BP; s++) {
      const up = mode === "rise" || (mode === "updown" && j % 2 === 0), ph = up ? s + 1 : -(s + 1), tt = t + s * sl;
      for (let i = 0; i < NR; i++) { const on = bandOn(i, ph), was = bandOn(i, up ? s : -s); if (on !== was) A(tt, "row", i, on ? peak : LO, on ? Math.max(sl * 0.6, 0.06) : Math.max(sl * 1.2, 0.1)); } } });
    const PATTERNS = { chess: ["chess", swap("chess")], bigchess: ["big", swap("big")], rowswap: ["rows", swap("rows")], colswap: ["cols", swap("cols")],
      strips: ["col", march("col", 1)], stripsleft: ["col", march("col", -1)], diagonal: ["diag", march("diag", 1)], antidiag: ["anti", march("anti", 1)],
      rise: ["row", band("rise")], fall: ["row", band("fall")], updown: ["row", band("updown")],
      breathe: ["chess", (t0, t1) => beats(2).filter(t => t >= t0 && t < t1).forEach(t => { for (let i = 0; i < 2; i++) { A(t, "chess", i, peak, beat * 0.8); A(t + beat, "chess", i, 0.65 * peak, beat * 0.9); } })] };
    // the state each style is in before its first beat (the level opens on a lit pattern, never on a dim board)
    const startOn = (name, f, i) => name === "breathe" ? true : f === "row" ? bandOn(i, 0) : N(f) === 2 ? i === 1 : ((i % 4) + 4) % 4 >= 2;
    const T = beats(1), tEnd = T.length ? T[T.length - 1] + beat : 0, used = [];
    const tOfX = x => { let lo = 0, hi = tEnd + 5; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (xOfT(m) < x) lo = m; else hi = m; } return hi; };
    // the spans that play: one per section with its own motion, else the whole level with st. A section from x 0 starts ON the
    // first beat: tOfX(0) came back a hair past 0, so beat 0 fell out of the span and the board stood still for a whole step
    // (up to a bar: 1.7 s on part 1; Evgeni 2026-12-03: "only now it appears and starts moving, needs from time 0")
    const SEG = SECM.length ? SECM.map(q => ({ t0: Math.max(T[0] || 0, tOfX(q.x0) - 0.01), t1: Math.min(tEnd, tOfX(q.x1)), list: [].concat(q.motion.style).filter(x => PATTERNS[x]), every: Math.min(q.motion.every || 4, PACE > 1 ? 2 : 99) * bar, step: PACE > 1 ? 1 / PACE : (q.motion.step || 1) }))
      : [{ t0: T[0] || 0, t1: tEnd, list: [].concat(st.style).filter(x => PATTERNS[x]), every: (st.every || 4) * bar, step: st.step || 1 }];
    // every family rests at 1 (neutral) except the one playing
    for (const f of Object.keys(FAM)) for (let i = 0; i < N(f); i++) { out.push(K.alpha(-30, FB[f] + i, 1, 0)); n++; }
    let prev = null; for (const sg of SEG) { if (!sg.list.length || sg.t1 <= sg.t0) continue; stp = sg.step; const list = sg.list, every = sg.every;
     for (let t0 = sg.t0, k = 0; t0 < sg.t1; t0 += list.length > 1 ? every : 1e9, k++) { const name = list[k % list.length], [f, play] = PATTERNS[name];
      // handover between patterns: the new family fades into its own first step over half a beat (never the whole layer down: the
      // board must stay a quarter lit), while the old one fades to 1 (neutral) at the same time: a cross-fade, never two half patterns on top of each other
      if (prev !== f) for (let i = 0; i < N(f); i++) { if (prev) A(t0 - beat / 2, f, i, startOn(name, f, i) ? (name === "breathe" ? 0.65 * peak : peak) : LO, beat / 2); else { out.push(K.alpha(-20, FB[f] + i, startOn(name, f, i) ? (name === "breathe" ? 0.65 * peak : peak) : LO, 0)); n++; } }
      if (prev && prev !== f) for (let i = 0; i < N(prev); i++) A(t0 - beat / 2, prev, i, 1, beat / 2);
      play(t0, Math.min(sg.t1, t0 + (list.length > 1 ? every : 1e9)) - 0.55 * beat); prev = f; used.push(name); } }   // a pattern stops before the next one's cross-fade (a step on the switch beat undid it)
    if (ISL && islOf.size) { out.push(K.alpha(-20, G_ISL, 0, 0), K.alpha(-20, G_ISL + 1, 0, 0)); n += 2;
      beats(st.step || 1).filter(t => t >= (T[0] || 0) && t < tEnd).forEach((t, k) => { A0(t, k % 2, peak, dur); A0(t, 1 - k % 2, 0, durOff); }); }
    notes.push(`texfx ${[...new Set(used)].join(" / ")}: ${cells.size} light cells${ISL ? ", " + islOf.size + " on islands lit as one" : ""}, ${n} alpha triggers`); }
  // the mountains glow on the beat (Evgeni 2026-11-30: "maybe can try some small pulses on those mountains"): hellsky's
  // o.pulse copies of the ranges, on channel 1159, lifted on a beat and let go over the next
{ const n0_skyPulse = out.length;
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
  cut('skyPulse', n0_skyPulse); }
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
    { const n0_cracks = out.length;
    if (V.cracks) { const C = V.cracks === true ? {} : V.cracks;
      defs[CH_CRACK.core] = { rgb: C.core || [255, 200, 90], blend: true }; defs[CH_CRACK.glow] = { rgb: C.glow || rgb, blend: true, opacity: 0.55 };
      const gEnd = Math.max(...objects.filter(q => SOLID(q.id)).map(q => q.x));
      // "more cracks" (Evgeni 2026-12-02, deco workbook, twice): share 0.4 by default (lavafall's own 0.28 left most rock bare)
      const SHK = C.shake ? Object.assign({ per: 1, mode: "turns" }, C.shake === true ? {} : C.shake) : null;
      const r = LF.cracks(cells, { ch: CH_CRACK, seed: C.seed || 5, share: C.share ?? 0.4, shake: SHK && { at: beats(SHK.per), amp: SHK.amp, mode: SHK.mode }, group: C.flow === false ? null : G_CRACK, times: [0, end], xOfT, step: C.step || beat * 2, endX: gEnd + 240 }); out.push(...r.objects); notes.push(...r.notes); }
    cut('cracks', n0_cracks); }
    { const n0_lava = out.length;
    if (V.lava && V.route) { const Lv = V.lava === true ? {} : V.lava, p = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8"));
      defs[CH_LAVA.lava] = { rgb: [255, 120, 30] }; defs[CH_LAVA.hot] = { rgb: [255, 80, 20], blend: true, opacity: 0.35 };
      defs[CH_LAVA.splash] = { rgb: [255, 150, 50], blend: true, opacity: 0.6 }; defs[CH_CRACK.core] = defs[CH_CRACK.core] || { rgb: [255, 200, 90], blend: true };
      const gEnd = Math.max(...objects.filter(q => SOLID(q.id)).map(q => q.x));
      const r = LF.falls({ route: p, cells, ch: CH_LAVA, group: G_LAVA, times: [0, end], xOfT, seed: Lv.seed || 9, every: Lv.every, step: Lv.step || beat * 2, endX: gEnd });
      out.push(...r.objects); notes.push(...r.notes); }
    cut('lava', n0_lava); }
    { const n0_fountains = out.length;
    if (V.fountains && V.route) { const Fo = V.fountains === true ? {} : V.fountains, p = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8"));
      defs[CH_FOUNT.dark] = { rgb: Fo.dark || [205, 52, 12], opacity: 0.75 }; defs[CH_FOUNT.hot] = { rgb: Fo.hot || [255, 205, 90], blend: true, opacity: 1 };
      defs[CH_FOUNT.white] = { rgb: [255, 240, 190], blend: true, opacity: 0.6 };
      // contrast: a fountain is a soft glow far behind, never white-hot like a hazard's core (Evgeni 2026-12-11: "those fountains
      // just look like hazards with their effect")
      if (CT && CT.hazards) { defs[CH_FOUNT.dark].opacity = 0.3; defs[CH_FOUNT.hot] = { rgb: Fo.hot || [255, 140, 60], blend: true, opacity: 0.3 }; defs[CH_FOUNT.white] = { rgb: [255, 200, 150], blend: true, opacity: 0 }; }
      const gEnd = Math.max(...objects.filter(q => SOLID(q.id)).map(q => q.x));
      // every block, slope and hazard: a fountain keeps a clear margin round them (Evgeni 2026-11-30 in GD: "like a big mess in
      // that area" -- a fountain behind a floating block and saws, all one orange)
      const OBJ = require("../../lib/objects.js"), play = objects.filter(q => ["solid", "slope", "hazard"].includes((OBJ.objInfo(q.id) || {}).kind)).map(q => ({ x: q.x, y: q.y }));
      const r = LF.fountains({ route: p, cells, play, ch: CH_FOUNT, group: G_FOUNT, times: [0, end], xOfT, seed: Fo.seed || 13, every: Fo.every || 9, step: Fo.step || beat * 2, endX: gEnd });
      out.push(...r.objects); notes.push(...r.notes); }
    cut('fountains', n0_fountains); }
  }
  // ADDITIVE GLOW OVER A BRIGHT SKY GOES WHITE (the Hellgate thread 2026-11-30, ThroughHell s4: a fountain's core drew as a
  // white column with blue fringes over the bright pink sky; over look F's dark sky it never showed): per section, the
  // blending channels of the cracks, lava and fountains are scaled down by how bright that section's sky is (a colour
  // trigger at the section's start, blending kept: key 17)
  { const SS = (spec.structures && spec.structures.sections) || [], lumaOf = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    const blends = [[CH_CRACK.core, defs[CH_CRACK.core]], [CH_CRACK.glow, defs[CH_CRACK.glow]], [CH_FOUNT.hot, defs[CH_FOUNT.hot]], [CH_FOUNT.white, defs[CH_FOUNT.white]],
      [CH_LAVA.hot, defs[CH_LAVA.hot]], [CH_LAVA.splash, defs[CH_LAVA.splash]]].filter(([, d]) => d && d.blend);
    if (blends.length && SS.length > 1) SS.forEach((q, i) => { const sk = q.skies && q.skies[q.sky || 0]; if (!sk || !sk.bg) return;
      const f = Math.max(0.35, Math.min(1, (190 - lumaOf(sk.bg)) / 110));
      for (const [ch, d] of blends) { const t = K.colour(Math.max(0, q.from * 30 - 30), ch, d.rgb.map(v => Math.round(v * f)), 0.5, d.opacity ?? 1); t.props[17] = "1"; out.push(t); } });
    if (blends.length) notes.push(`blend vs sky: ${blends.length} glow channels scaled per section by the sky's brightness`); }
{ const n0_fill = out.length;
    if (V.fill && V.route && !(CT && CT.board && V.texfx)) {   // the board fills the empty views itself (its towers were the black shapes that read as hazards)
    const BF = require("../bgfill.js"), F = V.fill === true ? {} : V.fill;
    const p = JSON.parse(fs.readFileSync(path.resolve(ROOT, V.route), "utf8"));
    const pdeep = (P0 && P0.deep) || [98, 26, 16], dk = (c, k) => c.map(v => Math.round(v * k));
    defs[CH_FILL.body] = { rgb: F.body || dk(pdeep, 0.55) }; defs[CH_FILL.edge] = { rgb: F.edge || dk(rgb, 0.55) };
    defs[CH_FILL.win] = { rgb: F.win || rgb, blend: true, opacity: 0.85 };
    const gEnd = Math.max(...objects.filter(q => SOLID(q.id) || (GDobj(q.id) || {}).kind === "hazard").map(q => q.x));   // the last gameplay
    const r = BF.fill({ route: p, objects, ch: CH_FILL, seed: F.seed || 44, endX: gEnd, runout: { x0: gEnd, group: G_RUN } });
    out.push(...r.objects); notes.push(...r.notes);
  }
  cut('fill', n0_fill); }
  header = K.channels(header, defs);
  for (const n of notes) console.log("   decochunk: " + n);
  return { objects: out, header };
};
