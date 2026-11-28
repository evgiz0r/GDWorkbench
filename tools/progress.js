// The level-in-progress store (LEVELPAGE.md; Evgeni 2026-11-28: "in the process i dont play enough. or view ... I think would
// be cool to have a 'level in progress' page. where its dedicated to that level"). One file per level being built,
// local/levelpage/<base>/progress.json, written by the pipeline AS EACH STAGE LANDS (typebuild: the song plan, every
// section the moment it is generated and checked alone, the joined layout, make's solve and deco, the judge), read by the
// level's own page (tools/levelpage.js): the stages with their state, each section playable on its own, the judge, now / next.
//
//   const PG = require("./progress.js");
//   PG.start(base, { name, song, brief, steps? })          a new build (keeps the old sections' notes)
//   PG.step(base, id, state, { note, est_min, basis })     id: plan | sections | layout | solve | deco | judge | sheets | review
//                                                          state: todo | doing | done | failed | waiting
//   PG.section(base, i, patch)                             { label, kind, mode, speed, type, seed, b0, b1, t0, t1, from, to,
//                                                            state, presses, label, tight_ms, note, level, solution }
//   PG.judge(base, reportText)                             the judge report (tools/report.js) -> score, parts, notes
//   PG.now(base, now, next)                                one line each: what runs now, what comes next
//   PG.stage(base, "layout" | "deco" | "final", { file })   a build stage's level is on disk (make.js putStages calls it)
//
//   node tools/progress.js show <base>                     the stages and sections as text
//   node tools/progress.js start <base> --name "GDLM 44 hellgate" [--level levels/x.gdlvl] [--steps id:label,...]   by hand
//   node tools/progress.js step <base> <id> <state> [--note "..."]
//   node tools/progress.js section <base> <i> '{"label":"auto chase","file":"levels/x.gdlvl","state":"done","t0":180.7}'
//   node tools/progress.js meta <base> '{"level":"levels/x.gdlvl","next":"..."}'      any top-level field
//   node tools/progress.js now <base> "<now>" ["<next>"]
//   node tools/progress.js from-level <levels/x.gdlvl> [--spec specs/x.json] [--base b]   backfill a level built before this
//        existed: sections from the spec's sectionsInfo, times from the saved route, the judge from <level>.report.txt
//   node tools/progress.js pending                         levels changed since their last push (run on every wake, and when a job ends)
//   node tools/progress.js rows <base> [--out dir]         the page's live database rows (collection "progress": doc
//        "state" + one doc "sec-<i>" per section with its own level), as files for one ArtifactData batch; prints the call
//
// The page reads its data.json (the snapshot it was published with) and then the database, newest `at` wins, so a section
// pushed with `rows` shows at once without a republish. Small: a section's level alone is a few KB; the full level goes in
// the page's levels.js at publish time.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), DIR = process.env.GDLM_PROGRESS_DIR || path.join(ROOT, "local", "levelpage");
const STEPS = [
  ["plan", "song plan"], ["sections", "sections generated"], ["layout", "layout joined"], ["solve", "solved + route"],
  ["deco", "deco pass"], ["judge", "judge report"], ["sheets", "deco sheets"], ["review", "your look"],
];
const STATES = new Set(["todo", "doing", "done", "failed", "waiting"]);
const fileOf = base => path.join(DIR, String(base).replace(/\.gdlvl$/, "").replace(/[^\w-]+/g, ""), "progress.json");
function read(base) { try { return JSON.parse(fs.readFileSync(fileOf(base), "utf8")); } catch (e) { return null; } }
function write(base, p) { p.at = new Date().toISOString(); const f = fileOf(base); fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + ".tmp" + process.pid; fs.writeFileSync(tmp, JSON.stringify(p, null, 1)); fs.renameSync(tmp, f); return p; }
const fresh = (base, o) => ({ base, name: o.name || base, song: o.song || null, brief: o.brief || null, level: o.level || null,
  now: "", next: "", steps: (o.steps || STEPS).map(([id, label]) => ({ id, label, state: "todo" })), sections: [], judge: null });
function upd(base, fn) { const p = read(base) || fresh(base, {}); fn(p); return write(base, p); }

