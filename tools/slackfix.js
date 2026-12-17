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
  const remove = new Set(), moved = new Map(), notes = [];
  const at = i => moved.has(i) ? { ...objects[i], y: objects[i].y + moved.get(i) } : objects[i];
  const world = () => GD.makeWorld(idx.filter(i => !remove.has(i)).map(at), header);
  // a seal spike bounding a window: its row piece (it and the seal spikes within 2 blocks along x on its row) moves one
  // block further from the play (a roof seal up, a floor seal down) -- the seal stays whole, only farther off
  const sealAway = k => { const q = objects[k], dy = q.seal === "under" ? -30 : 30;
    if (q.y + dy < 15) return [];   // never under GD's ground: the ground would become a floor
    return idx.filter(i => objects[i].seal && Math.abs(objects[i].y - q.y) < 1 && Math.abs(objects[i].x - q.x) <= 60).map(i => [i, (moved.get(i) || 0) + dy]); };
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
      if (!ok.length) { if (cands.length) log(`  ${(m.tick / TPS).toFixed(2)} s: bounded by ${cands.map(k => objects[k].id + (objects[k].seal ? " (seal)" : "")).join(", ")} -- left`); break; }
      let took = false;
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
        if (seal) old.forEach(([i, d]) => d === undefined ? moved.delete(i) : moved.set(i, d)); else remove.delete(k); w = wSave; }
      if (!took) break;
    }
    if (width(cur) < min) notes.push(`${(m.tick / TPS).toFixed(2)} s: still ${Math.round(width(cur))} ms`);
  }
  return { remove, moved, notes, tight: tight.length };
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
  if (!a.includes("--dry") && (r.remove.size || r.moved.size)) { r.moved.forEach((d, i) => { L.objects[i].y += d; }); L.objects = L.objects.filter((q, i) => !r.remove.has(i)); writeGdlvl(arg("out", f), Object.assign(R, { level: L })); console.log("written"); }
}
