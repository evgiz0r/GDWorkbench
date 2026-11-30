// node tools/story3d.js [--make]   -> specs/90_story3d.json (+ --make: tools/make.js -> levels/gdlm_90_cat_and_tv.gdlvl)
//
// GDLM 90, the 3D story level (Evgeni 2026-11-29, his design; DEPTH3D.md "The story level"):
//   1  two tables: on the first a cat pushes a cup off and chases us; cups, teacups and spoons in glasses are the hazards
//      (theme "kitchen", tools/depththeme.js); the cat pounces at the hand-over, the second table shakes and cups by the path
//      are knocked onto it;
//   2  (next) into a big TV: the ship plays on its screen -- clouds, the channel switches to a desert with planes coming at us,
//      the view moves on with the TV, a last hit we can't dodge, out as the ball;
//   3  (next) the ball on the room floor among shoes, socks and the cat, off the walls and the sofa, into the computer, the
//      signature and "the end".
// Every object belongs to the theme (no plain blocks or spikes); the machinery stays hidden. Checked by the self-iteration
// loop: node tools/storyloop.js specs/90_story3d.json (the rules + frames at each story beat).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = 311.58 / 30, col = t => Math.round(t * V);
const o = [], put = (type, t, r, e) => o.push(e ? [type, col(t), r, e] : [type, col(t), r]);
const block = (t0, t1, r = 0) => { for (let c = col(t0); c <= col(t1); c++) o.push(["block", c, r]); };

// PART 1, table 1 (1.7-8.2 s): the cat scene; mug, sponge, glass + spoon, a loaf, a mug
put("spike", 2.8, 0); put("yellow pad", 4.2, 0); put("spike", 5.5, 0); block(6.3, 7.0); put("spike", 7.7, 0);
// table 2 (8.2-20.2 s): the two that fall off the shelf at the shake (10.4, 11.3), then the turns at 12.2-13.0 and 15.0-15.8
put("spike", 10.4, 0); put("spike", 11.3, 0); put("yellow orb", 14.0, 1); put("spike", 17.2, 0); block(18.0, 18.7); put("spike", 19.5, 0);

// table 2's end: a sponge launches the cube into the TV standing there (20.0 s); ship portals (hidden) catch it in the air
put("yellow pad", 19.98, 0);
for (const r of [1, 4, 7]) put("ship portal", 20.45, r);

// PART 2, in the TV (20.65-45.4 s): the ship on the screen. Clouds (21.6-32.4): cloud columns from the floor and the roof with
// a 4-row gap, the gap wandering; each column 2 squares wide (tools/tvscene.js draws the clouds, the blocks hide)
// the first gate 2.6 s after the ship portal (Evgeni 2026-11-30 died twice 0.2 s into the ship on a gate at 21.8 s: "cant die in like 0.5 seconds of transition")
// v4 (Evgeni on a27e27f9: "need a bit more varried gameplay in the ship, the corridors in a bit different heights"): short
// gates between corridors that run a while and drift up or down (a row per 3+ columns at most), each at its own height;
// [t, gap centre row at the start, columns, gap centre at the end]. A gate's gap is 4 rows (c-2..c+1), a corridor's 5 (c-2..c+2)
const GATES = [[23.15, 3, 2, 3], [24.2, 5, 8, 6], [25.85, 3, 2, 3], [26.75, 5, 9, 3], [28.4, 6, 2, 6], [29.2, 6, 8, 4], [30.75, 3, 3, 3], [31.6, 5, 2, 5]];
for (const [t, c0, w, c1] of GATES) for (let dc = 0; dc < w; dc++) { const cc = col(t) + dc, c = Math.round(c0 + (c1 - c0) * (w > 1 ? dc / (w - 1) : 0)), hi = w > 2 ? 2 : 1;
  for (let r = 0; r <= c - 3; r++) o.push(["block", cc, r]); for (let r = c + hi + 1; r <= 9; r++) o.push(["block", cc, r]); }
