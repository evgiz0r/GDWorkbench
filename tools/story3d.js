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
// table 2 (8.2-20.2 s): the two that fall off the shelf at the shake (10.4, 11.3), then the turns at 12.2-13.0 and 15.5-16.3 (round 15: moved 0.5 s on for the second orb's things)
put("spike", 10.4, 0); put("spike", 11.3, 0); o.push(["yellow orb", 146, 1]); put("spike", 17.2, 0); block(18.0, 18.7);
// round 24 (Evgeni 2026-12-04, his layout edit: the loaf's first half one level lower): a step -- one high for 187-190, two high
// for 191-194 (depth3d draws each column as one box to its top, so it reads as a low box with a taller one behind it)
for (let c = 191; c <= 194; c++) o.push(["block", c, 1]);
put("spike", 19.5, 0);
// round 22 (Evgeni 2026-12-04: "add an extra height on that next longer block where we jump on the top"): the loaf is two high

// table 2's end: a sponge launches the cube into the TV standing there (20.0 s); ship portals (hidden) catch it in the air
put("yellow pad", 19.98, 0);
// round 25 (2026-12-04, his GD run + the band lab, knowledge/camera_gd.md "The band and the camera offset"): GD moves a flying
// band with the camera offset (+200 of table 2's hand fade, 19.7-20.62 s) and makes it taller with a zoom out (300 / zoom: 545
// at the TV's 0.55). So the portals come after the TV's own camera has taken over (20.65: offset under 0, the floor back on the
// ground), and a hidden roof row holds the ship in the screen's 0-300 band
for (const r of [1, 4, 7]) put("ship portal", 20.8, r);
for (let c = col(20.8); c <= col(45.15); c++) o.push(["block", c, 10]);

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
// round 26 (Evgeni 2026-12-05: "the ball also glitches in the last transition now starting from the top and not the bottom where
// the arrows are"): a button held from the ship (or a tap AT the portal) is GD's first ball flip, so the ball rolled in on the roof
// (tools/portalpress.js OFF). A normal gravity column right after the portal over the whole band puts it back on the floor before
// the room shows; a flip pressed after it is the player's own
for (let r = 0; r <= 7; r++) put("normal gravity", 45.75, r);
// PART 3, the room IN 3D (Evgeni 2026-11-30, his sketches; tools/ballroom.js): the ball's run seen as a floor plan -- x along
// the walls, y across the floor, so a gravity flip rolls the ball from the near wall to the far one. Floor spikes are things by
// the near wall (shoes, a slipper, yarn, a duck), roof spikes things by the far wall (socks on pegs, the cat's paw, the remote
// fallen in front of the sofa); the big furniture is ROOF blocks -- against the far wall, so we always play in front of it
// ("i drew specifically like the sofa, so we play infront of it and not behind"). The ball band is 0-240 (rows 0-7).
// The hand-over is slower (his note: "the transition to the last part is a bit too quick"): the ship flies out of the room's TV
// over 1.2 s and becomes the ball, then 1.3 s before the first thing to dodge.
const ROOM = { handBall: true, cut: 45.45, zoomFrom: 1.1, zoom: 0.75, settle: 1.2, cy: 1, frameDy: 61, cx: -30, lock: 45.5, show: 46.65, tv: [46.0], innerFrom: 60.62, end: 61.0,
  shoes: [47.95, 58.35, 59.5, 59.75], socks: [48.85, 50.25, 57.4], crate: [49.45, 3], slipper: 51.05, cat: 51.95, yarn: 53.05,
  sofa: [53.9, 56.5], duck: 54.75, remote: 55.65, door: 57.0, desk: [59.0, 60.6], mouse: 60.0, monitor: 60.25, into: 60.35,
  catChase: [52.2, 53.95, 54.85] };
