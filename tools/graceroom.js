// node tools/graceroom.js <spec.json> --route r.json [--dry]   -- the grace of a transition given back by adding to the structure, not by
// taking hazards out: where a player who holds, lets go or taps right after a mode / size change dies on a BLOCK
// (tools/transitions.js), either
//   D tile      a wave that flies into the flat underside / top of a block with no D tile (1755) in front of it: the cell gets one
//               (Hellgate 1:34 v25 at 31.5 s: the armed roof had one bare cell, in the column of a gravity gate, and a tap there died)
//   level roof  a ball / spider held on into its mode that rolls along the band's edge into the side of the first roof (floor)
//               piece: that row is carried back to 2 columns past the portal, so the held player lands on the roof itself
//               (v25 at 86.8 s, robot -> ball: the join had cut the roof's first columns for the robot's jump)
// kept only while the route still clears and that transition passes. typebuild's join check runs it (brief.graceFill: false = off);
// the check that finds what is left is rules.js "transitions". Test: node tests/graceroom.js
//   fix(GD, spec, events, build) -> { done: [{t, how, cells}], left: [{t, why}], level, w }; build(spec) -> level; spec.objects is changed
const TPS = 240, FLIP = new Set(["ball", "spider"]);

// the events of the failing case of one routeChecks row, as transitions.js plays it
function caseOf(q, events) {
  const t = Math.round(q.t * TPS), pre = events.filter(e => e.tick < t), down = pre.length && pre[pre.length - 1].type === "press", ev = pre.slice();
  if (q.noinput.dies || (q.tap && q.tap.dies && !q.held.dies)) { if (down) ev.push({ tick: t, type: "release" }); if (!q.noinput.dies) ev.push({ tick: q.tap.tick, type: "press" }, { tick: q.tap.tick + 12, type: "release" }); }
  else if (!down) ev.push({ tick: t, type: "press" });
  return { t, ev };
}
const key = o => o[1] + "," + o[2];
// the cells to add for one death: {how, add: [object rows]} or null
function cure(spec, st, at) {
  const S = new Set(), D = new Set(), used = new Set();
  for (const o of spec.objects) { if (!Array.isArray(o)) continue; if (o[0] === "block") S.add(key(o)); if (o[0] === 1755) D.add(key(o)); if (["block", "slope", "spike", 1706, 1707].includes(o[0])) used.add(key(o)); }
  const c = Math.floor(st.x / 30), r = Math.floor(st.y / 30), solid = (a, b) => S.has(a + "," + b);
  if (st.mode === "wave") {
    const add = []; for (const cc of [c, c - 1, c + 1]) for (const dn of [1, -1]) if (solid(cc, r + dn) && !used.has(cc + "," + r) && !D.has(cc + "," + r)) add.push([1755, cc, r, { props: { 129: "3" } }]);
    return add.length ? { how: "D tile", add } : null; }
  if (FLIP.has(st.mode) && Math.abs(st.vy || 0) < 0.5) {
    const e = [r, r + 1, r - 1].map(row => [c + 1, row]).find(q => solid(...q) && Math.abs(q[1] * 30 + 15 - st.y) < 30); if (!e) return null;
    const add = []; for (let k = e[0] - 1; k >= Math.floor(at.x / 30) + 2 && !used.has(k + "," + e[1]); k--) add.push(["block", k, e[1]]);
    return add.length ? { how: "level roof", add } : null; }
  return null;
}
function fix(GD, spec, events, build) {
  const T = require("./transitions.js"), done = [], left = [], skip = new Set(); let level = build(spec), w = GD.makeWorld(level.objects, level.header);
  const fails = W => T.routeChecks(GD, W, events, GD.run(W, events).path).filter(q => q.fail);
  let bad = fails(w);
  for (let n = 0; n < 12; n++) {
    const q = bad.find(b => !skip.has(b.t)); if (!q) break;
    const { t, ev } = caseOf(q, events), p = GD.run(w, ev).path, d = p.find((s, k) => k >= t && s.dead), a = d && cure(spec, d, p[t]), keep = spec.objects;
    if (!a) { skip.add(q.t); left.push({ t: q.t, why: q.change }); continue; }
    spec.objects = keep.concat(a.add); const l2 = build(spec), w2 = GD.makeWorld(l2.objects, l2.header), now = GD.run(w2, events).done ? fails(w2) : null;
    // (one tile can move the death one cell on: the same transition still failing is fine while it dies later)
    const same = now && now.find(b => b.t === q.t), later = same && (() => { const c2 = caseOf(same, events), p2 = GD.run(w2, c2.ev).path; return p2.length > p.length || c2.ev[c2.ev.length - 1].tick !== ev[ev.length - 1].tick; })();
    if (now && now.length <= bad.length && (!same || later)) { level = l2; w = w2; bad = now; done.push({ t: q.t, how: a.how, cells: a.add.length }); }
    else { spec.objects = keep; skip.add(q.t); left.push({ t: q.t, why: q.change }); } }
  return { done, left, level, w };
}
module.exports = { fix, cure, caseOf };

if (require.main === module) {
  const fs = require("fs"), a = process.argv.slice(2), f = a.find(x => x.endsWith(".json")), rf = a[a.indexOf("--route") + 1];
  if (!f || !a.includes("--route")) { console.log("usage: node tools/graceroom.js <spec.json> --route r.json [--dry]"); process.exit(1); }
  require("./heavy.js").claim();
  const { GD } = require("./io.js"), MK = require("./make.js"), spec = JSON.parse(fs.readFileSync(f, "utf8")), ev = JSON.parse(fs.readFileSync(rf, "utf8")), E = ev.events || ev;
  const build = s => { const log = console.log; console.log = () => {}; try { return MK.build(s, f).level; } finally { console.log = log; } };
  const n0 = spec.objects.length, r = fix(GD, spec, E, build);
  for (const q of r.done) console.log(`${q.t} s: ${q.how}, ${q.cells} cell(s)`);
  for (const q of r.left) console.log(`${q.t} s: left (${q.why})`);
  console.log(JSON.stringify(spec.objects.slice(n0)));
  if (!a.includes("--dry") && spec.objects.length > n0) { fs.writeFileSync(f, JSON.stringify(spec, null, 1)); console.log("written"); }
}
