#!/usr/bin/env node
// tools/lookdiff.js -- does a deco-only change keep the picture (Evgeni 2026-12-13, optimizing the released levels; objopt.js was
// render-checked this way by hand on 2026-12-12). Renders the same fixed world boxes at the same level times for both levels
// (tools/shoot.js --frames: the camera can't drift between the two) and compares them pixel by pixel.
//
//   node tools/lookdiff.js <before.gdlvl> <after.gdlvl> [--n 24] [--out dir] [--skip-tail s] [--route r.json | --route-of level] [--camera]
//        [--from s] [--to s]  (the --n times spread over that stretch only, e.g. a level's ending)
//
// --camera: each frame through the level's own camera (the viewer's, on the route) instead of fixed world boxes -- for a change
// that moves the view itself (tools/camhold.js holds scenes with static cameras: the world under them is not the same).
//
// The boxes follow the level's timeline (speed portals) at --n times spread over it, each 570 x 320 units round the objects there.
// Prints per frame the share of pixels that differ (any channel by more than 24 of 255) and a summary; frames over 0.5% get a
// side-by-side PNG (before | after | difference) in <out>/diff_NNN.png. --skip-tail leaves out the last s seconds (an end sign
// that was changed on purpose). Exit 1 when any frame is over 0.5%.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), cp = require("child_process");
const { GD, readGdlvl } = require("./io.js");
const SYNC = require("../lib/sync.js").SYNC, OBJ = require("../lib/objects.js");

function plan(file, n, skipTail, from, to) {
  const L = readGdlvl(file), lv = GD.parseLevel(L.levelStr), w = GD.makeWorld(lv.objects, lv.header), tl = SYNC.timeline(w);
  const T = SYNC.tOfX(tl, w.endX) - (skipTail || 0), at = [], frames = [];
  const solid = lv.objects.filter(o => o.id !== 914 && !(OBJ.objInfo(o.id) || {}).kind?.match?.(/trigger/));
  for (let i = 0; i < n; i++) {
    const a0 = from != null ? from : 0.5, a1 = to != null ? Math.min(to, T) : T - 0.5;
    const t = +(a0 + (a1 - a0) * i / Math.max(1, n - 1)).toFixed(2), x = SYNC.xOfT(tl, t);
    const ys = solid.filter(o => o.x >= x - 150 && o.x <= x + 450).map(o => o.y).sort((a, b) => a - b);
    const cy = ys.length ? ys[Math.floor(ys.length / 2)] : 100;
    at.push(t); frames.push({ x0: x - 150, y0: cy - 160, x1: x + 420, y1: cy + 160 });
  }
  return { at, frames };
}

function run(before, after, o = {}) {
  const out = o.out || path.join(__dirname, "..", "local", "lookdiff", path.basename(after, ".gdlvl"));
  fs.mkdirSync(out, { recursive: true });
  const p = plan(before, o.n || 24, o.skipTail, o.from, o.to), fj = path.join(out, "frames.json");
  fs.writeFileSync(fj, JSON.stringify({ frames: p.frames }));
  // (ok: false: the page replays the presses as they are; ok: true sent it into a timing-window pass that ran for minutes)
  // both drawn with the SAME presses (the route, else none): with no route shoot.js solves in the page or follows the objects
  // with a ghost camera, and either can differ between the two versions for reasons that are not the look
  let ev = null; try { ev = require("./playsame.js").loadRoute(o.routeOf || before, o.route, readGdlvl(before).name); } catch (e) {}
  for (const [f, d] of [[before, "a"], [after, "b"]]) {
    const L = readGdlvl(f), jf = path.join(out, d + ".json");
    fs.writeFileSync(jf, JSON.stringify({ name: L.name, level: L.levelStr, solution: { ok: false, events: ev || [], why: "lookdiff: a fixed route" } }));
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, "shoot.js"), jf, "--at", p.at.join(",")].concat(o.camera ? [] : ["--frames", fj]).concat(["--out", path.join(out, d)]),
      { stdio: "inherit", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY_CHILD: "1" }) });
    if (r.status) throw new Error("shoot.js failed on " + f);
  }
  const py = cp.spawnSync("python3", ["-I", path.join(__dirname, "lookdiff.py"), out], { encoding: "utf8", windowsHide: true });
  if (py.status && !py.stdout) throw new Error(py.stderr);
  return { out, text: py.stdout.trim(), bad: /^BAD/m.test(py.stdout) };
}
module.exports = { plan, run };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const files = a.filter((x, i) => x.endsWith(".gdlvl") && a[i - 1] !== "--route-of");
  if (files.length !== 2) { console.log("usage: node tools/lookdiff.js <before.gdlvl> <after.gdlvl> [--n 24] [--out dir] [--skip-tail s]"); process.exit(2); }
  const r = run(files[0], files[1], { n: +(opt("--n") || 24), out: opt("--out"), skipTail: +(opt("--skip-tail") || 0), route: opt("--route"), routeOf: opt("--route-of"), camera: a.includes("--camera"),
    from: opt("--from") != null ? +opt("--from") : null, to: opt("--to") != null ? +opt("--to") : null });
  console.log(r.text); process.exit(r.bad ? 1 : 0);
}
