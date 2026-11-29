// Story transitions (tools/storyfx.js, STORY.md): every hand-off drawing meets the player on the beat as the viewer poses it
// (lib/vfx.js) and is gone right after; the templates are deco + triggers only, so a run with them is the run without them;
// the orchestrator (tools/moments.js) gives a big mode change a hand-off. No files, a few seconds.
// Usage: node tests/storyfx.js
"use strict";
const assert = require("assert");
const FX = require("../tools/effects.js"), SF = require("../tools/storyfx.js"), M = require("../tools/moments.js");
const VFX = require("../lib/vfx.js").VFX, LOOK = require("../lib/look.js").LOOK, { GD } = require("../tools/io.js");

// a straight run at 1x on the ground: x(t) = 311.58 t
const TPS = 240, path = []; for (let k = 0; k < 12 * TPS; k++) path.push({ x: 311.58 * k / TPS, y: 15 });
const tOf = x => x / 311.58;
for (const to of SF.handoff.modes) for (const dark of [false, true]) {
  const ctx = FX.context({ path, group0: 3801, ch0: 850 }), t = 6, y = to === "ship" ? 60 : 15;
  const objs = SF[dark ? "darkHandoff" : "handoff"](ctx, { t, to, y }).concat(ctx.prelude());
  assert(objs.length > 5, `${to}: drawn`);
  for (const o of objs) assert(o.props && (o.props[36] === "1" || [211, 497, 693, 1764].includes(o.id)), `${to}: deco or trigger only (${o.id})`);
  const level = { header: ctx.header(GD.DEFAULT_HEADER), objects: objs }, tl = LOOK.timeline(level, tOf), V = VFX.build(level, path, tl);
  const near = tt => { const st = VFX.stateAt(V, tt, LOOK.stateAt(tl, tt)), px = 311.58 * tt; let best = 1e9, shown = 0;
    objs.forEach((o, i) => { const z = +(o.props[25] || 0); if (o.props[36] === "1" || z < 64 || z > 70) return;
      const q = VFX.pose(V, st, o, i); if (!q) return; const a = Math.min(...V.groups[i].map(g => st.alpha[g] ?? 1)); if (a < 0.5) return;
      shown++; best = Math.min(best, Math.hypot(q.x - px, q.y - y)); });
    return { best, shown }; };
  const on = near(t - 1 / TPS), after = near(t + 0.3);
  // with the run (Evgeni 2026-11-29, clip B: "nicer if the kick is from behind ... it continues the flow"): before the beat the
  // drawing is behind the player or over it, never coming back at it from ahead
  for (const dt of [0.5, 0.3, 0.15]) { const tt = t - dt, st = VFX.stateAt(V, tt, LOOK.stateAt(tl, tt)), px = 311.58 * tt; let sx = 0, n = 0;
    objs.forEach((o, i) => { const z = +(o.props[25] || 0); if (o.props[36] === "1" || z < 64 || z > 70) return;
      const q = VFX.pose(V, st, o, i); if (!q || Math.min(...V.groups[i].map(g => st.alpha[g] ?? 1)) < 0.5) return;
      sx += q.x; n++; });
    assert(!n || sx / n - px <= 20, `${to}: at beat-${dt}s the drawing is ${(sx / n - px).toFixed(0)} units AHEAD of the player (comes against the run)`); }
  assert(on.best <= 25, `${to}${dark ? " (dark)" : ""}: the drawing is ${on.best.toFixed(0)} units from the player on the beat`);
  assert.strictEqual(after.shown, 0, `${to}: gone 0.3 s after the beat`);
}
// no flash (Evgeni 2026-11-29, clip C: "flash of black screen which is a bit destroying it"): how much of the screen (player y
// +-160) the dark panels cover, alpha-weighted, frame by frame at 60 fps; it never jumps more than 0.12 a frame, and a curtain
// (a reveal, not a blackout) never covers more than 70 %
for (const kind of ["curtain", "blackout", "darkHandoff"]) {
  const ctx = FX.context({ path, group0: 3801, ch0: 850 }), t = 6, y = 15;
  const objs = SF[kind](ctx, { t, to: "ship", y }).concat(ctx.prelude());
  const level = { header: ctx.header(GD.DEFAULT_HEADER), objects: objs }, tl = LOOK.timeline(level, tOf), V = VFX.build(level, path, tl);
  let prev = 0, peak = 0, jump = 0;
  for (let tt = t - 1.5; tt < t + 1.5; tt += 1 / 60) {
    const st = VFX.stateAt(V, tt, LOOK.stateAt(tl, tt)); let cov = 0;
    objs.forEach((o, i) => { const z = +(o.props[25] || 0); if (o.props[36] === "1" || o.id !== 211 || z < 40 || z > 41) return;
      const q = VFX.pose(V, st, o, i); if (!q) return; const a = Math.min(...V.groups[i].map(g => st.alpha[g] ?? 1)), h = 30 * +(o.props[129] || o.props[32] || 1);
      cov += a * Math.max(0, Math.min(q.y + h / 2, y + 160) - Math.max(q.y - h / 2, y - 160)) / 320; });
    cov = Math.min(1, cov); jump = Math.max(jump, Math.abs(cov - prev)); peak = Math.max(peak, cov); prev = cov;
  }
  assert(jump <= 0.12, `${kind}: the dark jumps ${jump.toFixed(2)} of the screen in one frame (a flash)`);
  if (kind === "curtain") assert(peak <= 0.7, `curtain: covers ${(peak * 100).toFixed(0)} % of the screen (a reveal, not a blackout)`);
  console.log(`  ${kind}: peak dark ${(peak * 100).toFixed(0)} %, biggest step a frame ${(jump * 100).toFixed(0)} %`);
}
assert.deepStrictEqual(SF.handoff({ xAt: () => 0 }, { t: 1, to: "robot" }), [], "a mode with no drawing yet gives nothing");

