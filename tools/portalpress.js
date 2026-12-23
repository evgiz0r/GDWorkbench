// node tools/portalpress.js <level.gdlvl> [...] [--around 0.6] [--secs 1.5] [--every 2]   -- what a press AT a portal does
//
// Evgeni 2026-11-30 on HouseAdventure's ball: "in the ball i am somewhat stuck in the middle -- i think it depends what i
// clicked in the portal maybe, if i reverse bit early maybe gameplay jumps out". The route presses where it presses; a
// player presses a little early, late, holds through or lets go. For every mode change the saved route makes, from each
// tick within `around` s of it (every `every` ticks) we play the route up to there and then: a tap, a hold to the end, or
// nothing, for `secs` s past the portal, and compare with the route:
//   MISSED  the player is not in the route's mode `secs` after the portal (went past / over the portal)
//   OFF     alive and 4+ rows away from the route's height for 0.4 s+ in the last part (out of the play: "stuck in the middle")
//   STUCK   MISSED or OFF, and no single tap / release in the next 1.5 s brings the route back to a clear (no way back)
//   DIES    dies within 0.5 s of the portal (tools/transitions.js's grace rule, seen from a press at the portal)
// Each finding names the moment and the input; a level should have none (rules.js "portal press").
// --events-out <dir> writes each finding's inputs as a route file, to play the same press in GD (probe.js play file:<lvl> --events <f>).
//   check(GD, level, events, opts) -> [{ portal, mode, from, at, input, kind, y, routeY }]
if (require.main === module) require("./heavy.js").claim();
"use strict";
const TPS = 240, { ONE } = require("./io.js");

function check(GD, L, events, o = {}) {
  const around = Math.round((o.around || 0.6) * TPS), secs = Math.round((o.secs || 1.5) * TPS), every = o.every || 2;
  const w = GD.makeWorld(L.objects, L.header), base = GD.run(w, events).path, out = [];
  const Y = s => GD.worldXY(s)[1];
  // the route's mode changes (dual / hidden stretches count by their mode too)
  const changes = [];
  for (let i = 1; i < base.length; i++) if (base[i].mode !== base[i - 1].mode && !base[i].dead) changes.push({ i, mode: base[i].mode, from: base[i - 1].mode });
  for (const c of changes) { if (!ONE.inTick(c.i)) continue;
    const seen = new Set(), end = Math.min(base.length - 1, c.i + secs), k0 = Math.max(1, c.i - around);   // k0: the first tick of the run anything below reads
    for (let k = k0; k <= Math.min(base.length - 2, c.i + around); k += every) {
      const pre = events.filter(e => e.tick < k), held = pre.length && pre[pre.length - 1].type === "press";
      for (const input of ["tap", "hold", "none"]) {
        const ev = pre.slice(); if (held) ev.push({ tick: k, type: "release" });
        if (input === "tap") ev.push({ tick: k + 1, type: "press" }, { tick: k + 13, type: "release" });
        if (input === "hold") ev.push({ tick: k + 1, type: "press" });
        // after the window, nothing (a player who keeps tapping is the route's business; this asks where the press leaves you)
        const run = GD.run(w, ev, { from: k0, until: Math.max(end, c.i + 120) + 1 }), p = run.path, P = j => p[j - k0], len = p.length + k0; let kind = null, y = null, ry = null;
        if (run.done) continue;   // it finishes the level from there with no more input: nothing lost
        const d = run.dead ? run.end.tick : -1;
        if (d >= 0 && d < c.i) continue;   // died before the portal: that input fails the obstacle before it, not the portal
        if (d >= 0 && d <= c.i + 120) kind = "DIES";
        else if (d < 0 || d > end) {
          const s = P(Math.min(len - 1, end));
          if (s && s.mode !== c.mode) kind = "MISSED";
          else { let run = 0;
            for (let j = c.i + Math.round(secs / 3); j <= end && j < len; j++) {
              if (P(j).hidden || base[j].hidden) { run = 0; continue; }
              const dy = Math.abs(Y(P(j)) - Y(base[j])); if (dy >= 120) { if (++run >= 0.4 * TPS) { kind = "OFF"; y = Math.round(Y(P(j))); ry = Math.round(Y(base[j])); break; } } else run = 0; } }
        }
        if (!kind || seen.has(kind + input) || (run.partial && GD.run(w, ev, { verdict: true }).done)) continue; seen.add(kind + input);
        // can the player get back? one tap (or a release) somewhere in the next 1.5 s, then the route as it was: if one clears,
        // the press only cost a correction; if none does, the level holds no way back from there (STUCK)
        let back = null;
        if (kind !== "DIES") for (let r = k + 14; r <= c.i + 1.5 * TPS && back == null; r += 6) {
          const rest = events.filter(e => e.tick > r + 13), tail = ev.filter(e => e.tick <= k + 13).slice();
          const downAt = tail.length && tail[tail.length - 1].type === "press";
          const fix = downAt ? [{ tick: r, type: "release" }] : [{ tick: r, type: "press" }, { tick: r + 12, type: "release" }];
          let e2 = tail.concat(fix); const nextPress = rest.length && rest[0].type === "release" ? [{ tick: rest[0].tick - 1, type: "press" }] : [];
          e2 = e2.concat(nextPress, rest);
          if (GD.run(w, e2, { verdict: true }).done) back = +(r / TPS).toFixed(2);
        }
        if (kind !== "DIES" && back == null) kind = "STUCK";
        out.push({ portal: +(c.i / TPS).toFixed(2), mode: c.mode, from: c.from, at: +(k / TPS).toFixed(3), input, kind, y, routeY: ry, back, events: ev });
      }
    }
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => x.endsWith(".gdlvl")), opt = (k, d) => a.includes("--" + k) ? +a[a.indexOf("--" + k) + 1] : d;
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const fs = require("fs"), path = require("path"), { readGdlvl, GD } = require("./io.js"); let bad = 0;
  const outDir = a.includes("--events-out") ? a[a.indexOf("--events-out") + 1] : null;   // each finding's inputs as a route file (probe.js play ... --events <file>)
  for (const f of files) {
    const L = readGdlvl(f), pj = f.replace(/\.gdlvl$/, ".planned.json");
    const R = require("./shiproom.js").routeOf(L, f), ev = R && R.events;   // saved route, beside the level, planned
    if (!ev) { console.log(`${L.name}: no route`); continue; }
    const r = check(GD, L.level, ev, { around: opt("around", 0.6), secs: opt("secs", 1.5), every: opt("every", 2) });
    bad += r.filter(x => x.kind === "STUCK").length;
    console.log(`${L.name}: ${r.length ? r.length + " finding(s)" : "every press at a portal stays in the play"}`);
    if (outDir) { fs.mkdirSync(outDir, { recursive: true }); r.forEach((x, n) => { const g = path.join(outDir, `${path.basename(f, ".gdlvl")}.${n}.${x.kind}.${x.input}.json`);
      fs.writeFileSync(g, JSON.stringify({ level: L.name, finding: Object.assign({}, x, { events: undefined }), events: x.events })); x.file = g; }); }
    for (const x of r) console.log(`   ${x.kind.padEnd(6)} ${x.from}->${x.mode} at ${x.portal} s: ${x.input} from ${x.at} s` + (x.y != null ? ` (y ${x.y}, route ${x.routeY})` : "") + (x.back != null ? `, back with a tap at ${x.back} s` : ""));
  }
  process.exit(bad ? 2 : 0);
}
