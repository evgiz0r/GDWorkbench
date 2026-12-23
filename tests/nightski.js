// GDLM 121 Night Slalom (tools/nightski.js + tools/nightlook.js, DEPTH3D.md "Night ski"): the built level clears with its planned
// presses in the four modes asked, never needs GD's ground, no pulse on any group, no channel GD draws white, the skier's jacket
// follows gravity, and the viewer turns the skis along the run (lib/vfx.js riders).
// Usage: node tests/nightski.js   (~10 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const io = require("../tools/io.js"), { GD } = io, LOOK = require("../lib/look.js").LOOK, VFX = require("../lib/vfx.js").VFX, S3 = require("../lib/snow3d.js").SNOW3D || require("../lib/snow3d.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const F = path.join(ROOT, "levels/gdlm_121_night_slalom.gdlvl"), L = io.readGdlvl(F), lv = L.level, ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
const w = GD.makeWorld(lv.objects, lv.header), r = GD.run(w, ev), p = r.path, modes = []; for (const q of p) if (modes[modes.length - 1] !== q.mode) modes.push(q.mode);
ok(r.done && !r.dead, "clears with the planned presses");
ok(modes.join() === "cube,ball,cube,wave,ship,ball,swing,cube", "modes in order: " + modes.join(" "));
ok(p.every(q => q.y > 60), "never on GD's ground (lowest " + Math.min(...p.map(q => q.y)).toFixed(0) + ")");
ok(!lv.objects.some(o => o.id === 2067 || o.id === 1006), "no scale and no pulse trigger (his note: no pulses)");
ok(require("../tools/channels.js").check(lv).ok, "no colour channel GD would draw white");
const xs = p.map(q => q.x), fireAt = x => { let a = 0, b = xs.length - 1; while (a < b) { const m = (a + b) >> 1; if (xs[m] >= x) b = m; else a = m + 1; } return a / 240; };
const V = VFX.build(lv, p, LOOK.timeline(lv, fireAt)), g = Object.keys(V.riders)[0];
ok(!!g, "the skis ride the player (Advanced Follow 3016)");
if (g) {
  let off = 0; for (let t = 7; t < (p.length - 1) / 240 - 3; t += 0.25) { const st = VFX.stateAt(V, t, { col: {} }), i = Math.round(t * 240), a = p[i - 1], b = p[i + 1], want = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, rot = V.riders[g][0].rot;
    if (!st.ride || Math.abs(-st.ride[g][2] + rot - want) > 1) off++; }
  ok(off === 0, "the viewer turns the skis along the run at every quarter second (" + off + " off)");
}
// (ball and swing flip on every click; the jacket turns at portals only, so wave, ship and the finish are the ones to check)
const isC = (o, c) => o.id === 899 && [7, 8, 9].every((k, i) => +o.props[k] === c[i]), jackets = lv.objects.filter(o => isC(o, [255, 204, 31]) || isC(o, [47, 123, 255])).sort((a, b) => a.x - b.x), wrong = [];
for (let i = 1700; i < p.length; i += 24) { const q = p[i], back = p[i - 72]; if (back.mode !== q.mode || back.grav !== q.grav || q.mode === "ball" || q.mode === "swing") continue;
  const c = jackets.filter(o => o.x < q.x).pop(); if (!c || (+c.props[7] === 255) !== (q.grav < 0)) wrong.push((i / 240).toFixed(1)); }
ok(!wrong.length, "the jacket is yellow upside down and blue the right way up" + (wrong.length ? ": wrong at " + wrong.slice(0, 6).join(" ") : ""));
ok(S3.MODE_ICON.swing && JSON.stringify(S3.MODE_ICON.swing) !== JSON.stringify(S3.MODE_ICON.cube), "the swing has its own shirt sign");
process.exit(bad ? 1 : 0);
