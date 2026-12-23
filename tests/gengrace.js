// tests/gengrace.js -- g177: stepball, stepspider and the wave (with its mini / big portals) give every transition its 0.5 s
// of grace on the first try (tools/gengrace.js). Two seeds each at normal; ~2-4 min.
const G = require("../tools/gengrace.js"), SG = require("../tools/sectiongen.js"); require("../tools/stepgen.js");
let bad = 0;
for (const [type, seed, extra] of [["stepball", 1], ["stepball", 3, { speedName: "2x" }], ["stepspider", 2], ["wave", 1], ["wave", 6]]) {
  const r = SG.make(type, Object.assign({ tier: "normal", seed, cols: 64 }, extra || {})), f = G.check(r);
  if (!f || f.length) { bad++; console.error("no grace", type, seed, JSON.stringify(f)); } }
// g199: a wave's last size portal keeps its whole grace room inside the piece, whatever exit the next section asks (Hellgate 1:34
// v25: "big" 4 columns before a low way out, a held wave died in the falling roof with every seed)
for (const [seed, exit] of [[2, 3]]) { const r = SG.make("wave", { tier: "hard", seed, cols: 66, exit }); let c = -1;
  for (const l of r.map) c = Math.max(c, l.lastIndexOf("S")); if (c < 0) continue;
  if (r.map[0].length - 1 - c < SG.waveRoom(1)) { bad++; console.error("the last size portal has no room before the end", seed, exit, c, r.map[0].length); } }
if (bad) process.exit(1);
console.log("gengrace ok");
