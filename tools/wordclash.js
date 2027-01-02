// node tools/wordclash.js <level.gdlvl ...> | all [--json] [--words]   -- words that lie on top of each other while he plays
//
// Evgeni 2027-01-02: "everything I say should be, as always, the judge finds stuff ... not just local fixes". Found by eye on a picture of a real GD run
// of Clean Slate (91 s): an old chat line slid through the word under the rating stars and neither could be read. signclear.js and loosetext.js only know
// GD's own text objects (914); this one also reads the drawn lettering of tools/glyphs.js back out of the finished level (the round dots at a letter's corners,
// matched to the font), so it works on any level, however the words were made.
//   CLASH  two words in view at once, one over the other by 12%+ of the smaller one for 0.2 s+, both shown, with nothing solid drawn between them.
//          A word's own rim or shadow (the same word at nearly the same place, a glitch copy too) is not one; nor are two words that swap in a short fade.
// Not read: turned words, the "square" style (no dots), words of one letter. --words lists what it read. check(file) -> {name, words, issues, hits};
// rules.js "word clash". Test: node tests/wordclash.js
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), SV = require("./sceneview.js"), GL = require("./glyphs.js"), { GD, ONE } = require("./io.js");
const SHARE = 0.12, HOLD = 0.2, STEP = 0.05, CHAR_W = 21, LINE_H = 30;
// each letter as the set of its corner dots on the 4 x 6 grid
// (C and O, N and Z have the same dots: the message may say one for the other; the more common letter is named)
const keyOf = pts => [...new Set(pts.map(p => p.join(",")))].sort().join(" "), FONT = new Map();
for (const [c, def] of Object.entries(GL.GLYPHS).sort((a, b) => (b[0] === "O") - (a[0] === "O"))) if (def) { const k = keyOf(def.split(/[; ]/).map(q => q.split(",").map(Number))); if (!FONT.has(k)) FONT.set(k, c); }
const STY = ["clean", "stencil", "block", "thin"].map(s => GL.STYLES[s]);

