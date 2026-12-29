// node tools/fxvs.js <lab.probe.json> [attempt log .jsonl] [--shots] [--self] [--out <dir>]
//   Triggers and effects, the real game against the sim, tick by tick and in pictures (LABS.md "Trigger coverage";
//   Evgeni 2026-11-29: close the gaps so any effect can be used safely). Reads a lab's .probe.json (tools/triglab.js:
//   stations with their marker groups and moments) and the probe mod's log of its run (v0.8.0 "watch": an "objs" line a
//   frame -- every watched object's position, rotation, scale, opacity, on / off, plus the camera -- and "shot" lines).
//   Per station and object it lays the game over two sim models: PHYS = lib/physics.js posedObjects (where hitboxes are)
//   and VFX = lib/vfx.js (what the viewer draws: moves, turns, toggles, alpha, zoom, camera offset). A row DIFFers when a
//   position is off by more than 2 units, a turn by 2 degrees, scale / opacity by 5 %, or on / off disagrees; NOSIM where
//   the sim has no model (scale, random, camera angle). Streams each station's line the moment it is done:
//     local/fxvs/<lab>/results.jsonl  (one line per station + a running summary line)
//     local/fxvs/<lab>/index.html     (the table, and with --shots the game's frame beside the sim's render of the same
//                                      tick, with an overlay slider; RobTop's art is in both: local only, never published)
//   --shots: turn the mod's raw frames into PNGs (ffmpeg) and render the sim at the same ticks (tools/shoot.js, heavy).
//   --lag k: compare the game's log step n with the sim's tick n - k (default 1, as labvs.js); --node: the drawn node's
//            position instead of m_position (it lags by a frame)
//   --seed N: the random triggers' branch (lib/physics.js randPick); default: the seed whose branches match the game's
//   --self:  no game log: the "game" is the vfx sim itself (checks this tool end to end; every row must AGREE except
//            the PHYS / VFX split, which is real). tests/fxvs.js runs it.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const io = require("./io.js"), GD = io.GD; GD.VFX = GD.VFX || require("../lib/vfx.js").VFX;
const args = process.argv.slice(2), has = k => args.includes(k), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const NODE = has("--node"), LAG = +(opt("--lag") || 1);   // the sim's tick for the game's log step n: n - LAG
const TPS = 240, TOL = { pos: 2, rot: 2, sc: 0.05, op: 0.05 };

function groupsOf(o) { const g = o.props && o.props[57]; return g ? String(g).split(".").map(Number).filter(n => n > 0) : []; }

// the sim side: the level, its zero-press (or saved) run, both models at any tick
function simOf(J, lvlFile, seed = 0) {
  const L = io.readGdlvl(lvlFile), w = GD.makeWorld(L.level.objects, L.level.header);
  L.level.rseed = w.rseed = seed;   // random triggers (1912): which branch (lib/physics.js randPick)
  const ev = J.events || [], run = GD.run(w, ev), P = run.path, V = GD.VFX.build(L.level, P, null);
  const base = { col: {}, alpha: {}, zoom: 1 };
  const phys = k => { const m = new Map(); for (const q of GD.posedObjects(w, P[Math.max(0, Math.min(P.length - 1, k))])) m.set(q.i, q); return m; };
  const vfx = k => GD.VFX.stateAt(V, Math.max(0, k) / TPS, base);
  return { L, w, P, V, phys, vfx, objs: L.level.objects };
}

// one object of the sim at tick k, in both models: {phys: {x,y,rot,off}, vfx: {x,y,rot,off,op,sc}}
function simObj(S, i, pm, st) {
  const o = S.objs[i], gs = groupsOf(o), q = pm.get(i);
  const phys = q ? { x: q.o.x, y: q.o.y, rot: q.o.rot || 0, off: q.off } : { x: o.x, y: o.y, rot: o.rot || 0, off: false };
  // as the viewer draws it: physics-only motions (vfx physGroups) from the physics pose, the rest from vfx
  const p = S.V.physIdx && S.V.physIdx.includes(i) ? (q ? (q.off ? null : q.o) : o) : GD.VFX.pose(S.V, st, o, i);
  let op = 1; for (const g of gs) if (st.alpha[g] != null) op *= st.alpha[g];
  const sc = p && p.props && p.props["128"] !== undefined && p !== o ? +p.props["128"] / (+(o.props || {})["128"] || +(o.props || {})["32"] || 1) : 1;
  const vfx = p ? { x: p.x, y: p.y, rot: p.rot || 0, off: false, op, sc } : { x: o.x, y: o.y, rot: o.rot || 0, off: true, op, sc: 1 };
  return { phys, vfx };
}

