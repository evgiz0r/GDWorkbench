// node tools/ladderplay.js <id ...> | --new [--replay local/ladder/run14/replay.jsonl] [--route run14] [--idle 180] [--attempts 1] [--watch <group,...> --every 15 [--shots <tick,...>]] [--dry]   (PC only)
//   Saved community clears played once each in the real game by the probe mod, one launch at a time (tools/probe.js play file:, so
//   nothing is added to My Levels, GD does not save). Before each launch it waits until nobody has touched the PC for --idle s (its
//   own launch does not count), GD is closed, no other probe play runs and no heavy job holds a slot.
//   --watch: the mod also logs where the objects of those groups are, every N ticks ("objs" lines in the attempt; what does a moved board do in GD?).
//   --shots (with --watch): GD's own picture at those ticks, raw in the mod's shots folder (what the log has no number for: player 2's turn).
//   --new: every clean clear in the replay file whose level was never played; the four lists' levels first.
//   Before them the plays asked for in local/ladder/asked_plays.txt (a line "<id> <route name>", taken out once played): a level
//   played again to settle a question, inside a running batch (tools/ladderbatch.sh).
//   Each play: local/ladder/gdruns/<id>.<route>.tsv.gz (the format tools/gdruns.js compares), a line in local/ladder/plays.jsonl
//   ({id, route, outcome, tick, sim, first parting}), the raw log in local/ladder/logs/. Other people's levels: all of it stays in local/.
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";   // a level ends where GD ends it: 40 past its last object (lib/physics.js ENDCUT)
const fs = require("fs"), path = require("path"), cp = require("child_process"), zlib = require("zlib"), ROOT = path.join(__dirname, ".."), LAD = path.join(ROOT, "local", "ladder");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, IDLE = +arg("--idle", 180); let ROUTE = arg("--route", "run14").replace(/\W/g, "");
const ROUTE0 = ROUTE, ASKED = path.join(LAD, "asked_plays.txt"), asked = () => fs.existsSync(ASKED) ? fs.readFileSync(ASKED, "utf8").split("\n").map(l => l.trim().split(/\s+/)).filter(a => /^\d+$/.test(a[0]) && a[1]) : [];
// --second: the route is played as the second attempt, the first one gets no press. For levels that kill the first attempt on purpose (a compare on the attempt
// count, 3620 with key 476 = 5: Society 127323087, EXECUTION 151071450, Blissful Anguish 150410719); the simulation plays attempt 2 anyway
const SECOND = process.argv.includes("--second");
// --attempts N: up to N attempts in one launch, until one gets to the end; the one kept is the clear, else the longest. For a level that draws a part at random (Haunted #2 110398067:
// one of four modes at x 13755, so a route fits one attempt in four)
const ATTEMPTS = Math.max(1, +arg("--attempts", 1) || 1);
const ATT = path.join(process.env.LOCALAPPDATA || "", "GeometryDash", "geode", "mods", "gdlm.probe", "attempts"), REPLAY = path.resolve(arg("--replay", path.join(LAD, "replay.jsonl")));
const sleep = s => new Promise(r => setTimeout(r, s * 1000)), say = s => console.log(new Date().toISOString().slice(11, 19), s), rd = f => fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
const PS = `Add-Type 'using System;using System.Runtime.InteropServices;public class I{[StructLayout(LayoutKind.Sequential)]public struct L{public uint s;public uint t;}[DllImport("user32.dll")]public static extern bool GetLastInputInfo(ref L l);public static long Idle(){L l=new L();l.s=8;GetLastInputInfo(ref l);return (long)unchecked((uint)Environment.TickCount-l.t)/1000;}}'
$o=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'probe\\.js"?\\s+play|record\\.js' }).Count
$g=@(Get-Process GeometryDash -ErrorAction SilentlyContinue).Count
"$([I]::Idle()) $g $o"`;
const state = () => cp.execFileSync("powershell", ["-NoProfile", "-Command", "-"], { input: PS + "\n", encoding: "utf8", windowsHide: true }).trim().split(/\s+/).slice(-3).map(Number);
const heavyBusy = () => { const d = path.join(fs.realpathSync(path.join(ROOT, "local")), "locks", "heavy"); return fs.readdirSync(d).some(f => { const m = /^(\d+)\.json$/.exec(f); if (!m) return false; try { process.kill(+m[1], 0); return true; } catch (e) { return false; } }); };

