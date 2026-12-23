// node tools/endscene.js <level.gdlvl ...> | all [--json]   -- black, empty or still endings
//
// Evgeni 2026-11-30: "not to blackscreen completely ... the last scene would continue (pretty much always)" and, on GDLM 93,
// "i dont like this empty 5 seconds on the floor endings". DESIGN_RULES.md section 3. Walks the last seconds of the level's
// run as the viewer draws it (tools/sceneview.js: the route, lib/vfx.js colours / alpha / toggles / moves, GD's camera) and
// compares them with the rest of the level:
//   BLACK  the screen's light (mean luminance of a 15-unit raster of the view: topmost drawn object per cell, else the sky)
//          falls under 35% of the level's median light (and under 0.06) for the final 0.5 s, or for 1 s+ of the last 5 s, AND it
//          was made dark: the sky turned darker than 60% of its median, or something dark covers the view
//          ... or a DARK COVER: in the final 0.5 s 60%+ of the view is near black (sceneview raster `black`, cells under 0.06)
//          and that is 25 points over the level's median -- one lit thing (a monitor, a sign) in a blacked-out place still reads
//          as a black ending (HouseAdventure round 19, 2026-12-03: a small YOU WIN monitor in a black room under GD's complete)
//   EMPTY  the final 2 s show under 15% of the cells drawn (just the sky and the signature) while the level's median is 2x that
//   STILL  the last 3 s: the player's height and mode never change, no press, and no trigger moves, fades or turns anything in view
//   DRIFT  a lock to the camera / player (move 901 with 58 / 59 / 141 / 142) holds a scene through the level's end but lets go
//          less than DRIFT_S s after it: GD keeps the camera (and the player) going behind its level complete, so the scene and the
//          sign slide off under the panel (Evgeni 2026-11-30 on HouseAdventure: "the youwin moves in the end screen")
//   WALK   the gameplay is over (the last press) but the world still scrolls by for more than 1 s before the level stops or
//          ends: Evgeni on GDLM 95 v2 (2026-11-30), "the ending takes a bit too long and we are still moving". Scrolling =
//          a third or more of the objects in view move on the screen between two samples 0.1 s apart (a scene locked to the
//          player or the camera does not); a sample with a hazard in view is still play (an auto part), not a run-out.
// The signature overlay (channels 976-989, groups 960-969) does not count as scene. A level with no route runs as a ghost.
// check(file) -> {name, light, median, black, empty, still, walk (s), issues: [..]}; rules.js "ending".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SV = require("./sceneview.js"), { GD: GDx, ONE } = require("./io.js");
const LAST = 5, COVER_BLACK = 0.6, BLACK_K = 0.35, BLACK_ABS = 0.06, EMPTY = 0.15, STILL_S = 3, WALK_S = 1.0, DRIFT_S = 20;

const isSig = q => { const p = q.props || {}, ch = +(p[21] || 0), gs = String(p[57] || "").split(".").map(Number); return (ch >= 976 && ch <= 989) || gs.some(g => g >= 960 && g <= 969); };   // tools/signature.js: channels 976-989, groups 960-969