// the game's objects -> level object indices: same id, same start x, start y = level y + dy (GD's node space has the
// ground at 90; found from the data, not assumed)
function matcher(S) {
  const byId = new Map();
  S.objs.forEach((o, i) => { if (!byId.has(o.id)) byId.set(o.id, []); byId.get(o.id).push(i); });
  const cache = new Map(); let dy = null;
  return function (g, id, uid, sx, sy) {
    const key = g + "|" + uid + "|" + sx + "|" + sy;
    if (cache.has(key)) return cache.get(key);
    const c = (byId.get(id) || []).filter(i => Math.abs(S.objs[i].x - sx) < 1 && groupsOf(S.objs[i]).includes(g));
    let best = -1, bd = 1e9;
    for (const i of c) { const d = dy == null ? Math.min(Math.abs(sy - S.objs[i].y), Math.abs(sy - 90 - S.objs[i].y)) : Math.abs(sy - dy - S.objs[i].y); if (d < bd) { bd = d; best = i; } }
    if (best >= 0 && dy == null) dy = Math.abs(sy - S.objs[best].y) < Math.abs(sy - 90 - S.objs[best].y) ? 0 : 90;
    const r = best >= 0 && bd < 3 ? { i: best, dy } : null;
    cache.set(key, r);
    return r;
  };
}

// the game log: objs lines (or, --self, the vfx sim written as if it were the game)
function gameLog(J, S, logFile) {
  if (!logFile) {
    const watch = new Set(J.watch.groups), out = [];
    for (let n = 4; n < S.P.length; n += 4) {
      const st = S.vfx(n - 1), pm = S.phys(n - 1), o = [];
      S.objs.forEach((ob, i) => { for (const g of groupsOf(ob)) if (watch.has(g) && ![901, 1346, 1347, 1049, 1268, 1616, 2067, 1007, 1912, 1006, 899].includes(ob.id)) {
        const v = simObj(S, i, pm, st).vfx; o.push([g, ob.id, i, ob.x, ob.y + 90, v.x, v.y + 90, v.x, v.y + 90, v.rot, v.sc, v.sc, Math.round(v.op * 255), 1, v.off ? 1 : 0]); } });
      out.push({ t: "objs", n, lt: n / TPS, cam: [0, 0, st.zoom || 1, 0, (st.camOff || [0, 0])[0], (st.camOff || [0, 0])[1]], tw: 1, o });
    }
    return { objs: out, shots: [], end: { result: "self" }, file: "(self: the vfx sim)" };
  }
  const lines = fs.readFileSync(logFile, "utf8").split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  return { objs: lines.filter(l => l.t === "objs"), shots: lines.filter(l => l.t === "shot"), end: lines.find(l => l.t === "end"), file: logFile };
}

