// node tools/waveringlab.js [--mode wave|ship|ufo] [--check] [--laps 3] [--ri 7] [--ro 12] [--zoom 0.4] [--out f.gdlvl]
//   -> levels/lab/gdlm_wavering_lab.gdlvl (+ .planned.json + .probe.json)
// GDLM wave ring lab: a wave flies laps round a round corridor, the whole ring on one screen (LOOP.md "Wave lap"). Evgeni
// 2026-12-15, after the outside loop's corners: "i want to experiment with how to make more non linear gameplay" -- real movement
// round the circle, not a world turning under a fixed cube. Why the wave: it already moves on the 45 degree diagonals, and GD's
// gravity turns (2900) only come in quarters, so a wave's zigzag reads the same on every side; and it never lands, so no slope
// rule, no corner snap.
//   - the corridor is two circles of spikes, all pointing into it (an outer ring pointing in, an inner ring pointing out), so
//     hazards stand at every angle round the ring; the island inside is deco only, with no hitbox;
//   - the cube runs in on a runway at the corridor's height (spawn group kA36: never on GD's ground) and takes a FREE MODE wave
//     portal (111): no band, as in Dash; the 2900 turns sit on the diagonals (x-crossing, any height), gravity toward the centre,
//     each lap's four in channels of their own (as the loop labs);
//   - the gaps where it comes in (top left) and goes out (top right) close / open by toggles; lap 2 and 3 add saw pinches;
//   - the route is flown by a lane-keeping hand (hold when inside its lane's low edge, let go at its high edge), checked by a replay.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const K = require("./scenekit.js");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const LAPS = +arg("--laps", 3), RI = +arg("--ri", 7), RO = +arg("--ro", 12), ZOOM = +arg("--zoom", 0.4), CHECK = a.includes("--check");
const B = 30, TPS = 240, CX = 22, CY = 22;
const RM = (RI + RO) / 2, MODE = arg("--mode", "wave"), PORTAL = { wave: 660, ship: 13, ufo: 111 }[MODE];
if (!PORTAL) throw new Error("--mode wave|ship|ufo");   // the lane's middle radius (the runway's height above the centre)
const G = { HID: 10, IN: 11, OUT: 12, GIN: 13, GOUT: 14, LAP: 20, AIM: 30, TXT: 40, MACH: 50, SPAWN: 60 };
const o = (id, x, y, p = {}, ex = {}) => ({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: ex.rot || 0, flipX: !!ex.flipX, flipY: !!ex.flipY, props: Object.assign({}, p) });
const grp = (q, ...g) => { q.props[57] = [q.props[57], ...g].filter(Boolean).join("."); return q; };
const deg = r => r * 180 / Math.PI, A = d => d * Math.PI / 180;
const at = (r, ang) => [(CX + r * Math.cos(ang)) * B, (CY + r * Math.sin(ang)) * B];
// a spike standing on the circle r at angle ang, its tip toward the corridor (out = +1 points away from the centre)
function spike(r, ang, out) {
  const ux = Math.cos(ang) * out, uy = Math.sin(ang) * out, [x, y] = at(r + 0.5 * out, ang);
  return o(8, x, y, {}, { rot: +deg(Math.atan2(ux, uy)).toFixed(2) });
}
const SAW = { id: 1707, r: 12 };
// lap 3's extra saws between the axes: in the lane's middle for the wave; the ship / UFO is too big to pass one there in a
// 3-block lane, so theirs sit by the walls, in pairs with the axis saws (a ship cannot cross the lane in 30 degrees)
const MIDSAWS = MODE === "wave" ? [[30, RM], [300, RM], [210, RM], [120, RM]] : [[30, RM - 1.1], [300, RM + 1.1], [210, RM - 1.1], [120, RM + 1.1]];   // each on the side of the axis saw it pairs with
const ENTRY = [118, 150], EXIT = [40, 70];   // degrees: the gaps in the outer ring (top left in, top right out)
const inGap = (d, g) => d >= g[0] && d <= g[1];

