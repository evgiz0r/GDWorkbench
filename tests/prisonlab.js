// node tests/prisonlab.js -- the prison escape lab (PRISON.md v2): every random path of every section clears with its own inputs, dies with
// others', random input / holding / no press die, section 1 lights >= 0.6 s ahead, every roll reaches every path.
const { execFileSync } = require("child_process"), path = require("path");
execFileSync(process.execPath, [path.join(__dirname, "..", "tools", "prisonlab.js"), "--check"], { stdio: "inherit", windowsHide: true });
console.log("prisonlab ok");
