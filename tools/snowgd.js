// node tools/snowgd.js <level.gdlvl> --events <plan.json> [--out <file>] [--tilt 6] [--scale 1.4] [--hazrun mix|flags|rope|cones|boards] [--song <ng id> [--offset <s>]]
//   -- the Snow Games editor's 3D view (lib/snow3d.js, his picture 2026-12-04: "whats the point of showing me something if you
//   are not doing it") built into the GD level itself, as deco over the unchanged gameplay. GD's camera looks straight at the
//   layout, which IS the editor's top view (x = down the run, y = across it), so every ball / wave / ship section gets:
//   a snow lane between its floor and roof rows with pale diagonal stripes, snow banks with low grey fences (wave / ship banks
//   kill: a red glow along their edge), each spike as a red-white flag pole on a red ring (the spike itself faded out, its
//   hitbox untouched), each wall block as a red-white crash board with a lit top (ball: a snow block with a fence), the
//   player as the editor's skier (standing body locked to the player, skis turning with the route, the jacket blue / yellow
//   by gravity), the camera tilted a few degrees (the run goes gently downhill), and the end signature.
//   --events: the route the level is checked with ({events} or [..]; the editor's own presses, tools/snowcut.js).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { readGdlvl, writeGdlvl, GD } = require("./io.js");
const FX = require("./effects.js"), K = require("./scenekit.js"), S3 = require("../lib/snow3d.js"), SG = require("./signature.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TPS = 240, B = 30, END_TAIL = 1900, END_AFTER = 2.55;     // units of lane kept past the last play for the auto ending

const COL = { cone: [255, 128, 32], coneDk: [214, 84, 14], band: [255, 214, 40], bandDk: [222, 170, 12], orbTd: [12, 120, 112], orbYd: [196, 140, 10], tape: [230, 30, 60], board: [214, 26, 66], boardDk: [140, 14, 40], boardLt: [255, 120, 140], post: [52, 60, 78], sky: [159, 195, 232], ground: [223, 238, 250], snow: [244, 249, 255], stripe: [228, 238, 251], bank: [244, 249, 255], bankEdge: [176, 192, 214],
  fence: [120, 132, 150], red: [224, 35, 78], white: [255, 255, 255], top: [255, 233, 238], dark: [122, 16, 32], ring: [255, 42, 74], ringIn: [158, 21, 48], foot: [122, 16, 32], front: [224, 35, 78], frontS: [67, 180, 255], whiteA: [255, 255, 255], topA: [255, 220, 228], shade: [0, 0, 0], net: [224, 35, 78], netLine: [224, 35, 78], ball: [120, 132, 150], railHi: [255, 138, 160], post: [122, 16, 32], plate: [42, 58, 88], side: [122, 16, 32], slide: [67, 180, 255], slideTop: [191, 230, 255], orbY: [255, 210, 61], orbT: [25, 211, 197],
  pole: [255, 255, 255], flag: [214, 26, 66], knob: [29, 43, 68], glow: [224, 35, 78], ice: [120, 205, 255],
  skin: [255, 217, 184], beanie: [224, 57, 62], blue: [47, 123, 255], yellow: [255, 204, 31], pack: [74, 79, 92], legs: [51, 65, 90], ski: [224, 57, 62], skiSole: [15, 22, 38], shadow: [170, 186, 210] };

function build(file, o = {}) {
  const R = readGdlvl(file), lv = R.level;
  // one fixed zoom for the whole level (Evgeni 2026-12-04: "the player is still pulsing ... my body gets bigger and smaller a bit"): the base
  // level's own zoom triggers (1913: to 1.0 at the start and the wave, 0.77 at the ship) zoomed the view and him in and out over 0.5 s;
  // only S3.ZOOM_GD (set below) stays. Its camera offsets (1916) go too, since the static camera chain holds the view.
  { const n = lv.objects.length; lv.objects = lv.objects.filter(ob => ob.id !== 1913 && ob.id !== 1916); if (lv.objects.length < n) console.log("camera: " + (n - lv.objects.length) + " zoom / offset triggers of the base level dropped"); }
  // no empty stretch after the play (Evgeni 2026-12-04: "lets just remove all the empty stuff after the play"): the lane past the
  // last hazard / orb / portal goes, a short run-out (TAIL units, ~1 s) kept for the end; --no-trim keeps it all
  let lastPlay = null;
  if (o.trim !== false) { let last = -1e9; for (const ob of lv.objects) { const d = GD.objInfo(ob.id); if (d && d.kind !== "solid" && d.kind !== "slope" && d.kind !== "decoration" && d.kind !== "trigger" && ob.id !== 1755) last = Math.max(last, ob.x); }
    lastPlay = last; const TAIL = o.ending ? END_TAIL : 600, cut = last + TAIL, n0 = lv.objects.length;
    if (o.ending) { const sx = Math.max(...lv.objects.filter(ob => (GD.objInfo(ob.id) || {}).kind === "solid").map(ob => ob.x)), edge = lv.objects.filter(ob => ob.x === sx && (GD.objInfo(ob.id) || {}).kind === "solid");   // the lane's banks run on to the end
      for (let x = sx + B; x <= cut; x += B) for (const ob of edge) lv.objects.push(Object.assign({}, ob, { x, props: Object.assign({}, ob.props) })); } lv.objects = lv.objects.filter(ob => ob.x <= cut); if (lv.objects.length < n0) console.log("trimmed " + (n0 - lv.objects.length) + " objects past x " + Math.round(cut) + " (last play at " + Math.round(last) + ")"); }
  let world = GD.makeWorld(lv.objects, lv.header);
  let events = o.events, run = GD.run(world, events);
  // the auto ending (Evgeni's sketch: after the last gate nothing he presses changes anything; up a snow ramp, a flip, through the
  // finish): the planned presses stop just past the last play (kL), the real ship is hidden, an ending skier takes over
  let kL = null;
  if (o.ending && lastPlay != null) { kL = run.path.findIndex(q => q.x > lastPlay + 30);
    const ev = events.filter(e => e.tick <= kL); if (ev.length && ev[ev.length - 1].type === "press") ev.push({ tick: kL + 1, type: "release" }); events = ev; run = GD.run(world, events); }
  // end right after the jump (Evgeni 2026-12-04: "can we end after jump directly? i dont like that empty continuation without deco"):
  // the lane is cut END_AFTER s past the hand-off (ramp 0.6 + 0.3, flight 1.0, the finish line 0.35 after landing, then 0.3 more; the judges score him in the air)
  let xEnd = Infinity;
  if (kL != null && kL > 0) { const xE = xEnd = run.path[Math.min(run.path.length - 1, kL + Math.round(END_AFTER * TPS))].x, n1 = lv.objects.length;
    lv.objects = lv.objects.filter(ob => ob.x <= xE); if (lv.objects.length < n1) { console.log("ending: lane cut at x " + Math.round(xE) + " (" + (n1 - lv.objects.length) + " objects)"); world = GD.makeWorld(lv.objects, lv.header); run = GD.run(world, events); } }
  const p = run.path.slice();
  if (!run.done) throw new Error("the given route does not clear the level (dies at x " + Math.round(p[p.length - 1].x) + ")");
  const c = FX.context({ path: p, grid: { t0: 0, period: 0.5 }, ch0: 700, group0: 7001 });
  const ch = {}; for (const k in COL) ch[k] = c.channel(COL[k], k === "glow" || k === "net" ? { opacity: k === "net" ? 0.2 : 0.22 } : k === "foot" ? { opacity: 0.16 } : k === "front" || k === "frontS" ? { opacity: 0.45 } : k === "side" ? { opacity: 0.55 } : k === "whiteA" ? { opacity: 0.5 } : k === "topA" ? { opacity: 0.4 } : k === "shade" ? { opacity: 0.25 } : k === "netLine" ? { opacity: 0.35 } : k === "ball" ? { opacity: 0.12 } : {});
  const out = [], D = (id, x, y, op) => out.push(K.obj(id, x, y, op));
  // heights go straight up the SCREEN, only the ground (x, y) is tilted with the camera (Evgeni 2026-12-04: "the Z in the objects has to be
  // parallel to the screen ... if all is tilted is like tilted 2d"): a height h is the world vector h (-sin t, cos t), so a lifted flat
  // piece moves by it, and an upright piece is turned back by the tilt about its base (lib/snow3d.js gdView draws the same)
  const TT = (o.tilt || 0) * Math.PI / 180, ZS = Math.sin(TT), ZC = Math.cos(TT), ROT = -(o.tilt || 0);
  const LIFT = (id, x, y, h, op) => D(id, x - ZS * h, y + ZC * h, op);
  // depth: pieces standing on the snow get a z order from their ground y, far first, so a nearer piece covers (or shows through) what is
  // behind it, never the other way (Evgeni 2026-12-04: "every item down hides the item below"); lib/snow3d.js gdView sorts the same way
  const DZ = (y, k) => k + 6 * (14 - Math.max(-3, Math.min(16, Math.floor(y / B)))) - 50;
  // an upright piece on the field (Evgeni 2026-12-04: "all the objects should be on that axis"): its local x runs along the field's x,
  // its local y straight up the screen (the editor's upr shears the same way); GD has no shear, so a wide part lies along the field's x
  // (its rotation without ROT) and a tall one stands up the screen (ROT): either is off the true shear by under a unit at these sizes
  const UP = (id, bx, by, lx, ly, op) => { const o2 = Object.assign({ rot: ROT }, op), ex = (o2.rot || 0) - ROT, turned = Math.abs(((ex % 180) + 180) % 180 - 90) < 45;
    if (id === 211 && o2.sx != null && o2.sy != null && (turned ? o2.sy > o2.sx : o2.sx > o2.sy)) o2.rot = ex;
    return D(id, bx + lx - ly * ZS, by + ly * ZC, o2); }, UPo = UP;
  const SS = S3.sections(GD, lv).filter(s => s.view === "top");
  const solid = new Set(), hz = [];
  for (const ob of lv.objects) { const d = GD.objInfo(ob.id); if (!d) continue; if (d.kind === "solid") solid.add(Math.floor(ob.x / B) + "," + Math.floor(ob.y / B)); }
  // what bounds a speed gate's span: blocks, slopes and hazards (the ship's fences are spikes), as cells
  const wall = new Set(); for (const ob of lv.objects) { const d = GD.objInfo(ob.id); if (d && /^(solid|slope|hazard)$/.test(d.kind)) wall.add(Math.floor(ob.x / B) + "," + Math.floor(ob.y / B)); }
  const dcell = new Set(); for (const ob of lv.objects) if (ob.id === 1755) dcell.add(Math.floor(ob.x / B) + "," + Math.floor(ob.y / B));
  const endX = p[p.length - 1].x;
  const hideG = c.hideAtStart(c.group());
  // the lanes (lib/snow3d.js lanes(): the editor's GD view draws from the same numbers)
  const pyAt = new Map(); for (const q of p) { const cc = Math.floor(q.x / B); if (!pyAt.has(cc)) pyAt.set(cc, q.y); }
  const LN = S3.lanes(GD, lv, cc => pyAt.has(cc) ? pyAt.get(cc) : null), bank = LN.bank, midAt = LN.midAt;
  for (const s of SS) {
    const c0 = Math.floor(Math.max(-90, s.x0) / B), c1 = Math.floor(Math.min(s.x1, endX + 600) / B), deadly = s.mode !== "ball";
    const myRuns = LN.runs.filter(r => r.s.x0 === s.x0), cols = []; for (const r of myRuns) for (let cc = r.c0; cc <= r.c1; cc++) cols.push({ cc, f: r.f, r: r.r });
    // runs of columns with the same lane: snow, banks, edges, glow
    for (const run of myRuns) { const i = 0, j = run.c1 - run.c0, cols1 = [{ cc: run.c0, f: run.f, r: run.r }];
      const xa = run.c0 * B, w = (j - i + 1) * B, xm = xa + w / 2, yLo = (run.f + 1) * B, yHi = run.r * B, sx = w / B + 0.05;
      D(211, xm, (yLo + yHi) / 2, { ch: ch.snow, z: "B4", zo: 1, sx, sy: (yHi - yLo) / B });
      D(211, xm, yLo - 210, { ch: ch.bank, z: "B3", zo: 1, sx, sy: 14 }); D(211, xm, yHi + 210, { ch: ch.bank, z: "B3", zo: 1, sx, sy: 14 });
      // a two-rail fence standing just outside the lane and a red edge where touching kills -- not where the ship's hazard walls close
      // the strip off (lib/snow3d.js lanes().open: viewers stand there instead)
      for (const [side, e, d] of [["bot", yLo, -1], ["top", yHi, 1]]) for (const [xa, xb, ca, cb] of LN.fence(run, side)) {
        const xs = (xa + xb) / 2, sxs = (xb - xa) / B + 0.05;
        for (const px of S3.fencePosts(xa, xb, ca, cb)) { UP(211, px, e + d * 4, 0, 8, { ch: ch.knob, z: "T1", zo: DZ(e + d * 4, 0), sx: 0.1, sy: 0.53 }); UP(211, px, e + d * 4, 0, 16, { ch: ch.knob, z: "T1", zo: DZ(e + d * 4, 0), sx: 0.17, sy: 0.1 }); }
        for (const h of [7, 14]) LIFT(211, xs, e + d * 4, h, { ch: ch.fence, z: "T1", zo: DZ(e + d * 4, 1), sx: sxs, sy: 0.067 });
        if (deadly) { D(211, xs, e - d * 3, { ch: ch.glow, z: "B2", zo: 3, sx: sxs, sy: 0.2 }); D(211, xs, e - d * 0.75, { ch: ch.red, z: "B2", zo: 4, sx: sxs, sy: 0.05 }); } }
      }
    if (s.mode === "wave") for (const cl of cols) { const x = cl.cc * B + 15, lo = (cl.f + 1) * B, hi = cl.r * B;   // the wave's slide edges
      if (dcell.has(cl.cc + "," + cl.f) || dcell.has(cl.cc + "," + (cl.f + 1))) { D(211, x, lo + 4, { ch: ch.slide, z: "B2", zo: 7, sx: 1.02, sy: 0.27 }); D(211, x, lo + 7, { ch: ch.slideTop, z: "B2", zo: 8, sx: 1.02, sy: 0.07 }); }
      if (dcell.has(cl.cc + "," + cl.r) || dcell.has(cl.cc + "," + (cl.r - 1))) { D(211, x, hi - 4, { ch: ch.slide, z: "B2", zo: 7, sx: 1.02, sy: 0.27 }); D(211, x, hi - 7, { ch: ch.slideTop, z: "B2", zo: 8, sx: 1.02, sy: 0.07 }); } }
    const lo = Math.min(...cols.map(c => c.f)) + 1, hi = Math.max(...cols.map(c => c.r)), ang = 22, sl = (hi - lo) / Math.cos(ang * Math.PI / 180);
    // the stripes end exactly on the field (Evgeni 2026-12-04: "the stripes ending exactly on the field and not outside"), per lane run,
    // straight across on the block grid (lib/snow3d.js gdView draws the same)
    for (const run of myRuns) { const a = run.c0 * B, b = (run.c1 + 1) * B, yLo = (run.f + 1) * B, yHi = run.r * B;
      for (let cc = Math.floor(run.c0 / 4) * 4; cc * B < b; cc += 4) { const x0 = Math.max(a, cc * B), x1 = Math.min(b, cc * B + 2 * B); if (x1 > x0) D(211, (x0 + x1) / 2, (yLo + yHi) / 2, { ch: ch.stripe, z: "B3", zo: 2, sx: (x1 - x0) / B, sy: (yHi - yLo) / B }); } }
    // the play inside the lane
    for (const ob of lv.objects) { if (ob.x < s.x0 || ob.x >= s.x1) continue; const d = GD.objInfo(ob.id); if (!d) continue; const r = Math.floor(ob.y / B), cc = Math.floor(ob.x / B);
      if ((d.kind === "solid" || d.kind === "slope") && bank.has(cc + "," + r)) { ob.props = ob.props || {}; ob.props[57] = (ob.props[57] ? ob.props[57] + "." : "") + hideG; continue; }   // the banks' own blocks faded out: the border is only its fences
      if (d.kind === "solid" || d.kind === "slope" || ob.id === 1755) { ob.props = ob.props || {}; ob.props[57] = (ob.props[57] ? ob.props[57] + "." : "") + hideG; }   // the real block faded out (it still collides): the see-through fence is drawn on it
      if (d.kind === "hazard") hz.push([ob, s]);
      else if (d.kind === "solid" || d.kind === "slope") {
        const x = ob.x, y = ob.y;
        if (deadly) {   // a red crash fence box on the block's hitbox, raised HW (height up the screen, as the poles and the skier): its footprint, a
          // front face where the cell below is open, a see-through raised top, rails (blue where it slides), corner posts -- lib/snow3d.js gdView draws the same
          const HW = 14, upO = !solid.has(cc + "," + (r + 1)), dnO = !solid.has(cc + "," + (r - 1)), lO = !solid.has((cc - 1) + "," + r), rO = !solid.has((cc + 1) + "," + r);
          const slU = s.mode === "ship" || dcell.has(cc + "," + (r + 1)), slD = s.mode === "ship" || dcell.has(cc + "," + (r - 1));
          const LEG = 4, HH = (HW - LEG) / 2 + LEG, z = k => DZ(y, k);   // walls on legs (Evgeni 2026-12-04: "no sides, and the front have no legs")
          D(211, x, y, { ch: ch.foot, z: "B2", zo: 3, s: 1 });   // footprint, on the snow
          if (upO) { LIFT(211, x, y + 15, HH, { ch: ch.foot, z: "T1", zo: z(0), sx: 1, sy: (HW - LEG) / B }); for (const qx of [-1, 1]) UP(211, x + qx * 15, y + 15, 0, (HW + 1) / 2, { ch: ch.post, z: "T1", zo: z(0), sx: 0.133, sy: (HW + 1) / B }); }   // the back wall and posts
          LIFT(211, x, y, HW, { ch: ch.topA, z: "T1", zo: z(1), s: 1 });   // the raised top: a see-through net
          for (const q of [-7.5, 0, 7.5]) { LIFT(211, x + q, y, HW, { ch: ch.netLine, z: "T1", zo: z(1), sx: 0.033, sy: 1 }); LIFT(211, x, y + q, HW, { ch: ch.netLine, z: "T1", zo: z(1), sx: 1, sy: 0.033 }); }
          if (lO) { LIFT(211, x - 15 - ZS * HH / 2, y, HH, { ch: ch.side, z: "T1", zo: z(2), sx: Math.max(0.08, ZS * (HW - LEG) / B), sy: 1 });   // the near side: a shaded face
            for (const dy of [-15, 15]) UP(211, x - 15, y + dy, 0, (HW + 1) / 2, { ch: ch.post, z: "T1", zo: z(2), sx: 0.1, sy: (HW + 1) / B }); }
          if (dnO) { LIFT(211, x, y - 15, HH, { ch: slD ? ch.frontS : ch.front, z: "T1", zo: z(3), sx: 1, sy: (HW - LEG) / B });   // the front wall, on legs, straight up the screen
            for (const q of [-7.5, 0, 7.5]) UP(211, x + q, y - 15, 0, HH, { ch: ch.whiteA, z: "T1", zo: z(3), sx: 0.04, sy: (HW - LEG) / B }); LIFT(211, x, y - 15, HH, { ch: ch.whiteA, z: "T1", zo: z(3), sx: 1, sy: 0.04 }); }
          for (const [dy, op, sl] of [[1, upO, slU], [-1, dnO, slD]]) if (op) { LIFT(211, x, y + dy * 15, HW, { ch: sl ? ch.slide : ch.red, z: "T1", zo: z(dy > 0 ? 1 : 4), sx: 1, sy: 0.133 }); LIFT(211, x, y + dy * 15, HW, { ch: sl ? ch.white : ch.railHi, z: "T1", zo: z(dy > 0 ? 1 : 4), sx: 1, sy: 0.04 }); }
          if (lO) LIFT(211, x - 15, y, HW, { ch: ch.red, z: "T1", zo: z(4), sx: 0.1, sy: 1 }); if (rO) LIFT(211, x + 15, y, HW, { ch: ch.red, z: "T1", zo: z(1), sx: 0.1, sy: 1 });
          if (dnO) for (const qx of [-1, 1]) if (qx < 0 ? (lO || cc % 2 === 0) : (rO || cc % 2 === 1)) UP(211, x + qx * 15, y - 15, 0, (HW + 1) / 2, { ch: ch.post, z: "T1", zo: z(5), sx: 0.133, sy: (HW + 1) / B }); }   // the front legs, snow to top
        else {   // ball: a fence on the block's open edges, nothing on the snow itself (Evgeni 2026-12-04: a grey fill "doesnt match the field so it looks unnatural")
          for (const [dy, op] of [[1, !solid.has(cc + "," + (r + 1))], [-1, !solid.has(cc + "," + (r - 1))]]) if (op) for (const h of [4, 11]) LIFT(211, x, y + dy * 15, h, { ch: ch.fence, z: "T1", zo: DZ(y + dy * 15, 1), sx: 1, sy: 0.067 });   // rails standing on its open edges
          if (cc % 2 === 0) for (const dy of [-15, 15]) UP(211, x - 15, y + dy, 0, 6.5, { ch: ch.knob, z: "T1", zo: DZ(y + dy, 2), sx: 0.1, sy: 13 / B }); } } }
  }
  // the run-out: the last lane goes on as plain snow past the view, so the end never shows the void. GD's level length is its furthest
  // object, so these are ONE wide snow piece and two rails centred on the lane's end: nothing lengthens the level
  { const lr = LN.runs.reduce((m, q) => q.c1 > m.c1 ? q : m), xm = (lr.c1 + 1) * B, sx = 3000 / B, yLo = (lr.f + 1) * B, yHi = lr.r * B;
    D(211, xm, (yLo + yHi) / 2, { ch: ch.snow, z: "B4", zo: 0, sx, sy: (yHi - yLo) / B + 30 });
    for (const [e, d] of [[yLo, -1], [yHi, 1]]) for (const h of [7, 14]) LIFT(211, xm, e + d * 4, h, { ch: ch.fence, z: "T1", zo: DZ(e + d * 4, 1), sx, sy: 0.067 }); }
  // ski tracks behind the skier (lib/snow3d.js trackSegs; the editor draws the same): two faint lines per piece, each chunk of TRACK_CHUNK s
  // a group at alpha 0, faded in once the player has passed its END: laid behind the skis as he goes, never ahead (Evgeni 2026-12-04: "ski marks on our path, appearing as we go")
  // OFF by default since 2026-12-04 (Evgeni in GD: "the whole ski marks are messy and buggy and the ship has no marks at all", "it should
  // be a smooth trail"): the lock-to-player-Y chunks scatter in GD. --tracks puts them back; GD's own wave / ship trail is left to show
  if (o.tracks) { const tch = c.channel([185, 203, 227], { opacity: 0.8 }), segs = S3.trackSegs(p.map(q => q.x), p.map(q => q.y), S3.sections(GD, lv)), gs = new Map();
    // the marks follow HIS line, not the plan (Evgeni 2026-12-04, playing it: "the trail doesnt follow me, its still the original path"):
    // a chunk ending at te is built where the plan is at tick 0 (shifted by y0 - plan(te)) and locked to the player's Y from the start
    // until te, so it lands at plan offset + where he really is at te; then it fades in and stays
    const yAt = t => p[Math.min(p.length - 1, Math.round(t * TPS))].y;
    for (const q of segs) { const k = Math.floor(q.t / S3.TRACK_CHUNK), te = (k + 1) * S3.TRACK_CHUNK; if (!gs.has(k)) { const g = c.group(); gs.set(k, g); out.push(K.alpha(p[0].x - 20, g, 0, 0), K.trig(901, p[0].x - 20, { 51: String(g), 59: "1", 10: String(+te.toFixed(3)) }), K.alpha(c.xAt(te), g, 1, 0.1)); }
      const a = q.ang * Math.PI / 180, nx = -Math.sin(a), ny = Math.cos(a), sh = p[0].y - yAt(te);
      for (const s2 of [-1, 1]) D(211, q.x + nx * s2 * S3.TRACK_GAP, q.y + sh + ny * s2 * S3.TRACK_GAP, { ch: tch, z: "B2", zo: 2, sx: q.len / B, sy: 1.5 / B, rot: -q.ang, groups: [gs.get(k)] }); }
    console.log("ski tracks: " + segs.length * 2 + " pieces in " + gs.size + " groups"); }
  // spikes -> flag poles (the spike faded out; its hitbox stays)
  // the pennants wave (lib/snow3d.js WIND / windAngle: the editor shows the same): a rotate trigger per swing per wind group
  // LAG (Evgeni 2026-12-04: "we need to make sure level doesnt get laggy"): GD pays for every object a move / rotate trigger moves, on
  // screen or not, and the wind, flora, hops and cheers once moved ALL their copies in the level (2.5-3.9k objects a group, all level
  // long). Now every animated group is split into CHW-wide chunks along x, and a chunk is animated only while the player is near it
  // (from ANIM_PRE units before it to ANIM_POST after); each chunk's swing starts and ends at rest, so relative moves never drift.
  const CHW = 900, ANIM_PRE = 900, ANIM_POST = 600, T_END = (p.length - 1) / TPS + 2;
  const tAtX = x => { let lo = 0, hi = p.length - 1; if (x <= p[0].x) return 0; if (x >= p[hi].x) return hi / TPS; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].x < x) lo = m; else hi = m; } return hi / TPS; };
  const chunkOf = x => Math.floor(x / CHW), chunkWin = k => [tAtX(k * CHW - ANIM_PRE), tAtX((k + 1) * CHW + ANIM_POST)];
  const chunked = n => { const m = new Map(); return (k, g) => { const key = k * n + g; if (!m.has(key)) m.set(key, c.group()); return m.get(key); }; };
  const used = new Map(); const use = (name, k) => { if (!used.has(name)) used.set(name, new Set()); used.get(name).add(k); };
  // a swinging chunk: +a over half a period, then -2a, +2a, ... full periods, and back to rest with a last half
  const swing = (ta, tb, w, f) => { let t = Math.max(ta, 0) + w.d, k = 0; f(t, 1, w.p / 2); t += w.p / 2; k = 1;
    while (t + w.p / 2 < tb) { f(t, k % 2 ? -2 : 2, w.p); t += w.p; k++; } f(t, k % 2 ? -1 : 1, w.p / 2); };
  const windC = chunked(S3.WIND.length), windG = { length: S3.WIND.length };
  const windOf = (x, g) => { const k = chunkOf(x); use("wind", k); return windC(k, g); };
  // hazard runs (Evgeni 2026-12-04: "for the series of spikes ( which is not a single ), we could make some other hazards. and connect
  // them ... something that doesnt hide the gameplay much, like the flags now"): spikes touching (8 ways) form a run; o.hazRun picks how a
  // run of 2+ is drawn -- "flags" (each its own flag pole), "rope" (poles, a rope between their tops, pennants only at the ends),
  // "cones" (orange cones with a tape between), "boards" (a low red crash board per spike, joined into a wall); singles stay flag poles
  const rc = new Set(); for (const q of p) rc.add(Math.floor(q.x / B) + "," + Math.floor(q.y / B));
  const HZR = S3.hazRuns(hz.map(([ob, s]) => ({ x: ob.x, y: ob.y, mode: s.mode })), rc, o.hazRun || "mix"), runs = HZR.runs;   // thin walls along each run's spine (lib/snow3d.js hazRuns)
  const bar = (ax, ay, bx, by, h, op) => { const x0 = ax - ZS * h, y0 = ay + ZC * h, x1 = bx - ZS * h, y1 = by + ZC * h, L = Math.hypot(x1 - x0, y1 - y0);
    D(211, (x0 + x1) / 2, (y0 + y1) / 2, Object.assign({ z: "T1", sx: L / B, rot: -Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI }, op)); };
  const flagPole = (x, y, pennant) => { D(497, x, y, { ch: ch.ring, z: "B2", zo: 5, sx: 0.52, sy: 0.26 }); D(497, x, y, { ch: ch.ringIn, z: "B2", zo: 6, sx: 0.34, sy: 0.17 });   // a solid red ring, dark core: never white on the snow (Evgeni 2026-12-04)
    for (let k = 0; k < 5; k++) UP(211, x, y, 0, 3.5 + k * 7, { ch: k % 2 ? ch.white : ch.red, z: "T1", zo: DZ(y, 2), sx: 0.12, sy: 0.233 });   // a slim banded pole straight up the screen
    if (pennant) { const wg = [windOf(x, S3.windGroup(x))];   // a pennant flush on the pole (Evgeni 2026-12-04: "the flag is wierdly attached to the pole"):
      // two of GD's right triangles (693), their straight edge on the pole's side, meeting in a point 18 out; each turns about its own
      // centre with the wind, so they stay together within ~0.7 unit at WIND_A
      UP(693, x, y, 1.2 + 9, 29.5 + 2.75, { ch: ch.flag, z: "T1", zo: DZ(y, 1), sx: 0.6, sy: 5.5 / B, flipX: true, groups: wg });
      UP(693, x, y, 1.2 + 9, 29.5 - 2.75, { ch: ch.flag, z: "T1", zo: DZ(y, 1), sx: 0.6, sy: 5.5 / B, flipX: true, flipY: true, groups: wg }); }
    UP(497, x, y, 0, 36, { ch: ch.knob, z: "T1", zo: DZ(y, 3), s: 0.1 }); };
  for (const [ob] of hz) { ob.props = ob.props || {}; ob.props[57] = (ob.props[57] ? ob.props[57] + "." : "") + hideG; }   // every spike faded out; its hitbox stays
  for (const run of runs) { const HS = run.style, P = run.pts;
    if (HS === "flags") { for (const k of run.m) flagPole(hz[k][0].x, hz[k][0].y, true); continue; }
    for (const [A, Bo] of run.segs) { const zo = DZ(Math.max(A.y, Bo.y), 1);   // the spine and the cross walls over spread clusters (lib/snow3d.js hazRuns)
      if (HS === "rope") { bar(A.x, A.y, Bo.x, Bo.y, 26, { ch: ch.tape, zo, sy: 2.4 / B }); bar(A.x, A.y, Bo.x, Bo.y, 14, { ch: ch.band, zo, sy: 1.6 / B }); }   // nothing white on the snow: a yellow band (Evgeni 2026-12-04)
      else if (HS === "cones") bar(A.x, A.y, Bo.x, Bo.y, 9, { ch: ch.tape, zo, sy: 2.2 / B });
      else if (HS === "boards") {   // a padded race board, as detailed as the poles and people (Evgeni 2026-12-04: "very weak hazards ... we need the detail balanced in the field of game"):
        // its shadow on the snow, a shaded foot, the red pad, a lit top rail, a white band with sponsor patches along it
        D(211, (A.x + Bo.x) / 2 + 4, (A.y + Bo.y) / 2 - 3, { ch: ch.shade, z: "B2", zo: 4, sx: Math.hypot(Bo.x - A.x, Bo.y - A.y) / B, sy: (Math.abs(Bo.y - A.y) > 1.5 * Math.abs(Bo.x - A.x) ? 3 : 6) / B, rot: -Math.atan2(Bo.y - A.y, Bo.x - A.x) * 180 / Math.PI });
        // a board across the lane is an upright panel (Evgeni 2026-12-04, his sketch "how fences look now and how they should be"): its
        // foot on the slanted ground line, its top the same line raised straight up, the posts its vertical sides -- not a slab lying on
        // the snow. Built as thin strips along the line, one per unit of height, each as thick as the panel is wide there, so the stack
        // fills the sheared panel (lib/snow3d.js draws the same polygon); bands by height: dark foot, red, white band, lit top rail
        const L0 = Math.hypot(Bo.x - A.x, Bo.y - A.y) || 1, sinT = Math.abs(((Bo.x - A.x) * ZC + (Bo.y - A.y) * ZS) / L0);
        if (Math.abs(Bo.y - A.y) > 1.5 * Math.abs(Bo.x - A.x)) { const H = S3.BOARD_H, th = Math.max(1.4, sinT * 1.25);
          for (let h = 0.5; h < H; h += 1) bar(A.x, A.y, Bo.x, Bo.y, h + 0.5, { ch: h < 2.5 ? ch.boardDk : h >= H - 1.5 ? ch.boardLt : h >= 7 && h < 10 ? ch.white : ch.board, zo, sy: th / B }); }
        else { bar(A.x, A.y, Bo.x, Bo.y, 7.5, { ch: ch.board, zo, sy: 13 / B }); bar(A.x, A.y, Bo.x, Bo.y, 2.5, { ch: ch.boardDk, zo: zo + 1, sy: 3 / B });
          bar(A.x, A.y, Bo.x, Bo.y, 14, { ch: ch.boardLt, zo: zo + 1, sy: 2.5 / B }); bar(A.x, A.y, Bo.x, Bo.y, 8, { ch: ch.white, zo: zo + 1, sy: 3 / B }); }
        const L = Math.hypot(Bo.x - A.x, Bo.y - A.y), n = Math.abs(Bo.y - A.y) > 1.5 * Math.abs(Bo.x - A.x) ? 0 : Math.max(1, Math.round(L / 30));   // no patches on a cross panel: seen edge on they stuck out into the air (Evgeni 2026-12-04: "red lines ... attached to air")
        for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; UP(211, A.x + (Bo.x - A.x) * f, A.y + (Bo.y - A.y) * f, 0, 8, { ch: ch.boardDk, z: "T1", zo: zo + 2, sx: 7 / B, sy: 2 / B }); } } }
    run.posts.forEach((q, i) => { const x = q.x, y = q.y;
      if (HS === "cones") { D(497, x + 5, y - 1, { ch: ch.shade, z: "B2", zo: 5, sx: 0.36, sy: 0.14 });   // a soft shadow beside the foot, not under it
        // a smooth cone (Evgeni 2026-12-04: "the cones are too pixelated compared to other objects"): each layer a triangle with its
        // apex at the top, as two of GD's right triangles (693: right angle bottom right, legs left and up) back to back, so the
        // yellow band (never white on the snow) is cut on the cone's own slope; a flat foot plate under it
        // (2nd round, "the details on the pole way too pixelated compared to the flag"): bigger, each layer's right half a shade darker
        // so it reads as round, an oval foot on the snow instead of a square plate
        const CH = 27, CB = 11, cone = (h0, h1, cl, cr, zk) => { const hh = CH - h0, bw = CB * hh / CH;
          for (const sgn of [-1, 1]) UP(693, x, y, sgn * bw / 2, h0 + hh / 2, { ch: sgn < 0 ? cl : cr, z: "T1", zo: DZ(y, zk), sx: bw / B, sy: hh / B, flipX: sgn > 0 }); };
        // (3rd round, "it feels like they are flying and we see their bottom"): no foot disk; the body reaches the snow and ends in the
        // front arc of its base, an oval exactly as wide as the body behind it, so no outline of the underside shows
        UP(497, x, y, 0, 0, { ch: ch.cone, z: "T1", zo: DZ(y, 1), sx: CB / B, sy: 3.6 / B });
        cone(0, CH, ch.cone, ch.coneDk, 2); cone(10, CH, ch.band, ch.bandDk, 3); cone(16, CH, ch.cone, ch.coneDk, 4); }
      else if (HS === "boards") { D(497, x + 3, y - 2, { ch: ch.shade, z: "B2", zo: 5, sx: 0.4, sy: 0.18 }); UP(211, x, y, 0, 0.8, { ch: ch.post, z: "T1", zo: DZ(y, 3), sx: 9 / B, sy: 1.6 / B });   // a post with a foot on the snow
        UP(211, x, y, 0, 9, { ch: ch.post, z: "T1", zo: DZ(y, 3), sx: 3.5 / B, sy: 18 / B }); UP(211, x, y, -0.8, 9, { ch: ch.white, z: "T1", zo: DZ(y, 4), sx: 1 / B, sy: 16 / B, hsv: "0a1a1a0a0" }); UP(497, x, y, 0, 18.5, { ch: ch.knob, z: "T1", zo: DZ(y, 4), s: 0.09 }); }
      else flagPole(x, y, i === 0 || i === P.length - 1); }); }
  console.log("hazards: " + hz.length + " spikes in " + runs.filter(r => r.style !== "flags").length + " walls + " + runs.filter(r => r.style === "flags").reduce((a, r) => a + r.m.length, 0) + " flags");
  // portals -> gates (a glowing line across the lane, two posts with a banner of the portal's colour), orbs -> glowing poles; the
  // real portal / orb faded out (it still works), as the editor's GD view draws them (Evgeni 2026-12-04: "the orbs and balls as poles
  // again, the portals as gates")
  // a gate's mode sign (lib/snow3d.js gdView modeSign): a dark plate on a stem over the crossbar, the mode's icon in its colour
  // (Evgeni 2026-12-04: "with the ball sign above it (and for other gamemode portals)")
  const modeSign = (m, x0s, y, HG, cc, zo, ox = 0) => { const c = HG + 20, UP = (id, bx, by, lx, ly, op) => UPo(id, bx, by, lx + ox, ly, op), x = x0s, o = (sx, sy, ex) => Object.assign({ ch: ch.knob, z: "T1", zo, sx, sy }, ex);
    UP(211, x, y, 0, (HG + 4 + c - 10) / 2, o(3 / B, (c - 10 - HG - 4) / B)); UP(211, x, y, 0, c, o(24 / B, 22 / B)); UP(211, x, y, 0, c, o(20 / B, 18 / B, { ch: ch.plate }));
    if (m === "ball") { UP(497, x, y, 0, c, o(0.28, 0.28, { ch: cc, zo: zo + 1 })); UP(211, x, y, 0, c, o(14 / B, 2 / B, { zo: zo + 2 })); }
    else if (m === "wave") UP(211, x, y, 0, c, o(10 / B, 10 / B, { ch: cc, zo: zo + 1, rot: ROT + 45 }));   // a dart: a diamond
    else if (m === "ship") UP(693, x, y, 0, c, o(16 / B, 12 / B, { ch: cc, zo: zo + 1 }));
    else if (m === "up" || m === "down") { const d = m === "up" ? 1 : -1;   // gravity: a stem and a chevron pointing where it pulls
      UP(211, x, y, 0, c - d * 2, o(3 / B, 12 / B, { ch: cc, zo: zo + 1 }));
      for (const q of [-1, 1]) UP(211, x, y, q * 3, c + d * 3, o(10 / B, 3 / B, { ch: cc, zo: zo + 1, rot: ROT + q * d * 45 })); }
    else if (m === "cube" || m === "robot") UP(211, x, y, 0, c, o(12 / B, 12 / B, { ch: cc, zo: zo + 1 }));
    else if (/^s\d/.test(m)) { const n = Math.max(1, +m.slice(1)); for (let i = 0; i < n; i++) for (const q of [-1, 1]) UP(211, x, y, (i - (n - 1) / 2) * 4, c + q * 2.5, o(6 / B, 1.8 / B, { ch: cc, zo: zo + 1, rot: ROT + q * 45 })); }   // a speed: n chevrons (lib/snow3d.js)
    else UP(497, x, y, 0, c, o(0.28, 0.2, { ch: cc, zo: zo + 1 }))
    if (S3.MODE_WORD[m]) { const W = S3.WORD, wy = c + W.dy; UP(211, x, y, 0, wy, o(W.w / B, W.h / B)); UP(211, x, y, 0, wy, o((W.w - 4) / B, (W.h - 4) / B, { ch: ch.plate, zo: zo + 1 }));   // the mode's name on a word plate (lib/snow3d.js MODE_WORD)
      out.push(K.text(x + ox - wy * ZS, y + wy * ZC, S3.MODE_WORD[m], W.s, { ch: cc, z: "T4", zo: 1 })); } };
  const hexC = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const MCOL = { 12: [61, 255, 176], 13: [255, 138, 216], 47: [255, 91, 91], 111: [255, 177, 61], 660: [61, 216, 255], 745: [224, 224, 224], 1331: [180, 140, 255], 1933: [255, 225, 77], 10: [67, 180, 255], 11: [255, 210, 61] }, mch = {};
  const STK = S3.gateStacks(lv.objects, ob => S3.isGate(GD, ob));
  for (const s of SS) for (const ob of lv.objects) { if (ob.x < s.x0 || ob.x >= s.x1) continue; const d = GD.objInfo(ob.id); if (!d || d.kind === "decoration" || d.kind === "trigger") continue; const nm = d.name || "";
    const portal = S3.isGate(GD, ob), orb = /orb/.test(nm); if (!portal && !orb) continue;
    ob.props = ob.props || {}; ob.props[57] = (ob.props[57] ? ob.props[57] + "." : "") + hideG; const x = ob.x, y = ob.y;
    if (portal) { const rgb = MCOL[ob.id] || (d.kind === "speed" && d.color ? hexC(d.color) : [180, 140, 255]), key = rgb.join(","), cc = mch[key] || (mch[key] = c.channel(rgb, {})), cg = cc;   // no blending: additive on white snow is white
      const cl = Math.floor(x / B), rn = LN.runs.find(q => cl >= q.c0 && cl <= q.c1), sc = +ob.props[32] || 1, st0 = STK.get(ob) || {}, [ya, yb] = S3.gateSpan(Object.assign({ c: cl }, st0), rn, y, S3.routeYAt(p.map(q => q.x), p.map(q => q.y), x), d.kind === "speed" ? wall : solid, d.kind === "speed"), sp = (yb - ya) / 2; const yc = (ya + yb) / 2;
      const st = STK.get(ob) || { i: 0, n: 1, lead: true }, sgn = S3.gateSign(GD, ob);
      if (st.skip) continue;
      if (!st.lead) { modeSign(sgn, x, yc, 26, cc, DZ(yc - sp, 5), S3.signX(st.i, st.n)); continue; }
      const HG = 26, pa = mch[key + "a"] || (mch[key + "a"] = c.channel(rgb, { opacity: 0.25 }));   // the gate: foot line, a see-through panel, a crossbar, two pillar boxes (lib/snow3d.js gdView)
      D(211, x, yc, { ch: cc, z: "B2", zo: 4, sx: 0.2, sy: 2 * sp / B }); LIFT(211, x, yc, HG / 2, { ch: pa, z: "T1", zo: DZ(yc, 1), sx: 8 / B, sy: (2 * sp + HG) / B });   // foot line, the see-through panel standing on it
      UP(211, x, yc + sp, 0, (HG + 4) / 2, { ch: ch.knob, z: "T1", zo: DZ(yc + sp, 2), sx: 10 / B, sy: (HG + 4) / B }); UP(211, x, yc + sp, 0, HG + 6, { ch: cc, z: "T1", zo: DZ(yc + sp, 2), sx: 10 / B, sy: 4 / B });   // the far pillar, behind the crossbar
      LIFT(211, x, yc, HG, { ch: cc, z: "T1", zo: DZ(yc, 2), sx: 8 / B, sy: 2 * sp / B }); LIFT(211, x, yc, HG - 4, { ch: ch.shade, z: "T1", zo: DZ(yc, 3), sx: 8 / B, sy: 2 * sp / B }); LIFT(211, x, yc, HG, { ch: ch.whiteA, z: "T1", zo: DZ(yc, 3), sx: 2 / B, sy: 2 * sp / B });   // the crossbar
      UP(211, x, yc - sp, 0, (HG + 4) / 2, { ch: ch.knob, z: "T1", zo: DZ(yc - sp, 2), sx: 10 / B, sy: (HG + 4) / B }); UP(211, x, yc - sp, 0, HG + 6, { ch: cc, z: "T1", zo: DZ(yc - sp, 3), sx: 10 / B, sy: 4 / B }); UP(211, x, yc - sp, 0, HG + 7.25, { ch: ch.whiteA, z: "T1", zo: DZ(yc - sp, 4), sx: 10 / B, sy: 1.5 / B });
      modeSign(sgn, x, yc, HG, cc, DZ(yc - sp, 5), S3.signX(st.i, st.n)); }
    else { const oc = ob.id === 84 ? ch.orbT : ch.orbY, og = ch[ob.id === 84 ? "orbTg" : "orbYg"] || (ch[ob.id === 84 ? "orbTg" : "orbYg"] = c.channel((ob.id === 84 ? COL.orbT : COL.orbY).map(v => Math.round(v * 0.35 + 255 * 0.65)), {}));
      // an orb pole that stands out on the snow (Evgeni 2026-12-04: "they blend a bit to the background"): a solid ring of its colour with a
      // dark core on the snow, a dark outlined pole, a bigger head with a pale halo behind it, a white glint
      const od = ob.id === 84 ? ch.orbTd : ch.orbYd;
      D(497, x, y, { ch: oc, z: "B2", zo: 5, sx: 0.66, sy: 0.33 }); D(497, x, y, { ch: od, z: "B2", zo: 6, sx: 0.4, sy: 0.2 });
      UP(211, x, y, 0, 20, { ch: ch.knob, z: "T1", zo: DZ(y, 2), sx: 7 / B, sy: 40 / B }); UP(211, x, y, 0, 20, { ch: oc, z: "T1", zo: DZ(y, 3), sx: 4.5 / B, sy: 39 / B }); UP(211, x, y, -0.8, 20, { ch: ch.white, z: "T1", zo: DZ(y, 4), sx: 1.2 / B, sy: 38 / B });   // the pole straight up the screen
      UP(497, x, y, 0, 42, { ch: og, z: "B1", zo: DZ(y, 2), s: 0.46 });   // the halo on a layer of its own, behind: in GD one orb showed only its halo (Evgeni 2026-12-04 "one orb no ball") -- same-layer order is not trusted
      UP(497, x, y, 0, 42, { ch: ch.knob, z: "T1", zo: DZ(y, 4), s: 0.34 }); UP(497, x, y, 0, 42, { ch: oc, z: "T1", zo: DZ(y, 5), s: 0.28 }); UP(497, x, y, -2, 44, { ch: ch.white, z: "T1", zo: DZ(y, 6), s: 0.08 }); } }
  // the crowd on the far bank (lib/snow3d.js crowd / crowdParts: the editor draws the same viewers): GD's square 211 and disk 497, upright
  // up the screen, z by ground y; a cheering viewer's arms (or sign) in group a / b, bobbed by a move trigger per group every CHEER s
  const gates = lv.objects.filter(ob => { const d = GD.objInfo(ob.id); return S3.MODES[ob.id] || (d && /portal/.test(d.name || "")); }).map(ob => ob.x);
  const cch = {}, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), cg = { a: c.group(), b: c.group() };
  const crowd = S3.crowd(LN, gates); let crowdN = 0;
  const hopC = chunked(S3.HOP.length), cheerC = chunked(2), tailG = c.group(), TE = T_END;
  for (let t = 0, k = 0; t < TE; t += 0.18, k++) out.push(K.rotate(c.xAt(t), tailG, k ? (k % 2 ? 24 : -24) : 12, 0.18, { ease: 3 }));   // dogs wag
  for (const w of crowd) for (const q of S3.crowdParts(w.kind, w.v, w.back)) { const chq = cch[q.c] || (cch[q.c] = c.channel(hex(S3.CROWD_COL[q.c]), {}));
    const hg = w.kind === "sit" || w.kind === "dog" ? -1 : S3.hopGroup(w.v), gs = [];
    const ck = chunkOf(w.x); use("crowd", ck); if (q.g === "a" || q.g === "b") gs.push(cheerC(ck, q.g === "a" ? 0 : 1)); if (q.g === "tail") gs.push(tailG); if (hg >= 0) gs.push(hopC(ck, hg));
    const op = { ch: chq, z: "T1", zo: DZ(w.y, 4) + (q.top ? 1 : 0), sx: q.w / (q.t === "r" ? B : 50), sy: q.h / (q.t === "r" ? B : 50) }; if (gs.length) op.groups = gs;
    UP(q.t === "r" ? 211 : 497, w.x, w.y, q.x, q.y, op); crowdN++;
    if (q.g !== "tail" && S3.sideOf(q)) { const sc = cch[q.c + "/s"] || (cch[q.c + "/s"] = c.channel(hex(S3.sideCol(S3.CROWD_COL[q.c])), {}));   // its side: darker copies stepped sideways (lib/snow3d.js SIDE_D)
      for (let k = 1; k <= S3.SIDE_N; k++) { const yy = w.y + S3.SIDE_Y; UP(q.t === "r" ? 211 : 497, w.x + S3.SIDE_D * k / S3.SIDE_N, yy, q.x, q.y, Object.assign({}, op, { ch: sc, zo: DZ(yy, 4) - 1 })); crowdN++; } } }
  for (const ck of used.get("crowd") || []) { const [ta, tb] = chunkWin(ck);
    S3.HOP.forEach((h, g) => { const hg = hopC(ck, g); for (let t = ta + h.d; t < Math.min(tb, TE); t += h.p) { const u = S3.HOP_UP;   // a hop: up and back down, each its own pair
      out.push(K.trig(901, c.xAt(t), { 51: String(hg), 28: String(+(-ZS * u).toFixed(3)), 29: String(+(ZC * u).toFixed(3)), 10: String(S3.HOP_T), 30: "2", 85: "2" }), K.trig(901, c.xAt(t + S3.HOP_T), { 51: String(hg), 28: String(+(ZS * u).toFixed(3)), 29: String(+(-ZC * u).toFixed(3)), 10: String(S3.HOP_T), 30: "1", 85: "2" })); } });
    let k0 = Math.ceil(ta / S3.CHEER); if (k0 % 2) k0++; let k1 = Math.floor(Math.min(tb, TE) / S3.CHEER); if (k1 % 2 === 0) k1--;   // a: up on even k, down on odd; b one step later: every chunk ends at rest
    for (let k = k0; k <= k1 + 1; k++) for (const g of ["a", "b"]) { if (g === "a" && k > k1) continue; if (g === "b" && k === k0) continue; const up = (k + (g === "b" ? 1 : 0)) % 2 === 0, d = up ? S3.CHEER_UP : -S3.CHEER_UP;
      out.push(K.trig(901, c.xAt(k * S3.CHEER), { 51: String(cheerC(ck, g === "a" ? 0 : 1)), 28: String(+(-ZS * d).toFixed(3)), 29: String(+(ZC * d).toFixed(3)), 10: "0.1", 30: "0", 85: "2" })); } }
  console.log("crowd: " + crowd.length + " viewers, " + crowdN + " objects");
  // flowers thrown at him near the end (Evgeni 2026-12-04: "people in the end throw some flowers on us when we fly near them, and those
  // flowers land on the field"): a standing viewer every so often in the last FLOWER_X units throws a flower (lib/snow3d.js floraParts)
  // from its hand as he comes by: across the field to a spot clear of the route (linear), up and down the screen in an arc (ease out,
  // ease in), two turns about its middle; it stays where it lands. Deco only (no hitbox).
  { const xEnd = p[p.length - 1].x, FLOWER_X = 2600, lift = h => [-ZS * h, ZC * h], hand = 22, T = 0.9; let n = 0, last = -1e9;
    const xs = p.map(q => q.x), ys = p.map(q => q.y), roof = new Map(); for (const r of LN.runs) for (let cc = r.c0; cc <= r.c1; cc++) roof.set(cc, r);
    for (const w of crowd) { if (w.back || (w.kind !== "stand" && w.kind !== "sign") || w.x < xEnd - FLOWER_X || w.x > xEnd - 300 || w.x - last < 150) continue;
      const lx = w.x + 70 + (w.v % 60), rn = roof.get(Math.floor(lx / B)); if (!rn) continue;
      const ry = S3.routeYAt(xs, ys, lx), lo = (rn.f + 1) * B + 12, hi = rn.r * B - 12; let ly = null;
      for (const y of [hi, hi - 30, lo + 30, lo]) if (y >= lo && y <= hi && (ry == null || Math.abs(y - ry) > 45)) { ly = y; break; } if (ly == null) continue;
      last = w.x; n++; const g = c.group(), cg = c.group(), xs0 = w.x - 260;
      for (const q0 of S3.floraParts("flower", w.v, false, false)) { const q = Object.assign({}, q0, { x: q0.x * 1.6, y: q0.y * 1.6, w: q0.w * 1.6, h: q0.h * 1.6 }); const chq = cch[q.c] || (cch[q.c] = c.channel(hex(S3.CROWD_COL[q.c]), {}));   // big enough to read in flight
        UP(q.t === "r" ? 211 : 497, w.x, w.y, q.x, q.y + hand, { ch: chq, z: "T1", zo: DZ(w.y, 4) + 3, sx: q.w / (q.t === "r" ? B : 50), sy: q.h / (q.t === "r" ? B : 50), groups: [g] }); }
      const [hx, hy] = lift(hand);
      out.push(K.obj(211, w.x + hx, w.y + hy, { z: "T1", groups: [g, cg], ch: cch.stem, zo: 0, sx: 0.05, sy: 0.05, props: { 35: "0" } }), K.alpha(p[0].x - 14, cg, 0, 0));
      const [ux, uy] = lift(20), [dx, dy] = lift(-(20 + hand));
      const i0 = p.findIndex(q => q.x >= xs0), xMid = p[Math.min(p.length - 1, i0 + Math.round(T / 2 * TPS))].x;   // the fall starts half way, where he is then
      out.push(K.move(xs0, g, lx - w.x, ly - w.y, T, 0), K.move(xs0, g, ux, uy, T / 2, 3), K.move(xMid, g, dx, dy, T / 2, 2));
      out.push(K.rotate(xs0, g, 720, T, { centre: cg, ease: 0 })); }
    console.log("flowers: " + n + " thrown"); }
  // trees behind the far crowd (lib/snow3d.js trees / treeParts: the editor draws the same), still, their shadow flat on the snow
  { const tr = S3.trees(LN, gates); let n = 0;
    for (const w of tr) for (const q of S3.treeParts(w.kind, w.v, w.s)) { const chq = cch[q.c] || (cch[q.c] = c.channel(hex(S3.CROWD_COL[q.c]), {}));
      if (q.c === "shadow") { D(497, w.x + q.x, w.y + q.y, { ch: chq, z: "B2", zo: 6, sx: q.w / 50, sy: q.h / 50 }); n++; continue; }
      UP(q.t === "r" ? 211 : 497, w.x, w.y, q.x, q.y, { ch: chq, z: "T1", zo: DZ(w.y, 4), sx: q.w / (q.t === "r" ? B : 50), sy: q.h / (q.t === "r" ? B : 50) }); n++; }
    console.log("trees: " + tr.length + " (" + Object.entries(tr.reduce((a, w) => (a[w.kind] = (a[w.kind] || 0) + 1, a), {})).map(e => e.join(" ")).join(", ") + "), " + n + " objects"); }
  // grass and flowers outside the field (lib/snow3d.js flora / floraParts: the editor draws the same)
  const flora = S3.flora(LN, gates, S3.occOf(GD, lv)); let floraN = 0;
  // their sway, on the flags' wind (lib/snow3d.js FLORA_K / FLORA_M): blades turn about themselves, flower heads slide across the screen
  const floraRC = chunked(S3.WIND.length), floraMC = chunked(S3.WIND.length);
  for (const w of flora) for (const q of S3.floraParts(w.kind, w.v, w.low, w.field)) { const chq = cch[q.c] || (cch[q.c] = c.channel(hex(S3.CROWD_COL[q.c]), {}));
    const g = S3.windGroup(w.x), fk = chunkOf(w.x); use("flora", fk); if (q.gnd) { D(497, w.x + q.x, w.y + q.y, { ch: chq, z: "B2", zo: 6, sx: q.w / 50, sy: q.h / 50 }); floraN++; continue; }   // flat on the field
    UP(q.t === "r" ? 211 : 497, w.x, w.y, q.x, q.y, { ch: chq, z: "T1", zo: DZ(w.y, 4) + (q.top ? 1 : 0), sx: q.w / (q.t === "r" ? B : 50), sy: q.h / (q.t === "r" ? B : 50), groups: [q.top && q.t !== "r" ? floraMC(fk, g) : floraRC(fk, g)] }); floraN++; }
  console.log("flora: " + flora.length + " tufts / flowers, " + floraN + " objects");
  // the wind's swings, per chunk while the player is near (see LAG above): pennants turn WIND_A, blades FLORA_K of it, heads slide FLORA_M
  for (const k of used.get("wind") || []) { const [ta, tb] = chunkWin(k); S3.WIND.forEach((w, g) => swing(ta, Math.min(tb, T_END), w, (t, m, secs) => out.push(K.rotate(c.xAt(t), windC(k, g), -m * S3.WIND_A, secs, { ease: 3 })))); }
  for (const k of used.get("flora") || []) { const [ta, tb] = chunkWin(k); S3.WIND.forEach((w, g) => swing(ta, Math.min(tb, TE), w, (t, m, secs) => {
    out.push(K.rotate(c.xAt(t), floraRC(k, g), -m * S3.WIND_A * S3.FLORA_K, secs, { ease: 3 }));
    const d = m * S3.FLORA_M; out.push(K.trig(901, c.xAt(t), { 51: String(floraMC(k, g)), 28: String(+(ZC * d).toFixed(3)), 29: String(+(ZS * d).toFixed(3)), 10: String(+secs.toFixed(3)), 30: "3", 85: "2" })); })); }
  console.log("animated chunks: wind " + (used.get("wind") || new Set()).size + ", crowd " + (used.get("crowd") || new Set()).size + ", flora " + (used.get("flora") || new Set()).size + " (" + CHW + " units each)");
  // the skier: body locked to the player (x and y), skis turning with the route; the jacket's colour follows the gravity
  const body = c.group(), x0 = p[0].x, y0 = p[0].y, S = o.scale || 1.4, t1 = (p.length - 1) / TPS;
  const P = (id, dx, dy, op, g) => { if (g) return out.push(K.obj(id, x0 + dx * S, y0 + (dy - 3) * S, Object.assign({ z: "T2", groups: g }, op)));   // the skis lie on the snow
    const lx = dx * S, ly = dy * S;   // the body stands straight up the screen from the skis
    out.push(K.obj(id, x0 + lx * ZC - ly * ZS, y0 - 3 * S + lx * ZS + ly * ZC, Object.assign({ z: "T2", groups: [body], rot: ROT }, op))); };
  // the skis turned by GD itself to the way he really moves: an Advanced Follow (3016) on Player 1 with Rotate Dir points along his motion
  // (the PC's follow labs: median 0 deg in cube / ball / wave / ship, p90 <= 9) but moves EACH object of its group onto him, so the pair is
  // drawn from pieces that all sit on his centre (lib/snow3d.js skiCentred: a dark sole, the red skis, a snow line between them, the
  // boots across both). No copy: the follower turns the skis themselves (Evgeni 2026-12-04: "it has to be consistent"; the old 1346
  // Follow copy kept whatever angle it saw when it fired, off by 20-40 on some attempts). Through the cube run-up they ride him (901, no
  // turn) and the 3016 starts at the first mode gate (Evgeni: "in the beginning in the cube, if i just jump the skis sometimes go crazy").
  const skc0 = {}, skCh0 = k => skc0[k] || (skc0[k] = c.channel(hex(S3.SKIER_COL[k] || S3.SC[k]), {}));
  const skiG = { 0: c.group() }, segG = [], shipGs = [];
  { const g = skiG[0];
    S3.skiCentred().forEach((q, i) => out.push(K.obj(211, x0, y0, { z: "T2", groups: [g], ch: skCh0(q.c), zo: 2 + i, sx: q.w / B * S, sy: q.h / B * S })));
    const kGo = Math.max(0, p.findIndex(q => q.mode !== p[0].mode)), xGo = p[kGo].x, wait = p[0].mode === "cube" && kGo > 0;
    if (wait) out.push(FX.T.lockPlayer(x0 - 10, g, kGo / TPS + 0.05, { y: true }));
    out.push(K.trig(3016, wait ? xGo - 2 : x0 - 10, { 51: String(g), 138: "1", 339: "1", 340: "-90", 298: "50000", 316: "1000", 64: "1", 67: "1", 96: "1", 116: "1", 507: "1" })); }
  const spT = (o, g) => { o.props["62"] = "1"; o.props["87"] = "1"; o.props["57"] = String(g); delete o.props["36"]; return o; };
  const bodyG = { 0: body };   // one body width only (Evgeni 2026-12-04: "our player still pulsing")
  // the body (lib/snow3d.js skierParts: the editor draws the same list): a profile facing down the run, the face only on that side
  const skc = {}, skCh = k => k === "jacket" ? ch.blue : skc[k] || (skc[k] = c.channel(hex(S3.SKIER_COL[k]), {}));
  const PART = (q, zo, g) => { const op = { ch: skCh(q.c), zo, sx: q.w / (q.t === "r" ? B : 50) * S, sy: q.h / (q.t === "r" ? B : 50) * S };
    const lx = q.x * S, ly = q.y * S; out.push(K.obj(q.t === "r" ? 211 : 497, x0 + lx * ZC - ly * ZS, y0 - 3 * S + lx * ZS + ly * ZC, Object.assign({ z: "T2", groups: g, rot: ROT + (q.rot || 0) }, op))); };
  // one pre-turned copy of the body per S3.YAWS step (the body turning to face where he goes), each in its own group and the body group;
  // the route's pattern picks one (S3.yawOf), cross-faded over YAW_FADE s; none in the cube
  const yawG = {}; for (const yw of S3.YAWS) { const g = yawG[yw] = c.group(); S3.skierParts(yw).forEach((q, i) => PART(q, 10 + i, [g, body])); if (yw) out.push(K.alpha(x0 - 14, g, 0, 0)); }
  { const pa = S3.bodyYaws(p.map(q => q.x), p.map(q => q.y), p.map(q => q.mode)); let cur = 0, nY = 0;
    for (let i = 0; i < pa.length && !(kL != null && kL > 0 && i >= kL); i++) if (pa[i] !== cur) { out.push(K.alpha(p[i].x, yawG[cur], 0, S3.YAW_FADE), K.alpha(p[i].x, yawG[pa[i]], 1, S3.YAW_FADE)); cur = pa[i]; nY++; }
    console.log("body views: " + nY + " changes (" + S3.YAWS.join(" / ") + " deg)"); }
  // the mode's icon on the chest: one group per mode, locked to the player, shown as the route crosses into that mode (portals are where they are)
  const modeSegs = []; for (const q of p) if (!modeSegs.length || modeSegs[modeSegs.length - 1].mode !== q.mode) modeSegs.push({ x: q.x, mode: q.mode });
  const icG = {}; for (const m of new Set(modeSegs.map(q => q.mode))) { const g = icG[m] = c.group(); S3.iconParts(m).forEach((q, i) => PART(q, 70 + i, [g, body])); if (m !== modeSegs[0].mode) out.push(K.alpha(x0 - 14, g, 0, 0)); }
  modeSegs.forEach((sg, k) => { if (k) for (const m in icG) out.push(K.alpha(sg.x, icG[m], m === sg.mode ? 1 : 0, 0.1)); });
  // the body turns a THIRD of the way the run goes (Evgeni 2026-12-04: the whole skier turning with the skis "looks too janky ... lets
  // make it turn like 1/2 - 1/3 ... the more static is better. the skis turning like the are is fine"): body + badge locked to the
  // player on their own, turned about the skis' middle by eased rotates to S3.bodyAngles (the route's pattern / BODY_K, none in the cube)
  { const cg = c.group(); out.push(K.obj(211, x0, y0, { z: "T2", groups: [body, cg], ch: ch.ski, zo: 0, sx: 0.05, sy: 0.05, props: { 35: "0" } }), K.alpha(x0 - 14, cg, 0, 0));
    out.push(FX.T.lockPlayer(x0 - 10, body, t1 + 1, { y: true }));
    const ba = S3.bodyAngles(p.map(q => q.x), p.map(q => q.y), p.map(q => q.mode)); let cur = 0, nT = 0;
    for (let i = 0; i < ba.length && !(kL != null && kL > 0 && i >= kL); i++) if (ba[i] !== cur) { out.push(K.rotate(p[i].x, body, -(ba[i] - cur), S3.BODY_EASE, { centre: cg, ease: 1 })); cur = ba[i]; nT++; }
    console.log("body turns: " + nT + " (1 / " + S3.BODY_K + " of the route's pattern)"); }
  out.push(FX.T.hidePlayer(x0 - 12));
  // the ski trail (tools/skitrail.js): a particle emitter locked to the player; o.trail = a variant name for the whole level, or "lab" =
  // each variant a third of the level (the trail lab, LABS.md)
  if (o.trail) { const TR = require("./skitrail.js"), xe = p[p.length - 1].x, names = o.trail === "lab" ? ["spray", "sprayGrouped", "trail"] : [o.trail];
    const spans = names.map((n, i) => ({ name: n, from: i ? x0 + (xe - x0) * i / names.length : x0, to: i < names.length - 1 ? x0 + (xe - x0) * (i + 1) / names.length : (kL != null && kL > 0 ? p[kL].x : null) }));
    // tracks: one emitter per stretch of constant x speed (skitrail.js: thrown back at that speed so they stay in the world)
    if (o.trail === "tracks") { const sp2 = [], xEnd = kL != null && kL > 0 ? p[kL].x : null; let v0 = null;
      for (let i = 1; i < p.length && (xEnd == null || p[i].x < xEnd); i++) { const v = Math.round((p[i].x - p[i - 1].x) * TPS); if (v0 == null || Math.abs(v - v0) > 4) { if (sp2.length) sp2[sp2.length - 1].to = p[i].x; sp2.push({ name: "tracks", from: sp2.length ? p[i].x : x0, to: xEnd, speed: v }); v0 = v; } }
      spans.length = 0; spans.push(...sp2); }
    out.push(...TR.trail({ K, FX, c, x0, y0, secs: t1, spans, S }));
    if (names.length > 1) console.log("trail lab: " + spans.map(sp => sp.name + " from " + c.tAt(sp.from).toFixed(1) + " s").join(", ")); }
  if (kL != null && kL > 0) ending();
  // the auto ending: an ending skier (flat skis, the body, the ship icon) at the player's spot as the presses stop, locked to his x only,
  // so nothing he presses shows; it glides to the lane's middle, rides up a snow ramp, jumps with a full flip, lands and skis through a
  // finish arch over a chequered line. Heights go up the screen (lift); the shadow stays on the snow.
  function ending() {
    const tk = kL / TPS, xk = p[kL].x, yk = y0, v = (p[Math.min(p.length - 1, kL + TPS)].x - xk) / (Math.min(p.length - 1, kL + TPS) - kL) * TPS;
    const wg0 = c.group(), ym = LN.midAt(xk), eg = c.group(), fg = c.group(), cg = c.group(), sg = c.group(), lift = h => [-ZS * h, ZC * h], H = 40, JT = 1.0;
    const put = (id, lx, ly, op, gs) => out.push(K.obj(id, xk + lx * ZC - ly * ZS, yk - 3 * S + lx * ZS + ly * ZC, Object.assign({ z: "T2", groups: gs, rot: ROT }, op)));
    const PARTe = (q, zo, gs) => put(q.t === "r" ? 211 : 497, q.x * S, q.y * S, { ch: skCh(q.c), zo, sx: q.w / (q.t === "r" ? B : 50) * S, sy: q.h / (q.t === "r" ? B : 50) * S, rot: ROT + (q.rot || 0) }, gs);
    S3.skiCentred().forEach((q, i) => out.push(K.obj(211, xk, yk - S, { z: "T2", groups: [eg, fg], ch: skCh0(q.c), zo: 2 + i, sx: q.w / B * S, sy: q.h / B * S })));   // the same pair as in play
    const f0 = S3.BODY_SQ[0]; S3.skierParts().forEach((q, i) => PARTe(Object.assign({}, q, { x: q.x * f0, w: q.w * f0 }), 4 + i, [eg, fg]));
    S3.iconParts(p[kL].mode).forEach((q, i) => PARTe(q, 40 + i, [eg, fg]));
    put(211, 0, 14, { ch: ch.shade, zo: 0, sx: 0.05, sy: 0.05 }, [eg, cg]);   // the flip's centre (hidden), mid-body
    out.push(K.obj(497, xk, yk - 2, { z: "B2", zo: 9, groups: [sg], ch: ch.shade, sx: 0.5 * S, sy: 0.2 * S }));   // the shadow on the snow
    const hideAll = [...shipGs, ...Object.values(skiG), ...Object.values(bodyG), ...Object.values(yawG), ...Object.values(icG)];
    out.push(K.alpha(x0 - 14, eg, 0, 0), K.alpha(x0 - 14, sg, 0, 0), K.alpha(p[0].x - 14, cg, 0, 0));
    for (const gs of segG) for (const a in gs) out.push(K.toggle(xk - 2, gs[a], false));   // his presses no longer turn the skis
    out.push(FX.T.lockPlayer(xk - 1, eg, t1 - tk + 2), FX.T.lockPlayer(xk - 1, sg, t1 - tk + 2), K.alpha(xk, eg, 1, 0), K.alpha(xk, sg, 1, 0), K.alpha(xk, cg, 0, 0));
    for (const g of hideAll) out.push(K.alpha(xk, g, 0, 0));   // a straight swap: the ending skier stands where he is
    const at = t => c.xAt(t);
    // no jump (Evgeni 2026-12-04: "in the end our player teleports to the middle"): eg / sg ride his height (a y lock from the start,
    // built at the lock's base y0) until the presses stop, then glide to the lane's middle by a move to a target (901 keys 100 target
    // mode, 71 target group, 395 the moved group's reference object, 101 = 2 y only), whatever height he was at
    out.push(FX.T.lockPlayer(x0 - 10, eg, tk, { x: false, y: true }), FX.T.lockPlayer(x0 - 10, sg, tk, { x: false, y: true }));
    for (const [g, dy] of [[eg, -S], [sg, -2]]) { const rf = c.group(), tg = c.group();
      out.push(K.obj(211, xk, yk + dy, { z: "B4", groups: [g, rf], ch: ch.shade, zo: 0, sx: 0.05, sy: 0.05 }), K.obj(211, xk, ym + dy, { z: "B4", groups: [tg], ch: ch.shade, zo: 0, sx: 0.05, sy: 0.05 }));
      out.push(K.alpha(x0 - 14, rf, 0, 0), K.alpha(x0 - 14, tg, 0, 0));
      out.push(K.trig(901, at(tk), { 51: String(g), 100: "1", 71: String(tg), 395: String(rf), 101: "2", 10: "0.6", 30: "2", 85: "2" })); }
    const tr0 = tk + 0.6, RT = 0.3, xr0 = at(tr0) + 4, xr1 = at(tr0 + RT) + 4, W = 64, yb = ym - W / 2, yt = ym + W / 2, [lx, ly] = lift(H);
    // the ramp: a wedge of snow rising H up the screen over RT s of the run, its near side face shaded, a red lip
    const DT = require("./depth3d.js"), rz = DZ(yb, 2);
    out.push(...DT.poly([[xr0, yb], [xr1, yb], [xr1 + lx, yb + ly]], ch.ice, "B1", rz, []));
    out.push(...DT.poly([[xr0, yb], [xr1 + lx, yb + ly], [xr1 + lx, yt + ly], [xr0, yt]], ch.white, "B1", rz + 1, []));
    out.push(...DT.poly([[xr1, yb], [xr1, yt], [xr1 + lx, yt + ly], [xr1 + lx, yb + ly]], ch.fence, "B1", rz + 1, []));
    D(211, xr1 + lx, ym + ly, { ch: ch.red, z: "B1", zo: rz + 2, sx: 3 / B, sy: W / B });
    // ride up, the jump (up 2H ease out, down 3H ease in: lands back on the snow), the flip about the centre
    const up = (g, h, t, sec, e) => { const [dx, dy] = lift(h); out.push(FX.T.move(at(t), g, dx, dy, sec, e)); };
    up(eg, H, tr0, RT, 0); up(eg, 1.25 * H, tr0 + RT, JT / 2, 3); up(eg, -2.25 * H, tr0 + RT + JT / 2, JT / 2, 2);
    out.push(K.rotate(at(tr0 + RT), fg, 360, JT, { centre: cg, ease: 1 }));
    out.push(K.alpha(at(tr0 + RT), sg, 0.45, JT / 2), K.alpha(at(tr0 + RT + JT / 2), sg, 1, JT / 2));   // the shadow pales as he flies
    // the finish: a chequered line across the lane, an arch (two tall pillars, a red crossbar) and a FINISH plate over the far pillar
    const run = LN.runs.find(q => Math.floor(xk / B) <= q.c1 && Math.floor(xk / B) >= q.c0) || LN.runs[LN.runs.length - 1];
    const xf = at(tr0 + RT + JT + 0.35), lo = (run.f + 1) * B, hi = run.r * B, sq = 15;
    for (let k = 0, y = lo + sq / 2; y < hi; y += sq, k++) for (const j of [0, 1]) D(211, xf + (j - 0.5) * sq, y, { ch: (k + j) % 2 ? ch.knob : ch.white, z: "B2", zo: 10, sx: sq / B, sy: sq / B });
    // seen from above an arch across the run is edge-on, so: GG painted (Evgeni 2026-12-04: "instead of FINISH, lets do GG") on the snow before the line, and a tall pole at each lane edge
    // flying a chequered flag (straight up the screen, as every upright piece)
    const word = K.text(xf - 95, (lo + hi) / 2, "GG", 2.2, { ch: ch.red, z: "B2", zo: 12 }); out.push(word);
    const HA = 62; for (const y of [lo - 10, hi + 10]) { UP(211, xf, y, 0, HA / 2, { ch: ch.knob, z: "T1", zo: DZ(y, 2), sx: 5 / B, sy: HA / B }); D(497, xf + 4, y - 1, { ch: ch.shade, z: "B2", zo: 11, sx: 0.3, sy: 0.12 });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) UP(211, xf, y, 4 + i * 6, HA - 4 - j * 6, { ch: (i + j) % 2 ? ch.knob : ch.white, z: "T1", zo: DZ(y, 3), sx: 6 / B, sy: 6 / B, groups: [wg0] }); }
    // three judges behind a table in the field, a bit above GG (Evgeni 2026-12-04: "3 judges on a table rasing a score. random 0.1 number
    // between 9 and 10"): each holds a card; at the top of his jump the cards rise and each shows one of 9.0 .. 10.0, picked in the game
    // on every attempt by a chain of random triggers (1912: value k with 1 / (11 - k), else the next), so the scores differ run to run
    { const jx = xf + 150, jy = (lo + hi) / 2 + 52, jch = {}, JC = k => jch[k] || (jch[k] = c.channel(hex(S3.CROWD_COL[k]), {})), tch = c.channel([110, 74, 50], {}), tchD = c.channel([74, 48, 32], {});
      const tFin = tr0 + RT + JT / 2, xF = at(tFin), up = 12, spawnT = o2 => { o2.props["62"] = "1"; o2.props["87"] = "1"; delete o2.props["36"]; return o2; };
      [-24, 0, 24].forEach((dx, j) => { const v = [7, 300, 4100][j];
        for (const q of S3.crowdParts("stand", v, false)) UP(q.t === "r" ? 211 : 497, jx + dx, jy + 6, q.x, q.y, { ch: JC(q.c), z: "T1", zo: DZ(jy + 6, 4) + (q.top ? 1 : 0), sx: q.w / (q.t === "r" ? B : 50), sy: q.h / (q.t === "r" ? B : 50) });
        if (j === 0) { UP(211, jx, jy, 0, 7, { ch: tchD, z: "T1", zo: DZ(jy, 8), sx: 76 / B, sy: 14 / B }); UP(211, jx, jy, 0, 15, { ch: tch, z: "T1", zo: DZ(jy, 8) + 1, sx: 80 / B, sy: 3 / B });   // the table in front of them: its front panel and top
          UP(211, jx, jy, 0, 9, { ch: JC("signFr"), z: "T1", zo: DZ(jy, 8) + 1, sx: 60 / B, sy: 3 / B }); }
        const cg = c.group(), cy = 46;   // the card on a stick, held over the head, hidden and low until the finish
        UP(211, jx + dx, jy + 6, 0, cy - 8, { ch: JC("stick"), z: "T1", zo: DZ(jy + 6, 6), sx: 1.4 / B, sy: 14 / B, groups: [cg] });
        UP(211, jx + dx, jy + 6, 0, cy, { ch: JC("signFr"), z: "T1", zo: DZ(jy + 6, 6), sx: 19 / B, sy: 13 / B, groups: [cg] });
        UP(211, jx + dx, jy + 6, 0, cy, { ch: JC("sign"), z: "T1", zo: DZ(jy + 6, 7), sx: 17 / B, sy: 11 / B, groups: [cg] });
        out.push(K.alpha(-190, cg, 0, 0), K.alpha(xF, cg, 1, 0.15), K.trig(901, xF, { 51: String(cg), 28: String(+(-ZS * up).toFixed(3)), 29: String(+(ZC * up).toFixed(3)), 10: "0.35", 30: "2", 85: "2" }));
        const tg = [], rg = [], ag = [];
        for (let k = 0; k <= 10; k++) { tg.push(c.group()); rg.push(c.group()); ag.push(c.group()); }
        for (let k = 0; k <= 10; k++) { const str = k === 10 ? "10" : "9." + k, tx = jx + dx - (cy + up - 12) * ZS, ty = jy + 6 + (cy + up - 12) * ZC;   // GD draws a text above its point: down onto the card
          out.push(K.text(tx, ty, str, 0.36, { ch: JC("signFr"), z: "T2", zo: 1, rot: ROT, groups: [tg[k], cg] }), K.alpha(-190, tg[k], 0, 0));
          out.push(spawnT(K.trig(1007, xF + 4 + k, { 51: String(tg[k]), 35: "1", 10: "0.1", 57: String(ag[k]) })));
          if (k < 10) out.push(spawnT(K.trig(1912, xF + 4 + k, { 51: String(ag[k]), 71: String(rg[k + 1]), 10: String(+(100 / (11 - k)).toFixed(2)), 57: String(rg[k]) })));
          else out.push(spawnT(K.trig(1268, xF + 4 + k, { 51: String(ag[k]), 63: "0", 57: String(rg[k]) }))); }
        out.push(K.trig(1268, xF + 0.5, { 51: String(rg[0]), 63: String(0.35 + 0.15 * j) })); });
      console.log("judges at x " + Math.round(jx) + ", y " + Math.round(jy) + ", scores at " + tFin.toFixed(2) + " s"); }
    console.log(`ending: presses stop at ${tk.toFixed(2)} s (x ${Math.round(xk)}), ramp ${tr0.toFixed(2)} s, jump ${(tr0 + RT).toFixed(2)}-${(tr0 + RT + JT).toFixed(2)} s, finish ${c.tAt(xf).toFixed(2)} s, level ${t1.toFixed(2)} s`); }
  // the jacket's colour changes only at the gravity portals (Evgeni 2026-12-04: "the player is still pulsing": GD's gravity events swapped
  // it on every flip, and in the ball every click is a flip, so it flashed blue / yellow with each press). Portals sit where they are,
  // so the colour triggers go at their x.
  { const gp = new Map(); for (const ob of lv.objects) if (ob.id === 10 || ob.id === 11) gp.set(Math.round(ob.x), ob.id);
    for (const [x, id] of [...gp].sort((a, b) => a[0] - b[0])) out.push(K.colour(x, ch.blue, id === 11 ? COL.yellow : COL.blue, 0.3)); }
  // the camera, as the editor's: tilted from the first frame and held on the lane's middle (GD's own camera follows the
  // flying band and lurches; a chain of static cameras 1914, one every 0.5 s, eases along the smoothed lane middle instead).
  // GD parks the first attempt's camera ~0.8 s, so the tilt fires at the start and again at 0.85 s, and a white cover
  // (tools/startfade.js) hides the first second: the run opens already tilted, already framed.
  if (o.tilt) out.push(FX.T.camRotate(x0 - 30, o.tilt, 0), FX.T.camRotate(c.xAt(0.85), o.tilt, 0));
  // zoomed out (lib/snow3d.js ZOOM_GD: the editor's GD view draws the same), at the start and again past GD's parked first-attempt camera
  if (S3.ZOOM_GD !== 1) out.push(FX.T.zoom(x0 - 30, S3.ZOOM_GD, 0), FX.T.zoom(c.xAt(0.85), S3.ZOOM_GD, 0));
  // the start board: 3 2 1 GO (lib/snow3d.js countPlan / boardParts; the editor draws the same): lit lamps and the numbers start at
  // alpha 0 and are shown on their beats, GO goes out GO_HOLD s after the gate
  { const at = S3.boardAt(lv.objects, LN); if (at) { const cp = S3.countPlan(at.gx, p.map(q => q.x)), bch = {}; for (const k in S3.BOARD_COL) bch[k] = c.channel(hex(S3.BOARD_COL[k]));
    const zo = DZ(at.y, 3), lamp = S3.BOARD_LAMPS.map(() => c.group()), num = cp.steps.map(() => c.group());
    for (const q of S3.boardPlaced(ZS, ZC)) { const op = { ch: bch[q.c], z: "T1", zo: zo + (q.lit != null ? 2 : q.c === "plate" ? 1 : 0), sx: q.w / (q.t === "r" ? B : 50), sy: q.h / (q.t === "r" ? B : 50) }; if (q.lit != null) op.groups = [lamp[q.lit]];
      if (q.up || q.t === "d") op.rot = ROT; D(q.t === "r" ? 211 : 497, at.x + q.dx, at.y + q.dy, op); }   // the face along the field's x, posts and lamps upright
    // the numbers lie along the face's x like its strips (Evgeni 2026-12-04: "the text on the sign also doesnt match the angle"): no upright turn
    const tp = [at.x - S3.BOARD_TXT.y * ZS, at.y + S3.BOARD_TXT.y * ZC];
    cp.steps.forEach((st, j) => { out.push(K.text(tp[0], tp[1], st.k, S3.BOARD_TXT.s, { ch: st.k === "GO" ? bch.green : bch.text, z: "T4", zo: 1, groups: [num[j]] }), K.alpha(-190, num[j], 0, 0));
      out.push(K.alpha(c.xAt(Math.max(0.01, st.t)), num[j], 1, 0)); const t1 = j < 3 ? cp.steps[j + 1].t : cp.end; out.push(K.alpha(c.xAt(t1), num[j], 0, j < 3 ? 0 : 0.3)); });
    lamp.forEach((g, j) => { out.push(K.alpha(-190, g, 0, 0), K.alpha(c.xAt(cp.steps[j].t), g, 1, 0.05)); if (j < 3) out.push(K.alpha(c.xAt(cp.steps[3].t), g, 0, 0.05)); });
    console.log("start board at x " + Math.round(at.x) + ": " + cp.steps.map(q => q.k + " " + q.t.toFixed(2) + " s").join(", ")); } }
  const MACH = c.group(); out.push(K.alpha(-200, MACH, 0, 0));
  const AHEAD = S3.AHEAD_GD, aims = S3.camAims(LN, p.map(q => q.x), p.map(q => q.y));   // the editor's GD view moves on the same aims
  for (const a of aims) { const ag = c.group();
    out.push(K.obj(211, a.x + AHEAD, a.y, { groups: [MACH, ag], props: { 135: "1" } }));
    out.push(K.trig(1914, c.xAt(a.t), { 71: String(ag), 10: String(S3.CAM_STEP), 30: "0", 85: "2" })); }
  const SF = require("./startfade.js"), cov = SF.cover(out, p, { group: c.group(), until: 1.0, fade: 0.4 });
  for (const q of cov) if (q.id === 211) { q.props["21"] = String(ch.snow); q.props["25"] = "60"; }
  out.push(...cov, FX.T.hideGameUI(-2));
  // the end signature, quiet, the last 5 s
  // GD locks the sign to its camera keeping the offset it has from the view's centre when the lock fires (knowledge/camera_gd.md), and
  // this camera is a static one, zoomed out and tilted (Evgeni 2026-12-04: "we dont have the gdbenchmark in the end": it was placed
  // for GD's own camera, off this view): placed at the static camera's centre at its first frame (S3.camAt; x: the aims lead him by
  // AHEAD), SIG_AT screen units right / up of it, then the whole sign turned with the camera's tilt about that centre so it reads upright
  const SIG_AT = [210, -40], sigSecs = lastPlay != null ? Math.min(5, c.tAt(endX) - c.tAt(lastPlay + 30)) : 5;
  const tSig = Math.max(0.5, c.tAt(endX) - sigSecs), vx = c.xAt(tSig) + AHEAD, vy = S3.camAt(aims, tSig);
  const sig = SG.overlay({ endX, xOfT: c.xAt, tOfX: c.tAt, secs: sigSecs, cam: vy, dx: AHEAD + SIG_AT[0], top: SIG_AT[1] });   // from just past the last hazard (rule: the end sign right after the last hazard)
  for (const q of sig) { if (q.id === 1007 || q.id === 901) continue; const dx = q.x - vx, dy = q.y - vy;
    q.x = +(vx + dx * ZC - dy * ZS).toFixed(2); q.y = +(vy + dx * ZS + dy * ZC).toFixed(2); q.rot = +((q.rot || 0) + ROT).toFixed(2); }
  console.log("signature: " + sig.length + " objects from " + tSig.toFixed(2) + " s, view centre " + Math.round(vx) + ", " + Math.round(vy));
  out.push(K.colour(-45, 1000, COL.bank, 0), K.colour(-45, 1001, COL.ground, 0), K.colour(-45, 1002, COL.bankEdge, 0));   // over any colour the layout set
  // nothing past the cut (GD runs the level to its last object, triggers and camera aims included): the end comes right after the finish
  if (xEnd < Infinity) { const keep = ob => ob.x <= xEnd + 30, n2 = out.length + sig.length; const o2 = out.filter(keep), s2 = sig.filter(keep); out.length = 0; out.push(...o2); sig.length = 0; sig.push(...s2);
    if (out.length + sig.length < n2) console.log("ending: " + (n2 - out.length - sig.length) + " triggers / aims past the cut dropped"); }
  lv.objects.push(...out, ...sig, ...c.prelude());
  lv.header = SG.header(c.header(K.channels(lv.header, { 1000: { rgb: COL.bank }, 1001: { rgb: COL.ground } })), {});
  return { events, rec: R.rec, level: lv, objs: out.length, flags: hz.length, sections: SS.map(s => s.mode).join(" ") };
}

