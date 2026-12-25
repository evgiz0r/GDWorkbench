// node tests/fast_states.js  -- sim states stay "fast" objects. On V8 (node 22) Object.assign({}, state) of a 20+ field
// state makes a dictionary-mode object: 5.8 us a copy and slow field reads in every step, where { ...state } keeps the
// fast shape (64 ns). Every solver, window measure and replay copies states, so one slow copy anywhere slowed all of
// them 2-5x (GDLM 41's whole solve 9.0 s -> 1.6 s once fixed, 2026-11-23; PHYSICS.md "Incremental solving").
// Since 2026-12-23 the copy is GD.cloneState(s) (lib/physics.js State: every field, always in one order), not { ...s }: spreads of
// states of several shapes gave every copy a hidden class of its own and step() ran in V8's slow path (PERF.md "One class of state").
// Checks: (1) no `Object.assign({}, <state>)` / JSON copy in lib/ or tools/, no { ...state } in lib/; (2) every field physics.js
// and dual.js give a state is one State copies; (3) the states of a replay are fast objects of ONE hidden class, and the world,
// the play world and their objects are fast too (V8's own test, so this re-runs itself with --allow-natives-syntax). ~1 s.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
if (!process.execArgv.includes("--allow-natives-syntax")) {
  const r = require("child_process").spawnSync(process.execPath, ["--allow-natives-syntax", __filename], { stdio: "inherit", windowsHide: true });
  process.exit(r.status === null ? 1 : r.status);
}
let fail = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
// (1) the pattern, on names that hold a state (s, st, s0, state, a path entry, a search node's s)
const STATE = /Object\.assign\(\{\},\s*(s|st|s0|state|n\.s|path\[[^\]]*\]|p\[[^\]]*\])\s*\)/;
// a state through JSON is slow too (sync.js pressWindows, 2026-12-23: 19 s -> 11 s on GDLM 110 without it)
const JSONED = /JSON\.parse\(JSON\.stringify\(\s*(s|st|s0|state|n\.s|path\[[^\]]*\]|base\[[^\]]*\])\s*\)\)/;
const SPREAD = /[=(:]\s*\{ \.\.\.(s|st|s0|state|n\.s|sn\.s|q\.s|path\[[^\]]*\]) \}/;
const SPREAD_OK = ["layoutplayer.js", "paintfit.js"];   // the page's own snapshots (a deep copy, one a tick at most); shapes, not states
for (const dir of ["lib", "tools"]) for (const f of fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith(".js"))) {
  fs.readFileSync(path.join(ROOT, dir, f), "utf8").split(/\r?\n/).forEach((l, i) => {
    if (STATE.test(l.replace(/\/\/.*$/, ""))) ok(false, `${dir}/${f}:${i + 1} copies a state with Object.assign({}, ...): use GD.cloneState(s)`);
    if (dir === "lib" && SPREAD.test(l.replace(/\/\/.*$/, "")) && !/JSON\.stringify/.test(l) && !SPREAD_OK.includes(f)) ok(false, `${dir}/${f}:${i + 1} copies a state with a spread: use GD.cloneState(s)`);
    if (JSONED.test(l.replace(/\/\/.*$/, "")) && !/structuredClone/.test(l)) ok(false, `${dir}/${f}:${i + 1} copies a state through JSON: use GD.cloneState(s)`);
  });
}
// (2) the fields: each `s.name = ` in the sim is one of State's (a field left out would be lost at the next copy)
const src = f => fs.readFileSync(path.join(ROOT, "lib", f), "utf8").split(/\r?\n/).map(l => l.replace(/\/\/.*$/, "")).join("\n");
const phys = src("physics.js"), a0 = phys.indexOf("function State(s) {"), body = phys.slice(a0, phys.indexOf("\n  }\n", a0));
const has = new Set([...body.matchAll(/this\.(\w+) =/g)].map(m => m[1])), given = new Set();
for (const t of [phys, src("dual.js")]) for (const m of t.matchAll(/(?<![\w.])(?:s|st)\.(\w+)(?:\s*[-+*|]?=(?!=)|\+\+|--)/g)) given.add(m[1]);
const lost = [...given].filter(k => !has.has(k));
ok(has.size > 100 && lost.length === 0, `State copies every field the sim gives a state (${given.size} given, ${has.size} copied)` + (lost.length ? ": missing " + lost.join(", ") : ""));
// (3) V8's own verdict on real states
const isFast = new Function("o", "return %HasFastProperties(o)"), sameMap = new Function("a", "b", "return %HaveSameMap(a, b)");
const { GD, readGdlvl } = require("../tools/io.js");
Object.assign(GD, require("../lib/difficulty.js"));
const L = readGdlvl(path.join(ROOT, "levels", "archive", "gdlm_45_first_flight.gdlvl"));   // modes and triggers: the most fields
const w = GD.makeWorld(L.level.objects, L.level.header);
const r = GD.run(w, [{ tick: 40, type: "press" }, { tick: 44, type: "release" }]);
const slow = r.path.filter(s => s && !isFast(s)).length;
ok(slow === 0, `replay states fast (${r.path.length - slow} of ${r.path.length})`);
const s = r.path[r.path.length - 1];
ok(isFast(GD.cloneState(s)), "GD.cloneState keeps it fast");
const other = r.path.filter(q => q && !sameMap(q, s)).length;
ok(other === 0, `replay states are one hidden class (${other} of ${r.path.length} are not)`);
{ const H = readGdlvl(path.join(ROOT, "levels", "gdlm_100_clubstep.gdlvl")), W = GD.makeWorld(H.level.objects, H.level.header), P = GD.playWorld(W);
  for (let k = 0; k < 2; k++) GD.run(P, [{ tick: 40, type: "press" }, { tick: 44, type: "release" }]);   // what a run adds to a world counts too
  ok(isFast(W) && isFast(P) && P !== W && isFast(GD.playWorld(W)), "the world and its play world are fast objects");
  ok(P.items.every(b => isFast(b) && (!b._mv || isFast(b._mv))), "so are its objects"); }
// (4) stepOne under V8's limit: over 61,440 bytes of bytecode a function is never optimized and every tick takes twice as long
// (2026-12-25, PERF.md "The size of stepOne")
{
  const code = `const { GD, readGdlvl } = require(${JSON.stringify(path.join(ROOT, "tools", "io.js"))}); const L = readGdlvl(${JSON.stringify(path.join(ROOT, "levels", "archive", "gdlm_45_first_flight.gdlvl"))}); GD.run(GD.makeWorld(L.level.objects, L.level.header), []);`;
  const r = require("child_process").spawnSync(process.execPath, ["--print-bytecode", "--print-bytecode-filter=stepOne", "-e", code], { encoding: "utf8", maxBuffer: 1 << 28, windowsHide: true });
  const n = Math.max(0, ...[...(r.stdout || "").matchAll(/^Bytecode length: (\d+)/gm)].map(m => +m[1]));
  ok(n > 10000 && n < 60000, `stepOne is ${n} bytes of bytecode (V8 stops optimizing at 61440; keep it under 60000)`);
}
console.log(fail ? fail + " failed" : "all ok");
process.exit(fail ? 1 : 0);
