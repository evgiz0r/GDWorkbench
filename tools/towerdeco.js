// node tools/towerdeco.js  -- used by tools/towerlab.js --side faces (GDLM 89 v4); require("./towerdeco.js").deco(L, z, r)
//
// THE TOWER'S DECO PASS (Evgeni 2026-11-30: "the current tower is just the gameplay not the intended deco right? i do want
// some nice block and structures designs and effects. this song is very hype so decently big effects would be nice").
// The long tower (towergen o.long) is a staircase of rooms, so level x only goes forward and every x trigger fires on its
// own floor: the standard deco tools apply floor by floor, the floor being a section.
//   structures   tools/structdeco.js pass, one design theme per floor by its difficulty face: normal = toxic (green),
//                hard = temple (gold), harder = hellgate in fire orange, insane = void (violet), demon = hellgate charred
//                red; designs on whole structures, 3D, insides, holders kept off the route, the hazards dressed in the
//                same palette, the calm block lights. Each floor its own channel block (ch0 / hazCh0 below).
//   on the song  (the song is one unbroken Sheol: level time t = song time - kA13)
//     every take-off and landing a ring in the floor's light (effects contactFlash), glow dots along the path (pathGlow);
//     from the drop (67.99 s, floor 3) on: the sky swells toward the floor's light on every beat (beatFlash), the room's
//     glow lines flare on every bar's downbeat, a zoom punch on every bar (from the tower's 0.8, back to it);
//     each floor's first downbeat: a shake and a camera breath (bigger on the drop and on the demon floor).
// Deco only: the gameplay and the route never change.
"use strict";
const SDK = require("./structdeco.js"), FX = require("./effects.js"), K = require("./scenekit.js");
const THEMES = { normal: { theme: "toxic" }, hard: { theme: "temple" }, harder: { theme: "hellgate", pal: "fire", fire: 0 },
  insane: { theme: "void" }, extreme: { theme: "hellgate", fire: 2 }, easy: { theme: "frost" } };
const KIND = ["groove", "build", "drop", "drop", "drop"];
const CH0 = [700, 710, 720, 730, 740], HAZ0 = [750, 757, 764, 771, 778];

// THE SUMMIT (DESIGN_RULES.md "Endings": never black, the last scene keeps going; rules.js "ending" on v5: after the demon
// floor the cube ran out on one row of blocks under the demon sky, near black, 9% of the view drawn): the run-out past the top
// room is the tower's roof -- a solid mass under the lane in the top floor's block colour with its light line on top, the sky
// lifted from the demon black to a deep lit red, and light pillars along it that breathe on every beat to the end.
//   summit({x0, xs, x1, y, F, light, sky, beats: [{x}], g}) -> objects; x0..x1 the run-out past the top room, xs where the sky
//   lifts (the top floor's last bar), y the lane's top (the cube's feet)
function summit(o) {
  const out = [], ch = 600 + o.F - 1, L1 = 620 + o.F - 1, GL = 640 + o.F - 1, g = o.g || 9930;
  const busy = new Set((o.objects || []).filter(q => q.id === 1 && q.y < o.y - 30 && q.y > o.y - 300).map(q => Math.floor(q.x / 30)));
  for (let x = o.x0 + 15; x < o.x1; x += 30) if (!busy.has(Math.floor(x / 30))) for (let r = 1; r <= 8; r++)
    out.push({ id: 1, x, y: o.y - 15 - 30 * r, rot: 0, flipX: false, flipY: false, props: { "21": String(ch), "96": "1" } });
  const w = (o.x1 - o.x0) / 30;
  out.push(K.obj(211, (o.x0 + o.x1) / 2, o.y + 1, { ch: L1, sx: w, sy: 0.07, zo: -2 }), K.obj(211, (o.x0 + o.x1) / 2, o.y + 4, { ch: GL, sx: w, sy: 0.3, zo: -4 }));
  const lit = o.sky.map((v, i) => Math.min(255, Math.round(v * 0.4 + o.light[i] * 0.32)));
  const xs = o.xs ?? o.x0;
  out.push(FX.T.colour(xs, 1000, lit, 1.5), FX.T.colour(xs, 1001, o.sky.map(v => Math.round(v * 0.8)), 1.5));
  // the pillars: tall soft bars of light behind the play (B3), in a group that breathes on the beats
  for (let x = o.x0 + 60; x < o.x1; x += 150)
    out.push(K.obj(211, x, o.y + 150, { ch: GL, z: "B3", zo: -6, sx: 0.6, sy: 10, groups: [g] }), K.obj(211, x, o.y + 150, { ch: L1, z: "B3", zo: -5, sx: 0.08, sy: 10, groups: [g] }));
  out.push(FX.T.alpha(o.x0 - 300, g, 0.35, 0));
  for (const b of o.beats) if (b.x < o.x1 - 20) out.push(FX.T.alpha(b.x, g, 1, 0.05), FX.T.alpha(b.x + 12, g, 0.35, 0.4));
  return out;
}

