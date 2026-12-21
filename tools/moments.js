// node tools/moments.js <level.gdlvl> [--song <id>] [--offset <s>]  -- transition moments: does something happen on the
//   strong beats at the level's section changes?
//
// Evgeni (2026-11-28): "we have many moments in the game with really strong beat. if its in a transition, something should
// happen ... today those feel too simple or not special at all"; "thats all for the orchistrator to do".
//   plan({ music, from, P, parts, opts })  -> [{t, effects, size, y, hue, why}]   the orchestrator's part (tools/typebuild.js):
//       for every section change, the strongest song impact or drop (tools/sections.js drops) within `near` s of it; at or over
//       `min` strength it gets a moment, at or over `big` (or a drop) the big set. Effects (tools/effects.js, deco only, no pulse,
//       no flash): gateShut (a gate slams shut behind the player), riseReveal (the next skyline rises out of the ground),
//       cameraBreath (the camera pulls back and lifts, then settles), slabsFall (slabs drop from the sky and land on the beat).
//       Two a moment, the pairs rotating so two moments in a row differ; the level's strongest one gets three (`peak`).
//       A big moment at a MODE change gets a story hand-off (tools/storyfx.js: the new mode's world meets the player at the
//       portal; the peak gets the blackout one), with m.to = the new mode; "moments": {story: false} turns that off.
//       Knobs (the brief's "moments": false | {min, big, near, kinds: [[...], ...], size, story, events: [song s]}; per section "moment": "none" |
//       [effects]) -- the orchestrator steers, the effects realise it.
//   check(level, notes)  -> [{t, strength, ok, what}]   the judge's part: each strong beat near a mode / speed / gravity portal
//       and whether a moment trigger (move, zoom, camera offset, colour, alpha in group 991, which tools/scenes/typefx.js puts on
//       the moments' triggers) fires within 0.4 s of it. tools/report.js
//       notes the flat ones ("flat transition").
"use strict";
const SX = require("./sections.js");

// two events a moment, rotating so two moments in a row differ; the level's strongest beat at a change gets three
// (Evgeni 2026-12-21 on Hellgate 1:34 v24: "i dont like that rectangular deco that pops up between background and strcutures its
// bad": gateShut's bars, riseReveal's pillars and slabsFall's slabs are never picked any more -- a brief can still name one)
const PLAIN = ["gateShut", "riseReveal", "slabsFall"];
const SETS = [["surge", "cameraBreath"], ["surge", "skyTurn"]];
const BIG = ["surge", "skyTurn", "cameraBreath"];

// the song's strong beats (song seconds): impacts and loudness drops, strongest kept where two are within 0.25 s
function strongBeats(music) {
  const all = [...(music.impacts || []).map(i => ({ t: i.t, s: i.strength || 0, kind: i.kind })), ...SX.drops(music).map(d => ({ t: d.t, s: d.strength, kind: "drop" }))]
    .sort((a, b) => b.s - a.s), out = [];
  for (const b of all) if (!out.some(o => Math.abs(o.t - b.t) < 0.25)) out.push(b);
  return out.sort((a, b) => a.t - b.t);
}

// the song's big hit at song time t, if any: the strongest impact / drop of strength `big` (BOOM_S) or more within `near` s
// (Evgeni 2026-11-30 on Hellgate: "2 sec big boom, should be some kind event in the game or gameplay")
const BOOM_S = 0.75;
function boomAt(music, t, { big = BOOM_S, near = 0.6 } = {}) {
  return strongBeats(music).filter(b => b.s >= (big ?? BOOM_S) && Math.abs(b.t - t) <= near).sort((a, b) => b.s - a.s)[0] || null;
}

