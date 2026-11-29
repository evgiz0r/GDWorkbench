// node tools/frontwhy.js <level.gdlvl | official:N> [--from <block> --to <block>] [--every coarse|4|8] [--top 3]
//   -- what keeps the solver's front wide: the sweep run with a trace, and at the tick where the front is widest inside
//   [from, to] (whole level by default), how its states differ -- the spread of each part of the merge key (y, vy, held,
//   grounded, used objects, coins, ...) and how many states would be left if that part were left out of the key or made
//   coarser. Evgeni (2026-11-30), on Clutterfunk's last mini-cube stretch (1528 states at once): "i wonder why its hard".
//   PERF.md "What keeps the front wide". Numbers only: runs on main levels on the PC, prints nothing of the level.
if (require.main === module) require("./heavy.js").claim();
const { GD, readGdlvl } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const file = process.argv[2]; if (!file) { console.log("usage: node tools/frontwhy.js <level.gdlvl | official:N> [--from B --to B]"); process.exit(1); }
const L = (() => {
  const m = /^official:(\d+)$/.exec(file);
  if (!m) return readGdlvl(file);
  const j = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "local", `official_${String(+m[1]).padStart(2, "0")}.json`), "utf8"));
  return { level: GD.parseLevel(j.level) };
})();
const lv = L.level || L, w = GD.makeWorld(lv.objects, lv.header);
const B0 = +arg("--from", -1e9), B1 = +arg("--to", 1e9), every = arg("--every", "coarse"), TOP = +arg("--top", 3);
// the parts of the sweep's merge key (lib/physics.js fkey), each as a function of a front node
const PARTS = {
  y: n => Math.round(n.s.y), vy: n => Math.round(n.s.vy * 2), grav: n => n.s.grav, mode: n => n.s.mode, speed: n => n.s.sp,
  dash: n => n.s.dashing ? 1 : 0, grounded: n => n.s.grounded ? 1 : 0, held: n => n.held ? 1 : 0, ring: n => n.s.ring ? 1 : 0,
  lb: n => n.s.lb > 0 ? n.s.lb : 0, used: n => (n.s.used || []).filter(i => (w.objects[i] ? w.objects[i].x : 0) > n.s.x - 40).join("."),
  dual: n => n.s.p2 ? Math.round(n.s.p2.y) + "/" + Math.round(n.s.p2.vy * 2) : "", coins: n => n.s.coins || 0,
};
// coarser versions of y and vy (what a looser bucket would give)
const COARSE = { "y to 5": n => Math.round(n.s.y / 5), "y to 15": n => Math.round(n.s.y / 15), "vy to 1": n => Math.round(n.s.vy), "vy to 4": n => Math.round(n.s.vy / 4) };
const snaps = [];   // the widest fronts seen in the window, one per block column
const r = GD.solveSweep(w, Object.assign(every === "coarse" ? { coarse: true } : { every: +every }, {
  trace: (t, front) => {
    if (!front.length) return; const b = GD.progressX(front[0].s) / 30; if (b < B0 || b > B1) return;
    const c = Math.floor(b), cur = snaps.find(z => z.c === c);
    if (cur && cur.n >= front.length) return;
    const z = { c, t, n: front.length, nodes: front.map(n => ({ s: { y: n.s.y, vy: n.s.vy, grav: n.s.grav, mode: n.s.mode, sp: n.s.sp, dashing: n.s.dashing, grounded: n.s.grounded, ring: n.s.ring, lb: n.s.lb, used: n.s.used ? n.s.used.slice() : [], x: n.s.x, coins: n.s.coins, p2: n.s.p2 ? { y: n.s.p2.y, vy: n.s.p2.vy } : null }, held: n.held })) };
    if (cur) Object.assign(cur, z); else snaps.push(z);
  } }));
console.log(`${file}: ${r.ok ? "clears" : "fails"}, ${GD.SWEEPSTATS.steps || "?"} steps`);
snaps.sort((a, b) => b.n - a.n);
const keyOf = (n, parts) => parts.map(p => p(n)).join(":");
const all = Object.values(PARTS);
for (const z of snaps.slice(0, TOP)) {
  const N = z.nodes, full = new Set(N.map(n => keyOf(n, all))).size;
  console.log(`\nblock ${z.c}, tick ${z.t}: ${z.n} states (${full} distinct keys)`);
  const ys = N.map(n => n.s.y), vys = N.map(n => n.s.vy), xs = N.map(n => n.s.x);
  const rng = a => `${Math.min(...a).toFixed(1)}..${Math.max(...a).toFixed(1)}`;
  console.log(`  y ${rng(ys)}  vy ${rng(vys)}  x ${rng(xs)}`);
  const rows = [];
  for (const [k, p] of Object.entries(PARTS)) {
    const vals = new Set(N.map(p)).size; if (vals < 2) continue;
    const left = new Set(N.map(n => keyOf(n, all.filter(q => q !== p)))).size;
    rows.push({ k, vals, left });
  }
  for (const [k, p] of Object.entries(COARSE)) {
    const base = k.startsWith("y") ? PARTS.y : PARTS.vy, left = new Set(N.map(n => keyOf(n, all.map(q => q === base ? p : q)))).size;
    rows.push({ k, vals: new Set(N.map(p)).size, left, coarse: true });
  }
  rows.sort((a, b) => a.left - b.left);
  for (const o of rows) console.log(`  ${(o.coarse ? "~" : "") + o.k.padEnd(10)} ${String(o.vals).padStart(5)} values   ${o.coarse ? "made coarser" : "left out"}: ${o.left} states (${Math.round(100 * o.left / full)}%)`);
}