function deco(L, z, r, o = {}) {
  const room = z.room, F = room.F, W = room.W, song = z.song, off = room.songOffset, notes = [];
  const faces = (z.tiers || []).map((t, k) => room.theme ? room.theme.face(k) : "normal");
  const col0 = k => L.x0 / 30 + k * W;   // floor k's first level column
  // 1. structures, floor by floor (no theme props / hell ladder: those draw at ground height; the skies are the tower's own)
  const sections = faces.map((f, k) => Object.assign({ from: col0(k) }, THEMES[f] || THEMES.normal, { ladder: "none", props: [], skies: [] }));
  const events = L.events ? L.events(12) : L.ticks.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 12, type: "release" }]);
  const spec = { grid: { bpm: song.bpm, t0: song.t0 }, offset: off, sectionsInfo: sections.map((s, k) => ({ from: s.from, kind: KIND[k] || "drop" })) };
  const P = SDK.pass({ objects: L.objects, header: L.header }, events, { sections, ch0: CH0, hazCh0: HAZ0, maxLooks: F, holders: "chain", backdrops: false }, spec);
  notes.push(...P.notes);
  let header = P.header; const out = P.objects.slice();
  // 2. effects on the song, on the route's own path
  const path = r.path.map(s => { const [X, Y] = require("./io.js").GD.worldXY(s); return { x: X, y: Y, grounded: s.grounded }; });
  const per = 60 / song.bpm, grid = { t0: song.t0 - off, period: per }, ctx = FX.context({ path, grid, notes: [], ch0: 790, group0: 5001 });
  const HUE = { normal: 130, hard: 45, harder: 20, insane: 300, extreme: 355, easy: 200 };
  const light = k => room.theme ? room.theme.col(k)[2] : [255, 255, 255], sky = k => room.theme ? room.theme.col(k)[0] : [20, 20, 30];
  const zoom0 = room.long.zoom ?? 0.8, BARS = room.long.bars, bar = 4 * per;
  const T = FX.T, xAt = ctx.xAt;
  for (let k = 0; k < F; k++) {
    const t0 = song.starts[k] - off, t1 = t0 + (BARS - 1) * bar - 0.05, big = k >= 2;
    ctx.setHue(HUE[faces[k]] ?? 265);
    out.push(...FX.contactFlash(ctx, { t0, t1, rgb: light(k), size: big ? 0.5 : 0.4 }));
    out.push(...FX.pathGlow(ctx, { t0, t1, rgb: light(k), every: big ? 18 : 26 }));
    // the floor's first downbeat: a shake and a breath of the camera (from the tower's zoom, back to it)
    const s = k === 2 ? 1.4 : k === F - 1 ? 1.2 : 0.7, x = xAt(t0);
    out.push(T.shake(x, 2 * s, 0.35), T.zoom(x, +(zoom0 * (1 - 0.08 * s)).toFixed(3), 0.3), T.zoom(xAt(t0 + 0.45), zoom0, 1.4));
    if (!big) continue;
    out.push(...FX.beatFlash(ctx, { t0: t0 + per, t1, every: 1, amount: 0.22 + 0.05 * (k - 2), back: sky(k), rgb: light(k) }));
    for (const tb of ctx.beats(t0 + bar, t1, 4)) {   // every bar's downbeat: the glow lines flare, the camera punches in
      const xb = xAt(tb), G = 640 + k, L1 = 620 + k;
      out.push(T.colour(xb, G, light(k).map(v => Math.min(255, v + 60)), 0.05, 0.85), T.colour(xAt(tb + 0.06), G, light(k), bar * 0.6, 0.3));
      out.push(T.colour(xb, L1, [255, 255, 255], 0.04), T.colour(xAt(tb + 0.05), L1, light(k), per * 1.5));
      out.push(T.zoom(xb, +(zoom0 * 1.06).toFixed(3), 0.05), T.zoom(xAt(tb + 0.07), zoom0, per * 1.2));
    }
  }
  // 3. A SIGN AT EACH FLOOR'S DOOR (Evgeni 2026-11-30: "lets a sign on the tower on floor entrance"): tools/levelsigns.js, hung
  // over the run-in as the player comes through the door -- "FLOOR 2" over the face's name ("HARD"), in the floor's own
  // colours (plate the floor's sky, frame and words its light), sized for the tower's zoom, riding the camera ~2.5 s so it is
  // read before the 3-2-1 ends. It replaces the door's small plated labels (towergen longRunIn, room.doorSigns)
  if (room.theme && o.signs !== false) { const SG = require("./levelsigns.js");
    // when the player is in floor k's room: the teleport landings (an x / y jump on the route); the sign comes in after it
    const lands = [0]; for (let i = 1; i < path.length; i++) if (Math.abs(path[i].x - path[i - 1].x) > 200 || Math.abs(path[i].y - path[i - 1].y) > 200) lands.push(i / 240);
    // v6.2 (Evgeni on v6.1: "the floor number is in my icon"): the sign rides the camera in the HUD's row (205 over the
    // camera's bottom, as the hearts, which GD showed right) and ahead of the player (+260: right of the hearts, off the path)
    const CAMm = require("../lib/camera.js"), camE = new Float64Array(path.length); { let c = null; for (let i = 0; i < path.length; i++) { const w = CAMm.want(r.path[i], { look: true }); c = c == null ? w : CAMm.ease(c, w, 1 / 240, r.path[i], true); camE[i] = c; } }
    const ix = t => Math.max(0, Math.min(path.length - 1, Math.round(t * 240))), camAt = t => Math.round(camE[ix(t)]), xAtS = t => path[ix(t)].x;
    // its moment: after the landing, once the camera has settled there (the lock keeps the offset it had)
    const ts = (k, tl) => { let i = ix(Math.max(k === 0 ? 2.6 : 0, tl + 1.6)); while (i < path.length - 1 && (Math.abs(camE[i] - CAMm.want(r.path[i], { look: true })) > 6 || Math.abs(camE[i] - camE[Math.max(0, i - 24)]) > 3)) i++; return i / 240; };
    const landY = t => { const i = Math.min(path.length - 1, Math.round((t + 0.3) * 240)); return path[i].y; };
    for (let k = 0; k < F; k++) { const t0 = song.starts[k] - off, rgb = light(k), dk = sky(k).map(v => Math.round(v * 0.45)), tl = lands[k] ?? Math.max(0, t0 - bar);
      const kit = SG.kit({ g0: 9600 + k * 20, ch0: 1180 + k * 6, palette: { plate: dk, frame: rgb, text: rgb.map(v => Math.min(255, Math.round(v * 0.35 + 255 * 0.65))), glow: rgb, chain: sky(k).map(v => Math.round(v * 0.7)) } });
      out.push(...kit.sign(ctx, { t: ts(k, tl), text: "FLOOR " + (k + 1), sub: room.theme.name(k), style: "hang", zoom: zoom0, hold: 2.6, size: 0.55, x: xAtS(ts(k, tl)) + 260, y: camAt(ts(k, tl)) + 180, objects: L.objects }));   // v7: in the hearts' row, 260 ahead of the player and camera-locked (v6.1 sat on his icon: loosetext ON PATH); +180 keeps clear of the progress bar as the view jitters
      header = kit.header(header); }
    notes.push(`signs: ${F} door signs (tools/levelsigns.js)`); }
  out.push(...ctx.prelude()); header = ctx.header(header);
  // the run out of the top room reaches past the last deco (GD's own ground lies everywhere at y 0: a run that ends short
  // drops the cube 40 rows at the end)
  const lastX = Math.max(...L.objects.concat(out).map(m => m.x)), exitY = (F - 1) * room.P * 30, runEnd = L.end;
  // THE SIGNATURE (CLAUDE.md: every level, quiet, the last 5 s, riding with the camera), at the top floor's height
  const SIG = require("./signature.js"), tx = s => path[Math.min(path.length - 1, Math.max(0, Math.round(s * 240)))].x;
  const tOfX = x => { const i = path.findIndex(p => p.x >= x); return (i < 0 ? path.length - 1 : i) / 240; };
  header = SIG.header(header, { shirt: light(F - 1) });
  out.push(...SIG.overlay({ endX: Math.min(lastX, path[path.length - 1].x), xOfT: tx, tOfX, secs: 5, cam: exitY, shirt: light(F - 1) }));
  for (let x = runEnd + 15; x < lastX + 120; x += 30) L.objects.push({ id: 1, x, y: exitY - 15, rot: 0, flipX: false, flipY: false, props: { "21": String(600 + F - 1), "96": "1" } });
  { const tEndF = song.starts[F - 1] - off + (BARS - 1) * bar, x0 = runEnd, xs = Math.min(runEnd, xAt(tEndF)), tEnd = (path.length - 1) / 240;
    out.push(...summit({ objects: L.objects, x0, xs, x1: lastX + 120, y: exitY, F, light: light(F - 1), sky: sky(F - 1), beats: ctx.beats(tEndF, tEnd + 2, 1).map(t => ({ x: xAt(t) })) })); }
  // no GD glow sprite round dressed blocks (structdeco.apply's rule: the design covers the block, the glow would blur it)
  const GLOWS = new Set([1, 2, 3, 4, 6, 7, 40, 1903]);
  for (const b of L.objects) if (GLOWS.has(b.id)) { b.props = b.props || {}; b.props[96] = "1"; }
  notes.push(`effects: ${F} floors, rings + path glow everywhere, beat swell + bar flares + zoom punches from the drop`);
  return { objects: out, header, notes };
}
module.exports = { deco, summit, THEMES };
if (require.main === module) console.log("used by tools/towerlab.js --side faces; THEMES:", JSON.stringify(THEMES));
