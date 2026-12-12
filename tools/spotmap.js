// node tools/spotmap.js <n | level.gdlvl> (--block B [--span 30] | --x0 <world x> --x1 <world x>) [--y0 Y --y1 Y] [--route local/difficulty/NN.json] [--out f.svg] [--title "..."]
//   --block B: the spot where the route has travelled B blocks (progress, turned gameplay too), --span blocks each side;
//   no --block / --x0: where the route ends. Also: require("./spotmap.js").render(n, {block, span, title}) -> {svg, ...},
//   serve.js GET /spot?level=22&block=1249 (the picture in the browser), and difficulty_solve.js writes one per stop
//   to local/shots/stuck/<NN>_b<block>.svg.
//   A light picture of one spot of a level: solids, hazards, orbs / pads, portals (labelled) and the saved route's path in WORLD
//   coordinates (turned gameplay drawn where it really is), presses as dots, the route's end as a red X. An SVG, no browser,
//   no GD art, so it needs no heavy slot (shoot.js needs ~1 GB). Built 2026-11-30 for Evgeni's "post the pictures of the stuck
//   spots" while the PC had under 1 GB free. Official n: GD's own level file and local/difficulty/NN.json (the raw solve).
const fs = require("fs"), path = require("path");
const { GD, unpack, readGdlvl } = require("./io.js");
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };

