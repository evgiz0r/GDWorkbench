// node tools/dashforce.js <level.gdlvl> -- each held dash of the level's planned route released early (by share and by distance to the next floor) or skipped: it must die (12-15 his "force the dash all the way")
const { GD, readGdlvl } = require("./io.js");
const f = require("path").resolve(process.argv[2]), L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header);
const pl = require(f.replace(/\.gdlvl$/, ".planned.json")).events;
// planned.json: bare numbers (1-tick taps) or exact {tick, type} pairs; a pair held over 3 ticks is a dash
const taps = pl.filter(e => typeof e === "number"), holds = [];
const ev = pl.filter(e => typeof e !== "number");
for (let i = 0; i + 1 < ev.length; i += 2) (ev[i + 1].tick - ev[i].tick > 3 ? holds : taps).push(ev[i], ev[i + 1]);
const run = (h) => GD.run(w, taps.concat(h).sort((a, b) => (a.tick ?? a) - (b.tick ?? b)));
const base = run(holds); console.log("base", base.dead ? "DIES " + base.why : "clears", JSON.stringify(holds.slice(0, 2)));
for (let d = 0; d < holds.length; d += 2) {
  const p = holds[d], r = holds[d + 1];
  for (const fr of [0.05, 0.3, 0.6, 0.9, 0.97, 0.99]) {
    const t = Math.round(p.tick + fr * (r.tick - p.tick)), h = holds.slice(); h[d + 1] = Object.assign({}, r, { tick: t });
    const x = run(h); console.log(`dash ${d / 2 + 1} release at ${(fr * 100).toFixed(0)}%:`, x.dead ? "dies (" + x.why + ")" : "LIVES");
  }
  const h = holds.filter((_, i) => i !== d && i !== d + 1), x = run(h); console.log(`dash ${d / 2 + 1} skipped:`, x.dead ? "dies (" + x.why + ")" : "LIVES");
}
// by x: release when the cube is dx before where the floor of the next planet starts
const path = base.path, xs = path.map(s => GD.worldXY(s)[0]);
for (let d = 0; d < holds.length; d += 2) {
  const p = holds[d], r = holds[d + 1]; let land = null;
  // the next floor block: first non-gap floor block after the gap (solid id 1 at y F-15) past the dash start
  const sx = xs[p.tick];
  const floor = L.level.objects.filter(o => o.id === 1 && o.y < 700 && o.x > sx + 200).sort((a, b) => a.x - b.x)[0].x - 15;
  for (const dx of [-240, -90, -45, -20, -5, 5]) {
    const t = xs.findIndex(x => x >= floor + dx); const h = holds.slice(); h[d + 1] = Object.assign({}, r, { tick: t });
    const x = run(h); console.log(`dash ${d / 2 + 1} release ${dx} from the next floor (x ${floor}):`, x.dead ? "dies" : "LIVES");
  }
}
