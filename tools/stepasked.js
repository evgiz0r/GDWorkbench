// usage: node tools/stepasked.js [--types stepcube:cube,steprobot:robot,stepball:ball,stepspider:spider] [--tiers normal,...]
//        [--seeds 3] [--around 0.3] [--design '{...}'] [--out local/stepasked/<label>.jsonl] [--sum <file.jsonl> ...]
// Click-by-click pieces asked for a tier BY NAME, made the way typebuild makes them (tools/layoutstats.js section: the tier's
// speed from tools/stepgen.js tierSpeed, its knobs, steering on), scored with difficulty v2 (score = cost a second x 85) against
// the tier's target in knowledge/tier_calib.json. --around A also tries the numeric tier d = row - A and row + A (the calib row
// is set from where x = got / target crosses 1). One line per piece, streamed; --sum prints per tier and d the geometric mean.
// Why not tools/tiercalib.js for these: its sweep picks the knob tier (and so the step speed) from d, so a cube at d 0.89 played
// 2x in the sweep but 1x when asked "hard" -- 2026-12-10, the step rows it fitted were off by 2x.
const fs = require("fs"), path = require("path");
const arg = (k, def) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : def; };
function sum(files) { for (const f of files) { const R = fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map(JSON.parse), g = {};
  for (const r of R) { const k = r.type + " " + r.t + " d" + r.d; (g[k] = g[k] || []).push(r.x); }
  const gm = a => Math.exp(a.reduce((s, v) => s + Math.log(Math.max(0.01, v ?? 0.01)), 0) / a.length);
  for (const [k, v] of Object.entries(g)) console.log(k.padEnd(28), "x", gm(v).toFixed(2), "[" + v.join(", ") + "]"); } }
if (require.main === module) {
  if (process.argv.includes("--sum")) { sum(process.argv.slice(process.argv.indexOf("--sum") + 1)); process.exit(0); }
  const LS = require("./layoutstats.js"), TC = require("../knowledge/tier_calib.json"), TGT = TC.target;
  const types = arg("--types", "stepcube:cube,steprobot:robot,stepball:ball,stepspider:spider").split(",");
  const tiers = arg("--tiers", "normal,hard,harder,insane,extreme").split(","), seeds = +arg("--seeds", 3), A = +arg("--around", 0);
  const out = arg("--out", path.join(__dirname, "../local/stepasked/" + Date.now() + ".jsonl")); fs.mkdirSync(path.dirname(out), { recursive: true });
  const DSG = arg("--design", null) ? JSON.parse(arg("--design")) : null;   // stepgen design options for every piece
  console.log("streaming to", out);
  for (const tp of types) { const [type, mode] = tp.split(":");
    for (const t of tiers) { const d0 = (TC.types[type] || {}).tiers ? TC.types[type].tiers[t] : null;
      const ds = A && d0 != null ? [...new Set([-A, 0, A].map(dd => Math.max(-1, Math.min(1.6, +(d0 + dd).toFixed(2)))))] : [null];
      for (const d of ds) for (let sd = 1; sd <= seeds; sd++) { const t0 = Date.now(); let r;
        try { r = LS.section(type, mode, t, sd, Object.assign({ cols: 72 }, DSG ? { design: DSG } : {}, d != null ? { tierNum: d } : {})); } catch (e) { r = { row: { err: e.message } }; }
        const row = r.row, sc = row.rate != null ? +(row.rate * 85).toFixed(2) : null;
        const o = { type, t, d: d ?? row.d, sd, sp: r.z && r.z.speedName, sc, tgt: TGT[t], x: sc != null ? +(sc / TGT[t]).toFixed(2) : null, pr: row.presses, flags: row.flags, ms: Date.now() - t0 };
        fs.appendFileSync(out, JSON.stringify(o) + "\n"); console.log(JSON.stringify(o)); } } }
}
module.exports = { sum };