const r2 = v => Math.round(v * 100) / 100;
function compare(J, S, G, outDir) {
  const match = matcher(S), res = path.join(outDir, "results.jsonl");
  fs.writeFileSync(res, "");
  const rows = [];
  let done = 0, diffs = 0, nosim = 0, nodata = 0;
  for (const st of J.stations) {
    const [k0, k1] = st.span || [0, S.P.length], gset = new Set(st.groups);
    const per = new Map();   // object index -> worst diffs
    const cam = { zoom: 0, off: 0, angle: 0, n: 0 };
    let first = null;
    for (const L of G.objs) {
      if (L.n < k0 || L.n > k1) continue;
      const k = L.n - LAG, pm = S.phys(k), vs = S.vfx(k);
      // the camera: zoom and offset against vfx; the angle has no model (the viewer does not turn the camera)
      if (L.cam) {
        cam.zoom = Math.max(cam.zoom, Math.abs((L.cam[2] || 1) - (vs.zoom || 1)));
        cam.off = Math.max(cam.off, Math.hypot((L.cam[4] || 0) - (vs.camOff || [0, 0])[0], (L.cam[5] || 0) - (vs.camOff || [0, 0])[1]));
        cam.angle = Math.max(cam.angle, Math.abs(L.cam[3] || 0)); cam.n++;
      }
      for (const a of L.o) {
        const [g, id, uid, sx, sy, x, y, nx, ny, rot, scx, scy, op, vis, off] = a;
        if (!gset.has(g)) continue;
        const m = match(g, id, uid, sx, sy); if (!m) continue;
        // m_position (x, y): where the game has the object this step; the node (nx, ny) is redrawn once per 60 fps frame and
        // trails it by up to 3 steps (GDLM 82's first run, 2026-11-29), so the node is used only by --node
        const sim = simObj(S, m.i, pm, vs), gx = NODE ? nx : x, gy = (NODE ? ny : y) - m.dy, gop = op / 255;
        // opacity and visibility only well inside the view: GD fades objects in and out at the screen's edges (its
        // enter / exit fade), which no trigger does
        const inView = L.cam && x > L.cam[0] + 120 && x < L.cam[0] + 400;
        let d = per.get(m.i);
        if (!d) per.set(m.i, d = { sx0: scx / sim.vfx.sc || 1, sy0: scy / sim.vfx.sc || 1, i: m.i, id, g, phys: { pos: 0, rot: 0, off: 0 }, vfx: { pos: 0, rot: 0, off: 0, op: 0 }, sc: 0, at: {} });
        for (const kind of ["phys", "vfx"]) {
          const s = sim[kind], dp = Math.hypot(gx - s.x, gy - s.y), dr = Math.abs((((rot - s.rot) % 360) + 540) % 360 - 180);
          const doff = (off ? 1 : 0) !== (s.off ? 1 : 0) ? 1 : 0;
          if (dp > d[kind].pos) { d[kind].pos = dp; d.at[kind] = { n: L.n, game: [r2(gx), r2(gy), r2(rot)], sim: [r2(s.x), r2(s.y), r2(s.rot)] }; }
          d[kind].rot = Math.max(d[kind].rot, dr); d[kind].off = Math.max(d[kind].off, doff);
          if (kind === "vfx" && inView) d.vfx.op = Math.max(d.vfx.op, Math.abs(gop - s.op));
          if (first === null && (dp > TOL.pos || dr > TOL.rot || doff)) first = { n: L.n, kind, obj: m.i };
        }
        // against the scale it was first seen at: an object built at scale 7 is not a difference (a scale trigger is)
        d.sc = Math.max(d.sc, Math.abs(scx / d.sx0 - sim.vfx.sc), Math.abs(scy / d.sy0 - sim.vfx.sc));
      }
    }
    const objs = [...per.values()];
    const bad = (d, kind) => d[kind].pos > TOL.pos || d[kind].rot > TOL.rot || d[kind].off;
    const verdict = kind => !objs.length ? "NO DATA" : objs.some(d => bad(d, kind)) ? "DIFF" : "agree";
    const row = { n: st.n, name: st.name, note: st.note, sim: st.sim, objects: objs.length, phys: verdict("phys"), vfx: verdict("vfx"),
      worst: { phys: r2(Math.max(0, ...objs.map(d => d.phys.pos))), vfx: r2(Math.max(0, ...objs.map(d => d.vfx.pos))),
        rot: r2(Math.max(0, ...objs.map(d => Math.max(d.phys.rot, d.vfx.rot)))), op: r2(Math.max(0, ...objs.map(d => d.vfx.op))), scale: r2(Math.max(0, ...objs.map(d => d.sc))) },
      cam: cam.n ? { zoom: r2(cam.zoom), off: r2(cam.off), angle: r2(cam.angle) } : null, first,
      objs: objs.map(d => ({ i: d.i, id: d.id, g: d.g, phys: { pos: r2(d.phys.pos), rot: r2(d.phys.rot), off: d.phys.off }, vfx: { pos: r2(d.vfx.pos), rot: r2(d.vfx.rot), off: d.vfx.off, op: r2(d.vfx.op) }, scale: r2(d.sc), at: d.at })) };
    if (row.worst.scale > TOL.sc) row.scale = "game scales it" + (st.sim === "none" ? " (NOSIM)" : " (DIFF: the sim does not)");
    if (row.worst.op > TOL.op) row.vfx = "DIFF";
    if (row.cam && (row.cam.zoom > 0.02 || row.cam.off > TOL.pos)) row.vfx = "DIFF";
    if (row.cam && row.cam.angle > 1) row.camAngle = "game turns the camera " + row.cam.angle + " deg (NOSIM: no camera angle in the sim)";
    if (st.sim === "none") row.verdict = "NOSIM";
    else row.verdict = (st.sim.includes("phys") && row.phys === "DIFF") || row.vfx === "DIFF" ? "DIFF" : objs.length ? "agree" : "NO DATA";
    rows.push(row);
    done++; if (row.verdict === "NO DATA") nodata++; if (row.verdict === "DIFF") diffs++; if (row.verdict === "NOSIM") nosim++;
    fs.appendFileSync(res, JSON.stringify(row) + "\n" + JSON.stringify({ summary: true, done, total: J.stations.length, diff: diffs, nosim }) + "\n");
    console.log(`${String(st.n).padStart(2)} ${row.verdict.padEnd(7)} ${st.name.slice(0, 56).padEnd(56)} phys ${row.worst.phys}  vfx ${row.worst.vfx}  rot ${row.worst.rot}  op ${row.worst.op}  sc ${row.worst.scale}${row.cam && (row.cam.zoom || row.cam.off || row.cam.angle) ? `  cam z${row.cam.zoom} o${row.cam.off} a${row.cam.angle}` : ""}`);
  }
  console.log(`${done} stations: ${done - diffs - nosim - nodata} agree, ${nodata} with no data, ${diffs} differ, ${nosim} with no sim model -> ${path.relative(ROOT, res)}`);
  return rows;
}

