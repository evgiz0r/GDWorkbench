// tools/scenes/story.js -- the story transition lab's scene (tools/storylab.js, STORY.md): spec.story = [{t, kind, to, y, ...}],
//   kind = a tools/storyfx.js template (blackout, curtain, handoff, darkHandoff) or a tools/effects.js moment (cameraBreath,
//   gateShut, ...). t in level seconds, y the player's height there (units). Deco + trusted triggers only.
"use strict";
const FX = require("../effects.js"), SF = require("../storyfx.js");
module.exports = function ({ spec, xOfT, header }) {
  const list = spec.story || [], TPS = 240, end = Math.max(...list.map(m => m.t)) + 4, path = [];
  for (let i = 0; i <= end * TPS; i++) path.push({ x: xOfT(i / TPS), y: 15 });
  const g = spec.grid ? { t0: (spec.grid.t0 || 0) - (spec.offset || 0), period: 60 / spec.grid.bpm } : { t0: 0, period: 0.5 };
  const ctx = FX.context({ path, grid: g, group0: 3801, ch0: 850, hue: spec.hue ?? 210 }), out = [];
  for (const m of list) {
    const f = SF[m.kind] || FX[m.kind]; if (!f) { console.log(`   story: no template "${m.kind}"`); continue; }
    if (m.hue != null) ctx.setHue(m.hue);
    out.push(...f(ctx, m));
  }
  out.push(...ctx.prelude());
  console.log(`   story: ${list.map(m => `${m.kind}${m.to ? " -> " + m.to : ""} @${m.t} s`).join(", ")}`);
  return { objects: out, header: ctx.header(header) };
};
