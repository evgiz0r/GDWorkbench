// node tools/slackfix.js <level.gdlvl> [--min 90] [--route r.json] [--dry] [--out f.gdlvl]
//   require("./slackfix.js").fix({ GD, objects, header, events, min, log }) -> { remove: Set(index), notes: [...] }
// Every press gets a fair window (Evgeni 2026-12-17 on the RGB dream, playing it: "if I jump a bit early on the cloud I die ...
// If I jump there anywhere I just don't need to die. It doesn't need to be a timing, which is like impossible", "some of the
// jumps are infinitely impossible than the others"). For each press whose PLAYER window (lib/windows.js: later inputs
// re-planned) is under `min` ms, the hazard that kills a press just outside the window, early and late, is tried out:
// taken away when the route still clears, the press is still NEEDED (the route with that press left out dies) and the
// window grows to `min` or by 40%+. Never touches blocks, orbs, pads, portals, the pit; a hidden seal spike (o.seal) that bounds a window is not taken out but moved a block further from the play
// with its row neighbours.
// One removal at a time, up to 3 per press; each kept one is a note. Built for sketch levels (his drawn path = the route),
// works on any level with a route.
const fs = require("fs");
const TPS = 240;

function fix({ GD, objects, header, events, min = 90, log = () => {}, maxPerPress = 3 }) {
  require("../lib/difficulty.js"); const WN = require("../lib/windows.js");
  const ev = events.slice().sort((a, b) => a.tick - b.tick);
  const isDeco = q => { const i = GD.objInfo(q.id); return i && i.kind === "decoration" && !(q.id >= 3800 && q.id < 3900) && !q.spawn; };
  const idx = objects.map((q, i) => i).filter(i => !isDeco(objects[i]));
  const remove = new Set(), moved = new Map(), scaled = new Map(), shifted = new Map(), notes = [];
  const at = i => { let q = objects[i]; if (moved.has(i)) q = { ...q, y: q.y + moved.get(i) }; if (shifted.has(i)) q = { ...q, x: q.x + shifted.get(i) };
    if (scaled.has(i)) q = { ...q, props: { ...q.props, 32: String(scaled.get(i)) } }; return q; };
  let live = idx.slice();
  const world = () => { live = idx.filter(i => !remove.has(i)); return GD.makeWorld(live.map(at), header); };
  // a seal spike bounding a window: its row piece (it and the seal spikes within 2 blocks along x on its row) moves one
  // block further from the play (a roof seal up, a floor seal down) -- the seal stays whole, only farther off
  const sealAway = k => { const q = objects[k], dy = q.seal === "under" ? -30 : 30;
    if (q.y + dy < 15) return [];   // never under GD's ground: the ground would become a floor
    // the whole contiguous run of seal spikes on its row (a dent in the seal is one piece: moving half of it opens nothing)
    const row = new Map(idx.filter(i => objects[i].seal && Math.abs(objects[i].y - q.y) < 1).map(i => [Math.round(objects[i].x), i]));
    const out = [k]; for (const d of [-30, 30]) for (let x = Math.round(q.x) + d; row.has(x) && out.length < 16; x += d) out.push(row.get(x));
    return out.map(i => [i, (moved.get(i) || 0) + dy]); };
  const dies = (w, e) => { const r = GD.run(w, e); return r.dead ? r : null; };
  let w = world();
  if (dies(w, ev)) throw new Error("slackfix: the route does not clear to begin with");
  const all = WN.inputWindows(w, ev, null, {});
  const width = m => (m.hi - m.lo) / TPS * 1000;
  const tight = all.filter(m => m.type === "press" && width(m) < min).sort((a, b) => width(a) - width(b));
  log(`${tight.length} of ${all.filter(m => m.type === "press").length} presses under ${min} ms`);
  const byXY = new Map(idx.map(i => [objects[i].id + "@" + Math.round(objects[i].x) + "," + Math.round(objects[i].y), i]));
  const killerAt = (i, j, t) => { const v = ev.map(x => ({ ...x })), d = t - v[i].tick; v[i].tick += d; if (j >= 0) v[j].tick += d;
    const r = dies(w, v); if (!r || !r.killer) return -1; const k = r.killer;
    const key = k.id + "@" + Math.round(k.x) + "," + Math.round(k.y); return byXY.has(key) ? byXY.get(key) : -1; };
  const needed = (i, j) => !!dies(w, ev.filter((e, n) => n !== i && n !== j));
  for (const m of tight) {
    let cur = m, tries = 0; const tried = new Set();
    while (width(cur) < min && tries < maxPerPress) {
      const cands = [killerAt(m.i, m.j, cur.lo - 2), killerAt(m.i, m.j, cur.hi + 2)].filter(k => k >= 0 && !tried.has(k) && !remove.has(k));
      const ok = cands.filter(k => { const q = objects[k], inf = GD.objInfo(q.id); return inf && inf.kind === "hazard" && (q.seal ? true : !q.pit) && (!q.seal || (moved.get(k) || 0) === 0); });
      if (!ok.length && !cands.some(k => !tried.has("step" + k) && (GD.objInfo(objects[k].id) || {}).kind === "solid")) { if (cands.length) log(`  ${(m.tick / TPS).toFixed(2)} s: bounded by ${cands.map(k => objects[k].id + (objects[k].seal ? " (seal)" : "")).join(", ")} -- left`); break; }
      // an orb press whose window is the orb's own reach (a late press misses it, an early one too): the orb GROWS (key 32,
      // 1.3 then 1.5 -- GD's orb box grows with its scale), never moves (his orbs stay where he drew them)
      if (!tried.has("orb")) { tried.add("orb"); const P = GD.run(w, ev).path, u0 = new Set((P[m.tick - 1] || {}).used || []);
        const got0 = [0, 1, 2].flatMap(d => ((P[m.tick + d] || {}).used || []).filter(u => !u0.has(u)));
        const oi = got0.length ? live[got0[0]] : undefined, oq = oi === undefined ? null : objects[oi], of = oq && GD.objInfo(oq.id);
        if (oq && of && /orb/.test(of.kind + " " + (of.name || ""))) for (const sc of [1.3, 1.5]) {
          const prev = scaled.get(oi); scaled.set(oi, sc); const w2 = world(), wSave = w; w = w2;
          const okRoute = !dies(w2, ev), got = okRoute ? WN.inputWindows(w2, ev, null, { only: n => n === m.i })[0] : null;
          if (okRoute && got && needed(m.i, m.j) && (width(got) >= min || width(got) >= width(cur) * 1.4)) {
            notes.push(`${(m.tick / TPS).toFixed(2)} s: the orb at (${Math.round(oq.x)}, ${Math.round(oq.y)}) made ${sc}x bigger -- window ${Math.round(width(cur))} -> ${Math.round(width(got))} ms`);
            log("  " + notes[notes.length - 1]); cur = got; break; }
          log(`  ${(m.tick / TPS).toFixed(2)} s: orb ${sc}x: ${!okRoute ? "route dies" : !got ? "no window" : Math.round(width(got)) + " ms" + (needed(m.i, m.j) ? "" : ", press no longer needed")} -- not kept`);
          if (prev === undefined) scaled.delete(oi); else scaled.set(oi, prev); w = wSave; }
        if (width(cur) >= min) break; }
      // a gravity portal just ahead of an orb / flip press catches only a narrow band of arcs: it may come up to 2 blocks
      // nearer and grow up to 2x tall, so an early or late press still meets it (the orb itself never moves)
      if (!tried.has("gport")) { tried.add("gport"); const P = GD.run(w, ev).path, px = (P[m.tick] || {}).x;
        const gp = px == null ? [] : idx.filter(i => [10, 11].includes(objects[i].id) && objects[i].x > px + 30 && objects[i].x < px + 240 && !shifted.has(i));
        if (gp.length) { const gi = gp.sort((p1, p2) => objects[p1].x - objects[p2].x)[0], wSave = w; let best = null;
          for (const dx of [0, -15, -30, -45, -60]) for (const sc of [1, 1.5, 2]) { if (!dx && sc === 1) continue;
            shifted.set(gi, dx); scaled.set(gi, sc); w = world();
            const okRoute = !dies(w, ev), got = okRoute ? WN.inputWindows(w, ev, null, { only: n => n === m.i })[0] : null;
            if (okRoute && got && got.lo <= m.tick && got.hi >= m.tick && (!best || width(got) > best.wd + 8)) best = { dx, sc, got, wd: width(got) }; }
          shifted.delete(gi); scaled.delete(gi); w = wSave;
          if (best && needed(m.i, m.j) && (best.wd >= min || best.wd >= width(cur) * 1.4)) {
            if (best.dx) shifted.set(gi, best.dx); if (best.sc !== 1) scaled.set(gi, best.sc); w = world();
            notes.push(`${(m.tick / TPS).toFixed(2)} s: the gravity portal at (${Math.round(objects[gi].x)}, ${Math.round(objects[gi].y)}) ${best.dx ? Math.abs(best.dx) + " units nearer" : ""}${best.dx && best.sc !== 1 ? ", " : ""}${best.sc !== 1 ? best.sc + "x tall" : ""} -- window ${Math.round(width(cur))} -> ${Math.round(best.wd)} ms`);
            log("  " + notes[notes.length - 1]); cur = best.got; }
          else log(`  ${(m.tick / TPS).toFixed(2)} s: gravity portal nearer / taller: best ${best ? Math.round(best.wd) + " ms" : "none"} -- not kept`);
          if (width(cur) >= min) break; } }
      // a wall right after a step down: the late press runs into the face of a box one row off the floor it stands on (a
      // spider / ball flip that has to happen in the last few units before the step). The small floor piece (one row,
      // contiguous, at most 6 cells) moves that one row, so it meets the box ahead: the flip then has the whole run under it
      const solidAt = new Map(idx.filter(i => { const f = GD.objInfo(objects[i].id); return f && f.kind === "solid" && objects[i].id !== 1755; })
        .map(i => [Math.round(objects[i].x) + "," + Math.round(objects[i].y), i]));
      const steps = cands.filter(k => { const f = GD.objInfo(objects[k].id); return f && f.kind === "solid" && !tried.has("step" + k); });
      for (const k of steps) { tried.add("step" + k); const q = objects[k];
        for (const dyF of [-30, 30]) { const f0 = solidAt.get(Math.round(q.x - 30) + "," + Math.round(q.y + dyF)); if (f0 === undefined || moved.has(f0)) continue;
          const row = [f0]; for (let x = Math.round(q.x - 60); solidAt.has(x + "," + Math.round(q.y + dyF)); x -= 30) row.push(solidAt.get(x + "," + Math.round(q.y + dyF)));
          if (row.length > 6 || row.some(i => solidAt.has(Math.round(objects[i].x) + "," + Math.round(q.y)))) continue;
          row.forEach(i => moved.set(i, -dyF)); const w2 = world(), wSave = w; w = w2;
          const okRoute = !dies(w2, ev), got = okRoute ? WN.inputWindows(w2, ev, null, { only: n => n === m.i })[0] : null;
          if (okRoute && got && needed(m.i, m.j) && (width(got) >= min || width(got) >= width(cur) * 1.4)) {
            notes.push(`${(m.tick / TPS).toFixed(2)} s: the ${row.length}-block step at (${Math.round(objects[f0].x)}, ${Math.round(objects[f0].y)}) moved a row to meet the box ahead -- window ${Math.round(width(cur))} -> ${Math.round(width(got))} ms`);
            log("  " + notes[notes.length - 1]); cur = got; break; }
          log(`  ${(m.tick / TPS).toFixed(2)} s: step at (${Math.round(objects[f0].x)}, ${Math.round(objects[f0].y)}) moved a row: ${!okRoute ? "route dies" : !got ? "no window" : Math.round(width(got)) + " ms"} -- not kept`);
          row.forEach(i => moved.delete(i)); w = wSave; } }
      if (width(cur) >= min) break;
      let took = false;
      // both edges bounded by the seal (a dent over and under the play): both runs move together, one try
      const sealsK = ok.filter(k => objects[k].seal);
      if (sealsK.length === 2 && !tried.has("pair" + sealsK.join())) { tried.add("pair" + sealsK.join());
        const mv = [...new Map(sealsK.flatMap(sealAway).map(([i, d]) => [i, d]))], old = mv.map(([i]) => [i, moved.get(i)]);
        if (mv.length) { mv.forEach(([i]) => moved.set(i, (old.find(o => o[0] === i)[1] || 0) + (objects[i].seal === "under" ? -30 : 30)));
          const w2 = world(), wSave = w; w = w2; const okRoute = !dies(w2, ev), got = okRoute ? WN.inputWindows(w2, ev, null, { only: n => n === m.i })[0] : null;
          if (okRoute && got && needed(m.i, m.j) && (width(got) >= min || width(got) >= width(cur) * 1.4)) {
            notes.push(`${(m.tick / TPS).toFixed(2)} s: ${mv.length} seal spikes on both sides moved a block away -- window ${Math.round(width(cur))} -> ${Math.round(width(got))} ms`);
            log("  " + notes[notes.length - 1]); cur = got; sealsK.forEach(k => tried.add(k)); continue; }
          log(`  ${(m.tick / TPS).toFixed(2)} s: both seal runs moved away: ${!okRoute ? "route dies" : !got ? "no window" : Math.round(width(got)) + " ms"} -- not kept`);
          old.forEach(([i, d]) => d === undefined ? moved.delete(i) : moved.set(i, d)); w = wSave; } }
      for (const k of ok) { tried.add(k); tries++;
        const seal = objects[k].seal, mv = seal ? sealAway(k) : [], old = mv.map(([i]) => [i, moved.get(i)]);
        if (seal && !mv.length) { tried.add(k); continue; }
        if (seal) mv.forEach(([i, d]) => moved.set(i, d)); else remove.add(k);
        const w2 = world();
        const okRoute = !dies(w2, ev), wSave = w; w = w2;
        const got = okRoute ? WN.inputWindows(w2, ev, null, { only: n => n === m.i })[0] : null;
        if (okRoute && got && needed(m.i, m.j) && (width(got) >= min || width(got) >= width(cur) * 1.4)) {
          const q = objects[k]; notes.push(`${(m.tick / TPS).toFixed(2)} s: ${seal ? mv.length + " seal spikes" : "hazard " + q.id} at (${Math.round(q.x)}, ${Math.round(q.y)}) ${seal ? "moved a block away" : "taken out"} -- window ${Math.round(width(cur))} -> ${Math.round(width(got))} ms`);
          log("  " + notes[notes.length - 1]); cur = got; took = true; break; }
        if (seal) log(`  ${(m.tick / TPS).toFixed(2)} s: ${mv.length} seal spikes at (${Math.round(objects[k].x)}, ${Math.round(objects[k].y)}) moved away: ${!okRoute ? "route dies" : !got ? "no window" : Math.round(width(got)) + " ms" + (needed(m.i, m.j) ? "" : ", press no longer needed")} -- not kept`);
        if (seal) old.forEach(([i, d]) => d === undefined ? moved.delete(i) : moved.set(i, d)); else remove.delete(k); w = wSave; }
      if (!took) break;
    }
    if (width(cur) < min) notes.push(`${(m.tick / TPS).toFixed(2)} s: still ${Math.round(width(cur))} ms`);
  }
  return { remove, moved, scaled, shifted, notes, tight: tight.length };
}

module.exports = { fix };

if (require.main === module) {
  require("./heavy.js").claim();
  const { GD, readGdlvl, writeGdlvl } = require("./io.js"), a = process.argv.slice(2), f = a[0];
  const arg = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
  if (!f) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 9).join("\n")); process.exit(1); }
  const R = readGdlvl(f), L = R.level, rf = arg("route", f.replace(/\.gdlvl$/, ".planned.json"));
  const events = JSON.parse(fs.readFileSync(rf, "utf8")).events;
  const r = fix({ GD, objects: L.objects, header: L.header, events, min: +arg("min", 90), log: s => console.log(s) });
  console.log(`${r.remove.size} hazards to take out, ${r.moved.size} seal spikes moved`);
  if (!a.includes("--dry") && (r.remove.size || r.moved.size || r.scaled.size || r.shifted.size)) { r.moved.forEach((d, i) => { L.objects[i].y += d; }); r.shifted.forEach((d, i) => { L.objects[i].x += d; }); r.scaled.forEach((k, i) => { L.objects[i].props = { ...L.objects[i].props, 32: String(k) }; }); L.objects = L.objects.filter((q, i) => !r.remove.has(i)); writeGdlvl(arg("out", f), Object.assign(R, { level: L })); console.log("written"); }
}
