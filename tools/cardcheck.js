// node tools/cardcheck.js [--strict]   -- the showcase's main-level cards checked from committed numbers (no RobTop data)
//   Evgeni's notes on the main-levels page (2026-12-02) as checks, so the AI catches them before he does:
//   WIDE    the "tightest jump" opens up by moving the press before it (mainmoments' `ms` vs `asRouted`): the route is not the
//           forgiving one there ("this is wrong, there are better timings there to do", Theory of Everything 0:55) --
//           tools/tight.js --fix re-searches the 8 tightest jumps of every level
//   BUSYFLY a ship / wave stretch over FLY_PPS presses a second (ship 4, wave 6) on the card: solver jitter, not human play (Hexagon Force's
//           ship, 67 presses in 5 s) -- tools/tight.js --fix merges sub-100 ms ship / wave legs
//   NOPIC   a beaten level with no card pictures ("19-22 no pictures"; Hexagon Force "still being drawn")
//   FRAME   a picture whose player or route fell out of the frame, or showed the ghost camera (knowledge/mains/frames.json,
//           written by tools/mainshots.js; Theory of Everything 2's 1:18 showed a lime background blob)
//   NOFRAME a picture drawn before the framing check existed (redraw it with tools/mainshots.js)
// --strict: exit 1 on any. tests/cardcheck.js runs the rules on made-up cards; DIFFICULTY.md "The cards' numbers".
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
// presses a second a person flies: ship 4, wave 6 (a wave zigzag turns more often; Deadlocked's 3x wave legs are short)
const FLY_PPS = { ship: 4, wave: 6 }, WIDE_GAIN = 1.2;
const rd = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch (e) { return null; } };

function check(d) {
  const out = [], { moments = {}, frames = {}, beaten = {}, pics = {} } = d;
  const all = [...new Set([...Object.keys(moments), ...Object.keys(beaten)])].sort((a, b) => a - b);
  for (const n of all) {
    const m = moments[n] || {}, name = m.name || "official " + n;
    const h = m.hardest, b = m.intense;
    if (h && h.asRouted && h.ms > h.asRouted * WIDE_GAIN) out.push({ n, kind: "WIDE", what: `${name}: tightest jump ${h.asRouted} ms as routed, ${h.ms} ms with the press before it moved -- the route is not the forgiving one at ${h.t} s` });
    if (b && FLY_PPS[b.mode] && b.cps > FLY_PPS[b.mode]) out.push({ n, kind: "BUSYFLY", what: `${name}: ${b.inputs} inputs in ${(b.to - b.from).toFixed(1)} s of ${b.mode} (${b.cps} a second) at ${b.from} s -- jitter a person does not play` });
    if (beaten[n] && (h || b)) for (const k of ["hard", "busy"]) {
      if ((k === "hard" && !h) || (k === "busy" && !b)) continue;
      if (!(pics[n] || {})[k]) { out.push({ n, kind: "NOPIC", what: `${name}: no ${k} picture` }); continue; }
      const f = (frames[n] || {})[k];
      if (!f) out.push({ n, kind: "NOFRAME", what: `${name}: ${k} picture drawn before the framing check` });
      else if (!f.ok) out.push({ n, kind: "FRAME", what: `${name}: ${k} picture misses the play (${JSON.stringify(f)})` });
    }
    if (beaten[n] && !h && !b) out.push({ n, kind: "NOPIC", what: `${name}: beaten, but no card moments measured (tools/mainmoments.js)` });
  }
  return out;
}

function load() {
  const M = (rd("knowledge/mains/moments.json") || {}).levels || {}, F = (rd("knowledge/mains/frames.json") || {}).levels || {};
  const beaten = {}; for (const r of (rd("knowledge/mains/routes.json") || {}).levels || []) beaten[r.n] = !!r.ok;
  const pics = {}; for (const n of new Set([...Object.keys(M), ...Object.keys(beaten)])) { const nn = String(n).padStart(2, "0");
    pics[n] = { hard: fs.existsSync(path.join(ROOT, "showcase/img/mains", nn + "_hard.jpg")), busy: fs.existsSync(path.join(ROOT, "showcase/img/mains", nn + "_busy.jpg")) }; }
  return { moments: M, frames: F, beaten, pics };
}

module.exports = { check, load, FLY_PPS, WIDE_GAIN };
if (require.main === module) {
  const r = check(load());
  const by = {}; for (const x of r) (by[x.kind] = by[x.kind] || []).push(x);
  for (const k of Object.keys(by)) { console.log(`${k} (${by[k].length})`); for (const x of by[k]) console.log("  " + x.what); }
  console.log(r.length ? `${r.length} card issues` : "cards ok");
  if (process.argv.includes("--strict") && r.length) process.exit(1);
}