function record(id, logf, events) {   // the attempt as gdruns rows + how it compares
  const { GD } = require("./io.js"), G = require("./gdruns.js"), r = require("./probe.js").read(logf), w = Object.assign(G.world(id + ".x"), SECOND ? { second: true } : null), sim = GD.run(w, events, { asGame: true }), T = r.ticks, m = new Map(events.filter(e => !e.p2).map(e => [e.tick, e.type === "press" ? 1 : 0])); let h = 0, last = -1;
  const rows = T.map(t => { for (let i = last + 1; i <= t.n; i++) if (m.has(i)) h = m.get(i); last = t.n; const p = t.p; return [t.n, p[8].toFixed(4), p[9].toFixed(4), p[2].toFixed(3), p[3], p[4] ? -1 : 1, p[6] < 1 ? 1 : 0, p[7], h, "", t.rot ? t.rot[0] : ""].join("\t"); });
  const outcome = r.end && r.end.result === "complete" ? "cleared" : "died", head = { log: path.basename(logf), level: +id, route: ROUTE, outcome, both: w.twoPlayer && !events.some(e => e.p2) ? true : undefined, attempt: SECOND ? 2 : undefined, tick: T[T.length - 1].n, cols: "tick x y vy mode gravity mini speed held simrot gdrot", events };
  fs.mkdirSync(path.join(LAD, "gdruns"), { recursive: true });
  fs.writeFileSync(path.join(LAD, "gdruns", `${id}.${ROUTE}.tsv.gz`), zlib.gzipSync("# " + JSON.stringify(head) + "\n" + rows.join("\n") + "\n", { level: 9 }));
  const run = G.load(`${id}.${ROUTE}`), f = G.partings(sim, run)[0];
  return { id, route: ROUTE, outcome, tick: head.tick, death: r.death || null, sim: sim.dead ? "dies " + (sim.path.length - 1) : "clears", first: f ? { t: f.t, mode: f.gd.mode, dx: +f.dx.toFixed(2), dy: +f.dy.toFixed(2) } : null, pct: +(100 * GD.progressX(sim.path[Math.min(head.tick, sim.path.length - 1)]) / w.endX).toFixed(1), at: new Date().toISOString() };
}