function plan({ music, from = 0, P, parts, opts = {} }) {
  if (opts === false) return [];
  const min = opts.min ?? 0.6, big = opts.big ?? 0.9, near = opts.near ?? 0.6, sets = opts.kinds || SETS, beats = strongBeats(music), out = [];
  let k = 0;
  for (const p of parts) {
    if (p.b0 <= 1 || p.moment === "none") continue;
    const tb = (p.b0 - 1) * P;   // level seconds of the section change
    const cand = beats.filter(b => Math.abs(b.t - from - tb) <= near).sort((a, b) => b.s - a.s)[0];
    if (!cand || cand.s < min) continue;
    // a drop section's own rank (tools/songplan.js: main | big | small) decides how big its moment is: the main drop
    // always takes the peak, a big one the big set and size, a small drop a normal moment
    const dr = p.drop && p.drop.rank;
    const isBig = dr ? dr !== "small" : cand.s >= big || cand.kind === "drop";
    const effects = Array.isArray(p.moment) ? p.moment : sets[k++ % sets.length];
    out.push({ t: +(cand.t - from).toFixed(3), effects, size: opts.size ?? (dr === "main" ? 1.3 : isBig ? 1.15 : 0.9), y: (p.floor + 1.5) * 30, hue: p.hue,
      why: `${cand.kind} ${cand.s.toFixed(2)} at the s${p.i} change${dr ? ` (${dr} drop)` : ""}`, section: p.i, s: dr === "main" ? 99 : cand.s });
  }
  // BOOMS the user marked by ear (brief "moments": {"booms": [song s]}; Evgeni 2026-11-30 on Hellgate: "2 sec big boom, should
  // be some kind event in the game", "when we have a big boom, we want to time just slightly after gameplay starts, not
  // before. ideally with some deco effect"): a big event on the strongest beat within 0.3 s of the mark, never before it,
  // at least 0.1 s after the level starts; a section-change moment already within 1 s is made big instead.
  for (const bs of opts.booms || []) { const tm = bs - from, cand = beats.filter(b => b.t - from >= tm - 0.05 && b.t - from <= tm + 0.3).sort((a, b) => b.s - a.s)[0];
    const t = Math.max(0.1, cand ? cand.t - from : tm + 0.05), p = parts.find(q => t >= (q.b0 - 1) * P && t < (q.b1 - 1) * P) || parts[0];
    const near1 = out.find(m => Math.abs(m.t - t) < 1); if (near1) { near1.size = Math.max(near1.size, 1.2); near1.s = Math.max(near1.s, 5); near1.why += `; his boom at ${bs} s`; continue; }
    out.push({ t: +t.toFixed(3), effects: sets[k++ % sets.length], size: opts.boomSize ?? 1.2, y: (p.floor + 1.5) * 30, hue: p.hue,
      why: `his boom at ${bs} s`, section: p.i, s: 5, boom: true }); }
  // BRIDGES (tools/songplan.js s.bridge = [t0, t1] song s: a 1-2 bar drop-out at the head of the section): the hit that
  // ends it is an in-game event too, inside the section, not a mode change (Evgeni 2026-11-29: "the hit doesnt have to
  // hit the portal itself, it could be an event in game"). The strongest beat within `near` of the re-entry, any strength.
  for (const p of parts) { if (!p.bridge || p.moment === "none") continue;
    const te = p.bridge[1] - from, cand = beats.filter(b => Math.abs(b.t - from - te) <= Math.max(near, P)).sort((a, b) => b.s - a.s)[0];
    const t = cand ? cand.t - from : te;
    if (out.some(m => Math.abs(m.t - t) < 1)) continue;
    out.push({ t: +t.toFixed(3), effects: sets[k++ % sets.length], size: opts.size ?? 1.0, y: (p.floor + 1.5) * 30, hue: p.hue,
      why: `the hit after the s${p.i} bridge (${p.bridge.join("-")} s)`, section: p.i, s: cand ? cand.s : 0.5, bridge: true }); }
  // HAND EVENTS (opts.events: song seconds a person marked as "something happens here", tools/intake.js -> brief.moments.events;
  // Evgeni 2026-11-30: the user says where the events are, our own detection is the fallback): a big moment on each, on the
  // strongest beat within 0.2 s of the mark (his ear, held to the hit) or on the mark itself; before the booms, which give way.
  for (const e of opts.events || []) { const te = (typeof e === "number" ? e : e.t) - from; if (te < 0) continue;
    const cand = beats.filter(b => Math.abs(b.t - from - te) <= 0.2).sort((a, b) => b.s - a.s)[0], t = cand ? cand.t - from : te;
    const p = parts.find(q => t >= (q.b0 - 1) * P && t < (q.b1 - 1) * P); if (!p || p.moment === "none") continue;
    if (out.some(m => Math.abs(m.t - t) < 0.5)) continue;
    out.push({ t: +t.toFixed(3), effects: sets[k++ % sets.length], size: opts.size ?? 1.15, y: (p.floor + 1.5) * 30, hue: p.hue,
      why: `his event at ${(te + from).toFixed(2)} s`, section: p.i, s: cand ? Math.max(cand.s, 0.9) : 0.9, hand: true }); }
  // BIG BOOMS ANYWHERE (Evgeni 2026-11-30: "2 sec big boom, should be some kind event in the game or gameplay"; "ideally with
  // some deco effect"): a hit of BOOM_S+ that is no section change -- the song's first seconds included -- is a big moment of
  // its own, on the hit, where nothing else happens within 1.5 s; before the fills and layer changes, so a fill next to a boom gives way to it. opts.booms === false = off; opts.boom = the strength.
  if (opts.booms !== false) for (const b of beats) { const t = b.t - from; if (b.s < (opts.boom ?? BOOM_S) || t < 0.5) continue;
    const p = parts.find(q => t >= (q.b0 - 1) * P && t < (q.b1 - 1) * P); if (!p || p.moment === "none") continue;
    if (out.some(m => Math.abs(m.t - t) < 1.5)) continue;
    out.push({ t: +t.toFixed(3), effects: sets[k++ % sets.length], size: opts.size ?? 1.15, y: (p.floor + 1.5) * 30, hue: p.hue,
      why: `big ${b.kind} ${b.s.toFixed(2)} at ${b.t.toFixed(2)} s inside s${p.i}`, section: p.i, s: b.s, boom: true }); }
  // DRUM FILLS (tools/sections.js fills; Evgeni 2026-11-29 on Polargeist's 19 s drum roll: "must be accounted somehow"):
  // a small event at the first fill of a section where nothing else happens within 1.5 s. opts.fills === false = off.
  if (opts.fills !== false) for (const f of require("./sections.js").fills(music, P)) { const t = f.t - from;
    const p = parts.find(q => t >= (q.b0 - 1) * P && t < (q.b1 - 1) * P); if (!p || p.moment === "none" || t < P) continue;
    if (out.some(m => Math.abs(m.t - t) < 1.5 || (m.fill && m.section === p.i))) continue;   // one fill moment a section
    out.push({ t: +t.toFixed(3), effects: sets[k++ % sets.length], size: opts.fillSize ?? 0.7, y: (p.floor + 1.5) * 30, hue: p.hue,
      why: `drum fill at ${f.t} s (${f.n} hits in a beat)`, section: p.i, s: 0.4, fill: true }); }
  // LAYER CHANGES (tools/sections.js layers: an instrument coming in or dropping out inside a section; Evgeni 2026-11-29,
  // Blast Processing 14 s "music completely changes we do nothing"): a medium event, bigger than a fill, where nothing else
  // happens within 1.5 s, one a section. opts.layers === false = off.
  if (opts.layers !== false) for (const l of require("./sections.js").layers(music, P)) { const t = (l.ta ?? l.t) - from;
    const p = parts.find(q => t >= (q.b0 - 1) * P && t < (q.b1 - 1) * P); if (!p || p.moment === "none" || t < P) continue;
    if (out.some(m => Math.abs(m.t - t) < 1.5 || (m.layer && m.section === p.i))) continue;
    out.push({ t: +t.toFixed(3), effects: sets[k++ % sets.length], size: opts.layerSize ?? 0.85, y: (p.floor + 1.5) * 30, hue: p.hue,
      why: `${l.stem} ${l.d > 0 ? "in" : "out"} at ${l.t} s (${l.d} dB)`, section: p.i, s: 0.5, layer: true }); }
  out.sort((a, b) => a.t - b.t);
  // the strongest of them: all three (one peak a level, so it stays special)
  const top = out.filter(m => !Array.isArray((parts.find(p => p.i === m.section) || {}).moment)).sort((a, b) => b.s - a.s)[0];
  if (top) top.effects = opts.peak || BIG;
  // story hand-offs (tools/storyfx.js, STORY.md; Evgeni 2026-11-29: "a screen going black, an airplane flying and it
  // "connects" with our ship gameplay"): a big moment where the MODE changes gets a drawing of the new mode's world that meets
  // the player at the portal (plane -> ship, kicked ball -> ball, saucer -> ufo, dart -> wave, crate -> cube) in place of
  // one of its events; the level's peak, if it is a mode change, gets the blackout version. Knob: "moments": {story: false}.
  if (opts.story !== false) {
    const SF = require("./storyfx.js"); let prev = null;
    for (const p of parts) {
      const m = out.find(m => m.section === p.i && !m.boom);   // a boom inside the section is no portal moment
      if (m && prev && p.mode && p.mode !== prev && SF.handoff.modes.includes(p.mode) && !Array.isArray(p.moment) && (m === top || m.size >= 1.15)) {
        m.to = p.mode; m.effects = m === top ? ["darkHandoff", "cameraBreath"] : ["handoff", m.effects.includes("cameraBreath") ? "cameraBreath" : "surge"];
        m.why += `, story hand-off -> ${p.mode}`;
      }
      if (p.mode) prev = p.mode;
    }
  }
  // NO CAMERA MOVES OVER A FLYING / BALL BAND (Hellgate 1:34 v18 in GD, 2026-12-20): a cameraBreath (zoom 0.82 + offset) inside
  // the hard wave at 32.8 s took GD's band roof away -- the wave GD flew straight past the sim's roof at y 300 into the blocks
  // over it and died at 34.2 s, where the sim rides the roof (a zoom AFTER the portal; RainbowRoad v10 saw the opposite, so
  // GD's rule is not known yet: LABS.md). Until a lab settles it, a moment whose zoom / offset (0.5 s + 1.8 s settle) reaches
  // into a ship / ufo / wave / swing / ball / spider part trades cameraBreath for another effect. opts.bandCamera = keep it.
  if (!opts.bandCamera) { const BANDM = new Set(["ship", "ufo", "wave", "swing", "ball", "spider", "fly", "flappy"]);
    for (const m of out) { if (!m.effects.includes("cameraBreath")) continue;
      const hit = parts.some(q => q.mode && BANDM.has(q.mode) && (q.b0 - 1) * P < m.t + 2.4 && (q.b1 - 1) * P > m.t - 0.1);
      if (!hit) continue;
      const alt = ["surge", "skyTurn"].find(e => !m.effects.includes(e));
      m.effects = m.effects.map(e => e === "cameraBreath" ? alt : e).filter(Boolean); m.why += "; no camera move over a band (cameraBreath -> " + alt + ")"; } }
  for (const m of out) { delete m.s; }
  return out;
}

