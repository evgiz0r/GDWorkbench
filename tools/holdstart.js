// node tools/holdstart.js [level.gdlvl ...] [--json]   (no args: every levels/gdlm_*.gdlvl with a route)
//   -> a button held from the first frame, or a stray tap, must not change the level (Evgeni 2026-11-30 on HouseAdventure:
//      "if i hold before the level starts im somewhere else").
//
// GD takes a button held while the level loads as a press on its first tick: the cube jumps, and keeps bouncing while held.
// The route never does that, so nothing we check saw it. What it broke: the 3D station's drawn cube rides the real player's
// height through a LOCK TO PLAYER Y (move 901 key 59, times 144). That lock moves its group by the player's y CHANGES from
// the moment it fires, so a player still in the air when it fires leaves the drawn cube that much too low (x 1.35) for the
// whole station, under the table: "somewhere else".
//
// Variants, each against the saved route (tools/sceneview.js routeOf: saved, viewer, planned):
//   hold H    the button held from tick 0 for H s (0.2, 0.5, 1, 1.5), then the route (its presses before the release dropped)
//   tap L     one stray tap 0.12 s before each lock-to-player-Y fires (when the route has no press there)
//   early     each route press within EARLY s after a lock pressed up to EARLY s sooner (FAIL: that is normal play)
// Flags:
//   DIES      the variant dies where the route lives
//   LOCK      a lock to player y fires with the variant's player off the route's height: the group it moves is left
//             |dy| x mod units off for the lock's whole length (only counted when the two runs agree again later)
//   ELSEWHERE the player is still off the route 1.5 s after the variant's last own input
// FAIL: a lock left off its place at any hold, a death / another route from a hold of 0.5 s or less (a hold through the
// load); a longer hold's death or route WARNs (holding a cube is jumping); a stray tap's lock drift WARNs. In tools/rules.js ("hold start").
// check(file, o) -> {name, issues: [{level, what}], rows}
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), SV = require("./sceneview.js"), { GD, readGdlvl } = require("./io.js");
const TPS = 240, HOLDS = [0.2, 0.5, 1, 1.5], TAP_LEAD = 0.12, TAP_LEN = 18, TOL = 4, BACK_SECS = 1.5, EARLY = 0.35;

function locksOf(level, path) {
  const out = [];
  for (const o of level.objects) { const p = o.props || {}; if (o.id !== 901 || p[59] !== "1") continue;
    let k = path.findIndex(s => (GD.progressX ? GD.progressX(s) : s.x) >= o.x); if (k < 0) continue;
    out.push({ x: o.x, k, g: p[51], my: +(p[144] || 1), secs: +(p[10] || 0) }); }
  return out.sort((a, b) => a.k - b.k);
}

function compare(base, v, locks, lastInput, tag, level) {
  const out = [], bp = base.path, vp = v.path;
  if (v.dead && !base.dead && vp.length < bp.length - 2) {
    const s = vp[vp.length - 1];
    // REJOINED WITHIN A TICK (2026-12-15, RainbowRoad v20.2: held 0.5 s, the cube landed on the start ramp 1 unit -- under a tick --
    // ahead of the route, same height, and the FIXED route then died 46 s later at a tight wave spot): a run back on the route's
    // height within 1.5 units of its x, 3 s+ before the death, is the route's tightness, not the hold -- a player plays on as usual
    let rj = -1; for (let k = lastInput + 1; k < Math.min(vp.length - 3 * TPS, bp.length, lastInput + 3 * TPS); k++) if (vp[k].mode === bp[k].mode && Math.abs(vp[k].y - bp[k].y) < 0.5 && Math.abs(vp[k].x - bp[k].x) <= 1.5) { rj = k; break; }
    if (rj >= 0) { out.push({ level, soft: true, what: `${tag}: back on the route at ${(rj / TPS).toFixed(2)} s (x off ${(vp[rj].x - bp[rj].x).toFixed(1)} u, under a tick), then the fixed route dies at ${(vp.length / TPS).toFixed(2)} s (x ${Math.round(s.x)}): the route's tight spot, not the hold` }); return out; }
    out.push({ level, what: `${tag}: dies at ${(vp.length / TPS).toFixed(2)} s (x ${Math.round(s.x)}) where the route lives` }); return out; }
  for (const L of locks) { if (L.k >= vp.length) continue;
    const d = (vp[L.k].y - bp[L.k].y) * L.my; if (Math.abs(d) <= TOL) continue;
    // the error stays only if the runs agree again later (else the lock rides a different run on purpose)
    const kEnd = Math.min(vp.length, bp.length) - 1, k2 = Math.min(kEnd, L.k + Math.round((L.secs > 0 ? L.secs : 2) * TPS));
    let agree = false; for (let k = L.k + 1; k <= k2; k++) if (Math.abs(vp[k].y - bp[k].y) < 1 && Math.abs(vp[k].x - bp[k].x) < 1) { agree = true; break; }
    if (agree) out.push({ level, what: `${tag}: the lock to player y at ${(L.k / TPS).toFixed(2)} s (x ${Math.round(L.x)}, group ${L.g}) fires with the player ${Math.round(vp[L.k].y - bp[L.k].y)} units off the route: the group stays ${Math.round(Math.abs(d))} units ${d > 0 ? "too low" : "too high"} for its ${L.secs} s` }); }
  const k = Math.round(lastInput + BACK_SECS * TPS);
  if (k < vp.length && k < bp.length && (Math.abs(vp[k].y - bp[k].y) > 3 || Math.abs(vp[k].x - bp[k].x) > 3))
    out.push({ level, what: `${tag}: ${BACK_SECS} s after its last input the player is still off the route (${Math.round(vp[k].x - bp[k].x)}, ${Math.round(vp[k].y - bp[k].y)} units)` });
  return out;
}

