// node tools/probeparts.js <attempt.jsonl ...> [--since <ms>] [--dir <attempts folder>] [--n 3] [--min 0.4] [--out f.jsonl]
//   Where the game and today's sim part in a probe-mod attempt, with the ticks round each spot, short enough to read or send:
//   the attempt's own presses are played in the sim, and every stretch where the two are more than --min units apart is
//   listed (from, to, the largest gap) with the rows from 10 ticks before it to 4 after its start; for a death, the last 16
//   ticks and what the sim does there. --since: every playback attempt logged after that time instead of a list.
//   Rows: tick  game x y vy | sim x y vy  mode, up = gravity flipped, D = the button is down, g / s = the sim is on ground / a slope.
//   (tools/probe.js diff gives only the first parting; built 2026-12-24 for the 17 main levels played in GD.)
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), probe = require("./probe.js"), { GD } = require("./io.js");

function parts(file, o = {}) {
  const r = probe.read(file), st = r.start || {}, T = r.ticks, min = o.min || 0.4;
  const L = require("./shoot.js").levelOf(o.level || probe.whatOf(st.level)), lv = GD.parseLevel(L.levelStr), w = GD.playWorld(GD.makeWorld(lv.objects, lv.header));
  const ev = r.btn.filter(b => b.button === 1 && b.p1).map(b => ({ tick: b.n, type: b.down ? "press" : "release" }));
  const run = GD.run(w, ev), P = run.path.map(q => { const [x, y] = GD.worldXY(q); return { x, y, vy: q.vy, mode: q.mode, mini: !!q.mini, g: q.g, ground: !!q.onGround, slope: !!q.slope }; });
  // the log's per-tick position (p[8], p[9]) belongs to the sim's tick n + k: the k most of the first ticks agree on
  const cnt = {}; for (const t of T.slice(0, 600)) for (const k of [-2, -1, 0, 1]) { const q = P[t.n + k]; if (q && Math.abs(q.x - t.p[8]) < 0.001) cnt[k] = (cnt[k] || 0) + 1; }
  const k = +(Object.entries(cnt).sort((a, b) => b[1] - a[1])[0] || [-1])[0], dy = T[0].p[9] - P[0].y;
  const downAt = n => { let d = false; for (const e of ev) { if (e.tick > n) break; d = e.type === "press"; } return d; };
  const row = i => { const t = T[i], q = t && P[t.n + k]; if (!t) return null;
    return `${t.n}  ${t.p[8].toFixed(2)} ${(t.p[9] - dy).toFixed(2)} ${t.p[2].toFixed(3)} | ` + (q ? `${q.x.toFixed(2)} ${q.y.toFixed(2)} ${q.vy.toFixed(3)} ${q.g ? "g" : ""}${q.ground && !q.g ? "g" : ""}${q.slope ? "s" : ""}` : "-") +
      `  ${t.p[3]}${t.p[4] ? " up" : ""}${t.p[6] !== 1 ? " size " + t.p[6] : ""}${downAt(t.n) ? " D" : ""}`; };
  const rows = (a, b) => { const out = []; for (let i = Math.max(0, a); i <= Math.min(T.length - 1, b); i++) out.push(row(i)); return out; };
  const list = []; let cur = null;
  T.forEach((t, i) => { const q = P[t.n + k]; if (!q) return; const gx = t.p[8] - q.x, gy = t.p[9] - dy - q.y, far = Math.abs(gx) > min || Math.abs(gy) > min;
    if (far) { if (!cur) list.push(cur = { i, from: t.n, x: +t.p[8].toFixed(1), mode: t.p[3], gx: 0, gy: 0 }); cur.to = t.n; if (Math.abs(gx) > Math.abs(cur.gx)) cur.gx = +gx.toFixed(2); if (Math.abs(gy) > Math.abs(cur.gy)) cur.gy = +gy.toFixed(2); cur.gap = 0; }
    else if (cur && ++cur.gap > 24) cur = null; });
  const res = { level: st.level, file: path.basename(file), game: r.end ? r.end.result : "cut", ticks: T.length, sim: run.done ? "clears" : `dies at tick ${P.length - 1}`, k, dy: +dy.toFixed(2), apart: list.length,
    parts: list.slice(0, o.n || 3).map(({ i, gap, ...p }) => ({ ...p, rows: rows(i - 10, i + 4) })) };
  if (r.death) { res.death = r.death; res.last = rows(T.length - 16, T.length - 1); }
  return res;
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a.splice(i, 2)[1]; };
  const dir = opt("--dir", probe.defaultDir()), since = +opt("--since", 0), n = +opt("--n", 3), min = +opt("--min", 0.4), out = opt("--out", null);
  if (out) fs.writeFileSync(out, "");
  // (a log's name starts with the time it was opened)
  const list = since ? probe.files(dir).filter(f => +path.basename(f).split("_")[0] >= since) : a;
  if (!list.length) { console.error("usage: node tools/probeparts.js <attempt.jsonl ...> | --since <ms> [--n 3] [--min 0.4] [--out f.jsonl]"); process.exit(1); }
  for (const f of list) {
    let r; try { r = parts(f, { n, min }); } catch (e) { r = { file: path.basename(f), error: e.message }; }
    if (out) fs.appendFileSync(out, JSON.stringify(r) + "\n");
    if (r.error) { console.log(`${r.file}: ${r.error}`); continue; }
    console.log(`\n${r.level}  game ${r.game} (${r.ticks} ticks), sim ${r.sim}, apart ${r.apart} time(s)`);
    for (const p of r.parts) console.log(`  ticks ${p.from}-${p.to} from x ${p.x} (${p.mode}): up to x ${p.gx}, y ${p.gy}\n    ` + p.rows.join("\n    "));
    if (r.last) console.log(`  the death ${JSON.stringify(r.death)}\n    ` + r.last.join("\n    "));
  }
}
module.exports = { parts };
