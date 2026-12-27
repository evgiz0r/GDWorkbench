#!/usr/bin/env node
// node tools/airfloor.js <level.gdlvl | version.json.gz> [...] [--route r.json] [--ahead 0.5]
//   -> FLOORS NOBODY CAN SEE: every surface the route lands on or runs along on foot (cube, ball, robot, spider) must be drawn under his feet, and drawn
//      already --ahead seconds before he touches it. Evgeni 2026-12-27 on Desktop chaos at 54 s: "I don't see what am I jumping over there ... it needs to
//      be shown what's gonna happen before it jumps": the two platforms before the first turn were solid and never drawn, and no check said so
//      (tools/airhaz.js looks at what kills, not at what carries).
//   MISSING <s> block <n>: he stands on nothing that is drawn (exit 1) | LATE <s>: what he lands on was not there yet, so the jump was a guess.
//   Drawn = a block or slope one can see, or decoration on B2 and in front of it, at 0.35 opacity or more. rules.js "unseen floors". Test: node tests/airfloor.js
"use strict";
const { GD } = require("./io.js"), VFX = require("../lib/vfx.js").VFX, LOOK = require("../lib/look.js").LOOK, { covers } = require("./airhaz.js"), TPS = 240;
const FOOT = new Set(["cube", "ball", "robot", "spider"]), num = (o, k) => +((o.props || {})[k]) || 0, info = o => GD.objInfo(o.id) || {};
const half = p => (p.mode === "spider" ? 13.5 : 15) * (p.mini ? 0.6 : 1);
function check(L, o = {}) {
  const ahead = Math.round((o.ahead ?? 0.5) * TPS), V = L.vfx, path = L.path, out = [], CELL = 60, cells = new Map();
  const items = L.level.objects.filter(q => { const k = info(q).kind; return num(q, 135) !== 1 && !["trigger", "portal", "orb", "pad", "coin", "hazard"].includes(k) && !(k === "decoration" && num(q, 24) < 1); });
  // by where they are built; what a trigger moves is looked for from its own place at that moment
  const still = q => !(V && L.dyn.has(q._i)), moved = items.filter(q => !still(q)), reach = q => 16 * Math.SQRT2 * (num(q, 32) || 1) * Math.max(Math.abs(num(q, 128) || 1), Math.abs(num(q, 129) || 1));
  for (const q of items) if (still(q)) { const r = reach(q); for (let c = Math.floor((q.x - r) / CELL); c <= Math.floor((q.x + r) / CELL); c++) { if (!cells.has(c)) cells.set(c, []); cells.get(c).push(q); } }
  const state = k => { const S = LOOK.stateAt(L.look, k / TPS); return V ? VFX.stateAt(V, k / TPS, S) : S; };
  const pose = (q, S) => still(q) ? q : VFX.pose(V, S, q, q._i), seen = (q, S) => { const p = pose(q, S); return p && LOOK.objAlpha(p, S.alpha) >= 0.35 ? p : null; };
  // what is drawn there now (a moved thing may have come a long way: a wheel that turns under him)
  const drawn = (k, pts) => { const S = state(k), ok = q => { const p = seen(q, S); return p && pts.some(([x, y]) => covers(p, x, y)); }; return (cells.get(Math.floor(pts[0][0] / CELL)) || []).filter(ok).concat(moved.filter(q => Math.abs(q.x - pts[0][0]) < 4000 && ok(q))); };
  // under his feet, 4 to 14 units into the surface, and a little to both sides (he may stand on its very end)
  const under = p => { const d = p.grav < 0 ? 1 : -1, h = half(p); return [4, 9, 14].flatMap(u => [0, -h * 0.8, h * 0.8].map(s => [p.x + s, p.y + d * (h + u)])); };
  let run = null; const flush = () => { if (run && run.n * 6 / TPS >= 0.05) out.push({ kind: "MISSING", t: +(run.a / TPS).toFixed(2), x: Math.round(path[run.a].x), y: Math.round(path[run.a].y), secs: +(run.n * 6 / TPS).toFixed(2) }); run = null; };
  for (let k = 6; k < path.length; k++) { const p = path[k]; if (!FOOT.has(p.mode) || !p.grounded || p.grav >= 0 && p.y - half(p) < 1) {   // (GD's own ground is always drawn)
      flush(); continue; }
    const landed = !path[k - 1].grounded; if (k % 6 && !landed) continue; const pts = under(p);
    const floor = drawn(k, pts); if (!floor.length) { if (!run) run = { a: k, n: 0 }; run.n++; continue; } flush();
    if (landed && k > ahead + 0.9 * TPS && (S => !floor.some(q => seen(q, S)))(state(k - ahead))) out.push({ kind: "LATE", t: +(k / TPS).toFixed(2), x: Math.round(p.x), y: Math.round(p.y) }); }
  flush(); return out;
}
const say = q => q.kind === "MISSING" ? `MISSING ${q.t} s block ${Math.round(q.x / 30)}: he stands ${q.secs} s on a floor that is not drawn` : `LATE ${q.t} s block ${Math.round(q.x / 30)}: what he lands on was not drawn half a second before`;
module.exports = { check, say };
if (require.main === module) { const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, files = a.filter((q, i) => !q.startsWith("--") && !["--route", "--ahead"].includes(a[i - 1])); let bad = 0;
  for (const f of files) { const row = require("./wbshots.js").loadRow(f, opt("--route")), L = require("../lib/scene.js").prepare(row.level, (row.solution || {}).events || []), r = check(L, { ahead: opt("--ahead") ? +opt("--ahead") : undefined }); bad += r.filter(q => q.kind === "MISSING").length;
    console.log(`${row.name || f}: ${r.length ? r.length + " finding(s)" : "every floor is drawn before he lands on it"}`); for (const q of r) console.log("  " + say(q)); }
  process.exit(bad ? 1 : 0); }
