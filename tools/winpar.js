// tools/winpar.js -- a route's timing windows measured on several cores at once, with exactly the same numbers.
//   node tools/winpar.js <level.gdlvl> <route.json> [--jobs N] [--check]    time it (--check: against one core)
//   require("./winpar.js").warm(w, level, events, opts) -> { jobs, measured, ms } | null
// warm() measures every input's window in worker threads and puts the results into the world's own window cache
// (lib/difficulty.js), so the caller's usual measureWindows / inputWindows then finds them there: nothing else changes,
// and anything a worker could not measure is measured as before. It waits for the workers (no callbacks), so any
// synchronous tool can call it. `level` = { objects, header } the world w was built from, unchanged since.
// opts: jobs, min (fewest inputs worth it, 24), planOnly, fast, ticks (only these inputs).
// Workers: one per spare core, at most 8, and only as many as the free memory holds; GDLM_WINPAR=0 = off,
// GDLM_WINPAR=<n> = that many. They run at the priority of the job that started them (tools/heavy.js: idle).
"use strict";
const os = require("os"), v8 = require("v8"), path = require("path");
const { Worker, isMainThread, workerData, parentPort, receiveMessageOnPort, MessageChannel } = require("worker_threads");
const batchOf = n => n < 40 ? 1 : 4;   // inputs a worker takes at a time

if (!isMainThread && workerData && workerData.winpar) {
  const { sab, sig, port } = workerData, S = new Int32Array(sig);
  const send = m => { port.postMessage(m); Atomics.add(S, 1, 1); Atomics.notify(S, 1); };
  try {
    const { GD } = require("./io.js"), DF = require("../lib/difficulty.js");
    const job = v8.deserialize(Buffer.from(sab)), w = GD.makeWorld(job.objects, job.header), batch = batchOf(job.ticks.length);
    for (;;) {
      const i = Atomics.add(S, 0, 1) * batch;
      if (i >= job.ticks.length) break;
      DF.measureWindows(w, job.events, Object.assign({}, job.opts, { ticks: job.ticks.slice(i, i + batch) }));
    }
    send({ entries: DF.exportWindowCache(w).entries });
  } catch (e) { send({ error: String(e && e.stack || e) }); }
}

function jobsFor(n, objects) {
  const env = process.env.GDLM_WINPAR;
  if (env === "0") return 0;
  if (+env > 0) return Math.min(+env, Math.ceil(n / batchOf(n)));
  // cores other jobs keep busy are left to them (Linux tells how many; this thread sleeps while the workers run)
  const cores = (os.availableParallelism ? os.availableParallelism() : os.cpus().length), each = 0.25e9 + objects * 6000;
  const free = Math.max(2, Math.min(cores, Math.round(cores - os.loadavg()[0] + 1)));
  return Math.min(8, free, Math.floor((freeMem() - 1.5e9) / each), Math.ceil(n / batchOf(n)));
}
// os.freemem() on Linux leaves out the page cache, which a new process may use
function freeMem() {
  try { const m = /MemAvailable:\s+(\d+)/.exec(require("fs").readFileSync("/proc/meminfo", "utf8")); if (m) return +m[1] * 1024; } catch (e) { /* not Linux */ }
  return os.freemem();
}

function warm(w, level, events, opts) {
  opts = opts || {};
  const DF = require("../lib/difficulty.js"), t0 = Date.now();
  if (!isMainThread || !w || !level || !events) return null;
  let ticks = DF.actionsOf(events.slice().sort((a, b) => a.tick - b.tick)).map(a => a.tick);
  if (opts.ticks) { const only = new Set(opts.ticks); ticks = ticks.filter(t => only.has(t)); }
  if (ticks.length < (opts.min || 24)) return null;
  const jobs = opts.jobs || jobsFor(ticks.length, level.objects.length);
  if (jobs < 2) return null;
  const o = {}; for (const k of ["planOnly", "fast", "prevFree"]) if (opts[k] !== undefined) o[k] = opts[k];
  const buf = v8.serialize({ objects: level.objects, header: level.header, events, ticks, opts: o });
  const sab = new SharedArrayBuffer(buf.length); Buffer.from(sab).set(buf);
  const sig = new SharedArrayBuffer(8), S = new Int32Array(sig), ports = [], workers = [];
  for (let k = 0; k < jobs; k++) {
    const { port1, port2 } = new MessageChannel(); ports.push(port1);
    workers.push(new Worker(__filename, { workerData: { winpar: true, sab, sig, port: port2 }, transferList: [port2], execArgv: [], stdout: false }));
  }
  // workers report by a message and a counter; this thread sleeps on the counter
  let done = 0, measured = 0, error = null; const limit = opts.timeout || 30 * 60e3;
  while (done < jobs && Date.now() - t0 < limit) {
    const seen = Atomics.load(S, 1);
    for (const p of ports) for (let m; (m = receiveMessageOnPort(p));) { done++;
      if (m.message.error) error = m.message.error; else measured += DF.importWindowCache(w, { v: 1, entries: m.message.entries }); }
    if (done < jobs) Atomics.wait(S, 1, seen, 1000);
  }
  for (const x of workers) { x.unref(); x.terminate(); } for (const p of ports) p.close();
  if (error && process.env.GDLM_WINPAR_LOG) console.log("winpar: a worker failed: " + error);
  return { jobs, measured, ms: Date.now() - t0, error };
}
// lib/difficulty.js measureWindows' way in (GD.windowPool, set by tools/io.js): the world's own objects, when nothing was
// added to them since it was built
function pool(w, events, opts, ticks) {
  if (!w.objects || w.objects.length !== w.nObj) return null;
  return warm(w, { objects: w.objects, header: w.header }, events, Object.assign({}, opts, { ticks, min: 3 }));
}
module.exports = { warm, pool, jobsFor };

if (isMainThread && require.main === module) {
  const a = process.argv.slice(2), fs = require("fs"), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  if (!a[1]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 2).join("\n")); process.exit(1); }
  require("./heavy.js").claim();
  const { GD, readGdlvl } = require("./io.js"), DF = require("../lib/difficulty.js"), L = readGdlvl(path.resolve(a[0])).level;
  const j = JSON.parse(fs.readFileSync(a[1], "utf8")), ev = (j.events || j).slice().sort((x, y) => x.tick - y.tick);
  const go = par => { const w = GD.makeWorld(L.objects, L.header), t = Date.now(), r = par ? warm(w, L, ev, { jobs: +opt("--jobs") || 0 }) : null;
    const m = DF.measureWindows(w, ev, {}).map(x => [x.tick, x.lo, x.hi, x.ms, x.open, x.moved, x.fixedMs, x.prevShift]);
    console.log(`${par ? `${r ? r.jobs : 1} jobs` : "one core"}: ${m.length} windows in ${((Date.now() - t) / 1000).toFixed(1)} s${r && r.error ? "  worker error: " + r.error : ""}`); return JSON.stringify(m); };
  const p = go(true); if (a.includes("--check")) { const same = go(false) === p; console.log(same ? "same windows" : "DIFFERENT windows"); process.exit(same ? 0 : 1); }
}
