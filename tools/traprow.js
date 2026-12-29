#!/usr/bin/env node
// node tools/traprow.js <community id> <route.json> : when a route ends on an object that has been MOVED far from its place, the rows of touch triggers behind the triggers that move it.
//   Such a row is often one to fly through: missed, a wall comes back over him (Shadow #1 26949498, 2026-12-29). Feed it to the search: floodroute.js --gate x0:x1:y0:y1 (his middle; the row +- 15 and half a player).
//   Rows of one height are printed as one line. Light: one replay.
process.env.GDLM_ENDGD = "1";
const { GD, readGdlvl } = require("./io.js"), fs = require("fs"), path = require("path");
const [id, r] = process.argv.slice(2);
if (!r) { console.log("usage: node tools/traprow.js <id> <route.json>"); process.exit(1); }
const L = readGdlvl(path.join(__dirname, "..", "local/community/" + id + ".gdlvl")).level, w = GD.playWorld(GD.makeWorld(L.objects, L.header));
const p = GD.run(w, JSON.parse(fs.readFileSync(r)).events, { asGame: true }).path, z = p[p.length - 1], K = z.killer;
if (!K) { console.log(id, "ends", p.length - 1, "with no killer", z.why || ""); process.exit(); }
const b = w.items.find(b => b.o.id === K.id && b.o.x === K.x && b.o.y === K.y), a = b && GD.posedObjects(w, z).find(a => a.i === b.i), dx = a ? a.o.x - K.x : 0, dy = a ? a.o.y - K.y : 0;
console.log(id, "ends", p.length - 1, "x", z.x | 0, z.y | 0, "on", K.id, "moved", dx.toFixed(0), dy.toFixed(0));
if (Math.hypot(dx, dy) < 60) { console.log("not far from its place: no trap of this kind"); process.exit(); }
const G = o => String(o.props[57] || "").split(".").filter(Boolean), T = L.objects.filter(o => o.props[51] !== undefined || o.props[71] !== undefined), seen = new Set(), rows = new Map();
let want = new Set(G(K));
for (let d = 0; d < 4; d++) {
  const nx = new Set();
  for (const o of T) {
    if (seen.has(o) || ![o.props[51], o.props[71]].some(g => want.has(String(g)))) continue;
    seen.add(o);
    if (String(o.props[11]) === "1") { const k = o.id + " y " + o.y + " -> group " + o.props[51]; (rows.get(k) || rows.set(k, []).get(k)).push(o.x); }
    if (String(o.props[11]) === "1" || String(o.props[62]) === "1") for (const g of G(o)) nx.add(g);   // the touch triggers too: a row can move another row out of his way
  }
  want = nx;
}
for (const [k, xs] of [...rows].sort((a, b) => Math.min(...a[1]) - Math.min(...b[1]))) console.log("  touch", k, "x" + xs.length, Math.min(...xs) + " to " + Math.max(...xs));
