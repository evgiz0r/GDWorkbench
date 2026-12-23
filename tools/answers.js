// tools/answers.js <level.gdlvl> --route <route.json> [--out f] [--ch 867] [--dry]   -- the level answers what the player does
// Small and exact, on any dressed level (Evgeni 2026-12-23: "some effects in the structures when we jump, or some effect behind us,
// or some small trail"; "much more subtle", "more detailed stuff, not such crude additions"):
//   landing   a thin light runs out along the surface from the feet to both sides, never past the structure's edge, and three thin
//             cracks of light run into the structure
//   orb       six thin uneven streaks leave the orb as it is hit
//   pad       three short streaks leave it the way it throws
//   dash      thin strokes along the coming dash light up 0.7 s ahead (where to go), and go out as the player passes
//   trail     one small soft particle trail in the part's own light (tools/fxkit.js streak): no light, no square
//   gate      at a mode portal thin streaks leave its rim as the player goes through
// Placed on the level's own route (its landings and hits are known), in a ring of shared groups: the pieces of the next eight answers
// are never on one screen, so a 4 minute level needs ~100 groups. Deco only, nothing touches the play (tests/answers.js).
// spec "answers": true | {trail: false, ...} or a "dress" level: make.js runs it after the look. Numbers: DECOART.md "The level answers".
"use strict";
const K = require("./scenekit.js"), FX = require("./effects.js"), KIT = require("./fxkit.js"), T = FX.T;
const TPS = 240;
// ids no object of the level uses, from the top range down: groups 1-9999, channels 1-999
function freeIds(objects) { const g = new Set(), c = new Set(); for (const q of objects) { const p = q.props; if (!p) continue; for (const k of [57, 51, 71, 52, 33, 373, 274, 401, 402]) if (p[k] != null) for (const v of String(p[k]).split(".")) g.add(+v); for (const k of [21, 22, 23]) if (p[k] != null) c.add(+p[k]); }
  const next = (set, a, b) => { let i = a; return () => { while (set.has(i) && i <= b) i++; if (i > b) throw new Error("answers: no free id left under " + b); set.add(i); return i++; }; };
  return { group: next(g, 3000, 9999), ch: next(c, 600, 849) }; }

