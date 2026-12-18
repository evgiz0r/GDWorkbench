// node tools/roommap.js <level.gdlvl | community id> <x0> <x1> <y0> <y1> [--chain <group>] [--who <group>] [--all]
//   A trigger map of one region of a level (GLUNGUS's minigame rooms, 2026-12-18; knowledge/levels/glungus_rooms.md):
//   every trigger inside the box with how it fires (x / touch / spawn), its groups, multi (87), delay (63) and its
//   meaningful keys, sorted by y then x; then the objects in the box by id. `--chain G` follows what spawning group G
//   does (spawn delays added up, randoms / item compares / collisions branching) to depth 6; `--who G` lists every
//   object anywhere that targets group G (51 / 71 / 95 / 80 / 152) and every object in group G. Read-only, numbers only.
const path = require("path");
const io = require("./io.js");
const a = process.argv.slice(2), flagv = f => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : null; };
let src = a[0]; if (!src) { console.log("usage: node tools/roommap.js <level | id> x0 x1 y0 y1 [--chain G] [--who G] [--all]"); process.exit(2); }
if (/^\d+$/.test(src)) src = path.join(__dirname, "..", "local", "community", src + ".gdlvl");
const [x0, x1, y0, y1] = a.slice(1, 5).map(Number);
const O = io.readGdlvl(src).level.objects;
const NAME = { 901: "move", 1049: "toggle", 1268: "spawn", 1346: "rotate", 1616: "stop", 1347: "follow", 2067: "scale", 1912: "random",
  1817: "pickup", 1811: "icount", 1814: "pfollow", 3016: "afollow", 3033: "kfanim", 3620: "icmp", 3619: "iedit", 3604: "event",
  1815: "coll", 1816: "collblk", 1594: "togorb", 3022: "tp", 3600: "end", 2899: "options", 2066: "gravity", 1595: "touch", 2068: "arandom",
  3006: "areamove", 3008: "areascale", 3007: "arearot", 3009: "areafade", 3010: "areatint", 1914: "staticcam", 1913: "zoom", 1916: "camoff",
  1612: "hideP", 1613: "showP", 1932: "pctl", 2900: "rotgame", 1611: "count", 1615: "counter", 1935: "timewarp", 2902: "tpin", 2064: "tpout",
  747: "tportal", 899: "colour", 1007: "alpha", 1006: "pulse", 3024: "areastop", 3608: "sequence", 3602: "sfx", 3603: "editsfx",
  1520: "shake", 1917: "reverse", 2015: "camrot", 3614: "timer", 3615: "timeevt", 3617: "timectl", 3618: "reset", 3619: "iedit",
  3640: "collstate", 3641: "persist", 3642: "btsprite", 3643: "togblk", 3660: "editadv", 3661: "editsong", 3662: "spawnpart",
  1934: "song", 3605: "editsong", 3606: "bgspeed", 3607: "sequence?", 3609: "instcoll", 3612: "mgspeed", 3613: "ui", 2903: "gradient",
  2913: "shader?", 2016: "camguide", 3032: "keyframe", 1915: "cammode?", 2925: "cammode", 2901: "gpoffset", 3023: "objctl", 3029: "chbg",
  3030: "chgr", 3031: "chmg", 3017: "enteff", 3018: "enteff", 3019: "enteff", 3020: "enteff", 3021: "enteff", 1888: "?1888" };
const SKIP = new Set(["1", "2", "3", "57", "62", "11", "87", "155", "36", "21", "22", "24", "25", "64", "67", "20", "61", "41", "42", "43", "44", "45", "46", "47", "48", "49", "50", "128", "129", "32", "4", "5", "6", "108", "35", "135"]);
const P = o => o.props || {};
const gs = o => (P(o)["57"] || "").split(".").filter(Boolean).map(Number);
const how = o => P(o)["62"] === "1" ? "S" : P(o)["11"] === "1" ? "T" : "X";
const isTrig = o => !!NAME[o.id] && o.id !== 1816 && o.id !== 3032;
const fmt = o => { const p = P(o);
  return `${NAME[o.id] || o.id}(${o.id}) ${how(o)}${p["87"] === "1" ? "*" : ""} @${Math.round(o.x)},${Math.round(o.y)}` + (gs(o).length ? ` g[${gs(o).join(".")}]` : "") +
    " " + Object.keys(p).filter(k => !SKIP.has(k)).map(k => `${k}=${String(p[k]).slice(0, 40)}`).join(" "); };
