// node tests/gd_rules_mains.js -- rules read off the main levels played in real GD (2026-12-24), each on a small level of its own, so they
// hold where the player's level files are not at hand (tests/gdruns.js has the real runs): PHYSICS.md "What the main levels played in GD showed"
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js");
const o = (id, x, y, p, f) => Object.assign({ id, x, y, rot: 0, flipX: false, flipY: false, props: p || {} }, f);
const end = o(1, 3300, 615), run = (objs, ev = [], hdr = {}) => { const r = GD.run(GD.makeWorld(objs, hdr), ev); return { path: r.path, dead: r.dead, x: r.path[r.path.length - 1].x, why: r.why }; };
const near = (a, b, e, m) => assert(Math.abs(a - b) <= e, `${m}: ${a}, wanted ${b}`);

{ // spawn remap (1268 key 442): the moves written for group 100 move group 494 when they are spawned with "100.494"
  const lev = remap => { const objs = [o(1268, 100, 300, Object.assign({ 51: "7" }, remap ? { 442: "100.494" } : {})),
    o(901, 0, 300, { 57: "7", 62: "1", 87: "1", 51: "100", 28: "0", 29: "300", 10: "0" }), o(8, 700, 15, { 57: "494" }), o(8, 900, 315, { 57: "100" }), end]; return run(objs); };
  const plain = lev(false), swapped = lev(true);
  assert(plain.dead && plain.x < 720, "without the remap the spike of group 494 stays in the way");
  assert(!swapped.dead, "with it the spike is lifted away, and group 100 stays up: " + swapped.why); }

{ // the H block (1859): a head stops where the BOX meets the underside, not where the small kill box does
  const roof = []; for (let x = 105; x < 600; x += 30) roof.push(o(1, x, 75), o(1859, x, 60, { 128: "1", 129: "1" }));
  const r = run([...roof, end], [{ tick: 50, type: "press" }, { tick: 60, type: "release" }], "kA4,0");
  assert(!r.dead || r.x > 600, "it lives under the ceiling: " + r.why);
  const top = Math.max(...r.path.filter(s => s.x < 560).map(s => s.y));
  near(top, 45, 0.01, "the cube's middle stops 15 under the ceiling (bottom 60)"); }

{ // spike slopes (363 ...): the slope skins made of spikes kill where a plain slope carries the player
  const hill = id => run([o(id, 315, 15), end]);
  assert(!hill(1338).dead || hill(1338).x > 330, "a plain slope is ridden");
  const k = hill(363); assert(k.dead && k.why === "spike slope" && k.x < 345, "a spike slope kills: " + k.why); }

{ // the upside-down swing rides a falling ceiling slope 15 / cos(angle) under its line with vy 0 (Dash, ticks 5165-5188)
  const X = 1215, objs = [o(1933, 300, 30)];
  for (let x = 315; x < X; x += 30) objs.push(o(1, x, 225));
  for (let i = 0; i < 3; i++) objs.push(o(1338, X + 30 * i, 195 - 30 * i, {}, { flipY: true }));
  for (let x = X + 90; x < 3000; x += 30) objs.push(o(1, x, 135));
  objs.push(end);
  const p = run(objs, [{ tick: 300, type: "press" }, { tick: 310, type: "release" }]).path;
  const on = p.filter(s => s.mode === "swing" && s.grav === -1 && s.x > X + 5 && s.x < X + 60);
  assert(on.length > 20, "the swing is on the slope upside down: " + on.length);
  for (const s of on) near(s.y, 210 - (s.x - X + 15) - 15 / Math.cos(Math.PI / 4), 0.05, "under the line at x " + s.x.toFixed(1)); }

