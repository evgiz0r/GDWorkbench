// node tests/waveringlab.js -- the wave ring lab flies its 3 laps round the ring in the sim (tools/outlooplab.js --check)
const { execFileSync } = require("child_process");
const out = execFileSync(process.execPath, [require("path").join(__dirname, "../tools/waveringlab.js"), "--check"], { encoding: "utf8", env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }), windowsHide: true });
if (!/WAVE RING OK/.test(out) || !/3 laps;/.test(out)) { console.log(out); console.log("FAIL"); process.exit(1); }
console.log("waveringlab: ok");
