// node tools/ladderreplay.js [--ids 1,2] [--jobs 3] [--out local/ladder/replay.jsonl] [--fresh]
//   Every saved clear of a community level replayed on today's physics (no search), and what the four lists stand at: rated,
//   gauntlets, demon ladder, top 1s. A level may have several saved routes (local/difficulty/c<id>.clear.json and the mended /
//   solved ones under local/demons/run*/): the newest is played first, and an older one only when the newer does not clear.
//   A clear counts as CLEAN only when it takes every portal a player would meet (GD.skipCheck in the solver's own world).
//   Each level is one line in --out the moment it is done ({id, state: clean | skips | dies, file, tick, x, pct, why, killer, gd}); a
//   run carries on where it stopped (--fresh: from nothing). gd: how that level's plays in the real game ended (local/ladder/gdruns).
//   node tools/ladderreplay.js --totals [--out f]   only the totals and the dead ones, from the file
//   Routes solved in the cloud travel in git as knowledge/ladder/routes/c<id>.clear.json (our presses only, no level data);
//   c<id>.part.json there = how far an unsolved level gets. --partial: replay those instead (with an --out of its own), so
//   tools/ladderplay.js can play them in GD and show whether the game really ends where the simulation is stuck.
// Other people's levels: everything stays in local/.
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";   // a level ends where GD ends it: 40 past its last object (lib/physics.js ENDCUT)
const fs = require("fs"), path = require("path"), cp = require("child_process"), zlib = require("zlib");
const ROOT = path.join(__dirname, ".."), LOCAL = path.join(ROOT, "local");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

function lists() {
  const K = path.join(ROOT, "knowledge", "levels"), L = {};
  L.rated = require(path.join(K, "rated_ladder.json")).levels.map(l => ({ id: l.id, name: l.name }));
  L.gauntlets = []; const seen = new Set();
  for (const g of require(path.join(K, "gauntlets.json")).gauntlets) g.levels.forEach((id, i) => { if (!seen.has(id)) { seen.add(id); L.gauntlets.push({ id, name: `${g.name} #${i + 1}` }); } });
  L.ladder = [...fs.readFileSync(path.join(__dirname, "demonladder.js"), "utf8").matchAll(/\{ id: (\d+), name: "([^"]+)", tier/g)].map(m => ({ id: +m[1], name: m[2] }));
  L.top1 = require(path.join(K, "demonlist_top1.json")).levels.filter(l => l.kind === "top1" && l.onServer !== false).map(l => ({ id: l.id, name: l.name }));
  return L;
}

// every saved route of every level, newest first (the newest by its file's time)
function routes() {
  const out = new Map(), dirs = [path.join(LOCAL, "difficulty")], D = path.join(LOCAL, "demons");
  if (fs.existsSync(D)) for (const d of fs.readdirSync(D)) if (/^run\d+_(mend\d*|pass\d*|c)$/.test(d)) dirs.push(path.join(D, d));
  const W = path.join(LOCAL, "ladder"); if (fs.existsSync(W)) for (const d of fs.readdirSync(W)) if (/^run\d+$/.test(d)) for (const s of ["routes"]) dirs.push(path.join(W, d, s));
  dirs.push(path.join(ROOT, "knowledge", "ladder", "routes"));   // solved in the cloud: presses only
  const name = process.argv.includes("--partial") ? /^c(\d+)\.part\.json$/ : /^c(\d+)\.clear\.json$/;
  for (const d of dirs) if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) {
    const m = name.exec(f); if (!m) continue;
    const p = path.join(d, f); out.set(+m[1], (out.get(+m[1]) || []).concat({ p, t: fs.statSync(p).mtimeMs }));
  }
  for (const v of out.values()) v.sort((a, b) => b.t - a.t);
  return out;
}

function eventsOf(j) {
  const m = new Map();
  for (const e of j.events) { if (typeof e === "number") { m.set(e, "press"); if (!m.has(e + 1)) m.set(e + 1, "release"); } else m.set(e.tick, e.type); }
  return [...m].map(([tick, type]) => ({ tick, type })).sort((a, b) => a.tick - b.tick);
}

