// node tools/gravrepeat.js <level.gdlvl> [...] [--route r.json] [--json]   (route: --route, the saved solution, or <level>.planned.json events)
//   -> gravity portals the route takes that change nothing (Evgeni 2026-11-30, playing Hellgate lives v8: "sometimes i have 2
//      portals of the same gravity in a row"). Along the saved route (<level>.route.json / .planned.json, or --route), every
//      gravity portal (10 normal, 11 upside down; the toggle 2926 always changes) the player touches is listed with the
//      gravity before it. Two findings:
//        REPEAT  it sets the gravity the player already has, and since the last gravity portal it touched nothing could have
//                flipped the player: no gravity change on the route, no flip mode (ball, spider, swing) for 0.3 s+, no blue /
//                green / spider orb or pad used. Two portals of the same gravity in a row -- the second one is noise.
//        SAFETY  it sets the gravity the player already has, but something in between could have flipped another player
//                (a ball section before it): the "gravity back to normal" portal after a flip mode, kept on purpose
//                (typebuild's wall, BUILDING.md). Listed, never flagged.
//   Sources found 2026-11-30 (Hellgate lives v8, built on the 2026-11-28 gameplay): scenejoin's own N at every mode change
//   plus typebuild's wall N one column after it (fixed 2026-11-29, a99eecee: joinPad drops scenejoin's N), and a section's
//   own closing N portal followed by the wall's (fixed 2026-11-30: typebuild's wall skips its N when the section's route
//   already ends on a normal-gravity portal with nothing to flip after it).
//   Checks: score.js gate "gravrepeat" (WARN), gencheck flag "gravrepeat" (inside one generated piece), report.js note.
//   Exported: repeatsOf(world, path) -> [{x, block, tick, id, kind: "REPEAT" | "SAFETY", prevX, grav}]
"use strict";
const FLIPM = new Set(["ball", "spider", "swing"]);
const FLIP_ACT = new Set(["blue", "green", "spider"]);
const FLIP_TICKS = 72;   // 0.3 s at 240 Hz in a flip mode: room for a click that flips

function repeatsOf(w, P) {
  const out = []; let last = { x0: 0, start: true },   // the level's start sets normal gravity too
     flipT = 0, could = false; const seen = new Set();
  for (let k = 1; k < P.length; k++) {
    const p = P[k], q = P[k - 1];
    if (FLIPM.has(q.mode)) { if (++flipT >= FLIP_TICKS) could = true; } else flipT = 0;
    // a flip the player made in a flip mode (ball / spider / swing) excuses a "back to normal" portal; a flip by an orb or pad
    // in cube / ship / robot / ufo / wave does NOT (Evgeni 2026-12-12 on RainbowRoad v9 at 64.5 s: "the reverse portal still
    // comes when im already reversed" -- a needed blue orb had already turned him, the yellow portal after it did nothing)
    if (p.grav !== q.grav && FLIPM.has(q.mode)) could = true;
    for (const i of p.used || []) {
      if (seen.has(i)) continue; seen.add(i);
      const b = w.items[i]; if (!b) continue;
      if ((b.kind === "orb" || b.kind === "pad") && FLIP_ACT.has((b.d || b).act)) { if (FLIPM.has(q.mode)) could = true; continue; }
      if (b.kind !== "gravity") continue;
      const g = (b.d || b).grav, same = g != null && g !== 0 && q.grav === g;
      if (same) out.push({ x: b.x0, block: +(b.x0 / 30).toFixed(1), tick: k, id: (b.d && b.d.id) || b.id, grav: g, prevX: last.start ? null : last.x0, kind: !could ? "REPEAT" : "SAFETY" });
      last = b; could = false; flipT = 0;
    }
  }
  // a gravity portal the player flies THROUGH with that gravity already: the sim never lists it as used (it changes nothing), so
  // the pass above never saw it (RainbowRoad v9's yellow portal at 64.5 s, after a blue orb had turned the cube). Box against box.
  const H = 15;
  for (let i = 0; i < w.items.length; i++) { const b = w.items[i]; if (!b || b.kind !== "gravity" || seen.has(i)) continue;
    const g = (b.d || b).grav; if (!g || b.x1 == null) continue;
    const k = P.findIndex(p => p.x + H > b.x0 && p.x - H < b.x1 && p.y + H > b.y0 && p.y - H < b.y1); if (k < 1) continue;
    const q = P[k - 1]; if (q.grav !== g || FLIPM.has(q.mode)) continue;
    out.push({ x: b.x0, block: +(b.x0 / 30).toFixed(1), tick: k, id: (b.d && b.d.id) || b.id, grav: g, prevX: null, kind: "REPEAT", through: true }); }
  out.sort((a, b) => a.x - b.x);
  return out;
}

