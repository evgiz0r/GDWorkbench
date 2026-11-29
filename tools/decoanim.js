#!/usr/bin/env node
// node tools/decoanim.js [build | render | judge | all] [--round 1|2] [--fps 10] [--secs 4]
//   -> ANIMATED deco combos on one structure set: glow, movement on the block, movement in the block and the spikes, mixed
//      (Evgeni 2026-11-29: "static designs maybe dont tell the story ... some kind of glow effect of animation, something very
//      soft (or less soft) or patterns moving on the structure itself ... find some combinations of glow / movements in the
//      block / on the block / in the spikes ... instead of just looking for them separately").
//   build  -> levels/lab/gdlm_deco_anim_lab.gdlvl: one station per combo (COMBOS), the glow lab's structure set, nested frames,
//             toxic, a spike pair on the shelf; every effect loops on a 4 s cycle (one bar at 120 bpm x 2) so a clip loops clean
//   render -> frames of the whole strip at fixed level times (levelmap.js --clean --shapes --at), cut per station ->
//             local/decotaste/anim/<id>/NNN.png + <id>.mp4 (looping clip) + poster
//   judge  -> per clip: the still judge (tools/decotaste.js) on 4 frames of the loop, the median one + motion features (tools/decotaste_feat.py
//             --motion: change, jerk, moving share, period) -> a motion score from his words (soft, not junky, a pattern) ->
//             knowledge/deco_taste/anim.json; streamed to local/decotaste/anim/progress.jsonl as each clip lands
//
// THE EFFECTS (each is a function of a structure; channels / groups per station):
//   light    the static base: outside, width 6, round, opacity 0.5 on every open edge -- his best-rated light -- AND on the slope's
//            slant (his marks: "the slope is weak", "the slopes are not covered" -- decoround's lights skipped slants)
//   breathe  the light channel's opacity rises and falls (colour trigger, blending kept): soft 0.08 <-> 0.26 over 4 s, strong 0.02 <-> 0.4 over 2 s (static 0.17)
//   runner   a small light runs along every open edge (clockwise round the shape), fades in at the start, out at the end:
//            "if those patterns move around the sides, it could be really cool"
//   sweep    a wash of light inside the blocks sweeps across the structure column by column (a wave through it), then rests
//   spikes   a glow behind each spike that beats once a second (quick in, slow out)
// Not judged by what he saw yet: the motion score is his words as rules until his ratings of the clips come back.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const K = require("./scenekit.js"), B = require("./blockdesigns.js"), D = require("./structdesign.js"), G = require("./glowlab.js");
const R = require("./decoround.js"), T = require("./decotaste.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "local", "decotaste", "anim"), KD = path.join(ROOT, "knowledge", "deco_taste");
const LVL = path.join(ROOT, "levels", "lab", "gdlm_deco_anim_lab.gdlvl");
const CYCLE = 4, T0 = 0.3, TEND = 13;   // effects run from T0 to TEND; clips are cut from a later cycle
const BASE = { where: "outside", width: 6, shape: "round", opacity: 0.5, pattern: "all" };   // his best light, a little dimmer so motion reads
const COMBOS = [
  { id: "static", fx: [] },
  { id: "breathe soft", fx: ["breathe"] },
  { id: "breathe strong", fx: ["breathe2"] },
  { id: "runner", fx: ["runner"] },
  { id: "runner + breathe", fx: ["runner", "breathe"] },
  { id: "sweep", fx: ["sweep"] },
  { id: "sweep + breathe", fx: ["sweep", "breathe"] },
  { id: "spikes beat", fx: ["spikes"] },
  { id: "breathe + spikes", fx: ["breathe", "spikes"] },
  { id: "runner + spikes", fx: ["runner", "spikes"] },
  { id: "sweep + spikes", fx: ["sweep", "spikes"] },
  { id: "all", fx: ["runner", "sweep", "breathe", "spikes"] },
];
// round 2, bred from his ratings of round 1 (2026-11-29): "breathe strong" 4/10 ("decent ... quiet solid vibes", "the strong is
// good", soft "a bit too soft") is the base of every combo; the spikes must "match in effects to a degree" and "radiate from
// the spike itself, not from the root inside" (round disks at the root: out); sweep 4/10 but "something constant ... never
// fully empty again ... same pattern again after small time"; runner 2/10: no "disappear and reappear", no single one left,
// "keep rotating on the sides", not white circles, "something ... that could pulse"
const COMBOS2 = [
  { id: "breathe", fx: ["breathe2"] },
  { id: "breathe + spike glow", fx: ["breathe2", "spikeglow"] },
  { id: "breathe + spike ripple", fx: ["breathe2", "spikeripple"] },
  { id: "breathe + wave", fx: ["breathe2", "wave"] },
  { id: "breathe + flow", fx: ["breathe2", "flow"] },
  { id: "flow + spike glow", fx: ["breathe2", "flow", "spikeglow"] },
  { id: "wave + spike glow", fx: ["breathe2", "wave", "spikeglow"] },
  { id: "wave + spike ripple", fx: ["breathe2", "wave", "spikeripple"] },
  { id: "flow + wave + spikes", fx: ["breathe2", "flow", "wave", "spikeglow"] },
];
const ROUNDS = { 1: COMBOS, 2: COMBOS2 };
const lvlOf = r => r === 1 ? LVL : LVL.replace(/\.gdlvl$/, `_r${r}.gdlvl`), outOf = r => r === 1 ? OUT : path.join(OUT, `r${r}`);
const STEP = 15, C0 = 20;
const rect = i => ({ x0: (C0 + i * STEP - 2) * 30, x1: (C0 + i * STEP + 10) * 30, y0: 80, y1: 380 });
const blendOn = t => { t.props[17] = "1"; return t; };

// every open edge as a run [x0, y0, x1, y1], clockwise round the shape (top left->right, right down, bottom right->left,
// left up, slants up the slope's face)
function runs(st) {
  const L = [];
  for (const s of G.SIDES) for (const e of G.edgeLines(st, s)) {
    const [x0, y0, x1, y1] = e, n = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }[s];
    const fwd = s === "N" ? [x0, y0, x1, y1] : s === "E" ? [x1, y1, x0, y0] : s === "S" ? [x1, y1, x0, y0] : [x0, y0, x1, y1];
    L.push({ a: [fwd[0], fwd[1]], b: [fwd[2], fwd[3]], n });
  }
  for (const h of D.hyps(st.S)) { const mx = h.mx + st.ox, my = h.my + st.oy, ax = -h.ny * 21.2, ay = h.nx * 21.2, n = [-h.nx, -h.ny];
    const p = [mx - ax, my - ay], q = [mx + ax, my + ay]; L.push(p[0] <= q[0] ? { a: p, b: q, n } : { a: q, b: p, n }); }
  return L;
}

