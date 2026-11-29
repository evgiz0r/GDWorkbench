// tools/storyfx.js -- STORY TRANSITIONS: a big moment that hands off into the next section's gameplay (STORY.md).
//   const SF = require("./storyfx.js");
//   objects.push(...SF.handoff(ctx, { t, to: "ship", y, dark: true }));   // ctx = tools/effects.js context (same rules)
//   node tools/storyfx.js            lists the templates and their knobs
//
// Evgeni (2026-11-29): "we need to think about transitions in deco, sometimes a big effect happens, like a complete blackdown,
// some animation thats transitions into the next section. you can imagine for example a screen going black, an airplane flying
// and it "connects" with our ship gameplay. or somebody kicks a ball, and it connects to our ball. as part of the story
// depending on the level. its pretty common story telling or "hype" moment".
//
// THE TEMPLATES (each (ctx, {t, ...}) -> GD objects; t = the level second of the strong beat = when the player takes the
// mode portal; y = the player's height there, units):
//   blackout   the screen goes dark over `lead` s up to the beat, holds `hold` s, then the next part is revealed (fast fade).
//              Dark on B1 at the top of its order: sky, backdrop and B deco go black, the blocks, hazards, portals and the
//              player stay drawn, so it is always clear where the player is and the play stays readable.
//   curtain    two soft panels (top and bottom of the screen) close in before the beat and part on it, fading: a reveal.
//   handoff    something of the next mode's world comes in and MEETS THE PLAYER at the portal on the beat, then is gone --
//              the player is now that thing. One drawing per target mode (STORY.md "Hand-offs"):
//                ship   an airplane glides in from behind and above, levels out, joins the player
//                ball   a figure behind the player kicks a ball forward; it arcs over, spinning, and lands on the player
//                ufo    a saucer comes down over the player with a soft beam and takes it
//                wave   a paper dart zig-zags down from behind and joins the player
//                cube   a crate drops from the sky onto the player (after a flying part)
//                robot / spider / swing: not drawn yet (handoff returns [] and says so)
//              `dark: true` draws it lit (light colour + a light on it) for use inside a blackout; else a dark silhouette.
//
// Layers: everything on B1 (behind the play). z order: the kicker 56-57, the beam 58, the drawing that becomes the player 65-68
// (tools/storylab.js --check finds it by that band), the dark 40-42 (under the drawings, over any B1 deco).
// Rules (memory: "animations tied to the level", "creatures as silhouettes", no pulses / flashes):
//   - deco only, trusted triggers: move 901, alpha 1007, rotate 1346, zoom 1913 (the viewer draws them all; tests/storyfx.js
//     checks the zero-press run is the same with and without them);
//   - fixed lines in the level, never a lock to the player's y: the drawing flies to a WORLD point (the portal, at the
//     player's height on the beat), so it lines up with the gameplay; the player's x speed is the level's (ctx.xAt);
//   - side view: everything moves in the screen's plane, no fake 3D;
//   - one drawing, one moment: nothing loops, nothing flashes; fades are 0.08-0.4 s.
// The judge's half: tools/storylab.js --check reads the level back through lib/vfx.js and measures, on each beat, how far
// the drawing is from the player (it must be on the player) and that it is gone a moment later.
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), SV = require("./svg2gd.js");
const T = FX.T, D = (id, x, y, o) => K.obj(id, x, y, o);
const r3 = v => String(Math.round(v * 1000) / 1000);
const mv = (x, g, dx, dy, secs, ease = 0) => K.trig(901, x, { 51: String(g), 28: r3(dx), 29: r3(dy), 10: r3(secs), 30: String(ease), 85: "2" });
const doc = {}, SF = {};

