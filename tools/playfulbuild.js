#!/usr/bin/env node
// node tools/playfulbuild.js <specs/NN_name.json> [--looks red=0,orange=28,...] [--out levels/x.gdlvl] [--title "GD name"] [--reuse-bare]
//   -> a typebuild level re-dressed in the PLAYFUL minimal look (MINIMAL.md "Playful"; Evgeni 2026-12-11 on GDLM 113 v1:
//      "nothing of the default stuff in the background ... much more playful ... pretty 2d stuff ... more glowy"):
//   1. a bare copy of the spec (structures: false; the typefx scene with its weather, moments, indicators and signature kept)
//      -> make.js -> levels/<base>_bare.gdlvl (replays the spec's seedPresses: ~3 min for 90 s)
//   2. tools/minimal.js --playful on it, a hue per section look (--looks, default: the brief's palette hues by look order)
//   3. tools/routesave.js: the bare level's saved route saved for the dressed one (~2 min), so the viewer and checks replay it
//   Out: the spec's level file (levels/<name>.gdlvl) unless --out. Gameplay is the bare build's, untouched.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const specFile = a[0];
if (!specFile) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 9).join("\n")); process.exit(1); }
const run = args => { const r = cp.spawnSync(process.execPath, args, { cwd: ROOT, encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28 });
  if (r.status) { console.log(r.stdout + r.stderr); throw new Error(args[0] + " failed"); } return r.stdout; };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

const spec = JSON.parse(fs.readFileSync(specFile, "utf8"));
const out = opt("--out") || path.join("levels", slug(spec.name) + ".gdlvl");
const bare = Object.assign({}, spec, { name: spec.name + " bare", structures: false });
delete bare.objColour;
const bareSpec = specFile.replace(/\.json$/, ".bare.json");
fs.writeFileSync(path.join(ROOT, bareSpec), JSON.stringify(bare));
let t = Date.now();
const bareLv = path.join("levels", slug(bare.name) + ".gdlvl");
// --reuse-bare: the gameplay did not change, only the dressing: keep the bare build (saves its make, ~1 min a 30 s of level)
if (a.includes("--reuse-bare") && fs.existsSync(path.join(ROOT, bareLv))) console.log("1. bare build kept: " + bareLv);
else { console.log("1. bare build: " + bareSpec); run(["tools/make.js", bareSpec]); }
console.log(`   ${bareLv} (${((Date.now() - t) / 60000).toFixed(1)} min)`);

// the looks' hues: --looks, else the brief palette's hues in the order the looks first appear
let looks = opt("--looks");
if (!looks) { const order = [...new Set((spec.sectionsInfo || []).map(s => s.look))], hues = (spec.palette && spec.palette.sections || []).map(s => s.hue);
  looks = order.map((l, i) => l + "=" + (hues[i] ?? i * 50)).join(","); }
console.log("2. playful dress, looks " + looks);
const title = opt("--title") || spec.title || spec.name;
process.stdout.write(run(["tools/minimal.js", bareLv, "--spec", bareSpec, "--seeds", "--playful", "--looks", looks, "--out", out, "--name", title]));

console.log("3. the route");
t = Date.now();
const S = require("./solutions.js"), io = require("./io.js");
const L = io.readGdlvl(path.join(ROOT, bareLv)), sol = S.get(L.levelStr, true);
let routeFile = null;
if (sol && sol.events) { routeFile = path.join(ROOT, "local", "tmp", "playful_route.json"); fs.mkdirSync(path.dirname(routeFile), { recursive: true }); fs.writeFileSync(routeFile, JSON.stringify({ events: sol.events })); }
process.stdout.write(run(["tools/routesave.js", out].concat(routeFile ? [routeFile] : ["--seeds", bareSpec])));
console.log(`   (${((Date.now() - t) / 60000).toFixed(1)} min)`);
// 4. THE TRANSITIONS, LOUD (Evgeni 2026-12-12 on RainbowRoad v7's ship -> cube: "how do we miss such stuff" -- portalroom had
// warned about that join, but only in a sweep nobody read before the level went out): every mode change's checks printed
// here as "!!" lines, so the build report carries them
{ const D = io.readGdlvl(path.resolve(ROOT, out)), dsol = S.get(D.levelStr, true) || sol;
  if (dsol && dsol.events) { const pr = require("./portalroom.js").check(D.level, dsol.events);
    for (const q of pr.offPath) console.log(`!! portal off the corridor ${q.t} s: ${q.from} -> ${q.to}, taken by its edge (player y ${q.y}, portal y ${q.py})`);
    for (const q of pr.noRoom.filter(q => q.flying)) console.log(`!! no room after the portal ${q.t} s: ${q.from} -> ${q.to}`);
    try { const r = require("./transitions.js").checkLevel(path.resolve(ROOT, out));
      for (const f of (r.checks || []).filter(q => q.fail)) console.log(`!! transition ${f.t} s ${f.change}: ${f.noinput && f.noinput.dies ? "no input dies" : ""}${f.held && f.held.dies ? " held dies" : ""}`); } catch (e) { console.log("   transitions: " + e.message); } } }
console.log(`${out}: ready`);
void io;