(async () => {
  const LR = require("./ladderreplay.js"), rows = new Map(rd(REPLAY).map(r => [r.id, r])), G = LR.gdPlays(), order = Object.values(LR.lists()).flat(), nm = new Map(order.map(l => [l.id, l.name]));
  let ids = process.argv.slice(2).filter((a, i, l) => /^\d{4,}$/.test(a) && !/^--/.test(l[i - 1] || "")).map(Number);
  // a level played before counts as played only when GD cleared it, or when its route file is no newer than the last play (2026-12-28: Acid #3's new clear was passed over)
  const playedThis = r => { const g = G.get(r.id); if (!g) return false; if (g.some(q => q.outcome === "cleared")) return true; const d = path.join(LAD, "gdruns"), t = Math.max(0, ...fs.readdirSync(d).filter(f => f.startsWith(r.id + ".")).map(f => fs.statSync(path.join(d, f)).mtimeMs)); return fs.statSync(path.join(ROOT, "local", r.file)).mtimeMs <= t; };
  if (process.argv.includes("--new")) { const c = [...rows.values()].filter(r => r.state === "clean" && !playedThis(r)).map(r => r.id); ids = [...new Set(order.map(l => l.id).filter(i => c.includes(i)).concat(c))]; ids = asked().map(a => +a[0]).concat(ids); }
  say(`${ids.length} to play: ${ids.map(i => `${i} ${nm.get(i) || ""}`).join(", ")}`); if (process.argv.includes("--dry")) return;
  for (const d of ["logs", "files"]) fs.mkdirSync(path.join(LAD, d), { recursive: true });
  let lastEnd = 0, n = 0;
  for (const id of ids) {
    const want = process.argv.includes("--new") && asked().find(a => +a[0] === id); ROUTE = want ? want[1].replace(/\W/g, "") : ROUTE0;
    if (want) fs.writeFileSync(ASKED, asked().filter(a => +a[0] !== id).map(a => a.join(" ") + "\n").join(""));
    const row = rows.get(id), src = JSON.parse(fs.readFileSync(path.join(ROOT, "local", row.file), "utf8")), ev = [];
    for (const e of src.events) if (typeof e === "number") ev.push({ tick: e, type: "press" }, { tick: e + 1, type: "release" }); else ev.push(e.p2 ? { tick: e.tick, type: e.type, p2: true } : { tick: e.tick, type: e.type });
    const ef = path.join(LAD, "files", `${id}.events.json`), lf = path.join(LAD, "files", `c${id}.gdlvl`); fs.writeFileSync(ef, JSON.stringify({ ok: true, both: !ev.some(e => e.p2) && /(^|,)kA10,1(,|;|$)/.test(require("./io.js").readGdlvl(path.join(ROOT, "local", "community", id + ".gdlvl")).level.header) || undefined, events: ev, runs: SECOND ? [{ events: [], ticks: 2400 }, { events: ev, ticks: ev[ev.length - 1].tick + 2400 }] : undefined, watch: arg("--watch", null) ? { groups: arg("--watch").split(",").map(Number), every: +arg("--every", 15), shots: arg("--shots", null) ? arg("--shots").split(",").map(Number) : undefined } : undefined }));
    const rec = zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(ROOT, "local", "community", id + ".gdlvl"), "latin1").trim().replace(/-/g, "+").replace(/_/g, "/"), "base64")).toString("utf8");
    const ren = rec.replace(/<k>k2<\/k><s>[^<]*<\/s>/, `<k>k2</k><s>GDLM c${id}</s>`); if (!ren.includes(`GDLM c${id}<`)) { say(`${id}: no name in its record, left out`); continue; }
    fs.writeFileSync(lf, zlib.gzipSync(Buffer.from(ren, "utf8")).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"));
    for (let told = 0; ;) { const [i, g, o] = state(), h = heavyBusy(), quiet = i >= IDLE || (lastEnd && i >= 20 && Date.now() - i * 1000 <= lastEnd + 5000);   // our own launch and quit reset the idle clock
      if (quiet && !g && !o && !h) break; if (Date.now() - told > 6e5) { say(`waiting: idle ${i} s, GD ${g ? "open" : "closed"}, other play ${o}, heavy job ${h ? "yes" : "no"}`); told = Date.now(); } await sleep(10); }
    const t1 = Date.now(), out = path.join(LAD, "logs", `${id}.${ROUTE}.txt`), fd = fs.openSync(out, "w");
    const c = await new Promise(r => cp.spawn(process.execPath, [path.join(__dirname, "probe.js"), "play", "file:" + lf, "--events", ef, "--launch", ...(ATTEMPTS > 1 ? ["--attempts", String(ATTEMPTS)] : [])], { cwd: ROOT, windowsHide: true, stdio: ["ignore", fd, fd] }).on("exit", r)); fs.closeSync(fd); lastEnd = Date.now();
    const at = fs.readdirSync(ATT).filter(f => f.endsWith(".jsonl") && fs.statSync(path.join(ATT, f)).mtimeMs > t1).sort();
    if (!at.length) { say(`${id}: no log (exit ${c}): ${fs.readFileSync(out, "utf8").trim().split("\n").slice(-2).join(" / ")}`); if (++n >= 2) { say("two plays without a log: stopped"); process.exit(4); } continue; } n = 0;
    const keep = path.join(LAD, "logs", `${id}.${ROUTE}.jsonl`); const len = f => { const s = fs.readFileSync(path.join(ATT, f), "utf8"), m = /"t":"end","n":(\d+),"result":"(\w+)"/.exec(s.slice(-2000)); return m ? +m[1] + (m[2] === "complete" ? 1e9 : 0) : s.length / 1e6; };
    if (ATTEMPTS > 1) { say(`${id}: ${at.length} attempts, ticks ${at.map(f => { const n = len(f); return n >= 1e9 ? `${n - 1e9} COMPLETE` : Math.round(n); }).join(", ")}`); at.sort((a, b) => len(a) - len(b)); }
    fs.copyFileSync(path.join(ATT, at.pop()), keep);
    let r; try { r = record(id, keep, ev); } catch (e) { say(`${id}: ${e.message}`); continue; }
    fs.appendFileSync(path.join(LAD, "plays.jsonl"), JSON.stringify({ name: nm.get(id) || null, ...r }) + "\n");
    say(`${id} ${nm.get(id) || ""}: GD ${r.outcome === "cleared" ? "CLEARED" : `died ${r.pct}% tick ${r.tick}`} | sim ${r.sim} | ${r.first ? `first parting t${r.first.t} ${r.first.mode} ${r.first.dx}, ${r.first.dy}` : "no parting"}`);
  }
  say("PLAYS DONE");
})();
