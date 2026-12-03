// node tools/songend.js <level.gdlvl ...> [--margin 1]
//   -> A LEVEL NEVER OUTLASTS ITS SONG (Evgeni 2026-12-02: "if some song ends, and restarts its really bad. we need to fit
//      the levels in the song time"). The level's time to its last object (speed portals honoured, lib/sync.js) against
//      what each playing song has left: the main song from its start offset (kA13) and every Song trigger's span
//      (lib/music.js), each song's length from its committed notes (knowledge/song_notes/custom_<id>.json, the last bar).
//      OVER = the level ends (or a span runs) past the song's end minus the margin (default 1 s: the sign's fade needs
//      music under it). A song with no notes is reported as unknown, never passed.
//   node tools/songend.js --used  -> the songs the release levels already use (not to be reused for now)
//   Exported: check(file, opts) -> {levelSecs, items[{song, from, to, songStart, songEnd, left}], issues[]}; songLength(id).
"use strict";
const fs = require("fs"), path = require("path");
const NOTES = path.join(__dirname, "..", "knowledge", "song_notes");
function songLength(id) {
  try { const j = JSON.parse(fs.readFileSync(path.join(NOTES, "custom_" + id + ".json"), "utf8")); const b = j.bars || [];
    return b.length ? +b[b.length - 1][0] : null; } catch (e) { return null; }
}
function check(file, opts = {}) {
  const { GD, readGdlvl } = require("./io.js"); if (!GD.SYNC) Object.assign(GD, require("../lib/sync.js")); const M = require("../lib/music.js").MUSIC;
  const L = readGdlvl(file), margin = opts.margin ?? 1, w = GD.makeWorld(L.level.objects, L.level.header), tl = GD.SYNC.timeline(w);
  const lastX = Math.max(...L.level.objects.map(o => o.x || 0)), levelSecs = GD.SYNC.tOfX(tl, lastX);
  const main = GD.getField(L.rec, "k45"), sp = M.spans(M.parse(L.level), x => GD.SYNC.tOfX(tl, x), { end: levelSecs }), items = [], issues = [];
  for (const s of sp) { const id = s.song === "main" ? main : s.song; if (!id) continue;
    const len = songLength(id), used = s.songStart + (Math.min(s.to, levelSecs) - s.from) * (s.speed || 1);
    const it = { song: id, from: +s.from.toFixed(2), to: +Math.min(s.to, levelSecs).toFixed(2), songStart: +s.songStart.toFixed(2), songEnd: len, reach: +used.toFixed(2), left: len == null ? null : +(len - used).toFixed(2) };
    items.push(it);
    if (len == null) issues.push(`UNKNOWN: song ${id} has no notes (knowledge/song_notes): its length is not checked`);
    else if (it.left < margin) issues.push(`OVER: song ${id} plays from ${it.songStart} s at level ${it.from} s and would reach ${it.reach} s, past its end ${len} s${it.left < 0 ? ` by ${(-it.left).toFixed(1)} s (GD restarts it)` : ` (under ${margin} s left)`} (Evgeni 2026-12-02: "if some song ends, and restarts its really bad")`); }
  return { levelSecs: +levelSecs.toFixed(2), items, issues };
}
// SONGS WE ALREADY USED (Evgeni 2026-12-02: "ok lets not reuse songs we did already for now"): the songs of the release levels
// (knowledge/release_levels.json, each level's main song and its Song triggers). typebuild refuses a brief on one unless the
// brief says "reuseSong": true.
function usedSongs() {
  const { GD, readGdlvl } = require("./io.js"), M = require("../lib/music.js").MUSIC, out = new Map();
  let R = []; try { const j = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "knowledge", "release_levels.json"), "utf8")); R = j.levels || j; } catch (e) {}
  for (const l of R) { try { const L = readGdlvl(path.join(__dirname, "..", l.level)), main = GD.getField(L.rec, "k45");
    if (main) out.set(String(main), l.name); for (const e of M.parse(L.level).events || []) if (e.song) out.set(String(e.song), l.name); } catch (e) {} }
  return out;
}
module.exports = { check, songLength, usedSongs };
if (require.main === module) {
  if (process.argv.includes("--used")) { for (const [id, lv] of usedSongs()) console.log(id, "used by", lv); process.exit(0); }
  const a = process.argv.slice(2), i = a.indexOf("--margin"), files = a.filter(x => x.endsWith(".gdlvl")); let n = 0;
  for (const f of files) { let r; try { r = check(f, { margin: i >= 0 ? +a[i + 1] : undefined }); } catch (e) { console.log(`${f}: error ${e.message}`); continue; }
    const bad = r.issues.filter(q => q.startsWith("OVER")).length; n += bad;
    console.log(`${bad ? "OVER" : "ok  "} ${f}: ${r.levelSecs} s; ${r.items.map(q => `song ${q.song} ${q.songStart}->${q.reach} of ${q.songEnd ?? "?"} s`).join("; ")}`);
    for (const q of r.issues) console.log("   " + q); }
  if (files.length > 1) console.log(`${n} level(s) outlast a song`);
}
