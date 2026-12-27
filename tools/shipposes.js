// tools/shipposes.js -- a DRAWN flyer that turns with his flight, as GD's own ship icon does, whoever flies it and whatever he presses.
//   turning({ K, c, trg, x0, y0, secs, spawn, draw, step, max, lag }) -> { wait }     draw(angle, group) draws the figure at that angle (degrees, up = +)
// Why not a rotate trigger: GD's Follow mode on player 1 came out ~90 degrees off (DEPTH3D.md "Snow Games"), and an advanced follow (3016) turns
// with him but puts every object ON him, so only a figure of concentric bars survives it. So the figure is drawn once per angle and only one
// is switched on, picked by where he IS: a one-object probe (a tiny collision block) rides at his height LAG seconds ago (follow player y
// 1814, measured in GD), a stack of bands (collision blocks 1816) rides on him (lock 901); the band the probe is in = how far he has
// climbed in LAG seconds = his angle. Collision triggers (1815) switch a pose on as the probe enters its band and off as it leaves.
// GD's ship trails its flight by ~67 ms; a chord over 0.13 s trails it by 65. poseAt(path, k, o) = the same rule in plain numbers, for tests.
"use strict";
const LAG = 0.13, STEP = 4, MAX = 56, DEG = Math.PI / 180;
const angles = o => { const s = o.step || STEP, m = o.max || MAX, r = []; for (let a = -m; a <= m; a += s) r.push(a); return r; };
const climb = (a, dx) => dx * Math.tan(a * DEG);
function turning(o) {
  const { K, c, trg, x0, y0, secs, draw, spawn } = o, lag = o.lag || LAG, s = o.step || STEP, dx = (o.v || 311.58) * lag, A = angles(o), hid = { 135: "1" }, id = o.block || 900;
  const lock = g => trg.push(K.trig(901, x0 + 1, { 51: String(g), 28: "0", 29: "0", 10: String(secs), 85: "2", 58: "1", 59: "1", 143: "1", 144: "1" }));
  const probe = c.group(), px = c.group(), bands = c.group(); lock(bands);
  trg.push(K.obj(1816, x0, y0, { s: 0.01, groups: [probe, px], props: { ...hid, 80: String(id), 94: "1" } }), K.trig(1814, x0 + 1, { 51: String(probe), 10: String(secs), 90: "1", 91: lag.toFixed(2), 92: "0", 105: "0" }),
    K.trig(901, x0 + 1, { 51: String(px), 28: "0", 29: "0", 10: String(secs), 85: "2", 58: "1", 143: "1" }));
  A.forEach((a, i) => { const g = c.group(), on = c.group(), off = c.group(), far = 400, lo = i === A.length - 1 ? -far : -climb(a + s / 2, dx), hi = i ? -climb(a - s / 2, dx) : far;   // climbed = his old height is under him
    draw(a, g); if (a !== 0) c.offAtStart(g);
    trg.push(K.obj(1816, x0, y0 + (lo + hi) / 2, { sx: 10 / 30, sy: (hi - lo) / 30, groups: [bands], props: { ...hid, 80: String(id + 1 + i), 94: "1" } }));
    for (const [grp, exit] of [[on, false], [off, true]]) { trg.push(K.trig(1815, x0 + 2, Object.assign({ 80: String(id), 95: String(id + 1 + i), 51: String(grp), 56: "1" }, exit ? { 93: "1" } : {}))); spawn(K.toggle(x0 + 3, g, !exit), grp); } });
  return { lag, angles: A };
}
const poseAt = (path, k, o = {}) => { const lag = o.lag || LAG, s = o.step || STEP, m = o.max || MAX, a = path[Math.max(0, k - Math.round(lag * 240))], b = path[k], t = Math.atan2(b.y - a.y, (o.v || 311.58) * lag) / DEG; return Math.max(-m, Math.min(m, Math.round(t / s) * s)); };
module.exports = { turning, poseAt, angles, LAG, STEP, MAX };
