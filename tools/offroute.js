// node tools/offroute.js <level.gdlvl> [--route r.json] [--every 0.5] [--secs 3] [--rows 2.5] [--hold 0.75]
// CAN A PLAYER PLAY OFF THE ROUTE (Evgeni 2026-12-15, Rainbow Road: "if I click on the spider and there is no roof on my
// planet, I just die somewhere ... I cannot skip, I cannot play on it, anything"): from the route's state every `every` s,
// play on `secs` s holding, letting go, tapping fast (every 0.1 s) and slow (every 0.4 s), and flag OFF where the player stays
// alive `hold` s+ while `rows` blocks+ away from where the route is at the same x (a surface or a sky he did not draw).
// Coming back to the route ends the stretch; dying is the wanted answer. Light: a few hundred short runs.
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs");
const { GD, readGdlvl } = require("./io.js");

function offroute(levelStr, events, o = {}) {
  const lv = GD.parseLevel(levelStr), w = GD.makeWorld(lv.objects, lv.header);
  const ev = events.slice().sort((a, b) => a.tick - b.tick), base = GD.run(w, ev), P = base.path;
  const every = Math.round((o.every || 0.5) * 240), secs = Math.round((o.secs || 3) * 240), far = (o.rows || 2.5) * 30, hold = Math.round((o.hold || 0.75) * 240);
  // the route's height by x (rotated play: progress x), the nearest the route came at that column
  const col = new Map(); for (const s of P) { const k = Math.round(GD.progressX(s) / 15); if (!col.has(k)) col.set(k, []); col.get(k).push(s.y); }
  const near = s => { const k = Math.round(GD.progressX(s) / 15); let best = Infinity; for (const d of [-1, 0, 1]) for (const y of col.get(k + d) || []) best = Math.min(best, Math.abs(y - s.y)); return best; };
  const STYLES = { hold: t0 => [{ tick: t0, type: "press" }], let: () => [], fast: t0 => taps(t0, 24), slow: t0 => taps(t0, 96) };
  function taps(t0, gap) { const a = []; for (let t = t0; t < t0 + secs; t += gap) a.push({ tick: t, type: "press" }, { tick: t + 1, type: "release" }); return a; }
  const out = [];
  for (let t0 = every; t0 < P.length - 240; t0 += every) {
    const pre = ev.filter(e => e.tick < t0); let held = false; for (const e of pre) held = e.type === "press";
    for (const [name, f] of Object.entries(STYLES)) {
      const mine = (held ? [{ tick: t0, type: "release" }] : []).concat(f(t0 + 1));
      const r = GD.run(w, pre.concat(mine), { maxTicks: t0 + secs });
      let run = 0, at = null, worst = 0;
      for (let t = t0; t < r.path.length; t++) {
        const s = r.path[t]; if (s.done) break; const d = near(s);
        if (d >= far) { run++; worst = Math.max(worst, d); if (run === hold) at = { t: +(t / 240).toFixed(2), x: Math.round(GD.progressX(s)), y: Math.round(s.y), mode: s.mode, grav: s.grav, off: Math.round(worst) }; }
        else run = 0;
      }
      if (at) out.push({ from: +(t0 / 240).toFixed(2), style: name, ...at });
    }
  }
  return { checks: Math.floor(P.length / every) * 4, list: out };
}
module.exports = { offroute };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const f = a.find(x => /\.gdlvl$/.test(x));
  if (!f) { console.log("usage: node tools/offroute.js <level.gdlvl> [--route r.json] [--every 0.5] [--secs 3] [--rows 2.5] [--hold 0.75]"); process.exit(1); }
  const L = readGdlvl(f), rf = opt("--route") || f.replace(/\.gdlvl$/, ".planned.json");
  const j = JSON.parse(fs.readFileSync(rf, "utf8")), ev = Array.isArray(j) ? j : j.events;
  const r = offroute(L.levelStr, ev, { every: +opt("--every") || 0.5, secs: +opt("--secs") || 3, rows: +opt("--rows") || 2.5, hold: +opt("--hold") || 0.75 });
  console.log(`${L.name || f}: ${r.list.length} OFF of ${r.checks} tries (alive ${opt("--hold") || 0.75} s+ over ${opt("--rows") || 2.5} blocks off the route)`);
  for (const q of r.list) console.log(`  OFF  from ${q.from}s ${q.style.padEnd(4)} -> ${q.t}s x ${q.x} ${q.mode}${q.grav < 0 ? " upside down" : ""}, ${q.off} units off`);
}
