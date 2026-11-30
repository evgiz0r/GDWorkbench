// node tests/lives.js -- lives and checkpoints (LIVES.md, lib/lives.js, tools/lives.js, tools/liveslab.js):
//   items in the sim (pickup 1817, instant count 1811 toggling a group), the lab's session as planned, and tools/lives.js
//   on a small solved level: a checkpoint on a calm spot, a session that respawns there, beatable from every start.
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const { GD, writeGdlvl } = require("../tools/io.js"), { build } = require("../tools/make.js");
const LV = require("../lib/lives.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const o = (id, x, y, p) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) });
// 1. items: a pickup sets item 5 to 2; an instant count (5 == 2) toggles the spike's group off -> the cube lives
{ const base = [o(1817, 60, 300, { 80: 5, 77: 2 }), o(1811, 120, 300, { 80: 5, 77: 2, 51: 77, 56: 0, 88: 0 }), o(8, 600, 15, { 57: 77 }), o(1, 1200, 300)];
  const live = GD.run(GD.makeWorld(base, ""), []), dead = GD.run(GD.makeWorld(base.map(q => q.id === 1811 ? o(1811, 120, 300, { 80: 5, 77: 3, 51: 77, 56: 0 }) : q), ""), []);
  ok(live.done && !live.dead && live.end.it && live.end.it[5] === 2, "pickup + instant count == switch the spike off");
  ok(dead.dead, "instant count that does not match leaves it on");
  const w = GD.makeWorld(base, ""); w.itemStart = { 5: 1 }; const r = GD.run(w, []);
  ok(r.end.it[5] === 3, "items carried in (itemStart) add up: 1 + 2 = 3"); }
// 2. the lab
{ const out = cp.execFileSync("node", [path.join(__dirname, "..", "tools", "liveslab.js"), "--check"], { encoding: "utf8", windowsHide: true });
  ok(/sim session as planned/.test(out), "lives lab: 3 deaths (2 from the checkpoint), game over, clear"); }
// 2b. the viewer's "you play" (lib/liveplay.js): a restart keeps the persistent items, so lives go down and the 2nd try
//     starts at the checkpoint
{ require("../lib/liveplay.js"); const LP = require("../lib/liveplay.js");
  const { readGdlvl } = require("../tools/io.js"), R = readGdlvl(path.join(__dirname, "..", "levels", "gdlm_87_lives_lab.gdlvl"));
  const w = GD.makeWorld(R.level.objects, R.level.header), lp = LP.livePlay(w, {});
  const seen = [];
  for (let k = 0; k < 5; k++) { lp.advanceTo(1e6); seen.push([lp.lives(), lp.state.dead ? "dead" : lp.state.done ? "done" : "?", Math.round(lp.path.find(q => q.tpd) ? lp.path.find(q => q.tpd).x : 0)]); lp.restart(false); }
  ok(JSON.stringify(seen.map(q => q[0])) === "[3,2,1,0,0]" && seen[1][2] > 1000 && seen[3][1] === "dead" && seen[4][1] === "done", "you play: lives 3, 2 (from the checkpoint), 1, game over -> past the end reset, dies; a fresh session clears: " + JSON.stringify(seen)); }
// 3. tools/lives.js on a small solved level
{ const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lives-")), env = Object.assign({}, process.env, { GDLM_SOLUTIONS_DIR: path.join(tmp, "sol"), GDLM_HEAVY: "off" });
  const spec = { name: "lives test", objects: [] };
  for (let c = 20; c < 130; c += 12) spec.objects.push(["spike", c, 0]);
  const B = quiet(() => build(spec, "livestest", {})), f = path.join(tmp, "t.gdlvl");
  writeGdlvl(f, B.rec, B.level);
  const w = GD.makeWorld(B.level.objects, B.level.header), s = GD.solve(w);
  ok(s.ok, `test level solves (${s.clicks.length} presses)`);
  const ev = s.clicks.flatMap(c => c.type === "release" ? [{ tick: c.tick, type: "release" }] : [{ tick: c.tick, type: "press" }, { tick: c.tick + 1, type: "release" }]);
  process.env.GDLM_SOLUTIONS_DIR = env.GDLM_SOLUTIONS_DIR;
  const SOL = require("../tools/solutions.js"), str = GD.serializeLevel(B.level);
  quiet(() => SOL.put(str, { ok: true, events: ev }, null, null));
  const run = (...a) => cp.execFileSync("node", [path.join(__dirname, "..", "tools", "lives.js"), ...a], { encoding: "utf8", env, windowsHide: true });
  const add = run("add", f, "--lives", "3", "--every", "5", "--grace", "0.3");   // the test level is dense: a spike every 12 blocks
  const m = /(\d+) checkpoints/.exec(add); ok(m && +m[1] >= 1, "add: " + add.trim().split("\n").pop());
  const chk = run("check", f.replace(/\.gdlvl$/, "_lives.gdlvl"), "--attempts", "5", "--solve");
  console.log(chk.trim().split("\n").map(l => "     " + l).join("\n"));
  ok(/starts x [1-9]/.test(chk), "a later attempt starts from a checkpoint");
  ok(!/NOT beatable/.test(chk) && /from checkpoint 1: beatable/.test(chk), "beatable from the start and from every checkpoint");
  // a death before the first checkpoint costs no life (Evgeni 2026-11-30: "if i die on the first level of the tower ... i dont
  // lose a life ... otherwise the user can just restart"): two attempts with no presses die at the first spike, lives stay 3
  { const LV = require("../lib/lives.js"), L2 = require("../tools/io.js").readGdlvl(f.replace(/\.gdlvl$/, "_lives.gdlvl")).level;
    const S = LV.session(GD, L2.objects, L2.header, { attempts: 3, events: () => [] });
    ok(S.every(a => (a.items[LV.ITEMS.L] || 0) === 3 && !(a.items0[LV.ITEMS.C] || 0)), "start deaths keep every life: " + S.map(a => a.items[LV.ITEMS.L]).join(",")); }
  fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(fails ? `${fails} FAILED` : "all ok"); process.exit(fails ? 1 : 0);
