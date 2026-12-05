#!/usr/bin/env node
// Usage: node tools/hazgap.js [type ...] [--tiers normal,hard] [--seeds 6] [--cols 100] [--out f.jsonl]
// -> STRETCHES WITH NO HAZARD NEAR THE PLAYER (Evgeni 2026-12-05 on GDLM 110 v3 at 64.17 s, the end of the ufo, and 74.40 s,
//    the end of the ship: "too long without hazards in the end of the section"; g118). Each generated piece made as typebuild
//    makes it, its planned presses replayed (layoutcheck planCheck), and along that path the time since a hazard (spike, saw,
//    slope spike) was within NEAR blocks of the player. Per piece: head (start to the first hazard near), tail (the last one
//    near to the piece's end), longest gap inside. TAIL / HEAD over EDGE_S (0.6 s) and GAP over GAP_S (1.2 s) are flagged.
//    Streams one line per piece to --out (default local/hazgap/results.jsonl) and a summary line per type x tier.
//    Exported: gaps(map, path, {speed}) -> {head, tail, longest, at} (seconds; at = column of the longest gap's start).
"use strict";
const fs = require("fs"), path = require("path");
const HAZ = "^vijmnqso", NEAR = 2.5, EDGE_S = 0.6, GAP_S = 1.2, COLS_PER_SEC = 311.58 / 30;
const BPS = { "0.5x": 8.372, "1x": 10.386, "2x": 12.914, "3x": 15.6, "4x": 19.2 };

function gaps(map, pth, o = {}) {
  const H = map.length, W = map[0].length, cps = o.cps || COLS_PER_SEC * (o.speed || 1), haz = [];
  for (let y = 0; y < H; y++) for (let c = 0; c < W; c++) if (HAZ.includes(map[H - 1 - y][c])) haz.push([c + 0.5, y + 0.5]);
  const near = ([x, y]) => haz.some(([hx, hy]) => Math.abs(hx - x) <= NEAR && Math.abs(hy - y) <= NEAR);
  const pts = pth.filter(p => p[0] >= 0 && p[0] <= W); if (!pts.length) return null;
  const hits = pts.filter(near).map(p => p[0]);
  if (!hits.length) return { head: W / cps, tail: W / cps, longest: W / cps, at: 0 };
  let longest = 0, at = 0; for (let i = 1; i < hits.length; i++) { const g = hits[i] - hits[i - 1]; if (g > longest) { longest = g; at = hits[i - 1]; } }
  const r2 = v => +(v / cps).toFixed(2);
  return { head: r2(hits[0]), tail: r2(W - hits[hits.length - 1]), longest: r2(longest), at: Math.round(at) };
}

function flags(g) { const f = []; if (!g) return f; if (g.tail > EDGE_S) f.push("TAIL"); if (g.head > EDGE_S) f.push("HEAD"); if (g.longest > GAP_S) f.push("GAP"); return f; }

function sweep(type, o = {}) {
  const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), rows = [];
  for (let seed = 1; seed <= (o.seeds || 6); seed++) {
    const log = console.log; console.log = () => {}; let z, c;
    try { z = SG.make(type, { cols: o.cols || 100, seed, tier: o.tier || "normal" }); c = z && z.presses ? LC.planCheck(Object.assign({ key: type }, z), { every: 1 }) : null; }
    catch (e) { z = null; } finally { console.log = log; }
    if (!z || !c || !c.path) continue;
    const g = gaps(z.map, c.path, { cps: BPS[z.speed] || COLS_PER_SEC }), row = Object.assign({ type, tier: o.tier, seed, mode: z.mode }, g, { flags: flags(g) });
    rows.push(row); if (o.onRow) o.onRow(row); }
  return rows;
}
module.exports = { gaps, flags, sweep, EDGE_S, GAP_S, NEAR };

if (require.main === module) {
  require("./heavy.js").claim();
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const skip = new Set(); a.forEach((x, i) => { if (x.startsWith("--")) { skip.add(i); skip.add(i + 1); } });
  const types = a.filter((x, i) => !skip.has(i)), tiers = opt("--tiers", "normal").split(",");
  const file = opt("--out", "local/hazgap/results.jsonl"); fs.mkdirSync(path.dirname(file), { recursive: true });
  const all = types.length ? types : ["flappy", "my-mwz1s7po", "fly", "wave", "ball", "my-mwz7nxue", "my-mwzejbmf", "opencube"];
  for (const type of all) for (const tier of tiers) {
    const rows = sweep(type, { tier, seeds: +opt("--seeds", 6), cols: +opt("--cols", 100), onRow: r => fs.appendFileSync(file, JSON.stringify(r) + "\n") });
    const n = k => rows.filter(r => r.flags.includes(k)).length, med = k => { const v = rows.map(r => r[k]).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : null; };
    console.log(`${type.padEnd(12)} ${tier.padEnd(7)} ${rows.length} pieces: tail ${med("tail")} s (over ${EDGE_S}: ${n("TAIL")}), head ${med("head")} s (${n("HEAD")}), longest gap ${med("longest")} s (over ${GAP_S}: ${n("GAP")})`); }
}