function dress(level, events, o = {}) {
  const GD = o.GD || require("./io.js").GD, objs = level.objects, info = q => GD.objInfo(q.id), ids = freeIds(objs), out = [];
  const w0 = GD.makeWorld(objs, level.header), path = o.path || GD.run(GD.playWorld ? GD.playWorld(w0) : w0, events).path, N = path.length;
  const c = FX.context({ path, hue: 0, group0: 1, ch0: 1 }); c.group = ids.group;
  const xAt = t => path[Math.max(0, Math.min(N - 1, Math.round(t * TPS)))].x, chans = {}, chan = (rgb, x = {}) => { const k = ids.ch(); chans[k] = { rgb, blend: !!x.blend, opacity: x.opacity ?? 1 }; return k; };
  c.channel = chan; c.header = h => K.channels(h, chans);
  const LINE = o.ch || chan([255, 236, 205]), put = (id, x, y, p) => { const q = K.obj(id, x, y, p); q.props[64] = "1"; q.props[67] = "1"; out.push(q); return q; };
  const n = { landing: 0, orb: 0, pad: 0, gate: 0, dash: 0 }, start = path[0].x - 14;
  const R = K.rng(11), on = k => o[k] !== false;
  // which cells are solid, for how far a surface reaches
  const solid = new Set(); for (const q of objs) if (info(q).kind === "solid" && q.id !== 1755) solid.add(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30));
  const ring = (size, k) => { const slots = Array.from({ length: size }, () => ({ fade: c.group(), mv: Array.from({ length: k }, () => c.group()), at: -9 })); let i = 0;
    for (const s of slots) out.push(T.alpha(start, s.fade, 0, 0)); return t => { const s = slots[i++ % size]; if (t - s.at < 1.2) return null; s.at = t; return s; }; };
  // ---- landings
  if (on("landing")) { const take = ring(10, 5); let last = -1;
    for (let i = 2; i < N; i++) { const s = path[i], p = path[i - 1]; if (!s.grounded || p.grounded || !/^(cube|ball|robot|spider)$/.test(s.mode)) continue;
      if ((i - last) / TPS < 0.12) continue; const h = s.mini0 || s.mini ? 9 : 15, up = s.grav > 0 ? 1 : -1, y = s.y - up * h, r = Math.floor((y - up * 8) / 30), row = Math.round(y / 30) * 30; if (Math.abs(y - row) > 3) continue;   // on a slope: no
      const has = k => solid.has(k + "," + r) && !solid.has(k + "," + (r + up)); const c0 = Math.floor(s.x / 30); if (!has(c0)) continue;
      let a = c0, b = c0; while (has(a - 1) && c0 - a < 4) a--; while (has(b + 1) && b - c0 < 5) b++;
      const t = i / TPS, g = take(t); if (!g) continue; last = i; n.landing++;
      const L = a * 30 + 2, Rr = (b + 1) * 30 - 2, x = s.x, len = 34, dl = Math.max(0, Math.min(84, x - len - L)), dr = Math.max(0, Math.min(112, Rr - x - len));   // how far each line may run
      if (dl > 6) { put(211, x - len / 2, row - up * 1.6, { ch: LINE, z: "T2", zo: 2, sx: len / 30, sy: 0.075, groups: [g.fade, g.mv[0]] }); out.push(T.move(x, g.mv[0], -dl, 0, 0.32, 12), T.move(xAt(t + 0.6), g.mv[0], dl, 0, 0, 0)); }
      if (dr > 6) { put(211, x + len / 2, row - up * 1.6, { ch: LINE, z: "T2", zo: 2, sx: len / 30, sy: 0.075, groups: [g.fade, g.mv[1]] }); out.push(T.move(x, g.mv[1], dr, 0, 0.32, 12), T.move(xAt(t + 0.6), g.mv[1], -dr, 0, 0, 0)); }
      // three thin cracks of light run into the structure under the feet
      for (let k = 0; k < 3; k++) { const an = -up * (Math.PI / 2 - up * (k - 1) * 0.62 + (R() - 0.5) * 0.3), l = 13 + R() * 10, ca = Math.cos(an), sa = Math.sin(an), qx = x + (k - 1) * 13 + ca * (5 + l / 2), qy = row + sa * (5 + l / 2); if (qx < L || qx > Rr) continue;
        put(211, qx, qy, { ch: LINE, z: "T2", zo: 2, sx: l / 30, sy: 0.05, rot: -an * 180 / Math.PI, groups: [g.fade, g.mv[2 + k]] }); out.push(T.move(x, g.mv[2 + k], ca * 9, sa * 9, 0.3, 12), T.move(xAt(t + 0.6), g.mv[2 + k], -ca * 9, -sa * 9, 0, 0)); }
      out.push(T.alpha(x, g.fade, 0.85, 0.03), T.alpha(xAt(t + 0.08), g.fade, 0, 0.34)); } }
  // ---- orbs, pads
  const kinds = objs.filter(q => /^(orb|pad)$/.test(info(q).kind)).sort((a, b) => a.x - b.x), hitAt = new Map();
  { const seen = new Set(); for (let i = 1; i < N; i++) { const u = path[i].used; if (u === path[i - 1].used || !u) continue; for (const k of u) if (!seen.has(k)) { seen.add(k); hitAt.set(k, i / TPS); } } }
  const W = GD.makeWorld(objs, level.header), at = q => { let best = null; for (const [k, t] of hitAt) { const b = W.objects[k]; if (b && Math.abs((b.x ?? b.cx) - q.x) < 1 && Math.abs((b.y ?? b.cy) - q.y) < 1) best = t; } return best; };
  if (on("orb")) { const take = ring(6, 6); for (const q of kinds) { const pad = info(q).kind === "pad", t = at(q); if (t == null) continue; const g = take(t); if (!g) continue; const x = xAt(t), away = path[Math.min(N - 1, Math.round(t * TPS) + 8)], sg = Math.sign(away.y - path[Math.round(t * TPS)].y) || 1;
      const m = pad ? 3 : 6; for (let k = 0; k < m; k++) { const a = pad ? sg * (Math.PI / 2 + (k - 1) * 0.42) : k * Math.PI / 3 + 0.3 + (R() - 0.5) * 0.5, r0 = pad ? 10 : 20, l = (pad ? 12 : 9) + R() * 13, ca = Math.cos(a), sa = Math.sin(a);
        const x1 = q.x + ca * (r0 + l / 2), y1 = q.y + sa * (r0 + l / 2); put(211, x1, y1, { ch: LINE, z: "B1", zo: 8, sx: l / 30, sy: 0.055 + R() * 0.03, rot: -a * 180 / Math.PI, groups: [g.fade, g.mv[k]] });
        const d = 20 + R() * 16; out.push(T.move(x, g.mv[k], ca * d, sa * d, 0.34, 12), T.move(xAt(t + 0.6), g.mv[k], -ca * d, -sa * d, 0, 0)); }
      out.push(T.alpha(x, g.fade, 1, 0), T.alpha(xAt(t + 0.1), g.fade, 0, 0.26)); n[pad ? "pad" : "orb"]++; } }
  // ---- mode portals: thin streaks leave its rim, longest up and down, as the player goes through
  if (on("gate")) { const take = ring(4, 8), doors = objs.filter(q => info(q).kind === "portal" && info(q).mode); for (let i = 2; i < N; i++) { const s = path[i]; if (s.mode === path[i - 1].mode) continue; const t = i / TPS, g = take(t); if (!g) continue; n.gate++;
      let d = null; for (const q of doors) if (Math.abs(q.x - s.x) < 60 && Math.abs(q.y - s.y) < 90 && (!d || Math.abs(q.x - s.x) < Math.abs(d.x - s.x))) d = q; if (!d) d = s;
      for (let k = 0; k < 8; k++) { const an = (k + 0.5) * Math.PI / 4 + (R() - 0.5) * 0.3, ca = Math.cos(an), sa = Math.sin(an), l = 10 + R() * 10 + Math.abs(sa) * 8, qx = d.x + ca * (22 + l / 2), qy = d.y + sa * (46 + l / 2); if (solid.has(Math.floor(qx / 30) + "," + Math.floor(qy / 30))) continue;
        put(211, qx, qy, { ch: LINE, z: "B1", zo: 8, sx: l / 30, sy: 0.06 + R() * 0.03, rot: -an * 180 / Math.PI, groups: [g.fade, g.mv[k]] }); out.push(T.move(s.x, g.mv[k], ca * 30, sa * 30, 0.4, 12), T.move(xAt(t + 0.7), g.mv[k], -ca * 30, -sa * 30, 0, 0)); }
      out.push(T.alpha(s.x, g.fade, 1, 0), T.alpha(xAt(t + 0.12), g.fade, 0, 0.32)); } }
  // ---- where a dash goes
  if (on("dash")) for (let i = 1; i < N; i++) if (path[i].dashing && !path[i - 1].dashing) { let j = i; while (j < N && path[j].dashing) j++; n.dash++; out.push(...KIT.pathMarks(c, { t0: i / TPS + 0.08, t1: Math.min((N - 1) / TPS, j / TPS + 0.22), step: 0.075, ch: LINE })); i = j; }
  // ---- the trail, in each part's light
  if (on("trail")) { const parts = o.parts && o.parts.length ? o.parts : [{ t: 0.05, rgb: [255, 226, 190] }]; parts.forEach((p, k) => out.push(...KIT.streak(c, { t0: Math.max(0.05, p.t), t1: k + 1 < parts.length ? parts[k + 1].t : (N - 1) / TPS - 0.05, colour: p.rgb }))); }
  out.push(...c.prelude());
  return { objects: out, header: c.header(level.header), notes: [`${n.landing} landings, ${n.orb} orbs, ${n.pad} pads, ${n.gate} mode portals, ${n.dash} dashes answered: ${out.length} objects`] };
}
// make.js: spec "answers": true | {options} | false; on by default with "dress" (the forge's acts answer landings themselves,
// tools/actdeco.js "touch", in the act's own TOUCH light, which the streaks here then share)
function apply(level, events, spec) { const a = spec && spec.answers !== undefined ? spec.answers : !!(spec && spec.dress); if (!a) return [];
  const o = a === true ? {} : { ...a }, acts = spec.dress && spec.dress.acts; if (acts && acts.length) { const A = require("./actdeco.js"); o.landing = o.landing ?? false; o.ch = o.ch || A.AC.TOUCH;
    o.parts = o.parts || acts.map(q => ({ t: q.t || 0, rgb: ((A.LOOKS[q.look || (q.looks || [])[0]] || {}).LINE) || [255, 226, 190] })); }
  const r = dress(level, events, o); for (const q of r.objects) level.objects.push(q); level.header = r.header; return r.notes.map(n => "answers: " + n); }
module.exports = { dress, apply, freeIds };
if (require.main === module) { const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, io = require("./io.js"), fs = require("fs");
  if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n")[0]); process.exit(1); }
  const f = opt("--route") || a[0].replace(/\.gdlvl$/, ".route.json"), R = io.readGdlvl(a[0]), ev = JSON.parse(fs.readFileSync(f, "utf8")).events, r = dress(R.level, ev, { ch: opt("--ch") ? +opt("--ch") : null });
  for (const n of r.notes) console.log("   answers: " + n); if (a.includes("--dry")) process.exit(0);
  for (const q of r.objects) R.level.objects.push(q); R.level.header = r.header; const out = opt("--out") || a[0]; io.writeGdlvl(out, R.rec, R.level); console.log(`${out}: ${R.level.objects.length} objects`); }
