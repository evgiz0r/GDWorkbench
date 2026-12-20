// node tools/chaseview.js <level.gdlvl> [--groups 3300-3799/10] [--v 260]   -- chasers as the player sees them at the screen's edge
//
// Evgeni 2026-12-19 on the prison escape: "the guards on the edges of the screen ... just transfer magically into the pack, they
// don't move slowly ... as if they teleport". Each chaser (a follow() figure: its base group every 10 ids) is walked 60 times a
// second over the level's own run, in GD's view at the level's zoom (tools/sceneview.js view: the player 0.36 of the width from
// the left), and listed where it:
//   POP   is switched on (toggle / alpha up in under 0.15 s) while inside the view, away from a door (a 2064 teleport landing)
//   (a camera cut, when the player teleports, starts the screen over: no event on that frame)
//   GONE  is switched off (toggle / alpha down in under 0.15 s) while inside the view
//   JUMP  moves across the screen faster than --v units a second (default 260: a runner slower than us closes in at 0-100)
// Exit 1 when it finds any. tools/prisonv4.js's chasers are its first user; rules.js has no row yet (prison only).
"use strict";
const SV = require("./sceneview.js");
const a = process.argv.slice(2), file = a.find(s => !s.startsWith("--") && /\.gdlvl$/.test(s));
const opt = k => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : null; };
if (!file) { console.log("usage: node tools/chaseview.js <level.gdlvl> [--groups 3300-3799/10] [--v 260]"); process.exit(2); }
const [r0, r1, step] = (opt("groups") || "3300-3799/10").match(/\d+/g).map(Number), VMAX = +(opt("v") || 260);
function chaseView(file, o = {}) {
  const P = SV.prepare(file, o), V = P.V, bases = [], byG = new Map();
  P.objs.forEach((q, i) => { for (const g of V.groups[i] || []) { if (g < r0 || g > r1 || (g - r0) % step) continue; if (!byG.has(g)) { byG.set(g, []); bases.push(g); } byG.get(g).push(i); } });
  const found = [], last = new Map(), dt = 1 / 60;
  // doors: a teleport's landing (2064) is a doorway; a chaser that comes out of one (shown within a door's reach) is no POP
  // (prison round 15: guards follow us up the tower through the same door, Evgeni 2026-12-19)
  const doors = P.objs.filter(q => q.id === 2064), atDoor = (x, y) => doors.some(d => Math.abs(x - d.x) < 120 && Math.abs(y - d.y) < 150);
  let lastView = null; const cuts = [];
  for (let t = 0; t <= P.endT; t += dt) {
    const st = P.state(t), view = P.view(t, st), pad = 15;
    // a camera cut (the player teleports): the screen starts over, nothing on it moved or vanished in the eye's sense
    // a pan (a static / held camera swinging away from the player, as the prison's ending holds on the door): everything slides
    // on screen then, so screen speed says nothing about a chaser
    const cut = lastView && (Math.abs(view.x0 - lastView.x0) > 60 || Math.abs(view.y0 - lastView.y0) > 60),
      pan = lastView && Math.abs((view.x0 - lastView.x0) - (view.px - lastView.px)) / dt > VMAX; lastView = { x0: view.x0, y0: view.y0, px: view.px }; if (cut) cuts.push(t);
    for (const g of bases) {
      const idx = byG.get(g); let sx = 0, sy = 0, n = 0, al = 0;
      for (const i of idx) { const q = SV.zOf ? (V && GDpose(P, st, i)) : null; if (!q) continue; sx += q.x; sy += q.y; n++; al = Math.max(al, P.alphaOf(i, st)); }
      if (!n) continue; const x = sx / n, y = sy / n, inV = x > view.x0 + pad && x < view.x1 - pad && y > view.y0 && y < view.y1, scr = x - view.x0;
      const L = last.get(g);
      if (L) {
        const near = (inV || L.inV) && !cut, ev = (k, m) => { const k2 = g + k; if (found.some(f => f.k === k2 && t - f.t < 0.5)) return; found.push({ k: k2, g, t, what: k, x: Math.round(x), px: Math.round(view.px), msg: m }); };
        if (near && L.al < 0.5 && al >= 0.5 && al - L.al > 0.5 * dt / 0.15 * 0.15 * 6 && !atDoor(x, y)) ev("POP", `shown in view (screen x ${Math.round(scr)} of ${Math.round(view.x1 - view.x0)})`);
        if (near && L.al >= 0.5 && al < 0.5) ev("GONE", `hidden in view (screen x ${Math.round(scr)} of ${Math.round(view.x1 - view.x0)})`);
        if (near && !pan && al > 0.3 && L.al > 0.3 && Math.abs(scr - L.scr) / dt > VMAX) ev("JUMP", `moves ${Math.round(Math.abs(scr - L.scr) / dt)} u/s on screen`);
      }
      last.set(g, { inV, al, scr });
    }
  }
  // a hide or a step a frame or two before a cut is lost in the cut (GD draws the new place on the next frame)
  const kept = found.filter(f => !cuts.some(c => c >= f.t && c - f.t <= 2.5 * dt));
  return { found: kept, bases: bases.length };
}
function GDpose(P, st, i) { const q0 = P.objs[i]; return P.alphaOf(i, st) < 0 ? null : (require("./io.js").GD.VFX.pose(P.V, st, q0, i) || q0); }
module.exports = { chaseView };
if (require.main === module) {
  const r = chaseView(file);
  for (const f of r.found) console.log(`  ${f.what.padEnd(4)} group ${f.g} at ${f.t.toFixed(2)} s, x ${f.x} (player ${f.px}): ${f.msg}`);
  console.log(`${file}: ${r.bases} chasers, ${r.found.filter(f => f.what === "POP").length} POP, ${r.found.filter(f => f.what === "GONE").length} GONE, ${r.found.filter(f => f.what === "JUMP").length} JUMP`);
  process.exit(r.found.length ? 1 : 0);
}