// ---- drawing: a sprite = parts in local units (x right, y up, around 0,0), placed at (x, y) turned by rot degrees
// part: {k: "box" | "disk" | "tri" | "glow", x, y, w, h, rot, ch, pts (tri: [[x,y]x3]), z, zo}
function sprite(parts, x, y, o = {}) {
  const out = [], a = (o.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const P = (px, py) => [x + px * ca - py * sa, y + px * sa + py * ca];
  // o.rim: a light edge behind every part (the same part grown by o.rimW units), so a dark silhouette reads on a dark sky
  if (o.rim != null && !o.isRim) {
    const w = o.rimW ?? 2.5, grown = parts.filter(p => p.k !== "glow").map(p => {
      if (p.k !== "tri") return Object.assign({}, p, { w: p.w + 2 * w, h: p.h != null ? p.h + 2 * w : undefined, ch: o.rim, zo: (p.zo || 0) - 5 });
      const cx = (p.pts[0][0] + p.pts[1][0] + p.pts[2][0]) / 3, cy = (p.pts[0][1] + p.pts[1][1] + p.pts[2][1]) / 3;
      return Object.assign({}, p, { ch: o.rim, zo: (p.zo || 0) - 5, pts: p.pts.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1; return [cx + (x - cx) * (d + 2 * w) / d, cy + (y - cy) * (d + 2 * w) / d]; }) });
    });
    out.push(...sprite(grown, x, y, Object.assign({}, o, { isRim: true })));
  }
  for (const p of parts) {
    const groups = (o.groups || []).concat(p.groups || []), z = p.z || o.z || "B1", zo = (o.zo || 0) + (p.zo || 0), ch = p.ch ?? o.ch;
    if (p.k === "tri") {
      const pts = p.pts.map(([px, py]) => P(px, py));
      for (const t of SV.triToRight(pts.map(([px, py]) => [px, -py]), null, 1, 0.6))
        out.push(D(693, t.x, -t.y, { ch, z, zo, sx: t.w / 30, sy: t.h / 30, rot: ((t.rot % 360) + 360) % 360, flipX: !!t.fx, groups }));
      continue;
    }
    // p.rot and o.rot turn anticlockwise (maths, y up); GD's key 6 turns clockwise
    const [cx, cy] = P(p.x || 0, p.y || 0), rot = ((-(p.rot || 0) - (o.rot || 0)) % 360 + 360) % 360;
    if (p.k === "box") out.push(D(211, cx, cy, { ch, z, zo, sx: p.w / 30, sy: p.h / 30, rot, groups }));
    else if (p.k === "disk") out.push(D(497, cx, cy, { ch, z, zo, sx: p.w / 30 * 0.5, sy: (p.h || p.w) / 30 * 0.5, rot, groups }));
    else if (p.k === "glow") out.push(D(1764, cx, cy, { ch, z, zo, s: p.s || 1, groups }));
  }
  return out;
}

// colours: silhouettes in the level's deep hue; lit drawings (inside a blackout) in its near-white light
function inks(c, dark) {
  if (dark) return { body: c.channel(c.pal.light), shade: c.channel(c.pal.soft), lamp: c.channel(c.pal.warm, { blend: true }), rim: null };
  return { body: c.channel([12, 10, 16]), shade: c.channel(c.pal.deep), lamp: c.channel(c.pal.accent, { blend: true }), rim: c.channel(c.pal.soft, { opacity: 0.85 }) };
}
// the zero point of a moment: the player on the beat
const at = (c, o) => ({ xp: c.xAt(o.t), yp: o.y ?? c.yAt(o.t), v: (c.xAt(o.t) - c.xAt(o.t - 0.5)) / 0.5 });

// ---------------------------------------------------------------- blackout
doc.blackout = "the screen goes dark over `lead` s up to the beat, holds `hold` s, then lifts fast (the reveal); gameplay and the player stay drawn: {t, lead 0.8, hold 0.25, dim 0.94, lift 0.3}";
SF.blackout = (c, o) => {
  const lead = o.lead ?? 0.8, hold = o.hold ?? 0.25, lift = o.lift ?? 0.3, t0 = o.t - lead - 0.05, t1 = o.t + hold + lift + 0.1;
  const g = c.hideAtStart(c.group()), ch = c.channel([0, 0, 0]), x0 = c.xAt(t0);
  // one big black square on B1 at the top of its order: covers the sky and everything behind the play; the camera's x
  // carries it (lock to camera x), it is tall enough for any camera height in a section
  const out = [D(211, x0 + 60, 120, { ch, z: "B1", zo: 40, sx: 34, sy: 26, groups: [g] })];
  out.push(T.lockCamera(x0, g, t1 - t0 + 0.2, { y: false }), T.alpha(c.xAt(t0 + 0.05), g, o.dim ?? 0.94, lead), T.alpha(c.xAt(o.t + hold), g, 0, lift));
  return out;
};

