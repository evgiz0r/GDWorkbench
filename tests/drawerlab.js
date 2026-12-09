// node tests/drawerlab.js -- the drawer lab's sim checks (tools/drawerlab.js --check): both helpers' plans clear, no
// crossing, every chunk drawn >= 1 s ahead, a stray tap at the fork never picks Scrawl.
const { spawnSync } = require("child_process"), path = require("path");
const r = spawnSync(process.execPath, [path.join(__dirname, "..", "tools", "drawerlab.js"), "--check"], { encoding: "utf8", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }) });
process.stdout.write(r.stdout || ""); process.stderr.write(r.stderr || "");
if (r.status !== 0) { console.log("FAIL drawerlab"); process.exit(1); }
console.log("ok drawerlab");
