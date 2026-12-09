// node tools/videolayout.js [<level.gdlvl>] [--video <file.mp4>] [--title "..."] [--key house] [--out dir] [--url <artifact url>]
//   -- A LEVEL'S LAYOUT WITH ITS VIDEO ON TOP: one page, one level. Above, the level's video as the game look draws it (tools/video.js,
//   or any mp4 of it), below THE layout player (lib/layoutplayer.js, LAYOUTPLAYER.md) on the level's gameplay alone (deco and
//   look-only triggers stripped, so 80k-object story levels stay light); the video follows the player: ▶ play plays both, a
//   scrub or a click on the path seeks the video to the same moment. Evgeni 2026-12-04: "can you add a similar to the snow games
//   artifact here just for the house ( layout + video on top )" (the Snow Games editor: tools/snoweditor.js, a 3D view on top).
// Default: HouseAdventure (levels/gdlm_90_cat_and_tv.gdlvl, video local/video/gdlm_90_cat_and_tv.mp4, made with video.js --route --no-trail: no path line on top). Same db as the snow
// editor: 💾 keep writes a NEW doc in "layouts", marks in "marks", unkept edits come back (one fixed work id per key).
// Out: <dir>/index.html + lib/*.js + entry.js + video.mp4 + publish.json (the Artifact call). DEPTH3D.md "Round 21".
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), LP = require("./layoutpage.js");
// what the layout player does not need: deco (but the collision blocks and teleport targets gameplay uses) and the triggers that
// only change the look (colour, alpha, zoom, camera offset / rotate, hide / show player)
// zoom 1913 and camera offset 1916 stay (2026-12-07, GDLM 111: they set the flying / ball band, lib/physics.js offsetBand; stripped, the tower died on a spike)
const KEEP_DECO = new Set([1816, 2064, 2899]), LOOK_TRIG = new Set([899, 1007, 2015, 1612, 1613, 1914, 1917, 2062]);
function gameplayOnly(GD, levelStr) {
  const L = GD.parseLevel(levelStr);
  const ob = L.objects.filter(o => { const k = (GD.objInfo(o.id) || {}).kind; if (k === "decoration") return KEEP_DECO.has(o.id); if (k === "trigger") return !LOOK_TRIG.has(o.id); return true; });
  return { str: GD.serializeLevel({ header: L.header, objects: ob }), n: L.objects.length, kept: ob.length };
}
function build(o = {}) {
  const { GD } = require("./io.js");
  const file = path.resolve(o.level || path.join(ROOT, "levels", "gdlm_90_cat_and_tv.gdlvl")), key = o.key || "house";
  const e = LP.entriesOf(file)[0], g = gameplayOnly(GD, e.level);
  const runOf = (s, ev) => { const L = GD.parseLevel(s), w = GD.makeWorld(L.objects, L.header), r = GD.run(w, ev), p = r.path || r; return { ok: !r.dead, end: p.length, p }; };
  // the route that CLEARS the level, the one the video plays: a planned.json left from an older build can be stale (GDLM 90
  // round 21: the planned presses died at 47 s), so try planned, the saved solution, then the viewer's entry, as video.js does
  const cands = [["planned", e.events]];
  try { const c = require("./solutions.js").get(e.level, true); if (c && c.events) cands.push(["solution", c.events]); } catch (x) {}
  try { const w = {}; new Function("window", fs.readFileSync(path.join(ROOT, "viewer", "levels.js"), "utf8"))(w);
    const v = (w.GD_LEVELS || []).find(x => x.level === e.level && x.solution && x.solution.ok); if (v) cands.push(["viewer", v.solution.events]); } catch (x) {}
  const pick = cands.find(([, ev]) => ev && ev.length && runOf(e.level, ev).ok);
  if (!pick) throw new Error("videolayout: no saved route clears " + file + " (tried " + cands.map(c => c[0]).join(", ") + ")");
  e.events = pick[1];
  // the stripped level must still clear on the same route (a trigger or deco piece the gameplay needed would break it)
  const a = runOf(e.level, e.events), b = runOf(g.str, e.events);
  // (its end may come sooner: the level's end counts the deco past the last block; the path up to there must be the same)
  const n = Math.min(a.end, b.end), xy = q => q && [q.x, q.y].map(v => Math.round(v || 0)).join(",");
  let diff = -1; for (let i = 0; i < n; i++) if (xy(a.p[i]) !== xy(b.p[i])) { diff = i; break; }
  if (!b.ok || diff >= 0) throw new Error(`videolayout: the stripped level plays differently (${b.ok ? "from tick " + diff : "dies"}): keep more objects`);
  const ent = { name: e.name, file: e.file, level: g.str, events: e.events, at: o.at || null, workId: key };
  const out = o.out || path.join(ROOT, "local", "videolayout", key); fs.mkdirSync(path.join(out, "lib"), { recursive: true });
  const files = {};
  for (const f of LP.LIBS) { fs.copyFileSync(path.join(ROOT, "lib", f), path.join(out, "lib", f)); files["lib/" + f] = "lib/" + f; }
  fs.writeFileSync(path.join(out, "entry.js"), "// built by tools/videolayout.js -- do not edit\nwindow.VL_ENTRY = " + JSON.stringify(ent).replace(/</g, "\\u003c") + ";\nwindow.VL_KEY = " + JSON.stringify(key) + ";\n");
  files["entry.js"] = "entry.js";
  const vid = o.video || path.join(ROOT, "local", "video", path.basename(file, ".gdlvl") + ".mp4");
  if (fs.existsSync(vid)) { fs.copyFileSync(vid, path.join(out, "video.mp4")); files["video.mp4"] = "video.mp4"; } else console.log("no video at " + vid + ": the page shows the layout only");
  const title = o.title || e.name;
  let page = fs.readFileSync(path.join(__dirname, "videolayout_page.html"), "utf8").replace(/__TITLE__/g, title.replace(/[<&]/g, ""));
  page = page.replace("<!--LP-LIBS-->", LP.LIBS.map(f => `<script src="lib/${f}"></script>`).join("\n") + `\n<script src="entry.js"></script>`);
  page += "\n" + fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8");
  fs.writeFileSync(path.join(out, "index.html"), page);
  const pub = { file_path: path.join(out, "index.html"), root: out, files, capabilities: { db: {}, comments: {} },
    description: `${title}: the layout with the level's video on top; the video follows the layout player.` };
  if (o.url) pub.url = o.url;
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify(pub, null, 1));
  return { out, pub, objects: g.n, kept: g.kept, presses: e.events.length, route: pick[0] };
}
module.exports = { build, gameplayOnly };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); if (i < 0) return null; const v = a[i + 1]; a.splice(i, 2); return v; };
  const video = opt("--video"), title = opt("--title"), key = opt("--key"), out = opt("--out"), url = opt("--url");
  const r = build({ level: a[0], video: video && path.resolve(video), title: title || (a[0] ? null : "HouseAdventure"), key: key || undefined, out: out && path.resolve(out), url });
  console.log(`${r.kept} of ${r.objects} objects kept (gameplay), ${r.presses} route inputs (${r.route})\n${r.out}\npublish: ${path.join(r.out, "publish.json")}`);
}
