// node tools/songjump.js [level.gdlvl ...]   (no args: every levels/gdlm_*.gdlvl)
//   -> music changed mid-level with no reason (Evgeni 2026-11-30 on HouseAdventure: "there is still a music glitch in the
//      trasition to the ball. there are no lives or respawns or something not sure why we change the music").
// A Song trigger (1934) that (re)starts a song after the level's first second makes GD drop and reload it: a jump or a gap
// you hear. A level with lives / checkpoints (item pickups 1817 / counters 1811) needs that to put the song back at a
// respawn; any other level plays its song straight through. Flags:
//   SEEK  a Song trigger after 1 s in a level with no lives (FAIL)
//   DIP   an Edit Song volume change in a level with no lives (WARN: fine on purpose, but say why)
// GD plays the song at full speed through a time warp (1935): build slow motion so the song's lead is whole bars (story3d SLOW).
// check(file | level) -> {issues: [{sev, what}]}. In tools/rules.js ("song jump").
"use strict";
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js");
const MUSIC = require("../lib/music.js").MUSIC;

function check(f) {
  const L = typeof f === "string" ? readGdlvl(f) : f, level = L.level || L, objs = level.objects || [];
  const lives = objs.some(o => o.id === 1817 || o.id === 1811);
  if (lives) return { issues: [], lives };
  const issues = [];
  for (const e of MUSIC.parse(level).events) {
    if (e.kind === "song" && e.x > 330) issues.push({ sev: "FAIL", what: `SEEK x ${Math.round(e.x)}: a Song trigger restarts the music${e.start ? " from " + e.start + " s" : ""} in a level with no lives` });
    if (e.kind === "edit" && e.changeVolume) issues.push({ sev: "WARN", what: `DIP x ${Math.round(e.x)}: the music's volume changed to ${e.volume}` });
  }
  return { issues, lives };
}
module.exports = { check };

if (require.main === module) {
  let files = process.argv.slice(2).filter(a => !a.startsWith("--"));
  if (!files.length) files = fs.readdirSync(path.join(__dirname, "../levels")).filter(n => /^gdlm_.*\.gdlvl$/.test(n)).map(n => path.join(__dirname, "../levels", n));
  let n = 0;
  for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(path.basename(f), "error", e.message); continue; }
    if (r.issues.length) { n++; console.log(path.basename(f)); for (const q of r.issues) console.log("  " + q.sev, q.what); } }
  console.log(`${n} of ${files.length} levels change their music with no lives`);
}
