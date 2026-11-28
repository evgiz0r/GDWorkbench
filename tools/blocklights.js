// node tools/blocklights.js <level.gdlvl> --spec specs/<x>.json [--apply [--out f]]   -- which block light each section gets;
//   --apply writes them into a finished level (old ones replaced, nothing else touched: no rebuild, no re-solve)
//
// BLOCK LIGHTS: a calm light effect on the play blocks over the whole level, changing by section (Evgeni 2026-11-28:
// "i want some kind of effect on the blocks on the whole level. changing per sections or sometimes less. maybe gradiant in
// change" -- "not too junky for this one, usually fitting the style" -- "(no pong)").
// Part of the structure deco pass (tools/structdeco.js, spec "structures": {"lights": true | false | {...}}, on by default).
// Only colour triggers (899) on the section palette's LIGHT roles (line, glow, inner, core, hi): the base / deep / shadow
// bodies never change, so the blocks read the same; no pulse triggers, no flashes, nothing moves.
// The styles (each fades back to the palette's own colours, so a change of style is always a gradient):
//   still     nothing (only when a spec asks for it: Evgeni wants light on the whole level)
//   breathe   the glow and the inner light swell over a bar and settle over the next (2-bar breath)
//   bar       the rims warm up on each bar's first beat and settle over most of the bar (a soft heartbeat, not a flash)
//   drift     the glow and rims slide to a neighbouring hue over half the section and back (a slow gradient)
//   rise      the glow brightens bar by bar through the section and settles at its end (for builds into a drop)
// Picked by the section's kind (sectionsInfo kind: break / drop / groove / build / entry); about one section in three keeps
// the style before it ("sometimes less"), and a level never changes style every section. Each section starts with a
// one-bar fade to its palette, so neighbours blend.
//   lights(o) -> colour triggers; o = {secs: [{x0, x1, kind, C (role -> channel), defs, pal}], xOfT, tOfX, bpm, t0, seed,
//                amount (0..1, default 0.3: how far a light moves toward its target), styles (force: ["breathe", ...])}
"use strict";
const K = require("./scenekit.js");
const LIGHT = ["line", "glow", "inner", "core", "hi"];
const STYLES = ["still", "breathe", "bar", "drift", "rise"];
const BY_KIND = { break: ["breathe", "drift"], calm: ["breathe", "drift"], entry: ["drift", "breathe"], groove: ["drift", "bar", "breathe"],
  drop: ["bar", "rise"], build: ["rise", "bar"], ride: ["bar", "drift"], outro: ["breathe"] };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
// a neighbouring hue: the colour turned ~25 degrees on the colour wheel, same lightness (warm stays warm)
function turn(rgb, deg) {
  const [r, g, b] = rgb.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return rgb.slice();
  const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = ((h * 60 + deg) % 360 + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [R, G, B].map(v => Math.max(0, Math.min(255, Math.round((v + m) * 255))));
}
const brighter = (rgb, k) => mix(rgb, [255, 255, 235], k);
const rnd = seed => () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) / 16777216; };

// the plan: a style per section
function plan(secs, o = {}) {
  const R = rnd(o.seed || 7), out = [];
  secs.forEach((s, i) => {
    if (o.styles && o.styles[i]) return out.push(o.styles[i]);
    const want = BY_KIND[s.kind] || ["breathe", "drift"], prev = out[i - 1];
    if (prev && want.includes(prev) && out[i - 2] !== prev && R() < 0.35) return out.push(prev);   // sometimes less: the same light runs on
    const pick = want.filter(w => w !== prev); out.push(pick[Math.floor(R() * pick.length)] || want[0]);
  });
  return out;
}

