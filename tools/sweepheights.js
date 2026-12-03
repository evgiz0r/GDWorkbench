// node tools/sweepheights.js <n | c<id>> --from <world x> [--fine] [--every K] [--to <world x>]
//   The solver's own sweep (GD.solveFrom, as difficulty_solve --resume runs it) from the saved route's state at world x
//   --from, with a trace: per 30-unit column, how many states the front held and the lowest / highest y among them. Set it
//   beside tools/envelope.js (every input sequence, coarse merge): a height the envelope reaches and the sweep never holds is
//   where the sweep's pruning lost the way. Built 2026-12-03 for Heaven And Hell's end wall (a one-block hole at the top).
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, unpack } = require("./io.js");
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
if (!args.length || opt("--from") == null) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
const n = args[0], X0 = +opt("--from"), X1 = opt("--to") != null ? +opt("--to") : Infinity;
const CID = /^c[0-9]+$/.test(n);
const L = GD.parseLevel(CID ? require("./io.js").readGdlvl(path.join(__dirname, "..", "local", "community", n.slice(1) + ".gdlvl")).levelStr
  : unpack(fs.readFileSync(path.join(require("./gdpaths.js").LEVELS, n + ".txt"), "utf8")));
const w = GD.makeWorld(L.objects, L.header);
const DF = path.join(process.cwd(), "local", "difficulty", CID ? n : String(n).padStart(2, "0"));
const r = JSON.parse(fs.readFileSync(fs.existsSync(DF + ".json") ? DF + ".json" : DF + ".part.json", "utf8"));
const q = GD.run(w, r.events);
let t = -1; q.path.forEach((s, i) => { if (t < 0 && GD.worldXY(s)[0] >= X0) t = i; });
if (t < 0) { console.log("the saved route never gets to world x " + X0); process.exit(1); }
let held = false; for (const e of r.events) { if (e.tick >= t) break; held = e.type === "press" ? true : e.type === "release" ? false : held; }
const cols = new Map();
const res = GD.solveFrom(w, q.path[t], { held, fine: args.includes("--fine"), every: opt("--every") ? +opt("--every") : undefined,
  trace: (tick, front) => { for (const nd of front) { const [x, y] = GD.worldXY(nd.s); if (x > X1) continue; const c = Math.floor(x / 30);
    const v = cols.get(c) || { n: 0, lo: 1e9, hi: -1e9 }; v.n = Math.max(v.n, front.length); v.lo = Math.min(v.lo, y); v.hi = Math.max(v.hi, y); cols.set(c, v); } } });
console.log(`from tick ${t}, world ${GD.worldXY(q.path[t]).map(Math.round)}, ${q.path[t].mode}, held ${held}: ${res.ok ? "CLEARS" : "stuck: " + (res.why || "") + " at " + (res.dieAt ? GD.worldXY(res.dieAt).map(Math.round) : "?")}`);
for (const c of [...cols.keys()].sort((a, b) => a - b)) { const v = cols.get(c); console.log(`  ${c * 30}: ${Math.round(v.lo)} .. ${Math.round(v.hi)}  (front ${v.n})`); }