// ---------------------------------------------------------------- sceneCut
// Evgeni 2026-11-29: "for transitions in the 3d if it feels too akward (or in general i guess), we can shutdown completely the
// screen and move what we need where we need for the new scene, just keeping what we need, and 'start' over after the
// previous scene is gone". Unlike the blackout (gameplay stays drawn), here EVERYTHING goes dark, the player too: a black
// screen on T4 over all, locked to the camera; while it is full the old scene's groups go (alpha 0), the new one's come
// (alpha 1), the zoom and the background are set, the player is hidden from the fade and shown again as it lifts.
// Its rule (sceneCutCheck): nothing to play while it is dark -- no hazard, block, orb or pad in its x range, so no input is
// ever asked blind.
doc.sceneCut = "the whole screen shuts down: black over everything, the player hidden; while dark the old scene's groups go, the new scene's come, zoom / background set; then it lifts on the new scene: {t (full dark), fade 0.25, hold 0.35, lift 0.35, out: [groups], in: [groups], zoom, bg: rgb, keepPlayer}";
SF.sceneCut = (c, o) => {
  const fade = o.fade ?? 0.25, hold = o.hold ?? 0.35, lift = o.lift ?? 0.35, tA = o.t - fade, tB = o.t + hold;
  const g = c.hideAtStart(c.group()), ch = c.channel(o.rgb || [0, 0, 0]), x0 = c.xAt(tA - 0.05);
  const out = [D(211, x0 + 60, 120, { ch, z: "T4", zo: 90, sx: 50, sy: 40, groups: [g] })];
  out.push(T.lockCamera(x0, g, tB + lift - tA + 0.3), T.alpha(c.xAt(tA), g, 1, fade), T.alpha(c.xAt(tB), g, 0, lift));
  const xm = c.xAt(o.t);                                 // the swap, in the full dark
  for (const q of o.out || []) out.push(T.alpha(xm, q, 0, 0));
  for (const q of o.in || []) out.push(T.alpha(xm, q, 1, 0));
  if (o.zoom) out.push(T.zoomE(xm, o.zoom, 0));
  if (o.bg) out.push(T.colour(xm, 1000, o.bg, 0));
  if (!o.keepPlayer) out.push(T.hidePlayer(c.xAt(tA + fade * 0.6)), T.showPlayer(c.xAt(tB)));
  return out;
};
// the play inside a scene cut's dark: level objects (sim kinds) whose x lies in it -> notes (empty = fine)
SF.sceneCutCheck = (objects, xOfT, o, kindOf) => {
  const fade = o.fade ?? 0.25, hold = o.hold ?? 0.35, a = xOfT(o.t - fade), b = xOfT(o.t + hold);
  const bad = objects.filter(q => q.x >= a && q.x <= b && ["hazard", "solid", "orb", "pad", "slope"].includes(kindOf(q.id)));
  return bad.length ? [`sceneCut at ${o.t} s: ${bad.length} gameplay object(s) in the dark (first id ${bad[0].id} at x ${Math.round(bad[0].x)})`] : [];
};

// ---------------------------------------------------------------- curtain
doc.curtain = "two soft panels in the level's deep hue slide in from the top and the bottom before the beat and part on it, fading as they go, revealing the next part (never a hard black, never a snap): {t, lead 0.8, gap 130 (units left open around the player), open 0.7, dim 0.8}";
// Evgeni 2026-11-29 on clip C: "a bit too jumpy when it gets back to the game ... there is flash of black screen which is a bit
// destroying it". So: the panels are the level's deep hue at `dim`, they leave a wide gap, they ride the camera in x AND y
// (the mode portal moves the camera; the panels move with the screen, not against it), and they part with a sine ease while
// they fade -- the dark never changes faster than tests/storyfx.js allows (no frame-to-frame flash).
SF.curtain = (c, o) => {
  const { yp } = at(c, o), lead = o.lead ?? 0.8, open = o.open ?? 0.7, gap = o.gap ?? 130, dim = o.dim ?? 0.8, t0 = o.t - lead - 0.05;
  const lock = c.group(), top = c.hideAtStart(c.group()), bot = c.hideAtStart(c.group()), ch = c.channel(o.rgb || c.pal.deep), chE = c.channel(c.pal.soft, { opacity: 0.5 });
  const x0 = c.xAt(t0), H = 420, travel = 260, out = [];
  // closed: the top panel's lower edge at yp + gap/2, the bottom's upper edge at yp - gap/2; they start `travel` away
  out.push(D(211, x0 + 60, yp + gap / 2 + H / 2 + travel, { ch, z: "B1", zo: 41, sx: 34, sy: H / 30, groups: [lock, top] }),
    D(211, x0 + 60, yp + gap / 2 + travel + 1, { ch: chE, z: "B1", zo: 42, sx: 34, sy: 0.08, groups: [lock, top] }),
    D(211, x0 + 60, yp - gap / 2 - H / 2 - travel, { ch, z: "B1", zo: 41, sx: 34, sy: H / 30, groups: [lock, bot] }),
    D(211, x0 + 60, yp - gap / 2 - travel - 1, { ch: chE, z: "B1", zo: 42, sx: 34, sy: 0.08, groups: [lock, bot] }));
  out.push(T.lockCamera(x0, lock, lead + open + 0.6), T.alpha(x0, top, dim, lead * 0.8), T.alpha(x0, bot, dim, lead * 0.8),
    mv(x0, top, 0, -travel, lead, FX.E.settle), mv(x0, bot, 0, travel, lead, FX.E.settle),
    mv(c.xAt(o.t), top, 0, travel + 40, open, FX.E.settle), mv(c.xAt(o.t), bot, 0, -travel - 40, open, FX.E.settle),
    T.alpha(c.xAt(o.t), top, 0, open * 0.85), T.alpha(c.xAt(o.t), bot, 0, open * 0.85));
  return out;
};

