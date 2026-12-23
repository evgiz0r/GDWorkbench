#!/usr/bin/env node
// node tools/dashease.js <spec.json|level.gdlvl> [--route r.json] [--min 60]
//
// HOW MUCH TIME A DASH ORB LEAVES (Evgeni 2026-12-23 on the full Hellgate: "the dash orbs are usually a bit too hard. Let's nerf
// almost all of the dash orbs gameplay just to give more timings. Because the jump into the dash orb plus the timing in general,
// it's not that easy"). A dash is three timings in one move, each measured alone, the other inputs kept:
//   jump     the press before it (when it comes under 1.2 s before): how much earlier / later it may come and the dash still work
//   press    the press on the orb
//   release  where the dash is let go
// A timing "works" when the player still lives at the press after the dash (or 1.2 s on). TIGHT: a press or jump under --min ms on
// either side (default 45), or a release under 40 ms on either side. Module: dashes(GD, w, events) -> rows.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const TPS = 240, MS = 1000 / TPS;
function dashes(GD, w, events) {
  const P = []; for (const e of events) if (e.type === "press") P.push({ a: e.tick, b: e.tick + 2 }); else if (P.length) P[P.length - 1].b = e.tick;
  const snap = {}, want = new Set(P.map(p => p.a - 2)); let s = GD.startState(w); s.used = (s.used || []).slice(); const clone = q => ({ ...q, used: (q.used || []).slice() });
  const rows = []; let k = 0, was = false; const dash = [];
  while (!s.dead && !s.done && s.tick < 2e5) { const t = s.tick; if (t % 60 === 0) snap[t] = clone(s); while (k < P.length && P[k].b <= t) k++; const p = P[k], held = !!p && t >= p.a && t < p.b; GD.step(w, s, { press: held && t === p.a, held }); if (s.dashing && !was) dash.push({ i: k, t, x: s.x }); was = s.dashing; }
  const alive = (list, from, until, needDash) => { let q = clone(snap[Math.max(0, Math.floor(from / 60) * 60)]), j = 0, d = false; while (q.tick < until) { const t = q.tick; while (j < list.length && list[j].b <= t) j++; const p = list[j], held = !!p && t >= p.a && t < p.b; GD.step(w, q, { press: held && t === p.a, held }); if (q.dashing) d = true; if (q.dead) return false; if (q.done) return true; } return d || !needDash; };
  for (const d of dash) { const p = P[d.i], nx = P[d.i + 1], pv = P[d.i - 1], until = Math.min(p.b + 1.2 * TPS, nx ? nx.a : 1e9), near = P.slice(Math.max(0, d.i - 2), d.i + 2);
    const win = mod => { let lo = 0, hi = 0; for (const sg of [-1, 1]) for (let n = 2; n <= 60; n += 2) { const L = near.map(q => ({ ...q })); if (!mod(L, sg * n)) break; if (!alive(L, Math.max(0, (pv ? pv.a : p.a) - 80), until, true)) break; if (sg < 0) lo = n; else hi = n; } return [Math.round(lo * MS), Math.round(hi * MS)]; };
    const me = L => L.find(q => q.a === p.a && q.b === p.b), at = L => L.indexOf(L.find(q => q.a === p.a));
    const press = win((L, n) => { const q = L[at(L)]; q.a += n; return q.a < q.b - 4 && (!pv || q.a > pv.b + 1); });
    const release = win((L, n) => { const q = L[at(L)]; q.b += n; return q.b > q.a + 4 && (!nx || q.b < nx.a - 1); });
    const jump = pv && p.a - pv.a < 1.2 * TPS ? win((L, n) => { const q = L[at(L) - 1]; q.a += n; q.b += n; const bf = L[at(L) - 2]; return q.b < p.a - 1 && (!bf || q.a > bf.b + 1); }) : null;
    rows.push({ t: p.a / TPS, col: d.x / 30, hold: (p.b - p.a) / TPS, jump, press, release }); }
  return rows; }
const tightOf = (r, min = 45) => [r.jump && Math.min(...r.jump) < min ? "jump" : null, Math.min(...r.press) < min ? "press" : null, Math.min(...r.release) < 40 ? "release" : null].filter(Boolean);
module.exports = { dashes, tightOf };
if (require.main === module) { const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, f = a[0]; const io = require("./io.js"), { GD } = io; let w, ev;
  if (/\.json$/.test(f)) { const L = require("./swapsection.js").load(f, arg("--route")); w = L.w; ev = L.ev; } else { const L = io.readGdlvl(f).level; w = GD.makeWorld(L.objects, L.header); ev = JSON.parse(require("fs").readFileSync(arg("--route") || f.replace(/\.gdlvl$/, ".route.json"), "utf8")).events; }
  const min = +(arg("--min") || 45), R = dashes(GD, w, ev); let n = 0; const S = q => q ? `-${q[0]} +${q[1]}` : "-";
  for (const r of R) { const t = tightOf(r, min); if (t.length) n++; console.log(`${r.t.toFixed(2)} s col ${r.col.toFixed(0)} held ${r.hold.toFixed(2)} s: jump ${S(r.jump)}, press ${S(r.press)}, release ${S(r.release)} ms${t.length ? "  TIGHT " + t.join(", ") : ""}`); }
  console.log(`${R.length} dashes, ${n} tight`); process.exitCode = n ? 1 : 0; }
