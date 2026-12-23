#!/usr/bin/env node
// Command line tools run one after another in ONE warm worker, instead of a new node for each. A round of small tools over one spec
// (tools/handround.js) started node 17 times: each start read, compiled and warmed up the same make.js and physics again and built the
// same level from cold (1.3 s against 0.3 s warm, PERF.md "One section of a built level made again", 2026-12-23).
//   const P = require("./inproc.js").pool({ env, timeoutMs });
//   P.run(file, [args])            -> { status, stdout, stderr, secs }   the tool as `node file args` runs it (its main block, its exit code)
//   P.call(file, "name", [args])   -> { value } or { error }             one exported function, in the same warm worker
//   P.close()
// Both wait for the answer. A tool that goes over its time is stopped with its worker ({ status: null }) and the next one gets a new worker.
// Only for tools whose main block is synchronous. Test: node tests/inproc.js.
"use strict";
const { Worker, isMainThread, workerData, receiveMessageOnPort, MessageChannel } = require("worker_threads"), path = require("path");
const STACK_MB = 30;   // as node --stack-size=30000
const YOUNG_MB = 192;  // a replay is millions of short-lived states: with node's 48 MB a quarter of the time went to clearing them out

function pool(o) {
  o = o || {}; let w = null, port = null, flag = null;
  const stop = () => { if (w) { w.terminate(); w = port = flag = null; } };
  const start = () => {
    const ch = new MessageChannel(); flag = new Int32Array(new SharedArrayBuffer(4)); port = ch.port1;
    w = new Worker(__filename, { workerData: { port: ch.port2, flag }, transferList: [ch.port2], env: Object.assign({}, process.env, o.env), resourceLimits: { stackSizeMb: STACK_MB, maxOldGenerationSizeMb: o.heapMb || 6144, maxYoungGenerationSizeMb: YOUNG_MB } });
    w.unref(); port.unref(); };
  const ask = m => {
    if (!w) start(); const t = Date.now(); Atomics.store(flag, 0, 0); port.postMessage(m);
    const late = Atomics.wait(flag, 0, 0, o.timeoutMs || 240000) === "timed-out", r = late ? null : receiveMessageOnPort(port);
    if (!r) { stop(); return { status: null, stdout: "", stderr: "over its time", error: "over its time", secs: (Date.now() - t) / 1000 }; }
    return Object.assign(r.message, { secs: (Date.now() - t) / 1000 }); };
  return { run: (file, args) => ask({ file: path.resolve(file), args: (args || []).map(String) }), call: (file, fn, args) => ask({ file: path.resolve(file), fn, args: args || [] }), close: stop };
}
module.exports = { pool };

if (!isMainThread && workerData && workerData.flag) {
  const Module = require("module"), util = require("util"), { port, flag } = workerData, EXIT = Symbol("exit");
  const main = m => {   // the tool's own main block: require.main is the tool, process.argv its arguments, process.exit ends the tool only
    const out = [], err = [], keep = { log: console.log, error: console.error, warn: console.warn, exit: process.exit, argv: process.argv, w: process.stdout.write }; let status = 0;
    console.log = (...a) => { out.push(util.format(...a)); }; console.error = console.warn = (...a) => { err.push(util.format(...a)); };
    process.stdout.write = s => { out.push(String(s).replace(/\n$/, "")); return true; };
    process.exit = c => { const e = new Error("exit"); e[EXIT] = true; e.code = c == null ? process.exitCode || 0 : c; throw e; };
    process.argv = [process.execPath, m.file, ...m.args]; process.exitCode = undefined; delete require.cache[m.file];
    try { Module._load(m.file, null, true); status = process.exitCode || 0; }
    catch (e) { if (e && e[EXIT]) status = e.code; else { status = 1; err.push(e && e.stack || String(e)); } }
    finally { console.log = keep.log; console.error = keep.error; console.warn = keep.warn; process.exit = keep.exit; process.argv = keep.argv; process.stdout.write = keep.w; process.exitCode = undefined; delete require.cache[m.file]; }
    return { status, stdout: out.join("\n"), stderr: err.join("\n") }; };
  port.on("message", m => { let r;
    try { r = m.fn ? { value: require(m.file)[m.fn](...m.args) } : main(m); } catch (e) { r = { error: e && e.stack || String(e) }; }
    port.postMessage(r); Atomics.store(flag, 0, 1); Atomics.notify(flag, 0); });
}
