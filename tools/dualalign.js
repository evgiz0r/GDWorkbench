// node tools/dualalign.js <official:N | level.gdlvl> [--from B] [--to B] [--every 2] [--route events.json] [--svg out.svg] [--json]
//   -- how a saved route flies a dual stretch: per `every` blocks both players' y, gravity, mode and the mirror error
//   (alignErr, the solver's own measure in lib/physics.js: mirrored = (y1 - floor) vs (roof - y2) and vy1 = -vy2; same
//   gravity = y1 vs y2), how many ticks both sit on the band's floor / roof together (the "reset" that lines them up), and
//   how symmetric the stretch itself is (solids / hazards / slopes with a twin mirrored across the band's middle).
//   Evgeni (2026-12-13, Hexagon Force's dual ship at 2x, blocks 426-502, 81 s of a 134 s sweep): "are we doing the duals
//   properly, by aligning, or the solver finds some mega quirky same way flights?" --svg: blocks, hazards and both paths.
//   Default range: the first dual stretch of the route. The route: local/difficulty/<NN>.json for official levels, else
//   --route, else <level>.route.json / .planned.json beside it. Light (one replay, no heavy slot).
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js");
const args = process.argv.slice(2), opt = k => { const i = args.indexOf("--" + k); return i < 0 ? null : args[i + 1]; };
const src = args[0];
if (require.main === module && !src) { console.error("usage: node tools/dualalign.js <official:N | level.gdlvl> [--from B] [--to B] [--every 2] [--svg out.svg]"); process.exit(1); }

function load(src) {
  if (/^official:\d+$/.test(src)) {
    const n = +src.split(":")[1], lv = require("./shoot.js").levelOf(src), L = GD.parseLevel(lv.levelStr || lv);
    const f = path.join(__dirname, "..", "local", "difficulty", String(n).padStart(2, "0") + ".json");
    const r = opt("route") ? JSON.parse(fs.readFileSync(opt("route"), "utf8")) : JSON.parse(fs.readFileSync(fs.existsSync(f) ? f : f.replace(/\/0(\d)\.json$/, "/$1.json"), "utf8"));
    return { L, events: r.events || (r.solution && r.solution.events) || [] };
  }
  const io = require("./io.js"), lvl = io.readGdlvl ? io.readGdlvl(src) : null, L = GD.parseLevel(lvl ? lvl.levelStr : fs.readFileSync(src, "utf8"));
  const base = src.replace(/\.gdlvl$/, ""), cand = [opt("route"), base + ".route.json", base + ".planned.json"].filter(Boolean).find(f => fs.existsSync(f));
  const r = cand ? JSON.parse(fs.readFileSync(cand, "utf8")) : { events: [] };
  return { L, events: r.events || (r.solution && r.solution.events) || [] };
}

// the solver's alignErr (lib/physics.js, solveSweep), kept the same here
const alignErr = st => {
  const q = st.p2; if (!q) return 0;
  if (q.grav !== st.grav && isFinite(st.floorY) && isFinite(st.ceilY)) return Math.abs((st.y - st.floorY) - (st.ceilY - q.y)) + 8 * Math.abs(st.vy + q.vy);
  return Math.abs(st.y - q.y) + 8 * Math.abs(st.vy - q.vy);
};
const posErr = st => { const q = st.p2; if (!q) return 0; return q.grav !== st.grav && isFinite(st.floorY) ? Math.abs((st.y - st.floorY) - (st.ceilY - q.y)) : Math.abs(st.y - q.y); };