// NO ROUTE: the same along x on the layout, any height (a cloud checkout has no saved routes). Gravity portals, mode portals,
// flip orbs / pads in x order: a gravity portal of the kind the last one (or the start, normal) set, with no flip-mode
// stretch (ball, spider, swing portal, or the start mode) and no flip orb / pad / other gravity portal since, is a REPEAT.
// Copies stacked in one column (x within 15) count as one portal.
function staticRepeats(GD, objects, header) {
  const info = o => (GD.objInfo ? GD.objInfo(o.id) : GD.OBJECTS[o.id]) || {};
  const sm = header && header.kA2 != null ? +header.kA2 : 0, startFlip = sm === 6 || sm === 7 || sm === 2;   // spider, swing, ball
  const ev = [];
  for (const o of objects) { const d = info(o);
    if (d.kind === "gravity") ev.push({ x: o.x, t: "g", g: d.grav, id: o.id });
    else if (d.kind === "mode") ev.push({ x: o.x, t: "m", flip: FLIPM.has(d.mode) });
    else if (d.kind === "dual") ev.push({ x: o.x, t: "f" });   // a dual portal: two players, gravity portals flip them apart
    else if ((d.kind === "orb" || d.kind === "pad") && FLIP_ACT.has(d.act)) ev.push({ x: o.x, t: "f" }); }
  ev.sort((a, b) => a.x - b.x);
  const out = []; let lastG = 1, lastX = null, could = startFlip, inFlip = startFlip, colX = -1e9;
  for (const e of ev) {
    if (e.t === "m") { inFlip = e.flip; if (e.flip) could = true; continue; }
    if (e.t === "f") { could = true; continue; }
    if (Math.abs(e.x - colX) <= 15) continue;   // a copy in the same gate column
    if (!e.g) { could = true; colX = e.x; lastX = e.x; continue; }   // the toggle
    if (e.g === lastG && !could && !inFlip) out.push({ x: e.x, block: +(e.x / 30 - 0.5).toFixed(1), id: e.id, grav: e.g, prevX: lastX, kind: "REPEAT" });
    else if (e.g === lastG) out.push({ x: e.x, block: +(e.x / 30 - 0.5).toFixed(1), id: e.id, grav: e.g, prevX: lastX, kind: "SAFETY" });
    lastG = e.g; lastX = e.x; colX = e.x; could = inFlip;
  }
  return out;
}

function routeOf(f, given) {
  const fs = require("fs");
  for (const c of [given, f.replace(/\.gdlvl$/, ".route.json"), f.replace(/\.gdlvl$/, ".planned.json")]) if (c && fs.existsSync(c)) {
    const j = JSON.parse(fs.readFileSync(c, "utf8")); const ev = Array.isArray(j) ? j : j.events || j.route || (j.solution && j.solution.events);
    if (Array.isArray(ev)) return ev.filter(e => typeof e === "object").sort((a, b) => a.tick - b.tick);
  }
  return null;
}

function checkLevel(f, o = {}) {
  const { GD, readGdlvl } = require("./io.js");
  const L = readGdlvl(f), lv = GD.parseLevel(L.levelStr), w = GD.makeWorld(lv.objects, lv.header);
  let ev = o.route ? routeOf(f, o.route) : null;
  if (!ev) { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; }
  if (!ev) { try { global.window = global.window || {}; if (!window.GD_LEVELS) require("../viewer/levels.js");   // the viewer's saved routes (in git)
    const e = (window.GD_LEVELS || []).find(l => l.file && f.endsWith(l.file)); if (e && e.solution && e.solution.events) ev = e.solution.events; } catch (e) {} }
  if (!ev) ev = routeOf(f);
  if (!ev) { const all = staticRepeats(GD, lv.objects, lv.header); return { file: f, layout: true, repeats: all.filter(x => x.kind === "REPEAT"), safety: all.filter(x => x.kind === "SAFETY") }; }
  const r = GD.run(w, ev), all = repeatsOf(w, r.path);
  return { file: f, repeats: all.filter(x => x.kind === "REPEAT"), safety: all.filter(x => x.kind === "SAFETY"), dead: !!r.dead };
}
module.exports = { repeatsOf, staticRepeats, checkLevel, routeOf };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json"), ri = a.indexOf("--route"), route = ri >= 0 ? a[ri + 1] : null;
  for (const f of a.filter(x => x.endsWith(".gdlvl"))) {
    const c = checkLevel(f, { route });
    if (json) { console.log(JSON.stringify(c)); continue; }
    if (c.error) { console.log(`${f}: ${c.error}`); continue; }
    console.log(`${f}${c.layout ? " (no route: by the layout)" : ""}: ${c.repeats.length} repeated gravity portal(s), ${c.safety.length} safety portal(s) after a flip mode` + (c.repeats.length ? "" : " -- ok"));
    for (const q of c.repeats) console.log(`  REPEAT block ${q.block}: ${q.grav > 0 ? "normal" : "upside-down"} gravity portal again (${q.through ? "the player flies through it already turned" : q.prevX == null ? "since the start" : "the last one at block " + (q.prevX / 30).toFixed(1)}), nothing in between flips the player`);
  }
}
