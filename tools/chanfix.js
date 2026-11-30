// node tools/chanfix.js <level.gdlvl> [...] [--fix]  -- colour channels GD does not have (it draws them WHITE)
//
// Evgeni 2026-11-30, ThroughHell-GDWB v5 in GD at 3%: "everything white something bad" -- the sky, the mountains, the glowing
// cracks, the lava streams and fountains came out plain white. Their channels were 1150-1199 (structdeco / scenes/decochunk.js
// pick them from 1150 up), and GD 2.2 has colour channels 1-999 plus the named ones 1000-1014 (BG, G1, Line, 3DL, Obj, P1, P2,
// LBG, G2, Black, White, Lighter, MG, MG2) -- nothing above. The viewer draws any number, so nobody saw it before the game.
// tools/channels.js only asked "is it defined": a channel past 1014 is defined in our header and still white in GD.
//   check(level) -> [{ch, n}]  channels used past the game's range
//   remap(level) -> {map: {old: new}, n}  every such channel moved to a free number under 1000 in the objects (keys 21, 22,
//                   colour trigger 23 / 50, pulse 51 when it targets a channel, 52 = 0) and in the header's kS38 (keys 6, 9)
// make.js runs remap() on every write (so a builder may keep its 1150+ numbers); score.js / rules.js gate on check().
"use strict";
const VALID = c => (c >= 1 && c <= 999) || (c >= 1000 && c <= 1014);
// channels other passes write by number AFTER a remap may have run (tools/indstyles.js: the jump marks' colour on 970, per
// section 960-969): never a remap target, or the marks' header def overwrites the moved channel (2026-11-30: hellsky's fog
// moved to 970 and came out as the marks' light cyan over the whole sky).
const RESERVED = new Set([960, 961, 962, 963, 964, 965, 966, 967, 968, 969, 970]);

function used(level) {
  const u = new Map(), add = c => { c = +c; if (c) u.set(c, (u.get(c) || 0) + 1); };
  for (const o of level.objects) { const p = o.props || {};
    add(p[21]); add(p[22]);
    if (o.id === 899 || o.id === 1006 && String(p[52] || "0") === "0") { if (o.id === 899) { add(p[23]); add(p[50]); } else { add(p[51]); add(p[50]); } } }
  for (const def of headerDefs(level.header)) { add(def.get("6")); add(def.get("9")); }
  return u;
}
function headerDefs(header) {
  const m = /(^|,)kS38,([^,]*)/.exec(header || ""); if (!m) return [];
  return m[2].split("|").filter(Boolean).map(d => { const a = d.split("_"), mp = new Map(); for (let i = 0; i + 1 < a.length; i += 2) mp.set(a[i], a[i + 1]); return mp; });
}
function check(level) { return [...used(level)].filter(([c]) => !VALID(c)).map(([ch, n]) => ({ ch, n })).sort((a, b) => a.ch - b.ch); }

function remap(level) {
  const u = used(level), bad = [...u.keys()].filter(c => !VALID(c)).sort((a, b) => a - b), map = {};
  if (!bad.length) return { map, n: 0 };
  let next = 999;
  for (const c of bad.slice().reverse()) { while (next > 0 && (u.has(next) || RESERVED.has(next))) next--; if (next <= 0) throw new Error("chanfix: no free colour channel under 1000"); map[c] = next; u.set(next, 1); next--; }
  const mv = v => (v != null && map[+v] != null ? String(map[+v]) : v);
  let n = 0;
  for (const o of level.objects) { const p = o.props; if (!p) continue;
    for (const k of ["21", "22"]) if (p[k] != null && map[+p[k]] != null) { p[k] = mv(p[k]); n++; }
    if (o.id === 899) for (const k of ["23", "50"]) if (p[k] != null && map[+p[k]] != null) { p[k] = mv(p[k]); n++; }
    if (o.id === 1006 && String(p[52] || "0") === "0") for (const k of ["51", "50"]) if (p[k] != null && map[+p[k]] != null) { p[k] = mv(p[k]); n++; } }
  level.header = String(level.header || "").replace(/(^|,)kS38,([^,]*)/, (all, pre, defs) => pre + "kS38," + defs.split("|").map(d => {
    if (!d) return d; const a = d.split("_"); for (let i = 0; i + 1 < a.length; i += 2) if ((a[i] === "6" || a[i] === "9") && map[+a[i + 1]] != null) a[i + 1] = String(map[+a[i + 1]]); return a.join("_"); }).join("|"));
  return { map, n };
}
module.exports = { check, remap, VALID, RESERVED };

if (require.main === module) {
  const fs = require("fs"), a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, writeGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) {
    const R = readGdlvl(f), c = check(R.level);
    console.log(`${c.length ? "WHITE" : "ok   "} ${R.name}: ${c.length ? c.length + " channel(s) past GD's range (drawn white): " + c.map(q => q.ch + " x" + q.n).join(", ") : "every colour channel is one GD has"}`);
    if (c.length && a.includes("--fix")) { const r = remap(R.level); writeGdlvl(f, R.rec, R.level); console.log(`   moved: ${Object.entries(r.map).map(([o, n]) => o + "->" + n).join(" ")} (${r.n} keys) -> ${f}`); }
    else if (c.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}
