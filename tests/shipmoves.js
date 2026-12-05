// node tests/shipmoves.js -- GEN.shipmoves (tools/shipmoves.js): ship sections made of moves, flown first in the real physics
// and built round the flight. Checks: every piece's planned presses clear it the first time (no other seed drawn), every
// move kind shows up over the seeds, a mini piece carries its mini and normal-size portals, a flip piece its G / N, and the
// pieces use more kinds of move than GEN.fly (tools/flymoves.js). ~30 s.
const SG = require("../tools/sectiongen.js"), PR = require("../lib/planreplay.js"), { GD } = require("../tools/io.js"), FM = require("../tools/flymoves.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const seen = {}, distinct = { shipmoves: [], fly: [] }; let first = 0, n = 0, portalsOk = true;
for (const tier of ["normal", "hard", "insane"]) for (let seed = 1; seed <= 5; seed++) {
  const z = quiet(() => SG.make("shipmoves", { cols: 72, seed, tier })); n++;
  if (!z || !z.map) { ok(false, `${tier} ${seed}: no piece`); continue; }
  if (!z.seedUsed) first++;
  for (const m of z.moves || []) seen[m.k] = (seen[m.k] || 0) + 1;
  const txt = z.map.join("");
  for (const m of z.moves || []) { if (m.k === "mini" && !(txt.includes("I") && txt.includes("S"))) portalsOk = false; if (m.k === "flip" && !(txt.includes("G") && txt.includes("N"))) portalsOk = false; }
  for (const key of ["shipmoves", "fly"]) { const q = key === "fly" ? quiet(() => SG.make("fly", { cols: 72, seed, tier })) : z; if (!q) continue;
    const r = PR.replay(q, { GD, SJ: require("../lib/scenejoin.js") }, { raw: true }); if (key === "shipmoves") ok(r.ok, `${tier} ${seed}: the plan clears (${(z.moves || []).map(m => m.k).join(", ")})`);
    const rows = quiet(() => FM.measure(r.world, r.events)); for (const s of rows) distinct[key].push(new Set(s.moves).size); } }
ok(first >= n - 1, `right the first time: ${first} / ${n}`);
for (const k of Object.keys(require("../tools/shipmoves.js").MENU)) ok(seen[k] > 0, `move ${k} used (${seen[k] || 0})`);
ok(portalsOk, "mini pieces carry I + S, flip pieces G + N");
const mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
ok(mean(distinct.shipmoves) > mean(distinct.fly), `kinds of move per stretch: shipmoves ${mean(distinct.shipmoves).toFixed(1)} vs fly ${mean(distinct.fly).toFixed(1)}`);
console.log(bad ? bad + " FAILED" : "all ok"); process.exit(bad ? 1 : 0);
