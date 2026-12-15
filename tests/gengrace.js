// tests/gengrace.js -- g177: stepball, stepspider and the wave (with its mini / big portals) give every transition its 0.5 s
// of grace on the first try (tools/gengrace.js). Two seeds each at normal; ~2-4 min.
const G = require("../tools/gengrace.js"), SG = require("../tools/sectiongen.js"); require("../tools/stepgen.js");
let bad = 0;
for (const [type, seed, extra] of [["stepball", 1], ["stepball", 3, { speedName: "2x" }], ["stepspider", 2], ["wave", 1], ["wave", 6]]) {
  const r = SG.make(type, Object.assign({ tier: "normal", seed, cols: 64 }, extra || {})), f = G.check(r);
  if (!f || f.length) { bad++; console.error("no grace", type, seed, JSON.stringify(f)); } }
if (bad) process.exit(1);
console.log("gengrace ok");