const inb = O.filter(o => o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1);
const byG = new Map(); O.forEach(o => { for (const g of gs(o)) { if (!byG.has(g)) byG.set(g, []); byG.get(g).push(o); } });
const chainG = flagv("--chain"), whoG = flagv("--who");
if (whoG) {
  const G = +whoG, T = String(G), hits = O.filter(o => { const p = P(o); return ["51", "71", "95", "80", "395", "401"].some(k => p[k] === T) || (o.id === 2068 && String(p["152"] || "").split(".").filter((_, i) => i % 2 === 0).includes(T)); });
  console.log(`== targets group ${G}: ${hits.length}`); for (const o of hits) console.log("  " + fmt(o));
  const mem = byG.get(G) || []; const c = {}; mem.forEach(o => { c[o.id] = (c[o.id] || 0) + 1; });
  console.log(`== in group ${G}: ${mem.length} (${Object.entries(c).map(([k, v]) => (NAME[k] || k) + ":" + v).join(" ")})`);
  for (const o of mem.filter(isTrig)) console.log("  " + fmt(o));
  const box = mem.filter(o => !isTrig(o)); if (box.length) { const xs = box.map(o => o.x), ys = box.map(o => o.y);
    console.log(`  non-trigger members x ${Math.min(...xs)}..${Math.max(...xs)} y ${Math.min(...ys)}..${Math.max(...ys)}`); }
  process.exit(0);
}
if (chainG) {
  const seen = new Set();
  const walk = (g, t, d, why) => { const tr = (byG.get(g) || []).filter(o => isTrig(o) && P(o)["62"] === "1");
    console.log(`${"  ".repeat(d)}group ${g} @+${t.toFixed(2)}s ${why}: ${tr.length} spawned triggers`);
    if (d > 6 || seen.has(g + "@" + d)) return; seen.add(g + "@" + d);
    for (const o of tr.sort((p, q) => p.x - q.x)) { const p = P(o), dl = +p["63"] || 0;
      console.log(`${"  ".repeat(d + 1)}${fmt(o)}`);
      if (o.id === 1268) walk(+p["51"], t + dl, d + 1, "spawn");
      if (o.id === 1912) { walk(+p["51"], t, d + 1, `random ${p["10"] || 50}%`); walk(+p["71"], t, d + 1, "random else"); }
      if (o.id === 2068) { const v = String(p["152"] || "").split("."); for (let i = 0; i + 1 < v.length; i += 2) walk(+v[i], t, d + 1, `arandom w${v[i + 1]}`); }
      if (o.id === 3620) { walk(+p["51"], t, d + 1, "icmp true"); if (+p["71"]) walk(+p["71"], t, d + 1, "icmp false"); }
    } };
  walk(+chainG, 0, 0, "root"); process.exit(0);
}
const tr = inb.filter(isTrig).sort((p, q) => q.y - p.y || p.x - q.x);
console.log(`box x ${x0}..${x1} y ${y0}..${y1}: ${inb.length} objects, ${tr.length} triggers`);
for (const o of tr) console.log("  " + fmt(o));
const c = {}; inb.filter(o => !isTrig(o)).forEach(o => { c[o.id] = (c[o.id] || 0) + 1; });
console.log("other objects: " + Object.entries(c).sort((p, q) => q[1] - p[1]).map(([k, v]) => (NAME[k] || k) + ":" + v).join(" "));
if (a.includes("--all")) for (const o of inb.filter(o => !isTrig(o)).sort((p, q) => q.y - p.y || p.x - q.x)) console.log("  . " + fmt(o));
