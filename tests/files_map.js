// The map of the project is FILES.md; CLAUDE.md keeps the rules and a pointer to it. Usage: node tests/files_map.js
// Fails when entries creep back into CLAUDE.md's Files section (a merge of an older branch does that: move them to FILES.md),
// when CLAUDE.md passes its size limit (knowledge/upkeep.json), or when its Files section names a file that is gone.
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const rules = read("CLAUDE.md"), map = read("FILES.md");
const sec = (rules.split(/^## Files.*$/m)[1] || "").split(/^## /m)[0];
assert(/\(FILES\.md\)/.test(sec), "CLAUDE.md's Files section must point to FILES.md");
assert(sec.length < 9000, `CLAUDE.md's Files section is ${sec.length} characters: entries belong in FILES.md`);
const limit = JSON.stringify(JSON.parse(read("knowledge/upkeep.json"))).match(/"CLAUDE\.md, KB":\{[^}]*?:(\d+)/);
assert(limit && rules.length / 1024 < +limit[1], `CLAUDE.md is ${(rules.length / 1024).toFixed(0)} KB, over its limit`);
for (const f of new Set(sec.match(/\b(?:knowledge|tools|tests|lib|board|comments|showcase)\/[\w/]+\.(?:js|md|json|jsonl)\b|\b[A-Z][A-Z0-9_]+\.md\b/g)))
  assert(fs.existsSync(path.join(ROOT, f)), `CLAUDE.md's Files section names ${f}, which does not exist`);
assert(map.split("\n").filter(l => l.startsWith("- ")).length > 300, "FILES.md lost entries");
assert(!/^<{7}|^>{7}/m.test(rules + map), "merge marks left");
console.log("ok: CLAUDE.md", (rules.length / 1024).toFixed(0), "KB, FILES.md", (map.length / 1024).toFixed(0), "KB");
