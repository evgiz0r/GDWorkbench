// node tools/ladderlab/pathcmp.js <other checkout> <level.gdlvl> ... : the planned presses of each level on this checkout's physics and the other's: the first tick where the PLAY differs
// (place, speed, gravity, mode, size, speed class, death; both players), not the bookkeeping tickhash.js compares too, and how both end. For a rule that adds a state field: tickhash calls every level changed then.
const path = require("path"), A = path.resolve(process.argv[2]), B = process.cwd();
const load = d => ({ GD: require(d + "/tools/io.js").GD, rd: require(d + "/tools/io.js").readGdlvl, PL: require(d + "/tools/planned.js") }), a = load(A), b = load(B);
const play = s => s ? [s.x, s.y, s.vy, s.grav, s.mode, s.mini ? 1 : 0, s.sp, s.dead ? 1 : 0] : [], same = (p, q) => [p, p.p2].every((s, i) => { const u = play(s), v = play(i ? q.p2 : q); return u.length === v.length && u.every((n, k) => n === v[k]); });
for (const f of process.argv.slice(3)) {
  const run = o => { const L = o.rd(f).level, pe = o.PL.plannedEvents(L.name || "", f), ev = pe && (pe.events || pe) || [], w = o.GD.playWorld(o.GD.makeWorld(L.objects, L.header)), r = o.GD.run(w, Array.isArray(ev) ? ev : [], { asGame: true }), z = r.path[r.path.length - 1]; return { p: r.path, n: ev.length, end: r.done || z.done ? "clears" : "dies (" + (r.why || z.why || "?") + ")", t: r.path.length - 1 }; };
  const r = run(a), q = run(b); let k = 0; const n = Math.min(r.p.length, q.p.length); while (k < n && same(r.p[k], q.p[k])) k++;
  console.log(path.basename(f), q.n, "events:", k === n && r.p.length === q.p.length ? "same play" : `DIFFERS from tick ${k}`, `| there ${r.end} ${r.t} | here ${q.end} ${q.t}`);
}
