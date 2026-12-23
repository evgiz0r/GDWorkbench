// node tools/loosetext.js <level.gdlvl ...> | all [--json]   -- words in a level that are not a designed sign
//
// Evgeni 2026-11-30: "lets not many just sloppy text somewhere. lets design the way we present text as well" and, on GDLM 93 v2,
// 'the note "this has to be good..." doesnt stay for enough time to read in vision'. DESIGN_RULES.md section 4; the sign
// itself is built by tools/levelsigns.js (knowledge/text_design.md). For every text object (914) the run shows:
//   LOOSE  no plate behind it: no drawn non-text object on a lower layer (key 24, or the same layer earlier in order) covering
//          70%+ of the words' box -- words floating in the air
//   BAREPLATE the plate under the words has no frame (4+ thin bars / corners along its edges, lib/plateframe.js)
//   ON PATH the player inside a shown sign for 0.4 s+ (a brush past a speech bubble, GDLM 95: 0.2 s, is not; TowerOfSkill v6.1: 0.9-2.7 s)
//   SHORT  on screen (inside GD's safe area: not under the progress bar's top 18%, alpha 0.3+) for less than 1.5 s + 0.55 s a word in one stretch (levelsigns' readHold)
// The signature is held to the same rules since 2026-11-30 (tools/signature.js plate(): its words over a plate, T4); words that never show on the
// run (a respawn's "-1 LIFE") get only the LOOSE test; a text with no word of 2+ letters (a countdown digit, a HUD count, a "z") is drawing and left out. textcover.js checks the other half (a block over the words).
// check(file) -> {name, texts, issues: [..]}; rules.js "text".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SV = require("./sceneview.js"), { ONE } = require("./io.js");
const CHAR_W = 21, LINE_H = 30, COVER = 0.7;

function box(q) { const t = SV.textOf(q), s = +((q.props || {})[32] || 1), lines = t.split("\n"), n = Math.max(...lines.map(l => l.length));
  return { hw: Math.max(8, n * CHAR_W * s / 2), hh: Math.max(8, lines.length * LINE_H * s / 2) }; }