// the desert (33.2-44.6): planes flying at us, one lane each; plane i reaches the player at tr, in row r: three hidden saws
// along its fuselage in group PG + i, moved left at PLANE_V from tr - LEAD_T (tools/tvscene.js draws the plane)
// the floor and roof lanes too (0 and 9): a ship let go sat on the desert floor under every plane (tools/slides.js, 2026-11-30: 35 presses skipped)
const PLANE_V = 110, LEAD_T = 2.6, PG = 9001, PLANES = [[34.6, 6], [36.0, 0], [37.3, 7], [38.6, 3], [39.9, 0], [41.4, 8], [42.7, 9]];
const planes = PLANES.map(([tr, r], i) => { const nose = tr * 311.58 + PLANE_V * LEAD_T, cx = nose + 50;
  for (const dx of [-30, 0, 30]) o.push([98, (cx + dx - 15) / 30, r, { group: PG + i }]);
  return { group: PG + i, start: +(tr - LEAD_T).toFixed(3), speed: PLANE_V, secs: LEAD_T + 3 }; });
// the hit (45.2): the ship can't get away. Hidden from there, it goes through a column of teleports (2.2's 2902 -> its exit
// 2064, checked in GD by the tower labs) to the floor, then a ball portal there: the ball's band is always the room's 0-240,
// whatever height the hit came at
const TP = 9100;
for (const r of [1, 4, 7, 10]) put(2902, 45.27, r, { props: { 51: String(TP), 11: "1", 36: "1", 350: "1" } });
put(2064, 45.45, 0, { props: { 57: String(TP) } });
put("ball portal", 45.58, 1);
// PART 3, the room IN 3D (Evgeni 2026-11-30, his sketches; tools/ballroom.js): the ball's run seen as a floor plan -- x along
// the walls, y across the floor, so a gravity flip rolls the ball from the near wall to the far one. Floor spikes are things by
// the near wall (shoes, a slipper, yarn, a duck), roof spikes things by the far wall (socks on pegs, the cat's paw, the remote
// fallen in front of the sofa); the big furniture is ROOF blocks -- against the far wall, so we always play in front of it
// ("i drew specifically like the sofa, so we play infront of it and not behind"). The ball band is 0-240 (rows 0-7).
// The hand-over is slower (his note: "the transition to the last part is a bit too quick"): the ship flies out of the room's TV
// over 1.2 s and becomes the ball, then 1.3 s before the first thing to dodge.
const ROOM = { handBall: true, cut: 45.45, zoomFrom: 1.1, zoom: 0.75, settle: 1.2, cy: -60, cx: -30, lock: 45.5, show: 46.65, tv: [46.0], innerFrom: 60.62, end: 61.0,
  shoes: [47.95, 58.35], socks: [48.85, 50.25, 57.4], crate: [49.45, 3], slipper: 51.05, cat: 51.95, yarn: 53.05,
  sofa: [53.9, 56.5], duck: 54.75, remote: 55.65, door: 57.0, desk: [59.0, 60.6], mouse: 60.0, monitor: 60.25, into: 60.35,
  catChase: [52.2, 53.95, 54.85] };
