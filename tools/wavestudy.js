// node tools/wavestudy.js [official:N ... | --mains] [level.gdlvl ...] [--gen [--seeds 6]] [--out <file.jsonl>]  -- what a wave
//   section is MADE of, along the route: the corridor around the player column by column.
//   Evgeni 2026-11-29: "i think all wave sections suffer from major gameplay issues and transitions into them. all very basic,
//   no wave shapes almost just open space." So every wave stretch of a route (a main level's saved route, a level's saved
//   route, or a generated wave piece's planned presses with --gen) is measured per column (30 units) of the player's path:
//     room      rows of free space over and under the player there (to the nearest solid, slope or hazard; the band's edge
//               counts as open), the corridor = the two together
//     bound     what bounds it: block, slope, spike (a hazard within a row of the surface: the corridor is spike-lined)
//   and per stretch: seconds, inputs a second, mean leg (columns between inputs), corridor rows median / p10 / p90, OPEN share
//   (columns with 7+ rows of room or an unbounded side), slope share, spike-lined share, bends (the corridor's centre line
//   turning per 10 columns), the path's height range in rows.
//   Each stretch is written the moment it is measured (one line to --out, default local/wavestudy/<label>.jsonl), and a running
//   summary to stdout. Mains need the level files (the PC); --gen runs anywhere. knowledge/wave_study.json (numbers only)
//   takes the summary with --write. Owner: the "Generate our own structures" thread.
"use strict";
const fs = require("fs"), path = require("path");
const TPS = 240;

// per column of a wave stretch: free rows over / under the player and what bounds them
function measure(w, ev, opts = {}) {
  const { GD } = require("./io.js"), p = GD.run(w, ev).path, out = [];
  const items = (w.base || w).items.filter(q => q.kind === "solid" || q.kind === "slope" || q.kind === "hazard");
  const cols = new Map(); for (const q of items) { const a = Math.floor((q.kind === "hazard" ? q.x0 - 12 : q.x0) / 30), b = Math.floor(((q.kind === "hazard" ? q.x1 + 12 : q.x1) - 0.01) / 30);
    for (let c = a; c <= b; c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push(q); } }
  for (let t = 0; t < p.length; t++) {
    if (p[t].mode !== "wave") continue;
    const a = t; while (t < p.length && p[t].mode === "wave" && !p[t].dead) t++;
    const secs = (t - a) / TPS; if (secs < 0.6) continue;
    const ins = ev.filter(e => e.tick >= a && e.tick < t), per = [];
    let lastC = null;
    for (let k = a; k < t; k++) { const s = p[k], c = Math.floor(s.x / 30); if (c === lastC) continue; lastC = c;
      const here = cols.get(c) || [], y = s.y;
      let up = Infinity, dn = Infinity, ub = "open", db = "open";
      for (const q of here) { const y0 = q.kind === "hazard" ? Math.min(q.y0, q.y1) - 9 : q.y0, y1 = q.kind === "hazard" ? Math.max(q.y0, q.y1) + 9 : q.y1;
        if (y0 >= y && y0 - y < up) { up = y0 - y; ub = q.kind === "solid" ? "block" : q.kind; }
        if (y1 <= y && y - y1 < dn) { dn = y - y1; db = q.kind === "solid" ? "block" : q.kind; } }
      if (y < 30 && dn === Infinity) { dn = y; db = "ground"; }
      per.push({ c, y: y / 30, up: up / 30, dn: dn / 30, ub, db }); }
    const room = per.map(q => q.up + q.dn).filter(Number.isFinite).sort((x, y) => x - y), pc = f => room.length ? +room[Math.min(room.length - 1, Math.floor(f * room.length))].toFixed(1) : null;
    const open = per.filter(q => !Number.isFinite(q.up + q.dn) || q.up + q.dn >= 7).length / per.length;
    const slope = per.filter(q => q.ub === "slope" || q.db === "slope").length / per.length, spike = per.filter(q => q.ub === "hazard" || q.db === "hazard").length / per.length;
    // bends: the corridor's centre (where both sides are bounded) changing direction, per 10 columns
    const mids = per.filter(q => Number.isFinite(q.up + q.dn)).map(q => q.y + (q.up - q.dn) / 2); let bends = 0, dir = 0;
    for (let i = 2; i < mids.length; i++) { const d = Math.sign(Math.round((mids[i] - mids[i - 2]) * 2)); if (d && dir && d !== dir) bends++; if (d) dir = d; }
    const ys = per.map(q => q.y);
    out.push({ from: per[0].c, to: per[per.length - 1].c, secs: +secs.toFixed(2), inputs: ins.length, perSec: +(ins.length / secs).toFixed(2),
      legCols: ins.length > 1 ? +((per.length) / ins.length).toFixed(1) : null, room: [pc(0.1), pc(0.5), pc(0.9)], open: +open.toFixed(2), slope: +slope.toFixed(2),
      spike: +spike.toFixed(2), bends10: +(bends * 10 / per.length).toFixed(2), yRange: +(Math.max(...ys) - Math.min(...ys)).toFixed(1), speed: p[a].sp, mini: !!p[a].mini, cols: per.length });
  }
  return out;
}
const med = a => { const s = a.filter(v => v != null && Number.isFinite(v)).sort((x, y) => x - y); return s.length ? +s[Math.floor(s.length / 2)].toFixed(2) : null; };
function summary(rows) { const k = ["secs", "perSec", "legCols", "open", "slope", "spike", "bends10", "yRange"], o = { n: rows.length };
  for (const x of k) o[x] = med(rows.map(r => r[x])); o.room = med(rows.map(r => r.room[1])); o.roomP10 = med(rows.map(r => r.room[0])); return o; }
