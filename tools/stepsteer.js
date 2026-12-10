// tools/stepsteer.js -- does the click-by-click generator's own per-click price match difficulty v2's? (Evgeni 2026-12-09:
// "build according to our generation difficulty ... difficulty should be accounted from the start"). For each piece of the
// step types (stepcube / stepball / stepspider / steprobot) at a numeric tier: the generator's running price (z.strain, the
// windows it measured as it placed each click and the v2 terms it priced them with) against v2 on the finished piece (as
// tools/layoutstats.js measures it: secbalance cost a second). Per press too: the generator's window vs v2's window.
// Streams one line a piece to local/stepsteer/<label>.jsonl and a summary line (peekable, CLAUDE.md).
// usage: node tools/stepsteer.js [--types stepcube,stepball] [--d 0,0.35,0.7,1,1.3,1.6] [--seeds 3] [--label x] [--steer]
//        [--perpress]   (--steer = design.strain on: the generator steers on its price; off = it only measures)
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SG = require("./sectiongen.js");
const TYPES = { stepcube: "cube", stepball: "ball", stepspider: "spider", steprobot: "robot" };
const quiet = f => { const l = console.log, e = console.error; console.log = console.error = () => {}; try { return f(); } finally { console.log = l; console.error = e; } };

// v2 on a finished piece, the way layoutstats.section measures it: cost a second of the piece's own mode stretches, + per press
function v2Of(z, mode) {
  const GD = require("./io.js").GD; Object.assign(GD, require("../lib/difficulty.js"));
  const LC = require("./layoutcheck.js"), { build } = require("./make.js"), S = LC.specOf(z), lv = quiet(() => build(S.spec, "stepsteer", {}).level);
  const w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x, T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = cc => T0 + Math.round(cc * 30 / dx), ev = [];
  for (const q of z.presses) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
  const secs = require("./secbalance.js").sections(GD, w, ev).filter(q => q.mode === mode);
  const cost = secs.reduce((a, q) => a + q.cost, 0), dur = secs.reduce((a, q) => a + Math.max(0.5, q.t1 - q.t0), 0);
  const MH = require("./mainhard.js"), it = MH.itemsOf(w, ev);
  const acts = it.d.actions.filter(a => a.v2 != null && a.mode === mode).map(a => ({ col: +((a.tick - T0) * dx / 30).toFixed(2), ms: Math.round(a.ms), type: a.type, v2: +a.v2.toFixed(4), bug: a.routeBug || undefined }));
  return { rate: dur ? +(cost / dur).toFixed(4) : null, secs: +dur.toFixed(2), acts };
}

function piece(type, d, seed, o) {
  const t0 = Date.now(); let z;
  try { z = quiet(() => SG.make(type, { cols: o.cols || 72, seed, tier: d, ease: false, calib: false, design: { strain: o.steer ? true : "measure" }, ...(process.env.STEP_FREE === "0" ? { free: false } : {}) })); } catch (e) { return { type, d, seed, err: String(e.message).slice(0, 100) }; }
  const genMs = Date.now() - t0, row = { type, d, seed, genMs, presses: (z.presses || []).length, ok: z.stepOk };
  if (z.strain) Object.assign(row, { gen: z.strain.rate, target: z.strain.target, priceMs: z.strain.ms });
  if (!z.stepOk || !(z.presses || []).length) return row;
  const t1 = Date.now(); try { const v = v2Of(z, TYPES[type]); row.v2 = v.rate; row.v2ms = Date.now() - t1; if (o.perpress) { row.acts = v.acts; row.wins = z.strain && z.strain.wins; row.price = z.strain && z.strain.price; row.perr = z.strain && z.strain.err; } } catch (e) { row.v2err = String(e.message).slice(0, 100); }
  if (row.v2 && row.gen != null) row.ratio = +(row.gen / row.v2).toFixed(2);
  return row;
}

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, df) => { const i = a.indexOf("--" + k); return i < 0 ? df : a[i + 1]; };
  const types = arg("types", Object.keys(TYPES).join(",")).split(","), ds = arg("d", "0,0.35,0.7,1,1.3,1.6").split(",").map(Number), seeds = +arg("seeds", 3);
  const o = { steer: a.includes("--steer"), perpress: a.includes("--perpress"), cols: +arg("cols", 72) };
  const dir = path.join(__dirname, "..", "local", "stepsteer"); fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, arg("label", o.steer ? "steer" : "measure") + ".jsonl"); fs.writeFileSync(out, "");
  console.log("streaming to " + out);
  const all = [], N = types.length * ds.length * seeds;
  for (const d of ds) for (const type of types) for (let s = 1; s <= seeds; s++) {   // broad first: every type at each tier
    const r = piece(type, d, s * 7 + 1, o); all.push(r); fs.appendFileSync(out, JSON.stringify(r) + "\n");
    const rs = all.filter(q => q.ratio).map(q => Math.log(q.ratio)), gm = rs.length ? Math.exp(rs.reduce((x, y) => x + y, 0) / rs.length) : null;
    console.log(`${all.length}/${N} ${type} d ${d} s ${s * 7 + 1}: gen ${r.gen} v2 ${r.v2} target ${r.target} ratio ${r.ratio} gen ${r.genMs} ms (price ${r.priceMs} ms)  | running geo-mean ratio ${gm && gm.toFixed(2)}`);
  }
}
module.exports = { v2Of, piece };