function check(file, o = {}) {
  const R = readGdlvl(file), level = R.level, route = o.events ? { events: o.events } : SV.routeOf(file, R);
  const res = { name: R.name || path.basename(file), file, issues: [], rows: [] };
  const ev = (route.events || []).filter(e => e && typeof e === "object");
  if (!ev.length && !o.events) { res.rows.push("no route"); return res; }
  const w = GD.makeWorld(level.objects, level.header), base = GD.run(w, ev);
  const locks = locksOf(level, base.path), seen = new Set();
  const add = (list, sev) => { for (const q of list) { const key = q.what.replace(/^[^:]+: /, "").replace(/\d+ units/g, ""); if (seen.has(key)) continue; seen.add(key); res.issues.push(Object.assign(q, { sev })); } };
  // round 26: a hold also runs on THROUGH each early lock (Evgeni held the cube from the start past GDLM 90's second table)
  const holds = HOLDS.concat(locks.filter(L => L.k > 0 && L.k < 20 * TPS).map(L => +(L.k / TPS + 0.3).toFixed(2)));
  for (const H of holds) { const kR = Math.round(H * TPS);
    const v = [{ type: "press", tick: 0 }, { type: "release", tick: kR }, ...ev.filter(e => e.tick > kR + 1)];
    // a route press that was held through: its release before kR is dropped with it
    // a lock left off its place is a FAIL at any hold (nothing on screen tells why); a death or another route only for a hold
    // through the load (0.5 s or less): holding a cube on for a second is jumping, the player's own choice
    for (const q of compare(base, GD.run(w, v), locks, kR, `held ${H} s from the start`)) add([q], q.soft ? "WARN" : /lock to player y/.test(q.what) || H <= 0.5 ? "FAIL" : "WARN"); }
  for (const L of locks) { const kT = L.k - Math.round(TAP_LEAD * TPS); if (kT < 1) continue;
    if (ev.some(e => e.type === "press" && Math.abs(e.tick - kT) < 0.4 * TPS)) continue;
    const v = ev.filter(e => e.tick < kT).concat([{ type: "press", tick: kT }, { type: "release", tick: kT + TAP_LEN }], ev.filter(e => e.tick > kT + TAP_LEN));
    add(compare(base, GD.run(w, v), [L], kT + TAP_LEN, `a stray tap at ${(kT / TPS).toFixed(2)} s`).filter(q => /lock to player y/.test(q.what)), "WARN"); }
  // an EARLY press (Evgeni 2026-12-05, round 26: "sometimes ... the cube glitches"): a route press just after a lock, pressed up
  // to EARLY s sooner, must not have the player up when the lock fires -- that is normal play, so a FAIL. The stray-tap test
  // above skips locks with a press near them, which is how GDLM 90's second table (a press 0.08 s after its lock) got through.
  for (const L of locks) for (const e of ev) { if (e.type !== "press" || e.tick < L.k || e.tick > L.k + EARLY * TPS) continue;
    const rel = ev.find(r => r.type === "release" && r.tick > e.tick);
    for (let d = 4; d <= EARLY * TPS; d += 4) { const kE = e.tick - d, sh = q => q.tick - (q === e || q === rel ? d : 0);
      const v = ev.map(q => Object.assign({}, q, { tick: sh(q) })).sort((a, b) => a.tick - b.tick);
      const got = compare(base, GD.run(w, v), [L], (rel ? rel.tick : e.tick) + 2, `a press ${(d / TPS).toFixed(2)} s early at ${(kE / TPS).toFixed(2)} s`)
        .filter(q => /lock to player y/.test(q.what));
      if (got.length) { add(got.slice(0, 1), "FAIL"); break; } } }
  res.rows.push(`${locks.length} lock(s) to player y, ${res.issues.length} issue(s)`);
  return res;
}

module.exports = { check, locksOf };

if (require.main === module) {
  const args = process.argv.slice(2), json = args.includes("--json"), R = path.join(__dirname, "..");
  let files = args.filter(a => !a.startsWith("--"));
  if (!files.length) files = fs.readdirSync(path.join(R, "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => path.join(R, "levels", f));
  const all = [];
  for (const f of files) { let r; try { r = check(f); } catch (e) { r = { name: f, issues: [{ sev: "error", what: e.message }], rows: [] }; }
    all.push(r); if (json) continue;
    console.log(`${r.name}: ${r.issues.length ? r.issues.length + " issue(s)" : "ok"}${r.rows.length ? "  (" + r.rows.join("; ") + ")" : ""}`);
    for (const q of r.issues) console.log(`  ${q.sev}  ${q.what}`); }
  if (json) console.log(JSON.stringify(all, null, 1));
}
