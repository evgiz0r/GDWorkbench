// node tools/playnotes.js <level.gdlvl> [--route r.json] [--json]
//   -> nine notes Evgeni gave on Hellgate 1:34 v25 (2026-12-22) that no check caught, read off the saved route:
//        FREE FLIP   a gravity portal in a ball / spider part that turns the player with no press since they left the last surface:
//                    "too many portals that just replace a click. it doesnt have to replace the click." One in a part is fine;
//                    flagged when more than MAX_FREE of the part's flips are such portals.
//        STIFF WAVE  a wave part of short even legs: "too many clicks too little holds and releases ... not wavy". Flagged when the
//                    median leg is under LEG_S seconds, or its longest legs (p90) are no longer than SAME x the median.
//        DIP         a hole or step down in the floor in the last 6 columns before a mode portal taken on the ground: "dont like
//                    this hole before transition". The player runs or rolls over it, so it is no obstacle, only a notch.
//        SAME MODE   a mode portal that gives the mode the player already has ("that ball portal which was weird after a ball ... we need to
//                    make sure we actually switch between game modes", 2026-12-22): neighbour sections must be different modes.
//        LONG JOIN   more than JOIN_S seconds with no input across a mode or speed change: "too big breaks in these transitions".
//        EMPTY       more than EMPTY_S seconds with no input inside one part ("empty", v25 at 34 s: the wave glided level through a big box).
//        SHORT PART  a mode for under PART_S seconds or fewer than PART_N clicks, or a mini / speed stretch of one or two clicks: "the switch
//                    up between speeds and mini ... is too short", "robot and cube ... way too short" (2026-12-23). The cure: tools/longparts.js.
//        BACK FORTH  gravity portals there and back within BACK_S seconds with at most 2 clicks between: "gravity portals are just really
//                    annoying" (2026-12-23).
//   rules.js "play notes" (WARN). Exported: ofLevel(GD, world, events) -> [{kind, t, block, text}], waveLegs(...)
"use strict";
const TPS = 240, MAX_FREE = 0.2, LEG_S = 0.2, SAME = 1.35, JOIN_S = 1.6, EMPTY_S = 1.3, DIP_COLS = 6, PART_S = 3.5, PART_N = 4, BACK_S = 3;
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; }, pct = (a, q) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * q))] : 0; };

// the parts of a route: one mode, split where the speed changes
function parts(path, split = true) { const out = []; let a = 1; for (let k = 2; k <= path.length; k++) if (k === path.length || path[k].mode !== path[a].mode || (split && path[k].sp !== path[a].sp)) { out.push({ a, b: k - 1, mode: path[a].mode }); a = k; } return out; }

// the straight legs a wave flies, in seconds (its vertical direction from tick to tick; a slide counts as a leg of its own)
function waveLegs(path, a, b) { const legs = []; let d = 0, n = 0; for (let k = a + 1; k <= b; k++) { const dy = path[k].y - path[k - 1].y, s = Math.abs(dy) < 0.02 ? 0 : Math.sign(dy); if (s === d) n++; else { if (n > 3) legs.push(n / TPS); d = s; n = 1; } } if (n > 3) legs.push(n / TPS); return legs; }

