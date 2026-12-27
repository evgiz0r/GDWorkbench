// node tools/hudcheck.js <level.gdlvl ...> | all [--json]   -- is the HUD on screen, fixed in a corner, on top?
//
// Evgeni 2026-11-29, Hellgate with lives: "the lives are invisible ... on top of the deco on the corner"; lives v6-v8 had the
// hearts scroll away or sit off screen (groups past 9999, a camera lock before GD's first-attempt park). DESIGN_RULES.md
// section 4. A HUD = a group of 2+ drawn objects moved by a move trigger locked to the CAMERA's x (key 141), shown 2 s+ on the
// run, the lock lasting 20 s+ (or half the level), small (under 40% of the view across: no backdrop). From 0.9 s after its first lock (GD parks the camera ~0.65 s on the first attempt: tools/earlylock.js), while shown,
// 10 times a second, its members' place on screen (0..1 of GD's view, tools/sceneview.js):
//   OFFSCREEN  a fifth of its members or more outside the view for 0.3 s+
//   DRIFT      its centre moves more than 8% of the view across the run (it should be fixed)
//   CORNER     its centre is not in a corner (within 30% of an edge on both axes), judged while the zoom holds -- warn
//   WIDE       it spans over 40% of the view across (a corner piece reaching the middle)
//   UNDER      a drawn object on a higher layer overlaps one of its members (the HUD must be the top layer)
//   FIRSTCAM   a HUD lock before GD's first-attempt camera park ends (x 224.5 / start zoom): off on attempt 1 only
//   GAP        from the first HUD shown to the last, 0.3 s+ with no HUD copy on screen (a relock late after a door)
//   UIBLOT     a near-black disk in a UI group 1.5x+ wider than the icon on it (a face's ring read as a black blot)
//   TELEPORT   a teleport 200+ up or down with no HUD lock within 50 blocks after its exit (GD lost the tower's hearts there)
//   NARROW     whole on a 16:9 screen, cut on a 16:10 one (Evgeni 2026-12-27, the turning tower's year sign on the laptop: "a bit
//              out of screen"): GD keeps the height and shows 512 units across instead of 569. Everything pinned to the screen in
//              front of the play is looked at: huge HUDs, signs shown for a moment, the end signature and UI groups too
// What the sim cannot see: GD after a respawn teleport (LIVES.md v7/v8). check(file) -> {name, huds, issues}; rules.js "hud".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SV = require("./sceneview.js");
const VFX = require("../lib/vfx.js").VFX, CAM = require("../lib/camera.js");
const isSig = q => { const p = q.props || {}, ch = +(p[21] || 0), gs = String(p[57] || "").split(".").map(Number); return (ch >= 976 && ch <= 989) || gs.some(g => g >= 960 && g <= 969); };   // tools/signature.js: channels 976-989, groups 960-969