module.exports = { measure, summary };

if (require.main === module) {
  const a = process.argv.slice(2), { GD, readGdlvl, unpack } = require("./io.js");
  if (!a.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  require("./heavy.js").claim();
  const label = a.includes("--gen") ? "gen" : a.includes("--mains") ? "mains" : "levels", outF = a.includes("--out") ? a[a.indexOf("--out") + 1] : path.join(__dirname, "..", "local", "wavestudy", label + ".jsonl");
  fs.mkdirSync(path.dirname(outF), { recursive: true }); fs.writeFileSync(outF, "");
  const all = [], put = (src, extra, rows) => { for (const r of rows) { const q = Object.assign({ src }, extra, r); all.push(q); fs.appendFileSync(outF, JSON.stringify(q) + "\n"); }
    console.log(`${src}: ${rows.length} wave stretch(es)  | so far ${all.length}: ${JSON.stringify(summary(all))}`); };
  const targets = a.filter(x => !x.startsWith("--") && !/^\d+$/.test(x) && x !== outF);
  if (a.includes("--mains")) for (let n = 1; n <= 22; n++) targets.push("official:" + n);
  const routes = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "knowledge", "mains", "routes.json"), "utf8")).levels; } catch (e) { return []; } })();
  const STARS = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 9, 17: 9, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10 };
  for (const t of targets) { try { let w, ev, extra = {};
      const m = /^official:(\d+)$/.exec(t);
      if (m) { const n = +m[1], SRC = process.env.GD_LEVELS || require("./gdpaths.js").levelsDir?.() || "C:/Program Files (x86)/Steam/steamapps/common/Geometry Dash/Resources/levels/";
        let ls = null; try { ls = unpack(fs.readFileSync(path.join(SRC, n + ".txt"), "utf8")); } catch (e) { const j = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "local", `official_${String(n).padStart(2, "0")}.json`), "utf8")); ls = j.level; }
        const L = GD.parseLevel ? GD.parseLevel(ls) : require("../lib/gd.js").parseLevel(ls); w = GD.makeWorld(L.objects, L.header);
        const r = routes.find(q => q.n === n); ev = r && r.events; extra = { level: n, stars: STARS[n] }; }
      else { const L = readGdlvl(t), S = require("./solutions.js").get(L.levelStr, true); w = GD.makeWorld(L.level.objects, L.level.header); ev = S && S.events; extra = { level: L.name }; }
      if (!ev) { console.log(`${t}: no route`); continue; }
      put(t, extra, measure(w, ev)); } catch (e) { console.log(`${t}: ${e.message}`); } }
  if (a.includes("--gen")) { const SG = require("./sectiongen.js"), seeds = a.includes("--seeds") ? +a[a.indexOf("--seeds") + 1] : 6, PR = require("../lib/planreplay.js");
    for (const tier of ["easy", "normal", "hard", "harder"]) for (let seed = 1; seed <= seeds; seed++) { try {
      const z = SG.make(a.includes("--type") ? a[a.indexOf("--type") + 1] : "wave", { cols: 60, seed, tier }); if (!z || !z.map) continue;
      const r = PR.replay(z, { GD, SJ: require("../lib/scenejoin.js") }, { raw: true }); put(`gen wave ${tier} ${seed}`, { tier, seed, ok: r.ok }, measure(r.world, r.events)); } catch (e) { console.log(`gen ${tier} ${seed}: ${e.message}`); } } }
  const by = {}; for (const r of all) { const k = r.tier || (r.stars ? (r.stars <= 3 ? "1-3*" : r.stars <= 6 ? "4-6*" : r.stars <= 9 ? "7-9*" : "10*") : "level"); (by[k] = by[k] || []).push(r); }
  console.log("\nby tier:"); for (const [k, rs] of Object.entries(by)) console.log(`  ${k.padEnd(7)} ${JSON.stringify(summary(rs))}`);
  if (a.includes("--write")) { const f = path.join(__dirname, "..", "knowledge", "wave_study.json"); let old = {}; try { old = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
    old[label] = { made: new Date().toISOString().slice(0, 10), byTier: Object.fromEntries(Object.entries(by).map(([k, rs]) => [k, summary(rs)])) }; fs.writeFileSync(f, JSON.stringify(old, null, 1) + "\n"); console.log("-> " + f); }
}