function ofLevel(GD, w, events) {
  const ev = events.slice().sort((p, q) => p.tick - q.tick), path = GD.run(w, ev).path, out = [], block = k => +(GD.progressX(path[k]) / 30).toFixed(1);
  const say = (kind, k, text) => out.push({ kind, t: +(k / TPS).toFixed(2), block: block(k), text });
  const isDown = e => e.type ? e.type === "press" : e.down !== false, press = ev.filter(isDown).map(e => e.tick);
  const solid = new Set(), slope = new Set(); for (const o of w.objects) { const d = GD.objInfo(o.id, o); if (!d) continue; const c = Math.floor(o.x / 30) + "," + Math.floor(o.y / 30); if (d.kind === "solid") solid.add(c); else if (d.kind === "slope") slope.add(c); }
  const P = parts(path), M = parts(path, false);
  for (const p of P) {
    if (p.mode === "ball" || p.mode === "spider") { let left = p.a, flips = 0; const free = [];   // left: the tick the player last stood
      for (let k = p.a + 1; k <= p.b; k++) { const q = path[k], r = path[k - 1]; if (r.grounded) left = k - 1; if (q.grav === r.grav) continue; flips++;
        if (!press.some(t => t >= left - 2 && t <= k)) free.push(k); }
      if (free.length > 1 && free.length / flips > MAX_FREE) say("FREE FLIP", free[0], `${p.mode}: ${free.length} of ${flips} flips are portals taken with no press (blocks ${free.map(block).join(", ")})`); }
    if (p.mode === "wave" && p.b - p.a > 2.5 * TPS) { const l = waveLegs(path, p.a, p.b), m = med(l), h = pct(l, 0.9); if (m < LEG_S || h < m * SAME) say("STIFF WAVE", p.a, `median leg ${m.toFixed(2)} s, longest legs ${h.toFixed(2)} s (${l.length} legs)`); } }
  for (let i = 1; i < M.length; i++) { const k = M[i].a, g = path[k - 1]; let j = k - 1; if (["ship", "wave", "ufo", "swing"].includes(M[i - 1].mode)) continue;
    while (j > M[i - 1].a && !path[j].grounded) j--; if (k - j > 12 || g.grav < 0) continue;   // on the ground at the portal
    const c1 = Math.floor(GD.progressX(path[k]) / 30), row = c => { for (let r = Math.floor(path[j].y / 30) + 1; r > Math.floor(path[j].y / 30) - 9; r--) if (solid.has(c + "," + r) || slope.has(c + "," + r)) return r; return -99; };
    const h = []; for (let c = c1 - DIP_COLS - 1; c <= c1; c++) h.push(row(c)); for (let q = 1; q < h.length - 1; q++) if (h[q] < Math.max(...h.slice(0, q)) && h[q] < Math.max(...h.slice(q + 1))) { say("DIP", k, `a dip in the floor at column ${c1 - DIP_COLS - 1 + q}, ${c1 - (c1 - DIP_COLS - 1 + q)} before the ${M[i].mode} portal`); break; } }
  const xs = path.map(s => s.x), pm = w.objects.map(o => [o, GD.objInfo(o.id, o)]).filter(([, d]) => d && d.kind === "mode").sort((p, q) => p[0].x - q[0].x); let lastP = -1e9;
  for (const [o, d] of pm) { let lo = 0, hi = xs.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < o.x - 34) lo = m + 1; else hi = m; } const q = path[lo]; let k2 = lo; while (k2 < path.length - 1 && xs[k2] < o.x) k2++;
    if (o.x - lastP < 60 || lo < TPS || Math.abs(path[k2].y - o.y) > 75) continue; lastP = o.x; if (q.mode === d.mode) say("SAME MODE", k2, `a ${d.mode} portal entered as a ${d.mode}: nothing changes`); }
  const all = ev.map(e => e.tick), ch = []; for (let k = 2; k < path.length; k++) if (path[k].mode !== path[k - 1].mode || path[k].sp !== path[k - 1].sp) ch.push(k);
  let lastA = -1; for (const k of ch) { const a = Math.max(0, ...all.filter(t => t <= k)), b = Math.min(path.length - 1, ...all.filter(t => t > k)); if ((b - a) / TPS > JOIN_S && a !== lastA) { lastA = a; say("LONG JOIN", k, `${((b - a) / TPS).toFixed(2)} s with no input across the change to ${path[k].mode}`); } }
  const at = [...new Set(all)].sort((p, q) => p - q); for (let i = 1; i < at.length; i++) { const a = at[i - 1], b = at[i]; if ((b - a) / TPS > EMPTY_S && b < path.length && !ch.some(k => k > a && k <= b)) say("EMPTY", a, `${((b - a) / TPS).toFixed(2)} s with no input inside the ${path[Math.min(a + 1, path.length - 1)].mode} part`); }
  // parts that are over before they begin; the first and the last one, and a part with no clicks at all (an auto), stay out of it
  const clicks = (a, b) => press.filter(t => t >= a && t <= b).length;
  for (let i = 1; i < M.length - 1; i++) { const { a, b, mode } = M[i], n = clicks(a, b), s = (b - a) / TPS; if (n && (s < PART_S || n < PART_N)) say("SHORT PART", a, `${mode} for ${s.toFixed(1)} s, ${n} click${n > 1 ? "s" : ""}`); }
  const runs = f => { const r = []; let a = 1; for (let k = 2; k <= path.length; k++) if (k === path.length || f(path[k]) !== f(path[a])) { r.push({ a, b: k - 1 }); a = k; } return r; };
  for (const [what, f] of [["size", p => !!p.mini], ["speed", p => p.sp]]) { const r = runs(f); for (let i = 1; i < r.length - 1; i++) { const n = clicks(r[i].a, r[i].b), s = (r[i].b - r[i].a) / TPS; if (n < 3 && s < 4 && s > 0.1) say("SHORT PART", r[i].a, `a ${what} change back after ${s.toFixed(1)} s and ${n} click${n === 1 ? "" : "s"}`); } }
  const gp = w.objects.filter(o => o.id === 10 || o.id === 11), flipsAt = []; for (let k = 2; k < path.length; k++) if (path[k].grav !== path[k - 1].grav && path[k].mode === path[k - 1].mode && gp.some(o => Math.abs(o.x - path[k].x) < 45 && Math.abs(o.y - path[k].y) < 75)) flipsAt.push(k);
  for (let i = 1; i < flipsAt.length; i++) { const a = flipsAt[i - 1], b = flipsAt[i]; if ((b - a) / TPS < BACK_S && path[a].grav !== path[b].grav && clicks(a, b) < 3) say("BACK FORTH", a, `${path[a].mode}: gravity portals there and back in ${((b - a) / TPS).toFixed(1)} s, ${clicks(a, b)} click(s) between`); }
  return out.sort((a, b) => a.t - b.t);
}
// mode portals that repeat the mode of the portal just before them with the player still in that mode: [{ mode, block, row }].
// A generated ship piece brings its own portal behind the join's (typebuild takes it out while the route clears).
function doubled(level, route) {
  const { GD } = require("./io.js");
  const w = GD.makeWorld(level.objects, level.header), path = GD.run(w, route.events || route).path || [], out = []; let k = 0;
  for (const o of w.objects.filter(q => (GD.objInfo(q.id, q) || {}).kind === "mode").sort((a, b) => a.x - b.x)) {
    while (k < path.length - 1 && path[k].x < o.x - 34) k++;
    if (k > TPS && path[k].mode === GD.objInfo(o.id, o).mode) out.push({ id: o.id, mode: path[k].mode, block: Math.floor(o.x / 30), row: Math.floor(o.y / 30) }); }
  return out;
}
module.exports = { ofLevel, doubled, waveLegs, parts, MAX_FREE, LEG_S, SAME, JOIN_S, EMPTY_S };
if (require.main === module) {
  const io = require("./io.js"), GD = io.GD, fs = require("fs"), a = process.argv.slice(2), ri = a.indexOf("--route"), f = a[0];
  if (!f) { console.log("node tools/playnotes.js <level.gdlvl> [--route r.json] [--json]"); process.exit(1); }
  const L = io.readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header), rf = ri > 0 ? a[ri + 1] : [".route.json", ".planned.json"].map(e => f.replace(/\.gdlvl$/, e)).find(p => fs.existsSync(p));
  if (!rf) { console.log("no route beside " + f); process.exit(1); }
  const R = JSON.parse(fs.readFileSync(rf, "utf8")), q = ofLevel(GD, w, R.events || R);
  if (a.includes("--json")) console.log(JSON.stringify(q)); else { for (const n of q) console.log(`${n.kind.padEnd(10)} ${String(n.t).padStart(6)} s  block ${String(n.block).padStart(6)}  ${n.text}`);
    const pa = GD.run(w, R.events || R).path; for (const p of parts(pa)) if (p.mode === "wave") { const l = waveLegs(pa, p.a, p.b); console.log(`   wave ${(p.a / TPS).toFixed(1)} s: ${l.length} legs, median ${med(l).toFixed(2)} s, p90 ${pct(l, 0.9).toFixed(2)} s`); }
    console.log(q.length ? `${q.length} note(s)` : "play notes: ok"); }
  process.exit(q.length ? 1 : 0);
}