function play(id, files) {
  const { GD, readGdlvl } = require("./io.js"), f = path.join(LOCAL, "community", id + ".gdlvl");
  if (!fs.existsSync(f)) return { id, state: "no level" };
  const L = readGdlvl(f).level, w = GD.playWorld(GD.makeWorld(L.objects, L.header));
  let best = null; const seen = new Set();
  for (const file of files) {
    let ev; try { const j = JSON.parse(fs.readFileSync(file, "utf8")); ev = eventsOf(j); w.second = j.attempt === 2 || undefined; } catch (e) { continue; }
    const key = JSON.stringify(ev); if (seen.has(key)) continue; seen.add(key);
    const r = GD.run(w, ev), s = r.path[r.path.length - 1], k = r.done && !r.dead ? GD.skipCheck(w, r.path, ev) : null;
    const o = { id, state: r.done && !r.dead ? (k ? "skips" : "clean") : "dies", file: path.relative(LOCAL, file).replace(/\\/g, "/"), tick: r.path.length - 1, x: +GD.progressX(s).toFixed(1), y: +s.y.toFixed(1), mode: s.mode, pct: +(100 * GD.progressX(s) / w.endX).toFixed(1) };
    if (k) o.skipped = k.skipped || true;
    if (o.state === "dies") { o.why = s.why; const q = s.killer; if (q) o.killer = `${q.id} at ${Math.round(q.x)},${Math.round(q.y)}`; }
    const rank = { clean: 2, skips: 1, dies: 0 };
    if (!best || rank[o.state] > rank[best.state] || (o.state === "dies" && best.state === "dies" && o.pct > best.pct)) { if (best) o.older = true; best = o; }
    if (o.state === "clean") break;
  }
  best.routes = seen.size;
  return best;
}

// how each level's recorded plays in the real game ended: [{route, outcome, tick}]
function gdPlays() {
  const d = path.join(LOCAL, "ladder", "gdruns"), out = new Map();
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) {
    const m = /^(\d+)\.(\w+)\.tsv\.gz$/.exec(f); if (!m) continue;
    const h = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(d, f))).toString().split("\n", 1)[0].slice(2));
    out.set(+m[1], (out.get(+m[1]) || []).concat({ route: m[2], outcome: h.outcome, tick: h.tick }));
  }
  return out;
}

function totals(rows) {
  const L = lists(), R = new Map(rows.map(r => [r.id, r])), G = gdPlays(), inl = new Set(), won = id => (G.get(id) || []).some(g => g.outcome === "cleared");
  const line = (k, ids) => { const n = s => ids.filter(i => (R.get(i) || {}).state === s).length; return `${k}: ${n("clean")} of ${ids.length} clean (${ids.filter(won).length} cleared in the real game), ${n("skips")} pass a portal by, ${n("dies")} old clears die`; };
  for (const k in L) { L[k].forEach(l => inl.add(l.id)); console.log(line(k, L[k].map(l => l.id))); }
  const nm = new Map(Object.values(L).flat().map(l => [l.id, l.name])), rest = rows.filter(r => !inl.has(r.id));
  console.log(line("on no list", rest.map(r => r.id)));
  const say = r => `  ${r.id} ${nm.get(r.id) || ""}  ${r.pct}% t${r.tick} ${r.mode || ""} ${r.why || r.skipped || ""} ${r.killer || ""} | GD: ${(G.get(r.id) || []).map(g => `${g.route} ${g.outcome}${g.outcome === "died" ? " " + g.tick : ""}`).join(", ") || "never played"}`;
  for (const s of ["dies", "skips"]) { console.log(`\n${s}`); for (const r of rows.filter(r => r.state === s).sort((a, b) => b.pct - a.pct)) console.log(say(r)); }
  console.log("\nclean, never cleared in GD"); for (const r of rows.filter(r => r.state === "clean" && !won(r.id))) console.log(say(r));
  const bad = rows.filter(r => r.err || r.state === "no level"); if (bad.length) console.log("\nerrors", JSON.stringify(bad));
}

module.exports = { lists, routes, play, gdPlays };

if (require.main === module) {
  const OUT = path.resolve(arg("--out", path.join(LOCAL, "ladder", "replay.jsonl"))), read = () => fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
  if (process.argv.includes("--one")) { const id = +arg("--one"); console.log(JSON.stringify(play(id, (routes().get(id) || []).map(r => r.p)))); process.exit(0); }
  if (process.argv.includes("--totals")) { totals(read()); process.exit(0); }
  require("./heavy.js").claim();
  if (process.argv.includes("--fresh") && fs.existsSync(OUT)) fs.unlinkSync(OUT);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const only = arg("--ids", null), have = new Set(read().map(r => r.id)), R = routes(), ids = (only ? only.split(",").map(Number) : [...R.keys()]).filter(i => R.has(i) && !have.has(i));
  const one = id => new Promise(res => cp.execFile(process.execPath, [__filename, "--one", String(id), ...(process.argv.includes("--partial") ? ["--partial"] : [])], { windowsHide: true, maxBuffer: 1e8, timeout: 6e5 }, (e, so, se) => {
    let r; try { r = JSON.parse(so.trim().split("\n").pop()); } catch (x) { r = { id, state: "error", err: String(se || (e && e.message)).slice(-300) }; } res(r); }));
  let i = 0, n = 0;
  Promise.all(Array.from({ length: +arg("--jobs", 3) }, async () => { while (i < ids.length) { const r = await one(ids[i++]); fs.appendFileSync(OUT, JSON.stringify(r) + "\n"); console.log(`${++n}/${ids.length} ${r.id} ${r.state} ${r.pct || ""} ${r.why || r.err || ""}`); } }))
    .then(() => { console.log(""); totals(read()); });
}
