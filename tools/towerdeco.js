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
//     glow lines flare on every bar's downbeat (no zoom punches since v9: they made the camera and the HUD jumpy);
//     each floor's first downbeat: a shake and a camera breath (bigger on the drop and on the demon floor).
// Deco only: the gameplay and the route never change.
"use strict";
const SDK = require("./structdeco.js"), FX = require("./effects.js"), K = require("./scenekit.js");
const THEMES = { normal: { theme: "toxic" }, hard: { theme: "temple" }, harder: { theme: "hellgate", pal: "fire", fire: 0 },
  insane: { theme: "void" }, extreme: { theme: "hellgate", fire: 2 }, easy: { theme: "frost" } };
const KIND = ["groove", "build", "drop", "drop", "drop"];
const DF = require("./diffface.js");
// the tower's words at each door (Evgeni 2026-11-30, his own lines; the last one at the summit with the trophy)
const TAUNTS = [["THERE IS MUCH MORE TO CLIMB", null], ["THE TOWER WILL DEFEAT YOU", null], ["WHERE DO YOU THINK YOU ARE GOING?", null],
  ["YOU ARE A SKILLED GD PLAYER,", "BUT THIS IS THE END!"]];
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
  // v8: the mass is deco (no GD grid blocks: tools/bareblocks.js), from 25 columns back under the top room to the end, over the
  // run's own lane blocks too; dark courses of stone with light seams, riding with the summit when it holds still
  const m0 = o.x0 - 750, mw = (o.x1 - m0) / 30, mx = (m0 + o.x1) / 2;
  out.push(K.obj(211, mx, o.y - 135, { ch, z: "T1", zo: 6, sx: mw, sy: 9 }));
  for (let r = 1; r <= 4; r++) out.push(K.obj(211, mx, o.y - 60 * r, { ch: L1, z: "T1", zo: 7, sx: mw, sy: 0.05 }));
  for (let x = m0 + 45, i = 0; x < o.x1; x += 90, i++) for (let r = 0; r < 4; r++) out.push(K.obj(211, x + (r % 2 ? 45 : 0), o.y - 30 - 60 * r, { ch: L1, z: "T1", zo: 7, sx: 0.05, sy: 2 }));
  void busy;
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
  // v8: far spires of the towers around, dark against the lit sky (B4), so the top is a place, not a bare roof (endscene EMPTY)
  const sp = [-0.35, -0.1, 0.2, 0.5, 0.8, 1.1, 1.4, 1.75]; sp.forEach((f, i) => { const x = o.x0 + 200 + f * 600, h = 200 + ((i * 97) % 5) * 45, w = 50 + ((i * 53) % 3) * 20;
    out.push(K.obj(211, x, o.y - 40 + h / 2, { ch: o.spireCh || ch, z: "B4", zo: -9, sx: w / 30, sy: h / 30 }), K.obj(211, x, o.y - 40 + h + 18, { ch: o.spireCh || ch, z: "B4", zo: -9, sx: w * 0.55 / 30, sy: 1.2, rot: 45 }),
      K.obj(1764, x, o.y - 40 + h - 30, { ch: L1, z: "B4", zo: -8, s: 0.6, groups: [g] })); });
  // v8 (endscene WALK: "the gameplay is over but the world still scrolls by"): from o.lockX the summit rides with the player, so
  // the top of the tower holds still around it to the end (only the lane under its feet runs)
  if (o.lockX != null) { const G2 = o.lockG || 9939; for (const q of out) if (q.id !== 899 && q.id !== 1007 && q.id !== 901) { q.props = q.props || {}; q.props[57] = q.props[57] ? q.props[57] + "." + G2 : String(G2); }
    out.push(FX.T.lockPlayer(o.lockX, G2, o.lockSecs || 20)); }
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
  // AN OBJECT BUDGET (GD caps a level at 40k objects; GDLM 111 came out at 87.9k): the effects first, at an effects level
  // fl (0 full, 1 rings 0.35 s apart and half the path glow, 2 rings 0.7 s apart with no glow sprite and a third of it, 3 no
  // rings or path glow: the beat swell and bar flares only), then the structure deco pass (tools/structdeco.js detail levels)
  // with what is left; the first fl whose pass keeps 3D blocks AND 3D hazards (detail level 8 or under) wins, else the richest.
  // o.budget (default tools/levelbudget.js MARGIN_OBJ) counts the whole level; o.reserve = what towerlab adds after the deco
  // (seal blocks, gate portals, doors, lives: 3539 and 4361 in two GDLM 111 builds, 2026-12-09: the high one) less what tools/thin.js takes out after: the block
  // insides it will hollow (counted here) and its cull of deco never in view (574-693 there: 500 counted); o.budget false = none
  const BUD = o.budget === false ? null : (o.budget || require("./levelbudget.js").MARGIN_OBJ);
  const RES = o.reserve ?? Math.max(0, 4400 - 500 - require("./thin.js").hollow({ objects: L.objects }).size);
  const path = r.path.map(s => { const [X, Y] = require("./io.js").GD.worldXY(s); return { x: X, y: Y, grounded: s.grounded }; });
  const per = 60 / song.bpm, grid = { t0: song.t0 - off, period: per };
  const HUE = { normal: 130, hard: 45, harder: 20, insane: 300, extreme: 355, easy: 200 };
  const light = k => room.theme ? room.theme.col(k)[2] : [255, 255, 255], sky = k => room.theme ? room.theme.col(k)[0] : [20, 20, 30];
  const zoom0 = room.long.zoom ?? 0.8, BARS = room.long.bars, bar = 4 * per;
  const effects = fl => { const ctx = FX.context({ path, grid, notes: [], ch0: 790, group0: 5001 }), T = FX.T, xAt = ctx.xAt, fx = [];
    for (let k = 0; k < F; k++) {
      const t0 = song.starts[k] - off, t1 = t0 + (BARS - 1) * bar - 0.05, big = k >= 2;
      ctx.setHue(HUE[faces[k]] ?? 265);
      // v23 (Evgeni 2026-12-01 on v22, a screenshot: "some naked spikes"): GD draws spike rims and uncovered block edges in Obj
      // (1004), white by default -- each floor sets it to its own light at its start (tools/basecolour.js checks it)
      fx.push(T.colour(xAt(Math.max(0, t0 - 0.5)), 1004, light(k), 0));
      if (fl < 3) { fx.push(...FX.contactFlash(ctx, { t0, t1, rgb: light(k), size: big ? 0.5 : 0.4, gap: [0, 0.35, 0.7][fl], glow: fl < 2 }));
        fx.push(...FX.pathGlow(ctx, { t0, t1, rgb: light(k), every: (big ? 18 : 26) * [1, 2, 3][fl] })); }
      // the floor's first downbeat: a shake. NO ZOOM (v8 in GD, Evgeni 2026-11-30: "in the first floor already the camera went
      // janky"): every zoom slides the camera-locked HUD about the view's centre (tools/camzoom.js) and pumps the view while GD's
      // camera follows the cube; the tower holds its 0.7 (tools/camjank.js counts camera moves)
      const s = k === 2 ? 1.4 : k === F - 1 ? 1.2 : 0.7, x = xAt(t0);
      fx.push(T.shake(x, 2 * s, 0.35));
      if (!big) continue;
      fx.push(...FX.beatFlash(ctx, { t0: t0 + per, t1, every: 1, amount: 0.22 + 0.05 * (k - 2), back: sky(k), rgb: light(k) }));
      for (const tb of ctx.beats(t0 + bar, t1, 4)) {   // every bar's downbeat: the glow lines flare (the zoom punch is gone: see above)
        const xb = xAt(tb), G = 640 + k, L1 = 620 + k;
        fx.push(T.colour(xb, G, light(k).map(v => Math.min(255, v + 60)), 0.05, 0.85), T.colour(xAt(tb + 0.06), G, light(k), bar * 0.6, 0.3));
        fx.push(T.colour(xb, L1, [255, 255, 255], 0.04), T.colour(xAt(tb + 0.05), L1, light(k), per * 1.5));
      }
    }
    return { ctx, fx }; };
  let best = null;
  for (let fl = 0; fl <= (BUD ? 3 : 0); fl++) {
    const E = effects(fl), left = BUD ? BUD - RES - L.objects.length - E.fx.length : null;
    const P = SDK.pass({ objects: L.objects, header: L.header }, events, { sections, ch0: CH0, hazCh0: HAZ0, maxLooks: F, holders: "chain", backdrops: false, budget: left != null ? Math.max(0, left) : undefined }, spec);
    const lod = P.lod || 0, fits = left == null || P.objects.length <= left;
    if (!best || (fits && (!best.fits || lod < best.lod))) best = { P, E, fl, lod, fits };
    if (fits && lod <= 8) break; }
  const { P, E } = best, ctx = E.ctx, T = FX.T, xAt = ctx.xAt;
  notes.push(...P.notes);
  if (BUD) notes.push(`${best.fits ? "" : "!! "}object budget ${BUD} (reserve ${RES}): structure detail level ${best.lod}, effects level ${best.fl}, deco ${P.objects.length + E.fx.length} on ${L.objects.length} level objects`);
  let header = P.header; const out = P.objects.concat(E.fx);
  // 3. A SIGN AT EACH FLOOR'S DOOR (Evgeni 2026-11-30: "lets a sign on the tower on floor entrance"): tools/levelsigns.js, hung
  // over the run-in as the player comes through the door -- "FLOOR 2" over the face's name ("HARD"), in the floor's own
  // colours (plate the floor's sky, frame and words its light), sized for the tower's zoom, riding the camera ~2.5 s so it is
  // read before the 3-2-1 ends. It replaces the door's small plated labels (towergen longRunIn, room.doorSigns)
  let ix, camAt, xAtS;
  if (room.theme && o.signs !== false) { const SG = require("./levelsigns.js");
    // when the player is in floor k's room: the teleport landings (an x / y jump on the route); the sign comes in after it
    const lands = [0]; for (let i = 1; i < path.length; i++) if (Math.abs(path[i].x - path[i - 1].x) > 200 || Math.abs(path[i].y - path[i - 1].y) > 200) lands.push(i / 240);
    // v6.2 (Evgeni on v6.1: "the floor number is in my icon"): the sign rides the camera in the HUD's row (205 over the
    // camera's bottom, as the hearts, which GD showed right) and ahead of the player (+260: right of the hearts, off the path)
    const CAMm = require("../lib/camera.js"), camE = new Float64Array(path.length); { let c = null; for (let i = 0; i < path.length; i++) { const w = CAMm.want(r.path[i], { look: true }); c = c == null ? w : CAMm.ease(c, w, 1 / 240, r.path[i], true); camE[i] = c; } }
    ix = t => Math.max(0, Math.min(path.length - 1, Math.round(t * 240))); camAt = t => Math.round(camE[ix(t)]); xAtS = t => path[ix(t)].x;
    // its moment: after the landing, once the camera has settled there (the lock keeps the offset it had)
    const ts = (k, tl) => { let i = ix(Math.max(k === 0 ? 2.6 : 0, tl + 1.6, (tauntEnd[k] || 0) + 1.3)); while (i < path.length - 1 && (Math.abs(camE[i] - CAMm.want(r.path[i], { look: true })) > 6 || Math.abs(camE[i] - camE[Math.max(0, i - 24)]) > 3)) i++; return i / 240; };
    const landY = t => { const i = Math.min(path.length - 1, Math.round((t + 0.3) * 240)); return path[i].y; };
    const tauntEnd = {};
    for (let k = 0; k < F; k++) { const t0 = song.starts[k] - off, rgb = light(k), dk = sky(k).map(v => Math.round(v * 0.45)), tl = lands[k] ?? Math.max(0, t0 - bar);
      const kit = SG.kit({ g0: 9600 + k * 20, ch0: 1180 + k * 6, palette: { plate: dk, frame: rgb, text: rgb.map(v => Math.min(255, Math.round(v * 0.35 + 255 * 0.65))), glow: rgb, chain: sky(k).map(v => Math.round(v * 0.7)) } });
      // v8 (Evgeni on v7: "lets add the relevant difficulty face on each level on the start"): the floor's face (tools/diffface.js)
      // left of the plate, in the sign's group; its three colours on channels of its own
      const fch = { body: 1240 + k * 3, dark: 1241 + k * 3, white: 1242 + k * 3 };
      // (v7: in the hearts' row, ahead of the player and camera-locked -- v6.1 sat on his icon: loosetext ON PATH; +180 keeps clear
      // of the progress bar as the view jitters)
      // v8 (Evgeni 2026-11-30: "static UI of the floor instead of the signs at the start could be nice"): the floor and its face
      // go in the hearts' panel (lib/lives.js hudLabels / hudIcon, "FLOOR 3/5"); this sign only with o.floorSigns
      if (o.floorSigns) out.push(...kit.sign(ctx, { t: ts(k, tl), text: "FLOOR " + (k + 1), sub: room.theme.name(k), style: "hang", zoom: zoom0, hold: 2.6, size: 0.55, x: xAtS(ts(k, tl)) + 300, y: camAt(ts(k, tl)) + 180, objects: L.objects,
        icon: (cx, cy, R) => DF.face(faces[k], cx, cy, R, fch, { z: "T4", zo: 6 }) }));
      header = K.channels(header, DF.faceChannels(faces[k], fch));
      // v8 (Evgeni on v7: "lets do something like you have sign near each exit"): the tower talks at each door. The run-out to a
      // door is ~1 s, under the 1.5 s + 0.55 s a word a sign needs (loosetext SHORT), so it comes in 2 s before the door in the
      // top band of the view (over the progress bar's 18%, off the lane), rides the camera through the teleport and leaves on
      // the next floor before its FLOOR sign comes in (that one waits for it: tauntEnd)
      if (k < F - 1 && lands[k + 1] != null) { const tDoor = lands[k + 1] - 1 / 240, tq = Math.max(tl + 3, tDoor - 2.6), [ta, tb] = TAUNTS[k] || TAUNTS[TAUNTS.length - 1];
        // v14 (Evgeni on v13: "the texts each floor, they are flashing too fast. can we just put a sign in the end of each floor
        // ... no need to move it around or fade"): one still sign in the room before the door, in view for the floor's last
        // ~3 s (levelsigns p.still), in the open air over the lane (openY)
        const tS = Math.max(tl + 3, tDoor - 1.1);
        // v16 (Evgeni on v15: "the sign is off too, its too high. lets place it outside the tower on the right. we read when we go
        // into the door"): beside the door, outside the tower's right side, at the door's height
        const pd = path[Math.max(0, Math.min(path.length - 1, Math.round(tDoor * 240)))];
        { // v17 (signclear OVERLAP on v16: centred at the door + 190 the 600-wide sign reached back over the door, under its entry
          // rays): smaller, and its LEFT edge 60 right of the door, so the whole sign stands outside the tower and in the view
          const sg = kit.sign(ctx, { t: tS, text: ta, sub: tb, style: "plain", still: true, zoom: zoom0, size: 0.42, x: pd.x + 250, y: pd.y + 30, objects: L.objects });
          const vis = sg.filter(q => q.id === 211 || q.id === 914), x0 = vis.length ? Math.min(...vis.map(q => q.x - 15 * (+((q.props || {})[128] || (q.props || {})[32] || 1)))) : pd.x + 60;
          for (const q of sg) if ((require("./io.js").GD.objInfo(q.id) || {}).kind !== "trigger") q.x += pd.x + 60 - x0;
          out.push(...sg); }
        tauntEnd[k + 1] = tq + SG.readHold(ta, tb) + 1.2; }   // v8: held 0.6 s past its read time (loosetext SHORT by 0.2 s)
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
  const tEndL = (path.length - 1) / 240, tRunL = tOfX(L.end - (L.after ?? 10) * 30);   // v18: the signature in from the trophy's landing (a 4 s ending has no 5 s for it)
  out.push(...SIG.overlay({ endX: Math.min(lastX, path[path.length - 1].x), xOfT: tx, tOfX, secs: Math.max(2.5, Math.min(5, tEndL - tRunL - 0.8)), cam: exitY, shirt: light(F - 1), dx: o.trophy !== false ? 330 : undefined }));   // v15: right of the trophy (signclear OVERLAP)
  { const runOut = []; for (let x = runEnd + 15; x < lastX + 120; x += 30) { const b = { id: 1, x, y: exitY - 15, rot: 0, flipX: false, flipY: false, props: { "21": String(600 + F - 1), "96": "1" } }; L.objects.push(b); runOut.push(b); }
    // v16 (Evgeni on v15: "end ending has normal blocks too"): the run-out's floor wears the top floor's block design
    // the structure deco is in out (not yet in L.objects): dress against both, keep what it adds (v17: against L alone it found
    // no dressed block and the ending stayed plain)
    const lv = { header: L.header, objects: L.objects.concat(out) }, n0 = lv.objects.length; if (runOut.length) require("./dressblock.js").dressRun(lv, [{ x0: runOut[0].x, x1: runOut[runOut.length - 1].x, y: runOut[0].y }]); out.push(...lv.objects.slice(n0)); }   // v18: as one run (bareblocks GRID)
  { const tEndF = song.starts[F - 1] - off + (BARS - 1) * bar, x0 = runEnd - (L.after ?? 10) * 30, xs = Math.min(x0 + 300, xAt(tEndF)), tEnd = (path.length - 1) / 240;
    // THE TROPHY (Evgeni on v7: "the end of level is just regular blocks ... Lets do something that happens on top of towers.
    // like getting the treasure where there is a demon trophy", "you defeated the tower in the end")
    const TR = o.trophy !== false ? trophyFinale({ path, xAt, tOfX, beats: t0 => ctx.beats(t0, tEnd + 2, 1), x0, y: exitY, tEnd, light: light(F - 1), sky: sky(F - 1) }) : null;
    out.push(...summit({ objects: L.objects, x0, xs, x1: lastX + 120, y: exitY, F, light: light(F - 1), sky: sky(F - 1), beats: ctx.beats(tEndF, TR && TR.tCalm != null ? TR.tCalm : tEnd + 2, 1).map(t => ({ x: xAt(t) })),
      lockX: TR && TR.lockX, lockSecs: TR && TR.lockSecs }));
    if (TR) { out.push(...TR.objects); header = K.channels(header, TR.chans); notes.push(TR.note);
      if (TR.tSign != null) { const SG = require("./levelsigns.js"), kit = SG.kit({ g0: 9720, ch0: 1260, palette: { plate: [40, 6, 8], frame: [255, 200, 60], text: [255, 240, 200], glow: [255, 200, 60], chain: [120, 30, 20] } });
        out.push(...kit.sign(ctx, { t: TR.tSign, text: "YOU DEFEATED THE TOWER", style: "plain", zoom: zoom0, hold: TR.hold, size: 0.5, x: xAtS(TR.tSign) + Math.round(0.14 * 569 / zoom0), y: camAt(TR.tSign) + 330,   /* v15: centred in the view (it ran off the left edge: signclear OFFVIEW) */ objects: L.objects }));
        header = kit.header(header); } } }
  // no GD glow sprite round dressed blocks (structdeco.apply's rule: the design covers the block, the glow would blur it)
  const GLOWS = new Set([1, 2, 3, 4, 6, 7, 40, 1903]);
  for (const b of L.objects) if (GLOWS.has(b.id)) { b.props = b.props || {}; b.props[96] = "1"; }
  notes.push(`effects: ${F} floors, rings + path glow everywhere, beat swell + bar flares from the drop`);
  return { objects: out, header, notes };
}
// the demon trophy over the summit's run: it hangs ahead over the lane in a slow turning crown of rays, and as the player runs
// under it, a flash and a burst of coins -- it rises and rides along over the player to the end, breathing on every beat.
// -> {objects, chans, tSign, hold, note}
function trophyFinale(o) {
  const out = [], g = { all: 9740, rays: 9741, ctr: 9742, glow: 9743, coin: 9744, drop: 9755 }, ch = { gold: 1270, shade: 1271, dark: 1272, white: 1273, body: 1274, light: 1275 };
  const tRun = o.tOfX(o.x0), room = o.tEnd - tRun;
  if (room < 2.5) return { objects: [], chans: {}, tSign: null, note: `trophy: no room (${room.toFixed(1)} s of run-out)` };
  // v8.1 (endscene WALK): the summit holds still around the player from the room's exit (summit lockX), so the trophy comes TO
  // the player: it drops out of the sky in front of it in its crown of rays, lands, bursts, and stays there with it
  const tLock = tRun + 0.1, tGet = tRun + 0.8,   // v18: a 4 s ending, the trophy in by 0.8 s (was 1.3)
    xL = o.xAt(tLock), xT = xL + 130, yT = o.y + 105, S = 85, DROP = 420;
  // v15 (Evgeni on v13's ending: "the sign and the tropgy overlap"): a smaller trophy, nearer the player and lower, so the
  // signature fits on its right and "YOU DEFEATED THE TOWER" above it (tools/signclear.js OVERLAP)
  const all = [g.all], mk = (id, x, y, op) => K.obj(id, x, y + DROP, Object.assign({ z: "T3" }, op, { groups: all.concat(op.groups || []) }));
  out.push(mk(1764, xT, yT, { ch: ch.light, s: 6, zo: -4, groups: [g.glow] }));                      // the glow behind it
  out.push(mk(1764, xT, yT, { ch: ch.light, s: 0.3, zo: -3, groups: [g.ctr] }));                     // the rays' centre
  for (let i = 0; i < 12; i++) out.push(mk(211, xT, yT, { ch: ch.light, sx: 0.12, sy: 5.2, rot: i * 15, zo: -5, groups: [g.rays] }));
  for (const q of require("./diffface.js").trophy(xT, yT + DROP, S, ch, { z: "T3", groups: all })) out.push(q);
  // coins hidden in the cup, thrown out as it lands
  const coins = []; for (let i = 0; i < 10; i++) { const gc = g.coin + i; coins.push(gc); out.push(mk(497, xT, yT + 10, { ch: ch.gold, s: 0.32, zo: 8, groups: [gc] }), mk(497, xT, yT + 10, { ch: ch.white, s: 0.14, zo: 9, groups: [gc] })); }
  const T = FX.T, xa = o.xAt(Math.max(0, tRun - 2));
  out.push(T.alpha(xa - 5, g.glow, 0.45, 0), T.alpha(xa - 5, g.rays, 0.35, 0));
  for (const gc of coins) out.push(T.alpha(xa - 5, gc, 0, 0));
  out.push(K.rotate(xa, g.rays, 360 * Math.ceil((o.tEnd + 2 - tRun) / 12), o.tEnd + 2 - (tRun - 2), { centre: g.ctr }));
  out.push(T.lockPlayer(xL, g.all, o.tEnd - tLock + 25), T.move(xL + 1, g.all, 0, -DROP, tGet - tLock, 3));   // rides with the player, falls in
  const xg = o.xAt(tGet);
  out.push(T.shake(xg, 2, 0.3), T.alpha(xg, g.glow, 1, 0.05), T.alpha(o.xAt(tGet + 0.1), g.glow, 0.6, 0.8), T.alpha(xg, g.rays, 0.9, 0.1), T.alpha(o.xAt(tGet + 0.3), g.rays, 0.5, 1));
  coins.forEach((gc, i) => { const a = (20 + i * 14) * Math.PI / 180, d = 140 + (i % 3) * 40;
    out.push(T.alpha(xg, gc, 1, 0.05), T.move(xg + 1, gc, Math.round(d * Math.cos(a)) - 40, Math.round(d * Math.sin(a)), 0.7, 3), T.alpha(o.xAt(tGet + 0.45), gc, 0, 0.4)); });
  // then it settles (v10, Evgeni on v9: "it keeps moving too much on the top ... it should just stop or something"): the
  // pillars stop pulsing once it lands (summit beats end at tCalm), the glow breathes slowly, once every 4 beats, softly --
  // calm, not frozen (endscene STILL); the rays turn once per 12 s (was 6)
  const tCalm = tGet + 0.6;
  o.beats(tCalm).filter((_, i) => i % 4 === 0).forEach(tb => { const x = o.xAt(tb); out.push(T.alpha(x, g.glow, 0.8, 0.4), T.alpha(x + 40, g.glow, 0.6, 1.2)); });
  const chans = { [ch.gold]: { rgb: [255, 200, 60] }, [ch.shade]: { rgb: [205, 135, 35] }, [ch.dark]: { rgb: [40, 14, 10] }, [ch.white]: { rgb: [255, 250, 225] },
    [ch.body]: { rgb: require("./diffface.js").COLOURS.demon }, [ch.light]: { rgb: [255, 190, 80], blend: true } };
  const tSign = tGet + 0.3, hold = Math.max(1.6, Math.min(3.2, o.tEnd - 1.2 - tSign));   // v18: held to the end's last second (the signature beside it, not after it)   // v14: its 0.6 s fade ends before the 5 s signature
  return { objects: out, chans, tSign, hold, tCalm, lockX: o.xAt(tLock), lockSecs: o.tEnd - tLock + 25, note: `trophy: lands at ${tGet.toFixed(1)} s, ${(o.tEnd - tGet).toFixed(1)} s to the end` };
}
module.exports = { deco, summit, trophyFinale, THEMES };
if (require.main === module) console.log("used by tools/towerlab.js --side faces; THEMES:", JSON.stringify(THEMES));
