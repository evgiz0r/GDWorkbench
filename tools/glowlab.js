#!/usr/bin/env node
// node tools/glowlab.js [--pal toxic] [--design "nested frames"] [--out levels/lab/gdlm_glow_lab.gdlvl] [--shots]
//   -> the GLOW LAB: one small set of structures (a shelf with a step, a hanging piece, a slope) dressed with one of our
//      structure designs, then lit seven ways, side by side. Auto, no click: the cube runs on the ground under the
//      shelves. --shots renders each station (shoot.js --shapes) -> local/shots/glow_lab/ and prints one line per
//      station as it lands (peekable).
//   STYLES / light(st, p, C, K2) are exported, so a style Evgeni picks can go into the structure deco pass
//   (tools/structdeco.js) as an option.
//
// Evgeni (2026-11-28): "what about glowy designs? the current thing in the themes like nested is not bad. but we can
// explore more. the blocks have room for improvement in some glowy or some lighting". Not GD's own block glow (the blur
// round every block, key 96: off since the same day), but light we place on purpose, from GD's soft strip 1293 on
// blending channels. The stations (DECOART.md "Glow and light on blocks"):
//   1 today        the design as it is, no light
//   2 halo         a thin bright glow just outside every edge: the structure gives off light
//   3 inner rim    light inside every edge, fading inward: lit from within, edges hot
//   4 top light    a hot top edge and a soft wash down the body, a shadow rising from the bottom: lit from above
//   5 neon         one bright tube inset round the shape with a soft glow on both sides of it
//   6 lamps        small lamps in the inside blocks, light spilling round each
//   7 backlight    a wide soft glow behind the structure, its outline lit: a silhouette against light
// Then the HAZARDS (Evgeni, same evening: "our saws are really dim hazards. we could make much more energetic, and
// highlighter things"): a spike pair and a saw on a plain shelf, five ways (HAZARD_LOOKS):
//   H1 today       our layered spike + forged saw in the blocks' own palette: the hazard is the same hue as the blocks
//   H2 own hue     the same designs in a hot hue against the blocks (toxic green -> hot pink)
//   H3 blazing     ember spikes and a forged saw with a big hot glow behind, fully opaque, white cores
//   H4 white-hot   white edges, hot insides, a hot halo: the hazard is the brightest thing on screen
//   H5 lights up   H4 + the hazard lights what is round it: a hot glow rising from the shelf under the spikes and a
//                  ring of light round the saw
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js"), B = require("./blockdesigns.js"), D = require("./structdesign.js");
const ROOT = path.join(__dirname, "..");

// 1293 (15 x 30) is solid at the bottom, fading to nothing at the top. A strip over rect q = [x0, y0, x1, y1] with its
// solid side on `side` (N S E W): N/S keep it upright (flipY for N), E/W turn it 90 degrees (solid W = turned clockwise)
function grad(q, side, ch, z, zo, extra = {}) {
  const [x0, y0, x1, y1] = q, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0;
  if (side === "N" || side === "S") return K.obj(1293, cx, cy, Object.assign({ ch, z, zo, sx: w / 15, sy: h / 30, flipY: side === "N" }, extra));
  return K.obj(1293, cx, cy, Object.assign({ ch, z, zo, sx: h / 15, sy: w / 30, rot: side === "W" ? 90 : -90 }, extra));
}
// a strip of width h just outside the open edge strip e (from D.edges(S, side, 0.01))
const outside = (q, side, h, a = 0) => side === "N" ? [q[0], q[3] + a, q[2], q[3] + a + h] : side === "S" ? [q[0], q[1] - a - h, q[2], q[1] - a]
  : side === "E" ? [q[2] + a, q[1], q[2] + a + h, q[3]] : [q[0] - a - h, q[1], q[0] - a, q[3]];
const inside = (q, side, h, a = 0) => side === "N" ? [q[0], q[3] - a - h, q[2], q[3] - a] : side === "S" ? [q[0], q[1] + a, q[2], q[1] + a + h]
  : side === "E" ? [q[2] - a - h, q[1], q[2] - a, q[3]] : [q[0] + a, q[1], q[0] + a + h, q[3]];
const FLIP = { N: "S", S: "N", E: "W", W: "E" }, SIDES = ["N", "S", "E", "W"];
// the open edges of a structure as lines (zero-width strips at the edge), in world units
const edgeLines = (st, side) => D.edges(st.S, side, 0.01).map(q => side === "N" ? [q[0], q[3], q[2], q[3]] : side === "S" ? [q[0], q[1], q[2], q[1]]
  : side === "E" ? [q[2], q[1], q[2], q[3]] : [q[0], q[1], q[0], q[3]]).map(q => [q[0] + st.ox, q[1] + st.oy, q[2] + st.ox, q[3] + st.oy])
  // a bottom edge standing on the ground is no edge: the body goes on into the floor. Its halo (lifted over the blocks by
  // make.js's blend fix) drew a lit line across every structure at ground level (Evgeni 2026-12-03, decobook th-p5 / th-p11:
  // "this line in the middle ... we like the structures clean with their patterns"; tools/edgeglow.js GROUND checks it)
  .filter(q => !(side === "S" && q[1] <= 0.5));

