// tools/gengrace.js -- does each generated piece give every transition its 0.5 s of grace (g177, 2026-12-15)
//
//   node tools/gengrace.js [type ...] [--tiers normal,hard] [--seeds 6] [--speed 2x] [--cols 64] [--show]  (--cols 135: a long piece, with its gates inside)
//
// Each piece is made as typebuild makes it (sectiongen.make; a wave piece gets typebuild's waveArm D tiles), joined to a
// cube run-up by lib/planreplay.js (the same join typebuild builds), and tools/transitions.js routeChecks runs on its
// planned route: at the way in and at every size portal inside, a player who lets go, holds or taps right after the change
// must live 0.5 s (0.75 s held into a ball / spider / robot). Hellgate v13 (12-14) rerolled sections for hours because
// stepball / stepspider / the wave's mini portals failed it on every seed; this is the check that would have caught it in the
// generators. Streams one line per piece to local/gengrace/results.jsonl and prints FAIL n / total per type and tier.
// Default types: stepball stepspider wave (the g177 three); exit code 1 when any piece fails.
const fs = require("fs"), path = require("path");
const SG = require("./sectiongen.js"); try { require("./stepgen.js"); } catch (e) {}
const PR = require("../lib/planreplay.js"), GD = require("./io.js").GD, SJ = require("../lib/scenejoin.js"), TR = require("./transitions.js");

// one piece: [{t, change, letgo, held, tap}] of the transitions that fail (empty = grace ok), or null when its plan dies
function check(r) {
  if (r.mode === "wave") { const TB = require("./typebuild.js"), H = r.map.length, W = r.map[0].length, g = r.map.map(l => [...l]), cols = [0], size = [];
    for (let c = 0; c < W; c++) for (let i = 0; i < H; i++) if ("IS".includes(g[i][c])) { cols.push(c); size.push(c); break; }
    TB.waveArm(g, H, W, cols, new Set(size)); r = Object.assign({}, r, { map: g.map(l => l.join("")) }); }
  const z = { map: r.map, mode: r.mode, presses: r.presses, speedName: r.speedName, offsets: r.offsets, free: r.free };   // (free: smoothship / smoothswing walls are hidden saws there)
  const rr = PR.replay(z, { GD, SJ }, { raw: true }); if (!rr || !rr.ok || !rr.world) return null;
  const ev = [].concat(...rr.events.map(e => typeof e === "number" ? [{ tick: e, type: "press" }, { tick: e + 1, type: "release" }] : [e])).sort((a, b) => a.tick - b.tick);
  const p = GD.run(rr.world, ev).path;
  return TR.routeChecks(GD, rr.world, ev, p, { secs: 0.5 }).filter(q => q.fail).map(q => ({ t: q.t, change: q.change,
    letgo: q.noinput.dies ? q.noinput.at + " " + q.noinput.why : null, held: q.held.dies ? q.held.at + " " + q.held.why : null,
    tap: q.tap && q.tap.dies ? q.tap.at + " " + q.tap.why : null }));
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a.splice(i, 2)[1] : null; };
  const tiers = (opt("--tiers") || "normal,hard").split(","), seeds = +(opt("--seeds") || 6), speedName = opt("--speed"), cols = +(opt("--cols") || 64), show = a.includes("--show");
  const types = a.filter(x => !x.startsWith("--")); if (!types.length) types.push("stepball", "stepspider", "wave");
  const dir = path.join(__dirname, "..", "local", "gengrace"); fs.mkdirSync(dir, { recursive: true }); const out = path.join(dir, "results.jsonl");
  let anyBad = 0;
  for (const type of types) for (const tier of tiers) { let bad = 0, n = 0;
    for (let seed = 1; seed <= seeds; seed++) { const r = SG.make(type, Object.assign({ tier, seed, cols }, speedName ? { speedName } : {}));
      const f = check(r); n++; if (f && f.length) bad++;
      fs.appendFileSync(out, JSON.stringify({ at: new Date().toISOString(), type, tier, seed, cols, speedName: r.speedName, plan: f != null, fails: f }) + "\n");
      if (f && f.length) console.log(type, tier, seed, f.map(q => `${q.t}s ${q.change}: ${["letgo", "held", "tap"].filter(k => q[k]).map(k => k + "@" + q[k]).join(", ")}`).join(" | "));
      if (f == null) console.log(type, tier, seed, "plan dies (not counted)");
      if (show) console.log(r.map.join("\n")); }
    console.log(`${type} ${tier}${speedName ? " " + speedName : ""}: FAIL ${bad} / ${n}`); anyBad += bad; }
  process.exit(anyBad ? 1 : 0);
}
