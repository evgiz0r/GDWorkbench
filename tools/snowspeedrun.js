// node tools/snowspeedrun.js <level.gdlvl> <planned.json> [--secs 2] [--runway 2.5] [--period 2.2] [--amp 40] [--write]
//   -- the Snow Games ship ends in a speed run (Evgeni 2026-12-04: "add x1 x2 x3 x4 in the end for the ship after that last normal
//   gravity (all in the path of flying, no new full transitions like in the gamemodes before), in a path flowy like the 0.5 speed path,
//   but giving more space before the last auto jump"). Presses first: after the last gravity portal the old tail is cut, the ship flies a
//   smooth swell (a hold / let-go controller on a sine, --period s a swell) through SECS seconds at each of 1x 2x 3x 4x, each speed
//   portal ONE small portal on the ship's own path (lib/snow3d.js draws it as a small gate), then a calm RUNWAY of free lane before the
//   level's end (the auto finish jump goes there). The corridor is drawn round that path afterwards: a spike (flag pole in the 3D look)
//   above and below each column, its distance growing with the speed so the faster part has more room. The banks of the lane go on.
//   Out: the level and its planned presses (--write: over the inputs; else *.speedrun.gdlvl beside them).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), { GD, readGdlvl, writeGdlvl } = require("./io.js"), S3 = require("../lib/snow3d.js");
const MG0 = 90, MGS = 15, B = 30, TPS = 240, GRAV = new Set([10, 11]), SPEED_IDS = [201, 202, 203, 1334];
const clone = q => Object.assign({}, q, { props: Object.assign({}, q.props || {}) });

