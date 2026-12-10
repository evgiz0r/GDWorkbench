// tools/stepwin.js -- the timing of every click of a click-by-click piece (GEN.stepcube), in the real physics
// (Evgeni 2026-12-08 on the longer layout: "the orbs are a bit easy and unblocked probably. But i cant tell exactly the timings").
// Per click, the others held where they are: its window (how early / late it can go and the piece still clears, ms at 1x), and
//   SKIP  = the piece clears without it
//   HOLD  = an orb click that a button held from the jump before it takes for free (no second timing)
//   SPAM  = taps every 2 columns from the click before to the one after it also clear (nothing blocks mashing)
// usage: node tools/stepwin.js [--seed 2] [--cols 400] [--plan long] [--tier hard] [--json out.json]
const SG = require("./sectiongen.js"), S = require("./stepgen.js"), PR = require("../lib/planreplay.js");
const P = { GD: require("./io.js").GD, SJ: require("../lib/scenejoin.js") }, CPS = 311.58 / 30;

function windows(z) {
  const map = z.map, pr = z.presses, ok = q => { const r = PR.replay({ map, mode: "cube", presses: q }, P, { every: 2 }); return !!(r && r.ok); };
  // make() may trim the head after building (headCut): the actions' columns are then ahead of the presses by a whole column
  const offs = {}; for (const q of z.actions || []) for (const c of pr) { const d = Math.round(q.at - c); if (Math.abs(q.at - c - d) < 0.006) offs[d] = (offs[d] || 0) + 1; }
  const off = +(Object.entries(offs).sort((a, b) => b[1] - a[1])[0] || [0])[0];
  const ACTS = (z.actions || []).map(q => Object.assign({}, q, { at: +(q.at - off).toFixed(3) }));
  const out = [];
  for (let i = 0; i < pr.length; i++) {
    const p = pr[i], edge = sgn => { let d = 0; for (let s = 0.02; s <= 2; s += 0.02) { const q = pr.slice(); q[i] = +(p + sgn * s).toFixed(3);
      if (sgn < 0 && i && q[i] <= pr[i - 1]) break; if (sgn > 0 && i < pr.length - 1 && q[i] >= pr[i + 1]) break; if (ok(q)) d = s; else break; } return d; };
    const early = edge(-1), late = edge(1);
    // which action this click belongs to: the action whose 'at' is this press, or the one after (a jump of jorb/jflip)
    const act = ACTS.find(q => Math.abs(q.at - p) < 0.006) || ACTS.find(q => q.at > p);
    const isOrb = act && /orb|flip/.test(act.a) && Math.abs(act.at - p) < 0.006;
    const skip = ok(pr.filter((_, j) => j !== i));
    let hold = null; if (isOrb && i) { const q = pr.slice(); q.splice(i - 1, 2, [pr[i - 1], p + 0.4]); hold = ok(q); }
    // BUFFER (Evgeni 2026-12-08: "anytime you cannot just buffer an orb its a difficulty spike"): the orb click pressed early, right
    // after the click before it, and held into the orb. bufferable = that clears. aim = then the window of the click before (the
    // jump into the orb, or the walk-off's last click), the orb buffered: how exact the way INTO the orb must be.
    let buffer = null, aim = null;
    if (isOrb && i) { const b0 = +Math.max(pr[i - 1] + 0.3, p - 1.0).toFixed(3), withBuf = (jp) => { const q = pr.slice(); q[i - 1] = jp; q[i] = [Math.max(jp + 0.3, b0), p + 0.5]; return ok(q); };
      buffer = withBuf(pr[i - 1]);
      if (buffer) { const ed = sgn => { let d = 0; for (let s2 = 0.02; s2 <= 2; s2 += 0.02) { const jp = +(pr[i - 1] + sgn * s2).toFixed(3); if (i > 1 && jp <= pr[i - 2]) break; if (withBuf(jp)) d = s2; else break; } return d; };
        aim = Math.round((ed(-1) + ed(1)) / CPS * 1000); } }
    let spam = null; { const a0 = i ? pr[i - 1] + 0.3 : p - 3, a1 = i < pr.length - 1 ? pr[i + 1] - 0.3 : p + 3, taps = [];
      for (let c = a0; c < a1; c += 2) taps.push(+c.toFixed(3)); const q = pr.filter((_, j) => j !== i).concat(taps).sort((a, b) => a - b); spam = taps.length > 1 && ok(q); }
    out.push({ i, col: +p.toFixed(2), act: act ? act.a + (isOrb ? " (orb)" : /^j/.test(act.a) ? " (jump)" : "") : "?", seg: act ? act.seg : null,
      ms: Math.round((early + late) / CPS * 1000), buffer, aim, early: Math.round(early / CPS * 1000), late: Math.round(late / CPS * 1000), skip, hold, spam });
  }
  return out;
}
module.exports = { windows };

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
  const segs = arg("plan") || !arg("tier") ? S.PLANS[arg("plan", "long")] : undefined;
  const z = SG.make("stepcube", { tier: arg("tier", "hard"), seed: +arg("seed", 2), cols: +arg("cols", segs ? 400 : 64), bpm: 130, segments: segs, orbs: 0 });
  const w = windows(z), by = {};
  for (const r of w) { console.log(`${String(r.i).padStart(3)} col ${String(r.col).padStart(6)}  ${r.act.padEnd(14)} ${String(r.ms).padStart(4)} ms (-${r.early} +${r.late})${r.skip ? "  SKIP" : ""}${r.hold ? "  HOLD" : ""}${r.buffer === true ? `  BUFFER ok, aim ${r.aim} ms` : r.buffer === false ? "  NO BUFFER" : ""}${r.spam ? "  SPAM" : ""}`);
    const k = r.act.replace(/^(\w+).*\((\w+)\)$/, "$1 $2").replace(/ \(.*/, ""); (by[k] = by[k] || []).push(r); }
  console.log("\nby kind (median window, skip / hold / spam counts):");
  for (const [k, rs] of Object.entries(by)) { const m = rs.map(r => r.ms).sort((a, b) => a - b)[rs.length >> 1];
    console.log(`  ${k.padEnd(14)} n ${rs.length}  median ${m} ms  skip ${rs.filter(r => r.skip).length}  hold ${rs.filter(r => r.hold).length}  buffer ${rs.filter(r => r.buffer).length}/${rs.filter(r => r.buffer != null).length}  spam ${rs.filter(r => r.spam).length}`); }
  if (arg("json")) require("fs").writeFileSync(arg("json"), JSON.stringify({ seed: +arg("seed", 2), w }, null, 1));
}
