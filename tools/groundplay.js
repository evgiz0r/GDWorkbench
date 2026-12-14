// node tools/groundplay.js <level.gdlvl> [...] [--route <solution.json | workbench .json(.gz)>] [--json]  -- play on GD's ground
//
// Evgeni 2026-12-14 (Hellgate v12, a rule for every level): "no default background, no playing on the ground ( i dont want
// those ground blocks anywhere please if possible ) alwys our structures" (g165). Two findings along the route (saved
// solution, else the build's planned presses):
//   GROUND  the player standing / rolling / riding on y 0 (GD's own ground, no block of ours under it) for 0.25 s+, per mode;
//           flying modes riding the band's floor at y 0 count too
//   BARE    a dressed level (structure deco on) that still shows GD's ground: no options trigger 2899 hiding it
//           (structdeco `structures.floor`, on by default since 2026-12-14)
// -> {ground: [{mode, t0, t1}], groundSecs, share, bare}. rules.js "ground play". A level may play on the ground with a stated
// reason (brief.ground: true).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), zlib = require("zlib");
const { readGdlvl, GD } = require("./io.js");
const MIN_S = 0.25, FOOT = 18;

function hidesGround(objs) { return objs.some(o => o.id === 2899 && o.props && (o.props[161] === "1" || o.props[195] === "1")); }
function dressed(objs) { return objs.filter(o => o.id === 211 || o.id === 693).length > 200; }

// the player at y 0 with no solid of ours under the foot: GD's ground holds it
function groundOf(path, world) {
  const cols = new Map(); for (const b of (world && world.items) || []) { if (b.kind !== "solid" && b.kind !== "slope") continue;
    for (let c = Math.floor(b.x0 / 60); c <= Math.floor(b.x1 / 60); c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push(b); } }
  const ours = s => (cols.get(Math.floor(s.x / 60)) || []).some(b => b.x0 <= s.x + 12 && b.x1 >= s.x - 12 && b.y1 <= s.y && b.y1 >= s.y - 30);
  const out = []; let cur = null, tot = 0, n = 0;
  const close = k => { if (cur && (k - cur.k0) / 240 >= MIN_S) { out.push({ mode: cur.mode, t0: +(cur.k0 / 240).toFixed(2), t1: +(k / 240).toFixed(2) }); tot += (k - cur.k0) / 240; } cur = null; };
  for (let k = 0; k < path.length; k += 2) { const s = path[k]; if (!s || s.dead) break; n++;
    const p = GD.worldXY ? GD.worldXY(s) : s, low = (s.grav || 1) > 0 ? p.y - 15 <= FOOT && p.y >= 0 : false;
    const on = low && !ours(p);
    if (on && cur && cur.mode !== s.mode) close(k);
    if (on && !cur) cur = { mode: s.mode, k0: k }; else if (!on && cur) close(k); }
  close(Math.min(path.length, 2 * n));
  const secs = n * 2 / 240;
  return { ground: out, groundSecs: +tot.toFixed(2), share: secs ? +(tot / secs).toFixed(3) : 0 };
}

function check(level, events) {
  const world = GD.makeWorld(level.objects, level.header), run = GD.run(world, events || []);
  const r = groundOf(run.path || run, world); r.bare = dressed(level.objects) && !hidesGround(level.objects); return r;
}

function routeFrom(f) { const raw = f.endsWith(".gz") ? zlib.gunzipSync(fs.readFileSync(f)).toString() : fs.readFileSync(f, "utf8"); const j = JSON.parse(raw);
  return (j.solution && j.solution.events) || j.events || (j.route && j.route.events) || j; }

module.exports = { check, groundOf, hidesGround };

if (require.main === module) {
  const args = process.argv.slice(2), ri = args.indexOf("--route"), route = ri >= 0 ? routeFrom(args[ri + 1]) : null, asJson = args.includes("--json");
  const files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--route");
  for (const f of files) { const R = readGdlvl(f); let ev = route, src = "--route";
    if (!ev) { try { const S = require("./solutions.js").get(R.levelStr, true); if (S && S.events) { ev = S.events; src = "saved"; } } catch (e) {} }
    if (!ev) { try { ev = require("./planned.js").plannedEvents(R.name, f); src = "planned"; } catch (e) {} }
    if (!ev) { console.log(`${R.name}: no route (a ghost run on the ground says nothing)`); continue; }
    const r = check(R.level, ev);
    if (asJson) { console.log(JSON.stringify(Object.assign({ name: R.name }, r))); continue; }
    console.log(`${R.name} (${src}): ${r.groundSecs} s on GD's ground (${Math.round(r.share * 100)}% of the run), ${r.ground.length} stretch(es)${r.bare ? "; BARE: GD's ground shows (no 2899 hiding it)" : ""}`);
    for (const g of r.ground.slice(0, 20)) console.log(`   GROUND ${g.mode} ${g.t0}-${g.t1} s`); }
}
