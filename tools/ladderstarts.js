// node tools/ladderstarts.js [check | commands | run --go]  -- the ladder starts lab (LABS.md): rated / gauntlet levels whose
//   start the sim gets wrong, each played hands-off for 4 s in GD by the probe mod, 2 attempts, then compared with the sim.
//   check (default): every station's level file present + the sim's hands-off prediction (death tick, y at tick 10), with the
//     station's switch on and off. Light, no GD.
//   commands: the probe.js / probeagree.js lines, one per station.
//   run --go: plays them one after the other (GD closed, the mod installed). Only on Evgeni's go for that run.
//   A station: { id, name, q: the open question, sw: the env switch that decides it (shown on and off) }.
"use strict";
const path = require("path"), fs = require("fs"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const STATIONS = [
  { id: 115528545, name: "Gem #4", sw: "GDLM_SPAWNANY", q: "does GD spawn the player on a hidden DECO (2089, y 585) of the spawn group? (approved by Evgeni 2026-12-14)" },
  { id: 152388952, name: "keep it moving", sw: "GDLM_SLOPEPUSH", q: "spawn inside a flipped 22-degree slope (run 2026-12-13: lifted out)" },
  { id: 92555035, name: "Fantasy #1", sw: "GDLM_SLOPEPUSH", q: "ball on a slope turned 270 (run 2026-12-13: falls along it)" },
  { id: 80044470, name: "Water #4", sw: "GDLM_PADSIDE", q: "sideways blue pad at the teleport exit (Run 11: solved)" },
  { id: 105524765, name: "Acid #4", sw: "GDLM_SPAWNANY", q: "spawn on a hidden block of the spawn group (run 2026-12-13: yes)" },
  { id: 95484955, name: "Forest #4", sw: "GDLM_PORTALEDGE", q: "747 met edge to edge (run 2026-12-13: teleports)" },
  { id: 150410719, name: "Blissful Anguish", sw: "GDLM_ICMP", q: "item compare on attempts (run 2026-12-13: confirmed)" },
];
const EVENTS = "levels/lab/handsoff.events.json";
const lvl = s => `local/community/${s.id}.gdlvl`;

if (process.argv[2] === "--one") {   // child: one hands-off prediction (ENV is read when physics loads)
  const { GD, readGdlvl } = require("./io.js");
  const L = GD.parseLevel(readGdlvl(path.join(ROOT, process.argv[3])).levelStr), w = GD.makeWorld(L.objects, L.header), s = GD.startState(w);
  let y10 = null;
  while (!s.dead && !s.done && s.tick < 960) { GD.step(w, s, { press: false, held: false }); if (s.tick === 10) y10 = Math.round(s.y); }
  console.log(JSON.stringify({ dead: !!s.dead, tick: s.tick, y10 })); process.exit(0);
}
const cmd = process.argv[2] || "check";
const one = (s, env) => JSON.parse(cp.execFileSync(process.execPath, [__filename, "--one", lvl(s)], { env: { ...process.env, ...env }, windowsHide: true }).toString().trim().split("\n").pop());
const say = r => (r.dead ? `dies tick ${r.tick}` : "lives 4 s") + `, y ${r.y10} at tick 10`;
if (cmd === "check") {
  for (const s of STATIONS) {
    if (!fs.existsSync(path.join(ROOT, lvl(s)))) { console.log(`${s.name} (${s.id}): MISSING ${lvl(s)} (node tools/rebuild_local.js)`); continue; }
    console.log(`${s.name} (${s.id}): sim ${say(one(s, {}))}; ${s.sw}=0: ${say(one(s, { [s.sw]: "0" }))}\n    ${s.q}`);
  }
} else if (cmd === "commands" || cmd === "run") {
  if (cmd === "run" && !process.argv.includes("--go")) { console.log("run plays GD: add --go, and only on Evgeni's go for this run"); process.exit(1); }
  for (const s of STATIONS) {
    const play = ["tools/probe.js", "play", "file:" + lvl(s), "--events", EVENTS, "--attempts", "2", "--max-seconds", "4"];
    let gdName = s.name; try { gdName = require("./io.js").readGdlvl(path.join(ROOT, lvl(s))).name || s.name; } catch (e) { }   // probe logs carry the in-game name
    const agree = ["tools/probeagree.js", "--level", gdName, "--last", "2"];
    if (cmd === "commands") { console.log("node " + play.join(" ")); console.log("node " + agree.map(x => / /.test(x) ? JSON.stringify(x) : x).join(" ")); continue; }
    console.log(`== ${s.name}`); cp.spawnSync(process.execPath, play, { cwd: ROOT, stdio: "inherit", windowsHide: true });
    cp.spawnSync(process.execPath, agree, { cwd: ROOT, stdio: "inherit", windowsHide: true });
  }
} else console.log("usage: node tools/ladderstarts.js [check | commands | run --go]");
