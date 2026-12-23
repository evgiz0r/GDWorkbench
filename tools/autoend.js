// node tools/autoend.js <spec.json> --route r.json --bpm B [--t0 0] [--hits 547,549,...] [--until s] [--tries 4000] [--write] [--pic f.png]
//   -> the last seconds of a level play THEMSELVES, on the beat (Evgeni 2026-12-23 on the full Hellgate: "I don't like that last
//      no play. I would either put out auto, some kind of auto in the end that matches the beat"; "we end when the structure is cut
//      off, and it looks weird"). From the landing after the last press the flat run-out goes; instead the player is thrown on by
//      pads (yellow, pink, red up; blue to the roof and back), every pad hit ON a half beat, the next floor put where the real
//      physics brings it down on the beat after. The road then runs to `--until` and on past the level's last frame, so
//      nothing ends in view: what stands past the end is stored earlier in the file and moved into place at load (GD ends a level
//      35 units after its furthest object).
//   plan(L, o) -> {rows, spots: [{t, kind, x, y}], err (ms, worst pad off its beat), endX}: a random search over chains, scored on
//   beat error, height used, how many kinds. Library: plan, write.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"); const { GD } = require("./io.js"), HP = require("./handpolish.js"), SW = require("./swapsection.js");
const TPS = 240, B = 30, ID = { yellow: 35, pink: 140, red: 1332, blue: 67 }, NAME = { yellow: "yellow pad", pink: "pink pad", red: "red pad", blue: "blue pad" };
const rngOf = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

// fly on from state s (a clone) in world w until `n` ticks are gone; returns the path
const copy = s => { const c = { ...s }; c.used = s.used.slice(); return c; };
function fly(w, s0, n) { const s = copy(s0), out = []; for (let i = 0; i < n && !s.dead; i++) { GD.step(w, s, { press: false, held: false }); out.push(copy(s)); } return out; }

