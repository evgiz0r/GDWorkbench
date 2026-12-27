// GDLM 136 house of cards (tools/cardtower.js, tools/cards/*.js; TOWERS.md section C): every hand that may be dealt clears, a hand costs about what the next
// one does and no floor is the whole of it, every card is dealt, falls and come-backs go as the rules say (first floor free, one heart more a floor, the same
// tower until the hearts are out), and the committed level clears with its planned presses in the tower it deals.
// Usage: node tests/cardtower.js   (~20 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), PL = require("../tools/cards/plan.js"), CT = require("../tools/cardtower.js"), DL = require("../tools/cards/deal.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const plan = PL.cached(), { C, D, L } = CT.build(plan);
ok(plan.floors.slice(0, 5).every(f => f.rooms.length === 4), "five floors of four cards");
{ const dead = D.hands.filter(h => !CT.play(plan, CT.fixed(plan, h), h).ok); ok(!dead.length, `all ${D.hands.length} hands clear` + (dead.length ? ": not " + dead.join(" / ") : "")); }
ok(D.hi / D.lo < 1.14, `the hardest hand costs ${(D.hi / D.lo).toFixed(2)} times the easiest (any five cards: ${(D.all.hi / D.all.lo).toFixed(2)})`);
ok(D.hands.every(h => { const c = h.map((v, k) => C[k][v]); return Math.max(...c) <= 0.41 * c.reduce((a, b) => a + b); }), "no floor is the whole difficulty of its tower");
ok(D.seen.every(r => r.every(n => n >= 4)), "every card is dealt: " + D.seen.map(r => r.join(" ")).join(" | "));
{ const t = DL.deals([[1, 1, 1, 9], [1, 1, 1, 9], [1, 1, 1, 9], [1, 1, 1, 9], [1, 1, 1, 9]], { n: 10 }); ok(t.hands.every(h => h.filter(v => v === 3).length === t.hands[0].filter(v => v === 3).length), "a card that is far harder comes as often in one hand as in the next"); }
for (const seed of [1, 2]) { const e = CT.evening(plan, L, D.hands, seed); ok(!e.length, "an evening of falls, come-backs and new towers, seed " + seed + (e.length ? ": " + e.join("; ") : "")); }
{ const F = path.join(ROOT, "levels", CT.BASE + ".gdlvl"), lv = readGdlvl(F).level, w = GD.playWorld(GD.makeWorld(lv.objects, lv.header)), r = GD.run(w, JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events); ok(r.done, "the written level clears in the tower it deals"); }
process.exitCode = bad ? 1 : 0;
