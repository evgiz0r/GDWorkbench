// node tools/ladderlab/restlift.js [play...] : every time a rising ship meets, just under its top, a block a trigger moved that has come to rest (GDLM_RISEREST), did GD lift the ship onto it?
// No play named = every recorded play of local/ladder/run16/ladder_ids.txt. One line per meeting as it is found, the count last. Skipped: ticks where the simulation is not where GD is.
const fs = require("fs"), path = require("path"), M = require("module"), P = path.join(process.cwd(), "lib", "physics.js");
if (require.main === module && !process.argv[2]) require("../heavy.js").claim();   // ~20 min for 726 plays
process.env.GDLM_RUNCACHE = "0";
const ex = M._extensions[".js"], A = "  const flyMoved = (w, s, b, h) => {";
M._extensions[".js"] = function (m, f) {
  if (path.basename(f) !== "physics.js") return ex(m, f);
  const t = fs.readFileSync(f, "utf8"); if (t.split(A).length !== 2) throw new Error("flyMoved not found in " + f);
  m._compile(t.replace(A, () => A + ` if (globalThis.__REST && s.mode === "ship" && b.dyn && s.vy * s.grav > 0 && (s.grav === 1 ? s.y - h >= b.y1 - C.FLY_SNAP : s.y + h <= b.y0 + C.FLY_SNAP) && Math.abs(blockRise(w, s, b)) < 1e-4) globalThis.__REST(s, b, h);`), f);
};
const G = require(path.join(process.cwd(), "tools", "gdruns.js"));
const list = process.argv[2] ? process.argv.slice(2) : [...new Set(fs.readFileSync("local/ladder/run16/ladder_ids.txt", "utf8").split(/\s+/).filter(Boolean))];
let met = 0, up = 0, off = 0, bad = 0; const levels = new Set();
for (const p of list) {
  const hits = new Map(); globalThis.__REST = (s, b, h) => hits.set(s.tick, { d: s.grav === 1 ? b.y1 - s.y + h : s.y + h - b.y0, id: b.o.id, g: s.grav });
  try {
    const { sim, run } = G.compare(p), R = run.rows, S = sim.path;
    for (const [t, q] of hits) {
      const a = R[t], c = R[t + 1], s = S[t]; if (!a || !c || !s || Math.abs(a.y - s.y) > 0.3 || Math.abs(a.x - s.x) > 1) { off++; continue; }
      const lift = (c.y - a.y - c.vy * 0.225) * q.g; met++; levels.add(p.split(".")[0]); if (lift > 0.3) up++;
      console.log(p, t + 1, "block", q.id, "g" + q.g, "under the top", q.d.toFixed(2), "GD lift", lift.toFixed(2), lift > 0.3 ? "LIFTED" : "");
    }
  } catch (e) { bad++; console.log(p, "!!", e.message.slice(0, 100)); }
}
console.log(`${list.length} plays, ${bad} not read: ${met} meetings in ${levels.size} levels, GD lifted ${up}; ${off} more where the simulation is not with GD`);
