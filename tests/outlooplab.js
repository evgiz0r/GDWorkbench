// node tests/outlooplab.js -- the outside loop lab clears its 3 laps round the island in the sim (tools/outlooplab.js --check)
const { execFileSync } = require("child_process");
const out = execFileSync(process.execPath, [require("path").join(__dirname, "../tools/outlooplab.js"), "--check"], { encoding: "utf8", env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }), windowsHide: true });
if (!/OUTSIDE LOOP OK/.test(out) || !/3 laps round/.test(out)) { console.log(out); console.log("FAIL"); process.exit(1); }
console.log("outlooplab: ok");
// the corner hops (LOOP.md "Corner hops"): each turn kicks the cube off, the arc clears a saw in every notch with no tap
const hop = execFileSync(process.execPath, [require("path").join(__dirname, "../tools/outlooplab.js"), "--check", "--hop", "2", "--plan", '[["n@0.5"],["n@0.5",0],["n@0.5","s-3@0.5",1.5]]'], { encoding: "utf8", env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }), windowsHide: true });
if (!/OUTSIDE LOOP OK/.test(hop)) { console.log(hop); console.log("FAIL hop"); process.exit(1); }
console.log("outlooplab hops: ok");