// round 25 (Evgeni 2026-12-04: "the ballgameplay is now too down"; camera probe run 2, knowledge/labs/gdlm_90_cat_and_tv_cam.jsonl):
// GD keeps its camera at its floor (cam y 0) in the room -- the zoom's centring offset -53 can't take it lower -- so at zoom 0.75
// the view runs from y ~-32 to ~395, its middle at ~181, not the band's middle 120 the room was drawn for (the ball's centre sat
// at pixel 570 of 640). The room is drawn 61 higher (cy -60 -> 1; frameDy 61 for the frame check); the finale pan still ends
// the monitor where GD showed it centred (knowledge/labs/house_room_probe_20261204.jsonl: ball at pixel ~477, finale unchanged)
const SLOW = +(1 / (1 + 4 * (60 / 141.012) / (ROOM.show - 45.19))).toFixed(4);   // the hit's slow motion: the song gains one bar on the level
ROOM.things = { shoe: ROOM.shoes, sock: ROOM.socks, slipper: ROOM.slipper, yarn: ROOM.yarn, duck: ROOM.duck, remote: ROOM.remote, paw: ROOM.cat, mouse: ROOM.mouse };
ROOM.ramp = { from: 59.75, to: 60.2 };
// round 23 (Evgeni 2026-12-04: "i should get on the ramp, not from under it, should be blocked"): two shoes by the near wall at
// 59.5 and 59.75 (with the mouse at 60.0 the floor in front of the desk is closed), so the flip up to the desk lane comes before
// 59.5 and the ball is on the ramp's lane at its foot, never crossing to it under the ramp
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
// PART 4, the ending. Round 13 (Evgeni 2026-11-30 on round 12: "no. i liked to play on the computer. not on a new screen. i
// want the scene to continue from that compter exactly. with that gray blocks. something very easy ... and that exact screen
// zooms slowly towards full screen ( you can keep just the pc and fade the rest after i jump in )"). The room slide eases to a
// stop, the room pans the computer to the view's middle, the ball turns into a lightning bolt and streams into the screen
// (round 12's genie, tools/ballroom.js), and then -- no white cut, no new world -- the little level plays ON that screen (FIN.mini:
// the real cube on real hidden spikes, drawn small in the screen), everything round the monitor fades to dark, and the camera
// zooms slowly until the screen fills the view. The monitor is at the view's middle before the zoom starts, and GD zooms
// camera-locked deco about the view's centre (tools/camzoom.js, GDLM 96 lab), so it stays centred. Then YOU WIN in the screen
// and GD's own level complete.
const BPS = 60 / 141.012, beatAt = t => 0.2826 + Math.ceil((t - 0.2826) / BPS - 1e-6) * BPS;
const GENIE = { t0: 60.95, entry: 61.70, in: 61.70 + 2 * BPS };   // the bolt forms, the song's entry (the stream starts), the bolt is in
const SPK = [63.75, 64.8, 65.85, 66.9];   // very easy: 4 single spikes 1 s apart
// round 20 (2026-12-03, Evgeni's screenshot of the uploaded ending: a small YOU WIN monitor in a black room): the play ends at the
// last spike and the level ends ~1.3 s later (make.js's 2% tail), so the win comes 0.35 s after it, the camera pulls back at
// once and the room comes back lit round the monitor (ballroom.js: the dark plates fade out with the pull back) -- never a
// black ending (tools/endscene.js BLACK, dark-cover rule)
const MINI = { from: +(GENIE.in + 0.15).toFixed(3), to: +(SPK[SPK.length - 1] + 0.35).toFixed(3), spikes: SPK, sc: 0.27 };
for (const t of MINI.spikes) put("spike", t, 0);
// round 13b (Evgeni: "there is no gdworkboard sign"): at the zoom's end (3) the camera-locked sign sat off screen (GD zooms locked
// deco about the view's centre, so the top-right corner is pushed out), so after the win the camera pulls back to 1 and the
// sign comes in its usual place over the dark room, with the little screen still showing YOU WIN in the middle
const END = +beatAt(MINI.to + 1.0).toFixed(3);       // the win, the pull back with the room lit again, the sign; ending on a beat
ROOM.finale = { into: ROOM.into, stop: ROOM.into + 0.2, ease: 0.8, pan: "auto", panAt: ROOM.desk[0] - 0.8, panSecs: 2.0, end: END,
  // round 25b (GD probe 2026-12-04, room raised 61): the monitor's top was cut until the pan at 60.6 s; the pan now starts at the desk; 25c (probe of 25b: still cut until ~60.4 s) 0.6 s earlier and 2 s long
  bpm: 141.012, t0: 0.2826, yLock: ROOM.into + 0.2, genie: GENIE, mini: MINI,
  fadeRest: [+GENIE.in.toFixed(3), 1.2], zoomIn: [+GENIE.in.toFixed(3), "full", +(SPK[SPK.length - 1] + 0.1 - GENIE.in).toFixed(2)], zoomOut: [+(SPK[SPK.length - 1] + 0.1).toFixed(3), 1, 0.9] };