// deco only: the same gameplay plays the same with the story objects in it
{
  const play = [{ id: 8, x: 600, y: 15, rot: 0, props: {} }, { id: 13, x: 1500, y: 45, rot: 0, props: {} }, { id: 1, x: 2400, y: 15, rot: 0, props: {} }];
  const ctx = FX.context({ path, group0: 3801, ch0: 850 }), deco = SF.darkHandoff(ctx, { t: 1500 / 311.58, to: "ship", y: 15 }).concat(SF.curtain(ctx, { t: 3, y: 15 }), ctx.prelude());
  const ev = [{ tick: 300, type: "press" }, { tick: 340, type: "release" }];
  const a = GD.run(GD.makeWorld(play, GD.DEFAULT_HEADER), ev).path, b = GD.run(GD.makeWorld(play.concat(deco), GD.DEFAULT_HEADER), ev).path;
  assert.strictEqual(a.length, b.length); for (let k = 0; k < a.length; k += 7) assert(a[k].x === b[k].x && a[k].y === b[k].y && a[k].mode === b[k].mode, `same run at tick ${k}`);
}

// the orchestrator: a big beat at a mode change gets a hand-off to the new mode, the peak the blackout one; story: false = none
{
  const music = { impacts: [{ t: 10, strength: 0.95, kind: "drum" }, { t: 20, strength: 0.7, kind: "change" }, { t: 30, strength: 0.99, kind: "drum" }] };
  const parts = [{ i: 0, b0: 1, mode: "cube", floor: 0 }, { i: 1, b0: 21, mode: "ship", floor: 0 }, { i: 2, b0: 41, mode: "ship", floor: 0 }, { i: 3, b0: 61, mode: "ball", floor: 0 }];
  const ms = M.plan({ music, P: 0.5, parts });
  assert.deepStrictEqual(ms.map(m => m.to), ["ship", undefined, "ball"]);
  assert(ms[0].effects.includes("handoff") && ms[2].effects.includes("darkHandoff"));
  assert(!M.plan({ music, P: 0.5, parts, opts: { story: false } }).some(m => m.to));
}
console.log("storyfx: ok");
