// tools/flyturn.js -- a DRAWN flyer that turns smoothly with his flight, whoever flies it and whatever he presses, and followers that turn
// where he turned.   turning({ K, c, trg, x0, y0, secs, spawn, v, riders: [{ g, hub, wait, every }] })   g = the drawing's group, hub = the one-object
// group it turns about (a member of g), wait = seconds after him (0 = himself: the drawing rides on him; a deer: how far behind it runs)
// How: a one-object probe rides at his height LAG seconds ago (follow player y 1814), so how far he has climbed since = his angle. Boxes
// (collision blocks 1816) locked on him begin at the climb of every STEP degrees, one nested in the next, up and down apart: the probe going
// into a box turns every rider by STEP, coming out turns it back (collision triggers 1815 -> a rotate over EASE seconds). What is turned is
// always the number of boxes the probe is in, so it cannot drift, and the overlapping rotates run into one even turn.
// Why not less: GD's Follow mode on player 1 came out ~90 degrees off and an advanced follow (3016) puts every object ON him (DEPTH3D.md "Snow
// Games"); drawings switched per angle (this file's first version, a day long) jump by whole steps: "way too glitchy" (Evgeni 2026-12-27).
// LAG about one tap and its release long, so single taps do not shake him, only the bends he flies turn him (0.2 s: 5.4 turns back a second, 0.36 s with EASE
// 0.3: 0.95 = the bends alone); the price is that he turns about 0.3 s after the climb changes.
// every = turn him only at every n-th box, by n steps at once (the deer: 2 degrees at a time, Santa 1).
//   smooth({ K, c, trg, x0, y0, secs, g, put }) = the drawing's HEIGHT without the bob of each tap: g follows the mean of his heights over the last
// SPREAD seconds (one helper a delay on 1814, each followed by its share, 1347). Evgeni 2026-12-27: "way too jumpy ... the player itself, I want
// it to be a bit smoother". Drawn and real part by ~3 units in a bend, 9 at most in the planned flight: keep SPREAD short, the hitbox is the real one.
//   angleAt(path, k, o) = the angle he should show at tick k, in plain numbers (tests)
"use strict";
const LAG = 0.36, STEP = 1, MAX = 34, GAIN = 1, EASE = 0.3, SPREAD = [0, 0.04, 0.08, 0.12, 0.16], DEG = Math.PI / 180;
const steps = o => { const s = o.step || STEP, r = []; for (let a = s; a <= (o.max || MAX) + 1e-9; a += s) r.push(a); return r; };
const climb = (a, o) => (o.v || 311.58) * (o.lag || LAG) * Math.tan((a - (o.step || STEP) / 2) / (o.gain || GAIN) * DEG);   // the climb where the turn to `a` begins
function turning(o) {
  const { K, c, trg, x0, y0, secs, spawn, riders } = o, lag = o.lag || LAG, s = o.step || STEP, id = o.block || 900, hid = { 135: "1" }, TALL = 500;
  const lock = (g, y) => trg.push(K.trig(901, x0 + 1, Object.assign({ 51: String(g), 28: "0", 29: "0", 10: String(secs), 85: "2", 58: "1", 143: "1" }, y ? { 59: "1", 144: "1" } : {})));
  const probe = c.group(), boxes = c.group(); lock(probe); lock(boxes, true);
  trg.push(K.obj(1816, x0, y0, { s: 0.01, groups: [probe], props: { ...hid, 80: String(id), 94: "1" } }), K.trig(1814, x0 + 1, { 51: String(probe), 10: String(secs), 90: "1", 91: lag.toFixed(2), 92: "0", 105: "0" }));
  let n = id; for (const up of [1, -1]) for (const a of steps(o)) { const h = climb(a, o), b = ++n;   // climbed = his old height lies under him
    trg.push(K.obj(1816, x0, y0 - up * (h + TALL / 2), { sx: 10 / 30, sy: TALL / 30, groups: [boxes], props: { ...hid, 80: String(b), 94: "1" } }));
    for (const inn of [1, -1]) { const e = c.group(); trg.push(K.trig(1815, x0 + 2, Object.assign({ 80: String(id), 95: String(b), 51: String(e), 56: "1" }, inn < 0 ? { 93: "1" } : {})));
      for (const r of riders) { const m = r.every || 1; if ((b - id - (up < 0 ? steps(o).length : 0)) % m) continue; let on = e; if (r.wait) { on = c.group(); spawn(K.trig(1268, x0 + 20, { 51: String(on), 63: r.wait.toFixed(3) }), e); } spawn(K.rotate(x0 + 20, r.g, -up * inn * s * m, o.ease || EASE, { centre: r.hub }), on); } } }
}
function smooth({ K, c, trg, x0, y0, secs, g, put }) {
  for (const d of SPREAD) { const h = c.group(); put(h); trg.push(K.trig(901, x0 + 1, { 51: String(h), 28: "0", 29: "0", 10: String(secs), 85: "2", 58: "1", 143: "1" }), K.trig(1814, x0 + 1, { 51: String(h), 10: String(secs), 90: "1", 91: d.toFixed(2), 92: "0", 105: "0" }),
    K.trig(1347, x0 + 1.5, { 51: String(g), 71: String(h), 72: "0", 73: String(1 / SPREAD.length), 10: String(secs) })); }
}
const heightAt = (path, k) => SPREAD.reduce((a, d) => a + path[Math.max(0, k - Math.round(d * 240))].y, 0) / SPREAD.length;
const angleAt = (path, k, o = {}) => { const lag = o.lag || LAG, m = o.max || MAX, a = path[Math.max(0, k - Math.round(lag * 240))], b = path[Math.max(0, k)], t = (o.gain || GAIN) * Math.atan2(b.y - a.y, (o.v || 311.58) * lag) / DEG; return Math.max(-m, Math.min(m, t)); };
module.exports = { turning, smooth, heightAt, angleAt, LAG, STEP, MAX, GAIN, EASE, SPREAD };