if (require.main === module) {
  const file = process.argv[2]; if (!file || !arg("--events")) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 10).join("\n")); process.exit(1); }
  const j = JSON.parse(fs.readFileSync(arg("--events"), "utf8")), events = Array.isArray(j) ? j : j.events;
  const r = build(file, { events, trim: !process.argv.includes("--no-trim"), tilt: +arg("--tilt", S3.TILT_GD), scale: +arg("--scale", S3.SKIER), hazRun: arg("--hazrun", "mix"), tracks: process.argv.includes("--tracks"), trail: arg("--trail", "tracks") === "off" ? null : arg("--trail", "tracks"), ending: !process.argv.includes("--no-ending") });
  if (arg("--name")) GD.setField(r.rec, "k2", "s", arg("--name"));
  const outF = arg("--out", file.replace(/\.gdlvl$/, "_3d.gdlvl"));
  // --song <newgrounds id> [--offset <s>]: the level's custom song (record k45) and where in it the level starts (header kA13)
  if (arg("--song")) { GD.setField(r.rec, "k45", "i", String(+arg("--song")));
    const off = String(+arg("--offset", S3.SONG_AT)); r.level.header = /(^|,)kA13,/.test(r.level.header) ? r.level.header.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + off) : r.level.header + ",kA13," + off; }
  writeGdlvl(outF, r.rec, r.level); fs.writeFileSync(outF.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: r.events }));   // the route beside it (it was left stale)
  console.log(`${path.relative(process.cwd(), outF)}: +${r.objs} objects (${r.flags} flags), sections ${r.sections}`);
  // the whole level's count against GD's 40k high-object line (2026-12-04: it went in at 40,084; aim under levelbudget's MARGIN_OBJ)
  const LB = require("./levelbudget.js"), n = r.level.objects.length;
  console.log(n > LB.MARGIN_OBJ ? `!! ${n} objects in all, over ${LB.MARGIN_OBJ} (GD's mark at ${LB.HIGH_OBJ}): raise FLORA_STEP in lib/snow3d.js` : `${n} objects in all (under ${LB.MARGIN_OBJ})`);
  if (n > LB.MARGIN_OBJ) process.exitCode = 1;
}
module.exports = { build };
