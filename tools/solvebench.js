// node tools/solvebench.js make [--only <regex>]  -- (re)write the frozen bench levels into levels/bench/
// node tools/solvebench.js run [--only <regex>] [--label <name>] [--vs <label>] [--every coarse|8|4]
//   -- the solver's benchmark in the cloud (Evgeni 2026-11-29: "we need to make some layout which is not too easy. or sets
//   of layouts so we dont have to wait for pc"). A fixed set of hard levels of our own -- flying corridors (tools/flylab.js),
//   the section generators at the insane tier, our own full levels -- solved one by one the way make/layoutcheck do
//   (GD.solveAny coarse), each result streamed to local/solvebench/<label>/results.jsonl and summary.md as it lands (peek
//   any time). --vs <label>: each case's time against an earlier run (a solver change measured on the same set).
//   The bench levels are frozen files, so a generator change never moves the benchmark; `make` only when you mean to.
//   Env passes through, so GDLM_NORESUME=1 / GDLM_GAMEONLY=0 etc. compare one switch. PERF.md "The cloud bench".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), BENCH = path.join(ROOT, "levels", "bench");

// our own full levels, solved as they are (their files move with their builds: a changed level is a changed case)
const LEVELS = ["levels/gdlm_78_two_moons_rising.gdlvl", "levels/gdlm_44_hellgate.gdlvl", "levels/gdlm_73_sunny_streets.gdlvl",
  "levels/gdlm_76_night_shift.gdlvl", "levels/gdlm_77_missing_physics_lab.gdlvl", "levels/gdlm_79_dual_lab.gdlvl"];

function make(only) {
  fs.mkdirSync(BENCH, { recursive: true });
  const FL = require("./flylab.js"), SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), { build } = require("./make.js");
  const tpl = () => readGdlvl(path.join(ROOT, "levels", "gdlm_77_missing_physics_lab.gdlvl"));
  const put = (name, objects, header) => { if (only && !new RegExp(only).test(name)) return; const t = tpl(); t.level.objects = objects; if (header) t.level.header = header;
    GD.setField(t.rec, "k2", "s", "GDLM bench " + name); writeGdlvl(path.join(BENCH, name + ".gdlvl"), t.rec, t.level); console.log("  " + name + ": " + objects.length + " objects"); };
  // flying: the 3x mini corridor at 3 rows (the hard one) and 4 rows, a 2x one, two seeds; the aiming band at 5 and 4 rows
  put("fly_a_g3_s3_1", FL.layoutA(1, 160, 3, 3)); put("fly_a_g3_s3_2", FL.layoutA(2, 160, 3, 3));
  put("fly_a_g4_s3_1", FL.layoutA(1, 160, 4, 3)); put("fly_a_g3_s2_1", FL.layoutA(1, 160, 3, 2));
  put("fly_b_g5_1", FL.layoutB(1, 14, 12, 5)); put("fly_b_g4_2", FL.layoutB(2, 14, 12, 4));
  // moving hazards: a 2x cube held under bobbing spike bars, plain and with 30 more moving blocks a bar (Deadlocked's cube
  // parts move hundreds of objects: the per-step cost of moving objects)
  put("move_c_1", FL.layoutC(1, 30, 9, 2, 0)); put("move_c_crowd_1", FL.layoutC(1, 30, 9, 2, 30));
  // the generators at the top tier, 120 columns: the sections make / typebuild solve all day
  for (const key of ["fly", "wave", "flappy", "ball", "staircase", "opencube", "dual"]) {
    if (only && !new RegExp(only).test("gen_" + key + "_insane")) continue;
    let z; try { z = SG.make(key, { cols: 120, seed: 1, tier: "insane" }); } catch (e) { console.log("  gen " + key + ": " + e.message); continue; }
    z.key = key; const lv = build(LC.specOf(z).spec, "bench:" + key, {}).level;
    put("gen_" + key + "_insane", lv.objects, lv.header);
  }
}

