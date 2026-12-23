#!/usr/bin/env node
// node tools/mustplay.js <spec.json> --route r.json [--write] [--only 87,100]      no part a player can sit out, no click that does nothing
//
// Evgeni 2026-12-23: "There are places where there is gameplay, but I mean, I don't need to do it", "no stupid clicks or redundant clicks
// that do nothing". tools/awkward.js finds them (ignore: a button held, no input or lazy taps live past clicks of the route; useless: the
// level clears without the click). Here each wrong run is played from the route's own state and ONE hazard is put on its way, in a place
// where it looks meant: a spike standing on a floor or hanging from a roof, a saw in the open only with --saws (he finds loose saws "meh"; put a structure there by hand). Never within GRACE_S of a mode change. The hazard stays
// 1.5+ blocks off everything the route does, the clicks near it keep their room (moved MOVE_MS early and late they still live), and the
// earliest place that ends the wrong run wins -- so the player learns at once, not three clicks later. A click nothing needs and no
// hazard can make needed is taken out of the route instead.
// Test: node tests/handtools.js.
"use strict";
const fs = require("fs");
const { GD } = require("./io.js"), SW = require("./swapsection.js"), A = require("./awkward.js"), M = require("./make.js");
const TPS = 240, B = 30, OFF = 44, MOVE_MS = 60, GRACE_S = 0.8, SAWS = process.argv.includes("--saws");   // GRACE_S: nothing new kills this soon after a mode change
const FLY = new Set(["ship", "ufo", "wave", "swing"]), kindOf = o => (GD.objInfo(o.id, o) || {}).kind;

const world = (L, add) => A.fromLevel(GD, { objects: L.level.objects.concat(add), header: L.level.header }, L.ev, { name: L.name });
// the cells of the level: solid / hazard / anything else worth keeping clear
function cells(objs) { const m = new Map(); for (const o of objs) { const k = kindOf(o); if (!/solid|hazard|slope|orb|pad|portal/.test(k || "")) continue; const c = Math.floor(o.x / B), r = Math.floor(o.y / B), key = c + "," + r; if (k === "solid" || !m.has(key)) m.set(key, k); } return m; }

// where the player is in a wrong run, tick by tick
function trace(L, t, spans, until) { const q = L.at(t), out = []; L.play(q, spans, until, s => { if (s.tick % 6 === 0) out.push([s.x, s.y, s.tick]); return false; }); return { out, dead: q.dead, tick: q.tick }; }
const spansOf = (how, t) => how === "nothing" ? [] : how === "holding" ? [{ a: t, b: 1e9 }] : Array.from({ length: 40 }, (_, i) => ({ a: t + i * 96, b: t + i * 96 + 12 }));

// hazards that would stop a run: [spec row, tick it is met]
function spots(L, C, tr, mode) {
  const out = [], seen = new Set(), has = (c, r) => C.get(c + "," + r) === "solid", route = (x, y) => { for (const p of L.path) { if (p.x < x - 75) continue; if (p.x > x + 75) break; if (Math.hypot(p.x - x, p.y - y) < OFF) return true; } return false; };
  for (const [x, y, k] of tr) for (const dr of [0, 1, -1]) { const c = Math.floor(x / B), r = Math.floor(y / B) + dr, key = c + "," + r; if (seen.has(key) || C.has(key)) continue; seen.add(key);
    const cx = c * B + 15, cy = r * B + 15; if (route(cx, cy)) continue;
    if (has(c, r - 1)) out.push({ row: ["spike", c, r], k }); else if (has(c, r + 1)) out.push({ row: ["spike", c, r, { rot: 180 }], k }); else if (SAWS && FLY.has(mode) && dr === 0) out.push({ row: ["1705", c, r].map((v, i) => i ? v : 1705), k }); }
  return out.sort((a, b) => a.k - b.k);
}
// do the route's clicks round tick k keep their room with the hazard there?
function roomy(L, L2, k) { const d = Math.round(MOVE_MS * TPS / 1000);
  for (let i = 0; i < L.P.length; i++) { const p = L.P[i]; if (p.a < k - 1.2 * TPS || p.a > k + 0.3 * TPS) continue; const nx = L.P[i + 1], until = Math.min(L.end, nx ? nx.a : L.end), from = Math.max(0, p.a - d - 2); if (L.P[i - 1] && L.P[i - 1].b > from) continue;
    for (const m of [-d, d]) { const s = [{ a: p.a + m, b: p.b + m }], a = L.play(L.at(from), s, until), b = L2.play(L2.at(from), s, until); if (b.dead && !a.dead) return false; } }
  return true; }