ROOM.things = { shoe: ROOM.shoes, sock: ROOM.socks, slipper: ROOM.slipper, yarn: ROOM.yarn, duck: ROOM.duck, remote: ROOM.remote, paw: ROOM.cat, mouse: ROOM.mouse };
ROOM.ramp = { from: 59.75, to: 60.2 };
// the room's roof as SOLID blocks (row 8, hidden with the rest): GD gave this ball a roof at y 320, not the band's 240 our sim
// uses, so the ball rode 80 units over every far-wall thing (Evgeni 2026-11-30: "im sliding on the top with the ball and the
// things dont kill me"; the autorun probe log: the ball rests at y 305 in GD, 225 in the sim). A solid roof is the same in both;
// tools/bandroof.js flags a band roof the route leans on with no block behind it.
// the roof from right after the teleport column: a gap at the ball portal let an early flip rise over the room in GD, whose ball
// band roof sits higher than the sim's (Evgeni 2026-11-30: "in the ball i am somewhat stuck in the middle")
for (let c = col(45.27) + 1; c <= col(60.6); c++) o.push(["block", c, 8]);
for (const t of ROOM.shoes) { put("spike", t, 0); o.push(["spike", col(t) + 1, 0]); }
for (const t of ROOM.socks) put("spike", t, 7, { rot: 180 });
for (let k = 0; k < ROOM.crate[1]; k++) for (const r of [0, 1]) o.push(["block", col(ROOM.crate[0]) + k, r]);
for (const t of [ROOM.slipper, ROOM.duck]) put("spike", t, 0);
// the yarn by the FAR wall: it keeps the ball low coming to the sofa, so the lane behind the sofa (coin 3) is a choice -- a flip up
// once past the yarn, the coin in view -- not the easy path (Evgeni 2026-11-30: "otherwise you have to predict that the coin is there";
// with the yarn on the floor its dodge put the ball on top and the lane took the coin for free)
put("spike", ROOM.yarn, 7, { rot: 180 });
for (let k = -1; k <= 1; k++) for (const r of [5, 6, 7]) o.push(["block", col(ROOM.cat) + k, r]);
put("spike", ROOM.cat, 4, { rot: 180 });
{ const a = col(ROOM.sofa[0]), b = col(ROOM.sofa[1]); for (let c = a; c <= b; c++) { const lo = c === a || c === b ? 3 : 4; for (let r = lo; r <= 5; r++)   // rows 6-7 left open: a lane behind the sofa to the wall (Evgeni: "maybe i could slide behind the sofa")
 o.push(["block", c, r]); } }
