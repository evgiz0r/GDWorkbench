// node tools/floodladder.js [--ids 1,2 | --lists top1,rated,ladder,gauntlets] [--from-gauntlet 61 --to-gauntlet 128] [--secs 90] [--states 2500] [--jobs 2] [--dir local/ladder/flood] [--play run18 --batch 5] [--again] [--skip 3,4] [--on 6] [--dry]
//   A search that runs out of time while its ways still go on is not at a wall: it is carried on from there, up to --on times while each gains 0.3 % or more.
//   One that went by a portal is searched once more from before that portal, which it then must take (GRIEF 149992717: all dead at 49 % upside down; a gravity portal missed 1000 ticks before).
//   Every level of the four community lists GD has not cleared yet: its furthest saved route (none: from the start) carried on by tools/floodroute.js,
//   two at a time (each takes its heavy slot itself). One line per level in <dir>/results.jsonl the moment it is done: {id, name, from %, to %, done, why, by (a portal passed by)};
//   the route in <dir>/c<id>.json. A level already in results.jsonl is left out (--again: not), so a stopped run carries on.
//   --play R: (PC) each time --batch new clears are there, and at the end, tools/ladderplay.js plays them in GD as route R
//   (it waits until nobody uses the PC and no heavy job runs). A clear counts only by such a play. While a play can start or GD is open no new solve
//   starts; while somebody uses the PC solving goes on, at low priority.
// Other people's levels: everything stays in local/.
"use strict";
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, ".."), LAD = path.join(ROOT, "local", "ladder");
const a = process.argv.slice(2), val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, has = k => a.includes(k);
const rows = f => fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];

if (a[0] === "--best") {   // child: the furthest of a level's saved routes -> --out; prints its %
  const { GD } = require("./io.js"), w = require("./gdruns.js").world(a[1] + ".x"), D = val("--out"); let best = { x: 0, events: [] }; const t0 = Date.now();
  for (const f of a.slice(2, a.indexOf("--out"))) { if (Date.now() - t0 > 60e3) break; let ev; try { ev = JSON.parse(fs.readFileSync(f, "utf8")).events; } catch (e) { continue; } if (!Array.isArray(ev) || !ev.length) continue;
    ev = ev.flatMap(e => typeof e === "number" ? [{ tick: e, type: "press" }, { tick: e + 1, type: "release" }] : [e]); const r = GD.run(w, ev, { asGame: true }), e = r.path[r.path.length - 1], x = r.done && !r.dead ? 1e12 : GD.progressX(e); if (x > best.x) best = { x, events: ev, f }; }
  fs.writeFileSync(D, JSON.stringify({ n: "c" + a[1], events: best.events, src: best.f })); console.log(best.x === 1e12 ? 100 : (100 * best.x / w.endX).toFixed(1)); process.exit(0); }

