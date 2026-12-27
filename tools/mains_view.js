// node tools/mains_view.js [n ...] [--note "20=what to look at"] [--dry]   (no number: all 22, in his difficulty order, hardest on top)
// RobTop's main levels with today's routes in the workbench viewer (WORKBENCH.md), so Evgeni can watch how we solve each one and
// mark what he would not do (2026-12-27: "for the top main levels your solutions ... any quirks or things I don't agree").
// The levels come from local/official_NN.json (staged from the PC; RobTop's data: local/ and his private viewer only, never git),
// the routes from knowledge/mains/routes.json. A route that does not reach the end in the viewer's own code is refused.
// Songs: the page looks a song up by number, so main level N uses 9000000 + N (songs/90000NN.mp3 = Resources/<OFFICIAL_SONGS>.mp3).
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { GD } = require("./io.js"), W = require("./workbench.js");
const ROOT = path.join(__dirname, ".."), tag = n => String(n).padStart(2, "0"), readJ = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const songId = n => 9000000 + n;
const baseOf = (n, name) => `main_${tag(n)}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
function gridOf(n) {
  const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "viewer", "song_grids.js"), "utf8"), box);
  return (box.window.SONG_GRIDS || {})[`/song/official/${GD.OFFICIAL_SONGS[n - 1]}.mp3`] || null;
}
function rowOf(n, note, made) {
  const o = readJ(`local/official_${tag(n)}.json`), r = readJ("knowledge/mains/routes.json").levels.find(l => l.n === n);
  const offset = +((/(?:^|,)kA13,([-0-9.]+)/.exec(o.level.split(";")[0]) || [])[1] || 0);
  return { name: `Main ${n}: ${r.name}`, session: "mains", level: o.level, song: { id: songId(n), offset }, grid: gridOf(n), note: note || "our route today", made, updated: made, solution: { ok: true, events: r.events } };
}
module.exports = { rowOf, songId, baseOf, gridOf };
if (require.main === module) {
  const a = process.argv.slice(2), notes = {}; a.forEach((x, i) => { if (a[i - 1] === "--note") { const m = /^(\d+)=(.*)$/s.exec(x); if (m) notes[m[1]] = m[2]; } });
  const rank = readJ("knowledge/difficulty_rank_user.json"), order = Object.keys(rank.rank).map(Number).sort((x, y) => rank.rank[x] - rank.rank[y]);
  const want = a.filter((x, i) => /^\d+$/.test(x) && a[i - 1] !== "--note").map(Number), ns = order.filter(n => !want.length || want.includes(n)), t0 = Date.now() - ns.length * 1000;
  // GD's own levels hide hazards in places a player never flies; every route here cleared in the real game, so airhaz.js does not refuse them
  process.env.GDLM_AIR_OK = "1";
  ns.forEach((n, i) => {
    const row = rowOf(n, notes[n], new Date(t0 + i * 1000).toISOString());
    if (a.includes("--dry")) { const r = W.check(row); console.log(row.name, r.ok ? `ok ${r.dur.toFixed(1)} s` : `DIES ${JSON.stringify(r.death)}`); return; }
    try { console.log(W.putRow(row, baseOf(n, row.name.replace(/^Main \d+: /, "")), "mains")); } catch (e) { if (e.code !== "DIES") throw e; console.log(e.message); process.exitCode = 2; }
  });
}