put("spike", ROOM.remote, 3, { rot: 180 });
{ const a = col(ROOM.desk[0]), b = col(ROOM.desk[1]); for (let c = a; c <= b; c++) for (let r = 5; r <= 7; r++) o.push(["block", c, r]); }
// the mouse is a hazard on the near lane and a ramp leans on the desk's front up to the computer (Evgeni 2026-11-30: "we need
// to be on the ramp to get on the pc / a hazard where my arrow is, and a real ramp to the pc ... now it looks like telekinesis"):
// the ball flips up to the desk's front, rolls up the ramp and hops into the screen from its top
put("spike", ROOM.mouse, 0);
// into the computer: normal gravity and the cube, over the whole band (the ball is up under the desk after the mouse)
for (let r = 0; r <= 7; r++) { put("cube portal", 60.62, r); put("normal gravity", 60.58, r); }
// a flip pressed AT those portals lands after the gravity portal (the ball's press is read after the portal on the same tick),
// so the cube went in upside down and fell into the sky (tools/portalpress.js STUCK, Evgeni 2026-11-30: "depends what i clicked
// in the portal"): a second normal gravity column just past the cube portal, where only a cube (that can't flip) arrives
for (let r = 0; r <= 9; r++) put("normal gravity", 60.72, r);
// PART 4, the ending. Round 12 (Evgeni 2026-11-30 on 51d7a892: "the pc is again not centred after play / lets do so when the
// ball jumps into the pc, it slowly turns into a lightning, and like the reverse of a geenee goes inside the compuer. and we
// are the wave. and something easy"): no zoom on the room any more (GD zooms camera-locked deco about another point than our
// viewer: the 0.75 -> 1.8 push left the monitor at the view's right edge, cut off; tools/camzoom.js). The room's slide eases to a
// stop, the room pans the computer to the view's middle at the room's own zoom, the ball on the ramp's top turns into a
// lightning bolt (sparks, a glow, the bolt growing out of it), and on the song's entry (61.70 s) the bolt streams into the
// screen on a spiral, wide end first, its tail last -- a genie going back into its lamp. The screen fills white and we are
// INSIDE the computer (tools/insidepc.js): a circuit world, the player shown again, an easy wave (tools/sectiongen.js "wave",
// easy tier, 10 rows: zoom 1), then a short calm run out with confetti and GD's own level complete.
const BPS = 60 / 141.012, beatAt = t => 0.2826 + Math.ceil((t - 0.2826) / BPS - 1e-6) * BPS;
const GENIE = { t0: 60.95, entry: 61.70, in: 61.70 + 2 * BPS };   // the bolt forms, the song's entry (the stream starts), the white cut
const INSIDE = { cut: +GENIE.in.toFixed(3), seed: 3, cols: 52 };
{ const SG = require("./sectiongen.js"), SJ = require("../lib/scenejoin.js"), LS = require("./layoutsections.js"), { sampleOf, withOffsets } = require("./designthemes.js");
  const z = SG.make("wave", { cols: INSIDE.cols, seed: INSIDE.seed, tier: "easy", rows: 10 });
  if (!z.planOk) throw new Error("story3d: the inside wave's plan dies");
  const Tt = LS.tiles(z), w = z.map[0].length, h = z.map.length, flat = { T: [], w: 1, h };
  const ja = SJ.join(Object.assign({ mode: "cube" }, flat), { T: Tt, w, h, mode: z.mode }), jb = SJ.join({ T: Tt, w, h }, flat);
  const c0 = col(INSIDE.cut + 0.35), x0 = c0 + ja.n;     // the cube runs 0.35 s on the computer's floor before the join's ramp
  const mapOf = (tiles, n) => { const g = Array.from({ length: h }, () => Array(n).fill(".")); for (const q of tiles) if (q.r < h && q.c >= 0 && q.c < n) g[h - 1 - q.r][q.c] = q.t; return g.map(l => l.join("")); };
  const putMap = (map, dc, offs) => { for (const [kind, c, r, ex] of withOffsets(sampleOf(map), offs)) o.push(ex ? [kind, c + dc, r, ex] : [kind, c + dc, r]); };
  putMap(mapOf(ja.tiles, ja.n), c0); putMap(z.map, x0, z.offsets); putMap(mapOf(jb.tiles, jb.n), x0 + w);
  const on = [...ja.tiles.filter(q => q.c >= ja.n).map(q => ({ t: q.t, c: q.c - ja.n, r: q.r })), ...jb.tiles.filter(q => q.c < 0).map(q => ({ t: q.t, c: w + q.c, r: q.r }))]
    .filter(q => q.c >= 0 && q.c < w && q.r < h && z.map[h - 1 - q.r][q.c] === ".");
  if (on.length) putMap(mapOf(on, w).map(l => l.replace(/[^D]/g, ".")), x0);
  if (ja.portal) o.push(["wave portal", c0 + ja.portal.c, ja.portal.r]);
  INSIDE.x0 = c0; INSIDE.x1 = x0 + w + jb.n; INSIDE.waveFrom = (x0) / V; INSIDE.waveTo = (x0 + w) / V; INSIDE.out = INSIDE.x1 / V; }
const END = +beatAt(INSIDE.out + 2.6).toFixed(3);   // a calm run out of 2.6 s+ (confetti, the signature), ending on a beat
ROOM.finale = { into: ROOM.into, stop: ROOM.into + 0.2, ease: 0.8, pan: "auto", panSecs: 0.9, end: END, cut: INSIDE.cut,
  bpm: 141.012, t0: 0.2826, yLock: ROOM.into + 0.2, genie: GENIE, win: false };
ROOM.endAll = END + 1; ROOM.innerFrom = INSIDE.cut - 0.2;  // the room's gameplay hidden up to the computer; the inside is seen
const ENDMARK = col(END);
o.push(["block", ENDMARK, 9]);

