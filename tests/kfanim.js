// node tests/kfanim.js -- keyframe animation 3033 over keyframe objects 3032 (lib/physics.js kfOffset; PHYSICS.md "Triggers
//   modelled from the 2.2081 decompile", run 11): a group walks the keys' path relative to the first, 1 key's 10 s a
//   segment, linear or (curve 378) a natural cubic spline; GDLM_KFANIM=0 = left out.
"use strict";
const assert = require("assert");
const { GD } = require("../tools/io.js");
function track(curve, extra) {
  const k = (x, y, i) => `1,3032,2,${x},3,${y},57,20,374,${i},10,1${curve ? ",378,1" : ""};`;
  const str = "kA4,0;1,1764,2,600,3,450,57,5;" + k(900, 300, 0) + k(1020, 360, 1) + k(1140, 300, 2) +
    `1,3033,2,30,3,300,51,5,76,20,520,1,521,1,545,1${extra || ""};1,1,2,4000,3,-15;`;
  const lv = GD.parseLevel(str), w = GD.makeWorld(lv.objects, lv.header), r = GD.run(w, []);
  return r.path.slice(0, 900).map(s => { const q = GD.posedObjects(w, s).find(q => q.o.id === 1764), o = q ? q.o : { x: 600, y: 450 }; return { t: s.tick, x: o.x, y: o.y }; });
}
const P = track(false), f = P.findIndex((q, i) => i > 0 && q.x !== P[i - 1].x);
assert(f > 0, "it moves");
const at = dt => P[f - 1 + dt];
assert(Math.abs(at(120).x - 660) < 1.5 && Math.abs(at(120).y - 480) < 1, "linear: half way along the first segment at 0.5 s");
assert(Math.abs(at(240).x - 720) < 1.5 && Math.abs(at(240).y - 510) < 1, "linear: on the middle key at 1 s");
assert(Math.abs(at(600).x - 840) < 0.01 && Math.abs(at(600).y - 450) < 0.01, "linear: parked on the last key");
const S = track(true), g = S.findIndex((q, i) => i > 0 && q.x !== S[i - 1].x), sat = dt => S[g - 1 + dt];
assert(Math.abs(sat(240).y - 510) < 1, "curve: through the middle key at 1 s");
assert(sat(120).y > 480 + 3, "curve: above the straight line half way (a smooth arc)");
assert(Math.abs(sat(120).x - 660) < 1.5, "curve: x even (keys equally spaced)");
process.env.GDLM_KFANIM = "0";
{ const Q = track(false); assert(!Q.some((q, i) => i > 0 && q.x !== Q[i - 1].x), "GDLM_KFANIM=0 leaves it out"); }
delete process.env.GDLM_KFANIM;
console.log("kfanim: ok");
