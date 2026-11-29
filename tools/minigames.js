// node tools/minigames.js <level.gdlvl | community id> [--all] [--text]   -- how a level stops, holds and restarts its gameplay
//   (Evgeni 2026-11-29, after playing "glungus": levels with "minigames" and pauses inside). Read-only census, numbers only:
//   the header's start mode / platformer flag, then a timeline (by x) of every object that can pause, move or re-stage the
//   player -- teleport trigger 3022 (where its target group lies), teleport portals 747 / 2902 / 2064, hide / show player
//   1612 / 1613, time warp 1935 (key 120), options 2899, rotate gameplay 2900, stop 1616, camera 1913 / 1914 / 1916, mode,
//   speed and gravity portals, end trigger 3600 -- each with how it fires (x / touch 11 / spawned 62), its groups and target,
//   plus the text objects 914 (`--text`: their words, decoded) near them. `--all` prints every row (default: a summary per
//   kind and the timeline of the pause-relevant ones). Results: knowledge/levels/glungus_minigames.md.
const path = require("path"), fs = require("fs");
const io = require("./io.js");
const args = process.argv.slice(2), flag = f => args.includes(f);
let src = args.find(a => !a.startsWith("--"));
if (!src) { console.log("usage: node tools/minigames.js <level.gdlvl | community id> [--all] [--text]"); process.exit(2); }
if (/^\d+$/.test(src)) src = path.join(__dirname, "..", "local", "community", src + ".gdlvl");
const r = io.readGdlvl(src), L = r.level, objs = L.objects;
const hs = typeof L.header === "string" ? L.header.split(",") : [];
const H = {}; for (let i = 0; i + 1 < hs.length; i += 2) H[hs[i]] = hs[i + 1];
const MODES = { 12: "cube", 13: "ship", 47: "ball", 111: "ufo", 660: "wave", 745: "robot", 1331: "spider", 1933: "swing" };
const SPEED = { 200: "0.5x", 201: "1x", 202: "2x", 203: "3x", 1334: "4x" };
const KIND = Object.assign({ 3022: "teleport trig", 747: "teleport portal", 2902: "tp portal in", 2064: "tp portal out", 1612: "hide player",
  1613: "show player", 1935: "time warp", 2899: "options", 2900: "rotate gameplay", 1616: "stop", 1913: "zoom", 1914: "static cam",
  1916: "cam offset", 3600: "end trig", 10: "grav down", 11: "grav up", 2926: "grav toggle" }, ...Object.entries(MODES).map(([k, v]) => ({ [k]: "mode " + v })),
  ...Object.entries(SPEED).map(([k, v]) => ({ [k]: "speed " + v })));
const P = o => o.props || {};
const how = o => P(o)["62"] === "1" ? "spawn" : P(o)["11"] === "1" ? "touch" : "x";
const groupsOf = o => (P(o)["57"] || "").split(".").filter(Boolean);
const byGroup = {}; for (const o of objs) for (const g of groupsOf(o)) (byGroup[g] = byGroup[g] || []).push(o);
const b64 = s => { try { return Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"); } catch (e) { return ""; } };
console.log(`${r.name}: ${objs.length} objects; start mode kA2=${H.kA2 || 0} platformer kA22=${H.kA22 || 0} speed kA4=${H.kA4 || 0} mini kA3=${H.kA3 || 0} dual kA8=${H.kA8 || 0}`);
const rows = objs.filter(o => KIND[o.id]).sort((a, b) => a.x - b.x);
const count = {}; for (const o of rows) { const k = KIND[o.id] + " (" + how(o) + ")"; count[k] = (count[k] || 0) + 1; }
console.log("by kind:", Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", "));
const keep = ["120", "51", "71", "371", "10", "28", "29", "54", "138", "200", "201", "202", "203", "204", "205", "206", "207"];
const fmt = o => {
  const p = P(o), ks = Object.keys(p).filter(k => !["1", "2", "3", "57", "62", "11", "155", "36", "21", "24", "25", "64", "67"].includes(k));
  let s = `x ${Math.round(o.x)} y ${Math.round(o.y)} ${KIND[o.id]} [${how(o)}]` + (groupsOf(o).length ? ` g ${groupsOf(o).slice(0, 4).join(".")}` : "");
  s += " " + ks.filter(k => args.includes("--keys") || keep.includes(k)).map(k => `${k}=${p[k]}`).join(" ");
  if (o.id === 3022 && p["51"]) { const t = byGroup[p["51"]] || []; if (t.length) { const tx = t.map(q => q.x), ty = t.map(q => q.y);
    s += ` -> target g${p["51"]}: ${t.length} obj at x ${Math.round(Math.min(...tx))}..${Math.round(Math.max(...tx))} y ${Math.round(Math.min(...ty))}..${Math.round(Math.max(...ty))}`; } }
  return s;
};
const pauseIds = new Set([3022, 747, 2902, 2064, 1612, 1613, 1935, 2899, 2900, 1616, 3600, 1914]);
for (const o of rows) if (flag("--all") || pauseIds.has(o.id)) console.log("  " + fmt(o));
if (flag("--text")) {
  const T = objs.filter(o => o.id === 914).map(o => ({ x: o.x, y: o.y, t: b64(P(o)["31"]).replace(/\s+/g, " ").slice(0, 40), g: groupsOf(o).slice(0, 2).join(".") })).sort((a, b) => a.x - b.x);
  console.log(`text objects (${T.length}):`); for (const t of T) console.log(`  x ${Math.round(t.x)} y ${Math.round(t.y)} "${t.t}"${t.g ? " g " + t.g : ""}`);
}
