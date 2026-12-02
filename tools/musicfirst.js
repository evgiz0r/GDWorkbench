// node tools/musicfirst.js <level.gdlvl ...> | all [--min 0.55] [--json]   -- the song changes BEFORE the gameplay does
//
// Evgeni (2026-12-02, ThroughHell / short Hellgate in GD): "the transition in the song happens before the portal i think 2
// times". Events land on the music or just after it (DESIGN_RULES.md section 1), and a section change is the biggest event.
// For every strong measured change of the level's song (an entry / drop / change impact of strength >= --min, tools/impacts.js
// via tools/sections.js; the level's song offset kA13 applied) the section portal (mode or speed) nearest it in time, where
// the player's centre reaches it (lib/sync.js through the speed portals):
//   MUSIC FIRST  the portal comes 0.15-2.5 s AFTER the hit: the music has already moved on when the gameplay changes
//                (v5.19's ball portal at song 15.9 s, its entry at 14.76 s: the hand mark 16 s sat a beat grid off the hit)
//   (a portal up to ~0.6 s before a hit is on purpose: typebuild's boomLead has the new gameplay running when a boom lands)
// A hit with no portal within 2.5 s is not flagged here (not every change is a section; the song plan decides that).
// The build side: tools/songplan.js moves a hand mark onto a strong measured hit within 1.5 s (MARK_SNAP).
// check(file) -> {name, hits, late: [{hit, portal, by, kind}], issues}; rules.js "music first".
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const SY = require("../lib/sync.js").SYNC, SX = require("./sections.js");
const LATE = 0.15, NEAR = 2.5;

function portalsOf(level) {
  const w = GD.makeWorld(level.objects, level.header), tl = SY.timeline(w);
  const ps = level.objects.filter(q => ["mode", "speed"].includes((GD.objInfo(q.id) || {}).kind)).sort((a, b) => a.x - b.x), out = [];
  let last = -1e9;
  for (const q of ps) { if (q.x - last < 60) continue; last = q.x;   // a wall of stacked portals is one change
    out.push({ t: SY.tOfX(tl, q.x - 15), x: q.x, kind: (GD.objInfo(q.id) || {}).name || String(q.id) }); }
  return out;
}

function check(file, o = {}) {
  const R = readGdlvl(file), out = { name: R.name, file, hits: 0, late: [], issues: [] };
  const song = ((R.rec && R.rec.fields) || []).find(f => f.key === "k45")?.value || o.song;
  if (!song) { out.skipped = "no custom song"; return out; }
  let music; try { music = SX.load(String(song)).music; } catch (e) { out.skipped = "song not measured (" + song + ")"; return out; }
  const off = +((/(?:^|,)kA13,([-0-9.]+)/.exec(R.level.header) || [0, 0])[1]);
  const ps = portalsOf(R.level); if (!ps.length) return out;
  const endT = ps[ps.length - 1].t + NEAR;
  const hits = (music.impacts || []).filter(im => /drop|entry|change/.test(im.kind) && im.strength >= (o.min ?? 0.55))
    .map(im => ({ t: im.t - off, s: im.strength, kind: im.kind })).filter(h => h.t > 1 && h.t < endT);
  out.hits = hits.length;
  for (const h of hits) {
    const p = ps.slice().sort((a, b) => Math.abs(a.t - h.t) - Math.abs(b.t - h.t))[0];
    if (!p || Math.abs(p.t - h.t) > NEAR) continue;
    const by = p.t - h.t;
    if (by > LATE) { out.late.push({ hit: +h.t.toFixed(2), portal: +p.t.toFixed(2), by: Math.round(by * 1000), kind: p.kind });
      out.issues.push(`MUSIC FIRST: the song's ${h.kind} at ${(h.t + off).toFixed(2)} s (level ${h.t.toFixed(2)} s, strength ${h.s.toFixed(2)}): the ${p.kind} comes ${Math.round(by * 1000)} ms after it`); }
  }
  return out;
}
module.exports = { check, portalsOf };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json"), mi = a.indexOf("--min"), min = mi >= 0 ? +a[mi + 1] : 0.55;
  let files = a.filter((x, i) => !x.startsWith("--") && a[i - 1] !== "--min");
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  if (files[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => "levels/" + f);
  let bad = 0;
  for (const f of files) { let r; try { r = check(f, { min }); } catch (e) { console.log(`${f}: error ${e.message}`); continue; }
    if (json) { console.log(JSON.stringify(r)); continue; }
    if (r.skipped) { console.log(`-- ${r.name}: ${r.skipped}`); continue; }
    if (r.late.length) bad++;
    console.log(`${r.late.length ? "!!" : "ok"} ${r.name}: ${r.late.length} of ${r.hits} strong song changes come before their portal`);
    for (const s of r.issues) console.log("   " + s); }
  if (!json) console.log(`${bad} of ${files.length} with the music changing before the gameplay`);
}
