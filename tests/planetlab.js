// node tests/planetlab.js -- the planet lab clears its 4 laps in the sim and its round play fits the view (tools/planetlab.js --check)
const { execFileSync } = require("child_process");
const out = execFileSync(process.execPath, [require("path").join(__dirname, "../tools/planetlab.js"), "--check"], { encoding: "utf8", env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }), windowsHide: true });
if (!/PLANET OK/.test(out) || !/4 laps round/.test(out)) { console.log(out); console.log("FAIL"); process.exit(1); }
console.log("planetlab: ok");