function render(lv, o = {}) {
  let L, events = [];
  if (/^\d+$/.test(String(lv))) {
    L = GD.parseLevel(o.levelText || require("./difficulty_solve.js").levelText(+lv));   // o.levelText: from difficulty_solve itself (a circular require)
    const rf = o.route || path.join(__dirname, "..", "local", "difficulty", String(lv).padStart(2, "0") + ".json");
    if (fs.existsSync(rf)) events = JSON.parse(fs.readFileSync(rf, "utf8")).events || [];
  } else { const r = readGdlvl(lv); L = r.level; const sol = o.route ? null : require("./solutions.js").get(r.levelStr, true); events = o.route ? JSON.parse(fs.readFileSync(o.route, "utf8")).events : sol ? sol.events : []; }
  const w = GD.makeWorld(L.objects, L.header);
  const q = GD.run(w, events), pts = q.path.map(s => GD.worldXY(s)), last = q.path[q.path.length - 1];
  let x0 = o.x0, x1 = o.x1;
  if (x0 == null) {
    const B = o.block != null ? o.block * 30 : GD.progressX(last), span = (o.span || 30) * 30;
    let k = q.path.findIndex(s => GD.progressX(s) >= B); if (k < 0) k = q.path.length - 1;
    // the world x range the route covers within span progress of the spot
    let lo = Infinity, hi = -Infinity;
    for (let j = 0; j < q.path.length; j++) { const d = GD.progressX(q.path[j]) - B; if (d >= -span && d <= span / 3) { lo = Math.min(lo, pts[j][0]); hi = Math.max(hi, pts[j][0]); } }
    if (!isFinite(lo)) { lo = pts[k][0] - span; hi = pts[k][0] + span / 3; }
    x0 = lo - 150; x1 = Math.max(hi + 300, x0 + 900);
  }
  const inX = pts.filter(p => p[0] >= x0 && p[0] <= x1).map(p => p[1]);
  const y0 = o.y0 != null ? o.y0 : Math.min(...inX, 300) - 150, y1 = o.y1 != null ? o.y1 : Math.max(...inX, 300) + 150;
  const S = Math.min(4, 1800 / (x1 - x0)), W = Math.round((x1 - x0) * S), H = Math.round((y1 - y0) * S);
  const X = x => ((x - x0) * S).toFixed(1), Y = y => ((y1 - y) * S).toFixed(1);
  const col = { solid: "#8a93a8", hazard: "#e5484d", orb: "#f5d90a", pad: "#f5a524", mode: "#3dd68c", gravity: "#52a9ff", speed: "#ff8bd1",
    size: "#c792ea", teleport: "#00e5ff", dual: "#ffb86c", special: "#ffd700" };
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + 40}" viewBox="0 0 ${W} ${H + 40}" font-family="sans-serif">`,
    `<rect width="${W}" height="${H + 40}" fill="#14161c"/>`];
  for (let gx = Math.ceil(x0 / 300) * 300; gx <= x1; gx += 300) out.push(`<line x1="${X(gx)}" y1="0" x2="${X(gx)}" y2="${H}" stroke="#262a33"/><text x="${+X(gx) + 3}" y="${H + 14}" fill="#7d8596" font-size="12">block ${gx / 30}</text>`);
  const labels = [];
  // objects triggers move are drawn where they are at the route's LAST tick (lib/physics.js posedObjects), not where they
  // start (a ladder level's killer swung in by a rotate trigger came out as an empty picture, 2026-12-12); toggled-off ones
  // left out; moved ones get a dashed edge. o.pose === false = the old start positions.
  const pose = new Map();
  if (o.pose !== false && last && GD.posedObjects) for (const p of GD.posedObjects(w, last)) pose.set(p.i, p);
  const drawn = w.items.map(b => {
    const p = b.dyn && b.i != null ? pose.get(b.i) : null;
    if (!p) return b;
    if (p.off) return null;
    const dx = p.o.x - (b.o ? b.o.x : p.o.x), dy = p.o.y - (b.o ? b.o.y : p.o.y);
    return Object.assign({}, b, { x0: b.x0 + dx, x1: b.x1 + dx, y0: b.y0 + dy, y1: b.y1 + dy, moved: dx || dy || (p.o.rot || 0) !== ((b.o && b.o.rot) || 0) });
  }).filter(Boolean);
  for (const b of drawn) {
    if (b.x1 < x0 || b.x0 > x1 || b.y1 < y0 || b.y0 > y1) continue;
    const c = col[b.kind]; if (!c) continue;
    const fill = b.kind === "solid" ? c : "none", stroke = b.kind === "solid" ? "none" : c;
    out.push(`<rect x="${X(b.x0)}" y="${Y(b.y1)}" width="${((b.x1 - b.x0) * S).toFixed(1)}" height="${((b.y1 - b.y0) * S).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${b.kind === "solid" ? 0 : 2}" opacity="${b.kind === "solid" ? 0.85 : 1}"${b.moved ? ` stroke-dasharray="5,3"` : ""}/>`);
    if (b.moved && b.kind === "solid") out.push(`<rect x="${X(b.x0)}" y="${Y(b.y1)}" width="${((b.x1 - b.x0) * S).toFixed(1)}" height="${((b.y1 - b.y0) * S).toFixed(1)}" fill="none" stroke="#ffb86c" stroke-width="2" stroke-dasharray="5,3"/>`);
    if (["mode", "gravity", "speed", "size", "teleport", "dual", "orb"].includes(b.kind)) labels.push([(b.x0 + b.x1) / 2, b.y1, b.d.name, c]);
  }
  for (const [lx, ly, t, c] of labels) out.push(`<text x="${X(lx)}" y="${+Y(ly) - 4}" fill="${c}" font-size="13" text-anchor="middle">${t.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`);
  // the route: segments inside the window (a teleport jump breaks the line)
  let seg = [];
  const flush = () => { if (seg.length > 1) out.push(`<polyline points="${seg.join(" ")}" fill="none" stroke="#ffffff" stroke-width="2.5"/>`); seg = []; };
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k], prev = pts[k - 1];
    if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 60) flush();
    if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) seg.push(`${X(p[0])},${Y(p[1])}`); else flush();
  }
  flush();
  for (const e of events) if (e.type === "press" && pts[e.tick]) { const p = pts[e.tick]; if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) out.push(`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4" fill="#5eead4"/>`); }
  const end = pts[pts.length - 1];
  if (end && end[0] >= x0 && end[0] <= x1) out.push(`<path d="M${+X(end[0]) - 9},${+Y(end[1]) - 9} l18,18 m0,-18 l-18,18" stroke="#ff3b3b" stroke-width="4"/>`);
  out.push(`<text x="8" y="${H + 32}" fill="#e6e8ee" font-size="14">${(o.title || "").replace(/&/g, "&amp;")}  (white: the route, dots: presses, red X: where it ends, dashed: moved by triggers, drawn where they are at the end${q.path.length && q.path[q.path.length - 1].dead ? ", " + q.path[q.path.length - 1].why : ""})</text>`, "</svg>");
  return { svg: out.join("\n"), W, H: H + 40, events: events.length, end, endBlock: +(GD.progressX(last) / 30).toFixed(1), why: last && last.dead ? last.why : null };
}

if (require.main === module) {
  if (!args.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const n = v => (opt(v) != null ? +opt(v) : undefined);
  const r = render(args[0], { block: n("--block"), span: n("--span"), x0: n("--x0"), x1: n("--x1"), y0: n("--y0"), y1: n("--y1"), route: opt("--route"), title: opt("--title") });
  const file = opt("--out", path.join(__dirname, "..", "local", "shots", "spot_" + path.basename(String(args[0])) + "_b" + (n("--block") != null ? n("--block") : r.endBlock) + ".svg"));
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, r.svg);
  console.log(file + `  (${r.W}x${r.H}, route ${r.events} events, ends at block ${r.endBlock}${r.why ? " (" + r.why + ")" : ""})`);
}
module.exports = { render };
