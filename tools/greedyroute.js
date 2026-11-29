// node tools/greedyroute.js <n> --from-tick T [--seed tick:hold,...] [--rounds 14] [--holds 1,3,6,...] [--write]
//   A main level's saved route (local/difficulty/NN.json) kept up to tick T, then pushed on one press at a time: each round
//   tries every tick from the last input to the death tick with each hold length and keeps the one that gets furthest
//   (GD.progressX). --seed forces presses first (a branch the greedy pick alone would not take, e.g. a blue orb the sweep
//   passed by). Prints each round; writes local/tmp/greedy_NN.json; --write puts the route into local/difficulty/NN.json
//   (the old file backed up to local/tmp/NN.before-greedy.json) so `difficulty_solve.js NN --resume --from X` carries on
//   from it. Why (2026-11-29, Geometrical Dominator): the resumed sweep kept stopping at block 514 after a floor run under
//   the structures; the level's way is the blue orb at block 433.8 onto the ceiling. Seeded with that press, 14 greedy
//   rounds got to block 565 and a resume from block 540 beat the level. DIFFICULTY.md "Main levels kept current".
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js");
const DS = require("./difficulty_solve.js");
const a = process.argv.slice(2), n = +a[0];
const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
if (!n || opt("--from-tick") == null) { console.log("usage: node tools/greedyroute.js <n> --from-tick T [--seed tick:hold,...] [--rounds N] [--holds ...] [--write]"); process.exit(1); }
const T = +opt("--from-tick"), ROUNDS = +opt("--rounds", 14);
const HOLDS = opt("--holds", "1,3,6,10,15,20,30,45,60,90,130").split(",").map(Number);
const tag = String(n).padStart(2, "0"), file = path.join(DS.OUT, tag + ".json");
const saved = JSON.parse(fs.readFileSync(file, "utf8"));
const L = GD.parseLevel(DS.levelText(n)), w = GD.makeWorld(L.objects, L.header);
let ev = saved.events.filter(e => e.tick < T);
if (ev.length && ev[ev.length - 1].type === "press") ev.push({ tick: T - 1, type: "release" });
for (const p of (opt("--seed", "") || "").split(",").filter(Boolean)) { const [t, h] = p.split(":").map(Number); ev.push({ tick: t, type: "press" }, { tick: t + (h || 3), type: "release" }); }
const endOf = evs => { const r = GD.run(w, evs, { path: true }); return { r, e: r.path[r.path.length - 1] }; };
const where = e => `block ${(GD.progressX(e) / 30).toFixed(1)} y ${e.y.toFixed(0)} ${e.mode} g${e.grav}`;
let cur = endOf(ev);
console.log(`start: ${cur.r.done ? "CLEARS" : "dies at " + where(cur.e) + " (" + cur.r.why + ")"}`);
for (let round = 0; round < ROUNDS && !cur.r.done; round++) {
  const last = Math.max(T, ...ev.map(e => e.tick));
  let best = null;
  for (let t = last + 2; t <= cur.e.tick; t++) for (const h of HOLDS) {
    const c = endOf(ev.concat([{ tick: t, type: "press" }, { tick: t + h, type: "release" }]));
    const sc = c.r.done ? Infinity : GD.progressX(c.e);
    if (!best || sc > best.sc) best = { sc, t, h, c };
  }
  if (!best || best.sc <= GD.progressX(cur.e) + 1) { console.log(`stuck: no press gets further than ${where(cur.e)}`); break; }
  ev = ev.concat([{ tick: best.t, type: "press" }, { tick: best.t + best.h, type: "release" }]);
  cur = best.c;
  const k = cur.r.killer;
  console.log(`round ${round}: press ${best.t} hold ${best.h} -> ${cur.r.done ? "CLEARS" : where(cur.e) + " " + cur.r.why + (k ? ` (id ${k.id} at ${k.x},${k.y})` : "")}`);
}
fs.mkdirSync(path.join(__dirname, "..", "local", "tmp"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "local", "tmp", `greedy_${tag}.json`), JSON.stringify(ev));
if (a.includes("--write")) {
  fs.copyFileSync(file, path.join(__dirname, "..", "local", "tmp", `${tag}.before-greedy.json`));
  saved.events = ev; saved.ok = !!cur.r.done; saved.dieX = cur.r.done ? null : GD.progressX(cur.e);
  fs.writeFileSync(file, JSON.stringify(saved));
  console.log(`written to ${file}; carry on: node tools/difficulty_solve.js ${n} --resume --from ${Math.max(0, Math.round(GD.progressX(cur.e) - 600))} --no-traps`);
}
