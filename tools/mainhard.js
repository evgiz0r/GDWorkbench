// node tools/mainhard.js [levels.local.js] [--only "1,7,14"] [--out knowledge/mains/hard.json] [--win 5]
// node tools/mainhard.js --level <level.gdlvl> [--route <route.json>]   (test on one of ours, prints only; default route = its .planned.json)
//   Per main level: its difficulty on today's model (lib/difficulty.js v2: score, stars, label, parts) and its TWO
//   HARDEST SECTIONS -- the two non-overlapping stretches of --win seconds (default 5) whose presses and flown seconds
//   cost the most in that same v2 score -- with their time span, mode(s), presses, tightest window, the room in flight
//   and their share of the level's score. Evgeni 2026-11-29, for the release: "two most difficult sections, time
//   solved, difficulty". Reads the levels from a viewer levels.local.js (window.GD_LEVELS_LOCAL, the private build:
//   tools/web.js --private), or with none given from local/official_NN.json (the solver's own files), like tools/mainmoments.js: RobTop's levels never come from git. Numbers only out, stamped
//   with the commits they were measured on, so the result may be committed. tools/showcase_mains.js puts them on the
//   showcase cards. Runs after the human routes are re-planned (tools/mains.js replan), ~seconds to minutes a level.
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), cp = require("child_process");
const { GD } = require("./io.js");
const DF = require("../lib/difficulty.js");
const ROOT = path.join(__dirname, "..");
const TPS = 240, FLY = /^(ship|wave|ufo|swing)$/;

// cost items along the level: every press's v2 cost at its time, every flown second's cost at its middle
function itemsOf(w, events) {
  const d = DF.difficulty(w, { events }, { raw: true, route: false });   // the route as it is saved, as difficulty.js scores it
  const pth = GD.run(w, d.events).path;
  const v = DF.scoreV2(w, pth, d.actions, DF.flyRoom(w, pth), {});
  const at = t => pth[Math.max(0, Math.min(pth.length - 1, Math.round(t)))];
  const items = [];
  for (const a of d.actions) if (a.v2) items.push({ t: a.tick / TPS, cost: a.v2, mode: a.mode, ms: FLY.test(a.mode) ? null : a.ms, press: a.type !== "release" && a.routeBug !== "double" });
  for (const f of v.fly || []) if (f.v2) items.push({ t: f.t + 0.5, cost: f.v2, mode: f.mode, room: f.slack, fly: Math.min(1, (f.n || 60) / 60) });
  items.sort((x, y) => x.t - y.t);
  const ex = GD.worldXY(at(pth.length - 1))[0];
  return { d, v, items, seconds: pth.length / TPS, endX: w.endX, pctAt: t => +Math.min(100, GD.worldXY(at(t * TPS))[0] / w.endX * 100).toFixed(1), done: ex >= w.endX || !!d.complete };
}

// the k non-overlapping windows of `win` seconds with the highest summed cost (greedy: best, then best that does not overlap)
function hardest(items, seconds, total, pctAt, win = 5, k = 2) {
  const cands = [];
  for (let s = 0; s + win <= Math.max(win, seconds) + 1e-9; s += 0.25) {
    const it = items.filter(i => i.t >= s && i.t < s + win);
    if (!it.length) continue;
    cands.push({ from: s, to: s + win, it, cost: it.reduce((c, i) => c + i.cost, 0) });
  }
  cands.sort((a, b) => b.cost - a.cost);
  const out = [];
  for (const c of cands) {
    if (out.length >= k) break;
    if (out.some(o => c.from < o.to && o.from < c.to)) continue;
    const modes = {}; for (const i of c.it) modes[i.mode] = (modes[i.mode] || 0) + i.cost;
    const ms = c.it.filter(i => i.press && i.ms != null).map(i => i.ms), room = c.it.filter(i => i.room != null).map(i => i.room);
    out.push({ from: +c.from.toFixed(2), to: +c.to.toFixed(2), pctFrom: pctAt(c.from), pctTo: pctAt(c.to),
      modes: Object.entries(modes).sort((a, b) => b[1] - a[1]).map(e => e[0]),
      presses: c.it.filter(i => i.press).length, flown: +c.it.reduce((s, i) => s + (i.fly || 0), 0).toFixed(1),
      tightestMs: ms.length ? Math.round(Math.min(...ms)) : null, minRoom: room.length ? Math.round(Math.min(...room)) : null,
      cost: +c.cost.toFixed(3), share: +(c.cost / total).toFixed(3) });
  }
  return out.sort((a, b) => b.cost - a.cost);
}

