// node tools/tapcentre.js <n ...> [--fix] [--under 3]   -- main-level clicks that die when the whole click comes a tick or two early or late
//   Hexagon Force's new route died in real GD (2026-12-27) on a mini UFO flap that lived on 2 ticks only; the other checks (tools/roomy.js,
//   lib/roomyline.js roomOf) move the press alone, so a tap let go on the very tick of its landing looked roomy. Here press and release
//   move together, as a finger does. A click with under `--under` ticks on a side is listed, exit 1; --fix moves it to the middle of its room, or holds it a bit longer or shorter
//   (local/official_NN.json; then node tools/mains.js export), kept only while the level clears, in both spider timings.
//   Module: rooms(GD, w, events, {under}) -> [{i, tick, mode, early, late}], centre(GD, w, events, {under}) -> {events, moved}
//   ~10-60 s a level. Test: node tests/roomyline.js
"use strict";
const LIVE = 300, CAP = 12;

const shifted = (ev, i, d) => { const v = ev.map(e => ({ ...e })); v[i].tick += d; if (v[i + 1]) v[i + 1].tick += d;
  return (i ? v[i].tick <= v[i - 1].tick : v[i].tick < 0) || (v[i + 2] && v[i + 1].tick >= v[i + 2].tick) ? null : v; };
function roomAt(GD, w, ev, i, len) {
  const until = Math.min(len, ev[i].tick + LIVE), lives = d => { const v = shifted(ev, i, d); return !!v && GD.run(w, v, { until }).path.length >= until - 1; };
  const side = s => { let d = 0; while (d < CAP && lives(s * (d + 1))) d++; return d; };
  return { early: side(-1), late: side(1) };
}
// the longest run of shifts that live, for a click that may die where it stands: as early / late seen from its place (either may be under 0)
function spread(GD, w, ev, i, len) {
  const until = Math.min(len, ev[i].tick + LIVE); let best = null, a = null;
  for (let d = -CAP; d <= CAP + 1; d++) {
    const v = d <= CAP && shifted(ev, i, d), ok = !!v && GD.run(w, v, { until }).path.length >= until - 1;
    if (ok) { if (a === null) a = d; } else if (a !== null) { if (!best || d - 1 - a > best.late + best.early) best = { early: -a, late: d - 1 }; a = null; }
  }
  return best;
}
function rooms(GD, w, ev, o = {}) {
  const p = GD.run(w, ev).path, out = [];
  ev.forEach((e, i) => { if (e.type !== "press") return; const r = roomAt(GD, w, ev, i, p.length); if (Math.min(r.early, r.late) < (o.under || 3)) out.push({ i, tick: e.tick, mode: p[e.tick].mode, ...r }); });
  return out;
}
function centre(GD, w, events, o = {}) {
  let ev = events, moved = 0; const under = o.under || 3;
  const clears = v => { const r = GD.run(w, v); return r.done && !GD.skipCheck(w, r.path, v) && GD.run(w, v, { asGame: true }).done; };
  // a click moved puts the next ones a hair elsewhere: how many of them have no room may only go down
  const few = (v, i) => { const len = GD.run(w, v).path.length; let n = 0; for (let k = Math.max(0, i - 4); k < Math.min(v.length, i + 24); k++) if (v[k].type === "press" && Math.min(...Object.values(roomAt(GD, w, v, k, len))) < under) n++; return n; };
  for (const { i } of rooms(GD, w, ev, o)) {
    const len = GD.run(w, ev).path.length, at = (v, k) => v[k] && v[k].type === "press" ? Math.min(...Object.values(roomAt(GD, w, v, k, len))) : CAP;
    // the clicks beside it must not pay for it: the least room of the three goes up
    const least = v => Math.min(at(v, i - 2), at(v, i), at(v, i + 2)), was = at(ev, i), wasLeast = least(ev), r = roomAt(GD, w, ev, i, len);
    // the middle of its room as it is; else the click held a little longer or shorter, at the best spot for that length
    const tries = [0, 4, 8, 14, 20, -4, -8].flatMap(l => {
      const v = ev.map(e => ({ ...e })); if (l) { if (!v[i + 1]) return []; v[i + 1].tick += l; if (v[i + 1].tick <= v[i].tick + 1 || (v[i + 2] && v[i + 1].tick >= v[i + 2].tick)) return []; }
      const q = l ? spread(GD, w, v, i, len) : r; return q ? [{ v, l, d: Math.trunc((q.late - q.early) / 2), room: (q.late + q.early) / 2 }] : [];
    });
    tries.sort((x, y) => (y.room >= under) - (x.room >= under) || (y.room >= under ? Math.abs(x.l) - Math.abs(y.l) : y.room - x.room));
    search: for (const t of tries) for (let d = t.d; ; d -= Math.sign(d)) {
      const v = d ? shifted(t.v, i, d) : t.v;
      if (v && (d || t.l) && at(v, i) > was && least(v) >= Math.min(wasLeast, under) && clears(v) && few(v, i) < few(ev, i)) { ev = v; moved++; break search; }
      if (!d) break;
    }
  }
  return { events: ev, moved };
}
module.exports = { rooms, centre };

if (require.main === module) {
  require("./heavy.js").claim();
  const fs = require("fs"), path = require("path"), { GD } = require("./io.js"); Object.assign(GD, require("../lib/natural.js"));
  const a = process.argv.slice(2), u = a.indexOf("--under"), under = u >= 0 ? +a[u + 1] : 3, T = require("./tight.js"); let bad = 0;
  const say = l => l.map(x => `${(x.tick / 240).toFixed(2)} s ${x.mode} -${x.early} +${x.late}`).join(", ");
  for (const n of a.filter((x, i) => /^\d+$/.test(x) && (u < 0 || i !== u + 1))) {
    const file = path.join(__dirname, "..", "local", `official_${n.padStart(2, "0")}.json`), doc = JSON.parse(fs.readFileSync(file, "utf8"));
    const L = GD.parseLevel(doc.level), w = GD.playWorld(GD.makeWorld(L.objects, L.header)), was = rooms(GD, w, doc.solution.events, { under });
    if (!a.includes("--fix")) { console.log(`main ${n}: ${was.length} with no room  ${say(was)}`); bad += was.length; continue; }
    const q = centre(GD, w, doc.solution.events, { under }), left = rooms(GD, w, q.events, { under }); bad += left.length;
    console.log(`main ${n}: ${was.length} with no room, ${q.moved} moved, ${left.length} left  ${say(left)}`);
    if (!q.moved) continue;
    const baits = T.decoysOf(doc.solution), own = T.ownOf(doc.solution); doc.solution.events = q.events;
    const key = T.routeKey(q.events); doc.solution.decoyOrbs = { key, orbs: baits }; doc.solution.ownTight = { key, blocks: own };
    fs.writeFileSync(file, JSON.stringify(doc));
  }
  process.exit(bad ? 1 : 0);
}