// ---------------------------------------------------------------- hand-offs: drawings
const PLANE = ink => [   // nose right, ~84 units long, centre at the fuselage middle
  { k: "box", x: -4, y: 0, w: 64, h: 14, ch: ink.body },
  { k: "disk", x: 28, y: 0, w: 18, h: 14, ch: ink.body },
  { k: "tri", pts: [[-30, 6], [-42, 6], [-40, 28]], ch: ink.body },                  // tail fin
  { k: "tri", pts: [[-30, -2], [-42, -2], [-44, -12]], ch: ink.shade },              // tail plane
  { k: "tri", pts: [[10, 0], [-14, 0], [-22, -26]], ch: ink.shade, zo: 1 },          // near wing, swept back and down (seen a bit from above)
  { k: "tri", pts: [[6, 3], [-10, 3], [-14, 16]], ch: ink.shade, zo: -1 },           // far wing
  { k: "box", x: 18, y: 3, w: 12, h: 4, ch: ink.shade, zo: 1 },                      // cockpit glass
  { k: "glow", x: -40, y: 28, s: 0.5, ch: ink.lamp, zo: 2 }, { k: "glow", x: -22, y: -26, s: 0.5, ch: ink.lamp, zo: 2 },
];
const DART = ink => [   // a paper dart, nose right, ~76 units
  { k: "tri", pts: [[40, 0], [-36, 0], [-36, 18]], ch: ink.body },
  { k: "tri", pts: [[40, 0], [-36, 0], [-28, -15]], ch: ink.shade },
  { k: "glow", x: -32, y: 3, s: 0.5, ch: ink.lamp, zo: 2 },
];
const SAUCER = ink => [
  { k: "disk", x: 0, y: 0, w: 92, h: 22, ch: ink.body },
  { k: "disk", x: 0, y: 11, w: 40, h: 26, ch: ink.shade, zo: -1 },
  { k: "glow", x: -28, y: -2, s: 0.5, ch: ink.lamp, zo: 2 }, { k: "glow", x: 0, y: -5, s: 0.5, ch: ink.lamp, zo: 2 }, { k: "glow", x: 28, y: -2, s: 0.5, ch: ink.lamp, zo: 2 },
];
const BALL = ink => [{ k: "disk", x: 0, y: 0, w: 28, ch: ink.body }, { k: "box", x: 0, y: 0, w: 26, h: 5, ch: ink.shade, zo: 1 }, { k: "box", x: 0, y: 0, w: 5, h: 26, ch: ink.shade, zo: 1 }];
const CRATE = ink => [{ k: "box", x: 0, y: 0, w: 32, h: 32, ch: ink.body }, { k: "box", x: 0, y: 0, w: 40, h: 4, rot: 45, ch: ink.shade, zo: 1 }, { k: "box", x: 0, y: 0, w: 40, h: 4, rot: -45, ch: ink.shade, zo: 1 },
  { k: "box", x: 0, y: 14, w: 32, h: 4, ch: ink.shade, zo: 1 }, { k: "box", x: 0, y: -14, w: 32, h: 4, ch: ink.shade, zo: 1 }];

