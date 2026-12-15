#!/usr/bin/env node
// node tools/realdream.js [--check] [--s 0.68]  -> levels/lab/gdlm_real_dream_lab.gdlvl + .probe.json + .planned.json
//
// THE RGB DREAM WITH REAL GAMEPLAY, lab of one dive (Evgeni 2026-12-13, on v22: "wouldnt it be easier to just zoom/use the
// actual game play, controlling the player ... i do feel we are losing the actual gameplay feel ... as you dont draw and
// feel exactly like the real icons"; he picked "Real play in each dream"). RECURSION.md "Real play".
//
// Only one world is live at a time, so the world you are in is REAL gameplay with your real icon; everything else is a
// picture: the dream ahead is a drawn preview in a window, the world you left is a frozen copy round the window.
//   red (outside) plays at zoom 1; the window = the green view drawn at scale S, fixed on the screen.
//   you jump up into the window: a 2902 teleport puts you in the real green world (far away in x), the zoom snaps to S,
//   so green's real objects land exactly where their drawing was. The only thing that jumps is your icon (x S).
//   round the window, red is a frozen copy at 1 / S (no touch, layer T2), riding with the camera.
//   at the end of green the camera stops; you run to the window's right edge and jump out through a second 2902 into
//   R2: a real copy of red's screen as you left it (zoom 1 again, you grow back), the frozen green window left behind.
// The camera is ours everywhere: static cameras (1914) on hidden aims that follow the player's x, a fixed y per world.
// Open (the lab's questions): does GD's static camera with a zoom keep the view centre on the aim; does a 2902 teleport
// with a same-tick zoom / camera snap show one clean frame; does the copy round the window stay put; screen jumps at the
// two teleports (frames at the shots below).
//
// In GD (his go): node tools/probe.js play file:levels/lab/gdlm_real_dream_lab.gdlvl --launch --events levels/lab/gdlm_real_dream_lab.probe.json
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), { GD, writeGdlvl } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const S = +arg("s", 0.68), NAME = "GDLM real dream lab", SONG = 644761, OFFSET = 15;
const OUT = path.join(ROOT, "levels/lab/gdlm_real_dream_lab.gdlvl");
const V1 = 311.58, TPS = 240, W1 = 569, H1 = 320;            // the view at zoom 1 (units), 1x speed
const BACK = 171, CYR = 130;                                  // red: player 171 from the view's left, the view's centre y 130 (ground 30 up)
const WIN = { x: 100, y: 80, w: S * W1, h: S * H1 };          // the window on the screen (from the bottom left)
const XG = 12000, XR2 = 24000;                                // where the green world and red's second part live
const r2 = v => String(+(+v).toFixed(3));
const o = (id, x, y, p = {}) => ({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(+x.toFixed(2)), 3: String(+y.toFixed(2)) }, p) });
const objs = [], trig = [];
let ty = 0; const TY = () => 1800 + 30 * (ty++ % 20);
const T = (id, x, p) => trig.push(o(id, x, TY(), Object.assign({ 36: "1" }, p)));

// colours: channels per world (sky, ground, block, spike, line); the preview and the frozen copies have their own
const PAL = { red: { sky: [70, 6, 18], gnd: [28, 2, 8], blk: [24, 2, 8], spk: [255, 215, 205], line: [255, 95, 85] },
  green: { sky: [6, 54, 30], gnd: [2, 22, 10], blk: [2, 20, 10], spk: [215, 255, 220], line: [90, 255, 130] } };
const CH = { red: 10, green: 20, prev: 30, ringR: 40, frozG: 50 };   // + 0 sky, 1 ground, 2 block, 3 spike, 4 line
const PARTS = ["sky", "gnd", "blk", "spk", "line"];
const G = { mach: 5, aim: 100, prev: 60, ring: 61, frozG: 62 };

