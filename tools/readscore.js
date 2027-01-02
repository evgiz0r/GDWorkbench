// node tools/readscore.js [--jobs 4] [--again]   -- WHAT A PLAYER HAS TO READ: along the measured play of each rated level (tools/ratedscore.js, its "ev"), what is on screen ahead,
//   what comes or moves only when he is there, orbs he must leave alone, jumps of the view. Numbers only -> local/rated/reading/<id>.json. tools/judgelab.js tries them in the judge.
// node tools/readscore.js one <id>
"use strict";
if (require.main === module && process.argv[2] !== "one") require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, ".."), SC = path.join(ROOT, "local", "rated", "scored"), OUT = path.join(ROOT, "local", "rated", "reading");
const AHEAD = 270, UP = 150, NEAR = 75, lg = x => Math.log10(1 + x), mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0, r3 = x => Math.round(x * 1000) / 1000;
// GD's view shows about 9 blocks ahead of the player and 5 up and down at zoom 1; zooms are left out
function read(id) {
  const { GD, readGdlvl } = require("./io.js"), d = JSON.parse(fs.readFileSync(path.join(SC, id + ".json"), "utf8")), L = readGdlvl(path.join(ROOT, "local", "community", id + ".gdlvl")), w = GD.playWorld(GD.makeWorld(L.level.objects, L.level.header));
  const P = GD.run(w, d.ev.map(e => ({ tick: e[0], type: e[1] === "p" ? "press" : "release", ...(e[2] ? { p2: true } : {}) }))).path; if (!P[P.length - 1].done) return { id, ok: false };
  const O = L.level.objects, kind = o => (GD.objInfo(o.id) || {}).kind || "";
  const K = O.map(kind), play = [], deco = [], orbs = []; O.forEach((o, i) => { if ((o.props || {})[121] === "1") return; if (K[i] === "hazard" || K[i] === "solid" || K[i] === "slope") play.push(i); else if (/orb|ring/.test(K[i])) orbs.push(i); else if (!/trigger/.test(K[i])) deco.push(i); });
  const C = 90, grid = a => { const m = new Map(); for (const i of a) { const c = Math.floor(O[i].x / C); (m.get(c) || m.set(c, []).get(c)).push(i); } return m; }, PLAYK = /^(hazard|solid|slope)$/, live = (w.dyn || []).filter(b => PLAYK.test(b.kind)), dy = new Set(live.map(b => b.i)), still = play.filter(i => !dy.has(i)), gs = grid(still), gd = grid(deco);
  const inBox = (m, x, y) => { let n = 0; for (let c = Math.floor(x / C); c <= Math.floor((x + AHEAD) / C); c++) for (const i of m.get(c) || []) { const o = O[i]; if (o.x >= x && o.x <= x + AHEAD && Math.abs(o.y - y) <= UP) n++; } return n; };
  const now = s => { const pc = new GD.PoseCache(new Map()); return live.map(b => { if (s.off && b.groups.some(k => s.off[k])) return null; const p = GD.poseOf(w, s, b.o, b.groups, b.rots, pc); return p ? [p[0], p[1]] : null; }); };
  const STEP = 60, back = 3, hist = [], playN = [], decoN = [], moved = [], popped = [], climb = []; let jumps = 0; const mirror = O.filter(o => o.id === 45).length;
  for (let t = 0; t < P.length; t += STEP) { const s = P[t], A = now(s); hist.push(A); let n = inBox(gs, s.x, s.y), mv = 0, pop = 0, old = hist[hist.length - 1 - back];
    A.forEach((q, k) => { if (!q) return; const dx = q[0] - s.x, dy = q[1] - s.y; if (dx >= 0 && dx <= AHEAD && Math.abs(dy) <= UP) n++; if (old && Math.abs(dx) < NEAR && Math.abs(dy) < NEAR) { if (!old[k]) pop = 1; else if (Math.hypot(q[0] - old[k][0], q[1] - old[k][1]) > 15) mv = 1; } });
    playN.push(lg(n)); decoN.push(lg(inBox(gd, s.x, s.y))); moved.push(mv); popped.push(pop); if (P[t + 240]) climb.push(Math.abs(P[t + 240].y - s.y) / 30); }
  for (let t = 1; t < P.length; t++) if (Math.abs(P[t].x - P[t - 1].x) > 60) jumps++;
  const used = new Set(); for (const s of P) for (const i of s.used || []) used.add(i); let idle = 0;
  for (const i of orbs) { const o = O[i]; if (used.has(i)) continue; for (let t = 0; t < P.length; t += 6) if (Math.abs(P[t].x - o.x) < 30 && Math.abs(P[t].y - o.y) < 30) { idle++; break; } }
  const min = P.length / 240 / 60, inv = play.filter(i => (O[i].props || {})[135] === "1").length / Math.max(1, play.length);
  return { id, ok: true, play: r3(mean(playN)), deco: r3(mean(decoN)), moved: r3(mean(moved)), popped: r3(mean(popped)), climb: r3(mean(climb)), jumps: r3(jumps / min), idle: r3(idle / min), inv: r3(inv), mirror: mirror ? 1 : 0, live: live.length };
}
if (require.main === module) { fs.mkdirSync(OUT, { recursive: true });
  if (process.argv[2] === "one") { const r = read(+process.argv[3]); fs.writeFileSync(path.join(OUT, r.id + ".json"), JSON.stringify(r)); console.log(JSON.stringify(r)); }
  else { const J = +(process.argv[process.argv.indexOf("--jobs") + 1] || 4) || 4, ids = fs.readdirSync(SC).map(f => f.replace(".json", "")).filter(i => fs.existsSync(path.join(ROOT, "local", "community", i + ".gdlvl")) && (process.argv.includes("--again") || !fs.existsSync(path.join(OUT, i + ".json"))) && /"ok":true/.test(fs.readFileSync(path.join(SC, i + ".json"), "utf8").slice(0, 200))); let n = 0, k = 0;
    const next = () => { if (k >= ids.length) return; const id = ids[k++]; cp.execFile(process.execPath, ["--max-old-space-size=3000", __filename, "one", id], { windowsHide: true, timeout: 90000 }, (e, o) => { console.log(`${++n}/${ids.length} ${e ? id + " failed " + String(e.message).slice(-150).replace(/\n/g, " ") : o.trim()}`); next(); }); }; for (let i = 0; i < J; i++) next(); } }
module.exports = { read };
