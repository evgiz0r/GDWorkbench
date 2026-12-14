// node tools/bgjudge.js [--shots <dir>] [--scenes a,b] [--json] [--write]  -- the background art kit's QUALITY BAR
//   Evgeni 2026-12-14 (fix 6 of the high-level plan): judge each tools/bgart.js scene against what rated 2.2 levels do,
//   not by eye alone. Two halves:
//   STATIC (from the objects, any machine): objects per block of the scene alone, HSV share (shades of one channel), depth
//     layers, z spread (front frame / far layers), set pieces (focal), share of objects on blending channels. Targets from
//     knowledge/levels/modern_look.md (rated 2.2: 20-50 objects per block for the WHOLE level, HSV on ~40%, front layers
//     used boldly but see-through; Fall Out: 13 per block, HSV 52%).
//   PICTURE (from tools/bgartlab.js --shots frames, two per scene in scene order): value spread (p90 - p10 luma), the play
//     band's luma (the black hazards need light behind them), empty view (share of 40 px tiles with no detail in the upper
//     half), hue variety. Thresholds set on the kit's own frames 2026-12-14; the rated-level picture reference
//     (knowledge/bgjudge_ref.json) is measured on the PC / laptop where rated levels and GD's art live (open).
//   Flags: SPARSE / BUSY (objects per block), FLAT (spread), DARKBAND (play band too dark for black hazards), EMPTY (empty
//   upper view), NOHSV, FEWLAYERS, NOFOCAL. A soft check, never a gate. Test: node tests/bgjudge.js.
//   BLOBS (Evgeni 2026-12-14: "cant have just 1 big circle for something, when other details are small"): every element
//   (bgart.js E) drawn through el() at size 200 in 4 variants; a piece over BIG_SHARE of its element with fewer than 0.7 x
//   DETAIL small marks per 10k units^2 inside it is a BLOB. `blobs()` lists them; a scene using one is flagged BLOB.
//   HIS REFERENCE PICTURE'S CONCEPTS (Evgeni 2026-12-14, "not exactly this, but the concepts"): HAZE = a ground row 0.15+ farther
//   back not lighter than the nearer one (bgart.js LADDER; skipped under a dark haze), BUSYFAR = a far row (d >= 0.8) more than
//   0.65 x as dense as the busiest near row (d <= 0.45), NOTEMP = under a quarter of the shaded / lit tones turn warm or cool,
//   LOUD = the ground rows in more than 3 hue families (40-degree buckets, saturation > 0.25).
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const BA = require("./bgart.js");
const T = { opbLo: 12, opbHi: 75, hsv: 0.3, layers: 5, spread: 60, band: 60, empty: 0.7, farNear: 0.65, temp: 0.25, families: 3 };
function stat(name) {
  const S = BA.SCENES[name], blocks = 60, r = BA.scene(name, 3000, 3000 + blocks * 30, { seed: 5, xLock: 2100 });
  const objs = r.objects.filter(o => ![901, 1007, 899].includes(o.id)), n = objs.length;
  const hsv = objs.filter(o => (o.props || {})[41] || (o.props || {})[43]).length / n;
  const blendCh = new Set(Object.entries(r.channels || {}).filter(([, c]) => c.blend).map(([k]) => +k));
  const blend = objs.filter(o => blendCh.has(+(o.props || {})[21])).length / n;
  const zs = new Set(objs.map(o => (o.props || {})[24]).filter(Boolean));
  const rows = S.layers.map(L => L.row);
  // THE REFERENCE'S CONCEPTS (Evgeni 2026-12-14): depth from value, a quiet far, warm light / cool shade, a tight palette
  const lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], col = i => r.channels[520 + 3 + i].rgb;
  const G = S.layers.map((L, i) => i).filter(i => BA.GROUND_ROWS.has(S.layers[i].row)).sort((a, b) => S.layers[a].d - S.layers[b].d);
  let haze = 0; if (lum(S.pal.hor) >= 70) for (let k = 1; k < G.length; k++) { const a = G[k - 1], b = G[k], dd = S.layers[b].d - S.layers[a].d;
    if (dd >= 0.15 && lum(col(b)) < lum(col(a)) + 0.5 * BA.LADDER * dd) haze++; }
  // detail per unit of each row's own stretch (a row scrolling at mod covers (x1 - x0)(1 - mod) + 2 views of content)
  const per = i => { const L = S.layers[i], len = (blocks * 30) * (1 - L.mod) + 2 * 820;
    return objs.filter(o => String((o.props || {})[57] || "").split(".").includes(String(6101 + i))).length / len * 1000; };
  const nearMax = Math.max(0, ...G.filter(i => S.layers[i].d <= 0.45).map(per)), farMax = Math.max(0, ...G.filter(i => S.layers[i].d >= 0.8).map(per));
  const tones = objs.filter(o => { const h = (o.props || {})[43]; return h && +h.split("a")[2] !== 0; });
  const temp = tones.length ? tones.filter(o => +o.props[43].split("a")[0] !== 0).length / tones.length : 0;
  const fam = new Set(G.map(col).map(BA.hsvOf).filter(q => q[1] > 0.25).map(q => Math.round(q[0] / 40) % 9));
  return { name, objects: n, perBlock: +(r.count / blocks).toFixed(1), hsv: +hsv.toFixed(2), blend: +blend.toFixed(2),
    layers: S.layers.length, zLayers: zs.size, focal: rows.includes("focal") || rows.includes("orb"), frame: rows.includes("frame"),
    haze, farNear: nearMax ? +(farMax / nearMax).toFixed(2) : 0, temp: +temp.toFixed(2), families: fam.size };
}
function pictures(dir, names) {
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".png")).sort().map(f => path.join(dir, f));
  const py = `import sys,json,colorsys\nfrom PIL import Image\nres=[]\nfor f in sys.argv[1:]:\n  im=Image.open(f).convert('RGB').resize((480,270))\n  L=im.convert('L');px=list(L.getdata());s=sorted(px);n=len(s)\n  band=[L.getpixel((x,y)) for y in range(150,205) for x in range(0,480,3)]\n  tiles=0;flat=0\n  for ty in range(0,120,10):\n    for tx in range(0,480,10):\n      v=[L.getpixel((tx+i,ty+j)) for i in range(0,10,2) for j in range(0,10,2)];m=sum(v)/len(v);sd=(sum((q-m)**2 for q in v)/len(v))**.5\n      tiles+=1;flat+=sd<2.5\n  hs=[colorsys.rgb_to_hsv(*[c/255 for c in im.getpixel((x,y))]) for y in range(0,270,9) for x in range(0,480,9)]\n  hues=set(int(h*12) for h,sat,v in hs if sat>.2 and v>.15)\n  res.append([f,s[int(n*.9)]-s[int(n*.1)],sum(band)/len(band),flat/tiles,len(hues)])\nprint(json.dumps(res))`;
  const q = cp.spawnSync(process.platform === "win32" ? "python" : "python3", ["-c", py, ...files], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 24 });
  if (q.status !== 0) throw new Error("python failed: " + q.stderr.slice(-300));
  const rows = JSON.parse(q.stdout), out = {};
  names.forEach((nm, i) => { const fr = rows.slice(2 * i, 2 * i + 2); if (!fr.length) return;
    const avg = k => +(fr.reduce((a, r) => a + r[k], 0) / fr.length).toFixed(2);
    out[nm] = { spread: avg(1), band: avg(2), empty: avg(3), hues: avg(4) }; });
  return out;
}
const SKIP_BLOB = new Set(["orb", "speck", "bird", "tuft", "lamp", "fish"]);
function blobs() { const out = [];
  for (const k of Object.keys(BA.E)) { if (SKIP_BLOB.has(k)) continue;
    for (let v = 0; v < 4; v++) { const R = BA.rng(3 + v); let ps; try { ps = BA.el(k, 0, 0, 200, R, { v }); } catch (e) { continue; }
      const body = ps.filter(p => !p.ch), tot = body.reduce((a, p) => a + BA.areaOf(p), 0);
      for (const p of body) { const A = BA.areaOf(p); if (p.k === "rt" || A < BA.BIG_SHARE * tot || A < 1500) continue;
        const marks = ps.filter(q => q !== p && BA.areaOf(q) < A * 0.06 && BA.inside(p, q.k === "poly" ? q.pts[0][0] : q.x, q.k === "poly" ? q.pts[0][1] : q.y)).length;
        if (marks < 0.7 * A / 10000 * BA.DETAIL) { out.push({ kind: k, v, share: +(A / tot).toFixed(2), marks, need: Math.ceil(0.7 * A / 10000 * BA.DETAIL) }); break; } } } }
  return out; }
