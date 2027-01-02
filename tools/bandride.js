// usage: node tools/bandride.js <level.gdlvl> [--route r.json] -- where the route rolls along GD's own floor / roof (the band
// edge of a ball / spider / flying band, or GD's ground) instead of a structure. Evgeni 2026-12-18 on the RGB dream: "If we are
// either on the roof or ground, in the spider or the ball, we should just die ... all the blocks are like single paths, and we
// die if we fall". Reads the FINAL level with its planned route (sketchlevel's bandRides counted the run before the seal).
// Exit 1 when any stretch rides an edge.
// typebuild's join check runs `rides` on the joined layout and puts blocks under every such stretch (`cells`), so a build has none.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
// only a mode with a band has one (a cube's ceilY is left over from the mode before)
const BANDED = { ball: 1, spider: 1, ship: 1, ufo: 1, wave: 1, swing: 1 };
// the stretches of a run on a bare edge: {e: "ground" | "band floor" | "band roof", mode, i0, i1 (ticks), x0, x1, y (the edge)}
function rides(world, P) {
  // an edge with a block's face right on it is a structure, not a bare edge
  const cols = new Map();
  for (const s of world.solids || []) { const h = s.d.hit || {}, w = h.w || 30, hh = (h.h || 30) / 2, y = s.o.y + (h.dy || 0);
    for (let c = Math.floor((s.o.x - w / 2 - 14) / 30); c <= Math.floor((s.o.x + w / 2 + 14) / 30); c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push({ x: s.o.x, w: w / 2 + 14, t: y + hh, b: y - hh }); } }
  const face = (x, y, floor) => (cols.get(Math.floor(x / 30)) || []).some(q => Math.abs(q.x - x) < q.w && Math.abs((floor ? q.t : q.b) - y) < 1.5);
  const edge = st => { const h = st.mode === "wave" ? (st.mini ? 6 : 10) : st.mini ? 9 : 15, on = !!BANDED[st.mode];   // (a wave glides 10 off a band's edge, a mini one 6, not its box's half: with 5 here no wave on bare ground was ever seen, GDLM 141, 2027-01-02)
    let e = null, y = 0;
    if (st.y - h <= 0.5) e = "ground";
    else if (on && isFinite(st.floorY) && st.floorY > 0 && st.y - h <= st.floorY + 0.5) { e = "band floor"; y = st.floorY; }
    else if (on && st.ceilY != null && isFinite(st.ceilY) && st.y + h >= st.ceilY - 0.5) { e = "band roof"; y = st.ceilY; }
    return e && !face(st.x, y, e !== "band roof") ? { e, y } : null; };
  const spans = []; let cur = null;
  P.forEach((st, i) => { const q = i < 24 ? null : edge(st); if (q && cur && cur.e === q.e && cur.mode === st.mode && i - cur.i1 <= 2) { cur.i1 = i; cur.x1 = st.x; }
    else if (q) { cur = { e: q.e, y: q.y, i0: i, i1: i, mode: st.mode, x0: st.x, x1: st.x, at: st.y }; spans.push(cur); } });
  return spans;
}
// the grid cells [col, row] that put a structure under (over) one stretch: up to the last whole column before it ends, so what
// comes after a portal at its end still flies free
// GD's own ground has no row under it, so there (with P, the run's path) the floor stands ON it: row 0, from the last column the
// fall still reaches over its top, and the route lands a block higher (Hellgate 1:34 v25: the last ball fell off the last
// structure and rolled 2 s to the end on the ground)
function cells(s, P) {
  if (s.e === "ground") { const out = []; if (!P) return out;
    let i = s.i0; while (i > 0 && P[i].y < 45.5 && P[i].x > s.x0 - 240) i--; if (P[i].y < 45.5) return out;
    for (let c = Math.floor((P[i].x + 15) / 30); (c + 1) * 30 <= s.x1 + 15; c++) out.push([c, 0]);
    return out; }
  const row = s.e === "band roof" ? s.y / 30 : s.y / 30 - 1, out = [];
  if (row < 0 || Math.abs(row - Math.round(row)) > 0.01) return out;
  for (let c = Math.floor((s.x0 - 12) / 30); (c + 1) * 30 <= s.x1 + 5; c++) out.push([c, Math.round(row)]);
  return out;
}
module.exports = { rides, cells };
if (require.main !== module) return;
const io = require(R + "/tools/io.js"), GD = io.GD;
const a = process.argv.slice(2), f = a[0], ri = a.indexOf("--route");
const route = JSON.parse(fs.readFileSync(ri >= 0 ? a[ri + 1] : f.replace(/\.gdlvl$/, ".planned.json"), "utf8"));
// (run on the built world: on the bare parsed level the run ended on its first tick and every level read "ok" -- 2026-12-21)
const lv = GD.parseLevel(io.readGdlvl(f).levelStr), W = GD.makeWorld(lv.objects, lv.header), RUN = GD.run(W, route.events || route), P = RUN.path;
const spans = rides(W, P);
for (const s of spans) console.log(`RIDE ${s.e} ${s.mode} ${(s.i0 / 240).toFixed(2)}-${(s.i1 / 240).toFixed(2)} s (${s.i1 - s.i0 + 1} ticks) at x ${s.x0.toFixed(0)} y ${s.at.toFixed(0)}`);
console.log(`${spans.length ? "BAD" : "ok "} ${spans.reduce((u, s) => u + s.i1 - s.i0 + 1, 0)} ticks on a band edge in ${spans.length} stretches (route ${RUN.done ? "clears" : `dies at ${(P.length / 240).toFixed(2)} s: not checked after it`})`);
process.exit(spans.length || !RUN.done ? 1 : 0);
