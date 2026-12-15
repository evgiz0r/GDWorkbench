// node tests/planetlab.js -- the planet lab clears its 4 laps in the sim and its round play fits the view (tools/planetlab.js --check),
// and the hop lab (--hop: a dash from planet A to planet B) clears its 5 laps with three dashes (4 planets),
// and the rainbow lab (--rainbow: 7 planets red .. violet, two reverse cloud laps, six dashes through cloud tunnels, and an entrance dash: 7)
const { execFileSync } = require("child_process");
const run = (...x) => execFileSync(process.execPath, [require("path").join(__dirname, "../tools/planetlab.js"), "--check", ...x], { encoding: "utf8", env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }), windowsHide: true });
const one = run(), hop = run("--hop"), rb = run("--rainbow");
if (!/PLANET OK \(4 laps round\)/.test(one)) { console.log(one); console.log("FAIL"); process.exit(1); }
if (!/PLANET OK \(4 laps round\)/.test(hop) || !/3 dash/.test(hop)) { console.log(hop); console.log("FAIL hop"); process.exit(1); }
if (!/PLANET OK \(7 laps round\)/.test(rb) || !/7 dash/.test(rb)) { console.log(rb); console.log("FAIL rainbow"); process.exit(1); }
console.log("planetlab: ok");
