// node tools/startfade.js <level.gdlvl ...>   -- does the first attempt open with a jump of the view, uncovered?
//
// Evgeni on TowerOfSkill v5.1 (2026-11-30): 'there is still a "jump" in the tower in the first attempt. maybe we hide the first
// few moments and fade in when we enter'. On the first attempt after entering a level GD parks the camera ~0.65 s
// (EFFECTS.md), and a level whose start teleports (lives' start lane, a tower's door) or changes the camera (zoom 1913, static
// 1914, offset 1916) inside that time shows the view jumping. The fix: a black cover over the first moments that fades out once
// the view has settled.
//   cover(objects, path, o) -> objects: a black square (GD's black channel 1010, T3 under the HUD and the signs) over each place the camera is in the
//     first o.until s (0.9) -- where the run starts and where each teleport lands -- in group o.group, all faded out over o.fade
//     (0.5 s) by an alpha trigger at the player's x at o.until (a forward teleport fires the x triggers it jumps over, so a
//     respawn that skips past it clears the cover at once).
//   check(level, path) -> issues: START JUMP when the first 0.9 s has a teleport or an instant camera / zoom change and no cover.
//   rules.js "start fade".
"use strict";
const COVER_CH = 1010, TPS = 240;
function jumpsOf(path, until) {   // where the camera is during the first `until` s: the start and each teleport landing
  const out = [], n = Math.min(path.length, Math.round(until * TPS));
  if (path.length) out.push(path[0]);
  for (let i = 1; i < n; i++) if (Math.abs(path[i].x - path[i - 1].x) > 200 || Math.abs(path[i].y - path[i - 1].y) > 200) out.push(path[i]);
  return out;
}
function cover(objects, path, o = {}) {
  const until = o.until ?? 0.9, fade = o.fade ?? 0.5, g = o.group, out = [];
  if (!g) throw new Error("startfade.cover: o.group");
  for (const s of jumpsOf(path, until)) out.push({ id: 211, x: s.x + 150, y: s.y + 60, rot: 0, flipX: false, flipY: false,
    props: { "21": String(COVER_CH), "24": "9", "25": "40", "57": String(g), "128": "70", "129": "50", "96": "1" } });
  const at = path[Math.min(path.length - 1, Math.round(until * TPS))];
  out.push({ id: 1007, x: at.x, y: -510, rot: 0, flipX: false, flipY: false, props: { "51": String(g), "35": "0", "10": String(fade) } });
  return out;
}
function check(level, path) {
  const objs = level.objects, n = Math.min(path.length, Math.round(0.9 * TPS)), issues = [];
  const tp = jumpsOf(path, 0.9).length > 1, x09 = path[Math.max(0, n - 1)] ? path[Math.max(0, n - 1)].x : 0;
  const cam = objs.some(q => [1913, 1914, 1916].includes(q.id) && q.x <= Math.max(x09, 280) && q.x >= 0 && !(+((q.props || {})["10"] || 0) > 0.4));
  if (!tp && !cam) return issues;
  // one square, or the pieces the writer cut it into (tools/widesplit.js: a square over 150 units goes out in strips): their area together
  const area = new Map(); for (const q of objs) { const r = q.props || {}; if (q.id === 211 && String(r["21"]) === String(COVER_CH) && r["57"]) area.set(r["57"], (area.get(r["57"]) || 0) + (+(r["32"] || 1) || 1) ** 2 * (+(r["128"] || 1) || 1) * (+(r["129"] || 1) || 1)); }
  const covered = [...area.values()].some(a => a >= 600);
  if (!covered) issues.push(`START JUMP: the first 0.9 s ${tp ? "teleports" : "changes the camera"} with no cover fading in (tools/startfade.js cover)`);
  return issues;
}
module.exports = { cover, check, jumpsOf };
if (require.main === module) {
  const { readGdlvl, GD } = require("./io.js"), SR = require("./shiproom.js");
  for (const f of process.argv.slice(2)) { const L = readGdlvl(f), R = SR.routeOf(L, f), w = GD.makeWorld(L.level.objects, L.level.header), p = GD.run(w, R ? R.events : []).path;
    const is = check(L.level, p); console.log(`${is.length ? "!!" : "ok"} ${f}` + is.map(s => "\n   " + s).join("")); }
}
