// node tests/looks.js [look ...] -- every look of tools/looks/ (LOOKS.md), in both its colour sets, dresses the bare stage and leaves the
// play exactly as it was, stays inside GD's channels / groups / sizes, draws every hazard again and keeps out of the open play space
"use strict";
const path = require("path"), fs = require("fs"), io = require("../tools/io.js"), LD = require("../tools/lookdress.js"), { STAGE } = require("../tools/lookdemo.js");
const GD = io.GD, TPS = 240, kind = q => (GD.objInfo(q.id) || {}).kind || "decoration", isPlay = q => !/^(decoration|trigger)$/.test(kind(q));
let fail = 0; const bad = m => { fail++; console.log("FAIL " + m); };
const events = JSON.parse(fs.readFileSync(STAGE.replace(".gdlvl", ".route.json"), "utf8")).events, load = () => io.readGdlvl(STAGE).level;
const playKey = q => [q.id, q.x, q.y, q.rot || 0, (q.props || {})[128] || 1].join(), hash = p => p.map(s => s.x.toFixed(3) + "," + s.y.toFixed(3)).join(";");
const bare = load(), before = bare.objects.filter(isPlay).map(playKey).sort().join(";"), path0 = GD.run(GD.makeWorld(bare.objects, bare.header), events).path, run0 = hash(path0);
// the cells the player's body passes through with a unit to spare: nothing solid-looking may be drawn there
const lane = path0.filter((_, i) => i % 12 === 0), beats = LD.beatsOf({ grid: { t0: 1.101, bpm: 145.0119514 }, offset: 1.101 }, 100);
const want = process.argv.slice(2).length ? process.argv.slice(2) : LD.names();
for (const look of want) for (const palette of [0, 1]) {
  const n = `${look} (colours ${palette})`, f0 = fail, L = load(); let r;
  try { r = LD.dress(L, Object.assign({ GD, events, sections: LD.sectionsOf(GD, L, events).map(s => Object.assign(s, { look, palette })) }, beats)); } catch (e) { bad(`${n}: ${e.message}`); continue; }
  if (L.objects.filter(isPlay).map(playKey).sort().join(";") !== before) bad(`${n}: a play object moved or went missing`);
  if (r.objects.some(isPlay)) bad(`${n}: adds something the player can touch`);
  const g = r.objects.flatMap(q => [...String((q.props || {})[57] || "").split("."), (q.props || {})[51], (q.props || {})[71]].filter(Boolean).map(Number)), c = r.objects.flatMap(q => [(q.props || {})[21], q.id === 899 ? q.props[23] : 0].map(v => +v || 0));
  if (g.some(v => v > 9999)) bad(`${n}: groups up to ${Math.max(...g)} (GD stops at 9999)`);
  if (c.some(v => v > 1014 || (v > 999 && v < 1000))) bad(`${n}: a colour channel GD does not have`);
  if (r.objects.length > 130000) bad(`${n}: ${r.objects.length} objects`);
  if (r.objects.some(q => q.id === 211 && (+(q.props[128] || 1) > 5.2 || +(q.props[129] || 1) > 5.2))) bad(`${n}: a square past 150 units (GD drops it when its centre leaves the view)`);
  if (r.objects.some(q => !Number.isFinite(q.x) || !Number.isFinite(q.y))) bad(`${n}: a piece with no place`);
  // every spike is drawn again where it stands (its GD body is faded out)
  const drawn = new Set(r.objects.filter(q => [211, 693].includes(q.id) && +q.props[24] === 7).map(q => Math.round(q.x / 30) + "," + Math.round(q.y / 30))), spikes = L.objects.filter(q => q.id === 8);
  const miss = spikes.filter(q => ![-1, 0, 1].some(i => [-1, 0, 1].some(j => drawn.has(Math.round(q.x / 30) + i + "," + (Math.round(q.y / 30) + j))))); if (miss.length > spikes.length * 0.02) bad(`${n}: ${miss.length} of ${spikes.length} spikes not drawn`);
  // a hazard's drawing (T2) stays at the hazard: a long turned bar there is a dented outline cut wrong (the demo's harpoons, 2026-12-23)
  const saws = L.objects.filter(q => (GD.objInfo(q.id) || {}).shape === "saw"), long = r.objects.filter(q => q.id === 211 && +q.props[24] === 7 && q.rot % 90 && 30 * Math.max(+(q.props[128] || 1), +(q.props[129] || 1)) > 60 && !saws.some(h => Math.hypot(h.x - q.x, h.y - q.y) < 60)); if (long.length) bad(`${n}: ${long.length} long turned bars across the hazards, first at x ${long[0].x | 0}`);
  const front = r.objects.filter(q => q.id === 211 && +q.props[24] === 5 && !(+q.rot % 90) && !q.props[57]).sort((a, b) => a.x - b.x); let over = 0, i0 = 0;
  for (const s of lane) { while (i0 < front.length && front[i0].x < s.x - 100) i0++; for (let i = i0; i < front.length && front[i].x < s.x + 100; i++) { const q = front[i], turn = (+q.rot / 90) % 2, w = 15 * (+(q.props[turn ? 129 : 128] || 1)), h = 15 * (+(q.props[turn ? 128 : 129] || 1)); if (Math.abs(q.x - s.x) < w && Math.abs(q.y - s.y) < h) { over++; break; } } }
  if (over > 3) bad(`${n}: drawn over the player at ${over} of ${lane.length} moments`);
  for (const q of r.objects) L.objects.push(q); L.header = r.header;
  if (palette === 0 && hash(GD.run(GD.makeWorld(L.objects, L.header), events).path) !== run0) bad(`${n}: the route no longer flies the same`);
  if (fail === f0) console.log(`ok   ${n}: ${r.objects.length} objects, groups to ${r.groups}`);
}
console.log(fail ? `${fail} failed` : "all ok"); process.exit(fail ? 1 : 0);
