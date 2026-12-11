#!/usr/bin/env node
// node tools/palettecheck.js [themes | level <brief.types.json | default> | swatch <out.json>]
//   -> do our colours go together the way GD creators combine them? (Evgeni 2026-11-29: "our coloring choices ... it's
//      like PowerPoint. GD also ... has some ideology or methods of how and what colors somewhat can be together or not").
//   Rules (DECOART.md "Colour combinations"; sources: GD Creator School colour series, the GJ editor guide, CRAFT.md's
//   Jumper / xStep study):
//     dominant   ~70%+ of a section's colour area sits in ONE hue family (within 30 deg): "dominant colours for most of
//                the space, accents sparingly"; RobTop: one hue per section for background + ground
//     accent     at most one other family, in a scheme with the base -- complementary (180), split complement (150 / 210),
//                triadic (120) -- small in area; two or more extra families = "polychromatic ... easily becomes messy"
//     discord    two saturated families 40-80 deg apart: neither analogous nor a scheme -- the "random / PowerPoint" look
//     ground     the ground in the background's hue, darker
//     glow       blending glow near white is "hard to look at"
//     mud        a green / teal (hue 80-200) beside an olive, khaki, mustard or brown (hue 40-75, or 20-40 and dull): the
//                pair reads muddy (Evgeni 2026-11-30, a teal block under an olive-yellow sky: "green + poop color together
//                look bad. teal seems to mix better with darker things, but i think not in the yellow range" -- "a bit of
//                taste"); a dark one (value < 0.25) is fine. Soft: a warning, never a gate
//     sections   across a level, few base families (<= 3), neighbours move in small steps (an analogous walk) or a
//                deliberate jump (complement at a drop) -- not a new unrelated hue every section
//   check(sec) -> {families, dominant, issues[]}; a section = [{role, rgb, w (area share)}]
"use strict";
const path = require("path"), fs = require("fs");
const hsv = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; };
const rgbOf = (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)].map(c => Math.round(c * 255)); };
const dh = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const chroma = c => { const [, s, v] = hsv(c); return s >= 0.2 && v >= 0.12; };   // colours that carry a hue (greys and near-blacks don't)
// hue families: greedy clusters within 30 deg, weighted by area
function families(sec) {
  const pts = sec.filter(x => chroma(x.rgb)).map(x => ({ h: hsv(x.rgb)[0], w: x.w, role: x.role })).sort((a, b) => b.w - a.w), F = [];
  for (const p of pts) { const f = F.find(f => dh(f.h, p.h) <= 30); if (f) { f.w += p.w; f.roles.push(p.role); } else F.push({ h: p.h, w: p.w, roles: [p.role] }); }
  const tot = F.reduce((a, f) => a + f.w, 0) || 1; for (const f of F) f.share = +(f.w / tot).toFixed(2);
  return F.sort((a, b) => b.w - a.w);
}
// mud(a, b): one colour green / teal, the other olive / mustard / brown, neither near black
const cool = c => { const [h, sat, v] = hsv(c); return h >= 80 && h <= 200 && sat >= 0.3 && v >= 0.25; };
const muddy = c => { const [h, sat, v] = hsv(c); return sat >= 0.3 && v >= 0.25 && ((h >= 40 && h <= 75) || (h >= 20 && h < 40 && (v < 0.6 || sat < 0.55))); };
const mud = (a, b) => (cool(a) && muddy(b)) || (cool(b) && muddy(a));
const scheme = d => d <= 40 ? "analogous" : Math.abs(d - 180) <= 30 ? "complementary" : Math.abs(d - 150) <= 15 ? "split complement" : Math.abs(d - 120) <= 15 ? "triadic" : d >= 40 && d <= 80 ? "discord" : "loose";
function check(sec) {
  const F = families(sec), issues = [], base = F[0];
  if (!base) return { families: F, issues: ["no colour at all"] };
  if (base.share < 0.6) issues.push({ rule: "dominant", say: `no dominant hue: the biggest family holds ${Math.round(base.share * 100)}% of the colour` });
  const extra = F.slice(1).filter(f => f.share >= 0.08);
  if (extra.length > 1) issues.push({ rule: "accent", say: `${extra.length + 1} hue families (one base + one accent reads as designed; more reads as random)` });
  for (const f of extra) { const s = scheme(dh(base.h, f.h)); if (s === "discord" || s === "loose") issues.push({ rule: "discord", say: `${f.roles.join(" / ")} (${Math.round(f.h)} deg) sits ${Math.round(dh(base.h, f.h))} deg from the base (${Math.round(base.h)}): no scheme` }); }
  const big = sec.filter(x => x.w >= 0.04), seen = new Set();
  for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) if (mud(big[i].rgb, big[j].rgb)) { const k = [big[i].role, big[j].role].sort().join("+");
    if (!seen.has(k)) { seen.add(k); issues.push({ rule: "mud", soft: true, say: `${big[i].role} ${big[i].rgb.join(",")} with ${big[j].role} ${big[j].rgb.join(",")}: green / teal beside olive / brown reads muddy` }); } }
  const bg = sec.find(x => x.role === "bg"), gr = sec.find(x => x.role === "ground");
  if (bg && gr && chroma(bg.rgb) && chroma(gr.rgb)) { if (dh(hsv(bg.rgb)[0], hsv(gr.rgb)[0]) > 30) issues.push({ rule: "ground", say: "ground in another hue than the sky" }); if (hsv(gr.rgb)[2] > hsv(bg.rgb)[2]) issues.push({ rule: "ground", say: "ground brighter than the sky" }); }
  for (const x of sec.filter(x => x.role === "glow")) if (hsv(x.rgb)[1] < 0.25 && hsv(x.rgb)[2] > 0.9) issues.push({ rule: "glow", say: "blending glow near white" });
  return { families: F.map(f => ({ h: Math.round(f.h), share: f.share, roles: f.roles })), base: Math.round(base.h), schemes: extra.map(f => scheme(dh(base.h, f.h))), issues };
}
// a level: its sections' base hues in order
function checkLevel(secs) {
  const bases = secs.map(s => families(s)[0]).filter(Boolean).map(f => f.h), issues = [], fam = [];
  for (const h of bases) if (!fam.some(x => dh(x, h) <= 30)) fam.push(h);
  if (fam.length > 3) issues.push({ rule: "sections", say: `${fam.length} different base hues over ${bases.length} sections (rated levels: one hue per section, a few families per level)` });
  let jumps = 0; for (let i = 1; i < bases.length; i++) { const s = scheme(dh(bases[i - 1], bases[i])); if (s === "discord" || s === "loose") jumps++; }
  if (jumps) issues.push({ rule: "sections", say: `${jumps} of ${bases.length - 1} section changes jump to an unrelated hue` });
  return { bases: bases.map(Math.round), families: fam.map(Math.round), issues };
}
// a design theme's section palette (theme pal + one sky): roles with rough area shares on screen
function themeSection(th, sky) {
  const B = require("./blockdesigns.js"), P = typeof th.pal === "string" ? B.PAL[th.pal] : th.pal;
  return [{ role: "bg", rgb: sky.bg, w: 0.45 }, { role: "ground", rgb: sky.ground, w: 0.08 }, { role: "block", rgb: P.base, w: 0.2 }, { role: "deep", rgb: P.deep, w: 0.06 },
    { role: "line", rgb: P.line, w: 0.05 }, { role: "glow", rgb: P.glow, w: 0.06 }, { role: "inner", rgb: P.inner, w: 0.05 }, { role: "detail", rgb: P.detail, w: 0.02 }];
}
// the harmonised sky for a theme: the sky in the blocks' own family (analogous, darker, less saturated) -- the base -- so
// the block glow is the light in the scene; one accent family allowed (the theme's glow, or a complement on the drop)
function harmonSky(th, k = 0) {
  const B = require("./blockdesigns.js"), P = typeof th.pal === "string" ? B.PAL[th.pal] : th.pal, [h] = hsv(P.base);
  const hh = (h + [-18, 0, 18][k % 3] + 360) % 360, bg = rgbOf(hh, 0.55, 0.36);
  return { bg, ground: rgbOf(hh, 0.6, 0.13) };
}
// the harmonised section: sky + ground in the blocks' family (the base, ~80%+ of the colour), the blocks' own glow as the
// light, and ONE small accent at the split complement for what must pop (orbs, pads, portals, indicators)
function harmonSection(th, k = 0) {
  const B = require("./blockdesigns.js"), P = typeof th.pal === "string" ? B.PAL[th.pal] : th.pal, [h] = hsv(P.base);
  return themeSection(th, harmonSky(th, k)).concat([{ role: "accent", rgb: rgbOf((h + 150) % 360, 0.75, 1), w: 0.03 }]);
}
// a level's palette plan: ONE theme family; section kinds differ by value and a small hue walk, not by a new theme
function levelPlan(th, kinds) { const n = {}; return kinds.map(kind => { const k = n[kind] = (n[kind] ?? -1) + 1; return harmonSection(th, { calm: 0, break: 1, drop: 2 }[kind] ?? k); }); }
// ---- the orchestrator's palette (Evgeni 2026-11-29: "color should be decisions ... by the orchestrator providing a palette
// or whatever, and maybe for the section to do whatever it needs with that subset") ----
// recolour(pal, hue, spread): a theme's block palette moved into the level's family -- every role keeps its saturation and
// value and its hue offset from the palette's base, clamped to +-spread (so a theme's own two-tone stays, inside the family)
function recolour(pal, hue, spread = 22) {
  const P = typeof pal === "string" ? require("./blockdesigns.js").PAL[pal] : pal, [h0] = hsv(P.base), out = {};
  for (const [k, v] of Object.entries(P)) { if (!Array.isArray(v) || v.length < 3) { out[k] = v; continue; }
    const [h, s, val] = hsv(v); if (s < 0.12) { out[k] = v.slice(); continue; }   // greys and whites stay as they are
    let off = ((h - h0 + 540) % 360) - 180; off = Math.max(-spread, Math.min(spread, off)); out[k] = rgbOf((hue + off + 360) % 360, s, val); }
  return out;
}
// levelPalette({hue, accent, kinds, walk}) -> the level's palette: one base hue, one accent (split complement by default),
// and per section its SUBSET {hue, sky, ground, accent}: a small hue walk and a value step by section kind, the drop
// brightest. Sections dress themselves with it (sectionTheme) and keep their own designs.
const KIND_STEP = { calm: [0, 0.32], groove: [8, 0.34], build: [-10, 0.36], entry: [-6, 0.3], break: [-16, 0.26], drop: [14, 0.42], ride: [6, 0.36], outro: [0, 0.28] };
function levelPalette(o = {}) {
  const hue = ((o.hue ?? 15) + 360) % 360, walk = o.walk ?? 1; let accent = o.accent != null ? o.accent : (hue + 150) % 360;
  // no muddy pair between the level's hue and its accent (the "mud" rule): the accent steps on round the wheel
  if (o.accent == null) for (let k = 0; k < 6 && [0.36, 0.6, 0.9].some(v => mud(rgbOf(hue, 0.55, v), rgbOf(accent, 0.75, 1))); k++) accent = (accent + 30) % 360;
  // one sky per section KIND (structdeco has 5 backdrop palette slots, 3 block palettes: the blocks take the level hue, per look)
  // o.hues: one hue per section, given by the brief (a journey through colours, e.g. a rainbow: GDLM rainbow road,
  // 2026-12-11); the kind's value step is kept, the walk is not used
  const sections = (o.kinds || []).map((kind, i) => { const [dhh, v] = KIND_STEP[kind] || [0, 0.32];
    const h = o.hues && o.hues[i] != null ? (o.hues[i] + 360) % 360 : (hue + walk * dhh + 360) % 360;
    return { kind, hue: Math.round(h), sky: { bg: rgbOf(h, 0.55, v), ground: rgbOf(h, 0.6, v * 0.36) }, accent: rgbOf(accent, 0.75, 1) }; });
  return { hue: Math.round(hue), accent: Math.round(accent), sections };
}
// a section's theme entry inside its subset: the theme's design, 3D, spikes, holders kept; its block palette recoloured into
// the level's hue (palHue; one palette per look) and its sky = the subset's sky (structdeco's backdrops.fit still lifts it)
function sectionTheme(theme, sub, palHue = sub.hue) {
  const T = require("./designthemes.js").resolve(theme);
  return { theme: T.name !== "custom" ? T.name : undefined, ...(typeof theme === "object" ? theme : {}), pal: recolour(T.pal, palHue), skies: [sub.sky], sky: 0 };
}
// a built level's section palettes, read from the level itself (any level, ours or rated): sections cut at the sky's colour
// triggers (channel 1000), sky / ground / block / deco colours from the header and the colour triggers before each cut
function fromLevel(L) {
  const head = {}, m = /(?:^|,)kS38,([^,]*)/.exec(L.header || "");
  if (m) for (const c of m[1].split("|")) { const a = c.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = +a[i + 1]; if (f[6] != null) head[f[6]] = [f[1] || 0, f[2] || 0, f[3] || 0]; }
  const O = require("../lib/objects.js"), trig = L.objects.filter(o => o.id === 899 && o.props && o.props[23] != null).sort((a, b) => a.x - b.x);
  const colAt = (ch, x) => { let c = head[ch]; for (const t of trig) { if (t.x > x) break; if (+t.props[23] === ch) c = [+t.props[7] || 0, +t.props[8] || 0, +t.props[9] || 0]; } return c; };
  const end = Math.max(...L.objects.map(o => o.x)), cuts = [0];
  for (const t of trig) if (+t.props[23] === 1000 && t.x - cuts[cuts.length - 1] > 600 && t.x < end - 300) cuts.push(t.x);
  return cuts.map((x0, i) => { const x1 = cuts[i + 1] ?? end + 1, at = Math.min(x1 - 1, x0 + 90), tally = (kind, w) => {
      const n = {}; let tot = 0; for (const o of L.objects) { if (o.x < x0 || o.x >= x1) continue; const k = (O.objInfo(o.id) || {}).kind;
        if (kind === "solid" ? !(k === "solid" || k === "slope") : !(k === "decoration" || k === "deco")) continue;
        const ch = o.props && o.props[21] != null && o.props[21] !== "" ? +o.props[21] : (kind === "solid" ? 1004 : 1); n[ch] = (n[ch] || 0) + 1; tot++; }
      return Object.entries(n).map(([ch, c]) => ({ role: kind === "solid" ? "block" : "deco", rgb: colAt(+ch, at) || [255, 255, 255], w: w * c / (tot || 1) })).filter(x => x.w >= 0.01); };
    const sec = [{ role: "bg", rgb: colAt(1000, at) || [40, 125, 255], w: 0.45 }, { role: "ground", rgb: colAt(1001, at) || [0, 102, 255], w: 0.08 }, ...tally("solid", 0.33), ...tally("deco", 0.14)];
    return { x0, x1, sec }; });
}
// the judge's colour line for a built level: issues per section + the level's families
function judgeLevel(L) {
  const S = fromLevel(L), per = S.map(s => ({ x0: s.x0, ...check(s.sec) })), lv = checkLevel(S.map(s => s.sec));
  return { sections: per.length, bad: per.filter(p => p.issues.length).length, first: per.find(p => p.issues.length), level: lv };
}
module.exports = { hsv, rgbOf, dh, families, mud, scheme, check, checkLevel, themeSection, harmonSky, harmonSection, levelPlan, recolour, levelPalette, sectionTheme, fromLevel, judgeLevel };
if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0] || "themes", T = require("./designthemes.js");
  const show = (name, sec) => { const r = check(sec); console.log(`${name.padEnd(22)} base ${String(r.base).padStart(3)}  families ${r.families.map(f => `${f.h}:${Math.round(f.share * 100)}%`).join(" ")}`); for (const i of r.issues) console.log(`   - ${i.rule}: ${i.say}`); return r; };
  if (cmd === "themes") for (const k of Object.keys(T.THEMES)) { const th = T.resolve(k); th.skies.forEach((s, i) => show(`${k} sky ${i}`, themeSection(th, s))); }
  if (cmd === "level") {
    const brief = a[1] && a[1] !== "default" ? JSON.parse(fs.readFileSync(a[1], "utf8")) : {};
    const looks = brief.looks || { calm: "void", drop: "hellgate", break: "frost" }, order = (brief.kinds || ["calm", "drop", "break", "calm", "drop", "calm", "break", "drop"]), n = {};
    const secs = order.map(kind => { const th = T.resolve(looks[kind] || looks.calm), k = n[kind] = (n[kind] ?? -1) + 1; return themeSection(th, th.skies[k % 3]); });
    const r = checkLevel(secs); console.log("today, section base hues:", r.bases.join(" -> ")); for (const i of r.issues) console.log("  - " + i.say);
    const h = checkLevel(levelPlan(T.resolve(looks.drop || "hellgate"), order)); console.log("harmonised plan:", h.bases.join(" -> ")); for (const i of h.issues) console.log("  - " + i.say);
  }
  if (cmd === "built") {   // node tools/palettecheck.js built <level.gdlvl>: the judge's colour check on a finished level
    const L = require("./io.js").readGdlvl(a[1]).level, j = judgeLevel(L);
    for (const s of fromLevel(L)) show("x " + Math.round(s.x0 / 30), s.sec);
    console.log(`${j.bad} of ${j.sections} sections break a colour rule; level hues ${j.level.bases.join(" -> ")}`); for (const i of j.level.issues) console.log("  - " + i.say);
  }
}