function lights(o) {
  const secs = o.secs || [], amount = o.amount ?? 0.3, bar = 4 * 60 / (o.bpm || 120), t0 = o.t0 || 0, out = [];
  const styles = plan(secs, o);
  // one colour trigger, keeping the channel's own opacity and blending (a colour trigger sets both)
  const col = (s, role, t, rgb, fade) => { const ch = s.C[role], d = s.defs[ch] || {}; if (ch == null) return;
    const g = K.colour(o.xOfT(t), ch, rgb, fade, d.opacity ?? 1); if (d.blend) g.props[17] = "1"; g.props[57] = "992"; out.push(g); };   // group 992: block lights (replaceable)
  const roles = s => LIGHT.filter(r => s.C[r] != null && s.pal[r]);
  secs.forEach((s, i) => {
    const a = o.tOfX(s.x0), z = o.tOfX(s.x1), st = styles[i];
    // the section's start: every light fades to the palette in a bar (the gradient from the section before)
    if (i > 0) for (const r of roles(s)) col(s, r, a, s.pal[r], bar);
    const bars = []; for (let b = Math.ceil((a + bar - t0) / bar); t0 + b * bar < z - bar * 0.5; b++) bars.push(t0 + b * bar);
    if (st === "breathe") bars.forEach((t, k) => { if (k % 2) return; for (const r of ["glow", "inner", "core"]) if (s.C[r] != null && s.pal[r]) {
      col(s, r, t, brighter(s.pal[r], amount), bar * 0.9); col(s, r, t + bar, s.pal[r], bar * 0.95); } });
    if (st === "bar") bars.forEach(t => { for (const r of ["line", "glow"]) if (s.C[r] != null && s.pal[r]) {
      col(s, r, t, brighter(s.pal[r], amount * 0.8), 0.08); col(s, r, t + 0.1, s.pal[r], bar * 0.7); } });
    if (st === "drift" && z - a > 2 * bar) { const m = (a + z) / 2; for (const r of ["glow", "line", "inner"]) if (s.C[r] != null && s.pal[r]) {
      col(s, r, a + bar, turn(s.pal[r], -25 * amount / 0.3), m - a - bar); col(s, r, m, s.pal[r], z - m - 0.2); } }
    if (st === "rise" && bars.length) bars.forEach((t, k) => { const f = (k + 1) / bars.length;
      for (const r of ["glow", "core"]) if (s.C[r] != null && s.pal[r]) col(s, r, t, brighter(s.pal[r], amount * 1.3 * f), bar * 0.9); });
    if (st === "rise") for (const r of ["glow", "core"]) if (s.C[r] != null && s.pal[r]) col(s, r, z - 0.3, s.pal[r], 0.6);
  });
  lights.last = { styles, triggers: out.length };
  return out;
}
module.exports = { lights, plan, turn, STYLES, BY_KIND };

// the lights for a finished level, the way structdeco's pass makes them (its palettes in order from 912), and --apply
// writes them in: old block-light triggers (group 992) out, new ones in, nothing else touched (no re-solve)
function forLevel(level, spec, opts = {}) {
  const SDC = require("./structdeco.js"), B = require("./blockdesigns.js"), { GD } = require("./io.js"); Object.assign(GD, require("../lib/sync.js"));
  const o = SDC.normalise(spec.structures, spec), pals = new Map(), key = p => typeof p === "string" ? p : JSON.stringify(p), CH0 = [912, 922, 933];
  for (const s of o.secs) if (!pals.has(key(s.pal))) pals.set(key(s.pal), B.channels(typeof s.pal === "string" ? B.PAL[s.pal] : s.pal, CH0[pals.size]));
  const gameplay = level.objects.filter(q => !(q.props && String(q.props[57] || "").split(".").includes("992")));
  const tl = GD.SYNC.timeline(GD.makeWorld(gameplay, level.header)), info = spec.sectionsInfo || [], end = Math.max(...gameplay.map(b => b.x)) + 300;
  const secOf = x => { let k = 0; o.secs.forEach((s, i) => { if (x >= s.from * 30 - 1) k = i; }); return k; };
  const parts = info.length ? info.map((s, i) => ({ from: s.from, to: info[i + 1] ? info[i + 1].from : null, kind: s.kind || s.look })) : o.secs.map((s, i) => ({ from: s.from, to: o.secs[i + 1] ? o.secs[i + 1].from : null }));
  const secs = parts.map(p => { const s = o.secs[secOf(p.from * 30 + 1)], ch = pals.get(key(s.pal));
    return { x0: p.from * 30, x1: p.to != null ? p.to * 30 : end, kind: p.kind, C: ch.C, defs: ch.defs, pal: typeof s.pal === "string" ? B.PAL[s.pal] : s.pal }; });
  const g = spec.grid || {}, lo = typeof o.lights === "object" ? o.lights : {};
  return { keep: gameplay, objects: lights(Object.assign({ secs, bpm: g.bpm, t0: (g.t0 || 0) - (spec.offset || 0), xOfT: t => GD.SYNC.xOfT(tl, t), tOfX: x => GD.SYNC.tOfX(tl, x), seed: 7 }, lo, opts)) };
}
module.exports.forLevel = forLevel;

if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  if (a.includes("--apply") && opt("--spec")) {
    const { readGdlvl, writeGdlvl } = require("./io.js"), R = readGdlvl(a[0]), spec = JSON.parse(require("fs").readFileSync(opt("--spec"), "utf8"));
    const r = forLevel(R.level, spec); R.level.objects = r.keep.concat(r.objects); writeGdlvl(opt("--out") || a[0], R.rec, R.level);
    console.log(`${opt("--out") || a[0]}: block lights ${lights.last.styles.join(", ")} (${r.objects.length} colour triggers)`); process.exit(0);
  }
  if (!a[0] || !opt("--spec")) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  const spec = JSON.parse(require("fs").readFileSync(opt("--spec"), "utf8")), info = spec.sectionsInfo || [];
  const st = plan(info.map(s => ({ kind: s.kind })), Object.assign({ seed: 7 }, (spec.structures && spec.structures.lights) || {}));
  info.forEach((s, i) => console.log(`s${i} col ${s.from}-${s.to} ${s.kind || "?"} (${s.type || ""}): ${st[i]}`));
}
