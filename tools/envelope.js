// node tools/envelope.js <n | c<id>> --from <world x> --to <world x> [--every K] [--lift <world x>] [--write]
//   --write: when a sequence gets through, save the route to it as local/difficulty/<n>.json (old file to local/tmp) for a --resume
//   A coarse "can anything get through" search on an official level's saved route (local/difficulty/NN.json): from the
//   route's state at world x --from, every press / hold sequence (button free every K ticks, default 4; states merged by
//   y to 2 units, vy to 1/3, held), until one reaches world x --to (prints its path) or all die. Prints the ENVELOPE: the
//   lowest and highest y alive per 30-unit column -- a flat cap is a band ceiling or floor, not a hazard -- and the
//   killers. --lift X: no band ceiling past world x X (does the band hide the way?). Cheap where tools/stuck.js's exact
//   merge runs out of memory (30 blocks back). Built 2026-12-01 for Dash's 3x ship at block 780 (PHYSICS.md).
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, unpack } = require("./io.js");
const SRC = require("./gdpaths.js").LEVELS;
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
if (!args.length || opt("--from") == null || opt("--to") == null) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
const n = args[0], X0 = +opt("--from"), X1 = +opt("--to"), K = +opt("--every", 4), LIFT = opt("--lift") != null ? +opt("--lift") : null;
const CID = /^c[0-9]+$/.test(n);   // c<id>: a downloaded community level (local/community/<id>.gdlvl), its raw solve or checkpoint
const L = GD.parseLevel(CID ? require("./io.js").readGdlvl(path.join(__dirname, "..", "local", "community", n.slice(1) + ".gdlvl")).levelStr : unpack(fs.readFileSync(path.join(SRC, n + ".txt"), "utf8")));
const w = GD.makeWorld(L.objects, L.header);
const DF = path.join(__dirname, "..", "local", "difficulty", CID ? n : String(n).padStart(2, "0"));
// the newer of the saved solve and a capped run's checkpoint (as tools/wallwhy.js): a capped run keeps only its .part.json
const PF = DF + ".part.json", FF = fs.existsSync(PF) && (!fs.existsSync(DF + ".json") || fs.statSync(PF).mtimeMs > fs.statSync(DF + ".json").mtimeMs) ? PF : DF + ".json";
const r = JSON.parse(fs.readFileSync(FF, "utf8"));
const q = GD.run(w, r.events);
let best = -1; q.path.forEach((s, i) => { if (GD.worldXY(s)[0] >= X0 && best < 0) best = i; });
if (best < 0) { console.log("the saved route never gets to world x " + X0); process.exit(1); }
const t = best, ev = new Map(r.events.map(e => [e.tick, e.type])); let held = false;
for (let k = 0; k < t; k++) { const e = ev.get(k); if (e === "press") held = true; if (e === "release") held = false; }
console.log(`from tick ${t}, world ${GD.worldXY(q.path[t]).map(Math.round)}, ${q.path[t].mode}`);
let front = [{ s: { ...q.path[t], used: q.path[t].used.slice() }, held, par: null }];
const env = {}, deaths = {};
for (let tick = 0; tick < 6000 && front.length; tick++) {
  const nx = new Map();
  for (const nd of front) for (const h of (nd.s.tick % K === 0 ? [false, true] : [nd.held])) {
    const s = { ...nd.s, used: nd.s.used.slice() };
    if (LIFT != null && GD.worldXY(s)[0] > LIFT) s.ceilY = Infinity;
    GD.step(w, s, { press: h && !nd.held, held: h });
    const [wx, wy] = GD.worldXY(s);
    if (s.dead) { const k = s.killer ? s.killer.id + " at " + Math.round(s.killer.x) + "," + Math.round(s.killer.y) : s.why; deaths[k] = (deaths[k] || 0) + 1; continue; }
    const c = Math.floor(wx / 30) * 30, v = env[c] || [1e9, -1e9]; env[c] = [Math.min(v[0], wy), Math.max(v[1], wy)];
    const m = { s, held: h, par: nd };
    if (wx >= X1 || s.done) {
      console.log(`REACHED world ${Math.round(wx)},${Math.round(wy)} after ${tick} ticks; path (x:y:held every 12 ticks):`);
      const p = []; for (let k = m; k; k = k.par) p.push([Math.round(GD.worldXY(k.s)[0]), Math.round(GD.worldXY(k.s)[1]), k.held ? 1 : 0].join(":"));
      console.log(p.reverse().filter((_, i) => i % 12 === 0).join(" "));
      if (args.includes("--write")) {   // the saved route to tick t, then the found presses: a route that gets past the wall
        const hs = []; for (let k = m; k && k.par; k = k.par) hs.push(k.held); hs.reverse();
        const evs = r.events.filter(e => e.tick < t); let h0 = held;
        hs.forEach((h, i) => { if (h !== h0) evs.push({ tick: t + i, type: h ? "press" : "release" }); h0 = h; });
        if (h0) evs.push({ tick: t + hs.length, type: "release" });
        const back = path.join(__dirname, "..", "local", "tmp", path.basename(FF).replace(/\.json$/, ".before-envelope.json"));
        fs.mkdirSync(path.dirname(back), { recursive: true }); fs.copyFileSync(FF, back);
        const outF = DF + ".json", old = fs.existsSync(outF) ? JSON.parse(fs.readFileSync(outF, "utf8")) : {};
        fs.writeFileSync(outF, JSON.stringify(Object.assign(old, { n: r.n || old.n, physics: r.physics || old.physics, events: evs, ok: false, envelope: { from: X0, to: X1, at: new Date().toISOString() } })));
        if (fs.existsSync(PF) && FF === PF) fs.renameSync(PF, back.replace(".before-envelope", ".part.before-envelope"));
        console.log(`wrote ${evs.length} events to ${outF} (was ${back}); carry on: difficulty_solve.js ${n} --resume --from ${Math.round(X1)}`);
      }
      process.exit(0);
    }
    const key = Math.round(wy / 2) + "," + Math.round(s.vy * 3) + "," + (h ? 1 : 0) + "," + s.mode + "," + s.grav;
    if (!nx.has(key)) nx.set(key, m);
  }
  front = [...nx.values()];
}
console.log("no sequence reaches world x " + X1 + "; envelope (world x: y low .. high):");
for (const c of Object.keys(env).map(Number).sort((a, b) => a - b)) console.log(`  ${c}: ${Math.round(env[c][0])} .. ${Math.round(env[c][1])}`);
console.log("killers: " + Object.entries(deaths).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, c]) => `${k} x${c}`).join("; "));
