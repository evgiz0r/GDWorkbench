// node tools/beatearly.js <level.gdlvl ...> | all [--min 0.6] [--json]   -- effects that land BEFORE the beat they are for
//
// Evgeni (FEEL.md, BUILDING.md "Transition moments"): cuts and effects land on the hit or just after it, never before -- an event
// a beat early reads as off. DESIGN_RULES.md section 1. For every strong beat of the level's song (tools/moments.js
// strongBeats over the song's impacts -- note onsets; loudness drops are left out, their times lag the hit --, strength >= --min, the level's song offset kA13 applied), the effects that LAND within 0.35 s
// of it: a pulse, toggle or spawn when it fires, a move / fade / colour / zoom / camera when its tween ends (lib/vfx.js events;
// moves locked to the player or camera and tweens over 2 s -- parallax, ambient loops -- left out). EARLY when something lands
// 40-350 ms before the beat and nothing lands on it or in the 0.15 s after: the moment came early.
// check(file) -> {name, beats, early: [{t, s, by}]}; rules.js "beat early".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SV = require("./sceneview.js"), SX = require("./sections.js"), M = require("./moments.js");
const WIN = 0.35, EARLY = 0.04, AFTER = 0.15;

function check(file, o = {}) {
  const P = SV.prepare(file, o), out = { name: P.R.name, file, beats: 0, early: [], issues: [] };
  const song = ((P.R.rec.fields || []).find(f => f.key === "k45") || {}).value;
  if (!song) { out.skipped = "no custom song"; return out; }
  let music; try { music = SX.load(song).music; } catch (e) { out.skipped = "song not measured (" + song + ")"; return out; }
  const from = +((/(?:^|,)kA13,([-0-9.]+)/.exec(P.level.header) || [0, 0])[1]);
  const lands = (P.V.events || []).filter(e => !(e.kind === "move" && e.e && (e.e.lockX || e.e.lockY)) && !(e.dur > 2))
    .map(e => ["pulse", "toggle", "spawn"].includes(e.kind) || !(e.dur > 0.05) ? e.t : e.t + e.dur).sort((a, b) => a - b);
  // impacts only: their times are note onsets; a loudness drop's time (sections.js drops) can sit 0.1-0.2 s after the hit
  const beats = M.strongBeats({ impacts: music.impacts || [] }).filter(b => b.s >= (o.min ?? 0.6)).map(b => ({ t: b.t - from, s: b.s, kind: b.kind })).filter(b => b.t > 0.5 && b.t < P.endT);
  out.beats = beats.length;
  for (const b of beats) {
    const near = lands.filter(t => t >= b.t - WIN && t <= b.t + WIN); if (!near.length) continue;
    const before = near.filter(t => t < b.t - EARLY), on = near.filter(t => t >= b.t - EARLY && t <= b.t + AFTER);
    if (before.length && !on.length) { const by = b.t - before[before.length - 1];
      out.early.push({ t: +b.t.toFixed(2), s: +b.s.toFixed(2), kind: b.kind, by: Math.round(by * 1000) });
      out.issues.push(`EARLY: the ${b.kind} at ${b.t.toFixed(2)} s (strength ${b.s.toFixed(2)}): the nearest effect lands ${Math.round(by * 1000)} ms before it, nothing on it`); }
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json"), mi = a.indexOf("--min"), min = mi >= 0 ? +a[mi + 1] : 0.6;
  let files = a.filter((x, i) => !x.startsWith("--") && a[i - 1] !== "--min");
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  if (files[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => "levels/" + f);
  let bad = 0;
  for (const f of files) { let r; try { r = check(f, { min }); } catch (e) { console.log(`${f}: error ${e.message}`); continue; }
    if (json) { console.log(JSON.stringify(r)); continue; }
    if (r.skipped) { console.log(`-- ${r.name}: ${r.skipped}`); continue; }
    if (r.early.length) bad++;
    console.log(`${r.early.length ? "!!" : "ok"} ${r.name}: ${r.early.length} early of ${r.beats} strong beats`);
    for (const s of r.issues.slice(0, 8)) console.log("   " + s); if (r.issues.length > 8) console.log(`   +${r.issues.length - 8} more`); }
  if (!json) console.log(`${bad} of ${files.length} with an effect before its beat`);
}