ROOM.endAll = END + 1; ROOM.innerFrom = END + 1;          // every gameplay object of the room hidden to the end
o.push(["block", col(END), 6]);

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
taps.push(6.12, 13.8, 14.0, 17.85, ...MINI.spikes.map(t => +(t - 0.2).toFixed(3))); taps.sort((a, b) => a - b);
// the orb is needed (Evgeni round 7: "we have an orb still in the level i dont need to take. i want some orb used"): four things
// in a row on the table right after it -- no jump from the table clears them, only the orb's (a sim sweep of every tap / hold:
// 0 clears without the orb); added after the taps so the route has ONE press there, the orb's (13.95)
// round 16 (Evgeni 2026-12-02: "lets make the 2 orb section a bit easier, 1 less hazard on each side"): three things after
// each orb, not four. Round 17 (Evgeni in GD, same day: "still too many hazards under the yellow orbs"): two after each.
// tools/orbneed.js: at 3 a two-jump line already cleared without the orbs (36 of 9073 tap pairs), at 2 more do (303), so the
// orbs are the easy way through, no longer the only one
// round 24 (Evgeni 2026-12-04, his own edit on the house layout page, "the path clears"): the first bubble one column on (146),
// one run of five things under both bubbles (146-150) and nothing after the second -- the plain jump can't clear five, so both
// bubbles are needed with no extra blockers (tools/orbneed.js checks it after the build)
for (let c = 146; c <= 150; c++) o.push(["spike", c, 0]);
// round 15 (Evgeni 2026-12-02: "add two yellow orbs, instead of 1 in the table section"): a second bubble on the first one's way
// down, four more things under its fall -- only its press clears them (sim: no press dies; a press 14.39-14.53 s clears)
put("yellow orb", 14.443, 1);
taps.push(14.46); taps.sort((a, b) => a - b);
// (the ship's presses are not planned: tools/taproute.js saves the taps only where they clear the whole level, so the TV part
// gets its route from the solver; the tables keep these)