function analyse(src, o = {}) {
  const { L, events } = load(src), w = GD.makeWorld(L.objects, L.header), P = GD.run(w, events).path;
  const B = s => s.x / 30;
  let from = o.from, to = o.to;
  if (from == null) { const i = P.findIndex(s => s && s.p2); if (i < 0) throw new Error("no dual stretch on this route"); from = Math.floor(B(P[i])); if (to == null) { let j = i; while (j + 1 < P.length && P[j + 1].p2) j++; to = Math.ceil(B(P[j])); } }
  if (to == null) to = from + 80;
  const ticks = []; for (let i = 1; i < P.length; i++) { const s = P[i]; if (!s || B(s) < from || B(s) > to) continue; ticks.push({ i, s }); }
  const dual = ticks.filter(t => t.s.p2);
  const edge = (s, q) => !!(s.grounded && q && q.grounded);
  const rows = [], every = o.every || 2;
  for (let b = from; b < to; b += every) {
    const seg = dual.filter(t => B(t.s) >= b && B(t.s) < b + every); if (!seg.length) continue;
    const m = seg[seg.length >> 1].s, es = seg.map(t => posErr(t.s));
    rows.push({ block: b, p1: { y: +m.y.toFixed(1), grav: m.grav, mode: m.mode }, p2: { y: +m.p2.y.toFixed(1), grav: m.p2.grav, mode: m.p2.mode },
      band: [m.floorY, m.ceilY], err: +(es.reduce((a, c) => a + c, 0) / es.length).toFixed(1), errMax: +Math.max(...es).toFixed(1), bothEdge: seg.filter(t => edge(t.s, t.s.p2)).length });
  }
  const all = dual.map(t => posErr(t.s)).sort((a, b) => a - b), q = f => all.length ? +all[Math.min(all.length - 1, Math.floor(all.length * f))].toFixed(1) : null;
  // both on an edge together, counted as separate visits
  let visits = 0, on = false; for (const t of dual) { const e = edge(t.s, t.s.p2); if (e && !on) visits++; on = e; }
  const presses = events.filter(e => e.type === "press" && P[e.tick] && B(P[e.tick]) >= from && B(P[e.tick]) <= to).length;
  // the stretch's own symmetry about the band's middle
  let sym = null;
  const band = dual.length ? [dual[0].s.floorY, dual[0].s.ceilY] : null;
  if (band && isFinite(band[0]) && isFinite(band[1])) {
    const mid = (band[0] + band[1]) / 2, seen = new Set(), A = [];
    for (const [, l] of w.cols) for (const b of l) { if (seen.has(b)) continue; seen.add(b); if (!b.o || !/solid|hazard|slope/.test(b.kind)) continue; const x = b.o.x / 30; if (x < from || x > to || b.o.y < band[0] - 30 || b.o.y > band[1] + 30) continue; A.push(b); }
    const twin = A.filter(b => A.some(c => c.kind === b.kind && Math.abs(c.o.x - b.o.x) < 3 && Math.abs(c.o.y - (2 * mid - b.o.y)) < 3)).length;
    sym = { objects: A.length, mirrored: twin, share: A.length ? +(twin / A.length).toFixed(2) : null, mid, objs: A };
  }
  return { from, to, ticks: dual.length, presses, err: { median: q(0.5), p90: q(0.9), max: q(1) }, alignErrMedian: (() => { const a = dual.map(t => alignErr(t.s)).sort((x, y) => x - y); return a.length ? +a[a.length >> 1].toFixed(1) : null; })(), bothEdgeTicks: dual.filter(t => edge(t.s, t.s.p2)).length, bothEdgeVisits: visits, rows, sym, dual, band };
}

