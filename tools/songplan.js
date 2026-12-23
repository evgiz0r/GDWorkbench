// node tools/songplan.js <custom id | Official> [--to <s>] [--from <s>]  -- a level's section plan from its song: cut at the
//   song's transitions (tools/sections.js's cuts: drops, entries, changes at least 6 s apart), each section typed by
//   sections.js character() (drop / break / build / entry / groove, the band that leads it, heaviness), and a mode and
//   feel per section that follow its type. Evgeni (2026-11-26): "sections have to be cut by the transitions of the level";
//   what a section gets follows what kind of section it is. Used by tools/hellgate_build.js (GDLM 44 v9).
//   The rules (soft, written from the mains' habits, LEGO.md "Combining", knowledge/levels/variety.md "Mode share"):
//     break   calm: cube, ball, ufo in turn (a break up to 12.5 s stays one section), a rest inside one over 8 s
//     entry   a new mode: the band coming in picks it -- low: ball / robot, mid: ufo or the cube upside down, top: wave
//     build   cube, denser as it rises
//     drop    the flight: ship (wave when the ship was the last flight)
//     groove  more of the same family, another mode than the last
//   never the same mode twice in a row; cube under ~50% of the time (tier "hard"); one upside-down cube section; a section
//   over SPLIT s is cut into equal parts on bars, the later parts typed groove (a long one held in one mode is a long corridor). Returns beats on the song's grid
//   (beat 1 = the song second `from`, which must sit on a beat).
"use strict";
const SPLIT = 14, MINPART = 6.5, MAXPART = 14;   // (SPLIT was 10: an 11 s part came out as two of 5.5 s, one more join than the music asks; Evgeni 2026-12-23: longer sections)

