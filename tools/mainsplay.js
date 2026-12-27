// node tools/mainsplay.js [n ...] [--route roomy] [--idle 180] [--again] [--dry]   (PC only; no number: all 22)
//   The main levels' routes as git has them (knowledge/mains/routes.json) played once each in the real game by the probe mod: practice
//   mode, one launch at a time (tools/probe.js play official:N --events ... --launch), GD does not save. Needs no import first: the presses
//   come straight from git. Before each launch it waits until nobody has touched the PC for --idle s, GD is closed, no other probe play
//   runs and no heavy job holds a slot. Levels already played with this very route are left out (--again plays them too), so a stopped
//   run carries on where it was. Started for the easier routes of 2026-12-27 (DIFFICULTY.md "Hard for nothing"), which had cleared in
//   the simulation only. About 2 min a level (1:20-1:40 of play and the launch).
//   Each play: knowledge/mains/gdruns/NN.<route>.tsv.gz (numbers only, what tools/gdruns.js compares: `node tools/gdruns.js 6.roomy`), a line in
//   knowledge/mains/gdplays.jsonl, the raw log in local/mains/logs/. Commit knowledge/mains afterwards. Test: node tests/mainsplay.js
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), zlib = require("zlib"), crypto = require("crypto");
const ROOT = path.join(__dirname, ".."), K = path.join(ROOT, "knowledge", "mains"), LOGS = path.join(ROOT, "local", "mains", "logs"), two = n => String(n).padStart(2, "0");
const keyOf = events => crypto.createHash("sha1").update(events.map(e => e.tick + e.type[0]).join(" ")).digest("hex").slice(0, 10);
const lines = f => fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
const sleep = s => new Promise(r => setTimeout(r, s * 1000)), say = s => console.log(new Date().toISOString().slice(11, 19), s);

