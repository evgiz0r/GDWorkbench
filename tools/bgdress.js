#!/usr/bin/env node
// node tools/bgdress.js <level | official:N | save:<name>> [--scenes meadow,forest,snow,city] [--cuts x1,x2,...] [--zoom 1]
//                      [--out local/bgdress/<name>.gdlvl] [--shots]
//   -> ANY level with the background art kit (tools/bgart.js) behind it: the level cut into stretches (equal, or at --cuts in
//      world x), one scene per stretch crossfading into the next, GD's own background / ground / middleground hidden, a floor of
//      our own under the play. The gameplay is untouched, so the level's saved route still plays it; that route is written beside
//      the output as <out>.route.json (play it in GD: node tools/probe.js play file:<out> --events <out>.route.json).
//      Evgeni 2026-12-13: "can we like take stereo madness and put this deco across it?" A main level is RobTop's: its dressed copy
//      stays in local/ (default out), never committed or uploaded.
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js"), BA = require("./bgart.js");
const ROOT = path.join(__dirname, "..");

function dress(levelStr, o = {}) {
  const { GD } = require("./io.js");
  const lv = GD.parseLevel(levelStr);
  const play = lv.objects.filter(q => q.id !== 1764);
  const end = Math.max(...play.map(q => q.x)) + 300;
  const names = o.scenes || ["meadow", "forest", "snow", "city"];
  const cuts = o.cuts || names.slice(1).map((_, i) => Math.round(end * (i + 1) / names.length));
  // the view width in units at the widest zoom the level reaches (its own 1913 zoom triggers: key 371), 820 at zoom 0.7
  const zs = lv.objects.filter(q => q.id === 1913 && q.props && +q.props[371] > 0).map(q => +q.props[371]);
  const zoom = o.zoom ?? 1, W = Math.round(575 / Math.min(zoom, ...zs));
  const edges = [0, ...cuts, end + W], add = [], defs = {};
  names.forEach((name, i) => {
    const x0 = edges[i], x1 = edges[i + 1], ch0 = 520 + i * 20, g0 = 6100 + i * 20;
    // each scene drawn a little past its stretch so the crossfade (0.6 s) has both behind it
    const sc = BA.scene(name, Math.max(0, x0 - W / 2), x1 + W / 2, { ch0, g0, seed: 11 + i, screen: W, fade: i ? [x0, i < names.length - 1 ? x1 + W * 0.3 : 1e7] : [0, i < names.length - 1 ? x1 + W * 0.3 : 1e7] });
    add.push(...sc.objects); Object.assign(defs, sc.channels);
  });
  // our floor under the play: GD's ground is hidden (2899 161 / 195 at x -2) and the play runs on ONE row of the level's own
  // gameplay block (its most used block skin with that block's colour channels), top on GD's hidden ground, one per 30 units (GD
  // culls by centre). Evgeni 2026-12-13: no lit line ("that super solid line on the top of the ground is mega annoying"), "the
  // ground should be the same texture/whatever as the rest of the blocks". No ramp up to a raised floor: GD launches the cube ~1
  // block off a ramp's top at 0.5 s. Under the row each scene's own "under" row shows (tools/bgart.js: a pond, soil, the street's
  // lower floors, lava, ice, with a ragged top). Only a dark fill on B5 stays far behind, for the 0.6 s scene crossfades.
  const skins = {}; for (const q of play) if (q.id >= 1 && q.id <= 8) { const k = [q.id, (q.props || {})[21] || "", (q.props || {})[22] || ""].join("|"); skins[k] = (skins[k] || 0) + 1; }
  const [fid, fbody, fedge] = (Object.entries(skins).sort((a, b) => b[1] - a[1])[0] || ["1||"])[0].split("|");
  const solidEnd = Math.max(...play.filter(q => q.id >= 1 && q.id <= 8 || q.id === 8 || q.id === 39).map(q => q.x), 0) + 200;
  for (let x0 = -300; x0 < end + W; x0 += 150) { const x = x0 + 75;
    for (const y of [-25, -75, -125, -175]) add.push(K.obj(211, x, y, { ch: 996, z: "B5", zo: -6000, sx: 5, sy: 50 / 30 }));
    for (let bx = x0; bx < x0 + 150 && bx < solidEnd; bx += 30) { const props = { 64: "1", 67: "1" }; if (fbody) props[21] = fbody; if (fedge) props[22] = fedge;
      add.push({ id: +fid, x: bx + 15, y: -15, rot: 0, flipX: false, flipY: false, props }); } }
  Object.assign(defs, { 996: { rgb: [30, 32, 40] } });
  add.push(K.trig(2899, -2, { 161: "1", 195: "1" }));
  if (zoom !== 1) add.push(K.zoom(5, zoom, 0));
  const header = K.channels(GD.serializeLevel({ header: lv.header, objects: [] }).split(";")[0], defs);
  const objStr = q => { let s = `1,${q.id},2,${(+q.x).toFixed(2)},3,${(+q.y).toFixed(2)}`; if (q.flipX) s += ",4,1"; if (q.flipY) s += ",5,1"; if (q.rot) s += ",6," + q.rot;
    for (const [k, v] of Object.entries(q.props || {})) if (!["1", "2", "3", "4", "5", "6", "155"].includes(k)) s += `,${k},${v}`; return s; };
  const body = levelStr.slice(levelStr.indexOf(";") + 1).replace(/;?$/, ";");
  const out = GD.parseLevel(header + ";" + body + add.map(objStr).join(";") + ";");
  return { lvl: out, added: add.length, cuts, names, end };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const what = a.find(x => !x.startsWith("--") && !a[a.indexOf(x) - 1]?.startsWith("--"));
  if (!what) { console.error("usage: node tools/bgdress.js <level | official:N | save:<name>> [--scenes a,b] [--cuts x,..] [--zoom z] [--out f] [--shots]"); process.exit(2); }
  const { levelOf } = require("./shoot.js"), { GD, writeGdlvl } = require("./io.js");
  const L = levelOf(what);
  let sol = L.solution; if (!sol) { try { sol = require("./solutions.js").get(L.levelStr, true); } catch (e) {} }
  const d = dress(L.levelStr, { scenes: opt("--scenes") ? opt("--scenes").split(",") : null, cuts: opt("--cuts") ? opt("--cuts").split(",").map(Number) : null, zoom: opt("--zoom") ? +opt("--zoom") : 1 });
  const base = (L.name || "level").replace(/[^A-Za-z0-9]+/g, "_").toLowerCase();
  const out = path.resolve(opt("--out", path.join(ROOT, "local", "bgdress", base + "_bg.gdlvl")));
  const rec = GD.newRecord("GDLM " + (L.name || "level").replace(/[^A-Za-z0-9 ]/g, "") + " bg", "Background art test. Made by evgiz0r");
  fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, d.lvl);
  const run = sol && sol.events ? GD.run(GD.makeWorld(d.lvl.objects, d.lvl.header), sol.events) : null;
  if (sol && sol.events) fs.writeFileSync(out + ".route.json", JSON.stringify({ ok: true, events: sol.events }));
  console.log(`-> ${out}: ${d.lvl.objects.length} objects (+${d.added} background), scenes ${d.names.join(" / ")} cut at x ${d.cuts.join(", ")}; ` +
    (run ? (run.done ? "its saved route still clears" : `its route DIES at x ${run.end.x.toFixed(0)}`) : "no saved route"));
  if (a.includes("--shots")) {
    const p = run ? run.path : null, tOf = x => { if (!p) return x / 311.6; const i = p.findIndex(s => GD.progressX ? GD.progressX(s) >= x : s.x >= x); return (i < 0 ? p.length - 1 : i) / 240; };
    const at = []; const ed = [0, ...d.cuts, d.end]; for (let i = 0; i + 1 < ed.length; i++) at.push(+tOf(ed[i] + (ed[i + 1] - ed[i]) * 0.35).toFixed(2), +tOf(ed[i] + (ed[i + 1] - ed[i]) * 0.75).toFixed(2));
    const dir = path.resolve(opt("--dir", path.join(ROOT, "local", "shots", "bgdress_" + base))); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    require("child_process").execFileSync("node", [path.join(__dirname, "shoot.js"), out, "--at", at.join(","), "--shapes", "--out", dir], { stdio: "inherit", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }) });
    console.log("shots -> " + dir);
  }
}
module.exports = { dress };
