// planetvs.js -- a planet lab / planet hop lab probe run read for its camera and planets (2026-12-15).
// Usage: node tools/planetvs.js <attempt.jsonl> [--groups 90,91,92,93] [--hold 50] [--json out.json]
//   dashes  = presses held over --hold ticks: start / end tick, time, player x / y / mode, and the camera
//             (x, y, zoom, angle) every 0.1 s from 1 s before the press to 1 s after the release
//   jerks   = the biggest per-tick change in camera x / y speed and angle speed (an eased pan has none)
//   (probe o entries: [g, id, uid, startX, startY, m_positionX, m_positionY, drawnX, drawnY, rotation, scaleX, ...])
//   markers = each watched group's rotation minus the camera angle: in the first 3 s and +-0.5 s round each
//             landing (dash release), with the biggest step between two objs lines (a ~3.6 deg step = a snap)
// Read only, from the probe mod's watch lines (v0.8.0+). Uses tools/probecam.js for the sampling.
const fs = require("fs");
const PC = require("./probecam.js");

function analyse(file, o = {}) {
  const log = PC.load(file);
  const groups = o.groups || [90, 91, 92, 93];
  const holdMin = o.hold || 50;
  const btn = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line.includes('"t":"btn"')) continue;
    const b = JSON.parse(line);
    if (!btn.length || btn[btn.length - 1].n !== b.n || btn[btn.length - 1].down !== b.down) btn.push(b);
  }
  const tickAt = new Map(log.ticks.map((t) => [t.n, t]));
  const dashes = [];
  for (let i = 0; i < btn.length; i++) {
    if (!btn[i].down) continue;
    const up = btn.slice(i + 1).find((b) => !b.down);
    if (!up || up.n - btn[i].n < holdMin) continue;
    const a = tickAt.get(btn[i].n), z = tickAt.get(up.n);
    const pos = (t) => t && { n: t.n, t: +t.lt.toFixed(3), x: +t.p[8].toFixed(1), y: +t.p[9].toFixed(1), mode: t.p[3] };
    const from = Math.max(0, a.lt - 1), to = z.lt + 1;
    dashes.push({ press: pos(a), release: pos(z), cam: PC.sample(log, +from.toFixed(2), +to.toFixed(2), 0.1).map(short) });
  }
  // jerks: per-tick second differences
  const T = log.ticks;
  const jerk = { camX: { v: 0 }, camY: { v: 0 } };
  for (let i = 2; i < T.length; i++) {
    for (const [k, j] of [["camX", 0], ["camY", 1]]) {
      const d = (T[i].cam[j] - T[i - 1].cam[j]) - (T[i - 1].cam[j] - T[i - 2].cam[j]);
      if (T[i].lt > 0.1 && Math.abs(d) > Math.abs(jerk[k].v)) jerk[k] = { v: +d.toFixed(3), t: +T[i].lt.toFixed(3), n: T[i].n };
    }
  }
  const ob = log.objs;
  const angJ = { v: 0 };
  for (let i = 2; i < ob.length; i++) {
    const d = (ob[i].cam[3] - ob[i - 1].cam[3]) - (ob[i - 1].cam[3] - ob[i - 2].cam[3]);
    if (ob[i].lt > 0.1 && Math.abs(d) > Math.abs(angJ.v)) angJ.v = +d.toFixed(3), angJ.t = +ob[i].lt.toFixed(3);
  }
  jerk.angle = angJ;
  // markers: rot - camera angle
  const rel = (row, g) => { const m = row.o.find((x) => x[0] === g); return m ? m[9] - row.cam[3] : null; };
  const markers = {};
  for (const g of groups) {
    const series = ob.map((r) => ({ t: +r.lt.toFixed(3), rot: (r.o.find((x) => x[0] === g) || [])[9], ang: r.cam[3], d: rel(r, g) })).filter((s) => s.d != null);
    let step = { v: 0 };
    for (let i = 1; i < series.length; i++) {
      const dd = series[i].d - series[i - 1].d;
      if (Math.abs(dd) > Math.abs(step.v)) step = { v: +dd.toFixed(3), t: series[i].t };
    }
    const win = (a, b) => series.filter((s) => s.t >= a && s.t <= b);
    const pick = (arr, every) => arr.filter((s, i) => i % every === 0).map((s) => ({ t: s.t, rot: +s.rot.toFixed(2), ang: +s.ang.toFixed(2), d: +s.d.toFixed(2) }));
    markers[g] = {
      biggestStep: step,
      first3s: pick(win(0, 3), 6),
      landings: dashes.map((ds) => pick(win(ds.release.t - 0.5, ds.release.t + 0.5), 3)),
    };
  }
  // planet starts: the camera angle starts turning after standing still; every objs row from -0.3 s to +1 s, and
  // how long after it each watched group first moves (a planet that starts late lags the camera by that much)
  const starts = [];
  for (let i = 2; i < ob.length; i++) {
    if (ob[i - 1].cam[3] === ob[i - 2].cam[3] && ob[i].cam[3] !== ob[i - 1].cam[3]) starts.push(i);
  }
  const planetStarts = starts.map((i) => {
    const t0 = ob[i].lt;
    const firstMove = {};
    for (const r of ob.slice(i - 1)) {
      if (r.lt > t0 + 1) break;
      for (const m of r.o) {
        const b = ob[i - 1].o.find((x) => x[0] === m[0] && x[2] === m[2]);
        if (b && firstMove[m[0]] == null && (Math.abs(m[7] - b[7]) > 0.05 || Math.abs(m[8] - b[8]) > 0.05)) firstMove[m[0]] = +(r.lt - t0).toFixed(4);
      }
    }
    const rows = ob.filter((r) => r.lt >= t0 - 0.3 && r.lt <= t0 + 1).map((r) => {
      const t = tickAt.get(r.n);
      return { t: +r.lt.toFixed(4), n: r.n, x: t ? +t.p[8].toFixed(2) : null, y: t ? +t.p[9].toFixed(2) : null,
        camX: r.cam[0], camY: r.cam[1], zoom: r.cam[2], angle: r.cam[3],
        groups: r.o.map((m) => ({ g: m[0], id: m[1], x: m[7], y: m[8], rot: m[9] })) };
    });
    return { t: +t0.toFixed(4), n: ob[i].n, firstMoveAfter: firstMove, rows };
  });
  return { file: require("path").basename(file), ticks: T.length, end: T[T.length - 1] && { t: T[T.length - 1].lt, x: T[T.length - 1].p[8] }, dashes, jerk, markers, planetStarts };
}
function short(r) { return { t: r.t, x: +r.px.toFixed(1), y: +r.py.toFixed(1), camX: r.camX, camY: r.camY, zoom: r.zoom, angle: r.angle }; }

