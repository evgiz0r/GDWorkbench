// The 3D story level's parts (DEPTH3D.md "The story level"): the kitchen theme keeps its footprint rules, storyfx sceneCut shuts
// the whole screen and swaps scenes in the dark (and its check finds play in the dark), songfit finds a planted change pattern,
// and the GDLM 90 spec is what the builder writes. No solve, a few seconds.
// Usage: node tests/story3d.js
"use strict";
const assert = require("assert"), path = require("path"), fs = require("fs");
const FX = require("../tools/effects.js"), SF = require("../tools/storyfx.js"), TH = require("../tools/depththeme.js"), SFIT = require("../tools/songfit.js");
const VFX = require("../lib/vfx.js").VFX, LOOK = require("../lib/look.js").LOOK, { GD } = require("../tools/io.js");

// 1  the kitchen theme: every hazard inside the 12 x 12 footprint (on the table plane) and under 22 high
{ const pts = []; let chn = 900;
  const env = { stw: null, Sw: (u, v, h) => { pts.push([u, v, h]); return [u, v + h]; }, C: () => chn++,
    poly: (p) => [{ id: 693, p }], prism: (st, base, h, h0) => { for (const [u, v] of base) { pts.push([u, v, h0]); pts.push([u, v, h0 + h]); } return [{ id: 211 }]; } };
  const k = TH.get("kitchen");
  for (let i = 0; i < 9; i++) { pts.length = 0; const objs = k.hazard(env, 100, 50, 0, i, []); assert(objs.length > 2, "hazard drawn");
    for (const [u, v, h] of pts) { assert(h <= 22, `hazard ${i}: ${h.toFixed(1)} high (max 22)`); if (h < 1) assert(Math.abs(u - 100) <= 6.5 && Math.abs(v - 50) <= 9.5, `hazard ${i}: foot at ${u.toFixed(1)},${v.toFixed(1)} off its footprint`); } }
  assert.throws(() => TH.get("nope"), /no theme/); }

// 2  sceneCut: black over everything at the cut, the old group gone and the new one in after it, the player hidden then shown
{ const TPS = 240, path = []; for (let k = 0; k < 12 * TPS; k++) path.push({ x: 311.58 * k / TPS, y: 15 });
  const ctx = FX.context({ path, group0: 3901, ch0: 880 }), gOld = ctx.group(), gNew = ctx.hideAtStart(ctx.group());
  const objs = SF.sceneCut(ctx, { t: 5, out: [gOld], in: [gNew] }).concat(ctx.prelude());
  const ids = objs.map(o => o.id);
  assert(ids.includes(1612) && ids.includes(1613), "hides and shows the player");
  const level = { header: ctx.header(GD.DEFAULT_HEADER), objects: objs }, tl = LOOK.timeline(level, x => x / 311.58), V = VFX.build(level, path, tl);
  const at = t => VFX.stateAt(V, t, LOOK.stateAt(tl, t)), black = objs.findIndex(o => o.id === 211);
  const aBlack = t => Math.min(...V.groups[black].map(g => at(t).alpha[g] ?? 1));
  assert(aBlack(4.5) < 0.05, "no dark before the cut"); assert(aBlack(5.1) > 0.95, "full dark at the cut"); assert(aBlack(6.2) < 0.05, "lifted after");
  assert((at(5.2).alpha[gOld] ?? 1) < 0.05 && (at(5.2).alpha[gNew] ?? 0) > 0.95, "the swap happens in the dark");
  assert((at(4.0).alpha[gNew] ?? 1) < 0.05, "the new scene waits hidden");
  const kindOf = id => GD.OBJ ? (GD.OBJ[id] || {}).kind : (id === 8 ? "hazard" : "deco");
  assert.strictEqual(SF.sceneCutCheck([{ id: 8, x: 311.58 * 5 }], t => 311.58 * t, { t: 5 }, id => (id === 8 ? "hazard" : kindOf(id))).length, 1, "a spike in the dark is flagged");
  assert.strictEqual(SF.sceneCutCheck([{ id: 8, x: 311.58 * 7 }], t => 311.58 * t, { t: 5 }, () => "hazard").length, 0, "a spike after it is fine"); }

// 3  songfit: a song whose drums come in at 30, 42.3, 54.8 fits parts at 10, 22.3, 34.8 with the start at 20
{ const step = 0.1, n = 900, db = []; for (let i = 0; i < n; i++) { const t = i * step, on = [30, 42.3, 54.8].filter(c => t >= c).length % 2;
    db.push([on ? -10 : -40, -12, -60, -15]); }
  const evs = SFIT.changes({ step, names: ["drums", "bass", "vocals", "other"], db }), f = SFIT.fit(evs, [10, 22.3, 34.8], 40, n * step);
  assert(Math.abs(f.off - 20) <= 0.6, `fit start ${f.off} (want 20)`); assert(f.score < 0.6, `fit error ${f.score}`); }

// 4  the builder writes the spec it says (song, three parts, the room, taps only on the tables)
{ require("child_process").execFileSync(process.execPath, [path.join(__dirname, "..", "tools", "story3d.js")], { stdio: "pipe", windowsHide: true });
  const spec = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "specs", "90_story3d.json"), "utf8"));
  assert.strictEqual(spec.song.custom, 550054); assert(spec.tv && spec.room && spec.depth.stations.length === 2, "three parts");
  assert(spec.seedPresses.every(p => p.t < 20.2 || p.t > 60), "seeded taps on the tables and in the game on the monitor only");
  assert(spec.objects.some(o => o[0] === 2902) && spec.objects.some(o => o[0] === "ball portal"), "teleports to the floor, then the ball"); }
console.log("story3d: ok");

// rule 11 (Evgeni 2026-11-30, the sofa sketch): a box nearer the camera than the path, over it on screen, fails; behind it passes
{ const D3 = require("../tools/depth3d.js"), assert = require("assert");
  const base = { t: [2, 6], tL: 1.7, xOfT: t => t * 311.58, tOfX: x => x / 311.58, objects: [{ id: 8, x: 4 * 311.58, y: 15 }], path: [[1.7, 30, 75], [6, 440, 75]] };
  const front = D3.station(Object.assign({ occluders: [{ name: "sofa", u0: 230, u1: 300, v0: 110, v1: 140, h0: 0, h1: 110 }] }, base));
  const back = D3.station(Object.assign({ occluders: [{ name: "sofa", u0: 230, u1: 300, v0: 10, v1: 40, h0: 0, h1: 110 }] }, base));
  assert(D3.check(front).some(n => n.level === "FAIL" && /rule 11: the sofa/.test(n.what)), "a sofa in front of the path is flagged");
  assert(!D3.check(back).some(n => /rule 11/.test(n.what)), "a sofa behind the path is fine");
  console.log("ok rule 11: props never hide the path"); }
