// node tools/followportal.js <level.gdlvl> [--x 45135,59610 | --pass] [--lead 0.5] [--out out.gdlvl]
//   PORTALS THAT FOLLOW THE PLAYER (Evgeni 2026-11-29 on the full Hellgate's wave: "these portals in the wave still
//   skippable. another option people do is making the portal follow the player so it can never miss it" -- and "blocking
//   fully top and bottom might be hard in some sections", "if we are adding many portals or scaling need to do it somehow
//   prettier"). A portal cluster (the mode / speed / gravity / size portals within 3 columns) gets a fresh group and two move
//   triggers `lead` seconds before it:
//     1. move to target (key 100), the player (138), y only (101 = 2), over `glide` s: the portals slide to the player's row;
//     2. move with lock to player Y (59) from the same moment until the player is past the portals: they ride with the
//        player, so whatever way it comes it goes through them.
//   No wall, no stretched portal. Both moves are modelled in lib/physics.js (unchecked in GD: the move-to-target reads the
//   player once when it fires, the lock adds the player's motion since -- together the portal lands on the player's row as the
//   glide ends). --pass: the clusters tools/portalpass.js finds a way past. Library: follow(objects, header, xs, o) ->
//   {objects, clusters}. Check with tools/portalpass.js on the result.
"use strict";
const path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const TPS = GD.PHYS.TPS;
const PK = new Set(["mode", "gravity", "speed", "size"]);
const kindOf = q => (GD.objInfo(q.id) || {}).kind;

function usedGroups(objects) {
  const G = new Set();
  for (const q of objects) { const p = q.props || {}; if (p[57] != null) String(p[57]).split(".").forEach(g => G.add(+g)); if (p[51] != null) G.add(+p[51]); }
  return G;
}

// xs: x of a portal in each cluster to make follow; events: the route (where the player is `lead` s before each)
function follow(objects, header, xs, o = {}) {
  const lead = o.lead ?? 0.5, glide = o.glide ?? 0.25, after = o.after ?? 0.35;
  const p = GD.run(GD.makeWorld(objects, header), o.events || []).path;
  const used = usedGroups(objects); let g = Math.max(o.g0 || 7000, ...used) + 1;
  const portals = objects.filter(q => PK.has(kindOf(q)));
  const out = objects.map(q => ({ ...q, props: { ...(q.props || {}) } })), clusters = [];
  const byRef = new Map(objects.map((q, i) => [q, i]));
  const taken = new Set();
  for (const x0 of xs) {
    const cl = portals.filter(q => Math.abs(q.x - x0) <= 90 && !taken.has(q));
    if (!cl.length) continue;
    cl.forEach(q => taken.add(q));
    const xa = Math.min(...cl.map(q => q.x)), xb = Math.max(...cl.map(q => q.x));
    // the tick the player reaches the cluster, and where it is `lead` s before
    let i = p.findIndex(s => (GD.progressX ? GD.progressX(s) : s.x) >= xa - 30); if (i < 0) continue;
    const j = Math.max(0, i - Math.round(lead * TPS)), xt = GD.progressX ? GD.progressX(p[j]) : p[j].x;
    let k = p.findIndex(s => (GD.progressX ? GD.progressX(s) : s.x) >= xb + 45); if (k < 0) k = p.length - 1;
    const hold = (k - j) / TPS + after, G = g++;
    for (const q of cl) { const o2 = out[byRef.get(q)], gs = o2.props[57] ? String(o2.props[57]) + "." + G : String(G); o2.props[57] = gs; }
    const trig = (props) => ({ id: 901, x: xt, y: 1200 + 30 * clusters.length % 600, rot: 0, props: Object.assign({ 51: String(G) }, props) });
    out.push(trig({ 100: "1", 138: "1", 101: "2", 10: String(glide), 30: "2", 85: "2" }));   // to the player's row, ease in-out
    out.push(trig({ 59: "1", 10: String(+hold.toFixed(2)) }));                                   // then ride with it
    clusters.push({ x: Math.round(xa), n: cl.length, group: G, trigX: Math.round(xt), hold: +hold.toFixed(2), kinds: cl.map(q => (GD.objInfo(q.id) || {}).name) });
  }
  return { objects: out, clusters };
}
module.exports = { follow };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const f = path.resolve(a[0]), R = readGdlvl(f), sol = require("./solutions.js").get(R.levelStr, true), ev = sol && sol.ok ? sol.events : [];
  let xs = (opt("--x", "") || "").split(",").filter(Boolean).map(Number);
  if (a.includes("--pass")) xs = xs.concat(require("./portalpass.js").passOf(R.level.objects, R.level.header, ev).map(q => q.x));
  const r = follow(R.level.objects, R.level.header, xs, { lead: +opt("--lead", 0.5), events: ev });
  const out = path.resolve(opt("--out", f.replace(/\.gdlvl$/, "_follow.gdlvl")));
  writeGdlvl(out, R.rec, { header: R.level.header, objects: r.objects });
  console.log(JSON.stringify(r.clusters, null, 1) + "\n-> " + path.relative(process.cwd(), out));
}
