// node tools/privlinks.js [key]   -- Evgeni's private page links (claude.ai), kept OUT of git
// (Evgeni 2026-12-01: "no claude links in the repo, only github"). They live in local/private_links.json (copy:
// the project files' links/private_links.json). Docs name a page as `link:<key>`; data files hold "link:<key>"
// strings, which resolve() turns into the URL when a page's data is built (release_data.js). LINKS.md.
// Test: node tests/no_claude_links.js.
const fs = require("fs"), path = require("path");
const FILE = path.join(__dirname, "..", "local", "private_links.json");
function all() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { return {}; } }
function get(key) { return all()[key] || null; }
// every "link:<key>" string inside a value -> its URL (left as is when the key is unknown here)
function resolve(v, L = all()) {
  if (typeof v === "string") { const m = /^link:([\w-]+)(#.*)?$/.exec(v); return m && L[m[1]] ? L[m[1]] + (m[2] || "") : v; }
  if (Array.isArray(v)) return v.map(x => resolve(x, L));
  if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) o[k] = resolve(v[k], L); return o; }
  return v;
}
module.exports = { all, get, resolve, FILE };
if (require.main === module) {
  const k = process.argv[2], L = all();
  if (!Object.keys(L).length) { console.log(`no ${FILE}: copy links/private_links.json from the project files`); process.exit(1); }
  if (k) { if (!L[k]) { console.error("no link " + k); process.exit(1); } console.log(L[k]); }
  else for (const [n, u] of Object.entries(L)) if (!n.startsWith("_")) console.log(n.padEnd(14) + u);
}
