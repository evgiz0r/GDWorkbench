// node tools/sections.js <Official song | custom id>  -- the song's sections, cut at its transitions, each with its CHARACTER:
//   what kind of transition starts it and what kind of section it is, from the measured notes (knowledge/song_notes/,
//   tools/impacts.js): drop, break (breakdown), build, entry (an instrument comes in), groove (more of the same). With the band
//   that leads it (low = kick / bass, mid = snare / keys, top = hats / high notes), its heaviness and loudness against the song.
//   Evgeni (2026-11-26): "sections have to be cut by the transitions of the level" -- and what a section gets follows what
//   kind of section it is, not a dice roll. Used by tools/autobeat.js (each batch's kinds and icons, AUTO.md "Sections by
//   character"); any builder can call character(music, t0, t1, prev).
const pct = (arr, q) => { const s = arr.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
// music: {notes:[{t,strength,band}], bars:[{t, heavy, intensity}], impacts:[{t,kind,strength}]}
function character(music, t0, t1, prev) {
  const bars = (music.bars || []).filter(b => b.t >= t0 - 0.01 && b.t < t1);
  const avg = (k, bs) => bs.length ? bs.reduce((a, b) => a + b[k], 0) / bs.length : 0.5;
  const all = music.bars || [];
  const heavy = avg("heavy", bars), inten = avg("intensity", bars);
  const hiI = pct(all.map(b => b.intensity), 0.7), loI = pct(all.map(b => b.intensity), 0.3);
  const hiH = pct(all.map(b => b.heavy), 0.7);
  // the band that leads: most of the strong notes
  const cnt = { low: 0, mid: 0, top: 0 };
  for (const n of music.notes || []) if (n.t >= t0 && n.t < t1 && n.strength >= 0.5) cnt[n.band || "low"]++;
  const tot = cnt.low + cnt.mid + cnt.top || 1, lead = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
  const share = { low: cnt.low / tot, mid: cnt.mid / tot, top: cnt.top / tot };
  // the transition at its start
  const im = (music.impacts || []).filter(i => Math.abs(i.t - t0) <= 0.5).sort((a, b) => b.strength - a.strength)[0];
  // the first half against the second: rising = a build
  const half = (t0 + t1) / 2, a = avg("intensity", bars.filter(b => b.t < half)), b = avg("intensity", bars.filter(b => b.t >= half));
  const dI = prev ? inten - prev.inten : 0, dH = prev ? heavy - prev.heavy : 0;
  // which band came in: the one whose share rose most against the section before
  let entering = null;
  if (prev && prev.share) { let best = 0.08; for (const k of ["low", "mid", "top"]) { const d = share[k] - prev.share[k]; if (d > best) { best = d; entering = k; } } }
  let type;
  if ((im && im.kind === "drop") || (heavy >= hiH && (dH >= 0.12 || dI >= 0.15))) type = "drop";
  else if (inten <= loI || dI < -0.18 || dH <= -0.15) type = "break";
  else if (b - a > 0.2) type = "build";
  else if ((im && im.kind === "entry") || entering) type = "entry";
  else type = "groove";
  return { t0, t1, type, dH: +dH.toFixed(2), lead, entering: entering || (type === "entry" ? lead : null), heavy: +heavy.toFixed(2), inten: +inten.toFixed(2), share,
    impact: im ? im.kind : null, rising: +(b - a).toFixed(2) };
}
// the song's notes as character() reads them (knowledge/song_notes via tools/impacts.js), and the cuts: drops, entries and
// changes at least 6 s apart, a strong impact after 16 s without one -- one definition for every builder (autobeat's
// batches, tools/songplan.js for real levels)
function load(song) {
  const j = require("./impacts.js").loadNotes(/^\d+$/.test(String(song)) ? "custom_" + song : "official_" + song);
  const music = { notes: j.notes.map(([t, s, band]) => ({ t, strength: s, band })), bars: j.bars.map(b => ({ t: b[0], heavy: b[2], intensity: b[4] })),
    impacts: j.impacts.map(([t, beat, strength, kind]) => ({ t, beat, strength, kind })), env: j.env || null };
  return { j, music, end: j.notes[j.notes.length - 1][0] };
}
// Where the music drops: a bar whose loudness (bars[].intensity, two bars after vs two before) rises by 0.2+ to 0.4+.
// The impact list alone has no "drop" kind on many songs (Hellgate's 42.5 s drop is only a loudness jump), and the old
// first-come cut took any entry 6 s before it and then skipped the drop (Evgeni, 2026-11-28: "in hellgate also on the drops
// we didnt have a transition, it was the middle of a section").
// Two drop bars in a row are ONE drop that starts at the first (Evgeni 2026-11-29, Stereo Madness: the rise starts at
// 25.0 s, the next bar 26.5 s read louder and won, and the cut landed 1.7 s after RobTop's 25.5 s change); it keeps the
// stronger of the two strengths.
function drops(music) {
  const B = music.bars || [], I = i => (B[i] && B[i].intensity) || 0, out = [];
  for (let i = 2; i + 1 < B.length; i++) { const before = (I(i - 2) + I(i - 1)) / 2, after = (I(i) + I(i + 1)) / 2, rise = after - before;
    if (rise >= 0.2 && after >= 0.4) { const d = { t: B[i].t, kind: "drop", strength: Math.min(1.5, 0.6 + rise * 2), rise }, last = out[out.length - 1];
      // a run of drop bars is one drop, placed on the bar with the biggest one-bar step (a sharp step at bar k also lifts
      // the two-bar average at k-1; a slow two-bar rise keeps its first bar, Stereo Madness 25.7 s)
      const step = I(i) - I(i - 1);
      if (last && last.i === i - 1) { if (step > last.step + 0.1) { last.t = d.t; last.step = step; }
        last.strength = Math.max(last.strength, d.strength); last.rise = Math.max(last.rise, rise); last.i = i; }
      else out.push({ ...d, i, step }); } }
  return out.map(({ i, step, ...d }) => d);
}
// The phrase grid counts from the song's first BAR: j.t0 + j.downbeat beats -- but only when the downbeat is even (2: half
// a bar in; Stereo Madness, Polargeist, Clubstep). Odd downbeats (Dominator 3, Electroman / ToE 1) look mis-read: counting
// from them dropped Dominator 0.52 -> 0.30. 21 mains (tools/cutcompare.js): from t0 0.43, from every downbeat 0.42, even
// only 0.44 (Polargeist 0.21 -> 0.30: its 68.7 s drums had been snapped half a bar late, to 69.4 s). o.downbeat /
// GDLM_DOWNBEAT = even (default) | all | off.
function barZero(j, o = {}) { const db = (j.downbeat || 0) % 4, mode = o.downbeat || process.env.GDLM_DOWNBEAT || "even";
  if (mode === "off") return j.t0; if (mode === "all" || db % 2 === 0) return j.t0 + db * j.period; return j.t0; }
// DRUM FILLS (Evgeni 2026-11-29, Polargeist 19 s and 78%: "these high drum or something else must be accounted somehow"):
// a burst of mid / high onsets -- 3+ within one beat, at least twice the rate of the 4 beats before plus one -- merged when
// under 2 beats apart. -> [{t, t1, n, base}] song seconds. RobTop does NOT change his level on them (21 mains: 41% of 235
// fills sit within 1 s of a real change, chance 47%), so they are not cuts: tools/moments.js gives each a small in-game event.
function fills(music, P, o = {}) {
  const hi = (music.notes || []).filter(n => n.band !== "low"), out = [], back = o.back || 4;
  for (let i = 0; i < hi.length; i++) { const t = hi[i].t; let k = i; while (k + 1 < hi.length && hi[k + 1].t < t + P) k++;
    const c = k - i + 1, base = hi.filter(n => n.t >= t - back * P && n.t < t).length / back;
    if (t > back * P && c >= (o.min || 3) && c >= 2 * base + 1) { const last = out[out.length - 1];
      if (last && t - last.t1 < 2 * P) { last.t1 = hi[k].t; last.n = Math.max(last.n, c); continue; }
      out.push({ t: +t.toFixed(2), t1: hi[k].t, n: c, base: +base.toFixed(2) }); } }
  // ROLLS AND RISERS from the sound itself (music.env, tools/impacts.js): a roll or a riser smears into energy and a bass
  // drop-out is no onset at all (Base After Base 57.0-57.9 s: low -18 dB, top +8). Here: 0.3 s+ where the top two bands
  // sit 4+ dB over their last 4 beats while the low end sits 6+ dB under its own; kind "riser".
  const E = music.env; if (E && o.env !== false) { const st = E.step, nb = Math.round(back * P / st), hiOf = r => (r[2] + r[3]) / 2;
    let run = null; const close = () => { if (run && (run.i1 - run.i0 + 1) * st >= 0.3) out.push({ t: +(run.i0 * st).toFixed(2), t1: +(run.i1 * st).toFixed(2), n: 0, base: 0, kind: "riser" }); run = null; };
    for (let i = nb; i < E.db.length; i++) { let hb = 0, lb = 0; for (let k = i - nb; k < i; k++) { hb += hiOf(E.db[k]); lb += E.db[k][0]; } hb /= nb; lb /= nb;
      if (hiOf(E.db[i]) >= hb + 4 && E.db[i][0] <= lb - 6) { if (!run) run = { i0: i, i1: i }; else run.i1 = i; }
      else if (run && i - run.i1 > 1) close(); }
    close(); }
  out.sort((a, b) => a.t - b.t);
  const merged = []; for (const f of out) { const l = merged[merged.length - 1];
    if (l && f.t - l.t1 < 2 * P) { l.t1 = Math.max(l.t1, f.t1); l.n = Math.max(l.n, f.n); if ((f.kind || "") !== (l.kind || "")) l.kind = "fill+riser"; continue; }
    merged.push({ ...f }); }
  return merged;
}
// The cuts, strongest first (not first come): drops, then entries / changes, then any strong impact; each kept when it is
// 6 s from every kept cut (5 s when either is a drop), so a drop is never lost to a weaker change just before it.
// CONTRAST: how different the music is in the w seconds after t than in the w before -- loudness, heaviness and the
// onset rate per band (low / mid / high / top) -- as a distance, over the song's median at its bars (1 = an ordinary
// bar line, 3 = a big turn). From the music alone (Evgeni 2026-11-29: RobTop and his marks are "the general vibes", not
// the truth; Dry Out 54.7 s, where the mids drop out and the bass takes over, is 4x the median, the loud entry at 59.6 s
// after it 0.6x). contrastOf(music) -> t => score, capped at 3.
function contrastOf(music, o = {}) {
  const B = music.bars || [], N = music.notes || [], W = o.w || 3.3;
  const feat = (a, b) => { const bs = B.filter(x => x.t >= a && x.t < b), ns = N.filter(x => x.t >= a && x.t < b), d = Math.max(b - a, 1e-9);
    const m = k => bs.reduce((s, x) => s + (x[k] || 0), 0) / (bs.length || 1), c = k => ns.filter(x => x.band === k).length / d / 4;
    const E = music.env; if (E) { const i0 = Math.max(0, Math.floor(a / E.step)), i1 = Math.min(E.db.length, Math.floor(b / E.step));
      const em = k => { let x = 0; for (let i = i0; i < i1; i++) x += E.db[i][k]; return i1 > i0 ? x / (i1 - i0) / 6 : 0; };
      return [m("intensity"), m("heavy"), c("low"), c("mid"), c("high"), c("top"), em(0), em(1), em(2), em(3)]; }
    return [m("intensity"), m("heavy"), c("low"), c("mid"), c("high"), c("top")]; };
  const raw = t => { const A = feat(t - W, t), Z = feat(t, t + W); return Math.sqrt(A.reduce((s, v, i) => s + (v - Z[i]) ** 2, 0)); };
  const vals = B.filter(b => b.t > W && b.t < (B[B.length - 1] || { t: 0 }).t - W).map(b => raw(b.t)).sort((a, b) => a - b);
  const med = vals[vals.length >> 1] || 1;
  return t => Math.min(3, raw(t) / med);
}
function cuts(music, end, o = {}) {
  const GAP = o.gap != null ? o.gap : 6, DGAP = o.dropGap != null ? o.dropGap : 5, SNAP = o.dropSnap != null ? o.dropSnap : 0;
  // a loudness drop is read per bar (two bars after vs two before), so it can sit a bar or so off the note where the music
  // really turns; with dropSnap it moves onto the strongest entry / change / drop impact within dropSnap s (note-accurate)
  const ims = music.impacts.filter(im => /drop|entry|change/.test(im.kind));
  const dropAt = d => { if (!SNAP) return d.t; const nb = ims.filter(im => Math.abs(im.t - d.t) <= SNAP).sort((a, b) => b.strength - a.strength)[0]; return nb ? nb.t : d.t; };
  // how much the music itself differs across each candidate (contrast(), song-relative) counts as much as its impact
  // strength: a loud onset where nothing changes after it is a weak cut, a quiet turn into another texture a strong one
  const K = o.contrast != null ? o.contrast : (+process.env.GDLM_CONTRAST || 1), cx = contrastOf(music);
  const cand = [...drops(music).map(d => ({ ...d, t: dropAt(d), pri: 2 + d.strength })),
    ...ims.map(im => ({ ...im, pri: (im.kind === "drop" ? 2 : 1) + (im.strength || 0) })),
    ...music.impacts.filter(im => !/drop|entry|change/.test(im.kind) && im.strength >= 0.5).map(im => ({ ...im, pri: im.strength, far: true }))]
    .filter(c => c.t > 2 && c.t < end - 3).map(c => ({ ...c, pri: c.pri + K * cx(c.t) })).sort((a, b) => b.pri - a.pri);
  const kept = [{ t: 0, kind: "start" }, { t: end, kind: "end" }];
  for (const c of cand) {
    const ok = kept.every(k => { const gap = Math.abs(k.t - c.t), drop = c.kind === "drop" || k.kind === "drop";
      return gap >= (c.far ? 16 : drop ? DGAP : GAP) || (k.kind === "start" && gap >= 3); });
    if (ok) kept.push(c);
  }
  kept.sort((a, b) => a.t - b.t); let out = kept.map(k => k.t);
  // on the song's phrases (o.grid = {period, t0}): RobTop changes his levels on 4-bar phrase starts counted from the song's
  // first beat (tools/cutcompare.js, 19 mains: a plain 16-beat grid matched his changes better than our music-read cuts,
  // F1 0.44 vs 0.37), so a cut moves onto the phrase start within a bar of it, else onto its bar
  if (o.grid && o.grid.period) { const P = o.grid.period, g0 = o.grid.t0 || 0, ph = o.phrase || 16, snapped = [];
    // a drop keeps its own bar when the phrase start is more than a bar away (a song with a pickup: Hellgate's 12 s drop
    // sits 4 beats off its phrase grid, and Evgeni wants the drop itself to be the transition)
    for (const k of kept) { const t = k.t; if (t === 0 || t === end) { snapped.push(t); continue; }
      const lim = k.kind === "drop" ? 4 : (o.snapBeats != null ? o.snapBeats : ph / 2);
      // never well BEFORE what the music does (Evgeni 2026-11-29: "we usually want to have the effect after we visually
      // see it ... even if happens slightly after the event its much much better than before"): a phrase start or bar more
      // than o.early beats (default 1) ahead of the music's change is passed over for the next one at or after it
      const early = o.early != null ? o.early : 1, b = (t - g0) / P;
      const pick = (unit, lim2) => { let q = Math.round(b / unit) * unit; if (b - q > early) q += unit; return Math.abs(b - q) <= lim2 ? q : null; };
      const q = pick(ph, lim), s = g0 + (q != null ? q : pick(4, 4)) * P;
      if (s > 2 && s < end - 2 && snapped.every(x => Math.abs(x - s) >= 2)) snapped.push(s); }
    out = snapped.sort((a, b) => a - b); }
  return out;
}
// the typed sections between the cuts
function sections(song, o = {}) { const { j, music, end } = load(song), cs = cuts(music, end, o.grid === false ? {} : { grid: { period: j.period, t0: barZero(j) } }), out = []; let prev = null;
  for (let i = 0; i + 1 < cs.length; i++) { prev = character(music, cs[i], cs[i + 1], prev); out.push(prev); }
  return { notes: j, music, cuts: cs, sections: out }; }
// How BIG a drop is (Evgeni 2026-11-29: "some drops should be bigger than others in a way, decided by the orchestrator"):
// the raw weight of the drop starting a section at t0 -- the loudness jump into it (2 bars after vs 2 before), how heavy and
// loud it is against the whole song (percentiles), the strongest impact right at its start, and a little for coming later
// (songs build to their last big drop). tools/songplan.js ranks a level's drops by it: one main drop, big ones, small ones.
function dropWeight(music, t0, t1) {
  const B = music.bars || [], avg = (a, b, k) => { const x = B.filter(q => q.t >= a - 0.01 && q.t < b); return x.length ? x.reduce((s, q) => s + q[k], 0) / x.length : 0; };
  const barLen = B.length > 1 ? (B[B.length - 1].t - B[0].t) / (B.length - 1) : 2;
  const rise = Math.max(0, avg(t0, t0 + 2 * barLen, "intensity") - avg(t0 - 2 * barLen, t0, "intensity"));
  const pctOf = (v, k) => B.length ? B.filter(q => q[k] <= v).length / B.length : 0.5;
  const heavy = pctOf(avg(t0, t1, "heavy"), "heavy"), loud = pctOf(avg(t0, t1, "intensity"), "intensity");
  const ims = [...(music.impacts || []), ...drops(music)].filter(i => Math.abs(i.t - t0) <= 0.75);
  const hit = Math.min(1.5, Math.max(0, ...ims.map(i => i.strength || 0))) / 1.5;
  const end = B.length ? B[B.length - 1].t : t1, late = Math.min(1, t0 / Math.max(1, end));
  const w = 0.35 * Math.min(1, rise / 0.4) + 0.2 * heavy + 0.2 * loud + 0.15 * hit + 0.1 * late;
  return { w: +w.toFixed(3), rise: +rise.toFixed(2), heavy: +heavy.toFixed(2), loud: +loud.toFixed(2), hit: +hit.toFixed(2) };
}
// BRIDGES: short drop-outs between two sections -- one or two bars much quieter than the bar before (and the bar after),
// a riser / noise / build-up hanging between them (Evgeni 2026-11-29 on Base After Base 27.3-31 s: "transitions between
// sections ... the middle is some kind of noise or trance of buildup"). RobTop changes the level at the START of the
// drop-out (21 of 24 such dips in the mains have a real change from a bar before to 1 s after it, most within 0.25 s
// before its start: tools/cutcompare.js), not at the re-entry after it. -> [{t0, t1, bars, depth}]
function bridges(music) {
  const B = music.bars || [], out = [];
  for (let i = 1; i < B.length - 1; i++) for (const L of [1, 2]) { if (i + L >= B.length) continue;
    const dip = B.slice(i, i + L), before = B[i - 1].intensity, after = B[i + L].intensity, q = Math.max(...dip.map(b => b.intensity));
    if (before > 0.5 && q < 0.45 * before && q < 0.6 * after) { out.push({ t0: B[i].t, t1: B[i + L].t, bars: L, depth: +(1 - q / before).toFixed(2) }); i += L; break; } }
  return out;
}
module.exports = { character, load, cuts, drops, sections, dropWeight, bridges, barZero, fills, contrastOf };

if (require.main === module) {
  const song = process.argv[2] || "CantLetGo";
  const { sections: secs } = sections(song);
  for (const c of secs) {
    console.log(`${c.t0.toFixed(1).padStart(5)}-${c.t1.toFixed(1).padEnd(5)} ${c.type.padEnd(6)} lead ${c.lead.padEnd(3)} ${c.entering ? "in:" + c.entering : "     "} heavy ${c.heavy} loud ${c.inten} rising ${c.rising} ${c.impact || ""}`); }
}
