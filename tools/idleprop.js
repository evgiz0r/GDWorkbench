// node tools/idleprop.js [level.gdlvl ...]   (no args: every levels/*.gdlvl)   -- props that sit idle after they come in
//
// Evgeni 2026-11-30 on GDLM 93 v6: "the tetris pops up too early and pieces fall only after a while". A prop (a panel, a set
// piece: a group of 20+ objects) slides into view with a move trigger (60+ units, not a lock), then nothing happens in it --
// no move, fade, pulse, toggle or turn on any group inside it -- for a long time. A prop should come in when it is needed and
// start at once. Only props that DO something inside at some point count (a panel, a game); scenery that slides in and stays
// is a place.
//   IDLE  the first thing inside the prop happens more than 2.5 s (--max) after the prop has arrived (or it leaves first, after
//         2.5 s in place, and plays later)
// Times come from the level's run (the saved / viewer / planned route, an auto with no press), as the viewer plays it.
// idle(file, {max}) -> [{group, objects, arrive, first, idle}]. Exit 1 when a level has one. In tools/rules.js ("idle prop").
"use strict";
const fs = require("fs"), path = require("path");
const SV = require("./sceneview.js");
const ROOT = path.join(__dirname, "..");
const KINDS = new Set(["move", "alpha", "pulse", "toggle", "rotate", "spawn"]);

function idle(file, o = {}) {
  const max = o.max ?? 2.5, minObjs = o.minObjs ?? 20;
  const P = SV.prepare(file, o), V = P.V || P.vfx, objs = P.level ? P.level.objects : P.objs;
  if (!V) return [];
  // objects per group (triggers left out)
  const members = new Map();
  objs.forEach((q, i) => { if (V.trigIdx && V.trigIdx.has(i)) return; for (const g of V.groups[i] || []) { if (!members.has(g)) members.set(g, []); members.get(g).push(i); } });
  const out = [];
  for (const [g, list] of members) {
    if (list.length < minObjs) continue;
    const moves = (V.move[g] || []).filter(e => !e.lockX && !e.lockY && !e.camY && Math.hypot(e.dx * (e.mx ?? 1), e.dy * (e.my ?? 1)) >= 60 && e.t > 0);
    if (!moves.length) continue;
    const inside = new Set(list);
    // groups inside the prop: every object of theirs is one of the prop's
    const kids = new Set(); for (const [h, l2] of members) if (h !== g && l2.length < list.length && l2.every(i => inside.has(i))) kids.add(h);
    const acts = V.events.filter(e => KINDS.has(e.kind) && kids.has(e.g) && e.t > 0).map(e => e.t).sort((a, b) => a - b);
    if (!acts.length) continue;                                      // scenery that comes in and stays: a place, not a prop that plays
    // each slide in: arrive = its end; the next move of the prop (going out) ends the stay
    moves.forEach((m, j) => {
      const arrive = m.t + m.dur;
      // the stay ends at the prop's next move, or when the prop itself fades out / is toggled off (a slide out of the view)
      const gone = [...(V.alpha[g] || []).filter(e => e.to < 0.05), ...(V.toggle[g] || []).filter(e => !e.on)].map(e => e.t).filter(t => t >= arrive - 0.01);
      const leave = Math.min(j + 1 < moves.length ? moves[j + 1].t : (P.path.length - 1) / SV.TPS, ...gone);
      if (leave - arrive < max) return;                              // just passing through
      const first = acts.find(t => t >= m.t);                        // anything from the start of the slide counts
      if (first == null) return;                                     // it played before and now stays: it has settled into a place
      const wait = (first > leave ? leave : first) - arrive;
      if (wait > max) out.push({ group: g, objects: list.length, arrive: +arrive.toFixed(2), first: first == null ? null : +first.toFixed(2), idle: +wait.toFixed(2) });
    });
  }
  return out;
}
module.exports = { idle };

if (require.main === module) {
  const a = process.argv.slice(2), mi = a.indexOf("--max"), max = mi >= 0 ? +a.splice(mi, 2)[1] : 2.5;
  const files = a.length ? a : fs.readdirSync(path.join(ROOT, "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, "levels", f));
  let bad = 0;
  for (const f of files) {
    let r; try { r = idle(f, { max }); } catch (e) { console.log(`${path.basename(f)}: skipped (${e.message})`); continue; }
    if (r.length) { bad++; console.log(`${path.basename(f)}: IDLE ${r.length} prop(s): ` + r.slice(0, 6).map(q => `group ${q.group} (${q.objects} objects) in at ${q.arrive} s, ${q.first == null ? "nothing happens" : "first move " + q.first + " s"} -> idle ${q.idle} s`).join("; ")); }
  }
  console.log(bad ? `${bad} level(s) with idle props` : "no idle props");
  process.exit(bad ? 1 : 0);
}
