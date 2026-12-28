// node tools/orbway.js <c<id> | n> --route f.json --cut T --take "id@x,y;id@x,y;..." [--out f.json] [--secs 60]
//   The way a person would go, given by hand: from tick T of a route, press each named orb in turn (or, for "tap@x", tap anywhere within 30 units of x),
//   keeping 40 different ways through at a time; writes the best one that used them all, for tools/beamroute.js --route to carry on.
//   Why (2026-12-28, Bicycle 120432 at 90 %): the search goes for distance and so took the lower of two ways, which ends in a wall 500 units on;
//   three orbs up a staircase, named by hand, led on. Look at the spot first: tools/spotmap.js.
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js");

// ways through `take` in world `w`: [{events, p}] best first (those that got furthest along the list), n = how many of the list the best used
function orbway(w, base, cut, take, o = {}) {
  const t0 = Date.now(), K = o.keep || 40, lens = o.lens || [3, 12], play = ev => GD.run(w, ev).path;
  let front = [{ ev: base, p: play(base), from: cut }], n = 0;
  for (const q of take) {
    const next = [];
    for (const f of front) for (let t = f.from; t < f.p.length - 1 && Date.now() - t0 < 1000 * (o.secs || 60); t++) {
      const s = f.p[t]; if (Math.abs(s.x - q.x) > (q.id ? 40 : 30) || (q.id && Math.abs(s.y - q.y) > 60)) { if (s.x > q.x + 60) break; continue; }
      for (const l of lens) {
        const ev = [...f.ev, { tick: t, type: "press" }, { tick: t + l, type: "release" }], p = play(ev);
        let k = -1; if (!q.id) { for (let i = t; i < Math.min(p.length, t + l + 2); i++) if (p[i].act && !/portal/.test(p[i].act)) { k = i; break; } }
        else for (let i = t; i < Math.min(p.length, t + 40); i++) if (p[i].act && /orb/.test(p[i].act) && Math.abs(p[i].x - q.x) < 35 && Math.abs(p[i].y - q.y) < 40) { k = i; break; }
        if (k > 0 && p.length > k + 5) next.push({ ev, p, from: Math.max(k, t + l) + 1, k, key: `${Math.round(p[k].y / 2)},${Math.round(p[k].x / 3)}` });
      }
    }
    if (!next.length) break;
    n++; const by = new Map(); for (const c of next.sort((a, b) => b.p.length - a.p.length)) if (!by.has(c.key)) by.set(c.key, c);
    front = [...by.values()].slice(0, K);
  }
  front.sort((a, b) => b.p.length - a.p.length);
  return { n, ways: front.map(f => ({ events: f.ev, p: f.p })) };
}
module.exports = { orbway };

if (require.main === module) {
  const a = process.argv.slice(2), key = a[0], opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; }, local = path.join(__dirname, "..", "local");
  if (!key || !opt("--route") || !opt("--take")) { console.log('usage: node tools/orbway.js <c<id> | n> --route f.json --cut T --take "36@21465,45;tap@21790" [--out f.json] [--secs 60]'); process.exit(1); }
  const L = key[0] === "c" ? readGdlvl(path.join(local, "community", key.slice(1) + ".gdlvl")).level : GD.parseLevel(require("./difficulty_solve.js").levelText(+key));
  const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), cut = +opt("--cut", 0), base = JSON.parse(fs.readFileSync(opt("--route"), "utf8")).events.filter(e => e.tick < cut);
  if (base.length && base[base.length - 1].type === "press") base.push({ tick: cut, type: "release" });
  const take = opt("--take").split(";").map(s => { const [id, xy] = s.split("@"), [x, y] = xy.split(",").map(Number); return { id: id === "tap" ? 0 : +id, x, y }; });
  const r = orbway(w, base, cut, take, { secs: +opt("--secs", 60) }), out = opt("--out", path.join(local, "tmp", `orbway_${key}.json`));
  console.log(`${r.n} of ${take.length} taken, ${r.ways.length} way(s)`);
  for (const q of r.ways.slice(0, 5)) { const e = q.p[q.p.length - 1]; console.log(`  tick ${q.p.length - 1} x ${e.x.toFixed(0)} y ${e.y.toFixed(0)} ${e.mode} ${e.why || (e.done ? "CLEARS" : "")}`); }
  fs.writeFileSync(out, JSON.stringify({ events: r.ways[0].events })); console.log(out);
}
