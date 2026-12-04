// node tools/snowgd.js <level.gdlvl> --events <plan.json> [--out <file>] [--tilt 6] [--scale 1.4]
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
const TPS = 240, B = 30;

const COL = { sky: [159, 195, 232], ground: [223, 238, 250], snow: [244, 249, 255], stripe: [228, 238, 251], bank: [214, 226, 241], bankEdge: [176, 192, 214],
  fence: [120, 132, 150], red: [224, 35, 78], white: [255, 255, 255], top: [255, 233, 238], dark: [122, 16, 32], ring: [255, 42, 74], ringIn: [196, 140, 160],
  pole: [255, 255, 255], flag: [214, 26, 66], knob: [29, 43, 68], glow: [255, 60, 90], ice: [120, 205, 255],
  skin: [255, 217, 184], beanie: [224, 57, 62], blue: [47, 123, 255], yellow: [255, 204, 31], pack: [74, 79, 92], legs: [51, 65, 90], ski: [224, 57, 62], skiSole: [15, 22, 38], shadow: [170, 186, 210] };

function build(file, o = {}) {
  const R = readGdlvl(file), lv = R.level, world = GD.makeWorld(lv.objects, lv.header);
  const events = o.events; const run = GD.run(world, events), p = run.path.slice();
  if (!run.done) throw new Error("the given route does not clear the level (dies at x " + Math.round(p[p.length - 1].x) + ")");
  const c = FX.context({ path: p, grid: { t0: 0, period: 0.5 }, ch0: 700, group0: 7001 });
  const ch = {}; for (const k in COL) ch[k] = c.channel(COL[k], (k === "glow" || k === "ring") ? { blend: true } : {});
  const out = [], D = (id, x, y, op) => out.push(K.obj(id, x, y, op));
  const SS = S3.sections(GD, lv).filter(s => s.view === "top");
  const solid = new Set(), hz = [];
  for (const ob of lv.objects) { const d = GD.objInfo(ob.id); if (!d) continue; if (d.kind === "solid") solid.add(Math.floor(ob.x / B) + "," + Math.floor(ob.y / B)); }
  const endX = p[p.length - 1].x;
  const hideG = c.hideAtStart(c.group());
  // the banks: solid blocks in a horizontal run of 6+ (the lane's edges; a run can step up or down, like the ship's roof); every
  // other solid in a lane is a wall. Per column, the lane runs from the bank under the route to the bank over it.
  const bank = new Set(); { const rows = new Map(); for (const k of solid) { const [cc, r] = k.split(",").map(Number); if (!rows.has(r)) rows.set(r, []); rows.get(r).push(cc); }
    for (const [r, cs] of rows) { cs.sort((a, b) => a - b); let i = 0; while (i < cs.length) { let j = i; while (j + 1 < cs.length && cs[j + 1] === cs[j] + 1) j++; if (j - i + 1 >= 6) for (let k = i; k <= j; k++) bank.add(cs[k] + "," + r); i = j + 1; } } }
  const pyAt = new Map(); for (const q of p) { const cc = Math.floor(q.x / B); if (!pyAt.has(cc)) pyAt.set(cc, q.y); }
  const laneMid = new Map();   // column -> the lane's middle y (the static camera aims there)
  for (const s of SS) {
    const c0 = Math.floor(Math.max(-90, s.x0) / B), c1 = Math.floor(Math.min(s.x1, endX + 600) / B), deadly = s.mode !== "ball";
    const cols = []; let lastF = s.floor, lastR = s.roof;
    for (let cc = c0; cc < c1; cc++) { const py = pyAt.has(cc) ? pyAt.get(cc) : (lastF + lastR + 1) * B / 2; let f = -1, r = 99;
      for (let rr = Math.floor(py / B); rr >= -1; rr--) if (bank.has(cc + "," + rr)) { f = rr; break; }
      for (let rr = Math.floor(py / B) + 1; rr < 60; rr++) if (bank.has(cc + "," + rr)) { r = rr; break; }
      if (f < 0 && !bank.has(cc + ",0")) f = lastF; if (r === 99) r = lastR; lastF = f; lastR = r; cols.push({ cc, f, r }); laneMid.set(cc, (f + 1 + r) * B / 2); }
    // runs of columns with the same lane: snow, banks, edges, glow
    for (let i = 0; i < cols.length;) { let j = i; while (j + 1 < cols.length && cols[j + 1].f === cols[i].f && cols[j + 1].r === cols[i].r && j - i < 9) j++;
      const xa = cols[i].cc * B, w = (j - i + 1) * B, xm = xa + w / 2, yLo = (cols[i].f + 1) * B, yHi = cols[i].r * B, sx = w / B + 0.05;
      D(211, xm, (yLo + yHi) / 2, { ch: ch.snow, z: "B4", zo: 1, sx, sy: (yHi - yLo) / B });
      D(211, xm, yLo - 210, { ch: ch.bank, z: "B3", zo: 1, sx, sy: 14 }); D(211, xm, yHi + 210, { ch: ch.bank, z: "B3", zo: 1, sx, sy: 14 });
      D(211, xm, yLo + 1, { ch: ch.bankEdge, z: "T1", zo: 4, sx, sy: 0.1 }); D(211, xm, yHi - 1, { ch: ch.bankEdge, z: "T1", zo: 4, sx, sy: 0.1 });
      D(211, xm, yLo + 12, { ch: ch.fence, z: "T1", zo: 4, sx, sy: 0.06 }); D(211, xm, yHi + 12, { ch: ch.fence, z: "T1", zo: 4, sx, sy: 0.06 });
      if (deadly) { D(211, xm, yLo + 4, { ch: ch.glow, z: "B2", zo: 3, sx, sy: 0.3 }); D(211, xm, yHi - 4, { ch: ch.glow, z: "B2", zo: 3, sx, sy: 0.3 }); }
      i = j + 1; }
    for (const cl of cols) if (cl.cc % 3 === 0) { D(211, cl.cc * B, (cl.f + 1) * B + 10, { ch: ch.fence, z: "T1", zo: 4, sx: 0.08, sy: 0.7 }); D(211, cl.cc * B, cl.r * B + 10, { ch: ch.fence, z: "T1", zo: 4, sx: 0.08, sy: 0.7 }); }
    const lo = Math.min(...cols.map(c => c.f)) + 1, hi = Math.max(...cols.map(c => c.r)), ang = 22, sl = (hi - lo) / Math.cos(ang * Math.PI / 180);
    for (let cc = Math.ceil(c0 / 4) * 4; cc < c1; cc += 4) D(211, cc * B, (lo + hi) * B / 2, { ch: ch.stripe, z: "B4", zo: 2, sx: 1.3, sy: sl, rot: -ang });
    // the play inside the lane
    for (const ob of lv.objects) { if (ob.x < s.x0 || ob.x >= s.x1) continue; const d = GD.objInfo(ob.id); if (!d) continue; const r = Math.floor(ob.y / B), cc = Math.floor(ob.x / B);
      if ((d.kind === "solid" || d.kind === "slope") && bank.has(cc + "," + r)) { D(211, ob.x, ob.y, { ch: ch.bank, z: "T1", zo: 3, s: 1.04 }); continue; }   // the banks' own blocks: snow
      if (d.kind === "hazard") hz.push([ob, s]);
      else if (d.kind === "solid" || d.kind === "slope") {
        const x = ob.x, y = ob.y;
        if (deadly) { D(211, x, y, { ch: (cc + r) % 2 ? ch.white : ch.red, z: "T1", zo: 6, s: 1.02 });
          if (!solid.has(cc + "," + (r + 1))) D(211, x, y + 19, { ch: ch.top, z: "T1", zo: 7, sx: 1.02, sy: 0.3 });
          D(211, x, y - 15, { ch: ch.dark, z: "T1", zo: 7, sx: 1.02, sy: 0.08 }); }
        else { D(211, x, y, { ch: ch.snow, z: "T1", zo: 6, s: 1.02 }); D(211, x, y + 19, { ch: ch.white, z: "T1", zo: 7, sx: 1.02, sy: 0.3 });
          D(211, x, y + 6, { ch: ch.fence, z: "T1", zo: 8, sx: 1.02, sy: 0.06 }); D(211, x - 12, y + 6, { ch: ch.fence, z: "T1", zo: 8, sx: 0.08, sy: 0.5 }); } } }
  }
  // spikes -> flag poles (the spike faded out; its hitbox stays)
  for (const [ob] of hz) { const x = ob.x, y = ob.y;
    ob.props = ob.props || {}; ob.props[57] = (ob.props[57] ? ob.props[57] + "." : "") + hideG;
    D(497, x, y - 2, { ch: ch.ring, z: "B2", zo: 5, sx: 1.0, sy: 0.5 }); D(497, x, y - 2, { ch: ch.ringIn, z: "B2", zo: 6, sx: 0.55, sy: 0.27 });
    for (let k = 0; k < 4; k++) D(211, x, y + 3 + k * 9, { ch: k % 2 ? ch.white : ch.red, z: "T1", zo: 9, sx: 0.12, sy: 0.3 });
    D(693, x + 10, y + 36, { ch: ch.flag, z: "T1", zo: 9, sx: 0.6, sy: 0.4 }); D(497, x, y + 40, { ch: ch.knob, z: "T1", zo: 10, s: 0.12 }); }
  // the skier: body locked to the player (x and y), skis turning with the route; the jacket's colour follows the gravity
  const body = c.group(), skis = c.group(), centre = c.group(), x0 = p[0].x, y0 = p[0].y, S = o.scale || 1.4, t1 = (p.length - 1) / TPS;
  const P = (id, dx, dy, op, g) => out.push(K.obj(id, x0 + dx * S, y0 + (dy - 18) * S, Object.assign({ z: "T2", groups: g || [body] }, op)));
  P(497, 0, -2, { ch: ch.shadow, zo: 1, sx: 0.9 * S, sy: 0.35 * S });
  P(211, 0, 0, { ch: ch.skiSole, zo: 2, sx: 1.25 * S, sy: 0.09 * S }, [skis]); P(211, 0, 4, { ch: ch.ski, zo: 3, sx: 1.25 * S, sy: 0.09 * S }, [skis]);
  P(211, 0, 2, { ch: ch.ski, zo: 0, s: 0.05 }, [skis, centre]);
  P(211, -2.5, 9, { ch: ch.legs, zo: 4, sx: 0.12 * S, sy: 0.42 * S }); P(211, 2.5, 9, { ch: ch.legs, zo: 4, sx: 0.12 * S, sy: 0.42 * S });
  P(211, -7, 24, { ch: ch.pack, zo: 5, sx: 0.28 * S, sy: 0.38 * S });
  P(497, 0, 24, { ch: ch.blue, zo: 6, sx: 0.42 * S, sy: 0.6 * S });
  P(497, 0, 37, { ch: ch.skin, zo: 7, s: 0.3 * S }); P(497, 0, 41, { ch: ch.beanie, zo: 8, sx: 0.32 * S, sy: 0.2 * S });
  out.push(FX.T.lockPlayer(x0 - 10, body, t1 + 1, { y: true }), FX.T.lockPlayer(x0 - 10, skis, t1 + 1, { y: true }), FX.T.hidePlayer(x0 - 12));
  // jacket by gravity: the blue channel turns yellow while upside down
  let up = false; for (let i = 0; i < p.length; i += 6) { const u = p[i].grav < 0; if (u !== up) { up = u; out.push(K.colour(p[i].x, ch.blue, u ? COL.yellow : COL.blue, 0.1)); } }
  // skis: point where the route goes (a heading per 0.08 s, rate-limited)
  const H = require("./hikerfx.js").headings(p, 0.08); let cur = 0, turns = 0;
  for (let t = 0.08; t < t1; t += 0.08) { const want = Math.max(-60, Math.min(60, H[Math.min(p.length - 1, Math.round(t * TPS))])); let d = Math.max(-30, Math.min(30, want - cur)); if (Math.abs(d) < 1) continue;
    out.push(K.rotate(c.xAt(t - 0.08), skis, -d, 0.08, { centre })); cur += d; turns++; }
  // the camera, as the editor's: tilted from the first frame and held on the lane's middle (GD's own camera follows the
  // flying band and lurches; a chain of static cameras 1914, one every 0.5 s, eases along the smoothed lane middle instead).
  // GD parks the first attempt's camera ~0.8 s, so the tilt fires at the start and again at 0.85 s, and a white cover
  // (tools/startfade.js) hides the first second: the run opens already tilted, already framed.
  if (o.tilt) out.push(FX.T.camRotate(x0 - 30, o.tilt, 0), FX.T.camRotate(c.xAt(0.85), o.tilt, 0));
  const MACH = c.group(); out.push(K.alpha(-200, MACH, 0, 0));
  const cs = [...laneMid.keys()].sort((a, b) => a - b), midAt = x => { const cc = Math.floor(x / B); let sum = 0, n = 0;
    for (let k = cc - 12; k <= cc + 12; k++) if (laneMid.has(k)) { sum += laneMid.get(k); n++; }
    if (n) return sum / n; let best = cs[0]; for (const k of cs) if (Math.abs(k - cc) < Math.abs(best - cc)) best = k; return laneMid.get(best); };
  const AHEAD = 80; let cams = 0;
  for (let t = 0.85; t < t1 + 1; t += 0.5, cams++) { const dur = cams ? 0.5 : 0.15, ag = c.group(), xa = c.xAt(Math.min(t1, t + dur)) + AHEAD;
    out.push(K.obj(211, xa, midAt(xa - AHEAD), { groups: [MACH, ag], props: { 135: "1" } }));
    out.push(K.trig(1914, c.xAt(t), { 71: String(ag), 10: String(dur), 30: "0", 85: "2" })); }
  const SF = require("./startfade.js"), cov = SF.cover(out, p, { group: c.group(), until: 1.0, fade: 0.4 });
  for (const q of cov) if (q.id === 211) { q.props["21"] = String(ch.snow); q.props["25"] = "60"; }
  out.push(...cov, FX.T.hideGameUI(-2));
  // the end signature, quiet, the last 5 s
  const sig = SG.overlay({ endX, xOfT: c.xAt, tOfX: c.tAt, secs: 5, cam: p[p.length - 1].y - 205 });
  out.push(K.colour(-45, 1000, COL.bank, 0), K.colour(-45, 1001, COL.ground, 0), K.colour(-45, 1002, COL.bankEdge, 0));   // over any colour the layout set
  lv.objects.push(...out, ...sig, ...c.prelude());
  lv.header = SG.header(c.header(K.channels(lv.header, { 1000: { rgb: COL.bank }, 1001: { rgb: COL.ground } })), {});
  return { rec: R.rec, level: lv, objs: out.length, turns, flags: hz.length, sections: SS.map(s => s.mode).join(" ") };
}

if (require.main === module) {
  const file = process.argv[2]; if (!file || !arg("--events")) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 10).join("\n")); process.exit(1); }
  const j = JSON.parse(fs.readFileSync(arg("--events"), "utf8")), events = Array.isArray(j) ? j : j.events;
  const r = build(file, { events, tilt: +arg("--tilt", 6), scale: +arg("--scale", 1.15) });
  const outF = arg("--out", file.replace(/\.gdlvl$/, "_3d.gdlvl"));
  writeGdlvl(outF, r.rec, r.level); console.log(`${path.relative(process.cwd(), outF)}: +${r.objs} objects (${r.flags} flags, ${r.turns} ski turns), sections ${r.sections}`);
}
module.exports = { build };
