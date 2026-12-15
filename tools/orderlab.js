// node tools/orderlab.js [--check]          -> levels/lab/gdlm_order_lab.gdlvl + .probe.json (GDLM order lab)
// node tools/orderlab.js --vs <attempt.jsonl> the GD probe log read: the tick each trigger takes effect, per station
//
// In what order does GD apply triggers that fire on the same tick? (Evgeni 2026-12-15 on the planet hop: "i dont like this
// patching" -- GD moved each planet's rotate 2-3 ticks after the camera rotate on the same x, the viewer on the same tick; the
// order is to be measured once and modelled, not nudged per level.) Hands-off cube on the ground, no hazards; stations:
//   A  x-fired, at one x: camera rotate 2015 (to 30 deg), rotate 1346 (a marker round a centre, -30 deg), move 901 (+90 x),
//      lock to player x 901 key 58, alpha 1007 (to 0), all 1 s, linear; object order: camera rotate FIRST
//   B  the same five, spawn-triggered (key 62) by one spawn 1268 at one x (camera rotate back to 0)
//   C  the same as A but the camera rotate LAST in the object list (does file order matter?), camera to 60 deg
//   E  a camera rotate alone (to 30 deg)   F  a rotate 1346 alone (marker round its centre)
//   D  (last: its static camera keeps the view) x-fired: a static camera 1914 to an aim, a zoom 1913 to 0.6 and a move, 1 s each (when does the view start to pan?)
// The probe watches every group every tick (watch.every 1). LABS.md "Trigger order lab".
//   In GD: node tools/probe.js play file:levels/lab/gdlm_order_lab.gdlvl --events levels/lab/gdlm_order_lab.probe.json --launch
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const K = require("./scenekit.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_order_lab.gdlvl"), NAME = "GDLM order lab";
const ST = { A: 600, B: 1800, C: 3000, E: 4200, F: 5400, D: 6600 }, END = 8000, CY = 400;
// groups: per station s (A 10.., B 20.., C 30.., D 40..): +1 rotate marker, +2 its centre, +3 move, +4 lock, +5 alpha; B's spawn group 29
const G = { A: 10, B: 20, C: 30, D: 40, E: 50, F: 60, SPAWN: 29, AIM: 48 };

function stationObjs(s, x, o) {
  const g = G[s], spawn = !!o.spawn, tx = spawn ? x + 300 : x;
  const sp = spawn ? { 62: "1", 57: String(G.SPAWN) } : {};
  const T = (id, props) => { const t = K.trig(id, tx, props); Object.assign(t.props, sp); return t; };
  const objs = [
    K.obj(211, x, CY, { groups: [g + 2], ch: 1 }),                 // centre
    K.obj(211, x, CY + 90, { groups: [g + 1], ch: 1 }),            // marker, 90 above the centre
    K.obj(211, x + 60, CY + 180, { groups: [g + 3], ch: 1 }),      // moved block
    K.obj(211, x + 120, CY + 180, { groups: [g + 4], ch: 1 }),     // locked block
    K.obj(211, x + 180, CY + 180, { groups: [g + 5], ch: 1 }),     // faded block
  ];
  const cam = T(2015, { 68: String(o.cam), 10: "1", 30: "0" });
  const rest = [
    T(1346, { 51: String(g + 1), 68: "-30", 69: "0", 10: "1", 30: "0", 71: String(g + 2) }),
    T(901, { 51: String(g + 3), 28: "90", 29: "0", 10: "1", 30: "0" }),
    T(901, { 51: String(g + 4), 28: "0", 29: "0", 10: "1", 58: "1", 143: "1" }),
    T(1007, { 51: String(g + 5), 35: "0", 10: "1" }),
  ];
  const trigs = o.camLast ? rest.concat(cam) : [cam].concat(rest);
  if (spawn) objs.push(K.trig(1268, x, { 51: String(G.SPAWN), 63: "0" }));
  return objs.concat(trigs);
}