// C: the design's channels; L: the light channels {hot, soft, wash, dark} (blending, set in the header)
const STYLES = {
  today: { note: "the design as it is, no light", light() {} },
  halo: { note: "a thin bright glow just outside every edge", light(st, out, C, L) {
    for (const s of SIDES) for (const e of edgeLines(st, s)) out.push(grad(outside(e, s, 14), FLIP[s], L.hot, "T1", 3)); } },
  "inner rim": { note: "light inside every edge, fading inward", light(st, out, C, L) {
    for (const s of SIDES) for (const e of edgeLines(st, s)) out.push(grad(inside(e, s, 11, 2.4), s, L.hot, "T1", 9)); } },
  "top light": { note: "a hot top edge, a soft wash down the body, a shadow from the bottom", light(st, out, C, L) {
    for (const e of edgeLines(st, "N")) { out.push(grad(inside(e, "N", 9, 2.4), "N", L.hot, "T1", 9)); out.push(grad(inside(e, "N", 40, 2.4), "N", L.wash, "T1", 9)); }
    for (const e of edgeLines(st, "S")) out.push(grad(inside(e, "S", 22, 2.4), "S", L.dark, "T1", 9));
    for (const e of edgeLines(st, "N")) out.push(grad(outside(e, "N", 8), "S", L.soft, "T1", 3)); } },
  neon: { note: "one bright tube inset round the shape, a soft glow both sides", light(st, out, C, L) {
    const T = 7, W = 1.6;
    for (const s of SIDES) for (const e of edgeLines(st, s)) {
      const tube = inside(e, s, W, T); out.push(K.obj(211, (tube[0] + tube[2]) / 2, (tube[1] + tube[3]) / 2, { ch: C.hi, z: "T1", zo: 11, sx: (tube[2] - tube[0] + 0.3) / 30, sy: (tube[3] - tube[1] + 0.3) / 30 }));
      out.push(grad(inside(e, s, 6, T + W), FLIP[s], L.hot, "T1", 10));      // inward of the tube
      out.push(grad(inside(e, s, T - 2.4, 2.4), s, L.soft, "T1", 10));      // outward, up to the outline
    } } },
  lamps: { note: "small lamps in the inside blocks, light spilling round each", light(st, out, C, L) {
    const cells = [...st.S].map(k => k.split(",").map(Number)).filter(([c, r]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => st.S.has((c + a) + "," + (r + b))));
    // on ONE board grid (Evgeni 2026-12-02: "as if the whole board is full of bricks"): every 3rd world column, every 2nd row,
    // so lamps line up across structures instead of each structure starting its own every-other count
    const W = ([c, r]) => [Math.floor((st.ox + c * 30 + 15) / 30), Math.floor((st.oy + r * 30 + 15) / 30)];
    const pick = cells.filter(q => { const [wc, wr] = W(q); return ((wc % 3) + 3) % 3 === 0 && ((wr % 2) + 2) % 2 === 0; });
    for (const [c, r] of pick) { const x = st.ox + c * 30 + 15, y = st.oy + r * 30 + 15, R = 13;
      out.push(K.obj(211, x, y, { ch: C.hi, z: "T1", zo: 12, s: 6 / 30 }));
      out.push(grad([x - 3, y + 3, x + 3, y + R], "S", L.hot, "T1", 11)); out.push(grad([x - 3, y - R, x + 3, y - 3], "N", L.hot, "T1", 11));
      out.push(grad([x + 3, y - 3, x + R, y + 3], "W", L.hot, "T1", 11)); out.push(grad([x - R, y - 3, x - 3, y + 3], "E", L.hot, "T1", 11));
      out.push(K.obj(1764, x, y, { ch: L.soft, z: "T1", zo: 10, s: 3.2 })); } } },
  backlight: { note: "a wide soft glow behind the structure, its outline lit", light(st, out, C, L) {
    for (const s of SIDES) for (const e of edgeLines(st, s)) { out.push(grad(outside(e, s, 34), FLIP[s], L.soft, "B1", 2)); out.push(grad(outside(e, s, 5), FLIP[s], L.hot, "B1", 3)); } } },
};

