// node tools/mainmoments.js <levels.local.js> [--only "1,7,14"] [--out knowledge/mains/moments.json]
//   Per main level, the moments worth showing: the hardest jump (the tightest player window of a jump
//   press, ignoring route bugs under 17 ms -- lib/difficulty.js routeBugsOf) and the most intense stretch
//   (the 3 s with the most inputs). Reads the levels from a viewer levels.local.js (window.GD_LEVELS_LOCAL,
//   the private build: tools/web.js --private) -- RobTop's levels never come from git. Numbers only out
//   (tick, time, x, y, mode, window ms), so the result may be committed; pictures are made by
//   tools/shoot.js --shapes at those times (showcase/README.md: gameplay-only crops are OK in public).
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs");
const { GD } = require("./io.js");
const WIN = require("../lib/windows.js");
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 7).join("\n")); process.exit(1); }
global.window = global; require(require("path").resolve(a[0]));
const only = opt("only") ? opt("only").split(",").map(Number) : null;
const out = opt("out", "knowledge/mains/moments.json");
const res = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { note: "tools/mainmoments.js: numbers only", levels: {} };
// the most intense stretch: among the busiest 3 s stretches (most presses), the one with the most blocks and
// hazards around it -- a ship pressing in open sky is busy but shows nothing (first try, 2026-11-28)
function intenseOf(lv, ev, at) {
  const press = ev.filter(x => x.type === "press").map(x => x.tick), cand = [];
  for (let i = 0, j = 0; i < press.length; i++) { while (press[i] - press[j] > 720) j++; cand.push({ n: i - j + 1, from: press[j], to: press[i] }); }
  cand.sort((p, q) => q.n - p.n);
  const pick = [];
  for (const c of cand) { if (pick.length >= 10) break; if (pick.some(p => c.from <= p.to && c.to >= p.from)) continue; pick.push(c); }
  const solid = lv.objects.filter(o => { const k = GD.objInfo(o.id).kind; return k !== "decoration" && k !== "trigger"; });
  let best = null;
  for (const c of pick) { const mid = Math.round((c.from + c.to) / 2), p = at(mid);
    const near = solid.filter(o => o.x > p.x - 250 && o.x < p.x + 650 && Math.abs(o.y - p.y) < 300).length;
    const sc = c.n * (1 + Math.min(near, 40) / 20); if (!best || sc > best.sc) best = { sc, c, mid, p, near }; }
  if (!best) return null;
  const { c, mid, p } = best;
  // a solver quirk to say out loud (Evgeni 2026-11-28: "ship doesnt really need 11 inputs, its too pro" -- "i like these qwerks"):
  // a flying stretch pressed more than 8 times in 3 s, or orbs taken at the edge of their reach inside it
  const fly = /ship|wave|ufo|swing/.test(p.mode), q = [];
  if (fly && c.n > 6) q.push(`our route presses ${c.n} times here; a person flies it with fewer`);
  const edgeIn = (lv._edge || []).filter(o => o.t >= c.from && o.t <= c.to).length;
  if (edgeIn) q.push(`our route takes ${edgeIn} orb${edgeIn > 1 ? "s" : ""} at the edge of reach, so the path looks like it skips them`);
  return { quirk: q.join("; ") || undefined, tick: mid, t: +(mid / 240).toFixed(2), from: +(c.from / 240).toFixed(2), to: +(c.to / 240).toFixed(2), inputs: c.n, cps: +(c.n / Math.max(1, (c.to - c.from) / 240)).toFixed(1), ...p };
}
for (const e of GD_LEVELS_LOCAL) {
  const m = /^official (\d+): ([^(]+)$/.exec(e.name); if (!m) continue;
  const n = +m[1]; if (only && !only.includes(n)) continue;
  if (!e.solution || !e.solution.ok) { console.log(n, "no clearing route"); continue; }
  const t0 = Date.now(), lv = GD.parseLevel(e.level), w = GD.makeWorld(lv.objects);
  const ev = e.solution.events.slice().sort((p, q) => p.tick - q.tick), run = GD.run(w, ev), path = run.path;
  const at = t => { const s = path[Math.min(t, path.length - 1)]; const p = GD.worldXY ? GD.worldXY(s) : [s.x, s.y]; return { x: Math.round(p[0]), y: Math.round(p[1]), mode: s.mode }; };
  { const orbs = lv.objects.filter(o => GD.objInfo(o.id).kind === "orb"); lv._edge = ev.filter(x => x.type === "press").map(x => { const p = at(x.tick); let b = null; for (const o of orbs) { const dx = p.x - o.x; if (Math.abs(dx) < 40 && Math.abs(p.y - o.y) < 40 && (b == null || Math.abs(dx) < Math.abs(b))) b = dx; } return { t: x.tick, dx: b }; }).filter(o => o.dx != null && Math.abs(o.dx) > 20); }
  if (a.includes("--intense") && res.levels[n]) { res.levels[n].intense = intenseOf(lv, ev, at); console.log(n, "intense", JSON.stringify(res.levels[n].intense)); fs.writeFileSync(out, JSON.stringify(res, null, 1)); continue; }
  const R = WIN.inputWindows(w, ev, path, {});
  // an orb taken at the edge of its reach (centre more than 20 units behind the player) reads as a skipped orb
  // and makes its window look tight: not a human press, never shown as the hardest jump; counted as edgeOrbs
  // (Evgeni 2026-11-28 on Electroman's blue-orb zigzag: "the path skips an orb ... its not 83ms window")
  const orbs = lv.objects.filter(o => GD.objInfo(o.id).kind === "orb");
  const edge = lv._edge;
  let hard = null;
  for (const r of R) { const e0 = ev[r.i], ms = (r.hi - r.lo + 1) / 240 * 1000; if (e0.type !== "press") continue;
    const p = at(e0.tick); if (!/cube|robot|ball|ufo|spider/.test(p.mode)) continue; if (ms < 17) continue; if (edge.some(o => o.t === e0.tick)) continue;
    if (!hard || ms < hard.ms) hard = { tick: e0.tick, t: +(e0.tick / 240).toFixed(2), ms: Math.round(ms), ...p }; }
  const intense = intenseOf(lv, ev, at);
  const press = ev.filter(x => x.type === "press");
  res.levels[n] = { name: m[2].trim(), presses: press.length, edgeOrbs: edge.map(o => ({ t: +(o.t / 240).toFixed(2), dx: Math.round(o.dx) })), seconds: +(path.length / 240).toFixed(1), hardest: hard, intense };
  console.log(n, m[2].trim(), JSON.stringify(res.levels[n]), (Date.now() - t0) / 1000 + " s");
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
}