{ // a thin line stood on end (468) at a rising slope's foot is not landed on, the run goes as without it; one in the open is (Geometrical
  // Dominator, ticks 14916 and 13000); from x 348 on the UFO's feet are 16 and more under the foot, too deep for the slope to take it (UFOCUT; GD kills it at 16.6, snow 8165)
  const lev = (post, X) => { const objs = [o(12, 30, 15), o(111, 60, 15)];
    for (let i = 0; i < 3; i++) objs.push(o(1338, X + 15 + 30 * i, 75 + 30 * i));
    if (post) objs.push(o(468, X, 45, {}, { rot: 90 }));
    return run([...objs, end], [60, 90, 115]).path.map(s => s.y.toFixed(3)).join(); };
  for (let X = 328; X < 348; X += 4) assert.equal(lev(true, X), lev(false, X), "the post at the slope's foot changes nothing, foot at x " + X); }
{ // a mini UFO 12 under the foot of a rising 2:1 slope is not caught by it, a full-size one is; the mini one a little under the foot still is
  // (Hexagon Force in GD, 2026-12-27, ticks 11541-11544)
  const go = (mini, under) => { const h = mini ? 9 : 15, w = GD.makeWorld([o(1339, 330, 90), end], "kA2,3" + (mini ? ",kA3,1" : "")), s = GD.startState(w);
    assert(s.mode === "ufo" && !!s.mini === mini, "it starts as asked"); Object.assign(s, { x: 299 - h, y: 75 - under + h, vy: -3, onGround: false });
    for (let i = 0; i < 4; i++) GD.step(w, s, { press: false, held: false }); return s.vy === 0 || s.y > 75 - under + h; };
  assert(!go(true, 12), "mini, 12 under the foot: it falls past"); assert(go(true, 6), "mini, 6 under: lifted"); assert(go(false, 12) && go(false, 6), "full size: lifted at both"); }
{ // the flat underside of a floor slope is a ceiling for an upside-down player (Theory of Everything 2, tick 9343)
  const objs = [o(11, 75, 45)];
  for (let x = 45; x < 600; x += 30) objs.push(o(1, x, 225));
  for (let x = 615; x < 735; x += 30) objs.push(o(1338, x, 225)); for (let x = 735; x < 1500; x += 30) objs.push(o(1, x, 225)); objs.push(end);
  const on = run(objs).path.filter(s => s.x > 600 && s.x < 720);
  assert(on.length > 10); for (const s of on) near(s.y, 195, 0.01, "held under the slope's flat side at x " + s.x.toFixed(1)); }

{ // a press inside a toggle orb is spent there in a level with kA40 off where the orb under it is a DASH orb (Dash, tick 10001); with kA40 on that is taken too.
  // Any other orb on the spot is taken in every case (Forest #2 86517581, 9130: a yellow one; GDLM_TOGGLEALL. This test had a yellow orb stand in for Dash's before)
  const lev = (id, tog, hdr, held) => run([o(id, 300, 75), ...(tog ? [o(1594, 300, 75, { 51: "9" })] : []), end], [{ tick: 150, type: "press" }, { tick: 155, type: "release" }, { tick: held ? 185 : 215, type: "press" }, { tick: 220, type: "release" }], hdr);
  const top = r => Math.max(...r.path.filter(s => s.x < 420).map(s => s.y)), dashed = r => r.path.some(s => /dash/i.test(s.act || ""));
  assert(dashed(lev(1704, false)), "without it the dash orb is taken"); const d = lev(1704, true); assert(!dashed(d), "with it the dash orb gets nothing"); near(top(d), 78.85, 0.05, "the cube only has its own jump");
  assert(dashed(lev(1704, true, "kA40,1")), "kA40 on: the dash orb too");
  assert(top(lev(36, false)) > 120, "the yellow orb throws the cube up"); assert(top(lev(36, true)) > 120, "under a toggle orb too");
  assert(top(lev(36, true, "kA40,1")) > 120, "kA40 on: the yellow orb too"); assert(top(lev(36, true, "", true)) > 120, "a held button: the yellow orb too"); }
{ // player 2 of a dual starts at player 1's whole speed turned round (Hexagon Force 12687, Blast Processing 11819, Deadlocked 17095)
  const w = GD.makeWorld([o(286, 330, 45), end], {}), p = GD.run(w, [{ tick: 190, type: "press" }, { tick: 195, type: "release" }]).path;
  const i = p.findIndex(s => s.p2); assert(i > 0 && Math.abs(p[i].vy) > 1, "the dual starts in the jump");
  const step = p[i].vy - p[i - 1].vy; near(p[i].p2.vy, -p[i].vy, 2 * Math.abs(step) + 0.01, "player 2's speed is player 1's turned round"); }