function fix(L, f) { const mode = L.path[Math.round(f.t * TPS)].mode, C = cells(L.level.objects), t = Math.round(f.t * TPS);
  let tr, dies;
  if (f.kind === "ignore") { const how = /^holding/.test(f.text) ? "holding" : /^nothing/.test(f.text) ? "nothing" : "lazy", sp = spansOf(how, t); tr = trace(L, t, sp, L.end); const n = L.P.filter(p => p.a >= t); const lim = (n[2] || n[n.length - 1] || { a: tr.tick }).a; tr = tr.out.filter(q => q[2] > t + 40 && q[2] < Math.min(tr.tick, lim + TPS)); dies = L2 => { const q = L2.at(t); L2.play(q, sp, t + 3000); return q.dead ? q.tick : 1e9; }; const was = dies(L); return pick(L, C, tr, mode, L2 => dies(L2) < Math.min(was - 24, lim + TPS)); }
  const i = L.P.findIndex(p => Math.abs(p.a - t) <= 2), rest = L.P.slice(i + 1); if (i < 0) return null; const p = L.P[i], q = trace(L, p.a, rest, p.a + 3 * TPS);
  return pick(L, C, q.out.filter(z => z[2] > p.a + 4 && z[2] < p.a + 1.6 * TPS), mode, L2 => { const s = L2.at(p.a); L2.play(s, rest, p.a + 3 * TPS); return s.dead; }); }
const calm = (L, k) => { const m = L.path[Math.min(k, L.path.length - 1)].mode; for (let i = Math.max(0, k - Math.round(GRACE_S * TPS)); i < k; i += 4) if (L.path[i] && L.path[i].mode !== m) return false; return true; };
function pick(L, C, tr0, mode, good) { const tr = tr0.filter(z => calm(L, z[2])); for (const s of spots(L, C, tr, mode).slice(0, 60)) { const L2 = world(L, [].concat(M.toObj(s.row))); if (L2.path.length !== L.path.length || !L2.clears) continue; if (!good(L2)) continue; if (!roomy(L, L2, s.k)) continue; return { row: s.row, L: L2 }; } return null; }

module.exports = { fix, world };

if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, rt = arg("--route"); if (!a[0] || !rt) { console.log("usage: node tools/mustplay.js <spec.json> --route r.json [--write] [--only t,t]"); process.exit(1); }
  const S = SW.load(a[0], rt), only = arg("--only") && arg("--only").split(",").map(Number), rows = []; let L = A.fromLevel(GD, { objects: S.objs, header: S.header }, S.ev, { name: a[0] }); let dropped = [];
  for (let round = 0; round < 4; round++) { const F = A.find(L, { only: ["ignore", "useless"] }).filter(f => !only || only.some(t => Math.abs(t - f.t) < 1)); let n = 0; console.log(`round ${round + 1}: ${F.length} spot(s)`);
    for (const f of F) { const r = fix(L, f); if (r) { rows.push(r.row); L = r.L; n++; console.log(`  ${f.kind} ${f.t} s, block ${f.block} ${f.mode}: ${r.row[0] === 1705 ? "a saw" : "a spike"} at ${r.row[1]}:${r.row[2]}`); continue; }
      if (f.kind === "useless") { const i = L.P.findIndex(p => Math.abs(p.a - f.t * TPS) <= 2), ev = L.P.filter((_, j) => j !== i).flatMap(p => [{ tick: p.a, type: "press" }, { tick: p.b, type: "release" }]), L2 = A.fromLevel(GD, L.level, ev, { name: L.name }); if (i >= 0 && L2.clears) { L = L2; n++; dropped.push(f.t); console.log(`  useless ${f.t} s, block ${f.block} ${f.mode}: taken out`); continue; } }
      console.log(`  ${f.kind} ${f.t} s, block ${f.block} ${f.mode}: nothing fits (${f.text})`); }
    if (!n) break; }
  console.log(`${rows.length} hazard(s) put in, ${dropped.length} click(s) taken out; ${L.clears ? "the route clears" : "THE ROUTE DIES"}, ${L.P.length} clicks`);
  if (a.includes("--write") && L.clears && (rows.length || dropped.length)) { const spec = JSON.parse(fs.readFileSync(a[0], "utf8")); spec.objects.push("// tools/mustplay.js: hazards that make the clicks before them needed", ...rows); spec.seedPresses = L.P.map(p => ({ t: +(p.a / TPS).toFixed(6), hold: +((p.b - p.a) / TPS).toFixed(6) })); fs.writeFileSync(a[0], JSON.stringify(spec)); fs.writeFileSync(rt, JSON.stringify({ events: L.P.flatMap(p => [{ tick: p.a, type: "press" }, { tick: p.b, type: "release" }]) })); console.log("written"); }
}