if (require.main === module) {
  const a = process.argv.slice(2);
  const opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  if (!a[0]) { console.error("usage: node tools/planetvs.js <attempt.jsonl> [--groups 90,91] [--hold 50] [--json out]"); process.exit(1); }
  const r = analyse(a[0], { groups: opt("--groups", "90,91,92,93").split(",").map(Number), hold: +opt("--hold", 50) });
  console.log(`${r.file}: ${r.ticks} ticks, end t ${r.end.t.toFixed(2)} x ${r.end.x.toFixed(1)}`);
  for (const d of r.dashes) {
    console.log(`\ndash press t ${d.press.t} x ${d.press.x} y ${d.press.y} ${d.press.mode} -> release t ${d.release.t} x ${d.release.x} y ${d.release.y} ${d.release.mode}`);
    console.log("   t      x      y    camX    camY  zoom  angle");
    for (const c of d.cam) console.log(`${c.t.toFixed(2).padStart(5)} ${c.x.toFixed(1).padStart(7)} ${c.y.toFixed(1).padStart(6)} ${c.camX.toFixed(1).padStart(7)} ${c.camY.toFixed(1).padStart(7)} ${c.zoom} ${c.angle.toFixed(2).padStart(7)}`);
  }
  console.log("\nbiggest per-tick change in speed:", JSON.stringify(r.jerk));
  for (const [g, m] of Object.entries(r.markers)) {
    console.log(`\ngroup ${g}: biggest step in rot - angle ${m.biggestStep.v} at t ${m.biggestStep.t}`);
    console.log("  first 3 s (t rot angle diff):", m.first3s.map((s) => `${s.t}:${s.rot}/${s.ang}/${s.d}`).join(" "));
    m.landings.forEach((l, i) => console.log(`  landing ${i + 1}:`, l.map((s) => `${s.t}:${s.d}`).join(" ")));
  }
  for (const s of r.planetStarts) console.log(`planet start t ${s.t} (tick ${s.n}): groups first move after (s) ${JSON.stringify(s.firstMoveAfter)}`);
  const out = opt("--json", null);
  if (out) fs.writeFileSync(out, JSON.stringify(r, null, 1) + "\n");
}
module.exports = { analyse };
