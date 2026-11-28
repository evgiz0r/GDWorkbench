// node tests/levelpage.js -- the level-in-progress store (tools/progress.js) and page (tools/levelpage.js), LEVELPAGE.md
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), assert = require("assert");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lp-"));
process.env.GDLM_PROGRESS_DIR = path.join(tmp, "store");
const PG = require("../tools/progress.js");

// the store: start -> steps -> sections -> judge, each write readable at once
PG.start("t_level", { name: "GDLM 99 test level", song: { id: 1175526, from: 0.3 } });
let p = PG.read("t_level");
assert.deepStrictEqual(p.steps.map(s => s.id), PG.STEPS.map(s => s[0]));
assert(p.steps.every(s => s.state === "todo"));
PG.step("t_level", "plan", "done", { note: "2 sections", now: "generating", next: "join" });
PG.section("t_level", 1, { mode: "ship", state: "doing" }); PG.section("t_level", 0, { mode: "cube", state: "done", level: "kS38,1;1,1,2,15,3,15;", solution: { ok: true, events: [] } });
p = PG.read("t_level");
assert.strictEqual(p.now, "generating"); assert.strictEqual(p.steps[0].state, "done"); assert(p.steps[0].done_at);
assert.deepStrictEqual(p.sections.map(s => s.i), [0, 1], "sections kept in order");
assert.throws(() => PG.step("t_level", "plan", "weird"));
PG.stage("t_level", "layout", { file: "local/wip/x/t_level.stages/layout.gdlvl" });
assert.strictEqual(PG.read("t_level").steps.find(s => s.id === "layout").state, "done", "a layout stage on disk = ready to view");

// the judge report parsed into a score, parts and spot notes
const j = PG.parseReport("GDLM 78 x: 64.3 s\nLayout     1.4/10  balance 1.8 · modes 10 · transitions 0\nTaste      73/100\nTop notes (5 of 40):\n  1. 5.22 s, block 54.2: lazy slide: ship\n  ! 6 s visual: 3d: flat bars\n");
assert.strictEqual(j.score, 1.4); assert.deepStrictEqual(j.parts, { balance: 1.8, modes: 10, transitions: 0 });
assert.strictEqual(j.notes.length, 2); assert.strictEqual(j.notes[0].t, 5.22); assert(j.notes[1].visual);
assert.deepStrictEqual(j.lines[0], ["Taste", "73/100"]);

// the live rows: "state" without the levels, one "sec-<i>" per section level
const ops = PG.rows("t_level", path.join(tmp, "rows"));
assert.deepStrictEqual(ops.map(o => o.doc_id), ["state", "sec-0"]);
const st = JSON.parse(fs.readFileSync(ops[0].file_path, "utf8"));
assert(!st.sections[0].level && st.sections[0].hasLevel, "state carries no level strings");

// the page: the viewer build with the panel split around the canvas, this level's entries only, data.json
const LP = require("../tools/levelpage.js"), out = path.join(tmp, "page");
const r = LP.build("t_level", { out });
const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
assert(html.indexOf('id="lp"') < html.indexOf("<header>") && html.indexOf('id="lp2"') > html.indexOf('id="views"') && html.indexOf('id="lp2"') < html.indexOf("\n<main>"), "panel above the header, sections under the canvas");
assert(/<title>Test level in progress<\/title>/.test(html), "own title");
global.window = {}; eval(fs.readFileSync(path.join(out, "levels.js"), "utf8"));
assert.deepStrictEqual(window.GD_LEVELS.map(e => e.file), ["lp/s0.gdlvl"], "only this level's own entries");
assert(window.GD_LEVELS[0].song && Math.abs(window.GD_LEVELS[0].song.offset - 0.3) < 1e-6);
const data = JSON.parse(fs.readFileSync(path.join(out, "data.json"), "utf8"));
assert(data.sections[0].hasLevel && !data.sections[0].level);
const pub = JSON.parse(fs.readFileSync(path.join(out, "publish.json"), "utf8"));
assert(pub.files["data.json"] && pub.capabilities.db && pub.capabilities.comments);
fs.rmSync(tmp, { recursive: true, force: true });
console.log("ok: progress store, judge parse, live rows, level page (" + r.entries + " entry)");
