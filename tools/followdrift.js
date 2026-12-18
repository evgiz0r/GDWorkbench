#!/usr/bin/env node
// Usage: node tools/followdrift.js <level.gdlvl> [--groups 3300-3799] [--step 10] [--tol 8] [--all] [--rolls a-b/n ...]
// Chasers built by prisonkit follow() (one guide group every --step ids): the y moves on each guide summed onto the figure's
// lowest point, i.e. where it stands once every move has run. A random copy: --rolls a-b/n (repeatable) = the triggers in roll
// groups a..b, n per roll (one of each n fires), e.g. the prison's `--rolls 2100-2109/10 --rolls 2700-2739/10`; every
// combination of rolls is summed apart and the worst is reported (prison random copy: `node tools/followdrift.js
// levels/lab/gdlm_119_prison_v4.gdlvl --rolls 2100-2109/10 --rolls 2700-2739/10`). DRIFT = it ends --tol+ units off
// the most common end height (Evgeni 2026-12-18, prison round 12: "Some of the policemen in the end are flying on air": the
// pack's flight spread was added as deltas to a figure built on the route, so each member ended its spread under / over it).
const io = require("./io.js"), GD = io.GD, a = process.argv.slice(2);
const arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const [g0, g1] = arg("--groups", "3300-3799").split("-").map(Number), step = +arg("--step", 10), tol = +arg("--tol", 8);
// only the followers still moving in the level's last 15% (the pack that runs to the end; a sleeper that drops out mid-level
// lies where it rose from)
const rolls = []; for (let i = 0; i < a.length; i++) if (a[i] === "--rolls") { const [r, n] = a[i + 1].split("/"), [r0, r1] = r.split("-").map(Number); rolls.push({ r0, r1, n: +n }); }
const famOf = g => { for (const [fi, R] of rolls.entries()) if (g >= R.r0 && g <= R.r1) return [fi + ":" + Math.floor((g - R.r0) / R.n), g]; return null; };
const lv = GD.parseLevel(io.readGdlvl(a[0]).levelStr), S = {}, V = {}, Y = {}, LX = {}, endT = lv.objects.find(q => q.id === 3600), maxX = endT ? endT.x : Math.max(...lv.objects.filter(q => q.id === 901).map(q => q.x));
const fams = {};      // family -> its roll groups
for (const q of lv.objects) { if (q.id !== 901) continue; const g = +q.props[51]; if (g < g0 || g > g1 || (g - g0) % step) continue;
  if (q.props[58] || q.props[59] || q.props[100] || q.props[101]) continue; const dy = +(q.props[29] || 0);
  S[g] = S[g] || 0; LX[g] = Math.max(LX[g] || 0, q.x);
  const f = String(q.props[57] || "").split(".").map(Number).map(famOf).find(Boolean);
  if (!f) { S[g] += dy; continue; }
  (fams[f[0]] = fams[f[0]] || new Set()).add(f[1]); V[g] = V[g] || {}; V[g][f[1]] = (V[g][f[1]] || 0) + dy; }
for (const g of Object.keys(S)) if (LX[g] < 0.85 * maxX && !a.includes("--all")) delete S[g];
for (const q of lv.objects) { if ([901, 1007, 1049, 1006, 899, 1268, 1346].includes(q.id)) continue;
  for (const g of String(q.props[57] || "").split(".").map(Number)) if (S[g] != null) Y[g] = Y[g] == null ? q.y : Math.min(Y[g], q.y); }
const gs = Object.keys(S).filter(g => Y[g] != null);
let combos = [[]]; for (const k of Object.keys(fams)) { const ch = [...fams[k]]; combos = combos.flatMap(c => ch.map(x => [...c, x])); if (combos.length > 4096) throw new Error("too many roll combinations"); }
const worst = {};
for (const c of combos) {
  const ends = gs.map(g => [g, Math.round(Y[g] + S[g] + c.reduce((s2, x) => s2 + ((V[g] || {})[x] || 0), 0))]);
  const cnt = {}; for (const [, e] of ends) cnt[e] = (cnt[e] || 0) + 1;
  const base = +Object.keys(cnt).sort((p, q) => cnt[q] - cnt[p])[0];
  for (const [g, e] of ends) if (!worst[g] || Math.abs(e - base) > Math.abs(worst[g].e - worst[g].base)) worst[g] = { e, base, c };
}
let bad = 0; for (const g of gs) { const w = worst[g]; if (Math.abs(w.e - w.base) > tol) { bad++; console.log(`DRIFT group ${g}: ends at y ${w.e}, the pack at ${w.base} (${w.e > w.base ? "over" : "under"} by ${Math.abs(w.e - w.base)})${w.c.length ? " with rolls " + w.c.join(",") : ""}`); } }
console.log(`followdrift: ${gs.length} followers${combos.length > 1 ? ", " + combos.length + " roll combinations" : ""}, ${bad} drift${bad ? "" : " (all end together)"}`);
process.exitCode = bad ? 1 : 0;
