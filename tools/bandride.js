// usage: node tools/bandride.js <level.gdlvl> [--route r.json] -- where the route rolls along GD's own floor / roof (the band
// edge of a ball / spider / flying band, or GD's ground) instead of a structure. Evgeni 2026-12-18 on the RGB dream: "If we are
// either on the roof or ground, in the spider or the ball, we should just die ... all the blocks are like single paths, and we
// die if we fall". Reads the FINAL level with its planned route (sketchlevel's bandRides counted the run before the seal).
// Exit 1 when any stretch rides an edge.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const io = require(R + "/tools/io.js"), GD = io.GD;
const a = process.argv.slice(2), f = a[0], ri = a.indexOf("--route");
const route = JSON.parse(fs.readFileSync(ri >= 0 ? a[ri + 1] : f.replace(/\.gdlvl$/, ".planned.json"), "utf8"));
const lv = GD.parseLevel(io.readGdlvl(f).levelStr), P = GD.run(lv, route.events || route).path;
const edge = st => { const h = st.mini ? 9 : 15;
  if (st.y - h <= 0.5) return "ground";
  if (isFinite(st.floorY) && st.floorY > 0 && st.y - h <= st.floorY + 0.5) return "band floor";
  if (isFinite(st.ceilY) && st.y + h >= st.ceilY - 0.5) return "band roof"; return null; };
const spans = []; let cur = null;
P.forEach((st, i) => { const e = i < 24 ? null : edge(st); if (e && cur && cur.e === e && i - cur.i1 <= 2) cur.i1 = i;
  else if (e) { cur = { e, i0: i, i1: i, mode: st.mode, x: st.x, y: st.y }; spans.push(cur); } });
for (const s of spans) console.log(`RIDE ${s.e} ${s.mode} ${(s.i0 / 240).toFixed(2)}-${(s.i1 / 240).toFixed(2)} s (${s.i1 - s.i0 + 1} ticks) at x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
console.log(`${spans.length ? "BAD" : "ok "} ${spans.reduce((u, s) => u + s.i1 - s.i0 + 1, 0)} ticks on a band edge in ${spans.length} stretches (route ${route.ok === false ? "dies" : "clears"})`);
process.exit(spans.length ? 1 : 0);