// a drawing that flies along legs to meet the player on the beat. legs: [{dt, dx, dy, ease}] in screen terms relative to the
// player: the drawing starts at (sx, sy) from where the player will be on the beat, each leg moves it, the last leg ends at 0,0.
// The x moves are linear in WORLD units, so a drawing that keeps its screen place moves with the player exactly.
function flyIn(c, o, draw, { sx, sy, legs, rot0 = 0, rots = [], z = "B1", zo = 66, fadeIn = 0.25, rim = null }) {
  const { xp, yp } = at(c, o), dur = legs.reduce((s, l) => s + l.dt, 0), t0 = o.t - dur, x0 = c.xAt(t0);
  const gx = c.group(), gy = c.group(), centre = c.group(), all = c.hideAtStart(c.group()), out = [];
  // where it starts in the world: its screen offset at the beat, minus how far the screen moves before the beat
  const wx = xp + sx - (xp - x0), wy = yp + sy;
  out.push(...sprite(draw, wx, wy, { rot: rot0, groups: [gx, gy, all], z, zo, rim }));
  out.push(D(211, wx, wy, { ch: 0, z, zo, s: 0.05, groups: [gx, gy, all, centre], props: { 135: "1" } }));   // the turn centre (hidden)
  out.push(T.alpha(x0, all, 1, fadeIn));
  let t = t0, rx = sx, ry = sy;
  for (const l of legs) {
    const xa = c.xAt(t), xb = c.xAt(t + l.dt), tx = (l.dx ?? -rx), ty = (l.dy ?? -ry);
    out.push(mv(xa, gx, (xb - xa) + tx, 0, l.dt, 0), mv(xa, gy, 0, ty, l.dt, l.ease ?? FX.E.sineOut));
    rx += tx; ry += ty; t += l.dt;
  }
  let tr = t0; for (const r of rots) { out.push(T.rotate(c.xAt(tr), all, r.deg, r.dt, { centre, ease: FX.E.settle })); tr += r.dt; }
  out.push(T.alpha(c.xAt(o.t), all, 0, o.fade ?? 0.1));   // on the beat it is the player now
  return { out, start: { x: wx, y: wy }, groups: [gx, gy] };
}

