// node tools/dashlab.js [--check | --vs [log]]  -> GDLM dash lab (LABS.md; PHYSICS.md "The GD replay of the main levels")
//   Fingerdash in GD (probe play 2026-12-12, step 2088): a dash held past a normal-gravity portal stopped and the cube
//   fell; the sim dashed on. This lab asked whether a portal ends a dash. Each station: a yellow pad throws the cube up, a
//   dash orb at the top of the arc, the button held from the orb for 1 s, then a thing in the dash's way:
//     1  nothing (control)   2  gravity portal, normal (as Fingerdash)   3  cube portal   4  1x speed portal
//   RESULT (GD, 2026-12-12): no portal ends a dash (4 of 4 dash on). The cause was the S block (1829) beside Fingerdash's
//   portal: touching it ends the dash and spends the hold (PlayerObject 2.2081), simulated since.
//   The probe log answers each: the tick the dash stops (vy leaves 0 while the button is still down) and where. `--vs`
//   prints game vs sim per station.
//   In GD: node tools/probe.js play file:levels/lab/gdlm_dash_lab.gdlvl --events levels/lab/gdlm_dash_lab.probe.json
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const OUT = path.join(__dirname, "..", "levels/lab/gdlm_dash_lab.gdlvl"), NAME = "GDLM dash lab";
const b64 = s => Buffer.from(s).toString("base64");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const KINDS = [["nothing", null], ["gravity portal normal", 10], ["cube portal", 12], ["1x speed portal", 201]];
const W = 34, X0 = 22, PAD = 3, ORB = 7, THING = 15;   // columns inside a station

function layout(orbRows) {
  const objs = [], stations = [];
  KINDS.forEach(([name, id], k) => {
    const c = X0 + k * W;
    objs.push([914, c + 1, 6, { props: { 31: b64(`${k + 1} ${name}`), 32: "0.45" } }]);
    objs.push([35, c + PAD, 0, { props: {} }]);
    if (orbRows) objs.push([1704, c + ORB, orbRows[k], { props: {} }]);
    if (id) objs.push([id, c + THING, orbRows ? orbRows[k] : 3, { props: {} }]);
    if (id === 11) objs.push([10, c + THING + 5, orbRows ? orbRows[k] : 3, { props: {} }]);   // back to normal gravity before the next station
    stations.push({ n: k + 1, name, id, from: c });
  });
  return { objs, stations };
}
const spec = objs => ({ name: NAME, desc: "Dash lab. Made by evgiz0r", objects: objs, speed: "1x", endCol: X0 + KINDS.length * W + 8, structures: false, signature: false });

function make() {
  // the cube's height at each orb column after the pad, from a run with no orbs
  const L0 = layout(null), B0 = quiet(() => build(spec(L0.objs), "dashlab", {}));
  const w0 = GD.makeWorld(B0.level.objects, B0.level.header), P0 = GD.run(w0, []).path;
  const rows = L0.stations.map(S => { const x = (S.from + ORB) * 30 + 15, s = P0.find(q => GD.progressX(q) >= x); return Math.max(1, Math.round((s.y - 15) / 30)); });
  const { objs, stations } = layout(rows);
  const B = quiet(() => build(spec(objs), "dashlab", {})), w = GD.makeWorld(B.level.objects, B.level.header);
  const r0 = GD.run(w, []).path, events = [];
  for (const S of stations) {   // press as the cube reaches the orb, hold 2 s
    const ox = (S.from + ORB) * 30 + 15, t = r0.findIndex(q => GD.progressX(q) >= ox - 10);
    S.pressTick = t; events.push({ tick: t, type: "press" }, { tick: t + 240, type: "release" });
  }
  const P = GD.run(w, events).path;
  for (const S of stations) S.sim = dashEnd(i => P[i] && { vy: P[i].vy, x: GD.progressX(P[i]), dash: P[i].dashing }, S.pressTick);
  return { B, events, stations };
}
// the first tick after the press where the dash is over: vy leaves 0 (before the release)
function dashEnd(at, t0) {
  let started = false;
  for (let i = t0; i < t0 + 240; i++) { const q = at(i); if (!q) return null;
    if (Math.abs(q.vy) < 1e-9) started = true; else if (started) return { tick: i, x: +q.x.toFixed(1) }; }
  return { tick: null, x: null };
}
function vs(logFile) {
  const p = JSON.parse(fs.readFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), "utf8"));
  if (!logFile) { const d = path.join(process.env.LOCALAPPDATA || "", "GeometryDash/geode/mods/gdlm.probe/attempts");
    logFile = fs.readdirSync(d).filter(f => /dash_lab/.test(f)).map(f => path.join(d, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; }
  const T = new Map(); for (const l of fs.readFileSync(logFile, "utf8").split("\n")) { try { const j = JSON.parse(l); if (j.t === "tick" && j.p) T.set(j.n, j.p); } catch (e) { } }
  console.log(`${NAME} vs ${path.basename(logFile)}  (game tick n = sim step n - 1)`);
  for (const S of p.stations) {
    const g = dashEnd(i => { const q = T.get(i + 1); return q && { vy: q[2], x: q[8] }; }, S.pressTick);
    console.log(`  ${S.n} ${S.name.padEnd(24)} dash ends  game: ${g ? g.tick + " x " + g.x : "?"}   sim: ${S.sim ? S.sim.tick + " x " + S.sim.x : "?"}   ${g && S.sim && g.tick === S.sim.tick ? "SAME" : "DIFF"}`);
  }
}
if (require.main === module) {
  if (process.argv[2] === "--vs") { vs(process.argv[3]); return; }
  const { B, events, stations } = make();
  for (const S of stations) console.log(`${S.n} ${S.name.padEnd(24)} press ${S.pressTick}  sim: dash ends ${S.sim ? S.sim.tick + " x " + S.sim.x : "?"}`);
  if (process.argv.includes("--check")) process.exit(0);
  writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/dashlab.js", stations, events }, null, 1));
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
}
module.exports = { make, vs };
