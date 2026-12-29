// node tools/joinroute.js <id> <new route.json> <old route.json> <from tick> <to tick> <out.json> [--step 2] [--shift 6]
//   A new way through a spot, then the old route's presses again: at every tick from..to the old presses (moved by up to --shift ticks) take over from the
//   new route's state, and the one that lives longest is written. The states of the new route are kept, so each try only plays on from there
//   (local/ladder/run17/join.js replayed the level from the start for each: 11 minutes on GRIEF, 2026-12-29).
"use strict";
if (require.main === module) { process.env.GDLM_ENDGD = "1"; main(); }
function join(GD, w, news, olds, from, to, o = {}) {
  const step = o.step || 2, shift = o.shift === undefined ? 6 : o.shift, max = o.max || 1e9, say = o.say || (() => {});
  const S = GD.run(w, news, { asGame: true }).path, heldAt = (e, t) => { let h = false; for (const q of e) { if (q.tick >= t) break; h = q.type === "press"; } return h; };
  const shifts = [0]; for (let d = 1; d <= shift; d++) shifts.push(-d, d);
  let best = null; const sky0 = w.skyY; if (isFinite(sky0) && !/(?:^|,)kA37,1(?:,|;|$)/.test(w.header || "")) w.skyY = 2700;   // as GD.run does for a play
  try { for (let t = from; t <= Math.min(to, S.length - 2); t += step) for (const d of shifts) {
    const hb = heldAt(olds, t - d), post = new Map(); for (const e of olds) if (e.tick + d >= t) post.set(e.tick + d, e.type);
    let held = heldAt(news, t); if (held !== hb && !post.has(t)) post.set(t, hb ? "press" : "release");
    const s = GD.cloneState(S[t]);
    while (!s.dead && !s.done && s.tick < max) { const e = post.get(s.tick); if (e === "press") held = true; if (e === "release") held = false;
      GD.step(w, s, { press: e === "press", held, spNow: process.env.GDLM_SPIDERNOW !== "0" && e === undefined && post.get(s.tick + 1) === "press" }); }
    if (!best || s.tick > best.n || s.done && !s.dead && !best.clears) {
      best = { n: s.tick, t, d, clears: s.done && !s.dead, x: s.x, why: s.why, events: news.filter(e => e.tick < t).concat([...post].sort((a, b) => a[0] - b[0]).map(([tick, type]) => ({ tick, type }))) };
      say(`join ${t} shift ${d} ends ${best.n} x ${s.x.toFixed(0)} ${best.clears ? "CLEARS" : s.why || ""}`); }
    if (best.clears) return best;
  } } finally { w.skyY = sky0; }
  return best;
}
function main() {
  const fs = require("fs"), { GD, readGdlvl } = require("./io.js"), a = process.argv.slice(2), opt = (k, v) => { const i = a.indexOf(k); return i < 0 ? v : +a.splice(i, 2)[1]; };
  const step = opt("--step", 2), shift = opt("--shift", 6), [id, A, B, F, T, out] = a;
  if (!out) { console.log("node tools/joinroute.js <id> <new.json> <old.json> <from> <to> <out.json> [--step 2] [--shift 6]"); process.exit(1); }
  const L = readGdlvl("local/community/" + id + ".gdlvl").level, w = GD.playWorld(GD.makeWorld(L.objects, L.header)), ev = f => JSON.parse(fs.readFileSync(f, "utf8")).events;
  const b = join(GD, w, ev(A), ev(B), +F, +T, { step, shift, say: s => console.log(s) });
  if (!b) { console.log("no join: the new route ends before " + F + "; kept as it is"); fs.writeFileSync(out, JSON.stringify({ id: +id, events: ev(A) })); return; }
  const again = GD.run(w, b.events, { asGame: true, verdict: true });
  console.log(`replayed from the start: ends ${again.end.tick}${again.end.tick === b.n ? "" : "  !! not the same as from the saved state (" + b.n + ")"}`);
  fs.writeFileSync(out, JSON.stringify({ id: +id, events: b.events }));
}
module.exports = { join };
