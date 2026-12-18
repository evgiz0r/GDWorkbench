// node tools/roomsim.js <level.gdlvl | community id> <runs.events.json> [run index] [--from T] [--to T] [--every N] [--probe <log.jsonl>]
//   One run of a "runs" events file (probe.js play --events) replayed in the sim, its player (and player 2) printed tick by
//   tick over a window -- beside the probe log of the same run when --probe is given (the game's p / p2 per tick), so the
//   first tick where game and sim part shows at once. Built for GLUNGUS's minigame rooms (2026-12-18,
//   knowledge/levels/glungus_rooms.md); any level with a GD run. Debug knobs of lib/physics.js work with it
//   (GDLM_TPTRACE=1, GDLM_FIRETRACE=a,b). Light: one replay, no heavy slot.
const fs = require("fs"), path = require("path");
const G = require("../lib/physics.js"), GD = require("../lib/gd.js"), io = require("./io.js");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); if (i < 0) return d; const v = a[i + 1]; a.splice(i, 2); return v; };
const from = +opt("--from", 0), to = +opt("--to", 1e9), every = +opt("--every", 1), probe = opt("--probe", null);
let [src, runsFile, idx] = a;
if (!src || !runsFile) { console.log("usage: node tools/roomsim.js <level | id> <runs.json> [i] [--from T] [--to T] [--every N] [--probe log]"); process.exit(2); }
if (/^\d+$/.test(src)) src = path.join(__dirname, "..", "local", "community", src + ".gdlvl");
const L = GD.parseLevel(io.readGdlvl(src).levelStr), W = G.makeWorld(L.objects, L.header);
const J = JSON.parse(fs.readFileSync(runsFile, "utf8")), R = J.runs ? J.runs[+idx || 0] : J;
const ev = (R.events || R).filter(e => e.type === "press" || e.type === "release");
const r = G.run(W, ev);
const P = new Map();
// the probe log is read in chunks (a watched attempt runs to ~1 GB, past node's string limit)
if (probe) { const fd = fs.openSync(probe, "r"), buf = Buffer.alloc(1 << 24); let rest = "", n;
  const take = (l) => { if (!l.startsWith('{"t":"tick"')) return; const j = JSON.parse(l); if (j.n >= from && j.n <= to) P.set(j.n, j); };
  while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) { const lines = (rest + buf.toString("utf8", 0, n)).split("\n"); rest = lines.pop(); lines.forEach(take); }
  if (rest) take(rest); fs.closeSync(fd); }
const f = (v, d = 1) => v === undefined || v === null ? "-" : (+v).toFixed(d);
for (let t = from; t < r.path.length && t <= to; t += every) {
  const s = r.path[t]; if (!s) continue;
  let line = `${t}\tsim x ${f(s.x)} y ${f(s.y)} vy ${f(s.vy, 2)} ${s.mode}${s.mini ? " mini" : ""}${s.grounded ? " gr" : ""}${s.dualBand ? " dual" : ""}${(s.dir || 1) < 0 ? " rev" : ""}${s.split ? " split" : ""}`;
  if (s.p2) line += ` | p2 ${f(s.p2.x)} ${f(s.p2.y)} ${s.p2.mode || ""}`;
  const g = P.get(t);
  if (g) { const p = g.p; line += `\tgame x ${f(p[8])} y ${f(p[9] - 90)} vy ${f(p[2], 2)} ${p[3]}`;
    if (g.p2) line += ` | p2 ${f(g.p2[8])} ${f(g.p2[9] - 90)} ${g.p2[3]}`; }
  console.log(line);
}
console.log(`end: tick ${r.path.length - 1}, ${r.done ? "clears" : r.why || "alive"}${r.killer ? " killer " + r.killer.id + " @" + Math.round(r.killer.x) + "," + Math.round(r.killer.y) : ""}, x ${f(r.end.x)} y ${f(r.end.y)}`);
