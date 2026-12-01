// node tests/no_claude_links.js -- no claude.ai links in the repo (Evgeni 2026-12-01: "no claude links in the repo, only github").
// Private pages are named `link:<key>` and resolved from local/private_links.json (tools/privlinks.js).
const cp = require("child_process"), path = require("path");
const r = cp.spawnSync("git", ["grep", "-nE", "claude\\.ai/(artifact|code|project|chat|connect)", "--", ".", ":!tests/no_claude_links.js"],
  { cwd: path.join(__dirname, ".."), encoding: "utf8", windowsHide: true });
const hits = (r.stdout || "").trim();
if (hits) { console.error("claude.ai links in the repo (use `link:<key>`, tools/privlinks.js):\n" + hits); process.exit(1); }
console.log("ok: no claude.ai links");
