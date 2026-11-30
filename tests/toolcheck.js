// node tests/toolcheck.js -- tools/toolcheck.js: every outside program has its row filled in, the probes run and say
// node is there, and SETUP.md's "What to install" table names every id (so the doc and the check stay one list).
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const { TOOLS, checkAll } = require("../tools/toolcheck.js");
ok(TOOLS.length >= 10, TOOLS.length + " tools listed");
for (const t of TOOLS) ok(t.id && /^(required|optional)$/.test(t.need) && t.what && t.get && typeof t.check === "function", t.id + ": need, what, get, check");
const rows = checkAll();
ok(rows.find(r => r.id === "node").ok, "node found");
const setup = fs.readFileSync(path.join(ROOT, "SETUP.md"), "utf8"), sec = setup.split("## What to install")[1] || "";
ok(sec.length > 0, "SETUP.md has a \"What to install\" section");
for (const t of TOOLS) ok(sec.includes("`" + t.id + "`"), "SETUP.md names `" + t.id + "`");
const r = cp.spawnSync(process.execPath, [path.join(ROOT, "tools", "toolcheck.js"), "--json"], { encoding: "utf8", windowsHide: true });
let j = null; try { j = JSON.parse(r.stdout); } catch (e) {}
ok(r.status === 0 && Array.isArray(j) && j.length === TOOLS.length, "--json prints one row per tool");
console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