function start(base, o = {}) {
  const old = read(base), p = fresh(base, o);
  if (old) p.history = (old.history || []).concat([{ at: old.at, judge: old.judge ? old.judge.score : null }]).slice(-12);
  if (old && old.sections) p.notes = Object.assign({}, old.notes, Object.fromEntries(old.sections.filter(s => s.note).map(s => [s.i, s.note])));
  return write(base, p);
}
function step(base, id, state, o = {}) {
  if (!STATES.has(state)) throw new Error("state: " + [...STATES].join(" | "));
  return upd(base, p => {
    let s = p.steps.find(x => x.id === id); if (!s) { s = { id, label: o.label || id }; p.steps.push(s); }
    s.state = state; s.at = new Date().toISOString();
    for (const k of ["note", "est_min", "basis", "label", "pic"]) if (o[k] != null) s[k] = o[k];
    if (state === "doing") s.started = s.at; if (state === "done" || state === "failed") s.done_at = s.at;
    if (o.now != null) p.now = o.now; if (o.next != null) p.next = o.next;
  });
}
function section(base, i, patch) {
  return upd(base, p => {
    let s = p.sections.find(x => x.i === i); if (!s) { s = { i, state: "todo" }; p.sections.push(s); p.sections.sort((a, b) => a.i - b.i); }
    Object.assign(s, patch, { at: new Date().toISOString() });
  });
}
// a build stage's level (tools/stages.js file, put by make.js): the page shows it as soon as it is written
function stage(base, name, o = {}) {
  return upd(base, p => { p.stages = p.stages || {}; p.stages[name] = Object.assign({ at: new Date().toISOString() }, o);
    const id = { layout: "layout", deco: "deco", final: "solve" }[name], st = id && p.steps.find(x => x.id === id);
    if (st && st.state !== "done" && name !== "final") { st.state = "done"; st.note = (st.note ? st.note + "; " : "") + "ready to view"; st.done_at = p.stages[name].at; } });
}
function now(base, a, b) { return upd(base, p => { p.now = a || ""; if (b != null) p.next = b; }); }
function meta(base, o) { return upd(base, p => Object.assign(p, o)); }

// the judge report (tools/report.js): "Layout 1.4/10  balance 1.8 · modes 10 · ..." + the rest as lines
function parseReport(text) {
  const lines = String(text || "").split(/\r?\n/), j = { score: null, parts: {}, lines: [], notes: [] };
  for (const l of lines) {
    const m = /^Layout\s+([\d.]+)\/10\s+(.*)$/.exec(l);
    if (m) { j.score = +m[1]; for (const q of m[2].split("·")) { const k = /^\s*(.+?)\s+([\d.]+)\s*$/.exec(q); if (k) j.parts[k[1]] = +k[2]; } continue; }
    const r = /^(Difficulty|Fairness|Taste|Deco|Visual|Secret ways|View)\s*:?\s+(.*)$/.exec(l); if (r) { j.lines.push([r[1], r[2]]); continue; }
    const n = /^\s+\d+\.\s+([\d.]+) s(?:, block ([\d.]+))?: (.*)$/.exec(l); if (n) j.notes.push({ t: +n[1], block: n[2] ? +n[2] : null, text: n[3] });
    const v = /^\s+! ([\d.]+) s (.*)$/.exec(l); if (v) j.notes.push({ t: +v[1], text: v[2], visual: true });
  }
  return j;
}
function judge(base, text) { return upd(base, p => { p.judge = Object.assign(parseReport(text), { at: new Date().toISOString() }); }); }

// x (columns of the level's map) -> seconds on a route: the first tick the player is past it
function timesOn(level, events, cols) {
  const { GD } = require("./io.js"), w = GD.makeWorld(level.objects, level.header), r = GD.run(w, events || []), pth = r.path || [];
  const TPS = GD.PHYS.TPS, X = s => (GD.progressX ? GD.progressX(s) : s.x);
  return cols.map(c => { const i = pth.findIndex(s => X(s) >= c * 30); return i < 0 ? null : +(i / TPS).toFixed(2); });
}
function fromLevel(file, o = {}) {
  const { readGdlvl } = require("./io.js"), L = readGdlvl(path.join(ROOT, file)), base = o.base || path.basename(file).replace(/\.gdlvl$/, "");
  let lv = null; try { global.window = global.window || {}; delete require.cache[require.resolve("../viewer/levels.js")]; require("../viewer/levels.js");
    lv = (window.GD_LEVELS || []).find(x => x.file === file.replace(/\\/g, "/")); } catch (e) {}
  const specF = o.spec || (L.record && null), spec = specF ? JSON.parse(fs.readFileSync(path.join(ROOT, specF), "utf8")) : null;
  const name = (spec && spec.name) || L.name || base;
  const p = read(base) || fresh(base, { name });
  p.name = name; p.level = file.replace(/\\/g, "/");
  if (lv && lv.song) p.song = lv.song;
  const info = (spec && spec.sectionsInfo) || [];
  const ts = info.length && lv && lv.solution ? timesOn(L.level, lv.solution.events, info.map(s => s.from).concat([info[info.length - 1].to])) : [];
  p.sections = info.map((s, i) => Object.assign({}, (p.sections || []).find(x => x.i === i) || {}, { i, kind: s.kind, mode: s.mode, speed: s.speed, type: s.type, seed: s.seed, look: s.look,
    from: s.from, to: s.to, b0: s.beat, t0: ts[i] ?? null, t1: ts[i + 1] ?? null, state: "done", inLevel: true }));
  const st = id => p.steps.find(x => x.id === id);
  for (const id of ["plan", "sections", "layout"]) if (info.length) Object.assign(st(id), { state: "done" });
  if (lv && lv.solution && lv.solution.ok) Object.assign(st("solve"), { state: "done", note: lv.solution.events.filter(e => e.type === "press").length + " presses" });
  if (L.level.objects.length > 2000) st("deco").state = "done";
  const rep = path.join(ROOT, file.replace(/\.gdlvl$/, ".report.txt"));
  if (fs.existsSync(rep)) { p.judge = Object.assign(parseReport(fs.readFileSync(rep, "utf8")), { at: fs.statSync(rep).mtime.toISOString() }); st("judge").state = "done";
    if (/Deco sheets[^\n]*sheet_\d/.test(fs.readFileSync(rep, "utf8"))) st("sheets").state = "done"; }
  if (st("judge").state === "done" && st("review").state === "todo") st("review").state = "waiting";
  if (o.now != null) p.now = o.now; if (o.next != null) p.next = o.next;
  return write(base, p);
}

