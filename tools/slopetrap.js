// node tools/slopetrap.js <level.gdlvl> [...] [--ms 90]   -- slopes that end in a hazard you can't avoid in time
//
// Evgeni 2026-12-12 on RainbowRoad v11's robot (and 2026-12-11's mark at 27.07 s, "spikes after the slope with an unmarked
// must-jump"): "there are still spikes after slopes ... if there is a slope and you instant die whatever you do, just dont".
// Along the saved route, each time a grounded player (cube / robot / ball / spider) leaves a slope: from just before it got ON that slope,
// every press start until 0.4 s after it left (every 2 ticks, a tap and a long hold) and no press at all are played on from the
// route's own state; a start lives when the player is alive 0.6 s after leaving the slope. TRAP = no start lives, or the
// starts that live span under --ms (90 ms: a reflex, not a read) -- the slope throws you into the hazard. Light (no solve).
// `--maps`: every built section map in specs/ (no route needed). rules.js "slope trap". Exit 0 always.
"use strict";
const { readGdlvl, GD } = require("./io.js");
const GROUND = new Set(["cube", "robot", "ball", "spider"]), AFTER = 96, LIVE = 144, STEP = 2;
function playFrom(w, s0, held0, press, hold, until) {
  const s = { ...s0 }; s.used = (s0.used || []).slice(); let h = held0;
  while (!s.dead && !s.done && s.tick < until) {
    let p = false; if (press != null && s.tick === press) { p = true; h = true; } else if (press != null && s.tick === press + hold) h = false;
    GD.step(w, s, { press: p, held: h }); }
  return !s.dead;
}
function slopeTraps(level, events, o = {}) {
  const ms = o.ms || 90, w = GD.makeWorld(level.objects, level.header), path = GD.run(w, events).path;
  const heldAt = t => { let h = false; for (const e of events) { if (e.tick > t) break; h = e.type === "press"; } return h; };
  const out = [];
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1]; if (!a.onSlope || b.onSlope || !GROUND.has(a.mode)) continue;
    // from just before the player got ON this slope (a press on the slope counts as a way through)
    let j = i; while (j > 0 && path[j - 1].onSlope) j--;
    const t0 = Math.max(1, path[j].tick - 12), s0 = path.find(q => q.tick === t0); if (!s0) continue; const N = a.tick - t0 + AFTER;
    const w2 = GD.makeWorld(level.objects, level.header), h0 = heldAt(t0 - 1), until = a.tick + LIVE;
    // the world's trigger state comes from the run: replay the route to t0 once (moving objects stand where they did)
    const live = [];
    if (playFrom(w, s0, false, null, 0, until)) live.push("none");
    for (let d = 0; d <= N; d += STEP) { const at = t0 + d;
      if (playFrom(w, s0, h0 && d === 0, at, 2, until) || playFrom(w, s0, false, at, 30, until)) live.push(d); }
    if (o.debug) console.log(a.tick / 240, a.mode, JSON.stringify(live));
    const ds = live.filter(x => x !== "none"), span = ds.length ? (ds[ds.length - 1] - ds[0] + STEP) * 1000 / 240 : 0;
    // CREST: a hazard standing right where the slope ends (within 2.5 blocks ahead, on the surface the player leaves at): the
    // slope's launch carries the player into it, so only a jump timed on the slope gets past (both of v11's robot / cube spots)
    const px = a.x, py = a.y, crest = (w.hazards || []).find(h => h.x0 > px - 5 && h.x0 < px + 75 && (a.grav < 0 ? h.y1 >= py - 45 && h.y0 <= py + 60 : h.y0 <= py + 45 && h.y1 >= py - 60));
    if (crest) { out.push({ t: +(a.tick / 240).toFixed(2), block: +((GD.progressX ? GD.progressX(a) : a.x) / 30).toFixed(1), mode: a.mode, span: Math.round(span), crest: true,
      first: ds.length ? +(((t0 + ds[0] - a.tick) * 1000) / 240).toFixed(0) : null, at: +(crest.x0 / 30).toFixed(1) }); i += 20; continue; }
    if (!live.includes("none") && span < ms)
      out.push({ t: +(a.tick / 240).toFixed(2), block: +((GD.progressX ? GD.progressX(a) : a.x) / 30).toFixed(1), mode: a.mode, span: Math.round(span),
        first: ds.length ? +(((t0 + ds[0] - a.tick) * 1000) / 240).toFixed(0) : null });
    i += 20;   // one slope end once
  }
  return out;
}
// a built map (specs/<name>.map.txt, rows top to bottom), no route needed: a floor spike (^, small i, mounted m) within 2
// columns past a rising slope's crest or a falling slope's foot -- the same rule sectiongen / typebuild's joins now keep
function mapTraps(text) {
  const L = text.split("\n").filter(l => l && !/[^.#\/\\^vqoijmnsr7tDSIXZ0-9a-zA-Z=<>|_*+@!?$%&~:;,-]/.test(l)), H = L.length, out = [];
  const cell = (c, q) => q < 0 || q >= H || c < 0 ? "." : (L[H - 1 - q][c] || ".");
  for (let q = 1; q < H; q++) for (let c = 0; c < L[H - 1 - q].length; c++) if ("^im".includes(cell(c, q)) && [1, 2].some(k => cell(c - k, q - 1) === "/" || cell(c - k, q) === "\\")) out.push({ block: c, row: q });
  return out;
}
module.exports = { slopeTraps, mapTraps };
if (require.main === module) {
  if (process.argv[2] === "--maps") { const fs = require("fs"), path = require("path"), dir = path.join(__dirname, "..", "specs"); let tot = 0, lv = 0;
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".map.txt"))) { const r = mapTraps(fs.readFileSync(path.join(dir, f), "utf8")); if (!r.length) continue;
      tot += r.length; lv++; console.log(`${f}: ${r.length} spike(s) right after a slope, at block ${r.slice(0, 8).map(q => q.block).join(", ")}`); }
    console.log(`${tot} in ${lv} map(s)`); process.exit(0); }
  const a = process.argv.slice(2), mi = a.indexOf("--ms"), ms = mi >= 0 ? +a.splice(mi, 2)[1] : 90;
  if (!a.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  for (const f of a) { const R = readGdlvl(f), sol = require("./solutions.js").get(R.levelStr, true);
    if (!sol || !sol.events) { console.log(`${f}: no saved route`); continue; }
    const r = slopeTraps(R.level, sol.events, { ms });
    console.log(`${f}: ${r.length} slope trap(s)`);
    for (const q of r) console.log(`   ${q.crest ? "CREST" : "TRAP"} ${q.t} s, block ${q.block} (${q.mode}): ${q.crest ? `a hazard at block ${q.at}, right where the slope ends; ` : ""}${q.span ? `only presses within ${q.span} ms live, from ${q.first} ms after the slope's end` : "every press and none die"}`); }
}