function svg(r) {
  const X = b => (b - r.from) * 12, y0 = r.band[0] - 30, y1 = r.band[1] + 30, H = (y1 - y0) / 30 * 12, Y = y => H - (y - y0) / 30 * 12;
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${X(r.to) + 20}" height="${H + 40}" font-family="sans-serif" font-size="10"><rect width="100%" height="100%" fill="#14161c"/>`];
  parts.push(`<line x1="0" x2="${X(r.to)}" y1="${Y(r.band[0])}" y2="${Y(r.band[0])}" stroke="#555"/><line x1="0" x2="${X(r.to)}" y1="${Y(r.band[1])}" y2="${Y(r.band[1])}" stroke="#555"/><line x1="0" x2="${X(r.to)}" y1="${Y(r.sym.mid)}" y2="${Y(r.sym.mid)}" stroke="#333" stroke-dasharray="4 4"/>`);
  for (const b of (r.sym ? r.sym.objs : [])) { const c = b.kind === "solid" ? "#5a6a8a" : b.kind === "slope" ? "#6a7a5a" : "#d04848", s = b.kind === "hazard" ? 6 : 12; parts.push(`<rect x="${(X(b.o.x / 30) - s / 2).toFixed(1)}" y="${(Y(b.o.y) - s / 2).toFixed(1)}" width="${s}" height="${s}" fill="${c}"/>`); }
  const line = (k, col) => `<polyline fill="none" stroke="${col}" stroke-width="1.5" points="${r.dual.filter((t, i) => i % 4 === 0).map(t => { const s = k ? t.s.p2 : t.s; return X(t.s.x / 30).toFixed(1) + "," + Y(s.y).toFixed(1); }).join(" ")}"/>`;
  parts.push(line(0, "#4fd1ff"), line(1, "#ffcf3f"));
  // the mirror of player 1 (where player 2 would be if they were aligned), faint
  parts.push(`<polyline fill="none" stroke="#4fd1ff" stroke-opacity="0.35" stroke-dasharray="3 3" points="${r.dual.filter((t, i) => i % 4 === 0).map(t => X(t.s.x / 30).toFixed(1) + "," + Y(t.s.p2 && t.s.p2.grav !== t.s.grav ? r.band[0] + r.band[1] - t.s.y : t.s.y).toFixed(1)).join(" ")}"/>`);
  for (let b = Math.ceil(r.from / 10) * 10; b <= r.to; b += 10) parts.push(`<text x="${X(b)}" y="${H + 14}" fill="#aaa">${b}</text>`);
  parts.push(`<text x="4" y="${H + 30}" fill="#ddd">blue: player 1, yellow: player 2, dashed blue: player 1 mirrored (an aligned player 2). mirror error median ${r.err.median}, p90 ${r.err.p90}, max ${r.err.max}; symmetric objects ${r.sym ? Math.round(r.sym.share * 100) : "?"}%</text></svg>`);
  return parts.join("\n");
}

if (require.main === module) {
  const r = analyse(src, { from: opt("from") != null ? +opt("from") : null, to: opt("to") != null ? +opt("to") : null, every: opt("every") ? +opt("every") : 2 });
  if (args.includes("--json")) { const { dual, sym, ...rest } = r; console.log(JSON.stringify({ ...rest, sym: sym && { objects: sym.objects, mirrored: sym.mirrored, share: sym.share } }, null, 1)); }
  else {
    console.log(`${src} blocks ${r.from}-${r.to}: ${r.ticks} dual ticks, ${r.presses} presses; mirror error (position) median ${r.err.median}, p90 ${r.err.p90}, max ${r.err.max}; alignErr median ${r.alignErrMedian}`);
    console.log(`both on the band floor / roof together: ${r.bothEdgeTicks} ticks in ${r.bothEdgeVisits} visits; the stretch is ${r.sym ? Math.round(r.sym.share * 100) + "% mirror-symmetric (" + r.sym.mirrored + " / " + r.sym.objects + ")" : "?"}`);
    console.log("block  p1 y (grav mode)       p2 y (grav mode)       err  max  both-edge ticks");
    for (const x of r.rows) console.log(String(x.block).padEnd(6), `${x.p1.y} (${x.p1.grav} ${x.p1.mode})`.padEnd(22), `${x.p2.y} (${x.p2.grav} ${x.p2.mode})`.padEnd(22), String(x.err).padStart(5), String(x.errMax).padStart(5), String(x.bothEdge).padStart(4));
  }
  if (opt("svg")) { fs.mkdirSync(path.dirname(opt("svg")), { recursive: true }); fs.writeFileSync(opt("svg"), svg(r)); console.log("picture:", opt("svg")); }
}
module.exports = { analyse, alignErr, svg };
