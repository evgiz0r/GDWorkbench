// tools/conceptkit.js -- the shared kit of the concept proofs (tools/concepts/<name>.js, CONCEPTS.md): shapes, colours, timed triggers, a
// static camera led by hand and the writing of the level. require("./conceptkit.js").kit({ name, song, offset, path, header, ... }).
//   shapes   rect, disk, bar, grad, tri, poly, band(f, g, ...), ribbon(f, ...): GD's flat deco from hex colours (one channel per colour)
//   timing   at(t, ...triggers): fired at level time t. By x along the path while the player only runs right; with `clock: true` by spawn
//            triggers with a delay from one start (runs that turn round cross the same x twice, so x says nothing about the time there), or
//            with `fold: F` by x and the strip's own trigger channel (no groups spent: for a long folded level)
//   groups   mv, al, tog, rot, home(t, dx, dy): a group moved / faded / switched / turned / stored away and brought home by time t
//   camera   camera(t => ({x, y}), [[t, zoom], ...]): GD's static camera hopping to a hidden aim every STEP seconds, eased by its own slide
//   save     save(playObjects, events, out): the .gdlvl and its .planned.json; what plays stays hidden, only this kit's drawing shows
// The lessons it is built on are Canvas Run's (GALLERY.md): no piece wider than 150, big discs from squares, nothing fades at the sides.
"use strict";
const fs = require("fs"), path = require("path"), FX = require("./effects.js"), K = require("./scenekit.js"), SG = require("./signature.js"), T2 = require("./svg2gd.js"), EDGE = require("./gdedge.js"), { GD, writeGdlvl } = require("./io.js");
const TPS = 240, MAXW = 140, STEP = 0.25, CAM0 = 0.85, ROOT = path.join(__dirname, "..");
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { a = hex(a); b = hex(b); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
const rng = s => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

// any triangle -> two right triangles standing on its longest side
function rights([A, B, D]) {
  const L = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]); let a = A, b = B, d = D; const ab = L(a, b), bd = L(b, d), da = L(d, a);
  if (bd >= ab && bd >= da) [a, b, d] = [b, d, a]; else if (da >= ab && da >= bd) [a, b, d] = [d, a, b];
  if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0) [a, b] = [b, a];
  const l = L(a, b); if (l < 0.5) return [];
  const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, s = (d[0] - a[0]) * ux + (d[1] - a[1]) * uy, h = -(d[0] - a[0]) * uy + (d[1] - a[1]) * ux; if (h < 0.3) return [];
  const rot = -Math.atan2(uy, ux) * 57.2958, at = (u, v) => [a[0] + ux * u - uy * v, a[1] + uy * u + ux * v], r = [];
  if (s > 0.4) { const [x, y] = at(s / 2, h / 2); r.push({ x, y, w: s + 0.4, h: h + 0.4, rot, fx: false }); }
  if (l - s > 0.4) { const [x, y] = at((s + l) / 2, h / 2); r.push({ x, y, w: l - s + 0.4, h: h + 0.4, rot, fx: true }); }
  return r;
}