// hazard palettes (spikedesign roles: line inner glow core shadow deep detail), registered into blockdesigns' PAL
B.PAL.hazhot = { line: [255, 70, 150], inner: [255, 190, 225], glow: [255, 40, 130], core: [255, 235, 245], shadow: [40, 0, 18], deep: [110, 10, 50], detail: [255, 255, 255],
  base: [110, 10, 50], hi: [255, 235, 245], inline: [30, 0, 10] };
B.PAL.hazwhite = { line: [255, 255, 255], inner: [255, 70, 150], glow: [255, 50, 140], core: [255, 255, 255], shadow: [40, 0, 18], deep: [150, 20, 70], detail: [255, 255, 255],
  base: [150, 20, 70], hi: [255, 255, 255], inline: [30, 0, 10] };
const HAZARD_LOOKS = {
  "H1 today": { note: "layered spike, forged saw, the blocks' own palette", pal: "block", spike: ["layers"], saw: ["sawforge"] },
  "H2 own hue": { note: "the same, in a hot hue against the blocks", pal: "hazhot", spike: ["layers"], saw: ["sawforge"] },
  "H3 blazing": { note: "ember spikes, a big hot glow, white cores", pal: "hazhot", strong: true, spike: ["ember"], saw: ["sawforge", "sawglow"] },
  "H4 white-hot": { note: "white edges, hot insides, a hot halo", pal: "hazwhite", strong: true, spike: ["halo", "layers"], saw: ["sawforge", "sawglow"] },
  "H5 lights up": { note: "white-hot, and it lights the shelf and the air round it", pal: "hazwhite", strong: true, spike: ["halo", "layers"], saw: ["sawforge", "sawglow"], spill: true },
};

// one station's structures (cells relative to the station's left column; rows up from the ground)
const SET = [
  ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(c => [[c, 4], [c, 5]]), ...[5, 6, 7].flatMap(c => [[c, 6], [c, 7]]), [4, 6, "/"],   // shelf + step + ramp
  ...[1, 2, 3].map(c => [c, 11]), [2, 10], [3, 10],                                                                          // hanging piece
];
const STEP = 15 * 30, X0 = 20 * 30;