// random triggers: which branch the game took for each (from where the moves its groups spawn left their target), and a
// seed whose randPick gives the same branches -- the game's run is then one of the sim's branches, compared exactly
function seedOf(S, G) {
  const objs = S.objs, last = G.objs[G.objs.length - 1], rnd = [];
  if (!last) return null;
  const spawned = g => objs.filter(o => o.id === 901 && (o.props || {})[62] === "1" && groupsOf(o).includes(g));
  objs.forEach((o, i) => {
    if (o.id !== 1912) return;
    const p = o.props || {}, A = spawned(+p[51] || 0)[0], B = spawned(+p[71] || 0)[0];
    if (!A || !B) return;
    const g = +A.props[51], a = last.o.find(q => q[0] === g);
    if (!a) return;
    const dy = (a[6] - a[4]), dA = +A.props[29] || 0, dB = +B.props[29] || 0;
    rnd.push({ i, A: Math.abs(dy - dA) < Math.abs(dy - dB), chance: p[10] !== undefined ? +p[10] : 50 });
  });
  if (!rnd.length) return null;
  for (let seed = 0; seed < 1 << 20; seed++)
    if (rnd.every(r => (GD.randPick(seed, r.i, 0) * 100 < r.chance) === r.A)) return { seed, branches: rnd.map(r => r.A ? "A" : "B").join("") };
  return { seed: null, branches: rnd.map(r => r.A ? "A" : "B").join("") };
}