// the words of a level: [{text, idx: the pieces that bound it, box: its size when it is GD text, z: [layer, order], ch}]
function words(P) {
  const out = [], sets = new Map();
  for (const i of P.drawn) { const q = P.objs[i], p = q.props || {};
    if (q.id === 914) { const t = SV.textOf(q).replace(/\s+/g, " ").trim(), s = +(p[32] || 1), ls = SV.textOf(q).split("\n"); if (/[A-Za-z0-9]{2,}/.test(t)) out.push({ text: t, idx: [i], box: [Math.max(...ls.map(l => l.length)) * CHAR_W * s / 2, ls.length * LINE_H * s / 2], z: [SV.zOf(q), +(p[25] || 0)], ch: +(p[21] || 0) }); continue; }
    if (q.id !== 1764 || (q.rot || 0) % 360) continue; const [w, h] = SV.sizeOf(q); if (Math.abs(w - h) > 0.05) continue; const d = w / 15 * 8; if (d > 30) continue;
    const k = [SV.zOf(q), p[25] || 0, p[21] || 0, p[57] || "", d.toFixed(1)].join("|"); if (!sets.has(k)) sets.set(k, { d: 0, n: 0, ids: [] }); const S = sets.get(k); S.d += d; S.n++; S.ids.push(i); }
  for (const [k, S] of sets) { if (S.n < 4) continue; const d = S.d / S.n; let best = null;
    const sizes = []; for (const st of STY) if (d > 2.05) sizes.push([st, d / st.th]); else if (st.th < 0.2) for (let h = 6; h <= 2 / st.th + 0.01; h += 0.25) sizes.push([st, h]);   // (a stroke is never under 2 units: small print has one size of dot for many heights)
    for (const [st, h] of sizes) { const r = read(P.objs, S.ids, h, st); const n = r.reduce((a, w) => a + w.hit, 0); if (n && (!best || n > best.n)) best = { n, r }; }
    const [z, zo, ch] = k.split("|"); if (best) for (const w of best.r) out.push({ text: w.text, idx: w.idx, pad: d / 2, z: [+z, +zo], ch: +ch }); }
  return out;
}
// dots of one size, colour and group -> blocks of text of letter height h
function read(objs, ids, h, st) {
  const u = h / 6, A = ids.slice().sort((a, b) => objs[a].x - objs[b].x), up = new Map(A.map(i => [i, i])), top = i => { while (up.get(i) !== i) { up.set(i, up.get(up.get(i))); i = up.get(i); } return i; };
  for (let a = 0; a < A.length; a++) for (let b = a + 1; b < A.length && objs[A[b]].x - objs[A[a]].x < 1.75 * h; b++) if (Math.abs(objs[A[a]].y - objs[A[b]].y) < 1.7 * h) up.set(top(A[a]), top(A[b]));
  const by = new Map(); for (const i of A) { const t = top(i); if (!by.has(t)) by.set(t, []); by.get(t).push(i); }
  const out = []; for (const B of by.values()) { if (B.length < 4) continue; const rows = []; let left = B.slice();
    while (left.length) { const y = Math.max(...left.map(i => objs[i].y)), low = y - h - 1.2 * u; rows.push([y, left.filter(i => objs[i].y >= low)]); left = left.filter(i => objs[i].y < low); }   // the lines, from the top: every line has a dot at its letters' full height
    let text = [], hit = 0, all = 0;
    for (const [y1, R] of rows) { const x0 = Math.min(...R.map(i => objs[i].x)), y0 = y1 - h; let bst = null;
      for (let off = 0; off <= 2; off++) { const cells = new Map(); for (const i of R) { const gx = (objs[i].x - x0) / u + off, adv = st.adv * 6, c = Math.floor((gx + 0.5) / adv), px = gx - c * adv, py = (objs[i].y - y0) / u; if (!cells.has(c)) cells.set(c, []); cells.get(c).push([Math.round(px * 2) / 2 + 0, Math.round(py * 2) / 2 + 0]); }
        let s = "", n = 0, last = -1; for (const c of [...cells.keys()].sort((a, b) => a - b)) { const g = FONT.get(keyOf(cells.get(c))); if (last >= 0 && c > last + 1) s += " "; last = c; s += g || "?"; if (g) n++; }
        if (!bst || n > bst.n) bst = { s, n, all: cells.size }; }
      text.push(bst.s); hit += bst.n; all += bst.all; }
    if (hit < 2 || hit < 0.7 * all) continue;
    const ex = (f, s) => B.reduce((a, b) => s * f(objs[b]) > s * f(objs[a]) ? b : a); out.push({ text: text.join(" "), hit, idx: [ex(q => q.x, -1), ex(q => q.x, 1), ex(q => q.y, -1), ex(q => q.y, 1)] }); }
  return out;
}

