// node tools/storyloop.js <builder.js | spec.json> [--from s --to s] [--no-video] [--out dir]
//
// The self-iteration loop for a story level (Evgeni 2026-11-29 on the 3D story level: "i want you to somehow be able to self
// iterate over such thing"; his priorities: "whats important is the coherent views, no out of screen play. no hiding of
// gameplay that i need. good solid transitions"). One command, one round:
//   1  build: the builder script with --make (or make.js on the spec);
//   2  route: the build's planned taps saved as the route when they clear (tools/taproute.js), so the video shows a player;
//   3  the mechanical gates (any FAIL = NOT READY):
//        rules   every FAIL / WARN the scene printed (tools/depth3d.js rules 1-10: path marked, cube in the frame at one
//                height, jumps over, settle, nothing of the 2D level showing, fallers down in time and in view, props off the
//                lane ahead)
//        route   the taps clear the level (else the death spot)
//        theme   every depth station has a theme: no plain pyramid / box stand-ins (Evgeni: "no simple blocks or spikes")
//        beats   every story beat of spec.story.beats [{t, say}] lies inside the level
//   4  frames: a video of [from, to] (tools/video.js, the viewer's look), one frame per story beat, captioned with what it must
//      show, on one contact sheet -> <out>/sheet.jpg, plus <out>/report.md. The judge (the session itself, or a person) looks at
//      the sheet against the captions and Evgeni's four priorities, writes what is off, fixes, runs again.
// Output: local/storyloop/<base>/ (round number kept in rounds.jsonl, one line a round: gates, frame count, time).
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
if (!args[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
const t0 = Date.now(), node = (a, o = {}) => cp.spawnSync(process.execPath, a, Object.assign({ cwd: ROOT, encoding: "utf8", windowsHide: true, maxBuffer: 64 << 20 }, o));

// 1 build
let specFile = path.resolve(args[0]), buildOut = "";
if (/\.js$/.test(specFile)) {
  const r = node([specFile, "--make"]); buildOut = (r.stdout || "") + (r.stderr || "");
  const m = (r.stdout || "").match(/^(\S+\.json): /m); specFile = m ? m[1] : null;
  if (r.status) { console.log(buildOut.split("\n").slice(-30).join("\n")); console.log("NOT READY: the build failed"); process.exit(1); }
} else { const r = node([path.join(ROOT, "tools", "make.js"), specFile]); buildOut = (r.stdout || "") + (r.stderr || ""); if (r.status) { console.log(buildOut.slice(-3000)); process.exit(1); } }
const spec = JSON.parse(fs.readFileSync(specFile, "utf8")), slug = spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
const level = path.join(ROOT, "levels", slug + ".gdlvl"), out = path.resolve(opt("--out", path.join(ROOT, "local", "storyloop", slug)));
fs.mkdirSync(out, { recursive: true });
const gates = [], gate = (name, ok, what) => gates.push({ name, ok, what });

// 2 route
// a spec with seedPresses has its route from the solver seeded with them (make.js); else the planned taps are tried
if (spec.seedPresses) { const L0 = require("./io.js").readGdlvl(level), sol = require("./solutions.js").get(L0.levelStr, true);
  const holds = sol && sol.events ? sol.events.filter((e, i, a) => e.type === "press" && a[i + 1] && a[i + 1].tick - e.tick > 240).length : 0;
  gate("route", !!(sol && sol.ok), sol && sol.ok ? `the saved route clears it (${sol.events.filter(e => e.type === "press").length} presses, ${holds} held over 1 s)` : "no saved route that clears it");
  // grace at every transition (Evgeni 2026-11-30: "cant die in like 0.5 seconds of transition", "in transitions where no
  // gameplay is done i shouldnt be able to die"): at each mode change on the route, no input AND held must both live 0.5 s
  if (sol && sol.ok) { const { GD } = require("./io.js"), w = GD.makeWorld(L0.level.objects, L0.level.header), p = GD.run(w, sol.events).path;
    const r = require("./waveentry.js").entries(GD, w, sol.events, p, { secs: 0.5, all: true }), bad = r.filter(q => q.noinput.dies || q.held.dies);
    gate("grace", !bad.length, bad.length ? bad.map(q => `${q.from} -> ${q.to} at ${q.t} s: ${q.noinput.dies ? "no input dies after " + q.noinput.at + " s" : ""}${q.held.dies ? " held dies after " + q.held.at + " s" : ""}`).join("; ") : `${r.length} mode changes, each lives 0.5 s pressed or not`); }
} else { const tap = require("./taproute.js").save(level);
  gate("route", tap.ok, tap.ok ? `the planned taps clear it (${tap.presses} presses)` : tap.why); }

// 3 gates
const notes = buildOut.split("\n").filter(l => /\b(FAIL|WARN)\b/.test(l)).map(l => l.trim());
gate("rules", !notes.some(l => /FAIL/.test(l)), notes.length ? notes.join("\n      ") : "no rule notes");
const sts = (spec.depth && spec.depth.stations) || [], plain = sts.filter(s => !s.theme);
gate("theme", !plain.length, plain.length ? `${plain.length} station(s) with plain stand-ins: ` + plain.map(s => s.t.join("-")).join(", ") : `${sts.length} station(s), all themed`);
const io = require("./io.js"), L = io.readGdlvl(level), xEnd = L.level.objects.reduce((m, q) => Math.max(m, q.x), 0), tEnd = xEnd / 311.58;
const beats = (spec.story && spec.story.beats) || [], outside = beats.filter(b => b.t < 0 || b.t > tEnd + 1);
gate("beats", !outside.length, outside.length ? "beats past the level's end: " + outside.map(b => b.t).join(", ") : `${beats.length} story beats`);

// 4 frames
let sheet = null;
if (!args.includes("--no-video")) {
  const from = +opt("--from", 0), to = +opt("--to", Math.ceil(tEnd + 1)), mp4 = path.join(out, "round.mp4");
  const v = node([path.join(ROOT, "tools", "video.js"), level, "--route", "--from", String(from), "--to", String(to), "--fps", "30", "--out", mp4]);
  if (v.status) gate("video", false, (v.stdout || "").slice(-500));
  else {
    const want = (beats.length ? beats : Array.from({ length: 12 }, (_, i) => ({ t: from + (to - from) * (i + 0.5) / 12, say: "" }))).filter(b => b.t >= from && b.t <= to);
    const frames = [];
    want.forEach((b, i) => { const f = path.join(out, `f${String(i).padStart(2, "0")}.png`);
      cp.spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(b.t - from), "-i", mp4, "-frames:v", "1", "-vf", "scale=640:-1", f], { windowsHide: true });
      if (fs.existsSync(f)) frames.push({ f, t: b.t, say: b.say || "" }); });
    sheet = path.join(out, "sheet.jpg");
    fs.writeFileSync(path.join(out, "frames.json"), JSON.stringify(frames));
    const py = `import json,sys\nfrom PIL import Image, ImageDraw\nfr=json.load(open(sys.argv[1]))\nims=[Image.open(x['f']).convert('RGB') for x in fr]\nw,h=ims[0].size\ncols=3\nS=Image.new('RGB',(w*cols,(h+34)*((len(ims)+cols-1)//cols)),(12,12,14))\nd=ImageDraw.Draw(S)\nfor i,(im,x) in enumerate(zip(ims,fr)):\n  X=(i%cols)*w; Y=(i//cols)*(h+34); S.paste(im,(X,Y+34)); d.text((X+6,Y+4),('%.1f s  ' % x['t'])+x['say'][:90],fill=(255,255,255))\nS.save(sys.argv[2],quality=85)\n`;
    const r = cp.spawnSync(process.env.PYTHON || "python", ["-c", py, path.join(out, "frames.json"), sheet], { encoding: "utf8", windowsHide: true });
    if (r.status) { gate("sheet", false, r.stderr.slice(-300)); sheet = null; }
  }
}

// report
const ready = gates.every(g => g.ok), rounds = path.join(out, "rounds.jsonl");
const n = fs.existsSync(rounds) ? fs.readFileSync(rounds, "utf8").trim().split("\n").filter(Boolean).length + 1 : 1;
const lines = [`# ${spec.name}: story loop round ${n}`, "", `${ready ? "READY for the picture judge" : "NOT READY"} (${((Date.now() - t0) / 1000).toFixed(0)} s)`, "",
  ...gates.map(g => `- ${g.ok ? "ok  " : "FAIL"} ${g.name}: ${g.what}`), "", "Judge the sheet against Evgeni's priorities: coherent views, no out-of-screen play, nothing hiding the gameplay he needs, solid transitions; and each caption.",
  sheet ? `Sheet: ${sheet}` : "No sheet."];
fs.writeFileSync(path.join(out, "report.md"), lines.join("\n") + "\n");
fs.appendFileSync(rounds, JSON.stringify({ at: new Date().toISOString(), round: n, ready, gates: gates.map(g => [g.name, g.ok]), secs: (Date.now() - t0) / 1000 }) + "\n");
console.log(lines.join("\n"));
process.exit(ready ? 0 : 1);
