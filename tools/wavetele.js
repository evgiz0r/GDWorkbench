// A wave taken by a teleport while it is still a wave: GD draws its trail as one bright line from where he left to where he lands, right across the
// screen, for about two seconds (GD pictures of GDLM 133, 2026-12-24; the viewer does not draw it). The cure: another mode's portal a tick or two before the
// teleport, and the wave portal ~24 units after the landing (tools/field/play.js `waveOut`). Not on a ledge he slides on: there GD killed him the tick he met
// the ship portal (GDLM 133, tick 4965; not explained: three other levels change from a sliding wave and clear in GD). A short teleport into open air first.
//   node tools/wavetele.js <level.gdlvl ...>        reads <level>.planned.json, else the saved route; exit 1 on any
"use strict";
const fs = require("fs"), { GD, readGdlvl } = require("./io.js");
// path of one run -> the ticks at which a wave jumps over `far` units or more in one step
function jumps(path, far = 150) { const out = []; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i]; if (a.mode !== "wave" || (a.dir || 0) !== (b.dir || 0)) continue;
  if (Math.hypot(b.x - a.x, b.y - a.y) >= far) out.push({ t: i / 240, from: [a.x, a.y], to: [b.x, b.y] }); } return out; }
if (require.main === module) { let bad = 0;
  for (const f of process.argv.slice(2)) { const l = GD.parseLevel(readGdlvl(f).levelStr), p = f.replace(/\.gdlvl$/, ".planned.json"), sol = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : require("./solutions.js").get(readGdlvl(f).levelStr, true);
    if (!sol || !sol.events) { console.log(`${f}: no route`); continue; }
    const J = jumps(GD.run(GD.playWorld(GD.makeWorld(l.objects, l.header)), sol.events).path); bad += J.length;
    console.log(J.length ? `${f}: ${J.length} WAVE TELEPORT(S), a trail across the screen: ${J.map(j => j.t.toFixed(2) + " s").join(", ")}` : `${f}: ok`); }
  process.exit(bad ? 1 : 0); }
module.exports = { jumps };