function cases() {
  const out = [];
  if (fs.existsSync(BENCH)) for (const f of fs.readdirSync(BENCH).filter(f => f.endsWith(".gdlvl")).sort()) out.push({ name: f.replace(/\.gdlvl$/, ""), file: path.join(BENCH, f) });
  for (const f of LEVELS) if (fs.existsSync(path.join(ROOT, f))) out.push({ name: path.basename(f, ".gdlvl").replace(/^gdlm_/, "lv_"), file: path.join(ROOT, f) });
  return out;
}

function run(o) {
  const dir = path.join(ROOT, "local", "solvebench", o.label); fs.mkdirSync(dir, { recursive: true });
  const R = path.join(dir, "results.jsonl"); fs.writeFileSync(R, "");
  const prev = {};
  if (o.vs) { const p = path.join(ROOT, "local", "solvebench", o.vs, "results.jsonl"); if (fs.existsSync(p)) for (const l of fs.readFileSync(p, "utf8").split("\n")) if (l) { const j = JSON.parse(l); prev[j.name] = j; } }
  const list = cases().filter(c => !o.only || new RegExp(o.only).test(c.name)), rows = [];
  for (const c of list) {
    const lv = readGdlvl(c.file), w = GD.makeWorld(lv.level.objects, lv.level.header);
    for (const k in GD.SWEEPSTATS) if (typeof GD.SWEEPSTATS[k] === "number") GD.SWEEPSTATS[k] = 0;
    const t0 = Date.now(), opts = o.every === "coarse" ? { coarse: true } : { every: +o.every };
    let r; try { r = GD.solveAny(w, opts); } catch (e) { r = { ok: false, why: "threw: " + e.message }; }
    const secs = (Date.now() - t0) / 1000, p = prev[c.name];
    const row = { name: c.name, ok: !!r.ok, secs: +secs.toFixed(2), every: r.every, steps: GD.SWEEPSTATS.steps, maxFront: GD.SWEEPSTATS.maxFront,
      presses: r.ok ? (r.events || []).filter(e => e.type === "press").length : null, why: r.ok ? undefined : r.why, prev: p ? p.secs : undefined };
    rows.push(row); fs.appendFileSync(R, JSON.stringify(row) + "\n");
    const tot = rows.reduce((a, x) => a + x.secs, 0), ptot = rows.reduce((a, x) => a + (x.prev || 0), 0);
    const md = [`# solve bench ${o.label}${o.vs ? " vs " + o.vs : ""}  (${rows.length}/${list.length} done, ${tot.toFixed(1)} s${o.vs ? ", before " + ptot.toFixed(1) + " s" : ""}, ${new Date().toISOString()})`, "",
      "| case | clears | s | " + (o.vs ? "before | " : "") + "grain | steps | front | presses |", "|---|---|---|" + (o.vs ? "---|" : "") + "---|---|---|---|",
      ...rows.map(x => `| ${x.name} | ${x.ok ? "yes" : "NO " + (x.why || "")} | ${x.secs} | ${o.vs ? (x.prev != null ? x.prev : "-") + " | " : ""}${x.every || "-"} | ${x.steps} | ${x.maxFront} | ${x.presses ?? "-"} |`)];
    fs.writeFileSync(path.join(dir, "summary.md"), md.join("\n") + "\n");
    console.log(`${rows.length}/${list.length} ${c.name.padEnd(22)} ${row.ok ? "ok  " : "FAIL"} ${String(row.secs).padStart(7)} s${p ? `  (was ${p.secs} s, ${(row.secs / p.secs).toFixed(2)}x)` : ""}  grain ${row.every || "-"}  front ${row.maxFront}`);
  }
  console.log("-> " + path.relative(process.cwd(), path.join(dir, "summary.md")));
  return rows;
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf("--" + n); return i >= 0 ? a[i + 1] : d; };
  if (a[0] === "make") make(opt("only"));
  else if (a[0] === "run") run({ only: opt("only"), label: opt("label", "latest"), vs: opt("vs"), every: opt("every", "coarse") });
  else console.log("usage: node tools/solvebench.js make | run [--only re] [--label L] [--vs L] [--every coarse|8|4]");
}
module.exports = { cases, run, make };
