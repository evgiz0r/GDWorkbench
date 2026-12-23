// node tools/tickhash.js [level.gdlvl ...] [--taps N] [--out f.json] [--vs f.json] [--times] [--jobs N]
//   Is the sim still tick-exact after a speed change? Every level (default: levels/, levels/lab/, examples/) is run with the
//   plain GD.run (no run cache) on its planned presses (or none), plus N seeded random tap lists (default 3), and EVERY state of
//   every run is hashed (the whole state with sorted keys, undefined fields dropped, tick by tick). --out writes {level: [hash per route]}; --vs compares with an
//   earlier --out and prints each level whose path changed (exit 1). --times prints the tick rate (ticks per second of step()).
//   The levels are shared out over N processes (default: the cores less one); hashing the states is most of the time.
//   Made for PERF.md "One state shape" (2026-12-15): run --out before a physics speedup, --vs after.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
if (require.main === module) require("./heavy.js").claim();   // ~3 GB a job on the full Hellgate
// key order is not part of a state: hash sorted keys, undefined fields dropped
const canon = (o) => JSON.stringify(o, (k, v) => (v && typeof v === "object" && !Array.isArray(v)) ? Object.fromEntries(Object.keys(v).filter(q => v[q] !== undefined).sort().map(q => [q, v[q]])) : v);
process.env.GDLM_RUNCACHE = "0";
const { GD, readGdlvl } = require("./io.js");
const PL = require("./planned.js");
const ROOT = path.join(__dirname, "..");
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const TAPS = +(opt("--taps") || 3), OUT = opt("--out"), VS = opt("--vs");
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.gdlvl$/.test(e.name) ? [path.join(d, e.name)] : []) : [];
let files = a.filter((x, i) => /\.gdlvl$/.test(x) && !/^--/.test(a[i - 1] || "")).map(f => path.resolve(f));
if (!files.length) files = [...walk(path.join(ROOT, "levels")).filter(f => !/[\\/]archive[\\/]/.test(f)), ...walk(path.join(ROOT, "examples"))];
// a small seeded generator, so the random taps are the same on every run
const rng = seed => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const taps = (k, max) => { const r = rng(1000 + k), ev = []; let t = 5; while (t < max) { t += 20 + Math.floor(r() * 160); const d = 1 + Math.floor(r() * (r() < 0.3 ? 120 : 12)); ev.push({ tick: t, type: "press" }, { tick: t + d, type: "release" }); t += d; } return ev; };
const res = {}; let ticks = 0, ms = 0;
const JOBS = Math.min(files.length, +(opt("--jobs") || Math.max(1, require("os").cpus().length - 1))), PART = opt("--part");
if (JOBS > 1 && !PART) {   // the biggest files first, each child taking every Nth: about the same work each
  const cp = require("child_process"), tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "tickhash-"));
  const bySize = files.map(f => [f, fs.statSync(f).size]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
  Promise.all(Array.from({ length: JOBS }, (_, j) => new Promise((ok, no) => { const out = path.join(tmp, j + ".json");
    cp.spawn(process.execPath, [__filename, ...bySize.filter((_, i) => i % JOBS === j), "--taps", String(TAPS), "--part", out], { windowsHide: true, stdio: ["ignore", "inherit", "inherit"] })
      .on("close", (c, sig) => { if (c !== 0) return no(new Error("a part failed (" + (sig ? "stopped by " + sig + ", out of memory? try --jobs 2" : "exit " + c) + ")")); const r = JSON.parse(fs.readFileSync(out, "utf8")); Object.assign(res, r.res); ticks += r.ticks; ms += r.ms; ok(); }); })))
    .then(() => { fs.rmSync(tmp, { recursive: true, force: true }); done(); }, e => { console.error(String(e)); process.exit(1); });
} else {
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\/g, "/");
  try {
    const L = readGdlvl(f), lv = GD.parseLevel(L.levelStr), w = GD.makeWorld(lv.objects, lv.header);
    let pe = null; try { pe = PL.plannedEvents(L.name || "", f); } catch (e) { }
    const max = Math.min(GD.maxTicksOf(w), 40000);
    const routes = [pe || [], ...Array.from({ length: TAPS }, (_, k) => taps(k, max))];
    res[rel] = routes.map(ev => {
      const t0 = Date.now(), r = GD.run(w, ev); ms += Date.now() - t0; ticks += r.path.length;
      const h = crypto.createHash("md5"); for (const s of r.path) h.update(canon(s)); return h.digest("hex").slice(0, 12) + ":" + r.path.length;
    });
  } catch (e) { res[rel] = ["error " + String(e.message || e).slice(0, 80)]; }
  process.stdout.write(".");
}
if (PART) fs.writeFileSync(PART, JSON.stringify({ res, ticks, ms })); else done();
}
function done() {
console.log(`\n${Object.keys(res).length} levels, ${ticks} ticks in ${(ms / 1000).toFixed(1)} s` + (a.includes("--times") ? ` = ${Math.round(ticks / ms * 1000)} ticks/s` : ""));
const sorted = Object.fromEntries(Object.keys(res).sort().map(k => [k, res[k]]));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(sorted, null, 0));
if (VS) {
  const old = JSON.parse(fs.readFileSync(VS, "utf8")); let bad = 0;
  for (const k of Object.keys(old)) if (res[k] && JSON.stringify(res[k]) !== JSON.stringify(old[k])) { bad++; console.log("CHANGED " + k + "  " + old[k].join(" ") + "  ->  " + res[k].join(" ")); }
  console.log(bad ? `${bad} level(s) changed` : "all paths identical, tick for tick"); if (bad) process.exitCode = 1;
}
}
