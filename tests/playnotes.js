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
// a cube rolling into a cube portal: nothing changes
const same = L => { L.objects.push(...GD.parseLevel(GD.DEFAULT_HEADER + ";1,12,2,1215,3,105;").objects); return L; };
{ const a = PN.ofLevel(GD, GD.makeWorld(...(L => [L.objects, L.header])(same(floor(false)))), []); ok(!a.some(q => q.kind === "SAME MODE"), "a cube portal after a ball is a real change"); }
{ const L = floor(false); L.objects = L.objects.filter(o => o.id !== 47); const a = PN.ofLevel(GD, GD.makeWorld(same(L).objects, L.header), []); ok(a.some(q => q.kind === "SAME MODE"), "a cube portal entered as a cube is found");
  const d = PN.doubled({ objects: same(L).objects, header: L.header }, []); ok(d.length > 0 && d.every(q => q.mode === "cube" && q.block === 40), "doubled names that portal, so typebuild can take it out"); }
{ const a = PN.ofLevel(GD, GD.makeWorld(...(L => [L.objects, L.header])(floor(false))), [{ tick: 20, type: "press" }, { tick: 22, type: "release" }]); ok(!a.some(q => q.kind === "EMPTY"), "one press alone is not an empty stretch"); }
{ const L = floor(false); L.objects = L.objects.filter(o => o.id !== 47); const ev = []; for (const t of [20, 420]) ev.push({ tick: t, type: "press" }, { tick: t + 2, type: "release" });
  const a = PN.ofLevel(GD, GD.makeWorld(L.objects, L.header), ev); ok(a.some(q => q.kind === "EMPTY"), "1.7 s with nothing to press is found"); }
// short parts and gravity there and back (Evgeni 2026-12-23): a mini bit of one click, a ship flipped twice in 1.2 s
const add = (list, gone = []) => { const L = floor(false); L.objects = L.objects.filter(o => o.id !== 47 && !gone.includes(o.id)); L.objects.push(...GD.parseLevel(GD.DEFAULT_HEADER + ";" + list.join(";") + ";").objects); return GD.makeWorld(L.objects, L.header); };
const taps = ts => ts.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 2, type: "release" }]);
{ const w = add(["1,101,2,615,3,105", "1,99,2,915,3,105"]), a = PN.ofLevel(GD, w, taps([20, 340, 600])).filter(q => q.kind === "SHORT PART"); ok(a.length === 1 && /size change back/.test(a[0].text), "a mini bit of one click is found: " + a.map(q => q.text)); }
{ const w = add(["1,13,2,315,3,105", "1,11,2,615,3,105", "1,10,2,915,3,105", "1,10,2,915,3,195", "1,10,2,915,3,285"]), a = PN.ofLevel(GD, w, []); ok(a.some(q => q.kind === "BACK FORTH"), "gravity portals there and back are found"); }
{ const w = add(["1,13,2,315,3,105", "1,11,2,615,3,105"]), a = PN.ofLevel(GD, w, []); ok(!a.some(q => q.kind === "BACK FORTH"), "one gravity portal is fine"); }
process.exit(bad ? 1 : 0);
