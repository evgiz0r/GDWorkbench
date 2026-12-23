// node tests/sectiongen_page.js -- tools/sectiongen.js as the catalogue page runs it: no `process`, no layoutcheck, the
// real-physics replayer (lib/planreplay.js) given by the caller. Evgeni 2026-11-28, the 🎲 generator on a dual piece:
// "process is not defined" (a node-only debug line reached the page). Every type is made once here, plus the dual styles
// and tops, so node-only code on any page path fails before a republish. ~1-3 min.
const vm = require("vm"), fs = require("fs"), path = require("path");
const PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), { GD } = require("../tools/io.js");
// the page's own text (tools/pagebundle.js, what tools/designs.js and tools/genlab.js put in the pages), run with no node globals
const win = { GD, SceneJoin: SJ, PlanReplay: PR }, ctx = vm.createContext({ window: win, console, Math, JSON, Date, Array, Object, Number, String, Set, Map, Error, isNaN, parseInt, parseFloat, Infinity, NaN });
vm.runInContext(require("../tools/pagebundle.js").sectionGen(), ctx, { filename: "sectiongen (page bundle)" });
const SG = win.SectionGen, rp = (z, o) => PR.replay(z, Object.assign({ GD, SJ }, o || {}));
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const run = (key, o, tag) => { try { const z = SG.make(key, Object.assign({ cols: 40, seed: 1, tier: "normal", verify: false, replayer: rp, pageSim: true }, o)); ok(z && z.map, tag); }
  catch (e) { ok(false, `${tag}: ${e.message}`); } };
for (const k of SG.KEYS) if (k !== "dual") run(k, {}, k);
for (const base of ["opencube", "fly", "wave"]) for (const [top, st] of [["same", 1], ["same", 3], ["ship", 3], ["wave", 1], ["auto", 3], ["same", 5], ["cube", 5]]) run("dual", { base, top, dualStyle: st }, `dual ${base} top ${top} style ${st}`);
console.log(bad ? bad + " FAILED" : "all ok"); process.exit(bad ? 1 : 0);
