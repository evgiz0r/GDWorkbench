// node tools/snoweditor.js [--level <file.gdlvl | edit.json>] [--out dir] [--url <artifact url>]
// node tools/snoweditor.js ball-start <in.json> <out.json>   -- a kept edit / work doc started as the ball out of the gate
//   -- THE SNOW GAMES EDITOR: one page, one level. The 3D view of the Snow Games sketch on top (lib/snow3d.js), the shared
//   layout player under it (lib/layoutplayer.js, LAYOUTPLAYER.md) as the editor; every edit, play or scroll redraws the 3D view.
//   Evgeni 2026-12-03: "we open a new view for the 3d sketch, with a proper layout editor together with the 3d view on top of it"
//   (after "the viewer sux always switches levels and if i click on edit by mistake its just a mess and jumps").
// No level picker, no level switching. On load the page opens the NEWEST doc of db collection "layouts" (his 💾 kept edits),
// else the level bundled here (default: his kept edit from 2026-12-03, else levels/snow_games_sketch.gdlvl). 💾 keep always
// writes a NEW doc (never overwrites one); an edit not kept yet comes back by itself (the player's work in progress, db lpwork).
// Out: <dir>/index.html + lib/*.js + snow.js + publish.json (the Artifact call). DEPTH3D.md "The Snow Games editor".
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), LP = require("./layoutpage.js");
const LIBS = LP.LIBS.concat(["snow3d.js"]);
const NAME = "GDLM Snow Games sketch", BASE = path.join(ROOT, "levels", "snow_games_sketch.gdlvl");
// his newest kept edit (db "layouts" doc GDLM_Snow_Games_sketch-edit-mx83kwcl, 2026-12-03): the ball hike he drew
const KEPT = path.join(ROOT, "levels", "snow_games_sketch.kept.json");

function entry(arg) {
  if (!arg && fs.existsSync(KEPT)) arg = KEPT;
  if (arg && /\.json$/i.test(arg)) { const j = JSON.parse(fs.readFileSync(arg, "utf8"));
    return { name: j.name || NAME, file: j.file || "levels/snow_games_sketch.gdlvl", level: j.level, events: j.events || LP.eventsFor(NAME, BASE, j.level), at: j.at || null, workId: j.workId || undefined }; }
  const e = LP.entriesOf(arg || BASE)[0]; return Object.assign(e, { name: NAME });
}
// start the level as the ball out of the start gate (Evgeni 2026-12-03: "i dont like this starting with the cube. can we start
// directly as the ball coming out of the gate ( on that side we start on the bottom )"): no cube intro (the slope onto the first
// floor goes), the header starts in ball mode, the ball portal moves into the gate at column 1 (it still sets the ball's band),
// floor and roof reach back to column 0, and the whole layout goes one row down so the floor row is GD's ground.
function startAsBall(GD, levelStr) {
  const L = GD.parseLevel(levelStr), hdr = String(L.header);
  if (/kA2,2(,|$)/.test(hdr)) return levelStr;                                   // already a ball start
  const ob = L.objects.filter(o => !(o.id === 1338 && o.x < 150)), por = ob.find(o => o.id === 47 && o.x < 200);
  if (!por) throw new Error("no ball portal near the start");
  por.x = 45;
  for (let c = 0; c < 5; c++) for (const r of [0, 9]) if (!ob.some(o => o.id === 1 && Math.floor(o.x / 30) === c && Math.floor(o.y / 30) === r)) ob.push({ id: 1, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: 0, flipY: 0, props: {} });
  for (const o of ob) o.y -= 30;
  return GD.serializeLevel({ header: hdr.replace(/kA2,\d+/, "kA2,2"), objects: ob });
}
// the song's beat grid as numbers only (knowledge/song_notes; Evgeni 2026-12-04: "lets add the beats to the layout and that i can turn off")
function beatsOf(key) { try { const n = require("../knowledge/song_notes/" + key + ".json");
  return { t0: n.t0, period: n.period, n: n.beats, down: n.downbeat || 0, hits: (n.impacts || []).filter(i => i[2] >= 0.5).map(i => +(+i[0]).toFixed(3)) }; } catch (x) { return null; } }

function build(e, o = {}) {
  const out = o.out || path.join(ROOT, "local", "snoweditor"); fs.mkdirSync(path.join(out, "lib"), { recursive: true });
  const files = {};
  for (const f of LIBS) { fs.copyFileSync(path.join(ROOT, "lib", f), path.join(out, "lib", f)); files["lib/" + f] = "lib/" + f; }
  fs.writeFileSync(path.join(out, "snow.js"), "// built by tools/snoweditor.js -- do not edit\nwindow.SNOW_ENTRY = " + JSON.stringify(e).replace(/</g, "\\u003c") + ";\n" + "window.SNOW_BEATS = " + JSON.stringify(beatsOf(o.song || "custom_110798")) + ";\n");
  files["snow.js"] = "snow.js";
  let page = fs.readFileSync(path.join(__dirname, "snoweditor_page.html"), "utf8");
  page = page.replace("<!--LP-LIBS-->", LIBS.map(f => `<script src="lib/${f}"></script>`).join("\n") + `\n<script src="snow.js"></script>`);
  page += "\n" + fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8");
  fs.writeFileSync(path.join(out, "index.html"), page);
  const pub = { file_path: path.join(out, "index.html"), root: out, files, capabilities: { db: {}, comments: {}, assets: {} },
    description: "The Snow Games sketch: the layout editor with its 3D view on top, one level, every edit shown in 3D at once." };
  if (o.url) pub.url = o.url;
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify(pub, null, 1));
  return { out, pub };
}
module.exports = { build, entry, startAsBall, LIBS };

if (require.main === module && process.argv[2] === "ball-start") {
  const { GD } = require("./io.js"), j = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  const out = { name: j.name || NAME, file: j.file || "levels/snow_games_sketch.gdlvl", level: startAsBall(GD, j.level), events: [], at: new Date().toISOString(), workId: "snow-ballstart" };
  fs.writeFileSync(process.argv[4], JSON.stringify(out)); console.log("ball start ->", process.argv[4]);
} else if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); if (i < 0) return null; const v = a[i + 1]; a.splice(i, 2); return v; };
  const lv = opt("--level"), out = opt("--out"), url = opt("--url");
  const e = entry(lv && path.resolve(lv)), r = build(e, { out: out && path.resolve(out), url });
  console.log(`${e.name}: ${e.events.filter(q => q.type === "press" || typeof q === "number").length} presses bundled\n${r.out}\npublish: ${path.join(r.out, "publish.json")}`);
}
