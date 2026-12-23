// node tools/beatmarks.js <level.gdlvl> [--spec s.json] [--route r.json] [--tol 60]   -- do the level's changes land on the song's own big moments
//
// Evgeni 2026-12-23 on the full Hellgate: "not that many transitions hit exactly on the beats"; "189 seconds, one of the biggest
// beats in the level, and it's just nothing". Along the route, against knowledge/song_notes/<song>.json (its measured impacts):
//   OFFBEAT  the player takes a mode or speed portal more than --tol ms (60) from any beat of the song
//   OFFHIT   a mode change that sits within 0.45 s of a strong hit (0.55+) of the song, yet not on it
//   NOTHING  a big hit (0.7+) with no mode change, speed change or press on it, and no moment in the spec
//   FLAT     the song's biggest late hit (the strongest one after two thirds) with no speed change, moment or bang on it
// check(file, o) -> {changes: [{t, what, off}], issues}.
"use strict";
const path = require("path"), fs = require("fs");
function check(file, o = {}) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), base = path.basename(file, ".gdlvl"), out = { changes: [], issues: [] };
  const spec = o.spec || (() => { for (const n of [base, base.replace(/^gdlm_/, "")]) { const f = path.join(__dirname, "..", "specs", n + ".json"); if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")); } return null; })();
  const events = o.events || (require("./shiproom.js").routeOf(L, file) || {}).events; if (!events || !spec || !spec.grid) return Object.assign(out, { skipped: "no route or no song grid" });
  const dir = path.join(__dirname, "..", "knowledge", "song_notes"), song = String((spec.song || {}).id || spec.song || ""), nf = fs.readdirSync(dir).find(f => f.endsWith(".json") && song && f.replace(/\D+/g, " ").split(" ").includes(song.replace(/\D/g, "")));
  const notes = nf ? JSON.parse(fs.readFileSync(path.join(dir, nf), "utf8")) : null, off = +spec.offset || 0, tol = (o.tol ?? 60) / 1000;
  const P = GD.run(GD.makeWorld(L.level.objects, L.level.header), events).path, end = P.length / 240, per = 60 / spec.grid.bpm, beats = notes ? notes.beats : null;
  const offBeat = t => { const s = t + off; if (beats && beats.length) return beats.reduce((m, b) => Math.abs(s - b) < Math.abs(m) ? s - b : m, 9); const k = Math.round((s - spec.grid.t0) / per); return s - spec.grid.t0 - k * per; };
  const speedOf = s => s.speed ?? s.sp;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], what = []; if (a.mode !== b.mode) what.push(a.mode + " -> " + b.mode); if (speedOf(a) !== speedOf(b)) what.push("speed"); if (what.length) out.changes.push({ t: i / 240, what: what.join(", "), off: offBeat(i / 240) }); }
  const hits = notes ? (notes.impacts || []).map(h => ({ t: h[0] - off, s: h[2] })).filter(h => h.t > 0.5 && h.t < end - 1) : [], pr = events.filter(e => e.type === "press").map(e => e.tick / 240);
  const mom = (spec.moments || []).map(m => m.t).filter(t => t != null).concat(((spec.dress || {}).bang || {}).t ?? []), near = (v, t, d) => v.some(q => Math.abs(q - t) <= d);
  for (const c of out.changes) { if (Math.abs(c.off) > tol) out.issues.push(`OFFBEAT: ${c.what} at ${c.t.toFixed(2)} s is ${Math.round(c.off * 1000)} ms off the beat`);
    const h = /->/.test(c.what) && hits.filter(q => q.s >= 0.55).sort((p, q) => Math.abs(p.t - c.t) - Math.abs(q.t - c.t))[0], d = h ? c.t - h.t : 0; if (h && Math.abs(d) > tol + 0.03 && Math.abs(d) < 0.45) out.issues.push(`OFFHIT: ${c.what} at ${c.t.toFixed(2)} s, the song's hit (${h.s}) is at ${h.t.toFixed(2)} s (${Math.round(d * 1000)} ms)`); }
  const ct = out.changes.map(c => c.t);
  for (const h of hits.filter(q => q.s >= 0.7)) if (!near(ct, h.t, 0.12) && !near(pr, h.t, 0.09) && !near(mom, h.t, 0.15)) out.issues.push(`NOTHING: the song's hit at ${h.t.toFixed(2)} s (${h.s}) has no change, press or moment on it`);
  const late = hits.filter(h => h.t > end * 0.66).sort((a, b) => b.s - a.s)[0]; if (late && !near(out.changes.filter(c => /speed/.test(c.what)).map(c => c.t), late.t, 0.12) && !near(mom, late.t, 0.15)) out.issues.push(`FLAT: the biggest late hit, ${late.t.toFixed(2)} s (${late.s}), has no speed change, moment or bang`);
  return out;
}
module.exports = { check };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; }, read = f => JSON.parse(fs.readFileSync(f, "utf8")); let bad = 0;
  for (const f of a.filter(q => q.endsWith(".gdlvl"))) { const rt = opt("--route") && read(opt("--route")), r = check(f, { spec: opt("--spec") && read(opt("--spec")), events: rt && (rt.events || rt), tol: opt("--tol") && +opt("--tol") });
    console.log(`${r.issues.length ? "!!" : "ok"} ${path.basename(f)}: ${r.skipped || r.changes.length + " changes, " + r.issues.length + " off the music"}`);
    if (a.includes("--all")) for (const c of r.changes) console.log(`   ${c.t.toFixed(2).padStart(7)} s  ${c.what.padEnd(24)} ${Math.round(c.off * 1000)} ms from the beat`);
    for (const i of r.issues) console.log("   " + i); bad += r.issues.length; }
  process.exitCode = bad ? 1 : 0; }
