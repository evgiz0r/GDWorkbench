// node tools/stuckhelp.js pack <n | official:N> --at <block> [--from <block>]   -- the solver's "stuck helper" (Evgeni 2026-11-29:
//   "given a position, and a screen ... it would be able to 'reason' the path. outputing the path or the exact click pattern
//   expected"; only when the search is stuck, so the cost stays low; a helper on top of the search, never a replacement).
//   pack   -> local/stuckhelp/<NN>_<block>/: frames from ~2 s before the stuck block to ~2 s after (shoot.js --x --trail
//             --hitboxes), the textmap.js stretch, the player's state at the last calm point before it (mode, speed, gravity,
//             mini, dual, y, vy) and the route's presses before that point, and prompt.txt asking for JSON:
//             {"presses": [{"block": b, "tick": t?, "hold_ticks": h, "window_ticks": w, "takes": "<orb / pad / portal>", "why": ""}],
//              "verdict": "path" | "sim_bug", "sim_bug": "<what looks impossible in the game too>"}
//   With ANTHROPIC_API_KEY it asks the model (Sonnet; --model) itself; without one it prints what a session hands a Sonnet / Opus
//   helper (the Agent tool with the frames) and the answer is stored with `put`.
// node tools/stuckhelp.js put <dir> <answer.json> [--model sonnet] [--cost usd]   -- stores the answer (results.jsonl)
// node tools/stuckhelp.js seed <dir> [--write]   -- the answer's presses as tools/greedyroute.js seeds (each press tried at its
//   tick +- its window, the best one kept), then greedy rounds; prints how far it gets vs the stuck block; --write keeps the
//   route in local/difficulty/NN.json for `difficulty_solve.js N --resume --from X`. A "sim_bug" verdict is to go in LABS.md.
// Every call (pack / put / seed) is a line in local/stuckhelp/results.jsonl (level, block, model, cost, answer, unstuck: yes / no).
// DIFFICULTY.md "Main levels kept current".
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), OUTD = path.join(ROOT, "local", "stuckhelp");
const tag = n => String(n).padStart(2, "0");
const a = process.argv.slice(2), cmd = a[0];
const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
const log = row => { fs.mkdirSync(OUTD, { recursive: true }); fs.appendFileSync(path.join(OUTD, "results.jsonl"), JSON.stringify(Object.assign({ at: new Date().toISOString() }, row)) + "\n"); };
const numOf = s => +String(s).replace(/^official:/, "");

function world(n) {
  const { GD } = require("./io.js"), DS = require("./difficulty_solve.js");
  const L = GD.parseLevel(DS.levelText(n)); return { GD, L, w: GD.makeWorld(L.objects, L.header) };
}