// ---------- the worlds' layouts (x from the world's start, y from its ground) ----------
// red part 1: a short run with a few jumps, then the spikes under the window you jump in over
function redLayout() { const L = []; for (const x of [600, 1050, 1500]) L.push(["spk", x, 15]); L.push(["blk", 1890, 15], ["blk", 1920, 15], ["blk", 1920, 45]);
  for (const x of [2400, 2430]) L.push(["spk", x, 15]); return L; }
// green: a little more going on (a step up, a gap, spikes)
function greenLayout() { const L = []; for (const x of [450, 480]) L.push(["spk", x, 15]);
  for (let x = 900; x < 1200; x += 30) L.push(["blk", x, 15]); L.push(["spk", 1050, 45]);
  for (const x of [1500, 1530, 1560]) L.push(["spk", x, 15]); for (let x = 1900; x < 2100; x += 30) { L.push(["blk", x, 15]); L.push(["blk", x, 45]); } return L; }

// ---------- helpers ----------
function bars(x0, y0, x1, y1, ch, extra = {}, cell = 150) {   // a filled rectangle as 211 tiles (GD culls by centre: <=150)
  const out = [], nx = Math.max(1, Math.ceil((x1 - x0) / cell)), ny = Math.max(1, Math.ceil((y1 - y0) / cell)), w = (x1 - x0) / nx, h = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push(o(211, x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, Object.assign({ 128: r2(w / 30), 129: r2(h / 30), 21: String(ch) }, extra)));
  return out; }
const piece = (kind, x, y, ch0, extra = {}, sc = 1) => kind === "spk" ? o(8, x, y, Object.assign({ 21: String(ch0 + 3), 32: r2(sc) }, extra))
  : o(1, x, y, Object.assign({ 21: String(ch0 + 2), 32: r2(sc) }, extra));
// the world's own real objects at world origin X: ground bars (our own: GD's ground is hidden) + the layout
function realWorld(X, layout, ch0, x0, x1) {
  const out = bars(X + x0, -300, X + x1, 0, ch0 + 1, { 24: "3" }); out.push(...bars(X + x0, -3, X + x1, 0, ch0 + 4, { 24: "3", 25: "5" }, 150));
  for (const [k, x, y] of layout) out.push(piece(k, X + x, y, ch0));
  return out; }
// a picture of a world: its objects inside world rect R (x0, y0, x1, y1), mapped by f (world -> place), scaled sc, on
// channels ch0, made touch-free, with extra props; a sky plate behind and the ground drawn as bars
function picture(layout, wx0, R, f, sc, ch0, extra, skipRect) {
  const out = [], inR = (x, y) => x > R[0] - 15 && x < R[2] + 15 && y > R[1] - 15 && y < R[3] + 15;
  const [a, b] = f(R[0], R[1]), [c, d] = f(R[2], R[3]);
  const plate = (x0, y0, x1, y1) => out.push(...bars(x0, y0, x1, y1, ch0, Object.assign({}, extra, { 25: "1" })));
  if (!skipRect) { plate(a, b, c, d); }
  else { const [sx0, sy0, sx1, sy1] = skipRect;            // the frame round a hole (the window)
    plate(a, b, c, sy0); plate(a, sy1, c, d); plate(a, sy0, sx0, sy1); plate(sx1, sy0, c, sy1); }
  const [, gy] = f(R[0], 0);
  const gnd = (x0, x1) => { out.push(...bars(x0, b, x1, gy, ch0 + 1, Object.assign({}, extra, { 25: "2" }))); out.push(...bars(x0, gy - 3 * sc, x1, gy, ch0 + 4, Object.assign({}, extra, { 25: "3" }))); };
  if (!skipRect || skipRect[1] > gy) gnd(a, c); else { gnd(a, skipRect[0]); gnd(skipRect[2], c); }
  for (const [k, x, y] of layout) { const X = wx0 + x; if (!inR(X, y)) continue; const [u, v] = f(X, y);
    if (skipRect && u > skipRect[0] - 15 * sc && u < skipRect[2] + 15 * sc && v > skipRect[1] - 15 * sc && v < skipRect[3] + 15 * sc) continue;
    out.push(piece(k, u, v, ch0, Object.assign({ 121: "1", 25: "4" }, extra), sc)); }
  return out; }