function check(file, o = {}) {
  const P = SV.prepare(file, o), W = words(P), out = { name: P.R.name, file, words: W.length, list: W, issues: [], hits: [] }; if (W.length < 2) return out;
  const moves = W.map(w => (P.V.groups[w.idx[0]] || []).some(g => P.V.move[g] || P.V.rot[g])), x = W.map(w => P.objs[w.idx[0]].x), run = new Map(), done = new Map();
  for (let t = 0; t <= P.endT; t += STEP) { if (!ONE.inSec(t)) continue; const st = P.state(t), v = P.view(t, st), op = P.opacities(t), now = [];
    W.forEach((w, n) => { if (!moves[n] && (x[n] < v.x0 - 1200 || x[n] > v.x1 + 1200)) return; const a = P.alphaOf(w.idx[0], st) * (op[w.ch] ?? 1); if (a < 0.3) return;
      const q = w.idx.map(i => GD.VFX.pose(P.V, st, P.objs[i], i) || P.objs[i]), xs = q.map(p => p.x), ys = q.map(p => p.y), [hw, hh] = w.box || [w.pad, w.pad], b = { n, x0: Math.min(...xs) - hw, x1: Math.max(...xs) + hw, y0: Math.min(...ys) - hh, y1: Math.max(...ys) + hh };
      if (b.x1 > v.x0 && b.x0 < v.x1 && b.y1 > v.y0 && b.y0 < v.y1) now.push(b); });
    const on = new Set(); let list = null;
    for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) { const a = now[i], b = now[j], A = W[a.n], B = W[b.n], r = { x0: Math.max(a.x0, b.x0, v.x0), x1: Math.min(a.x1, b.x1, v.x1), y0: Math.max(a.y0, b.y0, v.y0), y1: Math.min(a.y1, b.y1, v.y1) }; if (r.x1 <= r.x0 || r.y1 <= r.y0) continue;
      const ar = q => (q.x1 - q.x0) * (q.y1 - q.y0), share = ar(r) / Math.min(ar(a), ar(b)); if (share < SHARE) continue;
      if (A.text === B.text && share > 0.7) continue;
      // a plate drawn between the two hides the lower one: no clash
      const lt = (p, q) => p[0] - q[0] || p[1] - q[1], [lo, hi] = lt(A.z, B.z) <= 0 ? [A.z, B.z] : [B.z, A.z]; list = list || P.inView(t, st, v);
      const mid = list.filter(e => { const p = e.q.props || {}, z = [e.z, +(p[25] || 0)]; return e.q.id !== 914 && e.a * (op[+(p[21] || 0)] ?? 1) > 0.8 && Math.max(e.w, e.h) > 12 && lt(z, lo) > 0 && lt(z, hi) < 0; }); let hid = 0;
      for (let p = 0; p < 15; p++) { const X = r.x0 + (r.x1 - r.x0) * (p % 5 + 0.5) / 5, Y = r.y0 + (r.y1 - r.y0) * (Math.floor(p / 5) + 0.5) / 3; if (mid.some(e => Math.abs(e.q.x - X) <= e.w && Math.abs(e.q.y - Y) <= e.h)) hid++; } if (hid >= 11) continue;
      const k = a.n + ":" + b.n; on.add(k); const h = run.get(k) || { t, share: 0 }; h.share = Math.max(h.share, share); h.to = t; run.set(k, h);
      if (t - h.t >= HOLD - 1e-9) done.set(k + "@" + h.t, { t: h.t, x: +(P.path[P.tick(h.t)].x / 30).toFixed(1), to: t, share: h.share, a: A.text, b: B.text }); if (t - h.t >= HOLD - 1e-9) done.get(k + "@" + h.t).share = h.share; }
    for (const k of run.keys()) if (!on.has(k)) run.delete(k); }
  out.hits = [...done.values()]; const cut = s => s.length > 26 ? s.slice(0, 24) + ".." : s;
  out.issues = out.hits.map(h => `CLASH: "${cut(h.a)}" and "${cut(h.b)}" lie over each other at ${h.t.toFixed(1)}-${h.to.toFixed(1)} s (${Math.round(h.share * 100)}% of the smaller)`);
  return out;
}
module.exports = { check, words };

if (require.main === module) {
  const a = process.argv.slice(2); let files = a.filter(x => !x.startsWith("--")), bad = 0; const json = a.includes("--json");
  if (files[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => path.join(__dirname, "..", "levels", f));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(`${path.basename(f)}: error ${e.message}`); continue; } if (json) { console.log(JSON.stringify(r)); continue; }
    if (r.issues.length) bad++; console.log(`${r.issues.length ? "!!" : "ok"} ${path.basename(f, ".gdlvl")}: ${r.words} word(s) read, ${r.issues.length} clash(es)`); for (const s of r.issues) console.log("   " + s);
    if (a.includes("--words")) console.log("   " + r.list.map(w => w.text).join(" | ")); }
  if (files.length > 1 && !json) console.log(`${bad} of ${files.length} level(s) with words over each other`); process.exitCode = bad ? 1 : 0;
}