// one attempt's log as gdruns rows, and how it compares with the simulation's run of the same presses
function record(n, route, logf, events, dir = path.join(K, "gdruns")) {
  const { GD } = require("./io.js"), G = require("./gdruns.js"), r = require("./probe.js").read(logf), w = G.world(n), sim = GD.run(w, events, { asGame: true });
  if (!r.ticks.length) throw new Error("the log has no ticks");
  const change = new Map(events.map(e => [e.tick, e.type === "press" ? 1 : 0])); let held = 0, last = -1;
  const rows = r.ticks.map(t => { for (let i = last + 1; i <= t.n; i++) if (change.has(i)) held = change.get(i); last = t.n; const p = t.p;
    return [t.n, p[8].toFixed(4), p[9].toFixed(4), p[2].toFixed(3), p[3], p[4] ? -1 : 1, p[6] < 1 ? 1 : 0, p[7], held, "", t.rot ? t.rot[0] : ""].join("\t"); });
  const outcome = r.end && r.end.result === "complete" ? "cleared" : "died", tick = r.ticks[r.ticks.length - 1].n;
  const head = { log: path.basename(logf), level: n, route, outcome, tick, cols: "tick x y vy mode gravity mini speed held simrot gdrot", events };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${two(n)}.${route}.tsv.gz`), zlib.gzipSync("# " + JSON.stringify(head) + "\n" + rows.join("\n") + "\n", { level: 9 }));
  const parts = G.partings(sim, Object.assign({}, head, { rows: rowsOf(rows) })), f = parts[0], at = sim.path[Math.min(tick, sim.path.length - 1)];
  return { n, route, key: keyOf(events), outcome, tick, sec: +(tick / 240).toFixed(2), block: +(GD.worldXY(at)[0] / 30).toFixed(1), mode: at.mode, death: r.death || null, sim: sim.done ? "clears" : "dies " + (sim.path.length - 1),
    partings: parts.length, first: f ? { t: f.t, mode: f.gd.mode, dx: +f.dx.toFixed(2), dy: +f.dy.toFixed(2) } : null, at: new Date().toISOString() };
}
function rowsOf(rows) { const out = []; for (const l of rows) { const c = l.split("\t"); out[+c[0] - 1] = { x: +c[1], y: +c[2] - 90, vy: +c[3], mode: c[4], grav: +c[5] > 0 ? 1 : -1, mini: c[6] === "1", sp: +c[7], held: c[8] === "1" }; } return out; }

// seconds since a key or the mouse was touched, GD open, other probe plays / recorders (as tools/ladderplay.js asks)
const PS = `Add-Type 'using System;using System.Runtime.InteropServices;public class I{[StructLayout(LayoutKind.Sequential)]public struct L{public uint s;public uint t;}[DllImport("user32.dll")]public static extern bool GetLastInputInfo(ref L l);public static long Idle(){L l=new L();l.s=8;GetLastInputInfo(ref l);return (long)unchecked((uint)Environment.TickCount-l.t)/1000;}}'
$o=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'probe\\.js"?\\s+play|record\\.js' }).Count
$g=@(Get-Process GeometryDash -ErrorAction SilentlyContinue).Count
"$([I]::Idle()) $g $o"`;
const state = () => cp.execFileSync("powershell", ["-NoProfile", "-Command", "-"], { input: PS + "\n", encoding: "utf8", windowsHide: true }).trim().split(/\s+/).slice(-3).map(Number);
function heavyBusy() { const l = path.join(ROOT, "local"), d = path.join(fs.existsSync(l) ? fs.realpathSync(l) : l, "locks", "heavy"); if (!fs.existsSync(d)) return false;
  return fs.readdirSync(d).some(f => { const m = /^(\d+)\.json$/.exec(f); if (!m) return false; try { process.kill(+m[1], 0); return true; } catch { return false; } }); }

module.exports = { record, keyOf };
if (require.main === module) (async () => {
  const a = process.argv.slice(2), opt = (k, d) => a.includes(k) ? a[a.indexOf(k) + 1] : d, valued = new Set(["--route", "--idle"].flatMap(k => a.includes(k) ? [a.indexOf(k) + 1] : []));
  const route = String(opt("--route", "roomy")).replace(/\W/g, ""), IDLE = +opt("--idle", 180), PLAYS = path.join(K, "gdplays.jsonl");
  const want = a.filter((x, i) => /^\d{1,2}$/.test(x) && !valued.has(i)).map(Number), played = new Set(lines(PLAYS).map(p => p.n + ":" + p.key));
  const all = JSON.parse(fs.readFileSync(path.join(K, "routes.json"), "utf8")).levels.filter(r => r.events && r.events.length && (!want.length || want.includes(r.n)));
  const todo = all.filter(r => a.includes("--again") || !played.has(r.n + ":" + keyOf(r.events)));
  say(`${todo.length} to play${all.length > todo.length ? ` (${all.length - todo.length} played already)` : ""}: ${todo.map(r => `${r.n} ${r.name}`).join(", ")}`); if (a.includes("--dry")) return;
  const ATT = path.join(process.env.LOCALAPPDATA || "", "GeometryDash", "geode", "mods", "gdlm.probe", "attempts"); fs.mkdirSync(LOGS, { recursive: true });
  let lastEnd = 0, silent = 0, clears = 0, n = 0;
  for (const r of todo) {
    const events = r.events.map(e => ({ tick: e.tick, type: e.type })), ef = path.join(LOGS, `${two(r.n)}.${route}.events.json`); fs.writeFileSync(ef, JSON.stringify({ ok: true, events }));
    for (let told = 0; ;) { const [i, g, o] = state(), h = heavyBusy(), quiet = i >= IDLE || (lastEnd && i >= 20 && Date.now() - i * 1000 <= lastEnd + 5000);   // our own launch and quit reset the idle clock
      if (quiet && !g && !o && !h) break; if (Date.now() - told > 6e5) { say(`waiting: idle ${i} s, GD ${g ? "open" : "closed"}, other play ${o}, heavy job ${h ? "yes" : "no"}`); told = Date.now(); } await sleep(10); }
    const t1 = Date.now(), out = path.join(LOGS, `${two(r.n)}.${route}.txt`), fd = fs.openSync(out, "w");
    const c = await new Promise(ok => cp.spawn(process.execPath, [path.join(__dirname, "probe.js"), "play", "official:" + r.n, "--events", ef, "--launch"], { cwd: ROOT, windowsHide: true, stdio: ["ignore", fd, fd] }).on("exit", ok)); fs.closeSync(fd); lastEnd = Date.now(); n++;
    const at = fs.existsSync(ATT) ? fs.readdirSync(ATT).filter(f => f.endsWith(".jsonl") && fs.statSync(path.join(ATT, f)).mtimeMs > t1).sort() : [];
    if (!at.length) { say(`${r.n} ${r.name}: no log (exit ${c}): ${fs.readFileSync(out, "utf8").trim().split("\n").slice(-2).join(" / ")}`); if (++silent >= 2) { say("two plays without a log: stopped"); process.exit(4); } continue; }
    silent = 0; const keep = path.join(LOGS, `${two(r.n)}.${route}.jsonl`); fs.copyFileSync(path.join(ATT, at.pop()), keep);
    let q; try { q = record(r.n, route, keep, events); } catch (e) { say(`${r.n} ${r.name}: ${e.message}`); continue; }
    fs.appendFileSync(PLAYS, JSON.stringify({ name: r.name, ...q }) + "\n"); if (q.outcome === "cleared") clears++;
    say(`${r.n} ${r.name}: GD ${q.outcome === "cleared" ? "CLEARED" : `died at ${q.sec} s (block ${q.block}, ${q.mode})`} | sim ${q.sim} | ${q.first ? `${q.partings} parting(s), first at ${(q.first.t / 240).toFixed(2)} s ${q.first.mode} ${q.first.dx}, ${q.first.dy}` : "no parting"} | ${clears} of ${n} cleared`);
  }
  say(`PLAYS DONE: ${clears} of ${n} cleared`);
})();
