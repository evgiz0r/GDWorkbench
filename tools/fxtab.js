// node tools/fxtab.js [--out dir] [--list]  -- the catalogue's EFFECTS tab: every effect of tools/effects.js on one small
//   auto structure, as data the page plays (fx.json) + the page code (fxtab.js, from tools/fxtab_page.js).
//   Evgeni (2026-11-28): "do we have a tab for rating effects, give me one in strcutures after themes. where i can see on some
//   small structure and play. and rate. and comment". tools/designs.js page() calls write() so every catalogue build has it.
//   The structure: flat ground, two yellow pads, a pillar under each arc, ~8 s at 140 bpm with a note on every beat (every
//   4th strong). Each effect runs at t 1-7.5 s (a MOMENT at t 4 s); the page plays its triggers with a small interpreter of
//   its own -- a preview, GD is the truth (EFFECTS.md). Ratings / notes: db collections fxrating {key, score, at} and
//   fxnotes {part: "fx:<name>", note, at, sentNote}; tools/notequeue.js reads fxnotes like the other notes.
//   Library: build() -> {grid, path, ground, play, effects: [{name, doc, kind, objs, trig, ch}]}.
"use strict";
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js");
const FX = require("./effects.js");
const TPS = 240, DUR = 8.5, BPM = 140, P = 60 / BPM, T0 = 0.2;

const objStr = o => { let s = `1,${o.id},2,${(+o.x).toFixed(2)},3,${(+o.y).toFixed(2)}`; for (const [k, v] of Object.entries(o.props || {})) s += `,${k},${v}`; return s; };
function run(objs) {
  const lv = GD.parseLevel(GD.DEFAULT_HEADER + ";" + objs.concat([{ id: 1764, x: DUR * 340 + 900, y: 1500 }]).map(objStr).join(";") + ";");
  return GD.run(GD.makeWorld(lv.objects, lv.header), []);
}
// the structure: pads at two beats, a pillar where the arc is high
function structure() {
  const play = [];
  for (const b of [4, 11]) { const t = T0 + b * P, x = Math.round(t * 311.58); play.push({ id: 35, x, y: 2, kind: "pad" }); }
  let r = run(play);
  for (const pad of play.filter(q => q.kind === "pad")) {
    const hi = r.path.filter(s => s.x > pad.x + 30 && s.x < pad.x + 400 && s.y > 95);
    if (hi.length) { const mx = Math.round((hi[0].x + hi[hi.length - 1].x) / 2 / 30) * 30 + 15; play.push({ id: 1, x: mx, y: 15, kind: "block" }, { id: 1, x: mx, y: 45, kind: "block" }); }
  }
  r = run(play);
  if (r.dead) throw new Error("fxtab: the small structure dies: " + r.why);
  return { play, path: r.path };
}
const MOMENT = { gateShut: 1, riseReveal: 1, cameraBreath: 1, slabsFall: 1, skyTurn: 1, fakeDeath: 1, surge: 1 };
const PARAMS = { pong: { top: 0, rows: 5 }, stickFight: { top: 0, rows: 5 }, ants: { top: 0, rows: 5, rgb: [235, 200, 120] }, label: { text: "EFFECTS", sub: "a short label on the screen" }, skyTurn: { bg: [70, 20, 40], ground: [120, 40, 60] } };

