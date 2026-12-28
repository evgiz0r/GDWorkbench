#!/usr/bin/env node
"use strict";
// node tools/pushon.js <c<id> | n> [...] [--from rows.jsonl] [--cap 5] [--jobs 2] [--dir local/tmp/pushon]
//   Levels the solver stopped in, pushed on for --cap minutes each by two searches in turn, each from where the other got: tools/wiggle.js (the last
//   turns moved against each other) and tools/beamroute.js (new presses). A pair of turns that gains nothing is tried again with portals allowed to
//   be passed by (--any: a decoy, only a GD play decides) and from further back. Starts from the furthest route in <dir>/c<id>.json, the rows'
//   file (tools/ladderreplay.js's format) or local/difficulty/. Writes <dir>/c<id>.json (the route) as it goes and one line per level to
//   <dir>/results.jsonl: {id, from, to, done, skips, why, block, mode, log}. Other people's levels: everything stays in local/.
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, ".."), LOCAL = path.join(ROOT, "local");
const a = process.argv.slice(2), val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, DIR = path.resolve(val("--dir", path.join(LOCAL, "tmp", "pushon"))), CAP = +val("--cap", 5) * 60;
fs.mkdirSync(DIR, { recursive: true });
const rows = val("--from") ? fs.readFileSync(val("--from"), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
const child = (t, args, cb) => { const p = cp.spawn(process.execPath, [path.join(__dirname, t), ...args], { cwd: ROOT, windowsHide: true }); let o = ""; p.stdout.on("data", d => o += d); p.stderr.on("data", d => o += d); p.on("close", () => cb(o)); };
if (a[0] === "--look") {   // one replay: how far, done, skips (its own process, so a big level's memory is given back)
  const { GD, readGdlvl } = require("./io.js"), key = a[1], L = /^c/.test(key) ? readGdlvl(path.join(LOCAL, "community", key.slice(1) + ".gdlvl")).level : GD.parseLevel(require("./difficulty_solve.js").levelText(+key));
  const w = GD.playWorld(GD.makeWorld(L.objects, L.header));
  const out = a.slice(2).map(f => { try { const ev = []; for (const e of JSON.parse(fs.readFileSync(f, "utf8")).events) if (typeof e === "number") ev.push({ type: "press", tick: e }, { type: "release", tick: e + 1 }); else ev.push(e); const r = GD.run(w, ev), k = GD.skipCheck(w, r.path, ev);
    return { f, pct: +(100 * GD.progressX(r.end) / w.endX).toFixed(2), done: !!(r.done && !r.dead), skips: k ? String(k.what || k.why || (k.o && k.o.id) || "a portal") : null, why: r.why, block: +(r.end.x / 30).toFixed(1), mode: r.end.mode, tick: r.end.tick }; } catch (e) { return { f, pct: -1, err: e.message }; } });
  process.stdout.write("LOOK" + JSON.stringify(out)); process.exit(0);
}
const look = (key, files) => new Promise(r => child("pushon.js", ["--look", key, ...files.filter(f => fs.existsSync(f))], o => { const i = o.indexOf("LOOK"); r(i < 0 ? [] : JSON.parse(o.slice(i + 4))); }));
async function one(key) {
  const row = rows.find(q => "c" + q.id === key || String(q.id) === key), my = path.join(DIR, key + ".json"), tmp = path.join(DIR, key + ".try.json"), log = path.join(DIR, key + ".txt"), t0 = Date.now(), K = /^c/.test(key) ? key : key.padStart(2, "0");
  let L = (await look(key, [my, row && path.join(LOCAL, row.file), path.join(LOCAL, "difficulty", K + ".json")].filter(Boolean))).sort((p, q) => q.pct - p.pct); if (!L.length || L[0].pct < 0) { console.log(key, "no route to start from"); return; }
  let b = L[0]; const from = b.pct; if (b.f !== my) fs.copyFileSync(b.f, my); let idle = 0, any = !!b.skips;
  for (let k = 0; !b.done && (Date.now() - t0) / 1000 < CAP - 15; k++) {
    const left = CAP - (Date.now() - t0) / 1000, secs = String(Math.round(Math.min(45, left))), back = String([300, 700, 1500][Math.min(2, idle >> 1)]);
    const o = await new Promise(r => k % 2 ? child("beamroute.js", [key, "--route", my, "--back", back, "--beam", "30", "--step", "2", "--secs", secs, "--out", tmp].concat(any ? ["--any"] : []), r) : child("wiggle.js", [key, "--route", my, "--back", back, "--secs", secs, "--out", tmp].concat(any ? ["--any"] : []), r));
    fs.appendFileSync(log, `--- ${k % 2 ? "beam" : "wiggle"} from ${b.pct}% back ${back}${any ? " any" : ""}\n${o.split("\n").slice(-6).join("\n")}\n`);
    const q = fs.existsSync(tmp) ? (await look(key, [tmp]))[0] : null; if (q && q.pct > b.pct + 0.05) { b = { ...q, f: my }; fs.renameSync(tmp, my); idle = 0; } else { idle++; if (idle >= 2) any = true; if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
  }
  const e = { id: /^c/.test(key) ? +key.slice(1) : +key, name: row && row.name, from, to: b.pct, done: b.done, skips: b.skips, why: b.why, block: b.block, mode: b.mode, tick: b.tick, secs: Math.round((Date.now() - t0) / 1000), at: new Date().toISOString() };
  fs.appendFileSync(path.join(DIR, "results.jsonl"), JSON.stringify(e) + "\n"); console.log(`${key} ${e.name || ""} ${from} -> ${b.done ? "CLEAR" : b.pct + "%"}${b.skips ? " (passes " + b.skips + " by)" : ""} ${b.done ? "" : b.mode + " " + b.why + " at block " + b.block} ${e.secs} s`);
}
(async () => { const V = ["--from", "--cap", "--jobs", "--dir"], keys = a.filter((x, i) => !x.startsWith("--") && !V.includes(a[i - 1])), list = keys.length ? keys : rows.filter(r => r.state === "dies").map(r => "c" + r.id); let i = 0;
  await Promise.all(Array.from({ length: +val("--jobs", 2) }, async () => { while (i < list.length) await one(list[i++]); })); console.log("PUSH DONE"); })();
