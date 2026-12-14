// node tests/bgjudge.js -- the background art kit's quality bar (tools/bgjudge.js): every scene's static half passes
// (objects per block in range, HSV shades, enough layers, a focal piece), and the flags fire on a made-up thin scene.
const assert = require("assert");
const J = require("../tools/bgjudge.js"), B = require("../tools/bgart.js");
const res = J.judge(Object.keys(B.SCENES));
for (const r of res) assert.deepStrictEqual(r.flags, [], `${r.name}: ${r.flags.join(" ")}`);
B.SCENES.__thin = { note: "test", pal: B.SCENES.meadow.pal, layers: [B.SCENES.meadow.layers.find(L => L.row === "clouds")] };
const t = J.judge(["__thin"])[0]; delete B.SCENES.__thin;
assert(t.flags.includes("FEWLAYERS") && t.flags.includes("NOFOCAL"), "thin scene flags: " + t.flags);
const fl = J.floats(); assert.deepStrictEqual(fl, [], "standing pieces with nothing under them: " + JSON.stringify(fl));
const bl = J.blobs(); assert.deepStrictEqual(bl, [], "big plain pieces: " + JSON.stringify(bl));
console.log("bgjudge ok:", res.length, "scenes");