function check(file, o = {}) {
  const P = SV.prepare(file, o), T = P.endT, out = { name: P.R.name, file, route: P.route.from + (P.route.ghostAt != null ? `, ghost from ${P.route.ghostAt} s` : ""), endT: +T.toFixed(2), issues: [] };
  if (T < 3 || ![0, 3, 6, 9, 12, 15].some(b => ONE.inSec(Math.max(0, T - b)))) return out;
  const sample = t => { const st = P.state(t), v = P.view(t, st), list = P.inView(t, st, v).filter(e => !isSig(P.objs[e.i])); return { t, st, v, list, r: P.raster(t, st, v, list) }; };
  const body = []; for (let t = 0.5; t < T - LAST; t += Math.max(0.5, (T - LAST) / 80)) body.push(sample(t).r);
  if (!body.length) return out;
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const mLight = med(body.map(r => r.light)), mCover = med(body.map(r => r.cover)), mSky = med(body.map(r => r.sky));
  const mBlack = med(body.map(r => r.black || 0));
  const tail = []; for (let t = Math.max(0, T - LAST); t <= T + 1e-6; t += 0.1) tail.push(sample(Math.min(t, T)));
  // dark = the light is down AND it was made dark (the sky turned darker, or something dark covers it); a plain sky past the
  // last objects is EMPTY, not BLACK
  const dark = s => s.r.light < Math.min(BLACK_ABS, BLACK_K * mLight) && (s.r.sky < 0.6 * mSky || s.r.light < 0.6 * s.r.sky);
  const final = tail.filter(s => s.t >= T - 0.5);
  let run = 0, best = 0, bestAt = null; for (const s of tail) { run = dark(s) ? run + 0.1 : 0; if (run > best) { best = run; bestAt = s.t; } }
  out.light = +tail[tail.length - 1].r.light.toFixed(3); out.median = +mLight.toFixed(3);
  const fBlack = final.reduce((a, s) => a + (s.r.black || 0), 0) / Math.max(1, final.length); out.blackShare = +fBlack.toFixed(2); out.medianBlack = +mBlack.toFixed(2);
  if (!(final.every(dark) || best >= 1) && fBlack >= COVER_BLACK && fBlack >= mBlack + 0.25) { out.black = true;
    out.issues.push(`BLACK: ${Math.round(fBlack * 100)}% of the last view is near black (the level ${Math.round(mBlack * 100)}%): a dark cover round one lit thing -- bring the place back lit before the end`); }
  if (final.every(dark) || best >= 1) { out.black = true;
    out.issues.push(`BLACK: the screen goes dark at the end (light ${out.light} vs the level's ${out.median}${best >= 1 ? `, ${best.toFixed(1)} s dark up to ${bestAt.toFixed(1)} s` : ""}): keep the last scene lit and moving`); }
  const lastS = tail.filter(s => s.t >= T - 2), cov = lastS.reduce((a, s) => a + s.r.cover, 0) / lastS.length;
  if (cov < EMPTY && mCover > 2 * cov) { out.empty = true; out.issues.push(`EMPTY: the last 2 s show ${Math.round(cov * 100)}% of the view drawn (the level ${Math.round(mCover * 100)}%): the last scene should keep going`); }
  { const k0 = P.tick(T - STILL_S), k1 = P.path.length - 1, p0 = P.path[k0];
    const ghost = P.route.ghostAt != null && P.route.ghostAt < T - STILL_S;   // a ghost's height says nothing: only triggers count
    const moved = !ghost && P.path.slice(k0).some(q => Math.abs(q.y - p0.y) > 2 || q.mode !== p0.mode || q.grav !== p0.grav);
    const pressed = P.route.events.some(e => e.type === "press" && e.tick >= k0);
    const ev = GD_events(P, T - STILL_S, T, tail.filter(s => s.t >= T - STILL_S));
    if (!ghost && !moved && !pressed && !ev) { out.still = true; out.issues.push(`STILL: the last ${STILL_S} s nothing moves but the scroll (no height or mode change, no press, no trigger on anything in view)`); } }
  { const presses = P.route.events.filter(e => e.type === "press"), last = presses.length ? presses[presses.length - 1].tick / P.TPS : null;
    if (last != null && T - last > WALK_S) { let prev = null, walk = 0;
      // the lane under the player's feet (its top within a row under them) runs by as it runs: that is the run, not the world
      // (TowerOfSkill v8: the summit rides with the player, its floor cannot)
      const lane = (s, e) => { const p = P.path[Math.min(P.path.length - 1, P.tick(s.t))], py = p ? GDx.worldXY(p)[1] : null; return py != null && e.q.y < py - 5 && e.q.y > py - 55; };
      for (let t = last + 0.2; t <= T + 1e-6; t += 0.1) { const s = sample(Math.min(t, T)), m = new Map(s.list.filter(e => !lane(s, e)).map(e => [e.i, e.q.x - s.v.cx]));
        if (prev) { let n = 0, mv = 0; for (const [i, sx] of m) { if (!prev.has(i)) continue; n++; if (Math.abs(sx - prev.get(i)) > 3) mv++; }
          const play = s.list.some(e => (GDx.objInfo(P.objs[e.i].id) || {}).kind === "hazard");   // hazards in view: still play (an auto part), not a run-out
          if (n >= 5 && mv >= n / 3 && !play) walk += 0.1; }
        prev = m; }
      out.walk = +walk.toFixed(1);
      if (walk > WALK_S) out.issues.push(`WALK: the last press is at ${last.toFixed(1)} s, but the world still scrolls by for ${walk.toFixed(1)} s after it: stop the scene (lock it to the player) right after the play, or end the level`); } }
  // DRIFT: locks that hold through the end and let go too soon after it
  out.drift = [];
  for (const q of P.objs) { if (q.id !== 901) continue; const p = q.props || {};
    if (!["58", "59", "141", "142"].some(k => p[k] === "1")) continue;
    const f = P.tOfX(q.x), d = +p[10] || 0; if (!isFinite(f) || f > T || f + d < T - 0.3 || f + d >= T + DRIFT_S) continue;
    out.drift.push({ group: +p[51] || 0, until: +(f + d - T).toFixed(2) }); }
  if (out.drift.length) out.issues.push(`DRIFT: ${out.drift.length} lock(s) on the end scene let go ${Math.min(...out.drift.map(d => d.until))}-${Math.max(...out.drift.map(d => d.until))} s after the level ends (groups ${[...new Set(out.drift.map(d => d.group))].slice(0, 6).join(", ")}): GD keeps moving behind its level complete, hold them ${DRIFT_S} s+ past the end`);
  return out;
}
// is any move / alpha / rotate / pulse / colour event running on something in view between t0 and t1?
function GD_events(P, t0, t1, samples) {
  const inView = new Set(); for (const s of samples) for (const e of s.list) for (const g of P.V.groups[e.i] || []) inView.add(+g);
  const evs = (P.V.events || []).filter(e => e.t <= t1 && e.t + Math.max(0.05, e.dur || 0) >= t0);
  return evs.some(e => { if (e.kind === "move" && e.e && (e.e.lockX || e.e.lockY)) return false;   // parallax / HUD ride with the view
    return e.kind === "colour" || e.kind === "pulse" || e.kind === "zoom" || e.kind === "camera" || inView.has(+e.g); });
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
    if (r.skipped) { console.log(`-- ${r.name}: skipped, ${r.skipped}`); continue; }
    if (r.issues.length) bad++;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name} (${r.endT} s, route ${r.route}, end light ${r.light} / median ${r.median})`);
    for (const s of r.issues) console.log("   " + s); }
  if (!json) console.log(`${bad} of ${files.length} with an ending issue`);
}
