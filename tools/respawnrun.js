// tools/respawnrun.js <level.gdlvl> [--need 1.5] [--json] -- the run-in after each checkpoint respawn of a lives level.
// Evgeni 2026-12-01 on TowerOfSkill v21 (respawned at floor 2's door at 32%): "i respawn into a spike"; and "between levels need
// that grace of few moments. that would be OK". The v21 door had a spike 4-5 blocks after the landing (towergen's door jump, to cut
// the walk's dead time), and lives.js put the checkpoint on the first grounded tick there (it checked presses, not hazards).
// RULE: after a respawn GD's camera settles for ~1.5 s (memory: "GD respawn camera settles ~1.5 s"), so the player must meet no
// hazard near its path and no needed press for --need s (1.5) from the exit. A door's grace is exempt from the dead-time limits.
// How: each lives exit (a 2064 that a start-lane teleport 2902 at x < LANE targets) is matched to the route tick nearest it; from
// there the route runs on; HAZARD = a hazard within 45 units of the player's centre, PRESS = the route's next press.
// RUN-IN < need -> TIGHT. Exit 1 when any is TIGHT. rules.js "respawn run-in". Test: node tests/respawnrun.js.
const fs = require("fs"), path = require("path");
const { readGdlvl } = require("./io.js"), GD = require("../lib/physics.js");

function routeOf(file, R) {
  for (const f of [file.replace(/\.gdlvl$/, ".probe.json"), file.replace(/\.gdlvl$/, ".planned.json")]) {
    if (!fs.existsSync(f)) continue;
    const ev = JSON.parse(fs.readFileSync(f, "utf8")).events; if (!ev || !ev.length) continue;
    const r = GD.run(GD.makeWorld(R.level.objects, R.level.header), ev); if (!r.dead) return { ev, path: r.path };
  }
  const sol = R.level.solution; if (sol && sol.events) { const r = GD.run(GD.makeWorld(R.level.objects, R.level.header), sol.events); if (!r.dead) return { ev: sol.events, path: r.path }; }
  return null;
}

function check(file, o = {}) {
  // o.level + o.events: a level in memory (tests), else the file and its route
  const need = o.need ?? 1.5, R = o.level ? { level: o.level } : readGdlvl(file), L = R.level, LANE = 150;
  const exitGroups = new Set(L.objects.filter(q => q.id === 2902 && q.x < LANE && q.props && q.props["51"]).map(q => String(q.props["51"])));
  const exits = L.objects.filter(q => q.id === 2064 && String((q.props || {})["57"] || "").split(".").some(g => exitGroups.has(g))).sort((a, b) => a.x - b.x);
  if (!exits.length) return { file, exits: [], issues: [], note: "no lives exits" };
  const rt = o.events ? (r => r.dead ? null : { ev: o.events, path: r.path })(GD.run(GD.makeWorld(L.objects, L.header), o.events)) : routeOf(file, R); if (!rt) return { file, exits: [], issues: ["no route that clears (probe / planned / saved)"] };
  const w = GD.makeWorld(L.objects, L.header), TPS = GD.PHYS.TPS, P = rt.path;
  const haz = w.items.filter(b => b.kind === "hazard");
  const presses = rt.ev.filter(e => e.type === "press").map(e => e.tick);
  const rows = [], issues = [];
  for (const e of exits) {
    let t0 = -1, best = 1e9;
    for (let t = 0; t < P.length; t++) { const d = Math.hypot(P[t].x - e.x, P[t].y - e.y); if (d < best) { best = d; t0 = t; } }
    if (best > 90) { rows.push({ x: Math.round(e.x), far: Math.round(best) }); continue; }
    let hz = null;
    for (let t = t0; t < Math.min(P.length, t0 + Math.round(3 * TPS)); t++) { const s = P[t];
      if (haz.some(b => b.x1 > s.x - 15 && b.x0 < s.x + 45 && b.y1 > s.y - 45 && b.y0 < s.y + 45)) { hz = (t - t0) / TPS; break; } }
    const np = presses.find(p => p >= t0), pr = np == null ? null : (np - t0) / TPS;
    const run = Math.min(hz ?? 9, pr ?? 9), row = { x: Math.round(e.x), t: +(t0 / TPS).toFixed(2), hazard: hz == null ? null : +hz.toFixed(2), press: pr == null ? null : +pr.toFixed(2), run: +run.toFixed(2) };
    rows.push(row);
    if (run < need) issues.push(`TIGHT respawn at x ${row.x} (${row.t} s): ${hz != null && hz <= (pr ?? 9) ? "a hazard" : "a needed press"} after ${row.run} s (need ${need} s)`);
  }
  return { file, need, exits: rows, issues };
}

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => x.endsWith(".gdlvl")), ni = a.indexOf("--need"), need = ni >= 0 ? +a[ni + 1] : 1.5;
  if (!files.length) { console.log("usage: node tools/respawnrun.js <level.gdlvl> ... [--need 1.5] [--json]"); process.exit(2); }
  let bad = 0;
  for (const f of files) { const r = check(f, { need });
    if (a.includes("--json")) { console.log(JSON.stringify(r)); continue; }
    console.log(`${path.basename(f)}: ${r.exits.length} respawn exit(s)${r.note ? " (" + r.note + ")" : ""}`);
    for (const x of r.exits) console.log(x.far != null ? `  x ${x.x}: no route tick near it (${x.far} units)` : `  x ${x.x} (${x.t} s): hazard ${x.hazard ?? "-"} s, press ${x.press ?? "-"} s -> ${x.run >= need ? "ok" : "TIGHT"}`);
    for (const i of r.issues) console.log("  " + i); bad += r.issues.length; }
  process.exit(bad ? 1 : 0);
}
module.exports = { check };
