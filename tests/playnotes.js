// node tests/playnotes.js -- tools/playnotes.js: wave legs measured, a dip / a free flip found on small layouts
const PN = require("../tools/playnotes.js"), { GD } = require("../tools/io.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const zig = n => { const p = []; let y = 100, d = 1; for (let k = 0; k < 960; k++) { if (k % n === 0) d = -d; y += d; p.push({ y, mode: "wave", sp: 1 }); } return p; };
const l = PN.waveLegs(zig(48), 0, 959); ok(l.length >= 19 && Math.abs(l[5] - 0.2) < 0.02, `legs of 48 ticks read as ${l[5].toFixed(2)} s`);
ok(PN.parts([{ mode: "cube", sp: 1 }, { mode: "cube", sp: 1 }, { mode: "cube", sp: 2 }, { mode: "ball", sp: 2 }]).length === 3, "parts split at a speed and a mode change");
// a ball rolling into a ball portal over a floor with a one-column dip four columns before it (wider and the cube falls in)
const floor = dip => { const o = ["1,3801,2,15,3,75,57,9990,135,1", "1,47,2,915,3,105"]; for (let c = 0; c < 60; c++) for (const r of c === 26 && dip ? [0] : [0, 1]) o.push(`1,1,2,${c * 30 + 15},3,${r * 30 + 15}`);
  return GD.parseLevel(GD.DEFAULT_HEADER.replace(/kA36,0/, "kA36,9990") + ";" + o.join(";") + ";"); };
const run = L => PN.ofLevel(GD, GD.makeWorld(L.objects, L.header), []);
ok(run(floor(true)).some(q => q.kind === "DIP"), "a dip before the portal is found"); ok(!run(floor(false)).some(q => q.kind === "DIP"), "a level floor is not");
process.exit(bad ? 1 : 0);
