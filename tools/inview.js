// node tools/inview.js <level.gdlvl> [--json] [--route r.json]  -- gameplay out of GD's view: the saved route replayed with GD's camera (lib/camera.js:
//   flying modes hold the camera on the portal's band and ease to a new band at ~4/s; the ground modes follow the player), and at
//   each tick the solid / hazard objects the player passes within 1.5 blocks of (from 1 block behind to 3 ahead). A stretch of
//   0.15 s or more where the player or such an object is outside the window is "off-screen gameplay".
// Evgeni on GDLM 78 v10 (2026-11-28, at 19%, the wave's way in): "the corridor is not in vision of the game, its not centered.
// and i hit a structure off screen". -> [{t0, t1, mode, what, x0}]; tools/report.js notes each one, typebuild --run prints them.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const CAM = require("../lib/camera.js");
const SOLIDISH = new Set(["solid", "hazard", "slope"]);

function inview(GD, w, path, o = {}) {
  const TPS = 240, NEAR = 45, MIN = o.min || 0.15, vh = CAM.VIEW_H, below = CAM.BELOW, items = (w.items || []).filter(b => SOLIDISH.has(b.kind)).sort((a, b) => a.x0 - b.x0);
  const out = []; let cam = null, cur = null, lo = 0;
  for (let t = 0; t < path.length; t++) {
    const s = path[t]; if (s.dead) break;
    const want = CAM.want(s); cam = cam == null ? want : CAM.ease(cam, want, 1 / TPS, s);
    const [bot, top] = CAM.view(s, cam), x = s.x, y = s.y;   // a zoomed band: GD's view grows about its centre (lib/camera.js view)
    let what = null;
    if (y < bot || y > top) what = "the player";
    else {
      while (lo < items.length && items[lo].x1 < x - 30) lo++;
      for (let i = lo; i < items.length && items[i].x0 <= x + 90; i++) { const b = items[i];
        const dy = y < b.y0 ? b.y0 - y : y > b.y1 ? y - b.y1 : 0; if (dy > NEAR) continue;
        if (b.y1 < bot + 4 || b.y0 > top - 4) { what = `a ${b.kind} ${b.y0 > top - 4 ? "above" : "below"} the view`; break; } }
    }
    if (what) { if (!cur || t - cur.b > 12) { if (cur && (cur.b - cur.a) / TPS >= MIN) out.push(cur); cur = { a: t, b: t, mode: s.mode, what, x0: x }; } else cur.b = t; }
  }
  if (cur && (cur.b - cur.a) / TPS >= MIN) out.push(cur);
  return out.map(c => ({ t0: +(c.a / TPS).toFixed(2), t1: +(c.b / TPS).toFixed(2), mode: c.mode, what: c.what, x0: +(c.x0 / 30).toFixed(1) }));
}
module.exports = { inview };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--"));
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, GD } = require("./io.js"), L = readGdlvl(f), ri = a.indexOf("--route"), S = ri >= 0 ? JSON.parse(require("fs").readFileSync(a[ri + 1], "utf8")) : require("./solutions.js").get(L.levelStr, true);   // --route r.json: a handed-over route
  if (!S || !S.events) { console.log("no saved route: node tools/solutions.js " + f); process.exit(1); }
  const w = GD.makeWorld(L.level.objects, L.level.header), path = GD.run(w, S.events).path, r = inview(GD, w, path);
  if (a.includes("--json")) { console.log(JSON.stringify(r)); process.exit(0); }
  console.log(`${L.name}: ${r.length ? r.length + " stretch(es) of gameplay out of GD's view" : "the gameplay stays in GD's view"}`);
  for (const q of r) console.log(`   ${q.t0}-${q.t1} s, block ${q.x0}, ${q.mode}: ${q.what}`);
}