// THE 3 COINS (Evgeni 2026-11-30: "1 if you skip the first pad / the coins look like big 3d coins there / then in the flying
// desert, there are 3 parasshutes, that if you catch, you get a coin in the trasition to the next. / and the last coin ...";
// then "the 3rd coin can be at he end of the sofa"; "all coins should be shiny somehow so its clear"). Real user coins (1329),
// hidden; each is DRAWN shiny where the scene shows it (tools/coinkit.js): coin 1 on table 1 just past the pad (the pad throws
// the cube over it, a jump over the pad rolls through it), coin 2 out of the room's TV at the hand-over -- its real coin is
// switched on only by catching all three parachutes in the desert (tools/scenes/story3d.js COINS) --, coin 3 at the far wall
// just past the sofa's end (a flip up and back that no route needs). The main route never takes one; a coin route takes all
// three (tools/coinroute.js).
const COINS = { c1: { t: 4.5, row: 0, g: 9050 }, c2: { t: 45.55, row: 0, g: 9052 }, c3: { t: 53.7, row: 7 },   // Evgeni 2026-11-30 (his sketch): on the far wall just BEFORE the sofa, not over it ("it looks like its on the sofa"): a click there takes it and the ball slides on behind the sofa
 
  // the parachutes: [time the ship meets it, its height (units)], each falling slowly into that spot
  chutes: [[35.4, 232], [38.0, 62], [40.6, 236]], fall: 70, lead: 3.0, onG: 9053 };
put(1329, COINS.c1.t, COINS.c1.row, { group: COINS.c1.g });
put(1329, COINS.c2.t, COINS.c2.row, { group: COINS.c2.g });
put(1329, COINS.c3.t, COINS.c3.row);

// the taps a player makes (the human route presses here, tools/planned.js): a jump just before each cup, onto the loaf and off
// it, the bubble. Without them the solver's fewest-press route holds the button through the whole table and the cube bounces
// all the way (it clears, but nobody plays it so).
const taps = [];
for (const [type, c] of o) if (type === "spike" && c < col(20)) taps.push(+(c / V - 0.2).toFixed(3));
taps.push(6.12, 13.95, 17.85); taps.sort((a, b) => a - b);
// the orb is needed (Evgeni round 7: "we have an orb still in the level i dont need to take. i want some orb used"): four things
// in a row on the table right after it -- no jump from the table clears them, only the orb's (a sim sweep of every tap / hold:
// 0 clears without the orb); added after the taps so the route has ONE press there, the orb's (13.95)
for (let k = 1; k <= 4; k++) o.push(["spike", col(14.0) + k, 0]);
// (the ship's presses are not planned: tools/taproute.js saves the taps only where they clear the whole level, so the TV part
// gets its route from the solver; the tables keep these)

