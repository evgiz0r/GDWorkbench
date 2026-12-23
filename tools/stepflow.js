#!/usr/bin/env node
// node tools/stepflow.js [--types stepcube,stepball,stepspider,steprobot] [--tiers normal,hard,insane] [--seeds 3] [--cols 72]
//        [--bpm 130] [--design '{"menu":{"dash":4}}'] [--label x] [--jobs 3] [--vs label]
//
// HOW THE CLICK-BY-CLICK GENERATOR'S PIECES PLAY, in the numbers of knowledge/levels/play_flow.md (tools/playflow.js measured
// them on real levels): dashes (seconds held, how long a late release stays safe, the press and jump into it), ball / spider
// moves (rows, moves a second, flat rolling), changes of gravity / size / speed inside the piece per 10 s, presses a second.
// Each piece streams a line to local/stepflow/<label>.jsonl; the summary per type comes after each one. --vs prints another
// label's summary beside it. Evgeni 2026-12-23: "the gameplay and the variety and the speed of changes", dashes "a bit too hard".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), DIR = path.join(__dirname, "..", "local", "stepflow"), TPS = 240;
const med = a => { a = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
const quiet = f => { const l = console.log, e = console.error; console.log = console.error = () => {}; try { return f(); } finally { console.log = l; console.error = e; } };

function piece(type, tier, seed, o) {
  const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), { GD } = require("./io.js"), t0 = Date.now();
  let z; try { z = quiet(() => SG.make(type, { cols: o.cols, seed, tier, bpm: o.bpm, design: JSON.parse(JSON.stringify(o.design || {})) })); } catch (e) { return { type, tier, seed, err: String(e.message).slice(0, 120) }; }
  const row = { type, tier, seed, ms: Date.now() - t0, cols: z.map[0].length, presses: (z.presses || []).length, acts: {} };
  for (const a of z.actions || []) row.acts[a.a] = (row.acts[a.a] || 0) + 1;
  const r = PR.replay(z, { GD, SJ: require("../lib/scenejoin.js") }, { raw: true }); row.ok = r.ok; if (!r.ok) return Object.assign(row, { dieCol: r.dieCol, why: r.why });
  const ev = []; for (const e of r.events) if (typeof e === "number") ev.push({ tick: e, type: "press" }, { tick: e + 1, type: "release" }); else ev.push(e);
  const P = GD.run(r.world, ev).path, R = require("./playflow.js").route(GD, r.world, ev, {});
  // the piece's own part: from its mode to its end
  const mode = z.mode, st = R.stretches.filter(s => s.mode === mode).sort((a, b) => b.secs - a.secs)[0]; if (st) row.move = { secs: st.secs, sweep: st.sweep, lo: st.sweepLo, hi: st.sweepHi, short: st.short, sweeps: st.sweeps, flat: st.flat, pps: st.pps };
  const n = { gravity: 0, size: 0, speed: 0 }; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (a.mode !== mode || b.mode !== mode) continue; if (!!a.mini !== !!b.mini) n.size++; if (a.sp !== b.sp) n.speed++; }
  for (const a of z.actions || []) if (/^portal/.test(a.a)) n.gravity++; row.changes = n; row.secs = st ? st.secs : R.secs;
  // calm against busy: clicks in sliding 1.5 s windows, the busiest and the quietest against the median one
  { const T = ev.filter(e => e.type === "press").map(e => e.tick / TPS), c = []; for (let t = T[0]; t + 1.5 <= T[T.length - 1] + 0.01; t += 0.25) c.push(T.filter(x => x >= t && x < t + 1.5).length); c.sort((a, b) => a - b); if (c.length > 3) row.energy = [c[0], med(c), c[c.length - 1]]; }
  if (R.dashes.length) { const E = require("./dashease.js").dashes(GD, r.world, ev); row.dashes = R.dashes.map((d, i) => ({ secs: d.secs, late: d.relLate, early: d.relEarly, jump: E[i] && E[i].jump, press: E[i] && E[i].press, release: E[i] && E[i].release })); }
  return row; }

