// node tools/storylab.js [--make] [--check]
//   -> specs/lab_story.json (+ --make: make.js -> levels/lab/gdlm_story_lab.gdlvl; --check: the drawings against the player)
//
// STORY TRANSITION LAB (Evgeni 2026-11-29: "a screen going black, an airplane flying and it "connects" with our ship gameplay.
// or somebody kicks a ball, and it connects to our ball"; STORY.md). A ~33 s playable lab, easy gameplay, one mode change per
// station, each on a bar start of the song (Polargeist, 178 bpm) with one story transition from tools/storyfx.js:
//   A  5.40 s  cube -> ship   blackout, an airplane comes in lit and joins the player, the light comes back (his example)
//   B 12.15 s  cube -> ball   a figure behind the player kicks a ball forward, it arcs over and lands on the player
//   C 18.88 s  cube -> ufo    soft curtain closes, a saucer comes down over the player with its beam, the curtain parts and fades
//   D 25.63 s  cube -> wave   a paper dart zig-zags in from behind and joins the player, the camera breathes
// Every station starts from the cube on the ground (y 15) so the drawing's meeting point is exact; the flying parts end with a
// cube portal + normal gravity and a short cube run.
// --check: lib/vfx.js poses the drawing on the beat (as the viewer draws it) -> its distance from the player; 0-25 units = it
//   meets the player, and it must be gone 0.3 s later. Exit 1 on a miss.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = 311.58 / 30;      // columns a second at 1x
const BPM = 178.001, T0 = 0.0099, BAR = 4 * 60 / BPM, bar = k => +(T0 + k * BAR).toFixed(3);
const col = t => Math.round(t * V);
const o = [], put = (type, c, r, e) => o.push(e ? [type, c, r, e] : [type, c, r]);

const A = bar(4), A2 = bar(7), B = bar(9), B2 = bar(12), C = bar(14), C2 = bar(17), D = bar(19), D2 = bar(22), END = bar(24);
// cube runs: a few single spikes, none in the last 1.6 s before a station (the player must be on the ground there)
const spikes = (t0, t1) => { for (let t = t0 + 1.5; t < t1 - 1.6; t += 1.25) put("spike", col(t), 0); };
spikes(0, A); spikes(A2 + 0.4, B); spikes(B2 + 0.4, C); spikes(C2 + 0.4, D); spikes(D2 + 0.4, END);
// the flying parts: a roof at row 8 over the open band, a few low pillars so there is something to fly over
const roof = (t0, t1) => { for (let c = col(t0) - 1; c <= col(t1) + 1; c++) put("block", c, 8); };
roof(A, A2); roof(B, B2); roof(C, C2); roof(D, D2);
for (const t of [A + 1.5, A + 2.8]) { put("block", col(t), 0); put("block", col(t), 1); put("spike", col(t), 2); }
for (const t of [B + 1.4, B + 2.6]) put("spike", col(t), 0);
for (const t of [D + 1.6]) { put("block", col(t), 0); put("spike", col(t), 1); }
// portals, centred one row up so the cube on the ground runs through them on the beat
put("ship portal", col(A), 1); put("cube portal", col(A2), 2); put("normal gravity", col(A2) + 1, 2);
put("ball portal", col(B), 1); put("cube portal", col(B2), 2); put("normal gravity", col(B2) + 1, 2);
put("ufo portal", col(C), 1); put("cube portal", col(C2), 2); put("normal gravity", col(C2) + 1, 2);
put("wave portal", col(D), 1); put("cube portal", col(D2), 2); put("normal gravity", col(D2) + 1, 2);

const story = [
  { t: A, kind: "darkHandoff", to: "ship", y: 15, hue: 215 },
  { t: B, kind: "handoff", to: "ball", y: 15, hue: 30 },
  { t: C, kind: "curtain", y: 15, hue: 280 }, { t: C, kind: "handoff", to: "ufo", y: 15, hue: 280 },
  { t: D, kind: "handoff", to: "wave", y: 15, hue: 160 }, { t: D, kind: "cameraBreath", size: 0.8 },
];
const spec = {
  name: "GDLM story lab",
  desc: "Story transitions: a blackout and a plane that becomes the ship, a kicked ball, a saucer, a paper dart. Made by humans, with Claude",
  colours: { bg: [40, 60, 110], ground: [30, 40, 70] },
  song: { official: 7 }, grid: { bpm: BPM, t0: T0 },
  scene: "tools/scenes/story.js", story, stations: { A, B, C, D }, objects: o,
};
const out = path.join(ROOT, "specs", "lab_story.json");
if (require.main === module) {
  fs.writeFileSync(out, JSON.stringify(spec, null, 1));
  console.log(`${out}: ${o.length} objects; stations ${[A, B, C, D].join(", ")} s`);
  if (process.argv.includes("--make")) {
    const r = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out], { stdio: "inherit", windowsHide: true });
    if (r.status) process.exit(r.status);
    // second pass: each drawing meets the player where the ROUTE really takes the portal (tick, x, y), then a deco-only
    // rebuild (make --look keeps the solve). The route may jump into a portal, so y is read, never assumed.
    const lv = path.join(ROOT, "levels", "gdlm_story_lab.gdlvl"), fit = meetPoints(lv);
    for (const m of story) { const f = fit.find(f => Math.abs(f.beat - m.t) < 0.5); if (f) Object.assign(m, { t: f.t, y: f.y, beat: f.beat }); }
    fs.writeFileSync(out, JSON.stringify(spec, null, 1));
    console.log(`meet points: ${fit.map(f => `${f.beat}s -> ${f.t}s y ${f.y}`).join(", ")}`);
    const r2 = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out, "--look"], { stdio: "inherit", windowsHide: true });
    if (r2.status) process.exit(r2.status);
    const dst = path.join(ROOT, "levels", "lab", "gdlm_story_lab.gdlvl");
    if (fs.existsSync(lv)) { fs.renameSync(lv, dst); console.log(`-> ${path.relative(ROOT, dst)}`); }
  }
  if (process.argv.includes("--check")) process.exit(check(path.join(ROOT, "levels", "lab", "gdlm_story_lab.gdlvl")) ? 0 : 1);
}

