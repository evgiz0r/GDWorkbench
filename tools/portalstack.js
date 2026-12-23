// Portals drawn on top of each other at a gate.  Usage: node tools/portalstack.js <spec.json> [--route r.json] [--write]
//
// A change of section often carries three portals in one spot: the mode, the speed, and a "gravity normal" that is only there for a player who
// arrives the other way up. In the game they are three rings in one place, a smear of colours (GD screenshots of the full Hellgate at 13 and
// 67 s, 2026-12-23). What is done, each only while the route plays exactly as before:
//   HIDE   a gravity portal that changes nothing for the route and has the mode portal within REACH of it: it still works, it is not drawn (key 135)
//   APART  a mode or gravity portal under NEAR units from the next one moves away from it by up to STEP. A speed portal never moves: it would
//          move the music against everything after it.
// find(objs, GD) -> the clusters [{x, names, gap}]. tools/handround.js runs it on every level. Test: node tests/portalstack.js.
"use strict";
const NEAR = 20, REACH = 45, STEP = 26;
const X = o => o[1] * 30 + 15 + ((o[3] && o[3].dx) || 0), Y = o => o[2] * 30 + 15 + ((o[3] && o[3].dy) || 0);
const kindOf = o => { const n = String(o[0]); return /gravity portal/.test(n) || n === "10" || n === "11" ? "gravity" : /(cube|ship|ball|ufo|wave|robot|spider|swing) portal/.test(n) ? "mode" : /speed$/.test(n) ? "speed" : null; };
const shown = o => !(o[3] && o[3].props && String(o[3].props["135"]) === "1");

function find(spec) {
  const P = spec.objects.filter(o => Array.isArray(o) && kindOf(o) && shown(o)).sort((a, b) => X(a) - X(b)), out = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length && X(P[j]) - X(P[i]) < NEAR; j++) if (Math.abs(Y(P[i]) - Y(P[j])) < 75) out.push({ x: X(P[i]), a: P[i], b: P[j], gap: +(X(P[j]) - X(P[i])).toFixed(1) });
  return out;
}

// same play: the runs are at the same place from `after` ticks past the change on
function same(p, q, x) { if (p.length !== q.length) return false; let i = p.findIndex(s => s.x > x + 330); if (i < 0) return true; for (let k = 0; k < 12 && i < p.length; k++, i += 20) if (Math.abs(p[i].x - q[i].x) > 0.05 || Math.abs(p[i].y - q[i].y) > 0.05) return false; return true; }

// the same on a built level's objects (rules.js "portal stack"): pairs of drawn portals nearer than NEAR
const IDS = new Set([10, 11, 2926, 12, 13, 47, 111, 660, 745, 1331, 1933, 99, 101, 200, 201, 202, 203, 1334]);
function ofLevel(objects) {
  const P = objects.filter(o => IDS.has(o.id) && String((o.props || {})["135"]) !== "1").sort((a, b) => a.x - b.x), out = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length && P[j].x - P[i].x < NEAR; j++) if (P[i].id !== P[j].id && Math.abs(P[i].y - P[j].y) < 75) out.push({ x: P[i].x, a: P[i], b: P[j], gap: +(P[j].x - P[i].x).toFixed(1) });
  return out;
}

module.exports = { ofLevel, find, same, kindOf, NEAR };

if (require.main === module) {
  const fs = require("fs"), path = require("path"), a = process.argv.slice(2), file = a[0], o = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
  if (!file) { console.log("usage: node tools/portalstack.js <spec.json> [--route r.json] [--write]"); process.exit(2); }
  const SW = require("./swapsection.js"), { GD } = require("./io.js"), L = SW.load(path.resolve(file), o("--route")), spec = JSON.parse(fs.readFileSync(file, "utf8"));
  if (L.run.dead) { console.log("the route dies on this spec: nothing done"); process.exit(1); }
  const before = find(spec), list = spec.objects.filter(q => Array.isArray(q) && kindOf(q)); let hid = 0, moved = 0; const first = L.objs.slice(), log = [];
  const flips = q => { const p = L.run.path, i = p.findIndex(s => s.x > X(q) - 30), j = p.findIndex(s => s.x > X(q) + 40); return i < 0 || j < 0 || p.slice(i, j).some(s => s.grav !== p[i].grav); };
  for (const q of list) if (kindOf(q) === "gravity" && shown(q) && !flips(q) && list.some(m => kindOf(m) === "mode" && Math.abs(X(m) - X(q)) < REACH && Math.abs(Y(m) - Y(q)) < 75)) { q[3] = Object.assign({}, q[3]); q[3].props = Object.assign({}, q[3].props, { 135: "1" }); hid++; }
  for (let again = 0; again < 2; again++) for (const { a: p, b: q } of find(spec)) { const m = kindOf(p) !== "speed" ? [p, -1] : kindOf(q) !== "speed" ? [q, 1] : null; if (!m) continue; const [w, s] = m, old = w[3], need = NEAR + 2 - Math.abs(X(q) - X(p));
    const at = L.objs.findIndex(b => Math.abs(b.x - X(w)) < 0.6 && Math.abs(b.y - Y(w)) < 0.6 && /portal/.test((GD.objInfo(b.id, b) || {}).name || "")); if (at < 0) continue; const was = L.objs[at];
    for (const d of [STEP - 2 - Math.abs(X(q) - X(p)), need, 2 * STEP - 4 - Math.abs(X(q) - X(p))]) { L.objs[at] = Object.assign({}, was, { x: was.x + s * d });
      const run = GD.run(GD.makeWorld(L.objs, L.header), L.ev); if (!run.dead && run.done && same(L.run.path, run.path, X(w))) { const n = find(spec).length; w[3] = Object.assign({}, old, { dx: +(((old && old.dx) || 0) + s * d).toFixed(2) }); if (find(spec).length < n) { moved++; log.push({ w, old, x: X(w) }); break; } w[3] = old; } L.objs[at] = was; } }
  // a move that leaves a mode change with less grace than it had goes back
  if (moved) { const TR = require("./transitions.js"), grace = (objs, run) => TR.routeChecks(GD, GD.makeWorld(objs, L.header), L.ev, run.path, { secs: 0.5 }).filter(k => k.fail), was = grace(first, L.run).length, bad = grace(L.objs, GD.run(GD.makeWorld(L.objs, L.header), L.ev));
    if (bad.length > was) for (const m of log) if (bad.some(k => Math.abs(k.x * 30 - m.x) < 90)) { m.w[3] = m.old; moved--; } }
  const left = find(spec); console.log(`${before.length} pairs of portals on top of each other; ${hid} gravity portals that change nothing hidden, ${moved} portals moved apart, ${left.length} pairs left` + (left.length ? ": " + left.map(q => `${(q.x / 30).toFixed(1)} (${q.a[0]} + ${q.b[0]}, ${q.gap})`).join(", ") : ""));
  if (a.includes("--write")) fs.writeFileSync(file, JSON.stringify(spec));
}