// UI-TRIGGER HUDs (LIVES.md v16; GDLM 99 UI lab, both rounds in GD 2026-11-30): a group made UI by a 3613 (51 = group, 71 =
// target, ref 385 2 / 386 6) is drawn at its offset from the target's centre, from the centre of an UNZOOMED 569 x 320 screen,
// fixed through zooms, camera offsets, teleports and restarts (r2: four panels at +-224 / +-115 sat at 2.5-18.5% / 4.5-23% from
// the corners, exactly). So it is checked from the level data alone: UIOFF (a member off that screen), UICORNER (centre not in a
// corner), UIWIDE (over 40% across). Only refs 2 / 6 are modelled (the others: unchecked).
// UIBLOT (Evgeni 2026-11-30 on TowerOfSkill's floor face: "these black pulses cover the ui its ugly"): a near-black disk in a
// UI group reaching 1.5x+ past the disk drawn over it at the same centre (an outline that swallows its icon).
function blots(mem, dark) {
  const R = q => +((q.props || {})[32] || 1) * 15, ch = q => +((q.props || {})[21] || 0), zo = q => +((q.props || {})[25] || 0), n = [];
  for (const d of mem.filter(q => (q.id === 497 || q.id === 1764) && dark.has(ch(q)))) {
    const top = mem.filter(q => q !== d && (q.id === 497 || q.id === 1764) && zo(q) > zo(d) && Math.hypot(q.x - d.x, q.y - d.y) < 2 && !dark.has(ch(q)));
    const big = top.length ? Math.max(...top.map(R)) : 0; if (big && R(d) > 1.5 * big) n.push(`${Math.round(R(d))} over ${Math.round(big)}`); }
  return n;
}
function uiCheck(objs, out, dark = new Set()) {
  const byG = new Map(); for (const q of objs) for (const g of String((q.props || {})[57] || "").split(".").filter(Boolean).map(Number)) { if (!byG.has(g)) byG.set(g, []); byG.get(g).push(q); }
  for (const t of objs.filter(q => q.id === 3613)) {
    const p = t.props || {}, g = +p[51], tg = +p[71], mem = (byG.get(g) || []).filter(q => q.id !== 3613), tgt = (byG.get(tg) || [])[0];
    if (!mem.length || !tgt) continue;
    if ((+p[385] || 2) !== 2 || (+p[386] || 6) !== 6) { out.huds.push({ g, ui: true, note: "refs other than 2 / 6: not modelled" }); continue; }
    const sx = q => (q.x - tgt.x + 284.5) / 569, sy = q => 1 - (q.y - tgt.y + 160) / 320;
    const xs = mem.map(sx), ys = mem.map(sy), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    out.huds.push({ g, ui: true, cx: +cx.toFixed(2), cy: +cy.toFixed(2) });
    if (mem.some(q => +((q.props || {})[128] || 1) >= 15)) { out.huds[out.huds.length - 1].cover = true; continue; }   // a full-screen cover (the respawn blackout)
    const off = mem.filter(q => sx(q) < 0 || sx(q) > 1 || sy(q) < 0 || sy(q) > 1).length;
    if (off) out.issues.push(`UIOFF: UI group ${g}: ${off} of ${mem.length} members off the screen`);
    if (mem.length >= 2 && !((cx < 0.3 || cx > 0.7) && (cy < 0.3 || cy > 0.7)) && mem.length < 400) out.issues.push(`UICORNER: UI group ${g} centred at ${Math.round(cx * 100)}% / ${Math.round(cy * 100)}% of the screen, not in a corner`);
    const bl = blots(mem, dark); if (bl.length) out.issues.push(`UIBLOT: UI group ${g}: ${bl.length} dark outline(s) swallowing their icon (radius ${bl[0]})`);
    if (Math.max(...xs) - Math.min(...xs) > 0.4 && mem.length < 400) out.issues.push(`UIWIDE: UI group ${g} spans ${Math.round((Math.max(...xs) - Math.min(...xs)) * 100)}% of the screen across`);
  }
}

