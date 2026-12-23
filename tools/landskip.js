// node tools/landskip.js <level.gdlvl> [...] [--route r.json] [--shift 48] [--json out.json]
// UNPLANNED LANDINGS (Evgeni 2026-12-01, ThroughHell v5.17 at 11%: "need a spike on the right one otherwise we can skip. we
// dont check skips much for now?"): a jump timed a little differently lands on a block top the route never stands on -- a
// pillar ahead, a ledge over the path -- and the player runs on from there, past the part the plan meant. For each press of
// the saved route (cube, robot, ball, spider: the grounded modes), the press (and its release) is moved by -shift..+shift
// ticks in steps of 4, the rest of the route kept; a run that stands on a block the route never stood on and is still alive
// 0.5 s later is reported:
//   SKIP   with the rest of the route unchanged it still clears the level from there
//   LAND   it lives 0.5 s+ on the new block (the rest of the route then dies: a player re-times and may well get on)
// The fix is a spike (or saw) on that block top where the route does not need it: the generator's job (tools/typebuild.js
// blocks them, as it blocks lazy slides); landfix() gives the cells. No solving: a few hundred runs, seconds on a short level.
// Skip checks we have: skippress.js (presses left out), slides.js (ship / wave hold or let go), outside.js (round structures),
// portalpass.js (portals passed), gateseal.js (mode portals flown past), and this one (other block tops).
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const { resume, same } = require("./winrun.js");
const GROUND = new Set(["cube", "robot", "ball", "spider"]);