const HANDOFF = {
  ship: (c, o, ink) => flyIn(c, o, PLANE(ink), { rim: ink.rim, sx: -230, sy: 210, rot0: -16, rots: [{ deg: -16, dt: 1.1 }],
    legs: [{ dt: 0.7, dx: 140, dy: -150, ease: FX.E.settle }, { dt: 0.5, ease: FX.E.sineOut }] }),
  wave: (c, o, ink) => flyIn(c, o, DART(ink), { rim: ink.rim, sx: -200, sy: 200, rot0: -30,
    legs: [{ dt: 0.35, dx: 70, dy: -110, ease: 0 }, { dt: 0.3, dx: 60, dy: 60, ease: 0 }, { dt: 0.35, ease: 0 }],
    rots: [{ deg: -60, dt: 0.35 }, { deg: 60, dt: 0.3 }] }),
  ufo: (c, o, ink) => {
    const f = flyIn(c, o, SAUCER(ink), { rim: ink.rim, sx: 0, sy: 260, legs: [{ dt: 1.0, ease: FX.E.settle }] });
    // the beam: a soft cone under the saucer, coming on halfway down, gone with it
    const { xp, yp } = at(c, o), x0 = c.xAt(o.t - 1.0), gb = c.hideAtStart(c.group()), chB = c.channel(c.pal.light, { opacity: 0.25, blend: true });
    const bx = xp - (xp - x0), by = yp + 260;
    f.out.push(...sprite([{ k: "tri", pts: [[0, -6], [-34, -120], [34, -120]], ch: chB }], bx, by, { groups: [gb], z: "B1", zo: 58 }));
    f.out.push(mv(x0, gb, xp - x0, -260 + 30, 1.0, 0), T.alpha(c.xAt(o.t - 0.6), gb, 1, 0.3), T.alpha(c.xAt(o.t - 0.1), gb, 0, 0.35));
    return f;
  },
  cube: (c, o, ink) => flyIn(c, o, CRATE(ink), { rim: ink.rim, sx: 0, sy: 300, rot0: 30, rots: [{ deg: 30, dt: 0.6 }], legs: [{ dt: 0.6, ease: 2 }] }),
  ball: (c, o, ink) => {
    // a figure stands BEHIND the player's run and kicks the ball forward, the way the level goes; the ball overtakes in an arc
    // and lands on the player on the beat (Evgeni 2026-11-29 on clip B: "nicer if the kick is from behind, it would look it
    // continues the flow"). Rule for every hand-off: it travels WITH the run (from behind or above), never back against it.
    const { xp, yp } = at(c, o), dur = o.dur ?? 0.6, tk = o.t - dur, out = [];
    // the kicker stands `behind` units behind where the player is at the kick, so it is on screen; the player passes it
    const xk = c.xAt(tk) - (o.behind ?? 40), fig = c.hideAtStart(c.group()), leg = c.group(), hip = c.group(), ground = yp - 15;
    const P = [{ k: "disk", x: 0, y: 66, w: 16, ch: ink.body }, { k: "box", x: 0, y: 46, w: 7, h: 26, ch: ink.body },      // head, body (facing right)
      { k: "box", x: -3, y: 18, w: 6, h: 32, rot: 8, ch: ink.body },                                                        // standing leg
      { k: "box", x: 6, y: 48, w: 5, h: 22, rot: -50, ch: ink.body }, { k: "box", x: -6, y: 48, w: 5, h: 20, rot: 30, ch: ink.body }];   // arms
    out.push(...sprite(P, xk, ground, { groups: [fig], z: "B1", zo: 56, rim: ink.rim }));
    // the kicking leg, hinged at the hip (its own group), drawn swung back (left), swings forward (right) on the kick
    out.push(...sprite([{ k: "box", x: 0, y: -16, w: 6, h: 32, ch: ink.body }], xk - 4, ground + 34, { rot: -35, groups: [fig, leg], z: "B1", zo: 57, rim: ink.rim }));
    out.push(D(211, xk - 4, ground + 34, { ch: 0, z: "B1", zo: 57, s: 0.05, groups: [fig, leg, hip], props: { 135: "1" } }));
    const xs = c.xAt(tk - 0.9);
    out.push(T.alpha(xs, fig, 1, 0.3), T.rotate(c.xAt(tk - 0.12), leg, -70, 0.12, { centre: hip, ease: 2 }), T.rotate(c.xAt(tk + 0.25), leg, 35, 0.4, { centre: hip, ease: FX.E.settle }),
      T.alpha(c.xAt(o.t + 0.4), fig, 0, 0.5));
    // the ball: from the foot (right of the figure, on the ground) forward, up and over, onto the player
    const gb = c.hideAtStart(c.group()), gx = c.group(), gy = c.group(), bc = c.group(), bx = xk + 18, by = ground + 14, H = o.arc ?? 110;
    out.push(...sprite(BALL(ink), bx, by, { groups: [gb, gx, gy], z: "B1", zo: 66, rim: ink.rim }), D(211, bx, by, { ch: 0, z: "B1", zo: 66, s: 0.05, groups: [gb, gx, gy, bc], props: { 135: "1" } }));
    const x0 = c.xAt(tk), dy = yp - by;
    out.push(T.alpha(xs, gb, 1, 0.3), mv(x0, gx, xp - bx, 0, dur, 0), mv(x0, gy, 0, H + Math.max(0, dy), dur / 2, FX.E.sineOut), mv(c.xAt(tk + dur / 2), gy, 0, -H - Math.max(0, dy) + dy, dur / 2, 14),
      T.rotate(x0, gb, 540, dur, { centre: bc }), T.alpha(c.xAt(o.t), gb, 0, 0.1));
    return { out, start: { x: bx, y: by }, groups: [gx, gy] };
  },
};
doc.handoff = "a drawing of the next mode's world meets the player at the portal on the beat and is gone (the player is it now): {t, to: ship | ball | ufo | wave | cube, y, dark (lit, for a blackout), fade}";
SF.handoff = (c, o) => {
  const f = HANDOFF[o.to]; if (!f) { SF.handoff.missing = (SF.handoff.missing || []).concat(o.to); return []; }
  return f(c, o, inks(c, !!o.dark)).out;
};
SF.handoff.modes = Object.keys(HANDOFF);
// the blackout story: dark, the drawing comes in lit, connects, the light comes back (his airplane example)
doc.darkHandoff = "blackout + handoff with the drawing lit: the screen goes black, the plane (ball, saucer, ...) flies in and connects with the player on the beat, the light comes back: {t, to, y}";
SF.darkHandoff = (c, o) => { const h = SF.handoff(c, Object.assign({}, o, { dark: true })); return h.length ? SF.blackout(c, Object.assign({ lead: 1.0, hold: 0.15 }, o)).concat(h) : []; };

module.exports = Object.assign({ doc, sprite, HANDOFF }, SF);
if (require.main === module) for (const [k, v] of Object.entries(doc)) console.log(`${k.padEnd(12)} ${v}`);