function kit(o) {
  const P = o.path, last = P[P.length - 1], out = [], trg = [], chans = new Map(), chDef = {}; let nextCh = o.ch0 || 60, nextG = o.group0 || 5001;
  const C = (h, q) => { q = q || {}; const rgb = hex(h).map(v => Math.min(255, Math.round(v / 3) * 3)), key = [rgb, !!q.blend, q.opacity ?? 1, q.own || ""].join("|"); if (!chans.has(key)) { const ch = nextCh++; if (ch >= 970) throw new Error("conceptkit: out of colour channels"); chans.set(key, ch); chDef[ch] = { rgb, blend: !!q.blend, opacity: q.opacity ?? 1 }; } return chans.get(key); };
  const group = () => { if (nextG > 9900) throw new Error("conceptkit: out of groups"); return nextG++; }, gl = g => g == null ? undefined : [].concat(g).filter(v => v != null);
  const put = q => { out.push(q); return q; };

  // ---- shapes: (…, colour, z layer, z order, groups, {opacity, blend})
  const rect = (x0, y0, x1, y1, col, z, zo, g, q) => { if (x1 - x0 < 0.2 || y1 - y0 < 0.2) return; const nx = Math.ceil((x1 - x0) / MAXW), ny = Math.ceil((y1 - y0) / MAXW), w = (x1 - x0) / nx, h = (y1 - y0) / ny, ch = C(col, q), lap = q && (q.opacity < 1 || q.blend || q.flat) ? 0 : 0.8;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) put(K.obj(211, x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, { ch, z, zo, sx: (w + (nx > 1 ? lap : 0)) / 30, sy: (h + (ny > 1 ? lap : 0)) / 30, groups: gl(g) })); };
  const bar = (xa, ya, xb, yb, w, col, z, zo, g, q) => { const l = Math.hypot(xb - xa, yb - ya), n = Math.max(1, Math.ceil(l / MAXW)), a = -Math.atan2(yb - ya, xb - xa) * 57.2958; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; put(K.obj(211, xa + (xb - xa) * k, ya + (yb - ya) * k, { ch: C(col, q), z, zo, sx: (l / n + (n > 1 ? 0.8 : 0)) / 30, sy: w / 30, rot: a, groups: gl(g) })); } };
  const disk = (x, y, w, h, col, z, zo, g, rot, q) => { if (!rot && !q && EDGE.blocky(w, h)) { const r = EDGE.round(w, h); for (const b of r.fill) rect(x + b[0], y + b[1], x + b[2], y + b[3], col, z, zo, g); for (const b of r.bars) bar(x + b[0], y + b[1], x + b[2], y + b[3], b[4], col, z, zo, g); return; }
    put(K.obj(1764, x, y, { ch: C(col, q), z, zo, sx: w / 8, sy: h / 8, rot, groups: gl(g) })); };
  const grad = (x0, x1, y, h, col, z, zo, g, op = 1, q = {}) => { const n = Math.ceil((x1 - x0) / MAXW), w = (x1 - x0) / n; for (let i = 0; i < n; i++) put(K.obj(1293, x0 + (i + 0.5) * w, y + h / 2, { ch: C(col, { ...q, opacity: op }), z, zo, sx: (w + 0.4) / 15, sy: Math.abs(h) / 30, flipY: h < 0, groups: gl(g) })); };
  const tri = (xa, xb, y, h, col, z, zo, g, lean = 0.5, q) => { const m = xa + (xb - xa) * lean, H = Math.abs(h); if (m - xa > 0.5) put(K.obj(693, (xa + m) / 2 + 0.15, y + h / 2, { ch: C(col, q), z, zo, sx: (m - xa + 0.3) / 30, sy: H / 30, flipY: h < 0, groups: gl(g) })); if (xb - m > 0.5) put(K.obj(693, (m + xb) / 2 - 0.15, y + h / 2, { ch: C(col, q), z, zo, sx: (xb - m + 0.3) / 30, sy: H / 30, flipX: true, flipY: h < 0, groups: gl(g) })); };
  const poly = (pts, col, z, zo, g, q) => { for (const t of T2.triangulate(pts)) for (const r of rights(t)) put(K.obj(693, r.x, r.y, { ch: C(col, q), z, zo, sx: r.w / 30, sy: r.h / 30, rot: r.rot, flipX: r.fx, groups: gl(g) })); };
  // between two lines f (lower) and h (upper) over x0..x1, in columns `step` wide
  const band = (f, h, x0, x1, step, col, z, zo, g, q) => { const n = Math.max(1, Math.ceil((x1 - x0) / step)), w = (x1 - x0) / n, ch = C(col, q), t = (x, y0, y1, fx, fy) => { if (y1 - y0 > 0.4) put(K.obj(693, x, (y0 + y1) / 2, { ch, z, zo, sx: (w + 0.5) / 30, sy: (y1 - y0 + 0.5) / 30, flipX: fx, flipY: fy, groups: gl(g) })); };
    for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w, fa = f(a), fb = f(b), ha = h(a), hb = h(b), lo = Math.max(fa, fb), hi = Math.min(ha, hb), x = a + w / 2; if (hi <= lo) continue; for (let y = lo; y < hi - 0.01; y += MAXW) { const y1 = Math.min(hi, y + MAXW); put(K.obj(211, x, (y + y1) / 2, { ch, z, zo, sx: (w + 0.6) / 30, sy: (y1 - y + 0.6) / 30, groups: gl(g) })); }
      t(x, Math.min(fa, fb), lo, fa < fb, true); t(x, hi, Math.max(ha, hb), ha > hb, false); } };
  const ribbon = (f, x0, x1, step, w, col, z, zo, g, q) => { const n = Math.max(1, Math.ceil((x1 - x0) / step)), d = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * d, b = a + d, ya = f(a), yb = f(b), l = Math.hypot(d, yb - ya); put(K.obj(211, (a + b) / 2, (ya + yb) / 2, { ch: C(col, q), z, zo, sx: (l + w * 0.35) / 30, sy: w / 30, rot: -Math.atan2(yb - ya, d) * 57.2958, groups: gl(g) })); } };

  // ---- time
  const xAt = t => { const i = Math.round(t * TPS); return i <= 0 ? P[0].x + i * (P[1].x - P[0].x) : i < P.length ? P[i].x : last.x + (i - P.length + 1) * (P[P.length - 1].x - P[P.length - 2].x); };
  const posAt = t => P[Math.max(0, Math.min(P.length - 1, Math.round(t * TPS)))];
  const clocks = new Map(), CX = P[0].x + 12, CT = P.findIndex(p => p.x >= CX) / TPS;
  // triggers made with any x; put here at level time t (t <= 0: before the start, so they act on load)
  // with `fold: F` (lib/foldplan.js) by x along the folded path, in the channel of the strip he is on (never in the first ticks after a turn)
  const onFold = (t, q) => { let i = Math.min(P.length - 1, Math.round(t * TPS)); while (i > 0 && i < P.length - 1 && P[i].part !== P[Math.max(0, i - 5)].part) i++; q.x = +(i === P.length - 1 ? xAt(t) : P[i].x).toFixed(2); if (P[i].part) q.props = { ...q.props, 170: String(o.fold.ch(P[i].part)) }; };
  const at = (t, ...ts) => { for (const q of ts.flat()) { if (t > 0 && o.fold) onFold(t, q); else if (t <= 0 || !o.clock) q.x = +(t <= 0 ? -20 + t : xAt(t)).toFixed(2); else { const k = Math.max(0, Math.round((t - CT) * TPS)); let c = clocks.get(k); if (!c) { c = group(); clocks.set(k, c); trg.push(K.trig(1268, CX, Object.assign({ 51: String(c) }, k ? { 63: (k / TPS).toFixed(4) } : {}))); }
    q.x = CX - 200; q.props = { ...q.props, 57: [q.props[57], c].filter(Boolean).join("."), 62: "1", 87: "1" }; } trg.push(q); } };
  const mv = (t, g, dx, dy, d, e = 0) => at(t, K.move(0, g, dx, dy, d, e)), al = (t, g, v, d = 0) => at(t, K.alpha(0, g, v, d)), tog = (t, g, on) => at(t, K.toggle(0, g, on)), rot = (t, g, deg, d, q) => at(t, K.rotate(0, g, deg, d, q));
  // the pieces drawn in `col` with own: `own` turn to colour `to`: a big sky changes this way, not by fading squares over each other (their
  // seams show as a grid in GD while the fade runs)
  const tint = (t, col, own, to, d = 0.5) => at(t, K.colour(0, C(col, { own }), hex(to), d));
  const home = (t, dx, dy, q = {}) => { const g = q.g || group(); mv(0, g, dx, dy, 0); mv(Math.max(0.05, t - (q.dur ?? 0.5)), g, -dx, -dy, q.dur ?? 0.5, q.ease ?? 15); return g; };
  const hidden = (g = group()) => { al(0, g, 0, 0); return g; };

  // ---- camera: where(t) -> centre of the view, zooms [[t, zoom, seconds, ease], ...] (the first = the start)
  const cams = []; let zooms = [[0, 0.8]];
  const camera = (where, zs, q = {}) => { zooms = zs; const S = q.step || STEP, M = hidden(), T1 = (P.length - 1) / TPS; at(0, FX.T.zoom(0, zs[0][1], 0)); at(CAM0 - 0.05, FX.T.zoom(0, zs[0][1], 0)); for (const [t, z, d = 0.6, e = 1] of zs.slice(1)) at(t, FX.T.zoomE(0, z, d, e));
    const cuts = [...(q.cuts || [])].sort((a, b) => a - b), hop = (t, S, w) => { const p = { ...where(w) }, g = group(); if (!o.clock) p.x = Math.min(p.x, last.x - 8); cams.push([t, S, p.x, p.y]); put(K.obj(211, p.x, p.y, { groups: [M, g], props: { 135: "1" } })); at(t, K.trig(1914, 0, { 71: String(g), 10: String(+S.toFixed(3)), 30: "0", 85: "2" })); };
    // q.cuts: moments the view jumps instead of sliding (he is put somewhere else)
    for (let t = CAM0; t < T1 - 0.05;) { const c = cuts.find(c => c > t + 1e-6), e = c && c < t + S + 0.05 ? c : t + S; hop(t, e - t, Math.min(T1, e === c ? c - 0.01 : e)); t = e; if (e === c && t < T1 - 0.05) { hop(t, 0, t + 0.02); t += 0.02; } } };

  // ---- the level: play objects hidden (unless marked show), a cover over the first moment, the quiet UI
  const header = extra => { const bg = o.bg || "#0b0b12", h = {}; for (const [ch, d] of Object.entries(chDef)) h[ch] = d; for (const c of [1000, 1001, 1009, 1002, 1013, 1014]) h[c] = { rgb: hex(bg) }; Object.assign(h, extra); return SG.header(K.channels(o.header, h), {}); };
  const save = (play, events, file, q = {}) => {
    for (const p of play) if (!p.show && !["211"].includes(String(p.id))) p.props = { ...p.props, 135: "1" };
    for (const p of play) delete p.show;
    const cov = q.cover === false ? [] : require("./startfade.js").cover(out, P, { group: group(), until: 0.9, fade: 0.3 });
    at(0, FX.T.hideGameUI(0)); trg.push(K.trig(1819, -11, {}));
    let all = [...out, ...cov, ...trg];
    if (q.end !== false && (!o.clock || q.tuck)) { const xStop = last.x - 6, late = group(), D = Math.ceil(last.x / 100) * 100 + 600, DECO = new Set([211, 693, 1764, 1293, 914]); all = all.filter(p => { if (p.x <= xStop) return true; if (!DECO.has(p.id)) return false; p.x = +(p.x - D).toFixed(2); p.props[57] = [p.props[57], late].filter(Boolean).join("."); return true; }); all.push(K.move(-13, late, D, 0, 0, 0));
      // GD's end lies 35 past the last object, so no block can stand there: the last hidden blocks he runs on reach 4 more blocks each way instead
      const base = play.filter(p => +p.id === 1 && !p.props[57]), far = Math.max(...base.map(p => p.x)); for (const p of base) if (p.x > far - 2) p.props[128] = "9"; }
    const objects = EDGE.still(play.concat(all)), rec = GD.newRecord(o.name, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", o.song);
    let hd = header(q.channels); if (o.offset) hd = /(^|,)kA13,/.test(hd) ? hd.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + o.offset) : hd + ",kA13," + o.offset;
    const f = path.resolve(ROOT, file); writeGdlvl(f, rec, { header: hd, objects }); fs.writeFileSync(f.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events })); console.log("wrote", path.relative(ROOT, f), objects.length, "objects,", chans.size, "colours"); return { file: f, objects, header: hd };
  };
  return { out, trg, C, group, put, rect, bar, disk, grad, tri, poly, band, ribbon, at, mv, al, tog, rot, tint, home, hidden, camera, save, xAt, posAt, header, cams, K, FX };
}
// the song's beat 0 of a level that starts `lead` seconds before beat `b` of a measured song: { offset, period, t0 }
function songAt(id, b, lead = 0.3) { const n = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge/song_notes/custom_" + id + ".json"))); return { song: id, offset: +(n.t0 + b * n.period - lead).toFixed(4), period: n.period, t0: lead }; }
module.exports = { kit, songAt, mix, hex, rng, smooth, TPS };