function check(file, o = {}) {
  const P = SV.prepare(file, o), objs = P.objs, out = { name: P.R.name, file, texts: 0, issues: [] };
  const texts = []; // words only: a lone number (a countdown, a HUD count) or a lone glyph (a sleeping cat's "z", an arcade's falling letters) is drawing, not words
  objs.forEach((q, i) => { const t = SV.textOf(q).trim(); if (q.id === 914 && t && /[A-Za-z]{2,}/.test(t)) texts.push(i); });
  out.texts = texts.length; if (!texts.length) return out;
  // plates: drawn objects near each text, on a lower layer (or the same layer, earlier in z order)
  const near = new Map(); for (const i of P.drawn) { const q = objs[i]; if (q.id === 914) continue; const c = Math.floor(q.x / 300); if (!near.has(c)) near.set(c, []); near.get(c).push(i); }
  const seen = new Map(texts.map(i => [i, { best: 0, run: 0 }])), step = 0.1;
  for (let t = 0; t <= P.endT; t += step) { if (!ONE.inSec(t)) continue;
    const st = P.state(t), v = P.view(t, st);
    for (const i of texts) { const q0 = objs[i], a = P.alphaOf(i, st); const s = seen.get(i);
      const q = a > 0.3 ? (require("../lib/vfx.js").VFX.pose(P.V, st, q0, i) || q0) : null;
      // GD's safe area, not the whole window (Evgeni 2026-11-30, TowerOfSkill v6: "the level is cut off" -- FLOOR 4 sat under
      // the progress bar at the top edge): the top 18% (progress bar, its margin), the bottom 8% and 5% each side do not count
      const vh = v.y1 - v.y0, vw = v.x1 - v.x0, bb = box(q0);
      const inV = q && q.x - bb.hw > v.x0 + 0.05 * vw && q.x + bb.hw < v.x1 - 0.05 * vw && q.y - bb.hh > v.y0 + 0.08 * vh && q.y + bb.hh < v.y1 - 0.18 * vh;
      s.run = inV ? s.run + step : 0; if (s.run > s.best) s.best = s.run;
      // ON PATH (Evgeni on TowerOfSkill v6.1, 2026-11-30: "the floor number is in my icon"): the player inside a shown sign's box
      if (q && a > 0.5 && Math.abs(v.px - q.x) < bb.hw + 20 && Math.abs(v.py - q.y) < bb.hh + 20) s.onPath = (s.onPath || 0) + step; }
  }
  for (const i of texts) {
    const q = objs[i], txt = SV.textOf(q).replace(/\s+/g, " ").trim(), b = box(q), z = SV.zOf(q), zo = +((q.props || {})[25] || 0), words = txt.split(" ").length;
    const label = `"${txt.length > 28 ? txt.slice(0, 26) + ".." : txt}" at block ${Math.round(q.x / 30)}`;
    // the share of the words' box under some plate: sample a 5 x 3 grid of points
    let hit = 0, n = 0;
    const cands = [].concat(...[-1, 0, 1].map(d => near.get(Math.floor(q.x / 300) + d) || [])).map(j => objs[j])
      .filter(p => { const pz = SV.zOf(p), po = +((p.props || {})[25] || 0); return pz < z || (pz === z && po < zo); });
    for (let ix = -2; ix <= 2; ix++) for (let iy = -1; iy <= 1; iy++) { n++; const x = q.x + ix * b.hw / 2.5, y = q.y + iy * b.hh / 1.5;
      if (cands.some(p => { const [w, h] = SV.sizeOf(p); return Math.abs(p.x - x) <= w && Math.abs(p.y - y) <= h; })) hit++; }
    if (hit / n < COVER) out.issues.push(`LOOSE: ${label} has no plate behind it (${Math.round(hit / n * 100)}% of its box): make it a sign (tools/levelsigns.js)`);
    else {
      // BAREPLATE (Evgeni 2026-11-30: "a nicer frame ... it seems like a rectangle. we need frames around texts"): the plate under
      // the words needs a frame -- 4+ thin pieces (bars / corners, half-size 6 or less one way) along its edges (lib/plateframe.js)
      // the plate is the SMALLEST piece behind that spans the words (GDLM 95 v4: the biggest one was a sky block far behind)
      const plate = cands.filter(p => { const [w, h] = SV.sizeOf(p); return Math.abs(p.x - q.x) <= w && Math.abs(p.y - q.y) <= h && w >= b.hw * 0.8; })
        .sort((u, v) => { const a1 = SV.sizeOf(u), a2 = SV.sizeOf(v); return a1[0] * a1[1] - a2[0] * a2[1]; })[0];
      if (plate) { const [pw, ph] = SV.sizeOf(plate);
        const all = [].concat(...[-1, 0, 1].map(d => near.get(Math.floor(q.x / 300) + d) || [])).map(j => objs[j]);
        const edge = all.filter(f => { if (f === plate) return false; const [fw, fh] = SV.sizeOf(f); if (Math.min(fw, fh) > 6) return false;
          const nx = Math.abs(Math.abs(f.x - plate.x) - pw) <= 8 && Math.abs(f.y - plate.y) <= ph + 8, ny = Math.abs(Math.abs(f.y - plate.y) - ph) <= 8 && Math.abs(f.x - plate.x) <= pw + 8;
          return nx || ny; }).length;
        if (edge < 4) out.issues.push(`BAREPLATE: ${label} sits on a bare rectangle (${edge} frame piece(s)): give it a frame (lib/plateframe.js)`);
      }
    }
    const need = 1.5 + 0.55 * words, s = seen.get(i);
    if (s.onPath >= 0.4) out.issues.push(`ON PATH: ${label} is over the player for ${s.onPath.toFixed(1)} s: put it above the play or ahead of it (HUD row)`);
    // under 0.3 s on screen: a flash on a ghost run, not words shown to read
    if (s.best >= 0.3 && s.best + 1e-6 < need) out.issues.push(`SHORT: ${label} is on screen ${s.best.toFixed(1)} s in one stretch, ${need.toFixed(1)} s needed to read ${words} word(s)`);
  }
  // the same words many times (a respawn's "-1 LIFE" per checkpoint): one line with the count
  const n = new Map(); for (const s of out.issues) { const k = s.replace(/ at block -?\d+/, ""); n.set(k, (n.get(k) || 0) + 1); }
  out.issues = [...n].map(([k, c]) => c > 1 ? `${k} (x${c})` : k);
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json");
  let files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  if (files[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => "levels/" + f);
  let bad = 0;
  for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(`${f}: error ${e.message}`); continue; }
    if (json) { console.log(JSON.stringify(r)); continue; }
    if (r.issues.length) bad++;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name}: ${r.texts} text object(s), ${r.issues.length} issue(s)`);
    for (const s of r.issues.slice(0, 12)) console.log("   " + s); if (r.issues.length > 12) console.log(`   +${r.issues.length - 12} more`); }
  if (!json) console.log(`${bad} of ${files.length} with loose or short text`);
}
