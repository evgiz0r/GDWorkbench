// node tests/floordiff.js -- tools/floordiff.js: a level against itself is SAME in every band; one block moved in one band
// makes that band (and only that one) DIFF. towerlab --keep / --section rely on it to show the kept floors came out the same.
const fs = require("fs"), path = require("path"), os = require("os");
const { readGdlvl, writeGdlvl, GD } = require("../tools/io.js"), FD = require("../tools/floordiff.js");
const L = path.join(__dirname, "..", "levels", "gdlm_89_tower_of_faces.gdlvl"), tmp = path.join(os.tmpdir(), "floordiff_test.gdlvl");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const same = FD.diff(L, L, ["--pitch", "600"]);
ok(same.length > 1 && same.every(r => r.same), `itself: ${same.length} bands, all SAME`);
const R = readGdlvl(L), b = R.level.objects.find(q => (GD.objInfo(q.id) || {}).kind === "solid" && q.y > 700);
b.x = +b.x + 30; writeGdlvl(tmp, R.rec, R.level);
const d = FD.diff(L, tmp, ["--pitch", "600"]), hit = d.filter(r => !r.same);
ok(hit.length === 1 && hit[0].onlyA === 1 && hit[0].onlyB === 1, `one block moved: ${hit.map(r => r.name).join(", ")} DIFF, the rest SAME`);
fs.unlinkSync(tmp);
if (bad) process.exit(1); console.log("all ok");