function build() {
  const objs = [];
  // the two rings of spikes, about one block apart along each circle
  for (const [r, out] of [[RO, -1], [RI, 1]]) {
    const n = Math.round(2 * Math.PI * r / 1.05);
    for (let k = 0; k < n; k++) {
      const ang = (k + 0.5) / n * Math.PI * 2, d = (deg(ang) + 360) % 360, q = spike(r, ang, out);
      if (out < 0 && inGap(d, ENTRY)) grp(q, G.GIN); else if (out < 0 && inGap(d, EXIT)) grp(q, G.GOUT);
      objs.push(q);
    }
  }
  // the way in: a runway at the lane's height from x 0, a free-mode wave portal at its end, taken away once inside
  const TOPY = CY + RM, PX = CX - Math.sqrt(RO * RO - RM * RM) - 2;
  for (let c = 0; c < Math.floor(PX); c++) objs.push(grp(o(1, c * B + 15, (TOPY - 1) * B + 15), G.HID, G.IN));
  objs.push(grp(o(3802, 15, (TOPY + 0.5) * B), G.SPAWN, G.MACH));
  objs.push(grp(o(PORTAL, (PX + 1.5) * B, (TOPY + 0.2) * B, { 111: "1" }), G.IN));   // past the runway end: the wave must not start on a block (no D tile: dies)
  // the turns on the diagonals (they fire on the travel axis, at any height)
  const D = RM / Math.SQRT2 + 0.2;
  const tp = f => [[CX + D, CY + D], [CX + D, CY - D], [CX - D, CY - D], [CX - D, CY + D]][f];
  // ship / UFO: right after a turn the travel points inward (the new face's start); 583 (169 edit velocity) gives the turn an
  // outward speed so the flier is not pushed into the inner ring before it can climb (VS x the travel speed; outward per turn:
  // TR +, BR -, BL -, TL +, as tools/outlooplab.js)
  const VS = +arg("--vs", MODE === "wave" ? 0 : 0.6), vsOut = [VS, -VS, -VS, VS];
  const turn = (x, y, travel, grav, ch, next, ex, k) => o(2900, x * B, y * B, Object.assign({ 166: String(grav), 167: String(travel), 170: String(ch), 171: "1", 173: String(next), 36: "1" }, VS ? { 169: "1", 583: String(vsOut[k]) } : {}), ex);
  const chans = []; let ch = 0;
  for (let L = 0; L < LAPS; L++) {
    const c1 = 40 + 4 * L + 1, c2 = c1 + 1, c3 = c1 + 2, nx = 40 + 4 * L + 4;
    chans.push([ch, c1, c2, c3]);
    objs.push(turn(...tp(0), 2, 3, ch, c1, { rot: 90 }, 0), turn(...tp(1), 3, 1, c1, c2, { flipX: true }, 1),
      turn(...tp(2), 1, 4, c2, c3, { rot: -90 }, 2), turn(...tp(3), 4, 2, c3, nx, {}, 3));
    ch = nx;
  }
  // a trigger in face f's channel at u blocks along the travel from the face's middle (face 0 top, travel right; clockwise)
  const rotF = (f, x, y) => { for (let k = 0; k < f; k++) [x, y] = [y, -x]; return [x, y]; };
  const chTrig = (id, L, f, props, u = 0) => { const [x, y] = rotF(f, u, RM); const q = K.trig(id, (CX + x) * B, props, (CY + y) * B); q.props[170] = String(chans[L][f]); return q; };
  // lap hazards: saw pinches in the lane, lap 2 on the four axes, lap 3 also on the diagonals' far side
  const LAPSAWS = [[], [[90, RM - 1.1], [0, RM + 1.1], [270, RM - 1.1], [180, RM + 1.1]],
    [[90, RM + 1.1], [0, RM - 1.1], [270, RM + 1.1], [180, RM - 1.1], ...MIDSAWS]];
  LAPSAWS.slice(0, LAPS).forEach((list, k) => { for (const [d, r] of list) { const [x, y] = at(r, A(d)); objs.push(grp(o(SAW.id, x, y), G.LAP + k)); } });
  const cx = CX * B, cy = CY * B;
  objs.push(K.obj(211, cx, cy, { groups: [G.AIM, G.MACH], props: { 135: "1" } }));
  objs.push(K.alpha(3, G.HID, 0, 0), K.alpha(4, G.MACH, 0, 0));
  objs.push(K.trig(1049, 5, { 51: String(G.GIN), 56: "0" }, -45), K.alpha(6, G.GIN, 0, 0));
  for (let k = 1; k < LAPS; k++) objs.push(K.trig(1049, 7 + k, { 51: String(G.LAP + k), 56: "0" }, -45), K.alpha(8 + k, G.LAP + k, 0, 0), K.alpha(9 + k, G.TXT + k + 1, 0, 0));
  objs.push(K.zoom(15, ZOOM, 0), K.trig(1914, 16, { 71: String(G.AIM), 10: "0" }), K.trig(1914, 270, { 71: String(G.AIM), 10: "0" }));
  // inside: the runway goes, the entry gap closes (spikes fade in)
  objs.push(chTrig(1049, 0, 0, { 51: String(G.IN), 56: "0" }, -1), chTrig(1049, 0, 0, { 51: String(G.GIN), 56: "1" }, -1), chTrig(1007, 0, 0, { 51: String(G.GIN), 35: "1", 10: "0.4" }, -1));
  const TOG_U = -3.5;   // on the left side (face 3), past its middle (about 160 deg), after the lap's last saw: lap L+1's saws come in, lap L's go
  for (let L = 0; L < LAPS; L++) {
    if (L + 1 < LAPS) objs.push(chTrig(1049, L, 3, { 51: String(G.LAP + L + 1), 56: "1" }, -TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L + 1), 35: "1", 10: "0.3" }, -TOG_U),
      chTrig(1049, L, 3, { 51: String(G.LAP + L), 56: "0" }, -TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L), 35: "0", 10: "0.3" }, -TOG_U));
    if (L > 0) objs.push(chTrig(1007, L, 0, { 51: String(G.TXT + L), 35: "0", 10: "0.3" }), chTrig(1007, L, 0, { 51: String(G.TXT + L + 1), 35: "1", 10: "0.3" }, 0.5));
    if (L === LAPS - 1) objs.push(chTrig(1049, L, 3, { 51: String(G.GOUT), 56: "0" }, -TOG_U), chTrig(1007, L, 3, { 51: String(G.GOUT), 35: "0", 10: "0.3" }, -TOG_U),
      chTrig(1049, L, 3, { 51: String(G.LAP + L), 56: "0" }, -TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L), 35: "0", 10: "0.3" }, -TOG_U));
  }
  // deco: the island (a dark disc with a lit rim) and two thin lit circles behind the spike rings
  const ring = (r, chn, z, th) => { const n = 96; for (let k = 0; k < n; k++) { const t0 = k / n * 2 * Math.PI, t1 = (k + 1) / n * 2 * Math.PI, [x0, y0] = at(r, t0), [x1, y1] = at(r, t1);
    objs.push(K.obj(211, (x0 + x1) / 2, (y0 + y1) / 2, { ch: chn, z, sx: +(Math.hypot(x1 - x0, y1 - y0) / 30 * 1.15).toFixed(3), sy: th, rot: +(-deg(Math.atan2(y1 - y0, x1 - x0))).toFixed(2) })); } };
  ring(RO + 0.15, 802, 1, 0.15); ring(RI - 0.15, 802, 1, 0.15);
  objs.push(K.obj(1764, cx, cy, { ch: 803, z: -1, s: +(2 * (RI - 0.4) * B / 8).toFixed(3) }));
  for (let k = 0; k < 14; k++) { const t = k * 0.9, r = 5 + k * 4; objs.push(K.obj(1764, cx + r * Math.cos(t), cy + r * Math.sin(t), { ch: 804, z: 0, s: +((3 + k * 0.2) / 8).toFixed(3) })); }
  for (let n = 1; n <= LAPS; n++) objs.push(K.text(cx, cy - 10, `LAP ${n}/${LAPS}`, 0.7, { groups: [G.TXT + n], z: 2 }));
  // the way out: through the top-right gap on the last lap, straight right; the end far past it (a 3600 ends GD ~400 units early)
  objs.push(K.trig(3600, (CX + RO + 34) * B, {}, TOPY * B));
  return { objs };
}