// the pictures: the mod's raw frames -> PNG, the sim rendered at the same ticks
function pictures(J, S, G, outDir, lvlFile, render = true) {
  const shotDir = path.join(path.dirname(G.file), "shots"), pairs = [];
  for (const s of G.shots) {
    const raw = path.join(shotDir, s.file), png = path.join(outDir, `game_${s.n}.png`);
    if (fs.existsSync(raw) && !fs.existsSync(png))
      cp.spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${s.w}x${s.h}`, "-i", raw, png], { windowsHide: true });
    pairs.push({ n: s.n, t: (s.n - 1) / TPS, game: fs.existsSync(png) ? path.basename(png) : null });
  }
  if (pairs.length) {
    const simDir = path.join(outDir, "sim");
    if (render) cp.spawnSync(process.execPath, [path.join(__dirname, "shoot.js"), lvlFile, "--at", pairs.map(p => p.t.toFixed(4)).join(","), "--out", simDir], { stdio: "inherit", windowsHide: true });
    for (const p of pairs) { const f = `t${p.t.toFixed(2).padStart(6, "0")}.png`; p.sim = fs.existsSync(path.join(simDir, f)) ? "sim/" + f : null; }
  }
  return pairs;
}

function page(J, rows, pairs, G, outDir) {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const cls = v => v === "agree" ? "ok" : v === "DIFF" ? "bad" : "warn";
  const st = J.stations, shotsOf = s => pairs.filter(p => s.span && p.n >= s.span[0] && p.n <= s.span[1]);
  const body = rows.map(r => {
    const s = st.find(q => q.n === r.n);
    const extra = [r.scale, r.camAngle, r.first ? `first apart at tick ${r.first.n} (${r.first.kind})` : ""].filter(Boolean).join(" · ");
    const pics = shotsOf(s).map(p => `<figure><div class="ov"><img src="${p.game || ""}" alt="game"><img class="top" src="${p.sim || ""}" alt="sim"></div>
      <input type="range" min="0" max="100" value="50" oninput="this.previousElementSibling.querySelector('.top').style.opacity=this.value/100">
      <figcaption>tick ${p.n} (${p.t.toFixed(2)} s): game under, sim over</figcaption></figure>`).join("");
    return `<details ${r.verdict !== "agree" ? "open" : ""}><summary><b class="${cls(r.verdict)}">${r.verdict}</b> ${r.n} ${esc(r.name)}
      <span class="m">phys ${r.worst.phys} · vfx ${r.worst.vfx} · rot ${r.worst.rot} · opacity ${r.worst.op} · scale ${r.worst.scale}${r.cam ? ` · cam zoom ${r.cam.zoom} off ${r.cam.off} angle ${r.cam.angle}` : ""}</span></summary>
      <p>${esc(r.note || "")}${extra ? "<br>" + esc(extra) : ""}</p><div class="pics">${pics}</div></details>`;
  }).join("\n");
  const html = `<!doctype html><meta charset="utf-8"><title>${esc(J.level)}: game vs sim</title>
<style>body{font:14px system-ui;margin:16px;max-width:1500px}summary{cursor:pointer;padding:4px}.ok{color:#2a7}.bad{color:#d33}.warn{color:#c80}.m{color:#888;font-size:12px}
.pics{display:flex;flex-wrap:wrap;gap:10px}figure{margin:0}.ov{position:relative;width:480px}.ov img{width:480px;display:block}.ov .top{position:absolute;left:0;top:0;opacity:.5}
button,input,summary{transition:filter .12s}button:hover,summary:hover{filter:brightness(1.15)}</style>
<h2>${esc(J.level)}: the game against the sim</h2><p class="m">log: ${esc(path.basename(G.file))} (${G.end ? G.end.result : "no end"}) · PHYS = where hitboxes are, VFX = what the viewer draws · a DIFF: position over ${TOL.pos} units, turn over ${TOL.rot}°, opacity / scale over 5 %, on / off apart</p>
${body}`;
  fs.writeFileSync(path.join(outDir, "index.html"), html);
}

if (require.main === module) {
  const probe = args.find(a => !a.startsWith("--") && a.endsWith(".probe.json"));
  if (!probe) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(2); }
  if (has("--shots")) require("./heavy.js").claim();
  const J = JSON.parse(fs.readFileSync(probe, "utf8")), lvl = probe.replace(/\.probe\.json$/, ".gdlvl");
  let S = simOf(J, lvl, +(opt("--seed") || 0));
  let logFile = args.find(a => a.endsWith(".jsonl"));
  if (!logFile && !has("--self")) {
    const P = require("./probe.js"), safe = String(J.level).replace(/[^A-Za-z0-9]/g, "_");
    logFile = P.files(P.defaultDir()).filter(f => path.basename(f).includes(safe)).pop();
    if (!logFile) { console.log(`no attempt log of ${J.level} in ${P.defaultDir()} (play it first, or --self)`); process.exit(1); }
  }
  const G = gameLog(J, S, has("--self") ? null : logFile);
  if (!has("--self") && opt("--seed") === null) {
    const R = seedOf(S, G);
    if (R) { console.log(`random triggers: the game took ${R.branches}; ${R.seed !== null ? "the sim's branch seed " + R.seed + " is the same (compared under it)" : "no seed under 2^20 matches"}`);
      if (R.seed) S = simOf(J, lvl, R.seed); }
  }
  if (!has("--self") && !G.objs.length) { console.log(`${path.basename(logFile)} has no "objs" lines: was it played with the probe mod v0.8.0 and --events ${path.basename(probe)}?`); process.exit(1); }
  const outDir = opt("--out") || path.join(ROOT, "local", "fxvs", path.basename(probe, ".probe.json") + (has("--self") ? "_self" : ""));
  fs.mkdirSync(outDir, { recursive: true });
  console.log(`${J.level}: ${G.file}, ${G.objs.length} objs lines, ${G.shots.length} shots`);
  const rows = compare(J, S, G, outDir);
  // the frames: --shots converts and renders; without it, whatever an earlier --shots run left is shown again
  const pairs = has("--self") ? [] : pictures(J, S, G, outDir, lvl, has("--shots"));
  page(J, rows, pairs, G, outDir);
  console.log("page:", path.relative(ROOT, path.join(outDir, "index.html")));
}
module.exports = { simOf, simObj, compare };