function build() {
  let objs = [];
  objs = objs.concat(stationObjs("A", ST.A, { cam: 30 }));
  objs = objs.concat(stationObjs("B", ST.B, { cam: 0, spawn: true }));
  objs = objs.concat(stationObjs("C", ST.C, { cam: 60, camLast: true }));
  objs.push(K.trig(2015, ST.E, { 68: "30", 10: "1", 30: "0" }));
  objs.push(K.obj(211, ST.F, CY, { groups: [G.F + 2], ch: 1 }), K.obj(211, ST.F, CY + 90, { groups: [G.F + 1], ch: 1 }),
    K.trig(1346, ST.F, { 51: String(G.F + 1), 68: "-30", 69: "0", 10: "1", 30: "0", 71: String(G.F + 2) }));
  // D: a static camera, a zoom and a move on one x
  const x = ST.D, g = G.D;
  objs.push(K.obj(211, x + 600, CY, { groups: [G.AIM], ch: 1 }), K.obj(211, x + 60, CY + 180, { groups: [g + 3], ch: 1 }));
  objs.push(K.trig(1914, x, { 71: String(G.AIM), 10: "1", 30: "0" }), K.zoom(x, 0.6, 1), K.trig(901, x, { 51: String(g + 3), 28: "90", 29: "0", 10: "1", 30: "0" }));
  objs.push(K.trig(2015, ST.C + 1100, { 68: "0", 10: "0", 30: "0" }), K.trig(2015, ST.E + 1100, { 68: "0", 10: "0", 30: "0" }));   // view upright again
  objs.push(K.obj(1, END, -300));                                          // the level's end
  const level = { header: GD.DEFAULT_HEADER, objects: objs };
  writeGdlvl(OUT, GD.newRecord(NAME, "Trigger order lab. Made by evgiz0r"), level);
  const groups = [];
  for (const s of ["A", "B", "C"]) for (let k = 1; k <= 5; k++) groups.push(G[s] + k);
  groups.push(G.F + 1, G.F + 2, G.D + 3, G.AIM);
  const V = 311.58, shots = Object.values(ST).map(x0 => Math.round((x0 + 156) / V * 240));
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/orderlab.js", events: [], stations: ST,
    watch: { groups, every: 1, shots } }, null, 1));
  return level;
}

// --vs: per station, the first tick each watched thing changes after the station fires, against the camera's
function vs(file) {
  const PC = require("./probecam.js"), L = PC.load(file), ob = L.objs, T = L.ticks;
  const tickOfX = x => { const t = T.find(t => t.p[8] >= x); return t ? t.n : null; };
  const out = {};
  for (const [s, x0] of Object.entries(ST)) {
    const fire = tickOfX(x0), base = ob.find(r => r.n >= fire - 2), first = {}, steps = {};
    const g = G[s];
    const what = s === "D" ? { move: g + 3, aim: G.AIM } : s === "E" ? {} : s === "F" ? { rotate: g + 1, centre: g + 2 } : { rotate: g + 1, centre: g + 2, move: g + 3, lock: g + 4, alpha: g + 5 };
    for (const r of ob) {
      if (r.n < fire - 2 || r.n > fire + 60) continue;
      if (!steps[r.n - fire]) steps[r.n - fire] = {};
      for (const [k, gg] of Object.entries(what)) { const b = r.o.find(m => m[0] === gg); if (b) steps[r.n - fire][k] = [+b[5].toFixed(3), +b[6].toFixed(3), +b[9].toFixed(3)]; }
      steps[r.n - fire].cam = r.cam;
      const c0 = base.cam;
      if (first.camAngle == null && Math.abs(r.cam[3] - c0[3]) > 1e-3) first.camAngle = r.n - fire;
      if (first.camXoff == null && Math.abs((r.cam[0] - c0[0]) - (T.find(t => t.n === r.n).p[8] - T.find(t => t.n === base.n).p[8])) > 0.05) first.camXoff = r.n - fire;
      if (first.zoom == null && Math.abs(r.cam[2] - c0[2]) > 1e-4) first.zoom = r.n - fire;
      for (const [k, gg] of Object.entries(what)) {
        const a = base.o.find(m => m[0] === gg), b = r.o.find(m => m[0] === gg);
        if (!a || !b || first[k] != null) continue;
        // m = [g, id, uid, startX, startY, m_positionX, m_positionY, drawnX, drawnY, rotation, scaleX, scaleY, opacity, visible, disabled]
        if (Math.abs(b[5] - a[5]) > 0.01 || Math.abs(b[6] - a[6]) > 0.01 || Math.abs(b[9] - a[9]) > 0.01 || b[12] !== a[12]) first[k] = r.n - fire;
      }
    }
    out[s] = { x: x0, fireTick: fire, playerX: +T.find(t => t.n === fire).p[8].toFixed(3), firstChangeAfter: first, steps };
  }
  return out;
}

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "--vs") {
    const r = vs(a[1]);
    for (const [s, v] of Object.entries(r)) console.log(`station ${s} (x ${v.x}, player centre there at tick ${v.fireTick}): ticks after ->`, JSON.stringify(v.firstChangeAfter));
    if (a.includes("--json")) fs.writeFileSync(a[a.indexOf("--json") + 1], JSON.stringify(r, null, 1) + "\n");
  } else {
    build(); console.log(`wrote ${path.relative(ROOT, OUT)} + .probe.json`);
    if (a.includes("--check")) {
      const L = require("./io.js").readGdlvl(OUT), w = GD.makeWorld(L.level.objects, L.level.header), r = GD.run(w, []);
      console.log(`sim: hands-off run ${r.dead ? "DIES" : "clears"}, ${(r.path.length / 240).toFixed(1)} s`);
    }
  }
}
module.exports = { build, vs };