const spec = {
  name: "GDLM 90 cat and tv", title: "HouseAdventure-GDWB",
  signature: { secs: 4.2 },   // the level ends inside the computer at zoom 1: the sign at its usual place and size
  desc: "Chased by a cat over the kitchen tables, into the TV, out into the room. Song: Swirl! by Waterflame (CC BY-NC-SA). Made by evgiz0r, with Claude",
  colours: { bg: [28, 22, 34], ground: [128, 84, 46] },
  // Swirl! by Waterflame (CC BY-NC-SA; Evgeni's pick 2026-11-29), from 2:49.6 on a beat: its layer changes land on our part
  // changes (tools/songfit.js: song 190.1 / 202.6 / 215.4 / 229.6 s against level 20.6 / 32.9 / 45.45 / 60.1)
  song: { custom: 550054 }, offset: 169.633, grid: { bpm: 141.012, t0: 0.2826 },
  scene: "tools/scenes/story3d.js",
  // catSink -10 (was 140): GD's frames put the cat's body 250 px below the bezel top, over the glass (Evgeni 2026-11-30: "the cat is
  // flying on air, and not sitting on the tv"); now it sits on the TV's top. Round 9 (his circled screenshot): the cat over the
  // ship, its paw down to just above it (catPawX 30, pawOver; shipTop 220 = the route's highest ship top in 25.6-31.0 s, 205 + 15)
  // TV view 0.7, camY 220 (2026-11-30, the GDLM 98 camera lab: GD never takes the camera under cam y 0, so at 0.5 the -153
  // offset could not pull the view down and the ship band sat ~2 blocks low -- likely the "TV ship entry rises" seen in GD);
  // the push into the screen ends at 0.95 so the band's roof stays in view (tools/gdframe.js passes)
  tv: { flash: 20.5, on: 20.65, dip: [0.25, 0.8], from: { zoom: 0.8, tilt: 0 }, settle: 1.4, dipOut: [0.2, 0.4], off: 45.45, zoom: 0.7, camY: 220, tilt: -8, catPaw: [25.6, 31.0], catPawX: 30, pawOver: true, shipTop: 220, catK: 7, catSink: -10, pawDrop: 78, band: [0, 300], glitch: [24.5, 32.8, 40.0, 44.85], clouds: [21.0, 32.6], channel: 32.9, desert: [32.9, 45.4], push: [43.0, 45.2, 0.95],
    // round 12 (Evgeni 2026-11-30: "can it just slowly fly towards us and we cant avoid it. and in the crash ( lets make it
    // slower motion in those transitions if possibe ) we can see the ball jumping out into the next scene"): the plane comes in
    // over 2.4 s, homing on the player's height; slow motion (0.4) from the hit until the ball has hopped out of the room's TV
    hit: { t: 45.2, approach: 2.4, ahead: 600, slow: [45.19, ROOM.show, 0.4] }, planes },
  // the music under the slow motion: GD plays the song at full speed through a time warp, so it would run 2+ s ahead of the
  // level; it dips at the hit and comes back on the room's first beat from the right second (a seek in the main song)
  music: [{ at: "t45.22", volume: 0.15, over: 0.4 }, { at: `t${ROOM.show}`, song: "main", from: +(169.633 + ROOM.show).toFixed(3) }],
  room: Object.assign(ROOM, { tvCoin: { g: COINS.c2.g } }),
  inside: { cut: INSIDE.cut, from: INSIDE.x0 / V, waveFrom: INSIDE.waveFrom, waveTo: INSIDE.waveTo, out: INSIDE.out, end: END, endMark: ENDMARK },
  coins: COINS,
  // the story beats the loop frames and captions (tools/storyloop.js): what each moment must show
  story: { beats: [
    { t: 2.0, say: "table 1 fades in: the closet, the cat at its cup, the path marked" },
    { t: 3.2, say: "the cat paws the cup toward the edge; a mug ahead on the path" },
    { t: 4.35, say: "the cup falls off the table and breaks on the floor" },
    { t: 4.7, say: "the cat notices the cube: a ! over it" },
    { t: 5.6, say: "the cat runs after the cube, off the lane" },
    { t: 6.6, say: "the cube on the loaf; the cat behind" },
    { t: 7.8, say: "the cat leaps; table 2 docked ahead, its start gate" },
    { t: 8.35, say: "the cat lands where the cube was; table 2 shakes" },
    { t: 8.7, say: "two cups by the path hop onto it" },
    { t: 9.6, say: "the fallen cups on the lane, marked, ahead of the cube" },
    { t: 14.0, say: "the bubble (orb) over the lane after the bend" },
    { t: 19.0, say: "the loaf, then the last cup; the end of table 2" },
    { t: 20.3, say: "the TV at the table's end: the cube jumps at its screen" },
    { t: 20.58, say: "white flash: into the TV" },
    { t: 21.6, say: "inside the TV (bezel round the view): a ship in the sky" },
    { t: 24.5, say: "flying between clouds: the gap readable" },
    { t: 27.6, say: "the cat's paw swipes over the TV's top edge" },
    { t: 29.9, say: "clouds still; the ship in view, never off screen" },
    { t: 32.75, say: "static: the channel switches" },
    { t: 32.95, say: "the channel switches: static" },
    { t: 34.0, say: "the desert: sand below, the first plane seen coming" },
    { t: 37.3, say: "dodging planes; each seen ahead" },
    { t: 41.4, say: "planes from high and low" },
    { t: 43.8, say: "the TV pushes in: zooming toward the screen" },
    { t: 44.9, say: "a big plane homes in, no way out" },
    { t: 45.25, say: "the hit: shards, the ship gone" },
    { t: 45.7, say: "out of the TV: the room in 3D, the ship flying out of the room's TV" },
    { t: 46.3, say: "the ship spinning into the ball on the floor" },
    { t: 47.8, say: "the shoes by the near wall; the ball rolls across to dodge" },
    { t: 48.8, say: "a sock on the far wall; the ball back across" },
    { t: 49.5, say: "the crate by the near wall" },
    { t: 51.3, say: "the cat asleep on its bed by the far wall, then the !" },
    { t: 52.2, say: "the cat swipes as the ball passes" },
    { t: 53.4, say: "the cat runs after the ball along the far wall" },
    { t: 54.8, say: "in front of the sofa (never behind it); the cat on its back" },
    { t: 55.6, say: "the remote on the floor in front of the sofa" },
    { t: 57.1, say: "the door frame into the study" },
    { t: 59.6, say: "the desk with the computer, the mouse ahead" },
    { t: 60.3, say: "the ball jumps into the monitor" },
    { t: 61.3, say: "the computer in the view's middle; the ball on the ramp's top crackles into a lightning bolt" },
    { t: 62.0, say: "the bolt streams into the screen on a spiral, wide end first (a genie into its lamp)" },
    { t: +(INSIDE.cut + 0.5).toFixed(2), say: "inside the computer: a circuit world, the cube on its floor, the wave portal ahead" },
    { t: +((INSIDE.waveFrom + INSIDE.waveTo) / 2).toFixed(2), say: "an easy wave between circuit blocks" },
    { t: +(END - 1.5).toFixed(2), say: "out of the wave: confetti, then GD's own level complete" },
  ] },
  // the tables' u (along them) x1.45 (Evgeni 2026-11-30: "i still want the jump a bit further. not high though, but just
  // further distance"): the drawn cube covers 1.45x the table per second, so each jump lands 1.45x further on; times unchanged
  depth: { stations: [
    { t: [1.7, 8.2], follow: 1, theme: "kitchen", path: [[1.2, 29, 55], [8.2, 1247, 55]], table: { Lu: 1264, Lv: 110, x: -35, y: 30 },
      props: { closet: { u0: 522, u1: 783 }, dress: { seed: 11, skipWall: [[522, 783]], clock: false },
        cat: { u: 682, v: 80, push: [1.9, 3.9], taps: 5, fall: 0.4, notice: 4.45, chase: 5.15, runTo: [1000, 101], pounce: [7.45, 8.2], land: [1227, 57], leap: 46 } } },
    // the cat lands on table 1's end at 8.2 s: table 2 shakes, two cups standing by the path are shaken onto it
    { t: [8.7, 20.6], follow: 1, preview: 3, theme: "kitchen", table: { Lu: 2175, Lv: 230 }, coverUntil: 20.7, handOff: 20.62, handFade: { t: 19.7, secs: 0.6, zoom: 1.5, off: [20, 200] },
      shake: { t: 8.2, secs: 0.6, amp: 4 }, fall: { t: 8.45, window: [1.4, 3.2], from: [-38, 0], hop: 14, secs: 0.5 },
      path: [[8.2, 17, 55], [12.2, 713, 55], [13.0, 829, 115], [15.0, 1177, 115], [15.8, 1293, 175], [20.6, 2129, 175]],
      props: { tv: { u: 2143, v0: 110, v1: 222, h0: 14, h1: 120 }, dress: { seed: 23, skipWall: [[2001, 2175]], clock: false } } },
  ] },
  // the solver starts from the taps (tools/seedsolve.js) and searches only past them (the TV part): the saved route keeps a
  // player's taps on the tables instead of one press held over them
  seedPresses: taps.map(t => ({ t, hold: 0.08 })),
  objects: o,
};
const out = path.join(ROOT, "specs", "90_story3d.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
fs.writeFileSync(path.join(ROOT, "levels", "gdlm_90_cat_and_tv.planned.json"), JSON.stringify({ planned: taps.map(t => ({ t, what: "tap" })) }, null, 1));
console.log(`${out}: ${o.length} objects`);
if (process.argv.includes("--make")) process.exit(require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out], { stdio: "inherit", windowsHide: true }).status);
