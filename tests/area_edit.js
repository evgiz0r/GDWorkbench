// node tests/area_edit.js -- edit area triggers (3011-3013, GDLM_AREAEDIT): they change an area effect that is on, gliding over key 10 (Force #3 110772842 in GD,
// 2026-12-29, 4084: a roof held 45 up let down to 15; the 2.2081 decompile's EnterEffectInstance::loadTransitions).
const GD = require("../lib/physics.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const NONE = { press: false, held: false };
// a block of group 4 lifted by an area move round the player (key 538 = -1), then edits
function lift(edits, area) {
  const o = [{ id: 1, x: 900, y: 300, props: { "57": "4" } }, { id: 1, x: 3000, y: 900, props: {} },
    { id: 3006, x: 30, y: 900, props: { "51": "4", "57": "8", "222": "5000", "239": "40", "241": "1", "242": "0", "262": "1", "283": "1", "538": "-1", ...area } }, ...edits];
  const w = GD.makeWorld(o, "kA4,0"), s = GD.startState(w), out = [];
  for (let t = 0; t < 700; t++) { GD.step(w, s, NONE); const p = GD.posedObjects(w, s).find(q => q.i === 0); out.push((p.o.y - 300) / (1 - Math.abs(900 - s.x) / 5000)); }
  return { out, x: s.x, at: (x) => Math.round(x / s.x * 700) };
}
const E = (p) => ({ id: 3011, x: 300, y: 900, props: { "51": "8", "10": "0.5", "218": "-99", "222": "-99", "239": "10", "242": "0", ...p } });
const near = (a, b) => Math.abs(a - b) < 0.5;
const none = lift([]), t0 = none.at(300);
ok(near(none.out[699], 40), `no edit: lifted by 40 (${none.out[699].toFixed(2)})`);
const a = lift([E({})]);
ok(near(a.out[t0 - 5], 40) && near(a.out[t0 + 60], 25) && near(a.out[t0 + 130], 10), `an edit to 10 over 0.5 s: 40, half way 25, then 10 (${[-5, 60, 130].map(d => a.out[t0 + d].toFixed(1)).join(", ")})`);
ok(near(lift([E({ "51": "9" })]).out[699], 40), "an edit aimed at another group changes nothing");
ok(near(lift([E({ "51": "3", "355": "1" })], { "225": "3" }).out[699], 10), "355: aimed at the effect id");
ok(near(lift([E({ "239": "-99" })]).out[699], 40), "-99 leaves the value alone");
console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