// ---------- the plan: red part 1 -> window -> green -> out -> red part 2 ----------
const red = redLayout(), green = greenLayout();
const RED_END = 2900;                       // red part 1's ground ends past the jump in
// the jump in: over the spikes at 2400 / 2430, through a 2902 at the jump's top. Found with the sim below.
function solveRed() { const w0 = realWorld(0, red, CH.red, -600, RED_END); const wr = GD.makeWorld(w0.concat([o(1, RED_END + 600, -400)]), "kA2,0,kA4,0");
  const sol = GD.solve(wr); if (!sol.ok) throw new Error("red part 1 does not solve"); return sol.events; }
const redEv = solveRed();
const redPath = GD.run(GD.makeWorld(realWorld(0, red, CH.red, -600, RED_END).concat([o(1, RED_END + 600, -400)]), "kA2,0,kA4,0"), redEv).path;
// the last press (the jump over the window spikes): its top is where you go in
const lastPress = redEv.filter(e => e.type === "press").pop().tick;
let top = lastPress; for (let i = lastPress; i < redPath.length - 1 && redPath[i + 1].y >= redPath[i].y; i++) top = i + 1;
const TIN = top, PIN = redPath[TIN];                               // tick and state at the top of the jump in
const camR = px => [px + W1 / 2 - BACK, CYR];                      // red's view centre for player x
const scrR = (x, y, px) => { const [cx, cy] = camR(px); return [W1 / 2 + (x - cx), H1 / 2 + (y - cy)]; };   // red world -> screen
// green: the box seen through the window = a zoom-1 view of green with the player at the same screen x as in red
const BX = (BACK - WIN.x) / WIN.w;                                  // the player's place across the window
const camG = px => [px - BX * W1 + W1 / 2 + (W1 / 2 - (WIN.x + WIN.w / 2)) / S, -30 + H1 / 2 + (H1 / 2 - (WIN.y + WIN.h / 2)) / S];
// (green's view centre so that its box [px - BX W1, +W1] x [-30, H1 - 30] fills the window under zoom S)
const scrG = (x, y, cx, cy) => [W1 / 2 + (x - cx) * S, H1 / 2 + (y - cy) * S];
const [sxIn, syIn] = scrR(PIN.x, PIN.y, PIN.x);                     // where you are on the screen at the top of the jump
// green's landing spot: the same screen point under green's camera
const gx0 = XG; const [cgx0, cgy0] = camG(gx0);
const gyIn = cgy0 + (syIn - H1 / 2) / S;                            // green y that shows at syIn
// green's run, from the teleport's landing
const G_LEN = 2600, G_STOP = 2150;                                   // the camera stops at G_STOP (from XG); you run on to the window's edge
const boxR = px => px - BX * W1 + W1;                               // green box's right edge for camera at px
const EXIT_X = boxR(XG + G_STOP) - 110 - XG;                          // the ledge you jump out from, just inside the window's right edge
green.push(["spk", EXIT_X + 30, 15], ["spk", EXIT_X + 60, 15], ["spk", EXIT_X + 90, 15]);   // the jump out: over these, through the 2902
function greenWorld() { const out = realWorld(XG, green, CH.green, -300, EXIT_X + 400); return out; }

