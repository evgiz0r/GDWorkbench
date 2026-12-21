// usage: node tools/avatarsync.js <level.gdlvl> [--tol 6] [--every 12] -- the RGB dream's drawn avatars against their worlds,
// in the workbench viewer's own code (lib/scene.js + lib/vfx.js, the same triggers the viewer and GD run): on every live
// stretch of each world, where the avatar is drawn vs where that world's drawing has the player (y, in screen units of the
// outer world). Needs <level>.avsync.json (tools/rgbdream.js writes it). Exit 1 past --tol units. Evgeni 2026-12-15: "the
// spider is broken again... i asked to check it like 8th time" (the blue spider drawn ~1.4 rows under its floor).
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const { readGdlvl } = require(R + "/tools/io.js"), GD = require(R + "/lib/scene.js"), VFX = GD.VFX || require(R + "/lib/vfx.js").VFX;
const a = process.argv.slice(2), arg = (n, d) => { const i = a.indexOf("--" + n); return i >= 0 ? +a[i + 1] : d; };
const f = a[0], TOL = arg("tol", 6), EVERY = arg("every", 12), TPS = 240;
const A = JSON.parse(fs.readFileSync(f.replace(/\.gdlvl$/, ".avsync.json"), "utf8"));
const ev = JSON.parse(fs.readFileSync(f.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
const sc = (GD.SCENE || GD).prepare(readGdlvl(f).levelStr, ev), V = sc.vfx, P = sc.path;
let bad = 0; const worst = [];
for (const [k, t0, t1] of A.live) {
  const s = Math.pow(A.S, k); let w = { e: 0 };
  for (let i = t0 + 24; i < Math.min(t1, P.length); i += EVERY) { const t = i / TPS, p = P[i];
    const want = A.CAMB + A.PY + (p.y - A.CAMB - A.PY) * s + VFX.groupOffset(V, A.copy[k], t)[1];
    const got = A.spotY[k] + VFX.groupOffset(V, A.av[k], t)[1], e = got - want;
    if (Math.abs(e) > Math.abs(w.e)) w = { e, t, x: p.x, mode: p.mode, gy: p.gravity || p.upsideDown }; }
  worst.push(w); const ok = Math.abs(w.e) <= TOL; if (!ok) bad++;
  console.log(`${ok ? "ok  " : "BAD "} world ${k} ${(t0 / TPS).toFixed(2)}-${(t1 / TPS).toFixed(2)} s: worst ${w.e.toFixed(1)} units (${(w.e / (30 * s)).toFixed(2)} of its rows)${w.t != null ? ` at ${w.t.toFixed(2)} s x ${w.x.toFixed(0)} ${w.mode}` : ""}`);
}
// the shapes' turns (v32): the spider's legs on the side its gravity pulls to, the cube flat on the ground (quarter turns)
if (A.avm) { const VL = require(R + "/lib/vfx.js"), LK = require(R + "/lib/look.js"), VF = VL.VFX || VL, LOOK = LK.LOOK || LK, objs = sc.level.objects;
  const inG = g => objs.map((o, i) => [o, i]).filter(([o]) => o.props && String(o.props[57] || "").split(".").includes(String(g)));
  for (const [k, t0, t1] of A.live) { const legs = inG(A.avm[k][2]).filter(([o]) => /^-?25$/.test(String(o.props[6]))), cube = inG(A.avm[k][0])[0], cen = inG(A.avc[k])[0];
    let sp = 0, spBad = null, cu = 0, cuBad = null;
    for (let i = t0 + 24; i < Math.min(t1, P.length); i += EVERY) { const p = P[i]; if (!p.grounded) continue;
      let turned = false; for (let j = Math.max(0, i - 29); j < i; j++) if ((P[j].grav || 1) !== (P[j + 1].grav || 1)) turned = true; // the 0.05 s turn after a flip
      if (turned) continue;
      const st = VF.stateAt(V, i / TPS, LOOK.stateAt(sc.look, i / TPS)), pc = VF.pose(V, st, cen[0], cen[1]);
      if (p.mode === "spider" && A.spf) { sp++; const al = g => { const v = st.alpha && st.alpha[g]; return v == null ? 1 : v; }, up = al(A.avm[k][2]), dn = al(A.spf[k]);
        // v46: two drawings (standing / hanging), one shown by gravity
        const wrong = (p.grav || 1) < 0 ? !(dn > 0.5 && up < 0.5) : !(up > 0.5 && dn < 0.5); if (wrong) spBad = spBad || { t: i / TPS, grav: p.grav }; }
      else if (p.mode === "spider" && legs.length) { sp++; const ly = legs.reduce((u, [o, j]) => u + VF.pose(V, st, o, j).y, 0) / legs.length;
        const wrong = Math.sign(ly - pc.y) !== -Math.sign(p.grav || 1); if (process.env.AVDBG) console.log((i / TPS).toFixed(2), p.grav, (ly - pc.y).toFixed(1), wrong ? "WRONG" : ""); if (wrong) spBad = spBad || { t: i / TPS, grav: p.grav }; }
      if (p.mode === "cube" && cube) { cu++; const r = ((VF.pose(V, st, cube[0], cube[1]).rot || 0) % 90 + 90) % 90; if (Math.min(r, 90 - r) > 3) cuBad = cuBad || { t: i / TPS, r }; } }
    if (sp) { console.log(`${spBad ? "BAD " : "ok  "} world ${k} spider legs on its gravity side (${sp} grounded ticks)${spBad ? `: wrong at ${spBad.t.toFixed(2)} s (gravity ${spBad.grav})` : ""}`); if (spBad) bad++; }
    if (cu) { console.log(`${cuBad ? "BAD " : "ok  "} world ${k} cube flat on the ground (${cu} grounded ticks)${cuBad ? `: ${cuBad.r.toFixed(0)} deg off at ${cuBad.t.toFixed(2)} s` : ""}`); if (cuBad) bad++; } } }
// v35: a spider flip is a teleport; one that floats more than 8 ticks before it lands (the box across began further on) is BAD
{ let fl = []; for (let i = 1; i < P.length; i++) if (P[i].mode === "spider" && (P[i].grav || 1) !== (P[i - 1].grav || 1)) { let j = i; while (j < P.length && !P[j].grounded) j++; if (j - i > 8) fl.push(`${(i / TPS).toFixed(2)} s (${j - i} ticks)`); }
  console.log(`${fl.length ? "BAD " : "ok  "} spider flips land at once${fl.length ? ": floats at " + fl.join(", ") : ""}`); if (fl.length) bad++; }
// v33: two presses closer than 80 ms (the spider used GD's ground as a step and flipped back 50 ms later; the ball flipped
// and hit an orb 33 ms apart): no player plays that, and it shows as a twitch
{ const pf = f.replace(/\.gdlvl$/, ".planned.json"); if (fs.existsSync(pf)) { const pr = JSON.parse(fs.readFileSync(pf, "utf8")).events.filter(e => e.type === "press"), dd = [];
  for (let i = 1; i < pr.length; i++) if (pr[i].tick - pr[i - 1].tick < 0.08 * TPS) dd.push(`${(pr[i - 1].tick / TPS).toFixed(2)} s (${Math.round((pr[i].tick - pr[i - 1].tick) / TPS * 1000)} ms)`);
  console.log(`${dd.length ? "BAD " : "ok  "} double taps under 80 ms: ${dd.length ? dd.join(", ") : "none"}`); if (dd.length) bad++; } }
process.exit(bad ? 1 : 0);
