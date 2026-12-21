// node tools/flystudy.js [--types fly,my-mwz1s7po,flappy] [--tiers easy,...,extreme] [--seeds 6] [--cols 72] [--out dir]
// THE SHIP / UFO STUDY (2026-12-04, GENERATOR_ISSUES.md "Ship and ufo against the mains"): ship and ufo were the weakest
// generators (a ufo asked Insane solved Normal). Each piece made as typebuild makes it (tools/layoutstats.js section(): the
// calibrated tier, the tier's knobs), then measured the way the mains' hardest 5 s are (tools/mainhard.js): difficulty v2
// cost a second, the flight room (lib/difficulty.js flyRoom: free height round the player, units) -- its minimum and
// median over the flown seconds --, inputs a second, gravity portals; against the mains' ship / ufo stretches of each
// label (knowledge/mains/hard.json minRoom). Streams one line a piece to <out>/results.jsonl and a running summary.md.
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const TYPES = arg("types", "fly,my-mwz1s7po,flappy").split(","), TIERS = arg("tiers", "easy,normal,hard,harder,insane,extreme").split(",");
const SEEDS = +arg("seeds", 6), COLS = +arg("cols", 72), OUT = arg("out", path.join(__dirname, "..", "local", "flystudy"));
const MODE = { fly: "ship", "my-mwz1s7po": "ship", flappy: "ufo", smoothship: "ship" };
const quiet = f => { const l = console.log, e = console.error; console.log = console.error = () => {}; try { return f(); } finally { console.log = l; console.error = e; } };
const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// the mains' ship / ufo hardest stretches by label: the reference minRoom
function mainsRef() { const j = require("../knowledge/mains/hard.json").levels, by = {};
  for (const v of Object.values(j)) for (const s of v.sections) if (s.minRoom != null && s.modes.every(m => m === "ship" || m === "ufo")) (by[v.label] = by[v.label] || []).push(s.minRoom);
  return by; }

function room(z) { const GD = require("./io.js").GD; Object.assign(GD, require("../lib/difficulty.js"));
  const LC = require("./layoutcheck.js"), { build } = require("./make.js"), S = LC.specOf(z), lv = quiet(() => build(S.spec, "flystudy:" + z.key, {}).level);
  const w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x, T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = cc => T0 + Math.round(cc * 30 / dx), ev = [];
  for (const q of z.presses) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
  const pth = GD.run(w, ev).path, x0 = S.x0 * 30, x1 = S.x1 * 30;
  const fr = GD.flyRoom(w, pth).filter(r => r.x >= x0 && r.x <= x1 && (r.mode === "ship" || r.mode === "ufo"));
  const sl = fr.map(r => r.slack);
  return { minRoom: sl.length ? Math.round(Math.min(...sl)) : null, medRoom: sl.length ? Math.round(med(sl)) : null }; }

function main() { process.on("exit", c => process.stderr.write(`flystudy: exit ${c}\n`));
  const LS = require("./layoutstats.js"); fs.mkdirSync(OUT, { recursive: true });
  const res = path.join(OUT, "results.jsonl"), rows = []; fs.writeFileSync(res, "");
  const total = TYPES.length * TIERS.length * SEEDS; let done = 0;
  // broad first: every type and tier a seed, then the next seed
  for (let s = 1; s <= SEEDS; s++) for (const tier of TIERS) for (const type of TYPES) {
    const t0 = Date.now(); let r; try { r = quiet(() => LS.section(type, MODE[type], tier, s * 101 + 7, { cols: COLS })); } catch (e) { r = { row: { type, tier, seed: s * 101 + 7, err: String(e.message).slice(0, 100) } }; }
    const row = r.row;
    if (r.z) try { Object.assign(row, room(r.z)); } catch (e) { row.roomErr = String(e.message).slice(0, 80); }
    row.ms = Date.now() - t0; rows.push(row); fs.appendFileSync(res, JSON.stringify(row) + "\n"); done++;
    fs.writeFileSync(path.join(OUT, "summary.md"), summary(rows, done, total)); }
  console.log(fs.readFileSync(path.join(OUT, "summary.md"), "utf8")); }

function summary(rows, done, total) {
  const ref = mainsRef(), L = [`# Ship / ufo study: ${done} / ${total} pieces, ${new Date().toISOString().slice(0, 16)} UTC`, "",
    "Mains' ship / ufo hardest 5 s, flight room (units of free height round the player, min over the stretch): " +
    ["Easy", "Normal", "Hard", "Harder", "Insane", "Demon"].map(l => `${l} ${ref[l] ? med(ref[l]) : "-"}`).join(", "), "",
    "| type | tier | n | label (as a level) | peak label | cost/s | min room | median room | inputs/s | gravity portals |", "|---|---|---|---|---|---|---|---|---|---|"];
  for (const type of TYPES) for (const tier of TIERS) { const q = rows.filter(r => r.type === type && r.tier === tier && r.rate != null); if (!q.length) continue;
    const cnt = k => { const m = {}; for (const r of q) m[r[k]] = (m[r[k]] || 0) + 1; return Object.entries(m).map(([a, b]) => `${a} ${b}`).join(", "); };
    L.push(`| ${type} | ${tier} | ${q.length} | ${cnt("label")} | ${cnt("peak")} | ${med(q.map(r => r.rate))} | ${med(q.map(r => r.minRoom).filter(v => v != null))} | ${med(q.map(r => r.medRoom).filter(v => v != null))} | ${med(q.map(r => r.st && r.st.ips).filter(v => v != null))} | ${med(q.map(r => r.grav))} |`); }
  return L.join("\n") + "\n"; }

if (require.main === module) main();
module.exports = { room, mainsRef, summary };
