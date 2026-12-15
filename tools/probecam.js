// probecam.js -- the player and GD's camera from a probe log, sampled at fixed level times.
// Usage: node tools/probecam.js <attempt.jsonl> [--from 0 --to 3 --step 0.05] [--also 10:10.5] [--json out.json]
//   Per sample: tick n, level time, player x / y (p[0], p[1]) and the per-tick position (p[8], p[9]), gravity flip,
//   mode, the tick's camera x / y, and from the nearest "objs" line at or before it (probe mod v0.8.0+ watch runs)
//   zoom, angle, camera offset x / y and time warp. Read only; GD not needed. (Planet lab start camera, 2026-12-15.)
const fs = require("fs");

function load(file) {
  const ticks = [], objs = [];
  let start = null;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.t === "tick") ticks.push(o);
    else if (o.t === "objs") objs.push(o);
    else if (o.t === "start") start = o;
  }
  return { start, ticks, objs };
}

function sample(log, from, to, step) {
  const out = [];
  let ti = 0, oi = -1;
  for (let k = 0; ; k++) {
    const t = +(from + k * step).toFixed(6);
    if (t > to + 1e-9) break;
    while (ti + 1 < log.ticks.length && log.ticks[ti + 1].lt <= t + 1e-7) ti++;
    const tk = log.ticks[ti];
    if (!tk) break;
    while (oi + 1 < log.objs.length && log.objs[oi + 1].n <= tk.n) oi++;
    const ob = oi >= 0 ? log.objs[oi] : null;
    const p = tk.p;
    out.push({
      t, n: tk.n, lt: tk.lt, x: p[0], y: p[1], px: p[8], py: p[9], rot: p[2], mode: p[3], flip: p[4],
      camX: tk.cam ? tk.cam[0] : null, camY: tk.cam ? tk.cam[1] : null,
      zoom: ob ? ob.cam[2] : null, angle: ob ? ob.cam[3] : null, offX: ob ? ob.cam[4] : null, offY: ob ? ob.cam[5] : null,
      tw: ob ? ob.tw : null, objsN: ob ? ob.n : null,
    });
  }
  return out;
}

function table(rows) {
  const f = (v, d) => (v == null ? "-" : (+v).toFixed(d));
  const head = "    t      n      x        y     camX     camY    zoom   angle    offX    offY  mode flip";
  return [head].concat(rows.map((r) => `${f(r.t, 2).padStart(5)} ${String(r.n).padStart(6)} ${f(r.px, 1).padStart(8)} ${f(r.py, 1).padStart(8)} ${f(r.camX, 1).padStart(8)} ${f(r.camY, 1).padStart(8)} ${f(r.zoom, 4).padStart(7)} ${f(r.angle, 2).padStart(7)} ${f(r.offX, 1).padStart(7)} ${f(r.offY, 1).padStart(7)} ${String(r.mode).padStart(5)} ${r.flip}`)).join("\n");
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const file = a[0];
  if (!file) { console.error("usage: node tools/probecam.js <attempt.jsonl> [--from s --to s --step s] [--also a:b] [--json out]"); process.exit(1); }
  const log = load(file);
  const step = +opt("--step", 0.05);
  const main = sample(log, +opt("--from", 0), +opt("--to", 3), step);
  const also = opt("--also", null);
  const ref = also ? sample(log, +also.split(":")[0], +also.split(":")[1], step) : null;
  console.log(table(main));
  if (ref) { console.log("\nsettled reference"); console.log(table(ref)); }
  const out = opt("--json", null);
  if (out) fs.writeFileSync(out, JSON.stringify({ log: require("path").basename(file), start: log.start, ticks: log.ticks.length, rows: main, ref }, null, 1) + "\n");
}
module.exports = { load, sample, table };