// the page's live rows: doc "state" (everything but the section levels) + "sec-<i>" (a section's own level + route)
function rows(base, out) {
  const p = read(base); if (!p) throw new Error("no progress for " + base);
  p.pushedAt = p.at; { const f = fileOf(base), tmp = f + ".tmp" + process.pid; fs.writeFileSync(tmp, JSON.stringify(p, null, 1)); fs.renameSync(tmp, f); }   // written by the session that runs the call
  fs.mkdirSync(out, { recursive: true });
  const st = JSON.parse(JSON.stringify(p)); for (const s of st.sections) { s.hasLevel = !!s.level; delete s.level; delete s.solution; }
  const docs = [["state", st]];
  for (const s of p.sections) if (s.level) docs.push(["sec-" + s.i, { i: s.i, at: s.at, level: s.level, solution: s.solution || null }]);
  const ops = [];
  for (const [id, d] of docs) { const f = path.join(out, id + ".json"); fs.writeFileSync(f, JSON.stringify(d)); ops.push({ action: "set", collection: "progress", doc_id: id, file_path: f });
    if (fs.statSync(f).size > 240000) console.log("!! " + id + " is " + Math.round(fs.statSync(f).size / 1024) + " KB: over the row limit, it shows only after a republish"); }
  return ops;
}

// levels whose local progress changed since their rows were last made: the page shows them stale until a session pushes
// (node jobs cannot write the page's database -- only a Claude session's ArtifactData call can; LEVELPAGE.md "Keeping it live")
function pending() {
  let ds = []; try { ds = fs.readdirSync(DIR); } catch (e) {}
  return ds.map(b => ({ base: b, p: read(b) })).filter(x => x.p && x.p.at && (!x.p.pushedAt || x.p.pushedAt < x.p.at)).map(x => ({ base: x.base, at: x.p.at, pushedAt: x.p.pushedAt || null }));
}

module.exports = { pending, start, step, section, stage, judge, now, meta, read, write, fromLevel, rows, parseReport, fileOf, STEPS };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const cmd = a[0];
  if (cmd === "show") { const p = read(a[1]); if (!p) { console.log("no progress for " + a[1]); process.exit(1); }
    console.log(`${p.name}  (${p.at})\nnow: ${p.now || "-"}\nnext: ${p.next || "-"}`);
    for (const s of p.steps) console.log(`  ${{ done: "✓", doing: "✱", failed: "✗", waiting: "…", todo: "○" }[s.state] || "?"} ${s.label}${s.note ? " -- " + s.note : ""}`);
    for (const s of p.sections) console.log(`  s${s.i} ${s.state.padEnd(6)} ${String(s.mode || "").padEnd(7)} ${s.type || ""} ${s.t0 != null ? s.t0 + "-" + s.t1 + " s" : ""}${s.level ? " (own level)" : ""}${s.note ? " -- " + s.note : ""}`);
    if (p.judge) console.log(`  judge: Layout ${p.judge.score}/10`);
  } else if (cmd === "step") { step(a[1], a[2], a[3], { note: opt("--note") }); console.log("ok");
  } else if (cmd === "start") { start(a[1], { name: opt("--name") || a[1], level: opt("--level"), steps: opt("--steps") ? opt("--steps").split(",").map(x => x.split(":")) : undefined }); console.log("ok");
  } else if (cmd === "section") { section(a[1], +a[2], JSON.parse(a[3] || "{}")); console.log("ok");
  } else if (cmd === "meta") { meta(a[1], JSON.parse(a[2] || "{}")); console.log("ok");
  } else if (cmd === "now") { now(a[1], a[2], a[3]); console.log("ok");
  } else if (cmd === "from-level") { const p = fromLevel(a[1], { spec: opt("--spec"), base: opt("--base"), now: opt("--now"), next: opt("--next") }); console.log(fileOf(p.base) + ": " + p.sections.length + " sections");
  } else if (cmd === "pending") { const l = pending(); if (!l.length) console.log("every level page is up to date");
    for (const x of l) console.log(`${x.base}: changed ${x.at}, last pushed ${x.pushedAt || "never"} -> node tools/progress.js rows ${x.base}, then run its ArtifactData batch`);
  } else if (cmd === "rows") { const out = opt("--out") || path.join(path.dirname(fileOf(a[1])), "rows"), ops = rows(a[1], out);
    console.log("ArtifactData batch on the level page's url, operations:\n" + JSON.stringify(ops, null, 1));
  } else { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
}
