// node tools/portalframe.js <level.gdlvl> [...] | all [--json out.json] [--quiet]
//   -> IS EACH SECTION'S WAY IN FRAMED (Evgeni 2026-11-30, HouseAdventure's ball: "the screen should center around the entrance
//      portal in a way or something"). At every mode change the route takes into a played section (2+ presses), with the view as
//      tools/sceneview.js computes it (GD's follow / band camera, static cameras, offsets, zoom), from the portal to 2 s in:
//        (a cube / robot section: CUT only -- the follow camera keeps a ground mode low in the view by design)
//        EDGE     the portal (the player at it) sits in the outer 15% of the view's height, or outside it
//        CUT      the section's played height over its first 2 s (the route's lowest to highest point) does not fit in the view
//                 at the portal (more than half a block outside)
//        OFFCENTRE the middle of that played height is more than 25% of the view's height from the view's middle
//   A way in within 1 s after a teleport is marked so: how GD's camera catches up after a teleport is not measured (open).
//   The fix in a build: a camera offset (1916) or static camera (1914) that frames the portal and the first part of the
//   section, or the portal moved to the middle of the section's band. The viewer's camera is not GD's for camera-locked deco
//   during a zoom: check a flagged spot in GD before calling it fixed. rules.js "portal frame"; test node tests/portalframe.js.
//   Exported: framesOf(P) -> [{t, mode, kind, what}] with P = sceneview.prepare(file).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SV = require("./sceneview.js"), { GD } = require("./io.js");
const TPS = 240, LOOK = 2 * TPS, EDGE = 0.15, CENTRE = 0.25;

function framesOf(P) {
  const p = P.path, ev = (P.route && P.route.events || []).filter(e => typeof e === "object"), out = [];
  for (let i = 1; i < p.length; i++) {
    if (p[i].dead) break;
    if (p[i].mode === p[i - 1].mode && !!p[i].mini === !!p[i - 1].mini) continue;
    let j = i; while (j + 1 < p.length && p[j + 1].mode === p[i].mode && !p[j + 1].dead && j < i + 10 * TPS) j++;
    if (j - i < TPS || ev.filter(e => e.type === "press" && e.tick > i && e.tick < j).length < 2) continue;
    let tp = false; for (let k = Math.max(1, i - TPS); k <= Math.min(i + 2, p.length - 1) && !tp; k++) { const [x, y] = GD.worldXY(p[k]), [x0, y0] = GD.worldXY(p[k - 1]); tp = Math.abs(y - y0) > 45 || Math.abs(x - x0) > 40; }
    const t = i / TPS, st = P.state(t), v = P.view(t, st), H = v.y1 - v.y0, py = GD.worldXY(p[i])[1];
    let lo = Infinity, hi = -Infinity; for (let k = i; k <= Math.min(j, i + LOOK); k++) { const [x, y] = GD.worldXY(p[k]); if (k > i) { const [x0, y0] = GD.worldXY(p[k - 1]); if (Math.abs(y - y0) > 45 || Math.abs(x - x0) > 40) break; }   // a teleport ends the look
      lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const ground = p[i].mode === "cube" || p[i].mode === "robot";   // the follow camera keeps a ground mode low in the view by design: only CUT
    const rel = (py - v.y0) / H, mid = (lo + hi) / 2, row = y => (y / 30).toFixed(1);
    const base = { t: +t.toFixed(2), block: Math.round(GD.progressX(p[i]) / 30), mode: p[i].mode, teleport: tp };
    if (!ground && (rel < EDGE || rel > 1 - EDGE)) out.push({ ...base, kind: "EDGE", what: `the portal sits ${rel < 0 || rel > 1 ? "outside" : "at the " + (rel < 0.5 ? "bottom" : "top") + " edge of"} the view (${Math.round(rel * 100)}% up)` });
    if (lo < v.y0 - 15 || hi > v.y1 + 15) out.push({ ...base, kind: "CUT", what: `its first 2 s play from row ${row(lo)} to ${row(hi)}, the view shows ${row(v.y0)} to ${row(v.y1)}` });
    else if (!ground && Math.abs(mid - (v.y0 + v.y1) / 2) > CENTRE * H) out.push({ ...base, kind: "OFFCENTRE", what: `its first 2 s play round row ${row(mid)}, the view's middle is row ${row((v.y0 + v.y1) / 2)}` });
  }
  return out;
}
module.exports = { framesOf };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, quiet = a.includes("--quiet");
  let files = a.filter(x => x.endsWith(".gdlvl")), res = {};
  if (a[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => f.endsWith(".gdlvl") && !/arrival_test/.test(f)).map(f => path.join("levels", f));
  for (const f of files) { try {
    const P = SV.prepare(f); if (!P.route || !P.route.events || !P.route.events.length) { if (a[0] !== "all") console.log(`${path.basename(f)}: no route`); continue; }
    const r = framesOf(P); res[path.basename(f, ".gdlvl")] = r;
    console.log(`${path.basename(f, ".gdlvl")}: ${r.length ? r.length + " way(s) in not framed" : "every way in framed"}`);
    if (!quiet) for (const e of r) console.log(`   ${e.kind} ${e.mode} at ${e.t} s (block ${e.block}): ${e.what}${e.teleport ? " (just after a teleport: the camera's catch-up there is not measured in GD -- check it)" : ""}`);
    if (opt("--json")) fs.writeFileSync(opt("--json"), JSON.stringify(res, null, 1));
  } catch (e) { console.log(`${f}: ${String(e.message).split("\n")[0]}`); } }
  process.exit(Object.values(res).some(r => r.length) ? 2 : 0);
}