// ---------- build ----------
const tpIn = 900, tpOut = 901;   // groups of the teleport targets
// red part 1
objs.push(...realWorld(0, red, CH.red, -600, RED_END));
const portal = (x, y, tg, h) => o(2902, x, y, { 51: String(tg), 57: String(G.mach), 128: "1", 129: r2(h / 90), 121: "0" });
objs.push(portal(PIN.x, PIN.y, tpIn, 120));
objs.push(o(2064, XG, gyIn, { 57: tpIn + "." + G.mach }));
// green
objs.push(...greenWorld());
// the jump out: off the ledge at EXIT_X, through a 2902 above the drop
const gSol = GD.solve(GD.makeWorld(greenWorld().concat(bars(-300, -300, 0, 0, CH.green + 1), [o(2902, 0, 15, { 51: String(tpIn) }), o(2064, XG, gyIn, { 57: String(tpIn) })]), "kA2,0,kA4,0"));
if (!gSol.ok) throw new Error("green does not solve");
const gPath = GD.run(GD.makeWorld(greenWorld().concat(bars(-300, -300, 0, 0, CH.green + 1), [o(2902, 0, 15, { 51: String(tpIn) }), o(2064, XG, gyIn, { 57: String(tpIn) })]), "kA2,0,kA4,0"), gSol.events).path;
const gi0 = gPath.findIndex(s => s.x >= XG - 1);
// the jump out: its top past the ledge
const gPresses = gSol.events.filter(e => e.type === "press" && e.tick > gi0);
const outPress = gPresses[gPresses.length - 1];
let gTop = outPress.tick; for (let i = outPress.tick; i < gPath.length - 1 && gPath[i + 1].y >= gPath[i].y; i++) gTop = i + 1;
const POUT = gPath[gTop];
const [cgxS, cgyS] = camG(XG + G_STOP);                              // the stopped camera
const [sxOut, syOut] = scrG(POUT.x, POUT.y, cgxS, cgyS);
// red part 2: red's screen at the jump in, real again, shifted to XR2 so that you land at the same screen point
const shiftR2 = XR2 - PIN.x;                                         // red part 2 = red part 1's world moved by this
const [crx, cry] = camR(PIN.x);                                      // red's view at the jump in (frozen there)
const r2Land = [crx + shiftR2 + (sxOut - W1 / 2), cry + (syOut - H1 / 2)];
objs.push(portal(POUT.x, POUT.y, tpOut, 120));
objs.push(o(2064, r2Land[0], r2Land[1], { 57: tpOut + "." + G.mach }));
const redR2 = red.filter(([, x]) => x > PIN.x - W1).map(([k, x, y]) => [k, x + shiftR2, y]);
const R2_END = 1800;   // how far red part 2 runs past the landing
redR2.push(["spk", r2Land[0] + 700, 15], ["spk", r2Land[0] + 1150, 15], ["spk", r2Land[0] + 1180, 15]);
objs.push(...realWorld(0, redR2, CH.red, PIN.x + shiftR2 - W1, r2Land[0] + R2_END));

// ---------- pictures ----------
// the preview: green's box at the landing, drawn into the window in red; fixed on the screen (rides the player's x from PV_X)
const PV_X = PIN.x - 3.5 * V1;                                        // the window opens 3.5 s before the jump in
const s2w = (sx, sy, px) => { const [cx, cy] = camR(px); return [cx + sx - W1 / 2, cy + sy - H1 / 2]; };   // screen -> red world at player x px
const gBox = [XG - BX * W1, -30, XG - BX * W1 + W1, H1 - 30];
objs.push(...picture(green, XG, gBox, (x, y) => s2w(WIN.x + (x - gBox[0]) * S, WIN.y + (y - gBox[1]) * S, PV_X), S, CH.prev, { 57: String(G.prev), 24: "1" }));
// the frozen red round the window, while in green: red's screen at the jump in, mapped into green's view at the landing
const s2g = (sx, sy, cx, cy) => [cx + (sx - W1 / 2) / S, cy + (sy - H1 / 2) / S];
const LOCK_G = XG + 2;
const [cgL, cgLy] = camG(LOCK_G);
const redScreen = [crx - W1 / 2, cry - H1 / 2, crx + W1 / 2, cry + H1 / 2];
objs.push(...picture(red, 0, redScreen, (x, y) => s2g(W1 / 2 + (x - crx), H1 / 2 + (y - cry), cgL, cgLy), 1 / S, CH.ringR, { 57: String(G.ring), 24: "7" },
  [...s2g(WIN.x, WIN.y, cgL, cgLy), ...s2g(WIN.x + WIN.w, WIN.y + WIN.h, cgL, cgLy)]));