function measure(levelStr, events, opts = {}) {
  const L = GD.parseLevel(levelStr), w = GD.playWorld(GD.makeWorld(L.objects, L.header));
  const r = itemsOf(w, events.slice().sort((p, q) => p.tick - q.tick));
  const total = r.items.reduce((s, i) => s + i.cost, 0);
  return { score: +r.v.score.toFixed(3), stars: r.v.stars != null ? +(+r.v.stars).toFixed(1) : null, label: r.v.label, parts: r.v.parts,
    itemsTotal: +total.toFixed(3), seconds: +r.seconds.toFixed(1), complete: r.done,
    sections: hardest(r.items, r.seconds, total, r.pctAt, opts.win || 5, 2) };
}

const git = a => { try { return cp.execFileSync("git", a, { cwd: ROOT, encoding: "utf8", windowsHide: true }).trim(); } catch (e) { return null; } };
const last = files => git(["log", "-1", "--format=%h", "--", ...files]);

function main() {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
  const win = +opt("win", 5);
  if (opt("level")) {   // a test on one of our levels
    const { readGdlvl } = require("./io.js"), lv = readGdlvl(opt("level"));
    const route = opt("route") ? JSON.parse(fs.readFileSync(opt("route"), "utf8")) : null;
    const ev = route && (route.events || (route.solution && route.solution.events)) || require("./planned.js").plannedEvents(lv.name, opt("level"));
    const t0 = Date.now(), m = measure(lv.levelStr, ev, { win });
    console.log(JSON.stringify(m, null, 1), (Date.now() - t0) / 1000 + " s"); return;
  }
  global.window = global;
  if (a[0] && !a[0].startsWith("--")) require(path.resolve(a[0]));
  else window.GD_LEVELS_LOCAL = fs.readdirSync(path.join(ROOT, "local")).filter(f => /^official_\d+\.json$/.test(f)).sort()
    .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, "local", f), "utf8"))).map(o => ({ name: `official ${o.n}: ${o.name.replace(/^official \d+: /, "")}`, level: o.level, solution: o.solution }));
  const only = opt("only") ? opt("only").split(",").map(Number) : null, out = opt("out", path.join(ROOT, "knowledge", "mains", "hard.json"));
  const res = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { note: "tools/mainhard.js: numbers only", levels: {} };
  res.stamps = { physics: last(["lib/physics.js", "lib/dual.js", "lib/objects.js"]), difficulty: last(["lib/difficulty.js", "lib/windows.js"]), route: last(["lib/natural.js", "tools/difficulty_solve.js"]) };
  for (const e of window.GD_LEVELS_LOCAL) {
    const m = /^official (\d+): ([^(]+)$/.exec(e.name); if (!m) continue;
    const n = +m[1]; if (only && !only.includes(n)) continue;
    if (!e.solution || !e.solution.ok) { console.log(n, "no clearing route"); continue; }
    const t0 = Date.now();
    try { res.levels[n] = { name: m[2].trim(), at: new Date().toISOString(), win, ...measure(e.level, e.solution.events, { win }), stamps: res.stamps }; }
    catch (err) { console.log(n, "failed:", String(err.message).split("\n")[0]); continue; }
    const L = res.levels[n];
    console.log(`${n} ${L.name}: v2 ${L.score} (${L.label}, ~${L.stars} stars) hardest ${L.sections.map(s => `${s.from}-${s.to} s ${s.modes.join("/")} ${Math.round(s.share * 100)}%`).join(", ")}  ${(Date.now() - t0) / 1000} s`);
    fs.writeFileSync(out, JSON.stringify(res, null, 1));   // each level as it finishes (peekable)
  }
}
if (require.main === module) main();
module.exports = { measure, hardest, itemsOf };