// FLOATS (Evgeni 2026-12-14: "some objects are in the air. their bottom is in a lake or just air"): every element a standing row
// (trees / focal / props / city) places records its foot (bgart.js feet); a foot must sit on a piece of a row moving at the same
// parallax rate (its own ground, a skirt), or be hidden behind a nearer row's full ground strip. Otherwise the row drifts over
// farther rows and the foot shows sky or water: FLOAT. `floats()` lists them.
const STAND = new Set(["trees", "focal", "props", "city"]), SKIPK = new Set(["boat", "fish", "bird", "cloud", "orb", "speck", "pier", "tuft", "bush", "rock"]);
function floats(names = Object.keys(BA.SCENES)) { const out = [];
  for (const name of names) { const S = BA.SCENES[name], R = BA.rng(7), lay = [];
    S.layers.forEach((L, i) => { const f = []; BA.feet(f); const ps = L.row === "orb" ? [] : BA.ROWS[L.row](0, 3000, L.base, L.o || {}, R); BA.feet(null); lay.push({ L, i, ps, f }); });
    for (const A of lay) { if (!STAND.has(A.L.row)) continue;
      const own = A.f.filter(q => !SKIPK.has(q.k) && q.x > 200 && q.x < 2800); let bad = 0, ex = null;
      for (const q of own) { const ok = lay.some(B => Math.abs(B.L.mod - A.L.mod) < 0.005 && B.ps.some(p => !p.ch && [q.x, q.x + q.s * 0.3].some(X => BA.inside(p, X, q.y - 16))))
          || lay.some(B => B.i > A.i && B.ps.some(p => !p.ch && p.k === "rect" && p.w >= 2000 && BA.inside(p, q.x, q.y + 4)));   // or hidden behind a nearer row's full ground strip
        if (!ok) { bad++; ex = ex || q; } }
      if (bad) out.push({ scene: name, layer: A.i, row: A.L.row, mod: A.L.mod, kinds: [...new Set(own.map(q => q.k))].join("/"), bad, of: own.length, ex: ex && `${ex.k}@${Math.round(ex.x)},${Math.round(ex.y)}` }); } }
  return out; }