function one(name, base) {
  const notes = []; for (let k = 0; T0 + k * P < DUR; k++) notes.push({ t: T0 + k * P, strength: k % 4 ? 0.6 : 1 });
  const ctx = FX.context({ path: base.path, grid: { t0: T0, period: P }, notes, hue: 265 });
  const chans = {}, ch0 = ctx.channel; ctx.channel = (rgb, o = {}) => { const c = ch0(rgb, o); chans[c] = [rgb[0], rgb[1], rgb[2], o.opacity ?? 1, o.blend ? 1 : 0]; return c; };
  const o = Object.assign(MOMENT[name] ? { t: 4 } : { t0: 1, t1: 7.5 }, PARAMS[name] || {});
  const all = FX[name](ctx, o).concat(ctx.prelude());
  const objs = [], trig = [];
  for (const q of all) {
    const p = q.props || {};
    if (+p[36] === 1) { const kp = {}; for (const [k, v] of Object.entries(p)) if (k !== "36" && k !== "155") kp[k] = isNaN(+v) ? v : +v; trig.push([+q.x.toFixed(1), q.id, kp]); continue; }
    const r = { id: q.id, x: +q.x.toFixed(1), y: +q.y.toFixed(1) };
    if (q.rot) r.r = q.rot; if (q.flipX) r.fx = 1; if (q.flipY) r.fy = 1;
    const s = p[32] != null ? +p[32] : 1; if (s !== 1) r.s = s; if (p[128] != null) r.sx = +p[128]; if (p[129] != null) r.sy = +p[129];
    if (p[21] != null) r.c = +p[21]; if (p[24] != null) r.z = +p[24]; if (p[57]) r.g = String(p[57]).split(".").map(Number);
    if (p[31]) r.t = Buffer.from(String(p[31]).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    objs.push(r);
  }
  // the fire time of each trigger: when the player's x passes it (as in the game)
  for (const t of trig) t.push(+(ctx.tAt(t[0])).toFixed(4));
  trig.sort((a, b) => a[3] - b[3]);
  return { name, doc: FX.doc[name] || "", kind: MOMENT[name] ? "moment" : FX.inBlocks && FX.inBlocks[name] ? "inblocks" : "effect", objs, trig, ch: chans };
}
// ON THE BLOCKS (Evgeni 2026-11-28: "i also meant in effects, the thing we do on the blocks"): the theme cards' block light
// styles (tools/blockfx.js) as cards too, lighting this structure's blocks -- two rows of ground blocks and the pillars --
// in the fire theme's light colours; "on the jumps" rings out of the run's take-offs
const BLOCKDOC = { nine: "diagonal bands of colour flowing through the blocks, a band every half beat", nineAlong: "the same bands running along the columns only",
  rotate: "the blocks cut into 4 x 4 tiles, each a little wheel of colour turning, neighbours the other way", pulse: "each block's light breathes from its centre, one slow swell over 2 beats",
  slices: "thin strips, each its own colour, sliding along with a glow band sweeping over them", updown: "tetris: pieces of light 1-3 blocks wide fall from high up, land and fade, each its own colour",
  columns: "every column a bar of light rising and falling on its own slow wave", waves: "a sea of light along the floor: two swells crossing, crests rolling forward",
  beat: "every block glows softly on every other beat and fades over 2 beats", jump: "a ring of light runs out from every jump over the blocks nearby (an indicator)" };
function blockCards() { return Object.keys(BLOCKDOC).map(k => ({ name: k, doc: BLOCKDOC[k], kind: "blocks", objs: [], trig: [], ch: {} })); }
function blockData(base) {
  // cells as the theme cards have them ([x, y, column, shape] in card units: 0.75 a unit, y down from row 13), lifted so
  // the 5 ground rows are rows 0-4 and the pillars 5-6 (the styles count rows from the scene's ground; tetris / columns /
  // waves need the height)
  const ROWS = 5, LIFT = 150, cell = (x, y) => [+(x * 0.75).toFixed(1), +((390 - (y + LIFT)) * 0.75).toFixed(1), Math.floor(x / 30), 0], cells = [];
  const end = base.path[Math.min(base.path.length - 1, DUR * TPS)].x + 600;
  for (let x = -285; x < end; x += 30) for (let r = 0; r < ROWS; r++) cells.push(cell(x, -15 - 30 * r));
  for (const q of base.play) if (q.id === 1) cells.push(cell(q.x, q.y));
  const taps = []; for (let i = 1; i < base.path.length && i <= DUR * TPS; i++) if (base.path[i - 1].grounded && !base.path[i].grounded) { const q = base.path[i]; taps.push([+(i / TPS).toFixed(3), +(q.x * 0.75).toFixed(1), +((390 - (q.y + LIFT)) * 0.75).toFixed(1)]); }
  let cols = null; try { const P = require("./blockdesigns.js").PAL.fire; cols = ["glow", "inner", "hi", "core"].map(k => P[k]).filter(Boolean); } catch (e) {}
  return { blocks: { cells, taps, cols, bpm: BPM, lift: LIFT, rows: ROWS } };
}
function build() {
  const base = structure(), names = Object.keys(FX.doc);
  const path = []; for (let i = 0; i < base.path.length && i <= DUR * TPS; i += 4) { const s = base.path[i]; path.push([+s.x.toFixed(1), +s.y.toFixed(1)]); }
  return { note: "tools/fxtab.js: every effect of tools/effects.js on one small auto structure; the page's preview is approximate, GD is the truth",
    dur: DUR, fps: TPS / 4, grid: { t0: T0, period: P }, bg: [18, 14, 46], ground: [30, 26, 74],
    play: base.play.map(q => ({ id: q.id, x: q.x, y: q.y })), path, effects: names.map(n => one(n, base)).concat(blockCards(base)), ...blockData(base) };
}
function write(out) {
  const d = build();
  fs.writeFileSync(path.join(out, "fx.json"), JSON.stringify(d));
  fs.writeFileSync(path.join(out, "fxtab.js"), fs.readFileSync(path.join(__dirname, "blockfx.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "fxtab_page.js"), "utf8"));
  return { files: ["fx.json", "fxtab.js"], n: d.effects.length };
}
module.exports = { build, write };
if (require.main === module) {
  const a = process.argv.slice(2), oi = a.indexOf("--out");
  if (a.includes("--list")) { const d = build(); for (const e of d.effects) console.log(`${e.name.padEnd(14)} ${String(e.objs.length).padStart(4)} objs ${String(e.trig.length).padStart(4)} triggers  ids ${[...new Set(e.objs.map(o => o.id))].join(",")}  trig ${[...new Set(e.trig.map(t => t[1]))].join(",")}`); }
  else { const out = oi >= 0 ? a[oi + 1] : path.join(__dirname, "..", "local", "fxtab"); fs.mkdirSync(out, { recursive: true }); const r = write(out); console.log(`${r.n} effects -> ${out} (${r.files.join(", ")})`); }
}