// NARROW: pinned pieces in front of the play (T2 and up: T1 is the blocks' own layer, scenery too) whose outer edge is inside the 16:9 view but past a 16:10 one's. A group
// that reaches past both sides is a frame or a cover, meant to run off the screen; so is a piece past the 16:9 edge itself.
const FULL = CAM.WIDE_HW, NEAR = CAM.NARROW_HW;
function narrowUi(objs, out) {
  const byG = new Map(); for (const q of objs) for (const g of String((q.props || {})[57] || "").split(".").filter(Boolean).map(Number)) { if (!byG.has(g)) byG.set(g, []); byG.get(g).push(q); }
  for (const t of objs.filter(q => q.id === 3613)) { const p = t.props || {}, tgt = (byG.get(+p[71]) || [])[0], mem = (byG.get(+p[51]) || []).filter(q => q.id !== 3613); if (!tgt || (+p[385] || 2) !== 2) continue;
    const e = mem.map(q => [q.x - tgt.x - halfW(q), q.x - tgt.x + halfW(q)]), l = Math.min(...e.map(a => a[0])), r = Math.max(...e.map(a => a[1]));
    if (l < -NEAR && r > NEAR) continue;
    const cut = Math.max(-NEAR - l, r - NEAR); if (cut > 2) out.issues.push(`NARROW: UI group ${+p[51]}: ${Math.round(cut)} units cut on a 16:10 screen (keep it within ${NEAR} of the middle)`); }
}
// the still disks 1764 / 1765 are 8 units across at scale 1, not 30
function halfW(q) { const k = q.id === 1764 || q.id === 1765 ? 4 / 15 : 1, [w, h] = SV.sizeOf(q).map(v => v * k), a = (+q.rot || 0) * Math.PI / 180; return Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)); }
function narrow(P, out) {
  const { objs, V } = P, locked = new Set(); for (const e of V.events || []) if (e.kind === "move" && e.e && e.e.lockX) locked.add(+e.g);   // to the camera's x or the player's: both stand still on the screen
  if (!locked.size) return;
  const size = new Map(), mine = new Map(); for (const i of P.drawn) for (const g of V.groups[i] || []) size.set(+g, (size.get(+g) || 0) + 1);
  // each piece by the smallest group of 2+ it is in that the camera carries: one sign, not the whole sky it may ride with
  for (const i of P.drawn) { const gs = (V.groups[i] || []).map(Number); if (SV.zOf(objs[i]) < 7 || !gs.some(g => locked.has(g))) continue;
    const g = gs.filter(k => size.get(k) >= 2).sort((a, b) => size.get(a) - size.get(b))[0] ?? gs[0]; if (!mine.has(g)) mine.set(g, []); mine.get(g).push(i); }
  const worst = new Map();
  for (let t = 0.9; t <= P.endT; t += 0.25) { const st = P.state(t), v = P.view(t, st), z = 2 * FULL / (v.x1 - v.x0), mid = (v.x0 + v.x1) / 2;
    for (const [g, ms] of mine) { let l = Infinity, r = -Infinity; for (const i of ms) { if (P.alphaOf(i, st) <= 0.3) continue; const q = VFX.pose(V, st, objs[i], i); if (!q) continue; const x = (q.x - mid) * z, w = halfW(objs[i]) * z; if (x + w < -FULL || x - w > FULL) continue; l = Math.min(l, x - w); r = Math.max(r, x + w); }
      if (l === Infinity || (l < -NEAR && r > NEAR) || l < -FULL - 1 || r > FULL + 1) continue;
      const cut = Math.max(-NEAR - l, r - NEAR); if (cut <= 2) continue; const w = worst.get(g) || { n: ms.length, cut: 0, t0: t, s: 0, l: 1e9 };
      if (Math.abs(l - w.l) < 3) w.s += 0.25; w.l = l; if (cut > w.cut) w.cut = cut; worst.set(g, w); } }
  // held there, not on its way in or out
  const bad = [...worst].filter(([, w]) => w.s >= 0.75).sort((a, b) => b[1].cut * b[1].s - a[1].cut * a[1].s); if (!bad.length) return;
  const [g, w] = bad[0]; out.issues.push(`NARROW: ${bad.length} pinned group(s) cut on a 16:10 screen, worst group ${g} (${w.n} objects) by ${Math.round(w.cut)} units for ${w.s.toFixed(1)} s from ${w.t0.toFixed(1)} s (keep it within ${NEAR} of the middle)`);
}