const spec = {
  // orbsNeeded off (Evgeni 2026-12-04, round 22: "the 3d doesnt make sense. lets get back to the easy 2 orb jumps"): orbneed's
  // blockers (a roof spike over the first orb, a 4-high column after the second) stand as tall pillars on the table in 3D; the two
  // spikes after each orb keep the orbs the easy way (round 17)
  // round 23 (Evgeni 2026-12-04: "remove the skip where you can jump in the middle"): on again, with low blockers only
  // (tools/orbneed.js o.low: one more cup on the table where the plain jump lands, never a pillar)
  // round 24: off -- on his layout either orb alone carries the cube over the five-thing run (tools/orbneed.js: 293 / 2243 of
  // 34121 lines clear without one of them; no blocker set fixes it), while no line clears with neither, so the mid-run skip is gone
  orbsNeeded: false,
  name: "GDLM 90 cat and tv", title: "HouseAdventure GDWB",   // the shared name: the server refuses a rename (PUBLISH.md), so the GD name stays to keep online ID 153374442
  signature: { secs: 3.4 },   // the level ends inside the computer at zoom 1: the sign at its usual place and size
  desc: "Chased by a cat over the kitchen tables, into the TV, out into the room. Song: Swirl! by Waterflame (CC BY-NC-SA). Made by evgiz0r",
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
  // round 16 (Evgeni 2026-12-02 in GD: "this is what is expected of the TV size? it was smaller before and the picture on the
  // left is not seen"; "the hand clicking the channel i think is also gone"): at 0.7 the TV fills ~85% of GD's view and the
  // picture hung past its left edge (tvscene's new framing check FAILs it). Now 0.55 (camY = -10 + 160 / 0.55: the view's
  // bottom stays on the ground), the picture over the TV's left, and the remote hand back with the person holding it
  tv: { flash: 20.5, on: 20.65, dip: [0.25, 0.8], from: { zoom: 0.8, tilt: 0 }, settle: 1.4, dipOut: [0.2, 0.4], off: 45.45, zoom: 0.55, camY: 281,
    picture: { x: -150, y: 460, w: 150, h: 110 }, remote: true, tilt: -8, catPaw: [25.6, 31.0], catPawX: 30, pawOver: true, shipTop: 220, catK: 7, catSink: -10, pawDrop: 30, band: [0, 300], glitch: [24.5, 32.8, 40.0, 44.85], clouds: [21.0, 32.6], channel: 32.9, desert: [32.9, 45.4], push: [43.0, 45.2, 0.95],
    // round 12 (Evgeni 2026-11-30: "can it just slowly fly towards us and we cant avoid it. and in the crash ( lets make it
    // slower motion in those transitions if possibe ) we can see the ball jumping out into the next scene"): the plane comes in
    // over 2.4 s, homing on the player's height; slow motion (0.4) from the hit until the ball has hopped out of the room's TV
    hit: { t: 45.2, approach: 2.4, ahead: 600, slow: [45.19, ROOM.show, SLOW] }, planes },
  // the music plays straight through, no Song triggers (Evgeni 2026-11-30 on round 13: "there is still a music glitch in the
  // trasition to the ball. there are no lives or respawns or something not sure why we change the music"). GD plays the song at
  // full speed through the slow motion's time warp, so the song comes out of it ahead of the level; SLOW is set so that lead is
  // exactly one bar (4 beats), and every beat after it still lands on the level's beat grid.
  room: Object.assign(ROOM, { tvCoin: { g: COINS.c2.g } }),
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
    { t: +(MINI.from + 0.6).toFixed(2), say: "the little level plays on the computer's own screen, the room fading round it" },
    { t: +(MINI.to - 0.4).toFixed(2), say: "the screen zoomed to fill the view, centred" },
    { t: +(END - 1.5).toFixed(2), say: "out of the wave: confetti, then GD's own level complete" },
  ] },
  // the tables' u (along them) x1.45 (Evgeni 2026-11-30: "i still want the jump a bit further. not high though, but just
  // further distance"): the drawn cube covers 1.45x the table per second, so each jump lands 1.45x further on; times unchanged
  depth: { stations: [
    { t: [1.7, 8.2], follow: 1, theme: "kitchen", path: [[1.2, 29, 55], [8.2, 1247, 55]], table: { Lu: 1264, Lv: 110, x: -35, y: 30 },
      props: { closet: { u0: 522, u1: 783 }, dress: { seed: 11, every: 30, skipWall: [[522, 783]], clock: false, meal: { every: 64 }, wallKinds: [0, 4, 5, 2, 3, 5, 4], wallEvery: [150, 50] },
        cat: { u: 682, v: 80, push: [1.9, 3.9], taps: 5, fall: 0.4, notice: 4.45, chase: 5.15, runTo: [1000, 101], pounce: [7.45, 8.2], land: [1227, 57], leap: 46 } } },
    // the cat lands on table 1's end at 8.2 s: table 2 shakes, two cups standing by the path are shaken onto it
    { t: [8.7, 20.6], follow: 1, preview: 3, gate: false, theme: "kitchen", table: { Lu: 2175, Lv: 230 }, coverUntil: 20.7, handOff: 20.62, handFade: { t: 19.7, secs: 0.6, zoom: 1.5, off: [20, 200] },
      shake: { t: 8.2, secs: 0.6, amp: 4 }, fall: { t: 8.45, window: [1.4, 3.2], from: [-38, 0], hop: 14, secs: 0.5 },
      path: [[8.2, 17, 55], [12.2, 713, 55], [13.0, 829, 115], [15.5, 1264, 115], [16.3, 1380, 175], [20.6, 2129, 175]],
      props: { tv: { u: 2143, v0: 110, v1: 222, h0: 14, h1: 120 }, dress: { seed: 23, every: 30, skipWall: [[2001, 2175]], clock: false, meal: { every: 64 }, wallKinds: [5, 0, 4, 3, 5, 2], wallEvery: [150, 50] } } },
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