function plan(L, o = {}) {
  const { run, header } = L, P = HP.pressesOf(L.ev), last = P[P.length - 1], hb = 60 / o.bpm / 2, t0 = o.t0 || 0, beat = k => t0 + k * hb;
  // the landing after the last press, on flat ground
  let i0 = last.b; while (i0 < run.path.length && run.path[i0].grounded) i0++; while (i0 < run.path.length && !run.path[i0].grounded) i0++;
  if (i0 >= run.path.length) throw new Error("the last press never lands");
  const S0 = copy(run.path[i0]), dx = run.path[i0 + 1].x - S0.x, cut = Math.floor(S0.x / B) + 1, floor0 = Math.round((S0.y - 15) / B), LO = o.lo ?? 1, HI = o.hi ?? 11;
  S0.used = []; const near = [];   // the world here: only what the plan itself puts
  const worldOf = objs => GD.makeWorld(objs, header), blk = (c, r) => ({ id: 1, x: c * B + 15, y: r * B + 15 });
  const kMin = Math.ceil((i0 / TPS + 0.1 - t0) / hb), kEnd = Math.floor((o.until - 0.9 - t0) / hb), hits = o.hits;
  const R = rngOf(o.seed || 1), KINDS = o.kinds || ["yellow", "yellow", "pink", "red", "blue", "blue"]; let best = null; const memo = new Map();
  const xAt = t => S0.x + (t * TPS - i0) * dx;
  // one throw: from standing on `row` (grav g) at x with a pad there -> where the player is after n half beats
  const throwOf = (kind, g, n) => { const key = kind + g + n; if (memo.has(key)) return memo.get(key);
    // a level strip: floor under the player at row 40 (grav up: a roof over it), the pad under its centre
    const s = copy(S0); s.x = 3000 + 15; s.y = g > 0 ? 41 * B + 15 : 39 * B + 15; s.grav = g; s.vy = 0; s.grounded = true; const c0 = 100, objs = []; for (let c = c0 - 6; c <= c0 + 1; c++) objs.push(blk(c, 40));
    objs.push({ id: ID[kind], x: 3000 + 15 + 8, y: g > 0 ? 41 * B + 2 : 40 * B - 2, flipY: g < 0 });
    const p = fly(worldOf(objs.concat([{ id: 1764, x: 9000, y: 3000 }])), s, Math.round(n * hb * TPS) + 30), th = p.findIndex(q => !q.grounded || q.grav !== g); const out = th < 0 ? null : { d: p.slice(th).map(q => q.y - s.y), g2: p[Math.min(p.length - 1, th + 3)].grav }; memo.set(key, out); return out; };
  for (let it = 0; it < (o.tries || 30000); it++) {
    let k = kMin + Math.floor(R() * 2), row = floor0, g = 1; const seq = []; let bad = 0;
    while (k < kEnd) { const kind = KINDS[Math.floor(R() * KINDS.length)], n = kind === "blue" ? 1 + Math.floor(R() * 2) : 2 + Math.floor(R() * 3), k2 = k + n; if (k2 > kEnd) break; const T = throwOf(kind, g, n); if (!T) { bad = 1; break; }
      const g2 = T.g2, dt = Math.round(n * hb * TPS), y0 = g > 0 ? row * B + 15 : row * B - 15;   // row = the row of the floor's top edge (roof: its under edge)
      // the landing edge: the player's edge on side g2 at the end of the throw, rounded to a row; the tick it crosses it
      const e = T.d.map(d => y0 + d - g2 * 15), want = e[Math.min(dt, e.length - 1)], r2 = Math.round(want / B); let j = -1; for (let q = 12; q < e.length; q++) if (g2 > 0 ? e[q] <= r2 * B && e[q - 1] > r2 * B : e[q] >= r2 * B && e[q - 1] < r2 * B) { j = q; break; }
      if (j < 0 || r2 < LO || r2 > HI || (g2 < 0 && r2 < LO + 3)) { bad = 1; break; }
      const top = Math.max(...T.d.map((d, q) => q <= j ? y0 + d : -1e9)), low = Math.min(...T.d.map((d, q) => q <= j ? y0 + d : 1e9)); if (top > (HI + 1.5) * B || low < 20) { bad = 1; break; }
      seq.push({ k, n, kind, g, row, k2, r2, g2, late: (j - dt) / TPS, top, low }); row = r2; g = g2; k = k2; }
    if (bad || seq.length < 3) continue; if (g < 0) continue;
    const kinds = new Set(seq.map(q => q.kind + q.g)).size, err = Math.max(...seq.map(q => Math.abs(q.late))), onHit = hits ? hits.filter(h => seq.some(q => q.k === h)).length : 0, rows = seq.map(q => q.r2), span = Math.max(...rows) - Math.min(...rows);
    let rep = 0; for (let i = 1; i < seq.length; i++) if (seq[i].kind === seq[i - 1].kind && seq[i].g === seq[i - 1].g) rep++;
    const score = kinds + (seq.some(q => q.kind === "blue") ? 2 : 0) + 4 * onHit + 0.25 * Math.min(6, span) + 0.3 * seq.length - 40 * Math.max(0, err - 0.012) - rep - (kEnd - k) * 0.4; if (!best || score > best.score) best = { score, seq, err, k, row };
  }
  if (!best) throw new Error("no chain lands on the beats");
  // the real thing: pads where the player is on each beat, floors under each landing
  const cEnd = Math.ceil(xAt(o.until) / B), rows = []; const objs = [], cells = new Set(), put = (c, r) => { const key = c + "," + r; if (cells.has(key) || r < 0) return; cells.add(key); rows.push(["block", c, r]); objs.push(blk(c, r)); };
  const slab = (a, b, row, g, th) => { for (let c = a; c <= b; c++) for (let q = 0; q < th; q++) put(c, g > 0 ? row - 1 - q : row + q); };
  const spots = []; let from = cut - 1;
  for (const [i, q] of best.seq.entries()) { const xp = xAt(beat(q.k)) + 27,   // (a pad fires as the player's front edge reaches it)
       cp = Math.floor(xp / B); slab(from, cp + 1, q.row, q.g, i ? 3 : q.row);
    spots.push({ t: beat(q.k), k: q.k, kind: q.kind, x: xp, g: q.g, row: q.row }); from = Math.floor(xAt(beat(q.k2) + q.late) / B) - 1; }
  slab(from, cEnd, best.row, 1, best.row);
  return { best, rows, objs, spots, cut, cEnd, i0, S0, dx, worldOf, beat, from };
}
// the plan put into the spec: the old run-out goes (every object past the last landing but triggers), floors, pads, spikes under the
// throws and a roof where there was one; checked by replaying the whole level -> the run
function put(L, r, o = {}) {
  const spec = L.spec, TRIG = e => typeof e[0] === "number" && [899, 901, 1006, 1007, 1049, 1268, 1346, 1347, 1520, 1616, 1913, 1914, 1916, 2015].includes(e[0]);
  const col = e => Array.isArray(e) && typeof e[1] === "number" ? e[1] : null, keep = spec.objects.filter(e => { const c = col(e); return c == null || c < r.cut || TRIG(e); });
  const roof = Math.max(12, ...r.rows.map(q => q[2] + 1)), rows = r.rows.slice(), has = new Set(rows.map(q => q[1] + "," + q[2]));
  for (const q of r.spots) { const c = Math.floor(q.x / B); rows.push([NAME[q.kind], c, q.g > 0 ? q.row : q.row - 1, { dx: +(q.x - c * B - 15).toFixed(2), dy: q.g > 0 ? -12 : 12, ...(q.g < 0 ? { rot: 180 } : {}) }]); }
  for (let c = r.cut; c <= r.cEnd; c++) { if (!has.has(c + ",0") && !has.has(c + ",1") && !has.has(c + ",2")) rows.push(["spike", c, 0]); for (let y = roof; y < roof + 1; y++) if (!has.has(c + "," + y)) rows.push(["block", c, y]); }
  const next = Object.assign({}, spec, { objects: keep.concat(rows) }), S = next.sectionsInfo && next.sectionsInfo[next.sectionsInfo.length - 1]; next.signature = Object.assign({}, next.signature === true ? {} : next.signature, { hold: +Math.max(0.8, r.signHold || 1.6).toFixed(2) });   // the sign after the last pad, not 2% of a long song
  next.autoEnd = { from: r.cut, to: r.cEnd, hits: r.spots.map(q => +q.t.toFixed(3)) };
  const f = path.join(__dirname, "..", "specs", "zz_autoend_" + process.pid + ".json"); fs.writeFileSync(f, JSON.stringify(next));
  try { const N = SW.load(f, o.route); return { spec: next, N }; } finally { fs.unlinkSync(f); }
}
module.exports = { plan, put, fly };
if (require.main === module) { const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const L = SW.load(a[0], arg("--route")), r = plan(L, { bpm: +arg("--bpm"), t0: +(arg("--t0") || 0), until: +arg("--until"), hits: arg("--hits") ? arg("--hits").split(",").map(Number) : null, tries: +(arg("--tries") || 30000), seed: +(arg("--seed") || 1) });
  console.log("from", (r.i0 / TPS).toFixed(2), "s; worst", (r.best.err * 1000).toFixed(0), "ms;", r.best.seq.map(q => `${r.beat(q.k).toFixed(2)} ${q.kind}${q.g < 0 ? "^" : ""} ${q.row}->${q.r2} (${q.n})`).join(", ")); 
  const q = put(L, r, { route: arg("--route") }), pa = q.N.run.path, at = t => pa[Math.min(pa.length - 1, Math.round(t * TPS))];
  console.log(q.N.run.done ? "clears" : "dies at " + (pa[pa.length - 1].x / B).toFixed(1), (pa.length / TPS).toFixed(2), "s; thrown at", r.spots.map(z => { const i = pa.findIndex((v, k) => k > (z.t - 0.15) * TPS && pa[k - 1].grounded && !v.grounded); return `${z.t.toFixed(2)} ${i < 0 ? "never" : ((i / TPS - z.t) * 1000).toFixed(0) + " ms"}`; }).join(", "));
  if (arg("--pic")) { const PP = require("./playpic.js"); PP.save(PP.picture([{ objs: q.N.objs, header: q.N.header, w: q.N.w, events: q.N.ev, a: r.cut - 30, b: r.cEnd + 6 }], 12), arg("--pic")); }
  if (a.includes("--write") && q.N.run.done) { fs.writeFileSync(a[0], JSON.stringify(q.spec)); console.log("in the spec"); } }