// the hand: keep the wave in a lane round the ring; hold when it is below the lane, let go above it (hysteresis), per tick
const UFO_LOW = +arg("--ufolow", 0.4);
function fly(w, lane) {
  const s = GD.startState(w), ev = []; let held = false, t = 0, pr = null;
  const LEAD = { wave: 0, ship: 0.15, ufo: 0.12 }[MODE];   // seconds ahead the hand looks (the ship / UFO carry speed)
  const max = GD.maxTicksOf(w);
  while (!s.dead && !s.done && t < max) {
    const [x, y] = GD.worldXY(s), r0 = Math.hypot(x / B - CX, y / B - CY), vr = pr === null ? 0 : (r0 - pr) * TPS; pr = r0;
    const r = r0 + vr * LEAD;
    let want = held;
    if (s.mode === MODE) {
      const ang = (deg(Math.atan2(y / B - CY, x / B - CX)) + 360) % 360, [lo, hi] = lane(ang, s);
      // out = "up" in the frame (gravity points to the centre); past the ring: hold the runway's height
      const outside = (r > RO + 0.3 && x / B > CX) || (s.ch && Math.floor((s.ch - 40) / 4) >= LAPS);   // past the ring, or the last lap done: fly out level
      if (outside) { const dy = y / B - (CY + RM) + (MODE === "wave" ? 0 : (s.vy * s.grav) * 60 / B * LEAD); want = dy < -0.3 ? true : dy > 0.3 ? false : held; }
      else if (MODE === "ship") { const m = (lo + hi) / 2; want = r < m - 0.15 ? true : r > m + 0.15 ? false : held; }
      else if (MODE === "ufo") want = !held && r < lo - UFO_LOW;   // a flap only low in the lane: a flap climbs ~1.5 blocks
      else want = r < lo ? true : r > hi ? false : held;   // the UFO flaps: a press, then let go
    }
    const press = want && !held;
    if (want !== held) ev.push({ tick: t, type: want ? "press" : "release" });
    held = want; GD.step(w, s, { press, held }); t++;
  }
  return ev;
}

