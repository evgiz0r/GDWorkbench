// node tools/focuscentre.js <level.gdlvl> --group <g> [--at t1,t2,...] [--tol 0.08]
// Is a scene's focal thing in the middle of GD's view? (Evgeni 2026-12-04 on HouseAdventure's ending: "in the end the screen
// is not centered".) The group's posed objects at each time (tools/sceneview.js: the run, GD's camera, zoom, locks) -> their
// box against the view's centre; OFFCENTRE when the box's middle is off by more than tol of the view's half size. Default
// times: the last 3 s of the level, every 0.5 s. HouseAdventure's monitor screen is ballroom.js's gScr (its note "focus group").
const SV = require("./sceneview.js");
const args = process.argv.slice(2), file = args[0], opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
if (!file || !opt("--group")) { console.log("usage: node tools/focuscentre.js <level.gdlvl> --group <g> [--at t1,t2] [--tol 0.08]"); process.exit(1); }
const g = +opt("--group"), tol = +(opt("--tol") || 0.08);
const P = SV.prepare(file);
const times = opt("--at") ? opt("--at").split(",").map(Number) : [...Array(7)].map((_, k) => +(P.endT - 3 + k * 0.5).toFixed(2));
const mine = new Set(); P.objs.forEach((q, i) => { if ((P.V.groups[i] || []).includes(g)) mine.add(i); });
let bad = 0;
for (const t of times) {
  const st = P.state(t), v = P.view(t, st), list = P.inView(t, st, { x0: v.x0 - 3000, x1: v.x1 + 3000, y0: v.y0 - 3000, y1: v.y1 + 3000 }).filter(e => mine.has(e.i));
  if (!list.length) { console.log(`t ${t}: group ${g} not drawn`); continue; }
  const x0 = Math.min(...list.map(e => e.q.x - e.w)), x1 = Math.max(...list.map(e => e.q.x + e.w)), y0 = Math.min(...list.map(e => e.q.y - e.h)), y1 = Math.max(...list.map(e => e.q.y + e.h));
  const dx = (x0 + x1) / 2 - v.cx, dy = (y0 + y1) / 2 - v.cy, fx = dx / ((v.x1 - v.x0) / 2), fy = dy / ((v.y1 - v.y0) / 2), off = Math.abs(fx) > tol || Math.abs(fy) > tol;
  if (off) bad++;
  console.log(`t ${t}: zoom ${(st.zoom || 1).toFixed(2)} focus ${((x0 + x1) / 2).toFixed(0)},${((y0 + y1) / 2).toFixed(0)} view centre ${v.cx.toFixed(0)},${v.cy.toFixed(0)} off ${dx.toFixed(1)},${dy.toFixed(1)} (${(fx * 100).toFixed(0)}%, ${(fy * 100).toFixed(0)}%)${off ? "  OFFCENTRE" : ""}`);
}
console.log(bad ? `focuscentre: ${bad} of ${times.length} moments OFFCENTRE` : "focuscentre: centred");
process.exitCode = bad ? 2 : 0;