function build(round = 1) {
  const combos = ROUNDS[round];
  const { GD } = require("./io.js");
  const pal = B.PAL.toxic, P = B.channels(pal, 950), SD = require("./spikedesign.js"), objs = [], trig = [], stations = [];
  const defs = Object.assign({}, P.defs), tl = [];   // tl: [time, make(x) -> trigger]
  let group = 3001;
  combos.forEach((cb, i) => {
    const c0 = C0 + i * STEP, blocks = [], chL = 700 + i, chR = 720 + i, chW = 740 + i, chS = 760 + i;
    defs[chL] = { rgb: pal.glow, blend: true, opacity: +(BASE.opacity / 3).toFixed(3) };
    defs[chR] = { rgb: [225, 255, 205], blend: true, opacity: 0.55 };
    defs[chW] = { rgb: pal.glow, blend: true, opacity: 0.22 };
    defs[chS] = { rgb: [200, 255, 150], blend: true, opacity: 0.15 };
    for (const [c, r, kind] of G.SET) { const b = K.obj(kind ? 1338 : 1, (c0 + c) * 30 + 15, r * 30 + 15, { props: { 96: "1" } }); objs.push(b); blocks.push({ id: b.id, x: b.x, y: b.y }); }
    objs.push(...D.dress(blocks, "nested frames", P.C, { interior: false }));
    const sts = D.structures(blocks);
    for (const st of sts) R.light(st, objs, BASE, chL);   // slants included (decoround slantLight)
    // spikes on the shelf (cols 1, 2), the blocks' own palette (H1 "the most crisp")
    const HP = SD.palette("toxic", 870); Object.assign(defs, HP.defs);
    for (const c of [1, 2]) { const h = K.obj(8, (c0 + c) * 30 + 15, 6 * 30 + 15, { ch: HP.C.line, props: { 96: "1" } }); delete h.props[155]; objs.push(h, ...SD.dress(h, "layers", HP.C)); }
    const fx = new Set(cb.fx);
    if (fx.has("breathe") || fx.has("breathe2")) {
      const strong = fx.has("breathe2"), per = strong ? 2 : 4, lo = strong ? 0.02 : 0.08, hi = strong ? 0.4 : 0.26;   // the static light sits at 0.17
      for (let t = T0, k = 0; t < TEND; t += per / 2, k++) { const v = k % 2 ? hi : lo; tl.push([t, x => blendOn(K.colour(x, chL, pal.glow, per / 2, v))]); }
    }
    if (fx.has("runner")) for (const st of sts) for (const r of runs(st)) {
      const g = group++, len = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), v = 120, dur = Math.max(0.35, len / v);
      const x = r.a[0] + r.n[0] * 3, y = r.a[1] + r.n[1] * 3;
      for (const f of [1, 0.75, 0.5, 0.3]) objs.push(K.obj(1764, x, y, { ch: chR, z: "T1", zo: 12, s: (10 * f) / 4, groups: [g] }));
      tl.push([0.05, xx => K.alpha(xx, g, 0, 0)]);
      for (let t = T0; t + dur < TEND; t += CYCLE) {
        tl.push([t, xx => K.alpha(xx, g, 1, 0.2)]);
        tl.push([t, xx => K.move(xx, g, r.b[0] - r.a[0], r.b[1] - r.a[1], dur)]);   // move units: 30 a block
        tl.push([t + dur - 0.2, xx => K.alpha(xx, g, 0, 0.2)]);
        tl.push([t + dur + 0.02, xx => K.move(xx, g, -(r.b[0] - r.a[0]), -(r.b[1] - r.a[1]), 0)]);
      }
    }
    if (fx.has("sweep")) for (const st of sts) {
      const cols = new Map();
      for (const k of st.S) { const [c, r] = k.split(",").map(Number); if (st.S.kind && st.S.kind.has(k)) continue; (cols.get(c) || cols.set(c, []).get(c)).push(r); }
      [...cols.keys()].sort((p, q) => p - q).forEach((c, j) => {
        const g = group++;
        for (const r of cols.get(c)) for (const f of [1, 0.7, 0.4]) objs.push(K.obj(1764, st.ox + c * 30 + 15, st.oy + r * 30 + 15, { ch: chW, z: "T1", zo: 9, s: (24 * f) / 4, groups: [g] }));   // a soft round glow per cell, wide enough to merge
        tl.push([0.05, xx => K.alpha(xx, g, 0, 0)]);
        for (let t = T0 + j * 0.14; t < TEND; t += CYCLE) { tl.push([t, xx => K.alpha(xx, g, 1, 0.3)]); tl.push([t + 0.3, xx => K.alpha(xx, g, 0, 0.9)]); }
      });
    }
    if (fx.has("spikes")) {
      for (const c of [1, 2]) objs.push(...[1, 0.7, 0.45].map(f => K.obj(1764, (c0 + c) * 30 + 15, 6 * 30 + 12, { ch: chS, z: "B1", zo: 1, s: (16 * f) / 4 })));
      for (let t = T0; t < TEND; t += 1) { tl.push([t, x => blendOn(K.colour(x, chS, [200, 255, 150], 0.08, 1))]); tl.push([t + 0.1, x => blendOn(K.colour(x, chS, [200, 255, 150], 0.8, 0.12))]); }
    }
    const BR = { per: 2, lo: 0.02, hi: 0.4 }, glowAt = (ch, rgb, scale, delay) => {   // the spike glow follows the blocks' breathe (same 2 s, in phase)
      for (let t = T0 + delay, k = 0; t < TEND; t += BR.per / 2, k++) tl.push([t, x => blendOn(K.colour(x, ch, rgb, BR.per / 2, +((k % 2 ? BR.hi : BR.lo) * scale).toFixed(3)))]);
    };
    // spike-shaped halos (fake spike 1889, no hitbox) standing on the spike's own base, bigger and bigger: the light comes off
    // the spike's outline, not out of a disk at its root
    const halo = (c, f, ch, zo) => { const o = K.obj(1889, (c0 + c) * 30 + 15, 6 * 30 + 15 * f, { ch, z: "B1", zo, s: f }); delete o.props[155]; return o; };
    if (fx.has("spikeglow")) {
      const ch = 780 + i; defs[ch] = { rgb: pal.glow, blend: true, opacity: 0.2 };
      for (const c of [1, 2]) objs.push(halo(c, 1.35, ch, 2), halo(c, 1.7, ch, 1));
      glowAt(ch, pal.glow, 1.6, 0);
    }
    if (fx.has("spikeripple")) [1.3, 1.6, 1.95].forEach((f, j) => {   // three outlines light one after the other outward on each breathe peak
      const ch = 800 + i * 3 + j; defs[ch] = { rgb: pal.glow, blend: true, opacity: 0.1 };
      for (const c of [1, 2]) objs.push(halo(c, f, ch, 3 - j));
      for (let t = T0 + BR.per / 2 - 0.25 + j * 0.18; t < TEND; t += BR.per) { tl.push([t, x => blendOn(K.colour(x, ch, pal.glow, 0.25, +(0.75 - j * 0.2).toFixed(2)))]); tl.push([t + 0.27, x => blendOn(K.colour(x, ch, pal.glow, 0.9, 0.04))]); }
    });
    // wave: the sweep inside, again every 2 s, never fully gone (rests at 0.35)
    if (fx.has("wave")) for (const st of sts) {
      const cols = new Map();
      for (const k of st.S) { const [c, r] = k.split(",").map(Number); if (st.S.kind && st.S.kind.has(k)) continue; (cols.get(c) || cols.set(c, []).get(c)).push(r); }
      [...cols.keys()].sort((p, q) => p - q).forEach((c, j) => {
        const g = group++;
        for (const r of cols.get(c)) for (const f of [1, 0.7, 0.4]) objs.push(K.obj(1764, st.ox + c * 30 + 15, st.oy + r * 30 + 15, { ch: chW, z: "T1", zo: 9, s: (24 * f) / 4, groups: [g] }));
        tl.push([0.05, xx => K.alpha(xx, g, 0.35, 0)]);
        for (let t = T0 + j * 0.12; t < TEND; t += BR.per) { tl.push([t, xx => K.alpha(xx, g, 1, 0.3)]); tl.push([t + 0.3, xx => K.alpha(xx, g, 0.35, 1.1)]); }
      });
    }
    // flow: a stream of small lit dashes in the palette's light that never stops running round every open edge (one every
    // P units, each fades in at its edge's start and out at its end, so none pops and the edge is never empty), pulsing with the breathe
    if (fx.has("flow")) {
      const P = 36, v = 36, slot = P / v;   // one dash a second per edge: the stream repeats every 1 s, so a 4 s clip loops clean
      defs[chR] = { rgb: pal.inner, blend: true, opacity: 0.5 };
      glowAt(chR, pal.inner, 1.6, 0);
      for (const st of sts) for (const r of runs(st)) {
        const dx = r.b[0] - r.a[0], dy = r.b[1] - r.a[1], len = Math.hypot(dx, dy), N = Math.max(1, Math.ceil(len / P)), dur = len / v, ux = dx / len, uy = dy / len;
        for (let k = 0; k < N; k++) {
          const g = group++, x = r.a[0] + r.n[0] * 2, y = r.a[1] + r.n[1] * 2;
          for (const [o, f] of [[-4, 0.6], [0, 1], [4, 0.6]]) objs.push(K.obj(1764, x + ux * o, y + uy * o, { ch: chR, z: "T1", zo: 12, s: (6 * f) / 4, groups: [g] }));
          tl.push([0.05, xx => K.alpha(xx, g, 0, 0)]);
          for (let t = T0 + k * slot; t + dur < TEND; t += N * slot) {
            tl.push([t, xx => K.alpha(xx, g, 1, Math.min(0.25, dur / 3))]);
            tl.push([t, xx => K.move(xx, g, dx, dy, dur)]);
            tl.push([t + dur - Math.min(0.25, dur / 3), xx => K.alpha(xx, g, 0, Math.min(0.25, dur / 3))]);
            tl.push([t + dur + 0.02, xx => K.move(xx, g, -dx, -dy, 0)]);
          }
        }
      }
    }
    stations.push(Object.assign({ i, id: cb.id, fx: cb.fx }, rect(i)));
  });
  const end = (C0 + combos.length * STEP + 10) * 30;
  objs.push(K.zoom(5, 0.7, 0), K.obj(1764, end, 1200, {}));
  const header = K.channels(GD.DEFAULT_HEADER, Object.assign(defs, { 1000: { rgb: [8, 14, 22] }, 1001: { rgb: [4, 8, 12] }, 1009: { rgb: [14, 22, 30] } }));
  // time -> x from a no-press run of the level without its triggers (deco never moves the player)
  const bare = GD.parseLevel(header + ";" + objs.map(T.objStr).join(";") + ";"), run = GD.run(GD.makeWorld(bare.objects, bare.header), []);
  const xAt = t => run.path[Math.min(run.path.length - 1, Math.round(t * 240))].x;
  for (const [t, mk] of tl) trig.push(mk(xAt(t)));
  const lvl = GD.parseLevel(header + ";" + objs.concat(trig).map(T.objStr).join(";") + ";");
  return { lvl, stations, secs: run.path.length / 240, nTrig: trig.length };
}