function open() {   // the levels asked for that no GD play has cleared, with their names
  const K = path.join(ROOT, "knowledge", "levels"), out = new Map(), add = (id, name) => { if (!out.has(+id)) out.set(+id, name); }, want = val("--ids") ? null : val("--lists", "top1,rated,ladder,gauntlets").split(",");
  const top = require(path.join(K, "demonlist_top1.json")).levels.filter(l => l.kind === "top1" && l.onServer !== false), G = []; const seen = new Set();
  for (const g of require(path.join(K, "gauntlets.json")).gauntlets) g.levels.forEach((id, i) => { if (!seen.has(id)) { seen.add(id); G.push([id, `${g.name} #${i + 1}`]); } });
  const lad = [...fs.readFileSync(path.join(__dirname, "demonladder.js"), "utf8").matchAll(/\{ id: (\d+), name: "([^"]+)", tier/g)].map(m => [m[1], m[2]]), rated = require(path.join(K, "rated_ladder.json")).levels.map(l => [l.id, l.name]);
  const L = { top1: top.map(l => [l.id, l.name]), rated, ladder: lad, gauntlets: G.slice(+val("--from-gauntlet", 1) - 1, +val("--to-gauntlet", 1e9)) };
  if (want) for (const k of want) for (const [id, n] of L[k]) add(id, n); else { const N = new Map([].concat(...Object.values({ ...L, gauntlets: G })).map(([id, n]) => [+id, n])); for (const id of val("--ids").split(",")) add(id, N.get(+id) || id); }
  const cleared = new Set(rows(path.join(LAD, "plays.jsonl")).filter(p => p.outcome === "cleared").map(p => p.id));
  for (const D of [path.join(LAD, "gdruns"), path.join(ROOT, "knowledge", "ladder", "gdruns")]) if (fs.existsSync(D)) for (const f of fs.readdirSync(D)) { const id = +f.split(".")[0]; if (out.has(id) && !cleared.has(id)) try { if (/"outcome":"cleared"/.test(require("zlib").gunzipSync(fs.readFileSync(path.join(D, f))).toString("utf8", 0, 600))) cleared.add(id); } catch (e) { /* not a play */ } }
  for (const id of val("--skip", "").split(",")) cleared.add(+id);
  return [...out].filter(([id]) => !cleared.has(id));
}
function routesOf(id) { const dirs = [path.join(ROOT, "local", "difficulty"), path.join(ROOT, "knowledge", "ladder", "routes"), val("--dir", path.join(LAD, "flood"))], L = [];
  for (const base of [LAD, path.join(ROOT, "local", "demons")]) if (fs.existsSync(base)) for (const d of fs.readdirSync(base)) for (const s of ["", "routes", "far", "fl"]) dirs.push(path.join(base, d, s));
  for (const d of dirs) for (const s of [".json", ".clear.json", ".part.json"]) { const f = path.join(d, "c" + id + s); if (fs.existsSync(f)) L.push([f, fs.statSync(f).mtimeMs]); }
  return L.sort((p, q) => q[1] - p[1]).slice(0, 12).map(q => q[0]); }

if (require.main === module) (async () => {
  const DIR = path.resolve(val("--dir", path.join(LAD, "flood"))), RES = path.join(DIR, "results.jsonl"), done = new Set(has("--again") ? [] : rows(RES).map(r => r.id)), todo = open().filter(([id]) => !done.has(id)), all = todo.length, noFile = [];
  fs.mkdirSync(DIR, { recursive: true }); const sleep = s => new Promise(r => setTimeout(r, s * 1e3)), say = s => console.log(new Date().toTimeString().slice(0, 8), s);
  const run = (args, log) => new Promise(r => { const p = cp.spawn(process.execPath, args, { cwd: ROOT, windowsHide: true, env: { ...process.env, GDLM_HEAVY_PRIORITY: process.env.GDLM_HEAVY_PRIORITY || "low" } }); let o = ""; const f = log && fs.createWriteStream(log); for (const s of [p.stdout, p.stderr]) s.on("data", d => { o += d; if (f) f.write(d); }); p.on("close", () => { if (f) f.end(); r(o); }); });
  // hold back only while a play can really start: a ladderplay waits and nobody has touched the PC for a minute, or GD is (or just was) open. Somebody at the PC: solving goes on, at low priority
  const PS = `Add-Type 'using System;using System.Runtime.InteropServices;public class I{[StructLayout(LayoutKind.Sequential)]public struct L{public uint s;public uint t;}[DllImport("user32.dll")]public static extern bool GetLastInputInfo(ref L l);public static long Idle(){L l=new L();l.s=8;GetLastInputInfo(ref l);return (long)unchecked((uint)Environment.TickCount-l.t)/1000;}}'
$o=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'ladderplay\\.js' }).Count
$g=@(Get-Process GeometryDash -ErrorAction SilentlyContinue).Count
"$([I]::Idle()) $g $o"`; let gdAt = 0;
  const playing = () => { const [i, g, o] = cp.execFileSync("powershell", ["-NoProfile", "-Command", "-"], { input: PS + "\n", encoding: "utf8", windowsHide: true }).trim().split(/\s+/).slice(-3).map(Number); if (g) gdAt = Date.now(); return !!g || (o > 0 && (i >= 60 || Date.now() - gdAt < 90e3)); };
  if (has("--dry")) { console.log(all, "levels:", todo.map(q => q.join(" ")).join(", ")); return; }
  let n = 0, clears = [], plays = Promise.resolve();
  const play = async () => { const L = clears.splice(0); if (!L.length || !val("--play")) return; const f = path.join(DIR, `play_${Date.now()}.jsonl`); fs.writeFileSync(f, L.map(c => JSON.stringify({ id: c.id, name: c.name, state: "clears", file: path.relative(path.join(ROOT, "local"), path.join(DIR, `c${c.id}.json`)).replace(/\\/g, "/") })).join("\n") + "\n");
    say("to GD: " + L.map(c => c.name).join(", ")); say((await run([path.join(__dirname, "ladderplay.js"), ...L.map(c => String(c.id)), "--replay", f, "--route", val("--play")])).trim().split("\n").filter(l => /: GD |stopped/.test(l)).join("\n         ")); };
  const lane = async () => { while (todo.length) {
    if (process.platform === "win32" && playing()) { await sleep(20); continue; }
    const [id, name] = todo.shift(), lvl = path.join(ROOT, "local", "community", id + ".gdlvl"); if (!fs.existsSync(lvl)) { noFile.push(id); continue; }
    const start = path.join(DIR, `c${id}.start.json`), out = path.join(DIR, `c${id}.json`), t0 = Date.now(), from = parseFloat(await run([__filename, "--best", String(id), ...routesOf(id), "--out", start])) || 0; let to = from, fin = from === 100, why = "", by = "";
    // carried on while it runs out of time but still gains; opts: more arguments for the first go
    const search = async (src, was, out, opts) => { let r = { to: was, fin: false, why: "", by: "" };
      for (let k = 0; k < +val("--on", 6); k++) { const o = await run([path.join(__dirname, "floodroute.js"), "c" + id, "--route", src, "--states", val("--states", "2500"), "--secs", val("--secs", "90"), "--out", out, ...(k ? [] : opts)], path.join(DIR, `c${id}.log`));
        const m = /^(CLEARS|stops) at tick \d+ \(replayed: \d+\), ([\d.]+) %(.*) -> /m.exec(o); if (!m) { r.why = "no result: " + o.trim().split("\n").pop().slice(0, 160); break; }
        r = { fin: m[1] === "CLEARS", to: m[1] === "CLEARS" ? 100 : +m[2], why: (m[3].split("; passes by")[0] || "").slice(2, 160), by: (/passes by: (.*)/.exec(m[3]) || [])[1] || "" };
        if (r.fin || !/OUT OF TIME/.test(r.why) || r.to < was + 0.3) break; was = r.to; src = path.join(DIR, `c${id}.on.json`); fs.copyFileSync(out, src); while (process.platform === "win32" && playing()) await sleep(20); }
      return r; };
    if (fin) fs.copyFileSync(start, out); else { let r = await search(start, from, out, []);
      // it went by a portal: once more from 600 units before it, that one a must; kept when it gets further
      const at = /portal[^;]* at x (\d+)/.exec(r.by); if (!r.fin && at && +at[1] > 300) { const o2 = path.join(DIR, `c${id}.must.json`), q = await search(out, 0, o2, ["--from-x", String(+at[1] - 600), "--must", at[1]]); if (q.fin || q.to > r.to) { say(`   ${name}: through the portal it went by, x ${at[1]}: ${r.to} -> ${q.to} %`); r = q; fs.copyFileSync(o2, out); } }
      ({ to, fin, why, by } = r); }
    const row = { id, name, from, to, done: fin, why, by: by || undefined, secs: Math.round((Date.now() - t0) / 1000), at: new Date().toISOString() }; fs.appendFileSync(RES, JSON.stringify(row) + "\n"); say(`${++n}/${all} ${id} ${name}: ${from} -> ${fin ? "CLEARS" : to + " % " + why.split(",").slice(0, 2).join(",")}`); if (fin) clears.push(row);
    if (val("--play") && clears.length >= +val("--batch", 5)) plays = plays.then(play); } };
  await Promise.all(Array.from({ length: +val("--jobs", 2) }, lane)); await (plays = plays.then(play));
  say(`FLOOD DONE ${n} levels${noFile.length ? "; not on this PC: " + noFile.join(" ") : ""}`);
})();
module.exports = { open, routesOf };
