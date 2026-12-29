// node tools/shutplaces.js [--ids 1,2] [--part k/n] [--tries 400] [--back 90] [--ahead 150] [--out f.jsonl]
//   Is the place where a level's search stops SHUT in our model, whatever the player does? From the furthest route (local/ladder/flood/c<id>.json) it goes --back ticks before the end, puts the
//   player at made-up heights and speeds there and presses at random; a try counts when it lives --ahead units past the stop. "SHUT" (no try) points at a rule we lack (a trigger that opens
//   the way: Treasure #3's event trigger, 2026-12-29), "TIGHT" (under 1 %) at the search, "open" at an unlucky route. One line per level as it is done.
"use strict";
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), ROOT = path.join(__dirname, "..");
const a = process.argv.slice(2), val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const D = path.join(ROOT, "local", "ladder", "flood"), TRIES = +val("--tries", 400), BACK = +val("--back", 90), AHEAD = +val("--ahead", 150), [pk, pn] = val("--part", "0/1").split("/").map(Number), OUT = val("--out", path.join(ROOT, "local", "ladder", "shut.jsonl"));
const res = new Map(); for (const l of fs.readFileSync(path.join(D, "results.jsonl"), "utf8").split("\n").filter(Boolean)) { const r = JSON.parse(l); res.set(r.id, r); }
let ids = val("--ids") ? val("--ids").split(",").map(Number) : [...res.values()].filter(r => !r.done && !(r.to >= 100)).map(r => r.id); ids = ids.filter((_, i) => i % pn === pk);
let seed = 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
for (const id of ids) { try {
  const L = readGdlvl(path.join(ROOT, "local", "community", id + ".gdlvl")).level, W = GD.playWorld(GD.makeWorld(L.objects, L.header)), ev = JSON.parse(fs.readFileSync(path.join(D, `c${id}.json`), "utf8")).events;
  const S = GD.run(W, ev, { asGame: true }).path, e = S[S.length - 1]; if (e.done && !e.dead) { console.log(id, "clears"); continue; }
  const b = S[Math.max(0, S.length - 1 - BACK)], stop = GD.progressX(e), goal = stop + AHEAD, t0 = Date.now(); let n = 0, ok = 0, far = 0, killers = {};
  const top = Math.max(150, 2 * Math.abs(e.y - b.y)), FLYV = 8;
  while (n < TRIES && Date.now() - t0 < 40e3) { n++;
    const s = GD.cloneState(b); if (n % 4) { s.y = b.y + (rnd() * 2 - 1) * top; s.vy = (rnd() * 2 - 1) * FLYV; s.grounded = false; s.onSlope = false; }
    let held = !!s.wasHeld, left = 0, rate = [4, 10, 25, 60][n % 4];
    for (let k = 0; k < 900 && !s.dead && !s.done && GD.progressX(s) < goal; k++) { let press = false; if (left-- <= 0) { held = !held; press = held; left = 1 + rnd() * rate * 2; } GD.step(W, s, { press, held }); }
    const p = GD.progressX(s); if (!s.dead) ok++; else { far = Math.max(far, p); if (s.killer && p > stop - 60) { const q = `${s.killer.id}@${Math.round(s.killer.x)},${Math.round(s.killer.y)}`; killers[q] = (killers[q] || 0) + 1; } } }
  const say = { id, name: (res.get(id) || {}).name, pct: +(100 * stop / W.endX).toFixed(1), mode: b.mode, tick: S.length - 1, x: Math.round(stop), n, ok, verdict: !ok ? "SHUT" : ok / n < 0.01 ? "TIGHT" : "open", past: Math.round(far - stop), killers: Object.entries(killers).sort((p, q) => q[1] - p[1]).slice(0, 4).map(q => q.join(" x")).join(", ") };
  fs.appendFileSync(OUT, JSON.stringify(say) + "\n"); console.log(say.verdict.padEnd(5), id, say.name, say.pct + " %", say.mode, "x", say.x, `${ok}/${n}`, "furthest +" + say.past, say.killers); } catch (err) { console.log(id, "error", String(err.message).slice(0, 80)); } }
