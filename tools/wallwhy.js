// node tools/wallwhy.js <n | c<id>> [...] [--json]   -- why a failed solve stops: the wall, from the saved raw solve
//   (local/difficulty/NN.json or c<id>.json: its events die where the search's furthest state died).
//   Prints the death (x, block, %, mode, gravity, why), the killer with its keys, what is near it, whether the killer is
//   a MOVING object (a trigger targets one of its groups -- modelled or not), and every gameplay trigger kind before the
//   death that the sim does NOT model (lib/physics.js readTriggers), with its count and first x. A wall with unmodelled
//   triggers before it is a "model it first" wall (colour / alpha / pulse triggers are left out: they move no hitbox); a static killer with nothing unmodelled is a search or hitbox wall.
//   Built 2026-12-03 for the Top 1 ladder (DIFFICULTY.md "The Top 1 ladder"): many 2018+ Top 1s die in their first 5%.
//   Light: one replay of the saved events, no heavy slot.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), G = require("../lib/physics.js"), GD = require("../lib/gd.js"), O = require("../lib/objects.js");
const { readGdlvl, unpack } = require("./io.js");
// gameplay triggers lib/physics.js runs (readTriggers + the time warp)
// Run 10 / 11 (2026-12-13): item compare / edit 3620 / 3619, follow player y 1814, area scale 3008, advanced follow 3016,
// keyframes 3032 / 3033 joined (each behind its switch in lib/physics.js)
const MODELLED = new Set([901, 1049, 1268, 1346, 1616, 1347, 2067, 1912, 1817, 1811, 3604, 1815, 1935, 1594, 3022, 3600, 3006,
  3619, 3620, 1814, 3008, 3016, 3032, 3033,
  // Run 12 (2026-12-14): the gravity trigger 2066 (GDLM_GRAVTRIG); options 2899: its one player-1 physics setting is
  // "disable controls" (165, measured 2026-12-12) -- GJBaseGameLayer::processOptionsTrigger otherwise only hides / shows things,
  // sets sounds, respawn time, dual gravity link and boost slide (none in the stuck levels' census); persistent item 3641 and
  // on death 1812 act only across attempts, and the solver plays one attempt
  2066, 2899, 3641, 1812, 1595]);   // 1595 touch: Run 12, GDLM_TOUCHTRIG
// triggers that can change what the player meets (hitboxes, the player, the flow); camera / colour / sound ones left out
const GAMEPLAY = { 2068: "advanced random", 1814: "follow player y", 1595: "touch", 1611: "count", 1812: "on death", 1932: "player control",
  2899: "options", 3006: "area move", 3007: "area rotate", 3008: "area scale", 3009: "area fade", 3010: "area tint",
  3011: "edit area move", 3012: "edit area rotate", 3013: "edit area scale", 3014: "edit area fade", 3015: "edit area tint",
  3016: "advanced follow", 3660: "edit advanced follow", 3661: "re-target advanced follow", 3022: "teleport trigger",
  3600: "end", 3618: "reset", 3619: "item edit", 3620: "item compare", 3641: "persistent item", 3608: "sequence",
  3614: "time", 3615: "time event", 3617: "time control", 2066: "gravity trigger", 3032: "keyframe", 3033: "keyframe anim",
  1520: "shake", 3024: "area stop", 1934: "song", 2062: "camera edge", 2900: "rotate gameplay", 3029: "bg change",
  3604: "event", 1913: "zoom", 1916: "static camera", 2901: "gameplay offset", 2903: "gradient", 3609: "ui", 3640: "collision state",
  3643: "toggle block (2.2)", 3602: "sfx", 3606: "bg speed", 3612: "mg speed" };
