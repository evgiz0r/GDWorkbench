// node tests/outlooplab.js -- the outside loop lab clears its 3 laps round the island in the sim (tools/outlooplab.js --check)
const { execFileSync } = require("child_process");
const out = execFileSync(process.execPath, [require("path").join(__dirname, "../tools/outlooplab.js"), "--check"], { encoding: "utf8", env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }), windowsHide: true });
if (!/OUTSIDE LOOP OK/.test(out) || !/3 laps round/.test(out)) { console.log(out); console.log("FAIL"); process.exit(1); }
console.log("outlooplab: ok");