function build(level, events, o = {}) {
  const SECS = o.secs || 2, RUNWAY = o.runway == null ? 2.5 : o.runway, PER = o.period || 2.2;
  const lv = { header: level.header, objects: level.objects.map(clone) };
  const g = lv.objects.filter(q => GRAV.has(q.id)).sort((a, b) => b.x - a.x)[0]; if (!g) throw new Error("no gravity portal");
  const L = S3.lanes(GD, lv, () => null), gc = Math.floor(g.x / B), run = L.runs.find(r => gc >= r.c0 && gc <= r.c1); if (!run) throw new Error("no lane at the gate");
  const cut = (gc + 1) * B, lo = (run.f + 1) * B, hi = run.r * B, mid = (lo + hi) / 2;
  // the bank template: the gate column's solids outside the lane
  const bank = lv.objects.filter(q => Math.floor(q.x / B) === gc && (GD.objInfo(q.id) || {}).kind === "solid" && (q.y < lo || q.y >= hi));
  lv.objects = lv.objects.filter(q => q.x < cut);
  const r0 = GD.run(GD.makeWorld(level.objects, level.header), events);
  const T0 = r0.path.findIndex(q => q.x >= g.x - 40);   // from just before the gravity gate: the 1x portal stands ON it (one gate, Evgeni 2026-12-04: "stack into 1 all those mode+gravity") if (T0 < 0) throw new Error("the route never passes the gate");
  const keep = events.filter(e => e.tick < T0).sort((a, b) => a.tick - b.tick); let held = keep.length ? keep[keep.length - 1].type === "press" : false;
  // presses first: speed by speed, the portal placed on the path where the last one ended, then the runway
  const segs = SPEED_IDS.map(id => ({ id, secs: SECS })).concat([{ id: null, secs: RUNWAY }]);
  let ev = keep.slice(), x = cut + 30, t = T0, A = Math.min(o.amp == null ? 40 : o.amp, (hi - lo) / 2 - 110);
  const endX = () => x + 40 * B;   // the level runs on past what is planned (the banks), so the run never ends early
  const banks = xa => { const out = []; for (let c = Math.floor(cut / B); c * B < xa; c++) for (const q of bank) out.push(Object.assign(clone(q), { x: c * B + 15 })); return out; };
  const portals = [];
  for (let k = 0; k < segs.length; k++) { const sg = segs[k];
    // the world so far: the cut level, the portals placed, banks to well past this segment
    const objs = lv.objects.concat(portals, banks(endX() + 60 * B)), w = GD.makeWorld(objs, lv.header), s = GD.startState(w);
    const evm = new Map(ev.map(e => [e.tick, e.type])); let h = false;
    while (s.tick < t) { const e = evm.get(s.tick); const press = e === "press"; if (press) h = true; if (e === "release") h = false; GD.step(w, s, { press, held: h }); if (s.dead) throw new Error("died before the speed run at " + s.x); }
    if (sg.id) { portals.push({ id: sg.id, x: k === 0 ? g.x : Math.round(s.x + 40), y: Math.round(s.y), rot: 0, flipX: false, flipY: false, props: {} }); continue_seg(); }
    else continue_seg();
    function continue_seg() {
      const w2 = GD.makeWorld(lv.objects.concat(portals, banks(endX() + 80 * B)), lv.header), s2 = GD.startState(w2); let hh = false;
      const evm2 = new Map(ev.map(e => [e.tick, e.type]));
      while (s2.tick < t) { const e = evm2.get(s2.tick); const press = e === "press"; if (press) hh = true; if (e === "release") hh = false; GD.step(w2, s2, { press, held: hh }); }
      const t1 = t + Math.round(sg.secs * TPS), amp = sg.id ? A : A * 0.35, per = sg.id ? PER : PER * 1.5;
      while (s2.tick < t1 && !s2.dead) { const tt = (s2.tick - T0) / TPS, want = mid + amp * Math.sin(2 * Math.PI * tt / per) - (s2.grav < 0 ? 0 : 0);
        const up = s2.grav < 0 ? -1 : 1, err = (want - s2.y) * up;
        let nh = hh; if (err > 6) nh = true; else if (err < -6) nh = false;
        const press = nh && !hh; if (nh !== hh) ev.push({ tick: s2.tick, type: nh ? "press" : "release" }); hh = nh;
        GD.step(w2, s2, { press, held: hh }); }
      if (s2.dead) throw new Error("the planned flight dies at x " + Math.round(s2.x) + " (" + s2.why + ")");
      t = s2.tick; x = s2.x; held = hh; }
  }
  if (held) ev.push({ tick: t, type: "release" });
  // the level: banks to the end of the runway (+ a little), the portals, the corridor round the planned path
  const endCol = Math.ceil((x + 3 * B) / B);
  lv.objects.push(...portals, ...banks(endCol * B));
  const wP = GD.makeWorld(lv.objects, lv.header), rP = GD.run(wP, ev), col = new Map();
  for (const q of rP.path) { if (q.x < cut + 30) continue; const c = Math.floor(q.x / B); const m = col.get(c) || { lo: 1e9, hi: -1e9 }; m.lo = Math.min(m.lo, q.y); m.hi = Math.max(m.hi, q.y); col.set(c, m); }
  const pEnd = portals.length ? portals[portals.length - 1].x + SECS * 0 : x, runwayX = segRunwayStart(rP.path, portals, SECS);
  let spikes = 0;
  for (const [c, m] of col) { const cx = c * B + 15; if (cx > runwayX) continue;   // the runway is free
    if (portals.some(p => Math.abs(p.x - cx) < 45)) continue;   // the gate's own column stays open
    const sp = speedAt(portals, cx), mg = MG0 + MGS * sp;   // the corridor widens with the speed (roomy: the 3D view hides the real hitboxes, Evgeni 2026-12-04 "much more spacy")
    const rb = Math.floor((m.lo - mg) / B), rt = Math.floor((m.hi + mg) / B);
    if (rb * B >= lo) { lv.objects.push({ id: 8, x: cx, y: rb * B + 15, rot: 0, flipX: false, flipY: false, props: {} }); spikes++; }
    if (rt * B < hi) { lv.objects.push({ id: 8, x: cx, y: rt * B + 15, rot: 180, flipX: false, flipY: false, props: {} }); spikes++; } }
  const rF = GD.run(GD.makeWorld(lv.objects, lv.header), ev);
  return { level: lv, events: ev.sort((a, b) => a.tick - b.tick), done: rF.done, dead: rF.dead, why: rF.why, x: rF.path[rF.path.length - 1].x, secs: rF.path.length / TPS, portals, spikes, runwayX };
}
function speedAt(portals, x) { let k = 0; portals.forEach((p, i) => { if (p.x <= x) k = i; }); return k; }
function segRunwayStart(path, portals, secs) { const p = portals[portals.length - 1]; if (!p) return 1e9; const i = path.findIndex(q => q.x >= p.x); return i < 0 ? 1e9 : path[Math.min(path.length - 1, i + Math.round(secs * TPS))].x; }

if (require.main === module) {
  const [, , lvf, plf] = process.argv, a = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
  const rec = readGdlvl(lvf), j = JSON.parse(fs.readFileSync(plf, "utf8")), ev = (j.events || j).slice().sort((p, q) => p.tick - q.tick);
  const R = build(rec.level, ev, { secs: a("--secs", 2), runway: a("--runway", 2.5), period: a("--period", 2.2), amp: a("--amp", 40) });
  console.log("speed portals at x " + R.portals.map(p => p.x + "/" + p.y).join(", ") + "; " + R.spikes + " corridor spikes; runway from x " + Math.round(R.runwayX));
  console.log("clears " + R.done + (R.dead ? " DIES (" + R.why + ") at x " + Math.round(R.x) : "") + ", " + R.secs.toFixed(1) + " s");
  const w = process.argv.includes("--write"), out = w ? lvf : lvf.replace(/\.gdlvl$/, ".speedrun.gdlvl");
  if (R.done) { writeGdlvl(out, rec.rec, R.level); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: R.events })); console.log("-> " + out); }
  else process.exitCode = 1;
}
module.exports = { build };