const CAMERA_ONLY = new Set([1520, 1934, 2062, 3029, 1913, 1916, 2903, 3609, 3602, 3606, 3612]);
function levelText(n) {
  if (/^c\d+$/.test(n)) return readGdlvl(path.join(ROOT, "local", "community", n.slice(1) + ".gdlvl")).levelStr;
  const j = path.join(ROOT, "local", "official_" + String(n).padStart(2, "0") + ".json");
  if (fs.existsSync(j)) return JSON.parse(fs.readFileSync(j, "utf8")).level;
  return unpack(fs.readFileSync(path.join(require("./gdpaths.js").levelsDir(), n + ".txt"), "utf8"));
}
const groupsOf = o => String((o.props || {})["57"] || "").split(".").filter(Boolean).map(Number);
function why(n) {
  const L = GD.parseLevel(levelText(n)), W = G.makeWorld(L.objects, L.header);
  let f = path.join(ROOT, "local", "difficulty", (/^c/.test(n) ? n : String(n).padStart(2, "0")) + ".json");
  // a capped run keeps only its checkpoint, and an older full solve may still lie beside it: take the newer one
  const fp = f.replace(/\.json$/, ".part.json");
  if (fs.existsSync(fp) && (!fs.existsSync(f) || fs.statSync(fp).mtimeMs > fs.statSync(f).mtimeMs)) f = fp;
  if (!fs.existsSync(f)) return { n, err: "no saved solve " + f };
  const sol = JSON.parse(fs.readFileSync(f, "utf8")), r = G.run(W, sol.events || []), e = r.end;
  // block / % from the run's progress (G.progressX): in a level that teleports or turns its gameplay (2900) the world x is
  // elsewhere (GLUNGUS 2026-12-17: world x 19714 = block 657 "37%", while the solver's stop was progress block 458, 25.9%)
  const px = G.progressX(e);
  const out = { n, ok: !!sol.ok, x: +e.x.toFixed(1), progress: +px.toFixed(1), block: +(px / 30).toFixed(1), pct: +(100 * px / W.endX).toFixed(1), y: +e.y.toFixed(1),
    mode: e.mode + (e.mini ? " mini" : "") + (e.dual ? " dual" : ""), grav: e.grav, why: r.why || (r.done ? "clears" : "alive at the end of the events"), tick: r.path.length };
  const desc = o => { const i = O.objInfo(o.id) || {}; return { id: o.id, name: i.name || "?", kind: i.kind || "?", x: Math.round(o.x), y: Math.round(o.y), rot: o.rot || 0, keys: o.props || {} }; };
  // which triggers target a group (key 51; 71 = the second group of some): modelled or not
  const targets = new Map();
  for (const o of L.objects) for (const k of ["51", "71"]) { const g = +((o.props || {})[k] || 0); if (!g) continue;
    if (!targets.has(g)) targets.set(g, []); targets.get(g).push(o); }
  const moving = o => { const ts = []; for (const g of groupsOf(o)) for (const t of targets.get(g) || []) if (MODELLED.has(t.id) || (GAMEPLAY[t.id] && !CAMERA_ONLY.has(t.id))) ts.push({ group: g, id: t.id, x: Math.round(t.x), modelled: MODELLED.has(t.id) }); return ts; };
  if (r.killer) out.killer = { ...desc(r.killer), triggers: moving(r.killer).slice(0, 8) };
  out.near = L.objects.filter(o => Math.abs(o.x - e.x) < 60 && Math.abs(o.y - e.y) < 60 && !/deco|trigger/.test((O.objInfo(o.id) || {}).kind || "deco"))
    .slice(0, 12).map(o => ({ ...desc(o), moving: moving(o).length }));
  const un = new Map(), mod = new Map();
  for (const o of L.objects) { if (o.x > e.x + 300) continue;
    const m = MODELLED.has(o.id) || (o.id === 2899 && +(o.props || {})["165"]) ? mod : GAMEPLAY[o.id] && !CAMERA_ONLY.has(o.id) ? un : null; if (!m) continue;
    const c = m.get(o.id) || { id: o.id, name: GAMEPLAY[o.id] || (O.objInfo(o.id) || {}).name, n: 0, firstX: Math.round(o.x) }; c.n++; m.set(o.id, c); }
  out.unmodelled = [...un.values()].sort((a, b) => a.firstX - b.firstX);
  out.modelled = [...mod.values()].map(c => `${c.id} x${c.n}`).join(", ");
  // a "skipped a portal" stop (the strict sweep's furthest state passed a portal untaken): the replay of the saved events says
  // little (often 0 events), so name the portals round the stop, where the furthest state was, and what moves / hides them
  if (sol.why === "skipped a portal") {
    out.skip = { skipped: sol.skipped || null, x: sol.dieX != null ? Math.round(sol.dieX) : null, y: sol.dieY != null ? sol.dieY : null, mode: sol.dieMode || null };
    const PK = ["mode", "gravity", "speed", "size", "teleport", "dual"], X = sol.dieX != null ? sol.dieX : e.x;
    out.portals = W.items.filter(b => PK.includes(b.kind) && b.x1 > X - 450 && b.x0 < X + 150).map(b => ({ name: b.d.name, x: Math.round((b.x0 + b.x1) / 2),
      y: Math.round((b.y0 + b.y1) / 2), h: Math.round(b.y1 - b.y0), trap: !!b.trap, groups: groupsOf(b.o), triggers: moving(b.o).slice(0, 6) }));
  }
  out.start = { mode: (L.header || {}).kA2, speed: (L.header || {}).kA4, mini: (L.header || {}).kA3, dual: (L.header || {}).kA8, grav: (L.header || {}).kA11 };
  return out;
}
if (require.main === module) {
  const args = process.argv.slice(2).filter(a => !a.startsWith("--")), json = process.argv.includes("--json");
  if (!args.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const a of args) {
    const n = /^\d{4,}$/.test(a) ? "c" + a : a; let w;
    try { w = why(n); } catch (err) { console.log(`== ${n}: ${err.message}`); continue; }
    if (json) { console.log(JSON.stringify(w)); continue; }
    if (w.err) { console.log(`== ${n}: ${w.err}`); continue; }
    console.log(`== ${n}: ${w.ok ? "CLEARS" : "dies"} at block ${w.block} (${w.pct}%, progress x ${w.progress}; world x ${w.x}), y ${w.y}, ${w.mode}, gravity ${w.grav}, why ${w.why}, tick ${w.tick}`);
    if (w.skip) console.log(`   strict sweep's furthest state: x ${w.skip.x}, y ${w.skip.y}, ${w.skip.mode}; skipped ${w.skip.skipped || "(not saved: re-solve)"}`);
    for (const p of w.portals || []) console.log(`   portal ${p.name} at ${p.x},${p.y} (h ${p.h})${p.trap ? " trap" : ""}${p.groups.length ? " groups " + p.groups.join(".") : ""}` +
      (p.triggers.length ? ` -- ${p.triggers.map(t => `${t.id}${t.modelled ? "" : " (not modelled)"} on ${t.group} at x ${t.x}`).join("; ")}` : ""));
    if (w.killer) console.log(`   killer ${w.killer.id} ${w.killer.name} (${w.killer.kind}) at ${w.killer.x},${w.killer.y} rot ${w.killer.rot}  keys ${JSON.stringify(w.killer.keys).slice(0, 140)}` +
      (w.killer.triggers.length ? `\n   MOVES: ${w.killer.triggers.map(t => `${t.id}${t.modelled ? "" : " (not modelled)"} on group ${t.group} at x ${t.x}`).join("; ")}` : "  (static)"));
    for (const o of w.near) if (!w.killer || o.x !== w.killer.x || o.y !== w.killer.y || o.id !== w.killer.id) console.log(`   near ${o.id} ${o.name} (${o.kind}) at ${o.x},${o.y} rot ${o.rot}${o.moving ? " MOVING" : ""}`);
    console.log(`   unmodelled before it: ${w.unmodelled.length ? w.unmodelled.map(c => `${c.id} ${c.name} x${c.n} (first x ${c.firstX})`).join(", ") : "none"}`);
    console.log(`   modelled triggers before it: ${w.modelled || "none"}`);
  }
}
module.exports = { why, MODELLED, GAMEPLAY };
