// node tools/fixroll.js <level.gdlvl | community id> <out.gdlvl> <x,y=group | x,y-group | x,y:key=value> ... [--name "<GD name>"]
//   A copy of a level with its random triggers fixed to one outcome, for GD runs that must take one branch (GLUNGUS's
//   minigame rooms, 2026-12-18: the advanced random 2068 at 13665,3795 picks the room). Each x,y names a trigger by its
//   position: an advanced random (2068) gets key 152 cut to the one group ("257" -> "257.10"); a random (1912) gets its
//   chance (10) set to 100 when the group is its 51, or 0 when it is its 71. Only those keys change: the level string is
//   edited as text (no re-serialising, so nothing else of the level moves). `x,y-group` takes the object at x,y out of
//   that group (key 57): a teleport target with two members (GLUNGUS's rooms each have a twin) then has one. `x,y:key=value`
//   sets one key of the trigger at x,y (a teleport 3022's target 51: the hub straight into the rhythm room). Output goes to local/ (never committed:
//   other people's levels). Prints what it changed.
const fs = require("fs"), path = require("path");
const io = require("./io.js");
const a = process.argv.slice(2), nameI = a.indexOf("--name"), name = nameI >= 0 ? a.splice(nameI, 2)[1] : null;
let [src, out, ...fixes] = a;
if (!src || !out || !fixes.length) { console.log("usage: node tools/fixroll.js <level | id> <out.gdlvl> <x,y=group> ... [--name N]"); process.exit(2); }
if (/^\d+$/.test(src)) src = path.join(__dirname, "..", "local", "community", src + ".gdlvl");
const r = io.readGdlvl(src), GD = io.GD;
const parts = r.levelStr.split(";");
const kv = s => { const v = s.split(","), m = {}; for (let i = 0; i + 1 < v.length; i += 2) m[v[i]] = v[i + 1]; return m; };
const ser = m => Object.entries(m).map(([k, v]) => k + "," + v).join(",");
for (const f of fixes) {
  const u = f.match(/^(-?[\d.]+),(-?[\d.]+)-(\d+)$/);
  if (u) { const [x, y, g] = [+u[1], +u[2], u[3]]; let n = 0;
    for (let i = 1; i < parts.length; i++) { if (!parts[i]) continue; const o = kv(parts[i]);
      if (Math.abs(+o[2] - x) < 2 && Math.abs(+o[3] - y) < 2 && String(o[57] || "").split(".").includes(g)) {
        o[57] = String(o[57]).split(".").filter(v => v !== g).join("."); if (!o[57]) delete o[57]; parts[i] = ser(o); n++;
        console.log(`id ${o[1]} at ${o[2]},${o[3]}: out of group ${g}`); } }
    if (!n) { console.error(`${x},${y}: nothing in group ${g} there`); process.exit(1); } continue; }
  const kq = f.match(/^(-?[\d.]+),(-?[\d.]+):(\d+)=(.*)$/);
  if (kq) { const [x, y, k, v] = [+kq[1], +kq[2], kq[3], kq[4]]; const hits = [];
    for (let i = 1; i < parts.length; i++) { if (!parts[i]) continue; const o = kv(parts[i]); if (Math.abs(+o[2] - x) < 2 && Math.abs(+o[3] - y) < 2 && /^(3022|2068|1912|1268|1049|901|1595|1611)$/.test(o[1])) hits.push(i); }
    if (hits.length !== 1) { console.error(`${x},${y}: ${hits.length} triggers there`); process.exit(1); }
    const o = kv(parts[hits[0]]); console.log(`id ${o[1]} at ${x},${y}: key ${k} ${o[k]} -> ${v}`); o[k] = v; parts[hits[0]] = ser(o); continue; }
  const m = f.match(/^(-?[\d.]+),(-?[\d.]+)=(\d+)$/); if (!m) { console.error("bad fix:", f); process.exit(2); }
  const [x, y, g] = [+m[1], +m[2], m[3]];
  const hits = [];
  for (let i = 1; i < parts.length; i++) { if (!parts[i]) continue; const o = kv(parts[i]); if ((o[1] === "2068" || o[1] === "1912") && +o[2] === x && +o[3] === y) hits.push(i); }
  if (hits.length !== 1) { console.error(`${x},${y}: ${hits.length} random triggers there`); process.exit(1); }
  const o = kv(parts[hits[0]]);
  if (o[1] === "2068") { const v = String(o[152] || "").split("."); let w = null;
    for (let i = 0; i + 1 < v.length; i += 2) if (v[i] === g) w = v[i + 1];
    if (w === null) { console.error(`${x},${y}: group ${g} not among ${o[152]}`); process.exit(1); }
    console.log(`2068 at ${x},${y}: 152 ${o[152]} -> ${g}.${w || 1}`); o[152] = `${g}.${w || 1}`; }
  else { const c = o[51] === g ? "100" : o[71] === g ? "0" : null;
    if (c === null) { console.error(`${x},${y}: 1912 spawns ${o[51]} / ${o[71]}, not ${g}`); process.exit(1); }
    console.log(`1912 at ${x},${y}: chance ${o[10] || 50} -> ${c}`); o[10] = c; }
  parts[hits[0]] = ser(o);
}
GD.setField(r.rec, "k4", "s", io.pack(parts.join(";")));
if (name) GD.setField(r.rec, "k2", "s", name);
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, io.pack(GD.serializeRecord(r.rec)));
console.log("wrote", out);
