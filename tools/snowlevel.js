// node tools/snowlevel.js [layout.json] [--scale 1.2]
//   -- the Snow Games sketch's OWN layout (sketches/snow_games.html, DEPTH3D.md round 4) as a plain 2D GD level with its real
//   game modes and portals, so it opens in THE layout player (LAYOUTPLAYER.md; Evgeni 2026-12-03: "i dont see the gamemode. can
//   we use the main layout viewer now"; "thats a different layout no? we had ball->robot->wave").
//   Input: the sketch's {ob, cells} (default: the sketch's built-in layout, read headless; or a JSON he copied with its Copy
//   button). Mapping, u (sketch units) -> column = u * scale:
//     Ball hike (ball): the two banks are floor / ceiling (corridor rows 0-4); a bar = a 3-high spike pillar from its bank,
//       hikers = one spike on that bank, cones = a spiked block mid-corridor (no crossing there).
//     Robot stunt (robot): ice = a spike, barrier = 2 blocks + a spike, platform = a 1-high slab, tower = a 4-high block.
//     Wave slalom (wave): corridor rows 0-7; a gate = a wall with an opening at its height, a chute = a corridor sliding
//       from a to a + sl * length, its shards spikes on the top / bottom wall.
//     Bank carve (cube): ice = 1 or 2 ground spikes.  Classic ball (ball): the grid cells as they are (ceiling row 3).
//   Writes specs/snow_games.json; then `node tools/make.js specs/snow_games.json` solves it.
//   --empty [--room 3]: the same run with no obstacles, only a block floor and roof along every event and its portals, each
//     corridor `room` rows taller (Evgeni 2026-12-03: "give me an empty layout, just surrounded by bricks from both sides, and
//     the portals. give like 3 more bricks space for the gameplay") -> specs/snow_games_empty.json, to draw his own in the editor.
//     Flying / ball portals are in free mode (key 111: no invisible band, so the drawn roof is the roof) and each event zooms the
//     camera out to fit its whole corridor (Evgeni: "zoom out to fit the whole thingy").
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SC = +arg("--scale", 1.2), LEAD = 8;
async function sketchLayout() {
  const { chromium } = require("playwright"), b = await chromium.launch(), p = await b.newPage();
  await p.goto("file://" + path.join(ROOT, "sketches", "snow_games.html")); await p.waitForTimeout(600);
  const d = await p.evaluate(() => ({ ob: window.__ob, cells: window.__cells })); await b.close(); return d;
}
function spec(L) {
  const O = [], col = u => LEAD + Math.round(u * SC), B = (c, r, e) => O.push(e ? ["block", c, r, e] : ["block", c, r]);
  const S = (c, r, down) => O.push(down ? ["spike", c, r, { rot: 180 }] : ["spike", c, r]);
  const span = (u0, u1, f) => { for (let c = col(u0); c < col(u1); c++) f(c); };
  const portal = (name, u) => O.push([name, col(u) - 1, 1]);
  // Ball hike 0-80: ceiling row 5
  O.push("// Ball hike"); portal("ball portal", -2); span(-1, 80, c => B(c, 5));
  for (const o of L.ob.filter(o => o.u < 80)) { const c = col(o.u);
    if (o.kind === "bar") { if (o.side === 0) { B(c, 0); B(c, 1); S(c, 2); } else { B(c, 4); B(c, 3); S(c, 2, true); } }
    else if (o.kind === "hikers") { if (o.side === 0) S(c, 0); else S(c, 4, true); }
    else if (o.kind === "cones") { B(c, 2); S(c, 3); S(c, 1, true); } }
  O.push("// Robot stunt"); portal("robot portal", 81);
  for (const o of L.ob.filter(o => o.u >= 80 && o.u < 160)) { const c = col(o.u);
    if (o.kind === "ice") S(c, 0);
    else if (o.kind === "barrier") { B(c, 0); B(c, 1); S(c, 2); }
    else if (o.kind === "plat") span(o.u, o.u + o.len, k => B(k, 1));
    else if (o.kind === "tower") span(o.u, o.u + o.len, k => { for (let r = 0; r < 4; r++) B(k, r); }); }
  O.push("// Wave slalom"); portal("wave portal", 162); span(163, 232, c => B(c, 8));
  const wall = (c, lo, hi) => { for (let r = 0; r < 8; r++) if (r < lo || r > hi) B(c, r); };
  for (const o of L.ob.filter(o => o.u >= 160 && o.u < 232)) {
    if (o.kind === "gate") { const m = o.gy * 8, h = o.gw * 8 / 2; wall(col(o.u), Math.round(m - h), Math.round(m + h) - 1); }
    else if (o.kind === "chute") { const len = o.u1 - o.u0;
      span(o.u0, o.u1, c => { const t = (c - col(o.u0)) / SC, m = (o.a + t * o.sl) * 8; wall(c, Math.max(0, Math.round(m - 2)), Math.min(7, Math.round(m + 1))); });
      for (const s of o.sh || []) { const c = col(o.u0 + s.du), m = (o.a + s.du * o.sl) * 8; if (s.top) S(c, Math.min(7, Math.round(m + 1)), true); else S(c, Math.max(0, Math.round(m - 2))); } } }
  O.push("// Bank carve"); portal("cube portal", 233);
  for (const o of L.ob.filter(o => o.u >= 232 && o.u < 320 && o.kind === "ice")) { S(col(o.u), 0); if (o.len > 2) S(col(o.u) + 1, 0); }
  O.push("// Classic ball"); portal("ball portal", 321);
  for (const q of L.cells.filter(q => q.c >= 320)) { const a = col(q.c), b = Math.max(a + 1, col(q.c + 1));
    if (q.t === "block") for (let c = a; c < b; c++) B(c, q.r); else if (q.t === "spike") S(a, q.r, q.r >= 2); }
  // the grid edits in the other events (his own, from the sketch's editor)
  for (const q of L.cells.filter(q => q.c < 320)) if (q.t === "block") B(col(q.c), q.r); else if (q.t === "spike") S(col(q.c), q.r);
  return { name: "Snow Games", title: "GDLM Snow Games", desc: "The Snow Games sketch's run in 2D: ball, robot, wave, cube, ball. Made by evgiz0r, with Claude",
    speed: "1x", objects: O };
}
// the empty run: the events' spans and corridor heights as spec() lays them out (ball 5 rows, robot / cube 5, wave 8, classic
// ball 3), each + room, a block floor at row 0 under the play and a block roof over it; portals at their columns
function emptySpec(room) {
  const O = [], col = u => LEAD + Math.round(u * SC), B = (c, r) => O.push(["block", c, r]);
  const ev = [["Ball hike", "ball portal", -2, 80, 5], ["Robot stunt", "robot portal", 81, 160, 5], ["Wave slalom", "wave portal", 162, 232, 8],
    ["Bank carve", "cube portal", 233, 320, 5], ["Classic ball", "ball portal", 321, 382, 3]];
  O.push(["slope", col(-2) - 2, 0]);   // the cube walks up onto the first floor, no jump into the step (Evgeni 2026-12-03)
  for (const [name, portal, u0, u1, rows] of ev) { const top = rows + room + 1;
    // free mode (portal key 111): no invisible band, the drawn floor and roof are the walls; the camera zooms out to show them
    const free = /ball|wave|ship|ufo|spider|swing/.test(portal), z = Math.min(1, +(300 / ((top + 1) * 30)).toFixed(2));
    O.push("// " + name + ": rows 1-" + (top - 1) + " free"); O.push(free ? [portal, col(u0) - 1, 2, { props: { 111: "1" } }] : [portal, col(u0) - 1, 2]);
    O.push(["zoom", col(u0) - 3, { to: z }]);
    for (let c = col(u0) - 1; c < col(u1); c++) { B(c, 0); B(c, top); } }
  return { name: "Snow Games empty", title: "GDLM Snow Games empty", desc: "The Snow Games run with nothing in it: floor, roof and portals. Made by evgiz0r, with Claude",
    speed: "1x", objects: O };
}
(async () => { if (process.argv.includes("--empty")) { const sp = emptySpec(+arg("--room", 3)), out = path.join(ROOT, "specs", "snow_games_empty.json");
    fs.writeFileSync(out, JSON.stringify(sp, null, 1)); console.log(`${path.relative(ROOT, out)}: ${sp.objects.length} objects`); return; }
  const f = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null;
  const L = f ? JSON.parse(fs.readFileSync(f, "utf8")) : await sketchLayout();
  const sp = spec(L), out = path.join(ROOT, "specs", "snow_games.json");
  fs.writeFileSync(out, JSON.stringify(sp, null, 1)); console.log(`${path.relative(ROOT, out)}: ${sp.objects.length} objects from ${L.ob.length} obstacles + ${L.cells.length} cells`);
})();