// the level's section changes: mode / speed / gravity portals in x order, with their level time from the route's path
const PORTAL = new Set([12, 13, 47, 111, 660, 745, 1331, 1933, 200, 201, 202, 203, 1334, 10, 11]);
const MOMENT_TRIG = new Set([901, 1913, 1916, 899, 1007]);
function check({ objects, path, music, from = 0, min = 0.6, near = 0.6 }) {
  const TPS = 240, tOfX = x => { let lo = 0, hi = path.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (path[m].x >= x) hi = m; else lo = m + 1; } return lo / TPS; };
  const portals = objects.filter(o => PORTAL.has(o.id)).map(o => tOfX(o.x)).sort((a, b) => a - b), changes = [];
  for (const t of portals) if (!changes.length || t - changes[changes.length - 1] > 1) changes.push(t);
  const trigT = objects.filter(o => MOMENT_TRIG.has(o.id) && o.props && String(o.props[57] || "").split(".").includes("991")).map(o => tOfX(o.x));
  const beats = strongBeats(music), out = [];
  for (const tc of changes) {
    const b = beats.filter(b => Math.abs(b.t - from - tc) <= near).sort((a, b) => b.s - a.s)[0];
    if (!b || b.s < min) continue;
    const t = b.t - from, ok = trigT.some(x => Math.abs(x - t) <= 0.4);
    out.push({ t: +t.toFixed(2), strength: +b.s.toFixed(2), kind: b.kind, ok, what: ok ? "a moment" : "flat transition: a strong beat at a section change and nothing happens" });
  }
  return out;
}
// the transition itself (Evgeni on GDLM 78 v9: "the transitions are still bit too long without clicks"; "on 40.49 there is a big
// beat, but we still didnt enter the portal"): per section change, the gap with no press around it and how late the portal comes
// after the strongest beat just before it. -> [{t, gap, late, beat}]
function transitions({ objects, path, events, music, from = 0 }) {
  const TPS = 240, tOfX = x => { let lo = 0, hi = path.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (path[m].x >= x) hi = m; else lo = m + 1; } return lo / TPS; };
  const portals = objects.filter(o => PORTAL.has(o.id)).map(o => tOfX(o.x)).sort((a, b) => a - b), changes = [];
  for (const t of portals) if (!changes.length || t - changes[changes.length - 1] > 1) changes.push(t);
  const pr = events.filter(e => e.type === "press").map(e => e.tick / TPS), beats = music ? strongBeats(music) : [];
  return changes.map(tc => {
    const before = pr.filter(t => t <= tc).pop(), after = pr.find(t => t > tc);
    const b = beats.filter(b => b.t - from >= tc - 1.5 && b.t - from <= tc + 0.3 && b.s >= 0.6).sort((a, b) => b.s - a.s)[0];
    return { t: +tc.toFixed(2), gap: before != null && after != null ? +(after - before).toFixed(2) : null, late: b ? +(tc - (b.t - from)).toFixed(2) : null, beat: b ? +b.s.toFixed(2) : null };
  });
}
module.exports = { boomAt, strongBeats, BOOM_S, plan, check, transitions, SETS, BIG, PLAIN };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--"));
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, GD } = require("./io.js"), L = readGdlvl(f), S = require("./solutions.js").get(L.levelStr, true);
  const song = a.includes("--song") ? a[a.indexOf("--song") + 1] : ((L.rec.fields || []).find(f => f.key === "k45") || {}).value, from = a.includes("--offset") ? +a[a.indexOf("--offset") + 1] : +(L.level.header.match(/kA13,([\d.]+)/) || [0, 0])[1];
  const w = GD.makeWorld(L.level.objects, L.level.header), path = GD.run(w, S ? S.events : []).path;
  const r = check({ objects: L.level.objects, path, music: SX.load(song).music, from });
  for (const m of r) console.log(`${m.t.toFixed(2).padStart(6)} s  ${m.kind.padEnd(6)} ${m.strength}  ${m.ok ? "ok  " : "FLAT"} ${m.what}`);
  console.log(`${r.filter(m => !m.ok).length} flat of ${r.length} strong transition beats`);
}