function judge(names, o = {}) {
  const bl = new Set(blobs().map(b => b.kind)), fl = new Set(floats(names).map(r => r.scene));
  const pic = o.shots ? pictures(o.shots, names) : {};
  return names.map(nm => { const s = { ...stat(nm), ...(pic[nm] || {}) }, f = [];
    if (s.perBlock < T.opbLo) f.push("SPARSE"); if (s.perBlock > T.opbHi) f.push("BUSY");
    if (s.hsv < T.hsv) f.push("NOHSV"); if (s.layers < T.layers) f.push("FEWLAYERS"); if (!s.focal) f.push("NOFOCAL");
    if (s.spread != null && s.spread < T.spread) f.push("FLAT"); if (s.band != null && s.band < T.band) f.push("DARKBAND");
    if (s.empty != null && s.empty > T.empty) f.push("EMPTY");
    const used = BA.SCENES[nm].layers.flatMap(L => [].concat((L.o || {}).kind || [], L.row === "trees" && !(L.o || {}).kind ? ["round"] : [])); if (used.some(k => bl.has(k))) f.push("BLOB");
    if (fl.has(nm)) f.push("FLOAT");
    if (s.haze) f.push("HAZE"); if (s.farNear > T.farNear) f.push("BUSYFAR"); if (s.families > T.families) f.push("LOUD");
    if (s.temp < T.temp && BA.hsvOf(BA.SCENES[nm].pal.glow)[1] > 0.2) f.push("NOTEMP");
    return { ...s, flags: f }; });
}
module.exports = { judge, stat, blobs, floats, T };
if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const all = Object.keys(BA.SCENES), names = arg("--scenes") ? arg("--scenes").split(",") : all;
  if (arg("--shots") && names.length !== all.length) throw new Error("--shots needs every scene (frames are in lab order)");
  if (a.includes("--floats")) { console.log(JSON.stringify(floats(names))); process.exit(0); }
  if (a.includes("--blobs")) { console.log(JSON.stringify(blobs())); process.exit(0); }
  const res = judge(names, { shots: arg("--shots") });
  if (a.includes("--json")) console.log(JSON.stringify(res, null, 1));
  else { console.log("scene        obj/blk  hsv  blend layers z  far/near temp fam  spread band  empty hues  flags");
    for (const r of res) console.log(`${r.name.padEnd(12)} ${String(r.perBlock).padStart(6)} ${r.hsv.toFixed(2)} ${r.blend.toFixed(2)}  ${String(r.layers).padStart(3)}  ${r.zLayers}  ${r.farNear.toFixed(2).padStart(5)}  ${r.temp.toFixed(2)} ${r.families}  ${r.spread ?? "-"} ${r.band != null ? r.band.toFixed(0) : "-"} ${r.empty ?? "-"} ${r.hues ?? "-"}  ${r.flags.join(" ") || "ok"}`);
    console.log(`targets: ${T.opbLo}-${T.opbHi} obj/block (scene alone; rated levels 20-50 whole), HSV >= ${T.hsv} (rated ~0.4), layers >= ${T.layers}, spread >= ${T.spread}, play band luma >= ${T.band}, empty upper view <= ${T.empty}`); }
  if (a.includes("--write")) fs.writeFileSync(path.join(__dirname, "..", "knowledge", "bgjudge.json"), JSON.stringify({ at: new Date().toISOString().slice(0, 10), targets: T, scenes: res }, null, 1) + "\n");
}