function summary(rows) { const out = [], T = [...new Set(rows.map(r => r.type + " " + r.tier))];
  for (const t of T) { const R = rows.filter(r => r.type + " " + r.tier === t), K = R.filter(r => r.ok), M = K.map(r => r.move).filter(Boolean), D = K.flatMap(r => r.dashes || []), S = K.reduce((a, r) => a + (r.secs || 0), 0), C = k => K.reduce((a, r) => a + r.changes[k], 0);
    const f = (x, n = 2) => x == null ? "-" : (+x).toFixed(n);
    out.push(`${t.padEnd(18)} ${K.length}/${R.length} clear, ${f(med(R.map(r => r.ms)) / 1000, 1)} s | pps ${f(med(M.map(m => m.pps)))} sweep ${f(med(M.map(m => m.sweep)), 1)} (${f(med(M.map(m => m.lo)), 1)}-${f(med(M.map(m => m.hi)), 1)}) ${f(med(M.map(m => m.sweeps)))}/s flat ${f(med(M.map(m => m.flat)))} | changes/10s ${S ? f((C("gravity") + C("size") + C("speed")) / S * 10) : "-"} (grav ${C("gravity")} size ${C("size")} speed ${C("speed")})`
      + ` | 1.5 s: ${[0, 1, 2].map(i => f(K.reduce((a, r) => a + (r.energy ? r.energy[i] : 0), 0) / Math.max(1, K.filter(r => r.energy).length), 1)).join(" / ")} clicks`
      + (D.length ? ` | ${D.length} dashes ${f(med(D.map(d => d.secs)))} s, late safe ${f(med(D.map(d => d.release && d.release[1])), 0)} ms (min ${Math.min(...D.map(d => d.release ? d.release[1] : 0))}), early ${f(med(D.map(d => d.release && d.release[0])), 0)}, press ${f(med(D.map(d => d.press && Math.min(...d.press))), 0)}, jump ${f(med(D.map(d => d.jump && Math.min(...d.jump))), 0)}` : "")); }
  return out.join("\n"); }
const readRows = l => fs.readFileSync(path.join(DIR, l + ".jsonl"), "utf8").trim().split("\n").filter(Boolean).map(JSON.parse);
module.exports = { piece, summary };

if (require.main === module) { const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
  const o = { cols: +arg("cols", 72), bpm: +arg("bpm", 130), design: JSON.parse(arg("design", "{}")) }, label = arg("label", "run"), out = path.join(DIR, label + ".jsonl"), jobs = +arg("jobs", 3);
  if (arg("one")) { const [t, r, s] = arg("one").split(":"); console.log(JSON.stringify(piece(t, isNaN(+r) ? r : +r, +s, o))); return; }
  fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(out, ""); console.log("streaming to local/stepflow/" + label + ".jsonl");
  const Q = []; for (let s = 1; s <= +arg("seeds", 3); s++) for (const r of arg("tiers", "normal,hard,insane").split(",")) for (const t of arg("types", "stepcube,stepball,stepspider,steprobot").split(",")) Q.push([t, r, s].join(":"));
  const rows = []; let run = 0; const next = () => { while (run < jobs && Q.length) { const q = Q.shift(); run++;
    require("child_process").execFile(process.execPath, [__filename, "--one", q, "--cols", String(o.cols), "--bpm", String(o.bpm), "--design", JSON.stringify(o.design)], { windowsHide: true, maxBuffer: 1e8, env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }) }, (e, so) => { run--; const l = String(so).trim().split("\n").pop(); let r; try { r = JSON.parse(l); } catch (x) { r = { type: q.split(":")[0], tier: q.split(":")[1], seed: q.split(":")[2], err: String(e || "no output").slice(0, 200) }; } rows.push(r); fs.appendFileSync(out, JSON.stringify(r) + "\n");
      if (!Q.length && !run) { console.log(summary(rows)); if (arg("vs")) console.log("--- " + arg("vs") + "\n" + summary(readRows(arg("vs")))); } next(); }); } }; next(); }