function pack() {
  const n = numOf(a[1]), at = +opt("--at"), from = +opt("--from", at - 20);
  if (!n || !at) { console.log("usage: node tools/stuckhelp.js pack <n> --at <block> [--from <block>]"); process.exit(2); }
  const dir = path.join(OUTD, `${tag(n)}_${Math.round(at)}`); fs.mkdirSync(dir, { recursive: true });
  const { GD, w } = world(n);
  const saved = JSON.parse(fs.readFileSync(path.join(ROOT, "local", "difficulty", tag(n) + ".json"), "utf8"));
  const r = GD.run(w, saved.events, { path: true }), P = r.path;
  // the last calm point before `from`: grounded cube / robot / ball, or a flying mode far from the stuck spot
  let ci = P.findIndex(s => GD.progressX(s) >= from * 30); if (ci < 0) ci = P.length - 1;
  for (let k = ci; k > Math.max(0, ci - 480); k--) if (P[k].grounded || /ship|ufo|wave|swing/.test(P[k].mode)) { ci = k; break; }
  const s = P[ci], [X, Y] = GD.worldXY(s);
  const state = { tick: s.tick, block: +(GD.progressX(s) / 30).toFixed(2), worldX: +X.toFixed(1), y: +Y.toFixed(1), vy: +s.vy.toFixed(3), mode: s.mode,
    speed: s.sp, gravity: s.grav, mini: !!s.mini, dual: !!s.p2, p2: s.p2 ? { y: +s.p2.y.toFixed(1), vy: +s.p2.vy.toFixed(3), mode: s.p2.mode, gravity: s.p2.grav } : null,
    frame: s.hd || 0, grounded: !!s.grounded };
  const before = saved.events.filter(e => e.tick < s.tick).slice(-24);
  const end = P[P.length - 1];
  const stuck = { block: +(GD.progressX(end) / 30).toFixed(1), why: r.why || saved.why, killer: r.killer ? { id: r.killer.id, x: r.killer.x, y: r.killer.y } : null };
  // pictures and text (heavy: shoot.js takes the slot itself)
  const shots = path.join(dir, "frames");
  const blocks = []; for (let b = Math.max(0, from); b <= at + 16; b += 6) blocks.push(b);
  try { execFileSync(process.execPath, [path.join(__dirname, "shoot.js"), "official:" + n, "--x", blocks.join(","), "--trail", "--hitboxes", "--out", shots], { windowsHide: true, stdio: "pipe" }); } catch (e) { console.log("shoot.js: " + String(e.message).split("\n")[0]); }
  let tm = ""; try { tm = execFileSync(process.execPath, [path.join(__dirname, "textmap.js"), "official:" + n, "--from", String(Math.floor(from)), "--to", String(Math.ceil(at + 16)), "--rows", "26"], { windowsHide: true, encoding: "utf8" }); } catch (e) {}
  fs.writeFileSync(path.join(dir, "textmap.txt"), tm);
  const ctx = { level: n, at, from, state, pressesBefore: before, stuck, events: saved.events.length };
  fs.writeFileSync(path.join(dir, "context.json"), JSON.stringify(ctx, null, 1));
  const prompt = `You are helping a Geometry Dash 2.2 physics solver that is stuck. Main level ${n}, at block ${at} (1 block = 30 units; 240 physics ticks a second).
The solver's best route dies at block ${stuck.block}: ${stuck.why || "?"}${stuck.killer ? ` (object ${stuck.killer.id} at ${stuck.killer.x},${stuck.killer.y})` : ""}.
The frames (frames/*.png, in order of block) show the level as GD draws it with hitboxes, the solver's route (solid behind, dashed ahead, a dot per press) and where it dies. textmap.txt is the same stretch as text (# block, ^ v spikes, o orb, _ pad, P portal, . route, * press, ' release; row 0 = the ground row).
The player's state at the last calm point before it (block ${state.block}, tick ${state.tick}): ${JSON.stringify(state)}.
The route's last presses before that point (ticks): ${before.map(e => e.tick + e.type[0]).join(" ")}.
Reason out the path a human player takes from that point through block ${at + 6}: which orbs, pads and portals they take, and where they press and release. Then answer with JSON only:
{"presses": [{"block": <block where the press starts>, "hold_ticks": <how long it is held>, "window_ticks": <rough +- window>, "takes": "<orb / pad / portal it is for, or 'jump' / 'fly up'>", "why": "<short>"}],
 "verdict": "path" or "sim_bug", "sim_bug": "<if the stretch looks impossible as drawn, what the simulator likely gets wrong>"}`;
  fs.writeFileSync(path.join(dir, "prompt.txt"), prompt);
  log({ kind: "pack", level: n, at, dir: path.relative(ROOT, dir), state, stuck });
  console.log(`packed ${path.relative(ROOT, dir)}: state at block ${state.block} (${state.mode}${state.dual ? ", dual" : ""}), stuck at ${stuck.block} (${stuck.why})`);
  if (!process.env.ANTHROPIC_API_KEY) console.log(`No ANTHROPIC_API_KEY here: hand ${path.relative(ROOT, dir)}/prompt.txt, frames/*.png and textmap.txt to a Sonnet / Opus helper, save its JSON, then\n  node tools/stuckhelp.js put ${path.relative(ROOT, dir)} <answer.json> --model sonnet`);
  return dir;
}