{ // an upside-down cube falling away from a higher ceiling in front of a ceiling slope's tip is put 15 / cos(angle) under the slope's line drawn on past the tip,
  // its speed kept (Fingerdash, tick 19637)
  const X = 1215, objs = [o(11, 75, 45)];
  for (let x = 45; x < X - 30; x += 30) objs.push(o(1, x, 285));
  for (let i = 0; i < 3; i++) objs.push(o(1338, X + 30 * i, 195 - 30 * i, {}, { flipY: true }));
  objs.push(end);
  const flat = run(objs).path, t = flat.findIndex(s => s.x > X - 66);
  assert(flat[t].grav === -1 && flat[t].grounded, "the cube runs along the ceiling");
  const p = run(objs, [{ tick: t, type: "press" }, { tick: t + 5, type: "release" }]).path;
  const on = p.filter((s, i) => s.x > X - 30 && s.x < X - 22 && i && p[i - 1].y < 210 && s.vy < -5);
  assert(on.length >= 1, "it is in front of the tip while it falls away: " + on.length);
  for (const s of on) assert(s.y <= 210 - (s.x - X + 15) - 15 / Math.cos(Math.PI / 4) + 0.01, "under the line at x " + s.x.toFixed(1) + ": " + s.y); }
{ // two balls of a dual bounce off each other: the one in the air comes within 23 (mini) / 35 of the one on a surface with the same gravity, is
  // turned round and leaves at speed 2 (Hexagon Force, ticks 12791 and 12868)
  const w = GD.makeWorld([o(47, 90, 45), o(286, 330, 45), end], {}), p = GD.run(w, [{ tick: 330, type: "press" }, { tick: 332, type: "release" }]).path;
  const i = p.findIndex((s, k) => k > 332 && s.p2 && Math.abs(s.vy) === 2 && Math.abs(p[k - 1].vy) > 2 || k > 332 && s.p2 && Math.abs(s.p2.vy) === 2 && p[k - 1].p2 && Math.abs(p[k - 1].p2.vy) > 2);
  assert(i > 0, "the two balls bounce"); const gap = Math.abs(p[i].y - p[i].p2.y), before = Math.abs(p[i - 1].y - p[i - 1].p2.y);
  assert(gap < 35 && before >= 35, `at the first tick closer than 35: ${before.toFixed(1)} then ${gap.toFixed(1)}`);
  assert(p[i].grav !== p[i].p2.grav, "only the one in the air is turned"); }
{ // an upside-down ball sliding down a ceiling slope is not caught by the block that carries on from the slope's low end: it leaves as if the
  // block were not there (Hexagon Force's dual balls, block 662: its twin on the floor below leaves at the full launch)
  const lev = carry => { const X = 1215, objs = [o(47, 60, 45), o(11, 150, 45)];
    for (let x = 45; x < X - 15; x += 30) objs.push(o(1, x, 225));
    for (let i = 0; i < 3; i++) objs.push(o(1338, X + 30 * i, 195 - 30 * i, {}, { flipY: true }));
    if (carry) objs.push(o(1, X + 90, 135));
    return run([...objs, end]).path.filter(s => s.x > X && s.x < X + 135); };
  const a = lev(true), b = lev(false);
  assert(a.some(s => s.mode === "ball" && s.grav === -1 && s.vy < -5), "the ball leaves the slope at speed");
  assert.equal(a.map(s => s.y).join(), b.map(s => s.y).join(), "the block at the low end changes nothing"); }
{ // a cube that falls through the line of a falling slope lands on the slope, not on the last bit of the thin line that ends at its top (Hexagon Force, tick 5890)
  const at = X => { const p = run([o(35, 150, 2), o(468, X - 15, 59.2), o(1339, X + 30, 45, {}, { flipX: true }), end]).path, i = p.findIndex((s, k) => k && s.x > X - 20 && p[k - 1].vy < -5 && s.vy > -4); return [p[i], p[i + 6]]; };
  const [a, later] = at(285); near(a.y, 74.52, 0.01, "it lands on the slope"); near(later.y, 70.62, 0.01, "and slides down it");
  near(at(288)[1].y, 74.95, 0.01, "further from the end it lands on the line and walks along it"); }
{ // an upside-down cube back on a flat ceiling whose fall crossed the line of the ceiling slope ahead jumps with a quarter of the slope's launch (Hexagon Force, second player,
  // tick 7742)
  const jump = X => { const objs = [o(11, 75, 45)]; for (let x = 45; x < X - 15; x += 30) objs.push(o(1, x, 225));
    const p = run([...objs, o(1, X - 15, 225), o(1339, X + 30, 195, {}, { flipY: true }), end], [{ tick: 200, type: "press" }]).path;
    return p.find((s, k) => k && s.x > 390 && s.grav === -1 && s.vy < -9 && p[k - 1].vy >= 0).vy; };
  near(jump(402), -11.18, 0.01, "short of the line a plain jump"); near(jump(399), -11.58, 0.01, "over it a quarter of the launch on top"); }
{ // a cube that comes down past the top of a rising slope a falling one starts from is held once it is over a unit deep, at the top, and stands on the rising slope
  // (Hexagon Force, ticks 16817-16819)
  const p = run([o(35, 236, 2), o(1339, 330, 75), o(1339, 390, 75, {}, { flipX: true }), end]).path, i = p.findIndex((s, k) => k && s.x > 340 && p[k - 1].vy < -5 && s.vy > -4);
  near(p[i].y, 105, 0.01, "held at the top"); assert(p[i - 1].y < 105 && p[i - 1].y > 104, "the tick before it was in the slope, less than a unit deep, and still fell"); assert(p[i].onSlope && p[i].slopeRise === 0.5, "it stands on the rising side"); }
{ // a ship's box turns towards its flight, 0.0375 of the difference a tick, not at once (Geometrical Dominator 13903, ladder 27929950 at 3167, 3618, 4037)
  const p = run([o(13, 150, 45), end], [{ tick: 200, type: "press" }]).path, at = p.findIndex((s, i) => i > 200 && s.mode === "ship" && s.vy > 4);
  const flight = s => -Math.atan2(s.vy * 0.225, 1.2982) * 180 / Math.PI;
  for (let i = at; i < at + 20; i++) near((p[i].rot - p[i - 1].rot) / (flight(p[i]) - p[i - 1].rot), 0.0375, 0.002, "the share it turns in a tick"); }
{ // a wave's square turns towards its flight too, 0.0625 of the difference a tick (ladder plays in GD, 2026-12-25)
  const p = run([o(660, 150, 45), end], [{ tick: 200, type: "press" }]).path, at = p.findIndex((s, i) => i > 200 && s.mode === "wave" && s.vy > 0) + 1;
  for (let i = at; i < at + 20; i++) near((p[i].rot - p[i - 1].rot) / (-45 - p[i - 1].rot), 0.0625, 0.001, "the share it turns in a tick"); }
{ // a wave takes a dash orb on a press inside it, never on a button already held; the hold still counts for the next mode (Crystal #4 36301959, tick 9195)
  const objs = [o(660, 150, 45), o(1704, 600, 195), end];
  const dashed = ev => run(objs, ev).path.some(s => s.dashing);
  const inOrb = run(objs, [{ tick: 318, type: "press" }]).path.findIndex(s => s.x > 595);
  const held = run(objs, [{ tick: 318, type: "press" }]).path;
  assert(held.some(s => Math.abs(s.x - 600) < 20 && Math.abs(s.y - 195) < 20), "the held wave flies through the orb");
  assert(!dashed([{ tick: 318, type: "press" }]), "held on: nothing happens");
  assert(dashed([{ tick: 318, type: "press" }, { tick: inOrb - 4, type: "release" }, { tick: inOrb, type: "press" }]), "pressed inside it: it dashes"); }
{ // a ship the same (Blissful Anguish 150410719, tick 3362)
  const objs = [o(13, 150, 45), o(1704, 600, 105), end];
  const go = ev => run(objs, ev).path, inOrb = s => Math.abs(s.x - 600) < 25 && Math.abs(s.y - 105) < 25;
  let flown = 0, fresh = 0;
  for (let t = 300; t < 420; t += 4) { const p = go([{ tick: t, type: "press" }]), i = p.findIndex(inOrb); if (i < t + 4) continue;
    flown++; assert(!p.some(s => s.dashing), "held on: nothing happens");
    if (go([{ tick: t, type: "press" }, { tick: i, type: "release" }, { tick: i + 2, type: "press" }]).some(s => s.dashing)) fresh++; }
  assert(flown > 3 && fresh === flown, "pressed inside it: it dashes"); }
{ // a block an AREA move (3006) raised does not lift a rising flyer onto its top, one a move trigger is raising does (500 Cigarettes 137706235, tick 6404);
  // the move trigger's is still on its way up there: one come to rest lifts no ship (GDLM_RISEREST, tests/gd_rules_ladder.js)
  const lifted = by => { const objs = [o(13, 150, 45)]; for (let x = 600; x < 900; x += 30) objs.push(o(40, x, 105, { 57: "5" }));
    objs.push(by === "move" ? o(901, 60, 300, { 51: "5", 28: "0", 29: "120", 10: "5", 30: "0" }) : o(3006, 60, 300, { 51: "5", 222: "5000", 223: "0", 241: "1", 237: "0", 239: "60", 538: "-1", 276: "1" }), end);
    let n = 0; for (let t = 300; t < 350; t += 2) { const p = run(objs, [{ tick: t, type: "press" }]).path;
      if (p.some((s, k) => k && s.mode === "ship" && s.x > 560 && s.x < 900 && s.vy > 0.5 && s.y - p[k - 1].y > s.vy * 0.225 + 0.5)) n++; } return n; };
  assert(lifted("move") > 0, "a moved one lifts it"); assert.equal(lifted("area"), 0, "an area-moved one does not"); }
{ // a spider takes a red orb at the ball's 1.34 (Golden Haze 151575889, tick 3729: 10.487)
  const p = run([o(1331, 150, 45), o(35, 300, 2), o(1333, 400, 75), end], [{ tick: 305, type: "press" }]).path;
  near(p.find(s => s.act === "red orb").vy, 10.487 - 0.13, 0.002, "its throw, a tick of gravity later"); }
{ // a mini cube's jump on the first tick of a rising 2:1 slope takes a quarter of the slope's launch on top, whole (Discolite 152803582, tick 3728: 9.723 at 4x)
  const objs = [o(101, 60, 45), o(1334, 100, 45), o(1339, 630, 15), end], jumps = [];
  for (let t = 200; t < 330; t += 3) { const p = run(objs, [{ tick: t, type: "press" }]).path, i = p.findIndex((s, k) => k && s.act === "jump" && p[k - 1].onSlope); if (i > 0) jumps.push(p[i].vy); }
  assert(jumps.some(v => Math.abs(v - 9.723) < 0.002), "4x: " + [...new Set(jumps)].join(" ")); }
{ // a held ship on a rising floor slope keeps its own speed, 2 at the first touch and 0.086 more a tick; let go it is 0 (Magic #2 29416734, ticks 8386-8434)
  const objs = [o(13, 150, 45)]; for (let i = 0; i < 4; i++) { objs.push(o(1338, 615 + 30 * i, 15 + 30 * i)); for (let y = 15; y < 15 + 30 * i; y += 30) objs.push(o(1, 615 + 30 * i, y)); }
  const on = ev => run([...objs, end], ev).path.filter(s => s.onSlope && s.x > 620 && s.x < 690);
  assert(on([]).length > 20 && on([]).every(s => s.vy === 0), "let go: 0");
  const at = run([...objs, end], []).path.findIndex(s => s.x > 640), h = on([{ tick: at, type: "press" }]).filter(s => s.vy > 0);
  near(h[0].vy, 2, 0.01, "2 when the button goes down"); assert(h.length > 10 && h.every((s, i) => !i || (s.vy > h[i - 1].vy && s.vy - h[i - 1].vy < 0.2)), "then its own, a little more each tick"); }
{ // the lone tip of a rising slope holds a falling cube once it is over a unit deep, on the tip's level (Force #2 68048356, tick 1713)
  const lone = X => run([o(35, 236, 2), o(1339, X, 75), end]).path;
  let caught = 0; for (let X = 300; X < 345; X += 3) { const p = lone(X), i = p.findIndex((s, k) => k && s.x > X + 30 && p[k - 1].y < 105 && p[k - 1].y > 100 && p[k - 1].vy < -4 && s.vy === 0); if (i > 0) { caught++; near(p[i].y, 105, 0.01, "on the tip's level"); } }
  assert(caught > 0, "it is caught past the tip"); }
{ // an upside-down cube that lands under a falling ceiling slope with the button down jumps the tick after, a quarter of the launch on top (Time #2 32614529, tick 3388)
  const objs = [o(11, 75, 45)]; for (let x = 45; x < 300; x += 30) objs.push(o(1, x, 225)); for (let i = 0; i < 4; i++) objs.push(o(1338, 315 + 30 * i, 195 - 30 * i, {}, { flipY: true }));
  const p = run([...objs, end], [{ tick: 175, type: "press" }]).path, j = p.findIndex((s, k) => k && p[k - 1].x > 300 && s.act === "jump");
  assert(j > 0 && p[j - 1].onSlope && p[j].vy < -11.18 - 0.3, "it jumps off the slope: " + (j > 0 ? p[j].vy : "no jump")); }
console.log("ok: the rules read off the main levels hold on small levels");