function sh(cmd, args) { return cp.execFileSync(cmd, args, { stdio: ["ignore", "pipe", "inherit"], windowsHide: true, maxBuffer: 1 << 28 }).toString(); }

function render(o = {}) {
  const round = o.round || 1, LVL = lvlOf(round), OUT = outOf(round);
  const fps = o.fps || 10, secs = o.secs || CYCLE, S = 2, ta = 2 * CYCLE + T0;   // a cycle that is well under way
  const ats = Array.from({ length: Math.round(fps * secs) }, (_, k) => +(ta + k / fps).toFixed(3));
  const t0 = Date.now();
  sh(process.execPath, [path.join(__dirname, "levelmap.js"), LVL, "--clean", "--shapes", "--scale", String(S), "--name", round === 1 ? "decoanim" : `decoanim_r${round}`, "--at", ats.join(",")]);
  const fd = path.join(ROOT, "local", "maps", (round === 1 ? "decoanim" : `decoanim_r${round}`) + "_shapes_frames"), geo = { S, GROUND: 45 };
  const { stations } = JSON.parse(fs.readFileSync(LVL.replace(/\.gdlvl$/, ".stations.json"), "utf8"));
  fs.mkdirSync(OUT, { recursive: true });
  // crop each frame per station (the strip's px = x * S, py = sceneH - GROUND * S - (y - camY0) * S, camY0 = 0)
  const job = { frames: fs.readdirSync(fd).filter(f => f.endsWith(".png")).sort().map(f => path.join(fd, f)), stations, S, GROUND: geo.GROUND, out: OUT };
  fs.writeFileSync(path.join(OUT, "crop.json"), JSON.stringify(job));
  sh(process.platform === "win32" ? "python" : "python3", ["-c", `import sys,json,os
from PIL import Image
j=json.load(open(sys.argv[1]))
for k,f in enumerate(j['frames']):
  im=Image.open(f).convert('RGB'); W,H=im.size; S=j['S']; base=H-j['GROUND']*S
  for st in j['stations']:
    d=os.path.join(j['out'],st['slug']); os.makedirs(d,exist_ok=True)
    im.crop((int(st['x0']*S),int(base-st['y1']*S),int(st['x1']*S),int(base-st['y0']*S))).save(os.path.join(d,'%03d.png'%k))
`, path.join(OUT, "crop.json")]);
  for (const st of stations) {
    const d = path.join(OUT, st.slug);
    sh("ffmpeg", ["-v", "error", "-y", "-framerate", String(fps), "-i", path.join(d, "%03d.png"), "-vf", "scale=640:-2:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "24", "-movflags", "+faststart", path.join(OUT, st.slug + ".mp4")]);
    fs.copyFileSync(path.join(d, "000.png"), path.join(OUT, st.slug + ".png"));
  }
  console.log(`${ats.length} frames x ${stations.length} clips in ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.relative(ROOT, OUT)}`);
}

// motion score from his words, checked on his round-1 ratings (2026-11-29: breathe strong 4/10 > sweep 4/10 > breathe soft "a
// bit too soft" > runner + breathe 2/10 -- this order comes out; tests/decoanim.js holds it):
//   strength  enough happens: "a bit too soft, the strong is good" (change ~0.3 = the strong breathe)
//   smooth    no steps or flicker ("junky")
//   full      never all out: "something constant ... so its never fully empty again"
//   nopop     things don't "disappear and reappear" (most moving cells lit up in one frame)
//   calm      not busy: "not too flashy, quiet solid vibes"
function motionScore(m) {
  const strength = Math.min(1, m.change / 0.3), smooth = Math.max(0, 1 - m.jerk / 1.6), full = 1 - (m.empty || 0),
    nopop = (m.pop || 0) > 0.7 ? Math.max(0, 1 - ((m.pop || 0) - 0.7) / 0.3) : 1, calm = m.change > 2.5 ? Math.max(0, 1 - (m.change - 2.5) / 3) : 1;
  if (!m.change) return 0;   // nothing moves: not an animation
  const w = require("./decoprofile.js").settings().motion;   // the active taste profile's weights (Evgeni's by default)
  return +(10 * (w.strength * strength + w.smooth * smooth + w.full * full + w.nopop * nopop + w.calm * calm)).toFixed(2);
}
function judge(round = 1) {
  const LVL = lvlOf(round), OUT = outOf(round);
  const { stations } = JSON.parse(fs.readFileSync(LVL.replace(/\.gdlvl$/, ".stations.json"), "utf8")), M = T.load(), res = [];
  const log = x => fs.appendFileSync(path.join(OUT, "progress.jsonl"), JSON.stringify(Object.assign({ at: new Date().toISOString() }, x)) + "\n");
  for (const st of stations) {
    const d = path.join(OUT, st.slug);
    const m = JSON.parse(sh(process.platform === "win32" ? "python" : "python3", [path.join(__dirname, "decotaste_feat.py"), "--motion", d]).trim());
    const js = T.judge([0, 10, 20, 30].map(k => path.join(d, String(k).padStart(3, "0") + ".png")).filter(fs.existsSync), M), still = js.slice().sort((p, q) => p.score - q.score)[js.length >> 1], ms = motionScore(m);
    const r = { id: st.id, slug: st.slug, fx: st.fx, still: +still.score.toFixed(2), motion: ms, total: +(0.5 * still.score + 0.5 * ms).toFixed(2),
      m: { change: m.change, jerk: m.jerk, moving: m.moving, period: m.period, empty: m.empty, pop: m.pop },
      reasons: still.reasons.slice(0, 2).map(x => ({ feature: x.feature, bad: x.bad, knob: x.knob })).concat(m.jerk > 0.9 ? [{ feature: "jerk", bad: "the light jumps between frames (steps, not a smooth fade)", knob: "fx.fade / fx.speed" }] : [], m.change > 4 ? [{ feature: "change", bad: "too much changes at once (busy)", knob: "fx.amplitude" }] : [], m.moving < 0.02 ? [{ feature: "still", bad: "barely moves", knob: "fx.amplitude / fx.size" }] : [], m.change > 0 && m.change < 0.15 ? [{ feature: "soft", bad: "too soft to read (his: \"a bit too soft\")", knob: "breathe lo / hi" }] : [], m.empty > 0.3 ? [{ feature: "empty", bad: `all out ${Math.round(m.empty * 100)}% of the loop (his: \"never fully empty\")`, knob: "fx rest level / repeat sooner" }] : [], m.pop > 0.7 ? [{ feature: "pop", bad: "lights pop in and out (his: \"disappear and reappear\")", knob: "fade in/out, keep them running" }] : []) };
    res.push(r); log(r); console.log(`${st.id.padEnd(18)} still ${r.still.toFixed(1)}  motion ${r.motion.toFixed(1)}  total ${r.total.toFixed(1)}  (change ${m.change}, jerk ${m.jerk}, moving ${m.moving})`);
  }
  fs.writeFileSync(path.join(KD, round === 1 ? "anim.json" : `anim_r${round}.json`), JSON.stringify({ note: "animated deco combos (tools/decoanim.js): still judge (median of 4 frames) + motion score from his words, ordered like his round-1 ratings", at: new Date().toISOString(), clips: res }, null, 1));
  return res;
}

module.exports = { COMBOS, COMBOS2, ROUNDS, build, runs, motionScore };
if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0] || "all", opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? +a[i + 1] : d; };
  const round = opt("--round", 1), LVL = lvlOf(round);
  if (cmd === "build" || cmd === "all") {
    const { GD, writeGdlvl } = require("./io.js"), b = build(round);
    fs.mkdirSync(path.dirname(LVL), { recursive: true });
    writeGdlvl(LVL, GD.newRecord(round === 1 ? "GDLM deco anim lab" : `GDLM deco anim lab r${round}`, "Glow, light running round the blocks, a sweep inside, spikes that beat, mixed (auto). Made by humans, with Claude"), b.lvl);
    const slug = s => s.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
    fs.writeFileSync(LVL.replace(/\.gdlvl$/, ".stations.json"), JSON.stringify({ stations: b.stations.map(s => Object.assign({ slug: slug(s.id) }, s)) }, null, 1));
    console.log(`-> ${path.relative(ROOT, LVL)}: ${b.stations.length} stations, ${b.nTrig} triggers, ${b.secs.toFixed(1)} s`);
  }
  if (cmd === "render" || cmd === "all") render({ round, fps: opt("--fps", 10), secs: opt("--secs", CYCLE) });
  if (cmd === "judge" || cmd === "all") judge(round);
}
