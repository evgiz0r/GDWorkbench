#!/usr/bin/env node
// node tools/earlyorb.js <level.gdlvl> [--route r.json] [--in 5]   -- route presses that lean on the edge of a turned orb
//
// The full Hellgate's first GD run (2026-12-23): a -45 degree dash orb pressed before the cube had reached it was taken 9 ticks
// later in GD than in the sim, and the run died at 96%; the 12 pressed inside their orb started on the same tick in both. So
// for every orb turned off the grid the route takes:
//   EARLY   the button went down before the player touched the orb (the dash starts where the box's edge happens to be)
//   EDGE    pressed inside it, but under --in ticks (5) after the first touch
// Upright orbs are a plain box test GD and the sim agree on. Exit 1 on any. Move the press later (tools/handpolish.js press / unpress).
"use strict";
const { GD, readGdlvl } = require("./io.js");

function early(level, events, inside = 5) {
  const w = GD.makeWorld(level.objects, level.header), P = GD.run(w, events).path, out = [], seen = new Set();
  const orbs = new Map(w.items.filter(b => b.kind === "orb" && (b.o.rot || 0) % 90).map(b => [b.i, b]));
  const presses = events.filter(e => e.type === "press").map(e => e.tick);
  for (let k = 1; k < P.length; k++) for (const i of P[k].used || []) {
    if (seen.has(i) || !orbs.has(i)) continue; seen.add(i);
    const b = orbs.get(i), p = presses.filter(t => t <= k).pop();
    let f = k; while (f > 1 && GD.orbTouch(P[f - 1].x, P[f - 1].y, P[f - 1].rot, P[f - 1], b)) f--;
    const by = p - f;                                  // ticks inside the orb when the press lands
    if (p !== undefined && by < inside) out.push({ kind: by < 0 ? "EARLY" : "EDGE", by, press: p, t: +(p / 240).toFixed(2), x: b.o.x, y: b.o.y, id: b.o.id });
  }
  return { orbs: seen.size, out };
}
module.exports = { early };

if (require.main === module) {
  const a = process.argv.slice(2), val = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
  const f = a.find((x, i) => /\.gdlvl$/.test(x) && a[i - 1] !== "--route");
  if (!f) { console.log("node tools/earlyorb.js <level.gdlvl> [--route r.json] [--in 5]"); process.exit(2); }
  const L = readGdlvl(f), level = L.level || GD.parseLevel(L.levelStr), r = val("--route");
  const ev = r ? JSON.parse(require("fs").readFileSync(r, "utf8")).events : require("./sceneview.js").routeOf(f, GD.parseLevel(L.levelStr)).events || [];
  const q = early(level, ev.filter(e => typeof e === "object"), +(val("--in") || 5));
  for (const o of q.out) console.log(`${o.kind}  ${o.t} s  orb ${o.id} at (${o.x}, ${o.y}): pressed ${o.by < 0 ? -o.by + " ticks before the touch" : o.by + " ticks after the touch"}`);
  console.log(`${q.out.length} of ${q.orbs} turned orbs lean on their edge`);
  process.exit(q.out.length ? 1 : 0);
}