function put() {
  const dir = path.join(ROOT, a[1]), ans = JSON.parse(fs.readFileSync(a[2], "utf8"));
  fs.writeFileSync(path.join(dir, "answer.json"), JSON.stringify(ans, null, 1));
  const ctx = JSON.parse(fs.readFileSync(path.join(dir, "context.json"), "utf8"));
  log({ kind: "answer", level: ctx.level, at: ctx.at, model: opt("--model", "?"), cost: opt("--cost", null) != null ? +opt("--cost") : null, answer: ans });
  console.log(`stored: ${ans.presses ? ans.presses.length : 0} presses, verdict ${ans.verdict}${ans.sim_bug ? ": " + ans.sim_bug : ""}`);
}

function seed() {
  require("./heavy.js").claim();
  const dir = path.join(ROOT, a[1]), ctx = JSON.parse(fs.readFileSync(path.join(dir, "context.json"), "utf8")), ans = JSON.parse(fs.readFileSync(path.join(dir, "answer.json"), "utf8"));
  const n = ctx.level, { GD, w } = world(n);
  const file = path.join(ROOT, "local", "difficulty", tag(n) + ".json"), saved = JSON.parse(fs.readFileSync(file, "utf8"));
  const pre = saved.events.filter(e => e.tick < ctx.state.tick);
  if (pre.length && pre[pre.length - 1].type === "press") pre.push({ tick: ctx.state.tick, type: "release" });
  const run = ev => { const r = GD.run(w, ev, { path: true }); return { r, x: r.done ? Infinity : GD.progressX(r.path[r.path.length - 1]) }; };
  // each proposed press: its block -> the tick where the route (as it goes with the presses so far) reaches it, then +- window
  let ev = pre.slice();
  for (const p of ans.presses || []) {
    const base = run(ev).r.path, t0 = p.tick != null ? p.tick : (base.find(s => GD.progressX(s) >= p.block * 30) || {}).tick;
    if (t0 == null) break;
    let best = null; const win = Math.max(4, Math.min(60, p.window_ticks || 12)), h0 = Math.max(1, p.hold_ticks || 4);
    for (let dt = -win; dt <= win; dt++) for (const h of [h0, Math.max(1, Math.round(h0 / 2)), h0 * 2]) {
      const e2 = ev.concat([{ tick: t0 + dt, type: "press" }, { tick: t0 + dt + h, type: "release" }]).sort((x, y) => x.tick - y.tick);
      const q = run(e2); if (!best || q.x > best.x) best = { x: q.x, ev: e2, t: t0 + dt, h };
    }
    ev = best.ev;
    console.log(`  press @ block ${p.block} (${p.takes || ""}): tick ${best.t} hold ${best.h} -> block ${best.x === Infinity ? "end" : (best.x / 30).toFixed(1)}`);
  }
  const q = run(ev), unstuck = q.x === Infinity || q.x > ctx.stuck.block * 30 + 30;
  console.log(`${unstuck ? "UNSTUCK" : "still stuck"}: the seeded route gets to block ${q.x === Infinity ? "the end" : (q.x / 30).toFixed(1)} (was ${ctx.stuck.block})`);
  log({ kind: "seed", level: n, at: ctx.at, reached: q.x === Infinity ? "end" : +(q.x / 30).toFixed(1), was: ctx.stuck.block, unstuck });
  if (a.includes("--write") && unstuck) {
    fs.copyFileSync(file, path.join(ROOT, "local", "tmp", `${tag(n)}.before-stuckhelp.json`));
    saved.events = ev; saved.ok = !!q.r.done; saved.dieX = q.r.done ? null : q.x; fs.writeFileSync(file, JSON.stringify(saved));
    console.log(`written; carry on: node tools/difficulty_solve.js ${n} --resume --from ${Math.max(0, Math.round(q.x - 600))} --no-traps`);
  }
}

if (cmd === "pack") pack(); else if (cmd === "put") put(); else if (cmd === "seed") seed();
else { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
