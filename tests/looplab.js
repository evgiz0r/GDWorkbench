// node tests/looplab.js -- the loop lab clears its 3 laps on one screen in the sim (tools/looplab.js --check)
const { execFileSync } = require("child_process");
const out = execFileSync(process.execPath, [require("path").join(__dirname, "../tools/looplab.js"), "--check"], { encoding: "utf8", env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }), windowsHide: true });
if (!/LOOP LAB OK/.test(out) || !/3 laps round/.test(out)) { console.log(out); console.log("FAIL"); process.exit(1); }
console.log("looplab: ok");