// the frozen green window in red part 2: green's box at the stop, where the window was
const gBoxS = [XG + G_STOP - BX * W1, -30, XG + G_STOP - BX * W1 + W1, H1 - 30];
const [crx2, cry2] = [crx + shiftR2, cry];
objs.push(...picture(green, XG, gBoxS, (x, y) => [crx2 - W1 / 2 + WIN.x + (x - gBoxS[0]) * S, cry2 - H1 / 2 + WIN.y + (y - gBoxS[1]) * S], S, CH.frozG, { 57: String(G.frozG), 24: "1" }));

// ---------- triggers ----------
// GD reads a colour trigger with no key 35 as opacity 0 (lab run 1: nothing drawn at all), so 35 is always written; the load
// colours (x -2) also go into the header (kS38), as the dream labs learned (v8)
const HDR = {};
const col = (x, ch, rgb, secs = 0) => { if (x < 0) HDR[ch] = rgb; return T(899, x, { 23: String(ch), 7: String(rgb[0]), 8: String(rgb[1]), 9: String(rgb[2]), 10: r2(secs), 35: "1" }); };
// load (x < 0): hide GD's ground, the machinery, red sky, every channel
T(2899, -2, { 161: "1", 195: "1" });
T(1007, -2, { 51: String(G.mach), 35: "0", 10: "0" });
col(-2, 1000, PAL.red.sky);
PARTS.forEach((p, i) => { col(-2, CH.red + i, PAL.red[p]); col(-2, CH.green + i, PAL.green[p]); col(-2, CH.ringR + i, PAL.red[p]); col(-2, CH.prev + i, PAL.red.sky); col(-2, CH.frozG + i, PAL.green[p]); });
// the window creeps in: its channels from red's sky to green's colours over 3 s
PARTS.forEach((p, i) => col(PV_X + 0.3 * V1, CH.prev + i, PAL.green[p], 3));
// the preview rides the player's x from PV_X to the jump in
const lockX = (x, g, secs) => T(901, x, { 51: String(g), 58: "1", 143: "1", 10: r2(secs) });
lockX(PV_X, G.prev, (PIN.x - 30 - PV_X) / V1);   // ends before the teleport: a lock to the player's x would carry it along the jump to green
T(1049, XG + 2, { 51: String(G.prev), 56: "0" });   // and the preview is switched off once you are in
// static cameras: aims every 0.25 s on the player's x (+ the view's offset), a fixed y per world
let ag = G.aim;
function camChain(x0, x1, cam, zoom, snap) {
  // one aim per stretch, eased linearly over it: the player runs at a steady speed, so the view slides with him in one
  // move (lab run 1 had an aim every 0.25 s: the view moved in steps)
  const n = 1;
  for (let i = 0; i < n; i++) { const xa = x0 + i * (x1 - x0) / n, xb = x0 + (i + 1) * (x1 - x0) / n, [cx, cy] = cam(xb), g = ag++;
    objs.push(o(211, cx, cy, { 57: g + "." + G.mach, 121: "1" }));
    trig.push(o(1914, i ? xa : x0 + 1, TY(), { 36: "1", 71: String(g), 10: r2(i || !snap ? (xb - xa) / V1 : 0), 30: "0", 85: "2" })); } }
