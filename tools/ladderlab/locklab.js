// node tools/ladderlab/locklab.js make | read <attempt .jsonl> : how long does a move trigger's "lock to player x" (901, key 58) last in GD? Our own tiny level 900001901 in local/community/ (never in git,
// never in My Levels): the cube rolls hands-off; three stretches (1x speed, slow speed, slow in a dual), in each six blocks far overhead locked to him by triggers of 10 s (plain / in a group a stop trigger
// ends later / in a group only / with a second move over its end), 5 s and 12 s. Play: ladderplay.js 900001901 --watch <the groups make prints> --every 5; read prints when each block stops following him.
const { GD, readGdlvl } = require("../io.js"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..", ".."), ID = 900001901, F = path.join(ROOT, "local", "community", ID + ".gdlvl");
const KINDS = ["10 s plain", "10 s, stopped later", "5 s", "12 s", "10 s in a group", "10 s, a move over its end"], DUR = [10, 10, 5, 12, 10, 10];
const ST = [{ name: "1x", x: 300, v: 311.58 }, { name: "slow", x: 5700, v: 251.16 }, { name: "slow, dual", x: 10200, v: 251.16 }], END = 14900;
const objs = []; const add = (id, x, y, p = {}) => objs.push(Object.assign({ 1: id, 2: x, 3: y }, p));
ST.forEach((s, n) => KINDS.forEach((k, i) => { const g = n * 10 + i + 1, own = 100 + g, x = s.x;
  add(1, x, 900 + 60 * i, { 57: g, 64: 1, 67: 1 });
  add(901, x + 30, 900 + 60 * i, Object.assign({ 10: DUR[i], 28: 0, 29: 0, 30: 0, 36: 1, 51: g, 58: 1, 85: 2 }, i === 1 || i === 4 ? { 57: own } : {}));
  if (i === 1) add(1616, Math.round(x + 30 + 14 * s.v), 900, { 36: 1, 51: own });
  if (i === 5) add(901, Math.round(x + 30 + 9.5 * s.v), 900, { 10: 1, 28: 0, 29: 30, 30: 13, 36: 1, 51: g, 85: 2 }); }));
add(200, 5600, 45); add(286, 10100, 75); add(1, END, 15);
const groups = ST.flatMap((s, n) => KINDS.map((k, i) => n * 10 + i + 1));
if (process.argv[2] === "make") {
  const str = "kA2,0,kA3,0,kA4,0,kA6,0,kA7,0,kA8,0,kA10,0,kA11,0,kA13,0,kA18,0,kA22,0,kA23,0;" + objs.map(o => Object.entries(o).map(([a, b]) => a + "," + b).join(",") + ";").join("");
  const zlib = require("zlib"), enc = b => zlib.gzipSync(Buffer.from(b)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
  fs.writeFileSync(F, enc(`<?xml version="1.0"?><plist version="1.0" gjver="2.0"><dict><k>kCEK</k><i>4</i><k>k2</k><s>lock lab</s><k>k4</k><s>${enc(str)}</s><k>k21</k><i>2</i><k>k48</k><i>${objs.length}</i><k>k50</k><i>45</i></dict></plist>`));
  const L = readGdlvl(F).level, w = GD.makeWorld(L.objects, L.header), r = GD.run(w, []), e = r.path[r.path.length - 1]; console.log("simulation ends", e.tick, e.x.toFixed(0), e.why || "done"); console.log("--watch", groups.join(","));
  ends((t, g) => { const s = r.path[t - 1]; if (!s) return; const m = GD.posedObjects(w, s).find(q => String((q.o.props || {})["57"]) === String(g)); return m && { x: m.o.x, p: s.x }; }, r.path.length);
  fs.writeFileSync(path.join(ROOT, "local", "ladder", "run17", "keep", "locklab.json"), JSON.stringify({ n: "c" + ID, events: [{ type: "press", tick: 13000 }, { type: "release", tick: 13004 }] }));
}
function ends(at, N) { ST.forEach((s, n) => KINDS.forEach((k, i) => { const g = n * 10 + i + 1; let first = 0, last = 0, px = null; for (let t = 1; t <= N; t++) { const q = at(t, g); if (!q) continue; if (px !== null && Math.abs(q.x - px) > 0.01) { first = first || t; last = t; } px = q.x; }
  console.log(s.name.padEnd(11), k.padEnd(26), "follows from tick", first, "to", last, "=", ((last - first) / 240).toFixed(2), "s"); })); }
if (process.argv[2] === "read") { // an "objs" line: n = tick, o = [[group, id, uid, start x, start y, x, y, ...]] (mods/gdlm-probe/src/main.cpp)
  const by = {}; let N = 0; for (const l of fs.readFileSync(process.argv[3], "utf8").split("\n")) { if (!l.startsWith('{"t":"objs"')) continue; const j = JSON.parse(l); N = Math.max(N, j.n); for (const o of j.o) if (o[1] === 1) (by[j.n] = by[j.n] || {})[o[0]] = { x: o[5] }; }
  ends((t, g) => by[t] && by[t][g], N); }
