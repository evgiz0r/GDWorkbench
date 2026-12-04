// node tools/lockfall.js <level.gdlvl> [...]  -- deco locked to the player's height that is still locked (and visible) when
// the player changes mode (rules.js "lock fall")
//
// Evgeni 2026-12-04 on HouseAdventure: "the ball goes up the ramp and "drops" down instead of jumping into the pc". The drawn
// ball rides the real one by a lock to player Y (901 key 59). Its duration had been padded by the hit's slow motion as if it ran
// in real seconds, but under a time warp a trigger's clock runs at the warp (GDLM 82 lab; lib/physics.js progress), so the lock
// ran past the cube + normal gravity portals and the drawn ball fell with the cube.
// Along the route (saved solution, else <level>.planned.json): each lock-to-player-Y trigger's span on the warped clock; FALL when
// a mode change happens inside it while its group is not faded out (alpha 1007 to 0 finished) and the player's
// height then moves 30+ units within 0.5 s.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs");
const { readGdlvl, GD } = require("./io.js");

function routeOf(file, L) {
  try { const sol = require("./solutions.js").get(GD.serializeLevel ? GD.serializeLevel(L.level) : L.levelStr, true); if (sol && sol.events) return sol.events; } catch (e) {}
  try { return JSON.parse(fs.readFileSync(file.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events || null; } catch (e) {}
  return null;
}
function lockFalls(objects, path, warps) {
  const P = o => o.props || {};
  const wl = (warps || []).slice().sort((a, b) => a.x - b.x);
  const clk = new Float64Array(path.length + 1);
  for (let k = 0, j = -1, m = 1; k < path.length; k++) { while (j + 1 < wl.length && wl[j + 1].x <= path[k].x) m = Math.min(1, wl[++j].mod); clk[k + 1] = clk[k] + m / 240; }
  const tickAtX = x => { for (let k = 0; k < path.length; k++) if (path[k].x >= x) return k; return -1; };
  const changes = [];
  for (let k = 1; k < path.length; k++) { const a = path[k - 1], b = path[k]; if (!a || !b || b.dead) break;
    if (a.mode !== b.mode) changes.push(k); }
  const out = [];
  for (const t of objects.filter(o => o.id === 901 && P(o)[59] === "1" && +P(o)[51])) {
    const g = +P(t)[51], dur = +P(t)[10] || 0, k0 = tickAtX(t.x); if (k0 < 0) continue;
    let k1 = k0; while (k1 < path.length && clk[k1] - clk[k0] < dur) k1++;
    const fades = objects.filter(o => o.id === 1007 && +P(o)[51] === g).map(o => ({ k: tickAtX(o.x), op: +(P(o)[35] || 0), d: +P(o)[10] || 0 }))
      .filter(f => f.k >= 0).sort((a, b) => a.k - b.k);
    for (const k of changes) { if (k <= k0 || k >= k1) continue;
      const last = fades.filter(f => f.k <= k).pop();
      if (last && last.op === 0 && clk[k] - clk[last.k] >= last.d) continue;
      const y0 = path[k].y; let dy = 0;
      for (let q = k; q < Math.min(k1, k + 120, path.length); q++) if (path[q]) dy = Math.max(dy, Math.abs(path[q].y - y0));
      if (dy >= 30) out.push({ group: g, x: Math.round(t.x), at: +(k / 240).toFixed(2), x2: Math.round(path[k].x), from: path[k - 1].mode, to: path[k].mode,
        lockEnd: +(k1 / 240).toFixed(2), dy: Math.round(dy), why: `FALL: group ${g} still follows the player's height at ${(k / 240).toFixed(2)} s (${path[k - 1].mode} -> ${path[k].mode}, moves ${Math.round(dy)}) until ${(k1 / 240).toFixed(2)} s` });
    }
  }
  return out;
}
function ofLevel(file) {
  const L = readGdlvl(file), w = GD.makeWorld(L.level.objects, L.level.header), ev = routeOf(file, L);
  if (!ev) return null;
  return lockFalls(L.level.objects, GD.run(w, ev).path, w.warps);
}
if (require.main === module) {
  for (const f of process.argv.slice(2).filter(a => !a.startsWith("--"))) {
    const r = ofLevel(f);
    if (!r) { console.log(`${f}: no route`); continue; }
    console.log(`${f}: ${r.length} height locks running through a mode change`);
    for (const q of r) console.log("  " + q.why);
  }
}
module.exports = { lockFalls, ofLevel };