function plan(song, o = {}) {
  // one section typer for every builder: tools/sections.js (its cuts and character())
  const SX = require("./sections.js"), { j, music, end: songEnd } = SX.load(song), character = SX.character;
  const P = j.period, t0 = j.t0, from = o.from != null ? o.from : t0, to = o.to || 75;
  // a level that starts mid-song (o.from: GDLM 80 from 195.4 s) cuts only from there on; it used to plan from 0 s and
  // ignore `from` (30 sections for a 20 s level)
  // cuts on the song's 4-bar phrases (tools/sections.js cuts with its grid; o.grid === false = the old free cuts)
  const grid = o.grid === false ? null : { period: P, t0: SX.barZero(j) };
  let cuts = SX.cuts(music, songEnd, grid ? { grid } : {});
  // HAND MARKS (o.marks: song seconds where a person hears the song change; Evgeni on the full Hellgate, 2026-11-29: "we dont
  // swap gameplay on clear melody change", "we are off in the transitions a lot"): each mark is a cut, put on its nearest
  // beat; the music-read cuts stay only 4 s or more from every mark
  // THE MEASURED HIT WINS NEAR A MARK (Evgeni 2026-12-02 on ThroughHell: "the transition in the song happens before the
  // portal i think 2 times"): his mark 16 s sat 1.2 s after the measured entry at 14.76 s (the song's phrases start a beat off
  // our bar grid), so the portal came after the music changed. A mark within MARK_SNAP s of a strong measured change (an
  // entry / drop / change of strength 0.55+) moves onto it; else onto its nearest beat as before. o.markSnap: 0 = off.
  // tools/musicfirst.js checks a built level for the same thing.
  const MARK_SNAP = o.markSnap != null ? o.markSnap : 1.5;
  const snapHit = t => { const h = (music.impacts || []).filter(im => /drop|entry|change/.test(im.kind) && im.strength >= 0.55 && Math.abs(im.t - t) <= MARK_SNAP)
    .sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]; return h ? h.t : null; };
  if (o.marks && o.marks.length) { const bar = t => t0 + Math.round((t - t0) / P) * P;   // onto its beat: his ear, not our phrase grid (the grid put 13.5 s at 14.3 and he heard it late)
    const M = [...new Set(o.marks.map(m => { const t = typeof m === "number" ? m : m.t, h = MARK_SNAP > 0 ? snapHit(t) : null; return +bar(h != null ? h : t).toFixed(3); }))].filter(t => t > 2 && t < songEnd - 2);
    // o.marksOnly: the marks are the only cuts (a short level of a few long sections: Evgeni 2026-11-29, Hellgate 30-45 s in
    // "2-5 decent sections"); the music-read cuts, bridges and splits stay out
    cuts = [...new Set([0, songEnd, ...M, ...(o.marksOnly ? [] : cuts.filter(c => c !== 0 && c !== songEnd && M.every(m => Math.abs(m - c) >= 4)))])].sort((a, b) => a - b);
    // marks closer than 2 s keep the first
    cuts = cuts.filter((c, i) => i === 0 || c - cuts[i - 1] >= 2 || c === songEnd); }
  // BRIDGES (tools/sections.js bridges: a 1-2 bar drop-out between sections): the cut moves to the drop-out's start, where
  // RobTop changes, from up to 2 bars away; with no cut that near, one is added there when it leaves 3 s on both sides.
  // The section that starts there carries `bridge: [t0, t1]` (the quiet stretch at its head). o.bridges === false = off.
  const BR = o.bridges === false || o.marksOnly ? [] : SX.bridges(music), bar2 = 8 * P;
  // a cut one bridge placed is never moved by the next (xStep 2026-11-29: 7.4 s moved on to 11.1 s by the next bridge,
  // and the big change at 7.4 s Evgeni heard was lost)
  const fixed = new Set();
  for (const b of BR) { const t = +(t0 + Math.round((b.t0 - t0) / P) * P).toFixed(3);
    const k = cuts.findIndex(c => c > 0.5 && c < songEnd - 0.5 && !fixed.has(c) && Math.abs(c - t) <= bar2 + 0.01);
    if (k >= 0) cuts[k] = t; else if (cuts.every(c => Math.abs(c - t) >= 3)) cuts.push(t);
    // ... and the build-up is its own short section, a transition (Evgeni: "those buildup sections are usually the
    // transitions or some section"): a second cut on the hit that ends it, moving the next cut there when it is within 2 s
    if (!cuts.includes(t)) continue;
    const e = +(t0 + Math.round((b.t1 - t0) / P) * P).toFixed(3);
    if (e - t < 1.5) continue;
    const j = cuts.findIndex(c => c > t && c < songEnd - 0.5 && !fixed.has(c) && Math.abs(c - e) <= 2);
    if (j >= 0) cuts[j] = e; else if (cuts.every(c => c <= t || c - e >= 3 || c >= songEnd)) cuts.push(e);
    cuts = [...new Set(cuts)].sort((a, b) => a - b); b.cut = [t, e]; fixed.add(t); fixed.add(e); }
  // BUILD-UPS (tools/sections.js builds: the 2 bars winding up to a strong drop): when the drop is a cut, a cut on the
  // build's bar too, so the wind-up is its own short "build" section ending on the drop -- when it leaves 3 s to the cut
  // before. o.builds === false = off.
  const BU = o.builds === false ? [] : SX.builds(music, P);
  for (const b of BU) { const e = cuts.find(c => Math.abs(c - b.t1) <= P * 1.01); if (e == null) continue;
    const t = +(t0 + Math.round((b.t0 - t0) / P) * P).toFixed(3); if (e - t < 1.5) continue;
    const near = cuts.findIndex(c => c > 0.5 && c < e - 0.01 && Math.abs(c - t) <= 2);
    if (near >= 0) cuts[near] = t; else if (cuts.every(c => c >= e || t - c >= 3)) cuts.push(t); else continue;
    cuts = [...new Set(cuts)].sort((a, b) => a - b); b.cut = [t, e]; }
  if (o.from != null) { cuts = cuts.filter(c => c > from + 1); cuts.unshift(from); }
  // the level ends at the cut nearest `to`
  let endCut = cuts.reduce((b, c) => Math.abs(c - to) < Math.abs(b - to) ? c : b, cuts[cuts.length - 1]);
  // o.exactEnd: the level's length is fixed (tools/cutcompare.js on a main level: it ran a section short of the real end,
  // Evgeni 2026-11-29 on Dominator): the last section runs to `to`, a cut under 3 s before it is dropped
  if (o.exactEnd) { cuts = cuts.filter(c => c <= from || c < to - 3); cuts.push(to); cuts = [...new Set(cuts)].sort((a, b) => a - b); endCut = to; }
  const beat = t => Math.max(1, Math.round((t - from) / P) + 1);
  let secs = [], prev = null;
  for (let i = 0; i + 1 < cuts.length && cuts[i] < endCut - 0.5; i++) { const c = character(music, cuts[i], cuts[i + 1], prev);
    // a build-up's own section: type "bridge" (calm, a transition; feel.js and typebuild treat it like a short break)
    const bb = BR.find(b => b.cut && Math.abs(b.cut[0] - cuts[i]) < 0.01 && Math.abs(b.cut[1] - cuts[i + 1]) < 0.01);
    if (bb) { c.type = "bridge"; c.bridge = [+bb.t0.toFixed(2), +bb.t1.toFixed(2)]; }
    const bu = BU.find(b => b.cut && Math.abs(b.cut[0] - cuts[i]) < 0.01 && Math.abs(b.cut[1] - cuts[i + 1]) < 0.01);
    if (bu && !bb) { c.type = "build"; c.buildup = [bu.cut[0], bu.cut[1]]; c.why = bu.why; }
    prev = c; secs.push(c); }
  // PARTS LONG ENOUGH TO PLAY (Evgeni 2026-12-23 on the full Hellgate: "we can have a bit longer sections ... robot and cube ... some
  // things are just way too short"): the song's cuts alone gave 2-5 s parts, a mode of two clicks between two joins. A part under
  // MINPART s joins a neighbour: a drop never loses its start, of a short part's two cuts the one where the music changes less goes (the part stays under MAXPART), and
  // the merged part is read again from the music (a drop stays a drop). A silence, a bridge and the marks of a brief stay as they
  // are. The cut taken out is still an event inside the part (layers, impacts). o.minPart = seconds, 0 = off
  const MINP = o.marksOnly ? 0 : o.minPart != null ? +o.minPart : MINPART, len = s => s.t1 - s.t0, own = s => s.type === "bridge" || (o.marks || []).some(m => Math.abs(m - s.t0) < 1);
  for (const stuck = new Set(); MINP;) { const c = secs.filter(s => len(s) < MINP && !stuck.has(s) && s.type !== "bridge").sort((a, b) => len(a) - len(b))[0]; if (!c) break;
    const i = secs.indexOf(c), A = secs[i - 1], B = secs[i + 1], can = [];
    if (A && c.type !== "drop" && !own(c) && A.type !== "bridge" && len(A) + len(c) <= MAXPART) can.push([A, c]);
    if (B && B.type !== "drop" && !own(B) && len(B) + len(c) <= MAXPART) can.push([c, B]);
    if (!can.length) { stuck.add(c); continue; }
    const jump = x => Math.abs((x[0].heavy ?? 0.5) - (x[1].heavy ?? 0.5)) + (x[0].type === x[1].type ? 0 : 0.05), [a, b] = can.sort((x, y) => jump(x) - jump(y))[0], k = secs.indexOf(a), m = character(music, a.t0, b.t1, secs[k - 1] || null);
    if (a.type === "drop") m.type = "drop"; else if (m.type === "drop") m.type = "groove";
    m.merged = (a.merged || []).concat([+b.t0.toFixed(2)], b.merged || []); secs.splice(k, 2, m); }
  // split the long ones at their middle bar (4 beats)
  const out = [];
  for (const c of secs) { const d = c.t1 - c.t0;
    if (!o.marksOnly && d > (c.type === "break" ? 12.5 : (o.split || SPLIT))) { const n = Math.ceil(d / SPLIT), step = d / n;
      // the split points on the song's phrase starts too (within a bar of the even split), else on a bar
      const at = x => { if (!grid) return x; const bb = (x - grid.t0) / P, pb = Math.round(bb / 16) * 16;
        return grid.t0 + (Math.abs(bb - pb) <= 8 ? pb : Math.round(bb / 4) * 4) * P; };
      const pts = [c.t0]; for (let k = 1; k < n; k++) { const x = at(c.t0 + k * step); if (x - pts[pts.length - 1] >= 3 && c.t1 - x >= 3) pts.push(x); }
      pts.push(c.t1);
      for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1];
        const ba = k ? (grid ? beat(a) : Math.round((beat(a) - 1) / 4) * 4 + 1) : beat(a);
        out.push(Object.assign({}, c, { t0: a, t1: b, b0: ba, part: k, type: k && c.type !== "break" ? "groove" : c.type })); } }
    else out.push(Object.assign({}, c, { b0: beat(c.t0) })); }
  for (let i = 0; i < out.length; i++) out[i].b1 = i + 1 < out.length ? out[i + 1].b0 : beat(endCut);
  for (const s of out) { const b = BR.find(b => !b.cut && Math.abs(b.t0 - s.t0) <= P * 1.01); if (b && !s.part && !s.bridge) s.bridge = [+b.t0.toFixed(2), +b.t1.toFixed(2)]; }
  // modes
  let last = null, lastFly = null, udUsed = false, cubeT = 0, totT = 0, ships = 0;
  // the low-band entry modes in turn, the least used first (Evgeni 2026-11-30: "robot i dont think ive seen"; spider and robot
  // were never picked, only the ball)
  const LOW = ["ball", "robot", "spider"], lowN = { ball: 0, robot: 0, spider: 0 }, lowPick = () => LOW.filter(m => m !== last).sort((a, b) => lowN[a] - lowN[b])[0];
  const FLYM = new Set(["ship", "wave", "ufo"]);
  for (const s of out) { const d = (s.b1 - s.b0) * P; let m;
    const cubeOk = (cubeT + d) / (totT + d) <= (o.cubeMax || 0.5) || totT === 0;
    if (s.type === "drop") m = lastFly === "ship" ? "wave" : "ship";
    else if (s.type === "entry") m = s.entering === "top" || s.lead === "top" ? "wave" : s.entering === "mid" || s.lead === "mid" ? (!udUsed && cubeOk && last !== "cube" ? "cube-ud" : "ufo") : lowPick();   // (upside down is reverse variety: not held to the cube share)
    else if (s.type === "build") m = cubeOk ? "cube" : "ball";
    else if (s.type === "groove") m = last === "wave" || last === "ship" ? (!udUsed && cubeOk ? "cube-ud" : "cube") : lastFly === "ship" ? "wave" : "ship";
    else if (s.entering === "mid" && !udUsed && last !== "cube") m = "cube-ud";   // a break with a new mid sound
    else m = last === "cube" || !cubeOk ? (last === "ball" ? "ufo" : "ball") : last === "ball" ? "ufo" : "cube";   // break: calm modes in turn
    if (totT === 0) m = "cube";   // a level starts as a cube up on blocks (typebuild's entrance), also one cut mid-song (GDLM 80 started as a ship and died at x 1)
    if (m === last || (m === "cube-ud" && last === "cube") || (m === "cube" && last === "cube-ud")) m = m === "ball" ? "cube" : m === "cube" || m === "cube-ud" ? "ball" : m === "wave" ? "ship" : m === "ship" ? "wave" : "cube";
    // a bridge of 2-3 s is a breath of the part before it, not a mode of its own between two joins (Evgeni 2026-12-23: "way too short")
    if (s.type === "bridge" && d < 4 && last && last !== "cube-ud") m = last;
    if (m === "cube-ud") udUsed = true;
    if (lowN[m] != null) lowN[m]++;
    // REVERSE PLAY (Evgeni 2026-11-30: "im missing some more reverse play though"; the mains ~17% upside down): every other
    // flying section (ufo, ship, wave) flies upside down, the 2nd, 4th ...: a ship or wave by sectiongen opts.ud (the
    // mirrored piece behind a gravity portal), a ufo by GEN.flappy's own reverse; o.ud === false = never
    if (FLYM.has(m)) { ships++; if (o.ud !== false && ships % 2 === 0) s.ud = true; }
    s.mode = m; if (FLYM.has(m)) lastFly = m; last = m; totT += d; if (/cube/.test(m)) cubeT += d;
    // a rest in a calm section over 8 s, in its middle bar
    if (s.type === "break" && d > 8) { const mid = Math.round(((s.b0 + s.b1) / 2 - 1) / 4) * 4 + 1; s.rest = [[mid, mid + 4]]; }
  }
  // drop sizes (Evgeni 2026-11-29: "some drops should be bigger than others ... decided by the orchestrator"): every drop
  // gets a weight from the song (sections.js dropWeight) and a rank in the level -- "main" (the one biggest; a level has
  // one), "big" (at least 3/4 of the main's weight), "small" -- and size 0..1 against the main. The feel (tools/feel.js)
  // and the transition moments (tools/moments.js) scale with it. o.drops = {<section index>: "main" | "big" | "small"}
  // overrides the song's reading (a brief that wants its climax elsewhere).
  const dropsIn = out.filter(s => s.type === "drop" && !s.part);
  for (const s of dropsIn) s.drop = SX.dropWeight(music, s.t0, s.t1);
  const wMax = Math.max(0, ...dropsIn.map(s => s.drop.w));
  const main = dropsIn.slice().sort((a, b) => b.drop.w - a.drop.w)[0];
  for (const s of dropsIn) { const size = wMax ? s.drop.w / wMax : 1;
    s.drop = Object.assign(s.drop, { size: +size.toFixed(2), rank: s === main ? "main" : size >= 0.75 ? "big" : "small" }); }
  for (const [k, rank] of Object.entries(o.drops || {})) { const s = out[+k]; if (!s) continue;
    if (rank === "main") for (const x of out) if (x.drop && x.drop.rank === "main") x.drop.rank = "big";
    s.drop = Object.assign(s.drop || { w: 0 }, { rank, size: rank === "main" ? 1 : rank === "big" ? Math.max(0.75, (s.drop && s.drop.size) || 0.75) : Math.min(0.6, (s.drop && s.drop.size) || 0.5), set: "brief" }); }
  // HAND RESTS (o.rests: [[t0, t1], ...] song seconds; Evgeni on Hellgate's 120 s: "complete silence for a second. it cannot just
  // continue a game when the song gets an important prepare silence"): a section that starts inside one is a calm cube breath
  if (o.rests) for (const s of out) if (o.rests.some(([a, b]) => s.t0 >= a - 0.8 && s.t0 < b)) Object.assign(s, { type: "break", mode: "cube", silence: true });
  const fillsAt = SX.fills(music, P).filter(f => f.t >= from && f.t < to).map(f => f.t);
  // layer changes (tools/sections.js layers) that are not a cut (none within 1 s): in-section events, not new sections
  const layersAt = SX.layers(music, P).filter(l => l.t >= from && l.t < to && !cuts.some(c => Math.abs(c - l.t) <= 1 || Math.abs(c - (l.ta ?? l.t)) <= 1));
  return { from, period: P, t0, fills: fillsAt, layers: layersAt, sections: out.map(s => ({ ...(s.silence ? { silence: true } : {}), ...(s.drop ? { drop: s.drop } : {}), ...(s.bridge ? { bridge: s.bridge } : {}), b0: s.b0, b1: s.b1, t0: +s.t0.toFixed(1), t1: +s.t1.toFixed(1), part: s.part || 0, type: s.type, lead: s.lead, entering: s.entering, heavy: s.heavy, mode: s.mode, rest: s.rest })) };
}
module.exports = { plan };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? +a[i + 1] : undefined; };
  if (!a[0]) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const r = plan(a[0], { to: opt("--to"), from: opt("--from") });
  for (const s of r.sections) console.log(`b${s.b0}-${s.b1}  ${String(s.t0).padStart(5)}-${String(s.t1).padEnd(5)} s  ${s.type.padEnd(6)} lead ${s.lead}${s.entering ? " in:" + s.entering : ""}  -> ${s.mode}${s.rest ? " rest b" + s.rest[0].join("-") : ""}${s.drop ? `  [${s.drop.rank} drop, size ${s.drop.size}]` : ""}${s.bridge ? `  (bridge ${s.bridge.join("-")})` : ""}`);
}
