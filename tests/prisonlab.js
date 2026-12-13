// node tests/prisonlab.js -- the prison escape lab (PRISON.md): every random path clears with its own presses, dies with the
// others', random taps / holding / no press die, the safe floor shows 0.55-0.95 s ahead, the 1912 chain reaches every path.
const { execFileSync } = require("child_process"), path = require("path");
execFileSync(process.execPath, [path.join(__dirname, "..", "tools", "prisonlab.js"), "--check"], { stdio: "inherit", windowsHide: true });
console.log("prisonlab ok");