function landings(levelStr, events, o = {}) {
  const lv = typeof levelStr === "string" ? GD.parseLevel(levelStr) : levelStr, w = GD.playWorld(GD.makeWorld(lv.objects, lv.header));
  const ev = events.filter(e => typeof e === "object").slice().sort((a, b) => a.tick - b.tick);
  const base = GD.run(w, ev), P = base.path, cell = s => s.grounded && s.snapCy != null && s.snapCy > 0 ? s.snapCx + "," + s.snapCy : null;
  const planned0 = [...new Set(P.map(cell).filter(Boolean))].map(c => c.split(",").map(Number)), SH = o.shift || 48, found = new Map();
  // the same platform: a top at the same height within 3 blocks of one the route stood on (landing a block further along
  // the platform the plan uses is no skip)
  const planned = { has: c => { const [x, y] = c.split(",").map(Number); return planned0.some(([px, py]) => py === y && Math.abs(px - x) <= 90); } };
  // o.x0 / x1 (units): only presses made inside that span (a --section rebuild checks the swapped part, tools/needs.js)
  const presses = ev.map((e, i) => i).filter(i => ev[i].type === "press" && (o.x0 == null || ((P[Math.min(ev[i].tick, P.length - 1)] || {}).x ?? 0) >= o.x0 - 300) && (o.x1 == null || ((P[Math.min(ev[i].tick, P.length - 1)] || {}).x ?? 0) < o.x1));
  // each try starts from the route's own state at the first tick it differs, keeps no path, and ends early once it is back on the
  // route (from there it stands only where the route stands, and ends as it ends)
  const B = { run: base }, pl = new Map(), ok = c => { let v = pl.get(c); if (v == null) pl.set(c, v = planned.has(c)); return v; }, last = P.length - 1;
  for (const i of presses) {
    const s0 = P[Math.min(ev[i].tick, P.length - 1)] || {}; if (!GROUND.has(s0.mode)) continue;
    const rel = ev.findIndex((r, j) => j > i && r.type === "release");
    for (let d = -SH; d <= SH; d += 4) {
      if (!d) continue; const t = ev[i].tick + d; if (t < 1) continue;
      const e2 = ev.map((e, j) => j === i || j === rel ? Object.assign({}, e, { tick: e.tick + d }) : e).sort((a, b) => a.tick - b.tick);
      // back on the route counts from the tick both lists of inputs are the same again, the button too
      const T = Math.min(t, ev[i].tick), m = Math.max(ev[i].tick, t, ...(rel < 0 ? [] : [ev[rel].tick, ev[rel].tick + d])), heldAt = L => { let h = false; for (const e of L) if (e.tick <= m) h = e.type === "press"; return h; };
      const next = ev.find(e => e.tick > m), after = 1 + (heldAt(ev) === heldAt(e2) ? m : next ? next.tick : Infinity);
      if (T >= last) continue;   // the route ended before this press
      let k = -1, c = null, joined = false;
      const s = resume(GD, w, B, e2, T, q => {
        if (k < 0 && q.tick >= t) { const cq = cell(q); if (cq && !ok(cq)) { k = q.tick; c = cq; } }
        return joined = q.tick > after && q.tick % 8 === 0 && q.tick < last && same(q, P[q.tick]);
      });
      if (k < 0 || (joined ? last : s.tick) - k < 120) continue;   // never off the route's blocks, or dead within 0.5 s of standing there: no way on
      const clears = joined ? !base.dead && !!base.done : !s.dead && !!s.done, [cx, cy] = c.split(",").map(Number);
      const was = found.get(c); if (!was || (clears && was.kind !== "SKIP")) found.set(c, { kind: clears ? "SKIP" : "LAND", x: cx, y: cy, block: +(cx / 30).toFixed(1), row: Math.round(cy / 30 - 0.5), press: presses.indexOf(i) + 1, shift: d, t: +(t / 240).toFixed(2), mode: s0.mode });
    }
  }
  return { presses: presses.length, list: [...found.values()].sort((a, b) => a.x - b.x) };
}
// the cells to put a spike on: the free cell over each found block top (a typebuild spec's grid: column, row)
function landfix(found) { return found.map(q => ({ c: Math.round(q.x / 30 - 0.5), r: q.row + 1, kind: q.kind })); }
module.exports = { landings, landfix };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  // --fix <spec.json> --level <lvl>: a spike on each found block top, in a free cell the route never passes (typebuild's fixers)
  if (a.includes("--fix")) { const sf = a.find(x => /\.json$/.test(x)), lvf = opt("--level"), spec = JSON.parse(fs.readFileSync(sf, "utf8")), L = readGdlvl(lvf);
    const ev = require("./autoclose.js").routeOf(lvf, L.levelStr); if (!ev) { console.log("landskip: no saved route for " + lvf); process.exit(0); }
    const r = landings(L.levelStr, ev), lvw = GD.parseLevel(L.levelStr), P = GD.run(GD.makeWorld(lvw.objects, lvw.header), ev.filter(e => typeof e === "object")).path;
    const used = new Set(), taken = new Set(spec.objects.filter(Array.isArray).map(e => e[1] + "," + e[2]));
    for (const s of P) for (const dx of [-15, 0, 15]) for (const dy of [-15, 0, 15]) used.add(Math.floor((s.x + dx) / 30) + "," + Math.floor((s.y + dy) / 30));
    let n = 0; for (const q of landfix(r.list)) { const k = q.c + "," + q.r; if (taken.has(k) || used.has(k)) continue; spec.objects.push(["spike", q.c, q.r, {}]); taken.add(k); n++; }
    console.log(`${path.basename(lvf)}: ${r.list.length} unplanned landing(s), ${n} spike(s) added`); if (n) fs.writeFileSync(sf, JSON.stringify(spec, null, 1) + "\n"); process.exit(0); }
  const files = a.filter(x => /\.gdlvl$/.test(x)); if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const all = {};
  for (const f of files) {
    const L = readGdlvl(f), rf = opt("--route");
    const ev = rf ? (j => Array.isArray(j) ? j : j.events)(JSON.parse(fs.readFileSync(rf, "utf8"))) : require("./autoclose.js").routeOf(f, L.levelStr);
    if (!ev) { console.log(f + ": no saved route"); continue; }
    const r = landings(L.levelStr, ev, { shift: +(opt("--shift") || 48) }); all[f] = r;
    console.log(`${path.basename(f)}: ${r.list.filter(q => q.kind === "SKIP").length} SKIP, ${r.list.filter(q => q.kind === "LAND").length} LAND (block tops the route never stands on)`);
    for (const q of r.list) console.log(`  ${q.kind}  block ${q.block} row ${q.row} (${q.mode}, press ${q.press} at ${q.t}s moved ${q.shift > 0 ? "+" : ""}${q.shift} ticks)`);
  }
  if (opt("--json")) fs.writeFileSync(opt("--json"), JSON.stringify(all, null, 1));
}