const { objs } = build();
const header = K.channels(GD.DEFAULT_HEADER.replace(/kA36,\d+/, "kA36," + G.SPAWN), { 1000: { rgb: [16, 20, 40] }, 1001: { rgb: [16, 20, 40] }, 1009: { rgb: [16, 20, 40] }, 1002: { rgb: [16, 20, 40] }, 1013: { rgb: [16, 20, 40] }, 1014: { rgb: [16, 20, 40] }, 802: { rgb: [255, 210, 120], blend: true }, 803: { rgb: [40, 30, 70] }, 804: { rgb: [120, 90, 200], blend: true } });
const LV = { header, objects: objs };
const w = GD.makeWorld(objs, LV.header);
// lap lane: the middle +- 0.55; lap 2 / 3 steer round the saw pinches (the lane leans to the open side near a saw)
function lane(ang, s) {
  const lap = s.ch ? Math.floor((s.ch - 40) / 4) : 0;   // lap L: channels 40+4L (0 for lap 0) .. 43+4L; past the last lap no saws   // lap L: channels 40+4L (0 for lap 0) .. 43+4L
  let mid = RM, half = 0.8;
  const near = [[], [[90, -1], [0, 1], [270, -1], [180, 1]], [[90, 1], [0, -1], [270, 1], [180, -1], ...MIDSAWS.map(([d, r]) => [d, r > RM ? 1 : r < RM ? -1 : 0])]][lap] || [];
  let bd = 99; for (const [d, side] of near) { const dd = Math.abs(((ang - d + 540) % 360) - 180); if (dd < 24 && dd < bd) { bd = dd; half = 0.45; mid = RM - (side || 1) * 1.0 * Math.cos(dd / 24 * Math.PI / 2); } }
  return [mid - half, mid + half];
}
const ev = fly(w, lane), r = GD.run(w, ev), path0 = r.path;
const hds = []; for (const s of path0) { const h = s.hd || 0; if (!hds.length || hds[hds.length - 1] !== h) hds.push(h); }
const laps = hds.filter(h => h === 3).length;
const [ex, ey] = GD.worldXY(r.end), presses = ev.filter(e => e.type === "press").length;
console.log(`${MODE} ring ri ${RI} ro ${RO}, ${LAPS} laps: ${r.dead ? "DIES (" + r.why + ")" : r.done ? "clears" : "runs out"} after ${(path0.length / TPS).toFixed(2)} s at ${ex.toFixed(0)}, ${ey.toFixed(0)} (r ${(Math.hypot(ex / B - CX, ey / B - CY)).toFixed(2)}); ${laps} laps; ${presses} holds; frames ${hds.join("")}`);
const vh = 320 / ZOOM, vw = vh * 16 / 9, cx = CX * B, cy = CY * B;
let off = 0, lastTurn = 0; path0.forEach((s, i) => { if (s.act === "turn") lastTurn = i; });
path0.forEach((s, i) => { const [x, y] = GD.worldXY(s); if (i < lastTurn && (Math.abs(x - cx) > vw / 2 - 15 || Math.abs(y - cy) > vh / 2 - 15)) off++; });
const lowY = Math.min(...path0.map(s => GD.worldXY(s)[1]));
console.log(`  view ${vw.toFixed(0)} x ${vh.toFixed(0)} at zoom ${ZOOM} (ring ${(2 * (RO + 0.5) * B / vh * 100).toFixed(0)}% of its height); ticks off screen: ${off}; lowest y ${lowY.toFixed(0)}`);
const ok = !r.dead && laps === LAPS && off === 0 && lowY > 60;
console.log(ok ? `${MODE.toUpperCase()} RING OK (${laps} laps)` : `!! ${MODE.toUpperCase()} RING NOT OK`);
if (!CHECK) {
  const out = arg("--out", path.join(__dirname, "..", "levels", "lab", "gdlm_" + MODE + "ring_lab.gdlvl")); fs.mkdirSync(path.dirname(out), { recursive: true });
  writeGdlvl(out, GD.newRecord("GDLM " + MODE + "ring lab", "Loop lab: a " + MODE + " round and round a ring. Made by evgiz0r"), LV);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: ev }));
  const shots = []; for (let t = 1; t * TPS < path0.length; t += 2) shots.push(t * TPS);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: "GDLM " + MODE + "ring lab", from: "tools/waveringlab.js planned holds", events: ev, watch: { groups: [], every: 4, shots } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json + .probe.json");
}
process.exitCode = ok ? 0 : 1;
