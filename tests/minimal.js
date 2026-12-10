// node tests/minimal.js -- the minimal one-colour deco (tools/minimal.js, MINIMAL.md) leaves the gameplay as it was, stays inside
// GD's channels / groups, and keeps the object count sane
"use strict";
const path = require("path"), io = require("../tools/io.js"), M = require("../tools/minimal.js");
const GD = io.GD, ROOT = path.join(__dirname, "..");
const L = io.readGdlvl(path.join(ROOT, "levels", "gdlm_110_hellgate_90.gdlvl")).level;
const kind = q => (GD.objInfo(q.id) || {}).kind;
const playKey = q => q.id + "," + q.x + "," + q.y + "," + (q.rot || 0);
const before = L.objects.filter(q => !/decoration|trigger/.test(kind(q) || "decoration")).map(playKey).sort().join(";");
const r = M.style(L, { GD, hue: 200, shapes: "mix", seed: 3, sections: [{ x0: 0, x1: 9000, kind: "groove" }, { x0: 9000, x1: 31000, kind: "drop" }],
  beats: Array.from({ length: 200 }, (_, i) => i * 60 / 145) });
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL " + m); } else console.log("ok   " + m); };
const after = L.objects.filter(q => !/decoration|trigger/.test(kind(q) || "decoration")).map(playKey).sort().join(";");
ok(before === after, "gameplay objects unchanged (hazards only recoloured)");
ok(r.objects.every(q => !/^(solid|hazard|slope|orb|pad|mode|speed|gravity|portal)$/.test(kind(q) || "")), "only deco and triggers added");
const chs = r.objects.map(q => +(q.props || {})[21] || 0).concat(r.objects.filter(q => q.id === 899).map(q => +q.props[23]));
ok(chs.every(c => c < 1000 || c <= 1014), "every colour channel exists in GD (1-999, 1000-1014)");
const gs = r.objects.flatMap(q => String((q.props || {})[57] || "").split(".").filter(Boolean).map(Number)).concat(r.objects.filter(q => q.props && q.props[51]).map(q => +q.props[51]));
ok(gs.every(g => g >= 4001 && g <= 4199), "groups in 4001-4199 (under GD's 9999)");
ok(r.objects.length < 9000, `object budget: ${r.objects.length} new on a 94 s level (flat hazards ~4 a spike, the outline)`);
const hz = L.objects.filter(q => kind(q) === "hazard" && q.props && String(q.props[57] || "").split(".").length && q.props[57]);
const hideG = r.objects.find(q => q.id === 1007 && +q.props[35] === 0);
ok(hz.length > 100 && hideG && hz.every(q => String(q.props[57]).split(".").includes(String(hideG.props[51]))), `minimal hazards: ${hz.length} GD bodies faded out (alpha 0 on one group)`);
ok(r.objects.filter(q => q.id === 693 && [857, 861].includes(+(q.props || {})[21])).length >= hz.length, "each spike drawn again as flat triangles in the hue");
ok(r.objects.filter(q => +(q.props || {})[21] === 860).length > 100, "structures have an outline (channel 860)");
ok(/6_850_/.test(r.header) && /6_857_/.test(r.header), "header defines the style's channels");
console.log(fail ? `${fail} failed` : "all ok"); process.exit(fail ? 1 : 0);