// where the saved route takes each station's mode portal: [{beat, t, x, y}] (the tick the mode changes nearest each station)
function routeOf(file) {
  const { readGdlvl, GD } = require("./io.js"), L = readGdlvl(file), S = require("./solutions.js").get(L.levelStr, true);
  const w = GD.makeWorld(L.level.objects, L.level.header); return { L, path: GD.run(w, S && S.events ? S.events : []).path };
}
function portalTick(pth, t) {
  const k0 = Math.round(t * 240);
  for (let d = 0; d < 120; d++) for (const k of [k0 - d, k0 + d]) if (pth[k] && pth[k - 1] && pth[k].mode !== pth[k - 1].mode) return k;
  return k0;
}
function meetPoints(file) {
  const { path: pth } = routeOf(file);
  return Object.values(spec.stations).map(b => { const k = portalTick(pth, b), p = pth[k]; return { beat: b, t: +(k / 240).toFixed(4), x: +p.x.toFixed(1), y: +p.y.toFixed(1) }; });
}
// the hand-off drawings as the viewer poses them, on the beat and 0.3 s after
function check(file) {
  const VFX = require("../lib/vfx.js").VFX, LOOK = require("../lib/look.js").LOOK;
  const { L, path: pth } = routeOf(file);
  const tOf = x => { let lo = 0, hi = pth.length - 1; while (lo < hi) { const q = (lo + hi) >> 1; if (pth[q].x >= x) hi = q; else lo = q + 1; } return lo / 240; };
  const tl = LOOK.timeline(L.level, tOf), Vx = VFX.build(L.level, pth, tl), objs = L.level.objects;
  let ok = true;
  for (const m of story.filter(m => /handoff/i.test(m.kind))) {
    // the tick the player takes the portal (its mode changes) nearest to the beat: that is where the drawing must be
    const k = portalTick(pth, m.t);
    const p = pth[Math.min(k, pth.length - 1)], tm = k / 240;
    const poseAt = t => { const st = VFX.stateAt(Vx, t, LOOK.stateAt(tl, t)); return st; };
    // the drawing = the objects whose groups get an alpha-0 at the beat: take every deco in the story groups, posed, nearest
    const st = poseAt(tm - 1 / 240), st2 = poseAt(m.t + 0.3);
    let best = 1e9, shown = 0;
    objs.forEach((ob, i) => {
      const gs = Vx.groups[i]; if (!gs || !gs.some(g => g >= 3801 && g < 3999) || ob.id === 901 || ob.id === 1007 || ob.id === 1346 || ob.id === 1913) return;
      if (![211, 497, 693, 1764].includes(ob.id) || +((ob.props || {})[24] || 0) !== 3 || +((ob.props || {})[25] || 0) < 64 || +((ob.props || {})[25] || 0) > 70) return;
      const q = VFX.pose(Vx, st, ob, i); if (!q) return;
      const a = gs.reduce((m2, g) => Math.min(m2, st.alpha && st.alpha[g] != null ? st.alpha[g] : 1), 1); if (a < 0.5) return;
      const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < best) best = d;
      const a2 = gs.reduce((m2, g) => Math.min(m2, st2.alpha && st2.alpha[g] != null ? st2.alpha[g] : 1), 1); if (a2 > 0.2) shown++;
    });
    const hit = best <= 25 && shown === 0;
    if (!hit) ok = false;
    console.log(`${m.to.padEnd(5)} @${m.t.toFixed(2)} s (portal at ${tm.toFixed(2)} s): nearest drawn piece ${best.toFixed(0)} units from the player (${p.x.toFixed(0)}, ${p.y.toFixed(0)}); ${shown ? shown + " pieces still shown 0.3 s later" : "gone after"}  ${hit ? "MEETS" : "MISS"}`);
  }
  return ok;
}
module.exports = { spec, check };