function check(file, o = {}) {
  const P = SV.prepare(file, o), objs = P.objs, V = P.V, out = { name: P.R.name, file, huds: [], issues: [] };
  // groups locked to the camera's x, with the time of their first lock
  // a HUD stays: the lock lasts 20 s+ (or half the level); short camera locks are effects (screen blocks, blackouts, signs)
  const long = Math.min(20, 0.5 * P.endT), lockT = new Map();
  for (const e of V.events || []) if (e.kind === "move" && e.e && e.e.lockX && objs[e.src] && (objs[e.src].props || {})[141] === "1" && (e.dur < 0 || e.dur >= long)) { if (!lockT.has(e.g) || e.t < lockT.get(e.g)) lockT.set(e.g, e.t); }
  const dark = new Set(); for (const m of (((P.R.level.header || "").match(/kS38,([^,]*)/) || [])[1] || "").split("|")) { const kv = m.split("_"), f = {}; for (let i = 0; i + 1 < kv.length; i += 2) f[kv[i]] = +kv[i + 1]; if (f[6] && Math.max(f[1], f[2], f[3]) < 60) dark.add(f[6]); }
  uiCheck(objs, out, dark); narrowUi(objs, out); narrow(P, out);
  if (!lockT.size) return out;
  const memb = new Map(); for (const i of P.drawn) for (const g of V.groups[i] || []) if (lockT.has(+g)) { if (!memb.has(+g)) memb.set(+g, []); memb.get(+g).push(i); }
  // nested groups: keep the largest group per object (a heart inside the HUD counts once, by the HUD)
  const taken = new Set(), huds = [];
  for (const [g, ms] of [...memb].sort((a, b) => b[1].length - a[1].length)) { const m = ms.filter(i => !taken.has(i) && !isSig(objs[i])); if (m.length < 2) continue; m.forEach(i => taken.add(i));
    // a backdrop or screen layer locked to the camera is not a HUD: a HUD is small (under 40% of the view across)
    const xs = m.map(i => objs[i].x), ys = m.map(i => objs[i].y); if (m.length > 400 || Math.max(...xs) - Math.min(...xs) > 0.85 * (SV.BACK + SV.AHEAD) || Math.max(...ys) - Math.min(...ys) > 130 || m.some(i => SV.sizeOf(objs[i])[0] > 0.8 * (SV.BACK + SV.AHEAD))) continue;   // TowerOfSkill v8's hearts panel (154 objects, a 200-wide plate, 397 across) fell through the old 150 / 150 / 40% limits and was never checked
    huds.push({ g, ms: m, t0: lockT.get(g) + 0.9, span: Math.max(...xs) - Math.min(...xs) }); }
  const all = new Set(huds.flatMap(h => h.ms));
  // TELEPORT: GD's camera lock does not carry a HUD through a teleport to another height (TowerOfSkill v5.1 in GD, 2026-11-30:
  // the hearts gone from floor 2's door on). Every teleport (2902 -> its 2064) of 200+ units up or down needs a HUD lock within
  // 50 blocks after its exit (where the camera has settled) (lib/lives.js hudRelock). The sim's lock follows the camera, so this is static too.
  if (huds.length) { const locks = objs.filter(q => q.id === 901 && (q.props || {})[141] === "1" && huds.some(H => +(q.props || {})[51] === H.g)).map(q => q.x);
    const exits = new Map(); for (const q of objs) if (q.id === 2064) for (const g of String((q.props || {})[57] || "").split(".").filter(Boolean)) exits.set(g, q);
    const seen = new Set();
    for (const q of objs) { if (q.id !== 2902) continue; const e = exits.get(String((q.props || {})[51] || "")); if (!e || Math.abs(e.y - q.y) < 200) continue;
      const key = Math.round(e.x / 30) + ":" + Math.round(e.y / 300); if (seen.has(key)) continue; seen.add(key);
      if (!locks.some(x => x >= e.x - 30 && x <= e.x + 1500)) out.issues.push(`TELEPORT: the HUD is not locked again after the teleport to x ${Math.round(e.x)}, y ${Math.round(e.y)} (${Math.round(e.y - q.y)} up): GD drops it there`); } }
  // FIRSTCAM: GD parks the camera on the FIRST attempt until x 224.5 / zoom (tools/earlylock.js); a HUD locked before that keeps
  // the parked camera's offset and sits off its place on attempt 1 only (TowerOfSkill v9 at zoom 0.7: locked at x 280, 37 units
  // left; Evgeni: "this is on att 1 on tower / and att2"). The sim's camera has no park, so this is static.
  if (huds.length) for (const c of require("./earlylock.js").check(P.R.level)) if (huds.some(H => +c.group === H.g))
    out.issues.push(`FIRSTCAM: the HUD (group ${c.group}) locks at x ${c.x}, before GD's first-attempt camera park ends (x ${c.park} at zoom ${c.zoom}): ~${c.off} units off on attempt 1 only`);
  // GAP (Evgeni 2026-11-30 on TowerOfSkill v10: "can we make the lives and floor UI not to dissapear between levels ... or appear
  // faster after we spawn ... never disspaear in this level on a constant place on the screen"): from the first HUD shown to the
  // last, some copy must be on screen all the time; a stretch of 0.3 s+ with none (a relock waiting for the camera to settle
  // after a door) is a gap
  // GD drops a camera lock at a teleport 200+ up or down (TowerOfSkill v5.1, see TELEPORT below), so a copy locked before one is
  // not counted after it; the sim's lock would carry it
  const { GD } = require("./io.js"), tps = []; { let p0 = null; P.path.forEach((s, k) => { const w = GD.worldXY(s); if (p0 && Math.abs(w[1] - p0[1]) >= 200 && w[0] > 200) tps.push(k / P.TPS); p0 = w; }); }
  const lockTimes = new Map(); for (const e of V.events || []) if (e.kind === "move" && e.e && e.e.lockX) { const a = lockTimes.get(e.g) || []; a.push(e.t); lockTimes.set(e.g, a); }
  const carried = (H, t) => { const ls = (lockTimes.get(H.g) || []).filter(x => x <= t); if (!ls.length) return false; const l = Math.max(...ls); return !tps.some(T => T > l && T <= t); };
  if (huds.length) { const t0 = Math.min(...huds.map(H => H.t0)); let first = null, last = null, run = 0, runAt = 0; const gaps = [];
    for (let t = t0; t <= P.endT; t += 0.05) { const st = P.state(t), v = P.view(t, st), W = v.x1 - v.x0, Hh = v.y1 - v.y0;
      const on = huds.some(H => { if (!carried(H, t)) return false; const vis = H.ms.filter(i => P.alphaOf(i, st) > 0.3 && VFX.pose(V, st, objs[i], i) !== null); if (vis.length < 2) return false;
        const inn = vis.filter(i => { const q = VFX.pose(V, st, objs[i], i) || objs[i], x = (q.x - v.x0) / W, y = (q.y - v.y0) / Hh; return x >= 0 && x <= 1 && y >= 0 && y <= 1; }).length; return inn >= vis.length * 0.8; });
      if (on) { if (first == null) first = t; if (run >= 0.3 && last != null) gaps.push([runAt, run]); run = 0; last = t; } else if (first != null) { if (!run) runAt = t; run += 0.05; } }
    out.gapSecs = +gaps.reduce((a, g) => a + g[1], 0).toFixed(2);
    for (const [a, d] of gaps) out.issues.push(`GAP: no HUD on screen for ${d.toFixed(1)} s from ${a.toFixed(1)} s (it should stay on screen the whole level)`); }
  for (const H of huds) {
    let shown = 0, offRun = 0, offBest = 0, offAt = null, cx = [], cy = [], under = null;
    const z = Math.max(...H.ms.map(i => SV.zOf(objs[i])));
    for (let t = H.t0; t <= P.endT; t += 0.1) {
      const st = P.state(t), vis = H.ms.filter(i => P.alphaOf(i, st) > 0.3 && VFX.pose(V, st, objs[i], i) !== null);   // toggled off (a heart not held): not shown
      if (!vis.length) { offRun = 0; continue; }   // a HUD shows a few of its parts at a time (one digit of ten)
      shown += 0.1; const v = P.view(t, st), W = v.x1 - v.x0, Hh = v.y1 - v.y0;
      const pos = vis.map(i => VFX.pose(V, st, objs[i], i) || objs[i]), sx = pos.map(q => (q.x - v.x0) / W), sy = pos.map(q => (q.y - v.y0) / Hh);
      const out1 = sx.filter((x, j) => x < 0 || x > 1 || sy[j] < 0 || sy[j] > 1).length;
      offRun = out1 >= vis.length / 5 ? offRun + 0.1 : 0; if (offRun > offBest) { offBest = offRun; offAt = t; }
      // drift / corner while the zoom holds still (0.4 s): a zoom moves a camera-locked HUD on screen in GD too, about the view's
      // centre (tools/camzoom.js); a level that stays zoomed (TowerOfSkill at 0.7) is judged at its own zoom
      if (Math.abs((st.zoom || 1) - (P.state(Math.max(0, t - 0.4)).zoom || 1)) < 0.01) { cx.push(sx.reduce((a, b) => a + b, 0) / sx.length); cy.push(sy.reduce((a, b) => a + b, 0) / sy.length); }
      if (!under && Math.round(t * 10) % 10 === 0) for (const e of P.inView(t, st, v)) { if (all.has(e.i) || e.z <= z || objs[e.i].id === 914) continue;
        if (pos.some(q => Math.abs(q.x - e.q.x) < e.w && Math.abs(q.y - e.q.y) < e.h)) { under = { t, id: objs[e.i].id, z: e.z }; break; } }
    }
    if (shown < 2) continue;
    if (!cx.length) { cx.push(NaN); cy.push(NaN); }   // never at zoom 1 (a static zoomed camera): only OFFSCREEN / UNDER apply
    const rng = a => Math.max(...a) - Math.min(...a), med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const r = { g: H.g, n: H.ms.length, shown: +shown.toFixed(1), x: +med(cx).toFixed(2), y: +med(cy).toFixed(2), drift: +Math.max(rng(cx), rng(cy)).toFixed(2) };
    out.huds.push(r);
    const lab = `HUD group ${H.g} (${H.ms.length} objects)`;
    // WIDE: a HUD is a corner piece (TowerOfSkill v8 in GD, Evgeni 2026-11-30: "the lives menu too centered": a 330-unit panel of
    // 7 heart slots + a word reached the middle of the view); over 40% of the zoom-1 view across it is too wide
    if (H.span > 0.4 * (SV.BACK + SV.AHEAD)) out.issues.push(`WIDE: ${lab} is ${Math.round(H.span)} units across (over ${Math.round(0.4 * (SV.BACK + SV.AHEAD))}): it reaches toward the middle`);
    if (offBest >= 0.3) out.issues.push(`OFFSCREEN: ${lab} is off screen for ${offBest.toFixed(1)} s (up to ${offAt.toFixed(1)} s)`);
    const z1 = !isNaN(r.x);
    if (z1 && r.drift > 0.08) out.issues.push(`DRIFT: ${lab} moves ${Math.round(r.drift * 100)}% of the view across the run (should stay fixed)`);
    if (z1 && !((r.x < 0.3 || r.x > 0.7) && (r.y < 0.3 || r.y > 0.7))) out.issues.push(`CORNER: ${lab} sits at ${Math.round(r.x * 100)}% / ${Math.round(r.y * 100)}% of the view, not in a corner`);
    if (under) out.issues.push(`UNDER: ${lab} is covered at ${under.t.toFixed(1)} s by object ${under.id} on a higher layer (z ${under.z} > ${z})`);
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json");
  let files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  if (files[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => "levels/" + f);
  let bad = 0;
  for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(`${f}: error ${e.message}`); continue; }
    if (json) { console.log(JSON.stringify(r)); continue; }
    if (!r.huds.length && !r.issues.length) continue;
    if (r.issues.length) bad++;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name}: ${r.huds.length} HUD(s)` + r.huds.map(h => h.ui ? ` [g${h.g} UI at ${Math.round(h.cx * 100)}%/${Math.round(h.cy * 100)}%]` : ` [g${h.g} ${h.n} obj at ${h.x}/${h.y}]`).join(""));
    for (const s of r.issues) console.log("   " + s); }
  if (!json) console.log(`${bad} of ${files.length} with a HUD issue`);
}
