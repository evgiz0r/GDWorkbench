// node tests/release_page.js -- the release progress page (RELEASE.md): its data builds from knowledge/release_levels.json
// (every level has the fields the page reads, a known stage, a thread), and every picture it names exists in release/.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), R = path.join(__dirname, "..");
const { build } = require("../tools/release_data.js");
const D = build(path.join(R, "release"), false);
const stages = D.stages.map(s => s.key);
const link = s => /^https:\/\//.test(s) || /^link:[a-z0-9]+$/.test(s);   // on a computer without local/private_links.json a private page stays "link:<key>"
assert(link(D.phone) && link(D.project), "phone + project links");
for (const L of D.levels) {
  for (const k of ["id", "n", "name", "goal", "song", "version", "stage", "done", "open", "thread", "upload"]) assert(L[k] != null, `${L.id}: no ${k}`);
  assert(stages.includes(L.stage), `${L.id}: unknown stage ${L.stage}`);
  assert(/^cmsg_/.test(L.thread.id), `${L.id}: thread id`);
  for (const s of L.shots || []) assert(s.file ? fs.existsSync(path.join(R, s.file)) : s.img, `${L.id}: shot needs an existing file or an img`);
  for (const p of L.pics) assert(fs.existsSync(path.join(R, "release", p.src)), `${L.id}: missing ${p.src}`);
}
const page = fs.readFileSync(path.join(R, "release", "page.html"), "utf8");
assert(/fetch\("data\.json"/.test(page) && /collection\("notes"\)/.test(page), "page reads data.json and db notes");
console.log(`release page ok: ${D.levels.length} levels, ${D.levels.reduce((n, l) => n + l.pics.length, 0)} pictures`);