function build(o = {}) {
  const { GD } = require("./io.js");
  const pal = B.PAL[o.pal || "toxic"], design = o.design || "nested frames";
  const P = B.channels(pal, 950), lt = pal.glow, hi = pal.hi, sh = pal.shadow;
  const L = { hot: 961, soft: 962, wash: 963, dark: 964 };
  const defs = Object.assign({}, P.defs, { 961: { rgb: lt, blend: true }, 962: { rgb: lt, blend: true, opacity: 0.45 },
    963: { rgb: hi, blend: true, opacity: 0.22 }, 964: { rgb: sh, opacity: 0.7 }, 965: { rgb: [210, 225, 210] } });
  let header = K.channels(GD.DEFAULT_HEADER, Object.assign(defs, { 1000: { rgb: [8, 14, 22] }, 1001: { rgb: [4, 8, 12] }, 1009: { rgb: [14, 22, 30] } }));
  const objs = [], stations = [];
  Object.entries(STYLES).forEach(([name, S], i) => {
    const c0 = Math.round(X0 / 30) + i * Math.round(STEP / 30), blocks = [];
    for (const [c, r, k] of SET) { const b = K.obj(k ? 1338 : 1, (c0 + c) * 30 + 15, r * 30 + 15, { props: { 96: "1" } }); objs.push(b); blocks.push({ id: b.id, x: b.x, y: b.y }); }
    objs.push(...D.dress(blocks, design, P.C, { interior: false }));
    for (const st of D.structures(blocks)) S.light(st, objs, P.C, L);
    const cx = (c0 + 4) * 30;
    objs.push(K.text(cx, 15 * 30, `${i + 1} ${name}`, 0.5, { ch: 965, z: "T1" }), K.text(cx, 14.2 * 30, S.note, 0.28, { ch: 965, z: "T1" }));
    stations.push({ name, x: cx });
  });
  const SD = require("./spikedesign.js"), nL = Object.keys(STYLES).length;
  Object.entries(HAZARD_LOOKS).forEach(([name, H], j) => {
    const c0 = Math.round(X0 / 30) + (nL + j) * Math.round(STEP / 30), blocks = [];
    for (let c = 0; c < 8; c++) for (const r of [4, 5]) { const b = K.obj(1, (c0 + c) * 30 + 15, r * 30 + 15, { props: { 96: "1" } }); objs.push(b); blocks.push({ id: 1, x: b.x, y: b.y }); }
    for (let c = 1; c < 7; c++) { const b = K.obj(1, (c0 + c) * 30 + 15, 13 * 30 + 15, { props: { 96: "1" } }); objs.push(b); blocks.push({ id: 1, x: b.x, y: b.y }); }
    objs.push(...D.dress(blocks, design, P.C, { interior: false }));
    const HP = H.pal === "block" ? SD.palette(o.pal || "toxic", 870 + j * 7) : SD.palette(H.pal, 870 + j * 7);
    if (H.strong) { HP.defs[HP.C.glow].opacity = 1; HP.defs[HP.C.core].opacity = 1; }
    Object.assign(defs, HP.defs);
    const haz = [K.obj(8, (c0 + 2) * 30 + 15, 6 * 30 + 15, { ch: HP.C.line, props: { 96: "1" } }), K.obj(8, (c0 + 3) * 30 + 15, 6 * 30 + 15, { ch: HP.C.line, props: { 96: "1" } })];
    const saw = K.obj(89, (c0 + 5.5) * 30, 10.4 * 30, { ch: HP.C.line });
    for (const h of haz) { delete h.props[155]; objs.push(h); for (const n of H.spike) objs.push(...SD.dress(h, n, HP.C)); }
    delete saw.props[155]; objs.push(saw); for (const n of H.saw) objs.push(...SD.dress(saw, n, HP.C));
    if (H.spill) {   // the hazard lights its surroundings: a glow rising off the shelf under the spikes, a ring round the saw
      objs.push(grad([(c0 + 1) * 30, 180, (c0 + 5) * 30, 180 + 34], "S", HP.C.glow, "B1", 4));
      objs.push(grad([(c0 + 1) * 30, 180 - 14, (c0 + 5) * 30, 180], "N", HP.C.glow, "T1", 9));
      objs.push(K.obj(1764, saw.x, saw.y, { ch: HP.C.glow, z: "B1", zo: 1, s: 9 }));
    }
    const cx = (c0 + 4) * 30;
    objs.push(K.text(cx, 15 * 30, name, 0.5, { ch: 965, z: "T1" }), K.text(cx, 14.2 * 30, H.note, 0.28, { ch: 965, z: "T1" }));
    stations.push({ name, x: cx });
  });
  header = K.channels(GD.DEFAULT_HEADER, Object.assign(defs, { 1000: { rgb: [8, 14, 22] }, 1001: { rgb: [4, 8, 12] }, 1009: { rgb: [14, 22, 30] } }));
  const end = X0 + (nL + Object.keys(HAZARD_LOOKS).length) * STEP + 300;
  objs.push(K.zoom(5, 0.7, 0), K.obj(1764, end, 1200, {}));
  const objStr = q => { let s = `1,${q.id},2,${(+q.x).toFixed(2)},3,${(+q.y).toFixed(2)}`; if (q.flipX) s += ",4,1"; if (q.flipY) s += ",5,1"; if (q.rot) s += ",6," + q.rot;
    for (const [k, v] of Object.entries(q.props || {})) if (!["1", "2", "3", "4", "5", "6", "155"].includes(k)) s += `,${k},${v}`; return s; };
  const lvl = GD.parseLevel(header + ";" + objs.map(objStr).join(";") + ";");
  return { lvl, run: GD.run(GD.makeWorld(lvl.objects, lvl.header), []), stations, design, pal: o.pal || "toxic" };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const { GD, writeGdlvl } = require("./io.js");
  const out = path.resolve(opt("--out", path.join(ROOT, "levels", "lab", "gdlm_glow_lab.gdlvl")));
  const b = build({ pal: opt("--pal"), design: opt("--design") });
  const rec = GD.newRecord("GDLM glow lab", `Seven ways to light our block designs (${b.design}, ${b.pal}; auto). Made by humans, with Claude`);
  fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, b.lvl);
  const p = b.run.path, tOf = x => { const i = p.findIndex(s => s.x >= x); return (i < 0 ? p.length - 1 : i) / 240; };
  console.log(`-> ${out}: ${b.stations.length} stations, ${(p.length / 240).toFixed(1)} s, ${b.run.dead ? "DIES " + (b.run.why || "") : "clears with no press"}`);
  const at = b.stations.map(s => +tOf(s.x - 200).toFixed(2));
  b.stations.forEach((s, i) => console.log(`  ${i + 1} ${s.name.padEnd(13)} x ${s.x}  t ${at[i]} s`));
  if (a.includes("--shots")) {
    const dir = path.join(ROOT, "local", "shots", "glow_lab"); fs.mkdirSync(dir, { recursive: true });
    require("child_process").execFileSync("node", [path.join(__dirname, "shoot.js"), out, "--at", at.join(","), "--shapes", "--out", dir], { stdio: "inherit", windowsHide: true });
    console.log("shots -> " + dir);
  }
}
module.exports = { STYLES, HAZARD_LOOKS, grad, build, edgeLines, inside, outside, SIDES, FLIP, SET };