// red part 1 (aims from the start; the first one snaps at x -2's neighbour)
{ const [cx, cy] = camR(-1); objs.push(o(211, cx, cy, { 57: ag + "." + G.mach, 121: "1" })); trig.push(o(1914, -2, TY(), { 36: "1", 71: String(ag++), 10: "0", 30: "0", 85: "2" })); }
camChain(0, PIN.x, camR, 1, false);
// green: the zoom and the camera snap on landing, red's sky -> green's, the frozen red rides the player's x till the stop
T(1913, XG + 2, { 371: r2(S), 10: "0" });
{ const [cx, cy] = camG(XG + 2); objs.push(o(211, cx, cy, { 57: ag + "." + G.mach, 121: "1" })); trig.push(o(1914, XG + 2, TY(), { 36: "1", 71: String(ag++), 10: "0", 30: "0", 85: "2" })); }
camChain(XG + 3, XG + G_STOP, camG, S, false);
col(XG + 2, 1000, PAL.green.sky);
lockX(LOCK_G, G.ring, (XG + G_STOP - LOCK_G) / V1);
// red part 2: zoom 1 and the view as it was at the jump in, then the camera eases onto you over 1.6 s; the frozen green
// window fades to red's sky over 1.2 s
const xL = r2Land[0];
T(1913, xL + 2, { 371: "1", 10: "0" });
{ const g = ag++; objs.push(o(211, crx2, cry2, { 57: g + "." + G.mach, 121: "1" })); trig.push(o(1914, xL + 2, TY(), { 36: "1", 71: String(g), 10: "0", 30: "0", 85: "2" })); }
{ const g = ag++, [cx, cy] = camR(xL + 3 + 1.6 * V1); objs.push(o(211, cx, cy, { 57: g + "." + G.mach, 121: "1" })); trig.push(o(1914, xL + 3, TY(), { 36: "1", 71: String(g), 10: "1.6", 30: "2", 85: "2" })); }
camChain(xL + 3 + 1.6 * V1, xL + R2_END, camR, 1, false);
col(xL + 2, 1000, PAL.red.sky);
PARTS.forEach((p, i) => col(xL + 0.3 * V1, CH.frozG + i, PAL.red.sky, 1.2));
objs.push(o(1, xL + R2_END + 400, -400));   // the level's end

// ---------- the route, checks, files ----------
const header = "kS38," + Object.entries(Object.assign({ 1001: [0, 0, 0] }, HDR)).map(([ch, c]) => `1_${c[0]}_2_${c[1]}_3_${c[2]}_11_255_12_255_13_255_4_-1_6_${ch}_7_1_15_1_18_0_8_1`).join("|") + ",kA2,0,kA4,0,kA13," + OFFSET;
const level = { header, objects: objs.concat(trig) };
const world = GD.makeWorld(level.objects, header);
const sol = GD.solve(world);
if (!sol.ok) throw new Error("the lab does not solve: " + (sol.why || "") + " at " + JSON.stringify(sol.dieAt && { x: Math.round(sol.dieAt.x), y: Math.round(sol.dieAt.y) }));
const run = GD.run(world, sol.events), pth = run.path;
const tIn = pth.findIndex(s => s.x >= XG - 50 && s.x < XG + G_LEN), tOut = pth.findIndex(s => s.x >= XR2 - W1);
const rep = { s: S, presses: sol.events.filter(e => e.type === "press").length, secs: +(pth.length / TPS).toFixed(2), dead: !!run.dead,
  jumpIn: +(tIn / TPS).toFixed(2), jumpOut: +(tOut / TPS).toFixed(2), screenIn: [Math.round(sxIn), Math.round(syIn)], screenOut: [Math.round(sxOut), Math.round(syOut)],
  objects: level.objects.length };
console.log(JSON.stringify(rep));
if (process.argv.includes("--check")) process.exit(0);
const base = require("./io.js").readGdlvl(path.join(ROOT, "levels/lab/gdlm_rgb_dream.gdlvl")).rec;
GD.setField(base, "k2", "s", NAME); GD.setField(base, "k45", "i", String(SONG));
writeGdlvl(OUT, base, level);
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: sol.events }));
const sh = [tIn - 24, tIn, tIn + 1, tIn + 24, tIn + 240, tOut - 24, tOut, tOut + 1, tOut + 48, tOut + 240].filter(t => t > 0 && t < pth.length);
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/realdream.js", attempts: 1,
  runs: [{ label: "route", events: sol.events }], watch: { groups: [G.prev, G.ring, G.frozG], every: 24, shots: sh, half: true },
  note: "real-play dream lab: static camera + zoom across two 2902 teleports; is the picture continuous at the jump in / out (shots round them)" }, null, 1));
console.log("wrote", path.relative(ROOT, OUT), "+ .planned.json + .probe.json; shots", sh.join(","));
