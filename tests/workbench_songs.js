// node tests/workbench_songs.js -- every workbench put carries its song: copied in when this machine has it, else wanted.json
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), assert = require("assert");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wbsongs-")); process.env.GDLM_WORKBENCH_DIR = tmp;
const WB = require("../tools/workbench.js");
const id = 999999901, src = path.join(__dirname, "..", "local", "songs"), had = fs.existsSync(path.join(src, id + ".mp3"));
fs.mkdirSync(src, { recursive: true }); if (!had) fs.writeFileSync(path.join(src, id + ".mp3"), "x");
const level = "kA4,0;1,1,2,315,3,-15;";   // a level with nothing in the way: putRow takes only what plays to the end
try {
  WB.putRow({ name: "t", level, solution: { events: [] }, song: { id, offset: 0 }, made: "2026-12-15T00:00:00Z" }, "lvl_a", "test");
  assert(fs.existsSync(path.join(tmp, "songs", id + ".mp3")), "song copied in from local/songs");
  WB.putRow({ name: "t", level, solution: { events: [] }, song: { id: 999999902, offset: 0 }, made: "2026-12-15T00:00:00Z" }, "lvl_b", "test");
  const w = JSON.parse(fs.readFileSync(path.join(tmp, "songs", "wanted.json"), "utf8"));
  assert.deepStrictEqual(w["999999902"].levels, ["lvl_b"], "missing song listed as wanted");
  const t = WB.songTable(); assert(t.find(r => r.level === "lvl_a").have && !t.find(r => r.level === "lvl_b").have);
  console.log("ok workbench songs");
} finally { if (!had) fs.unlinkSync(path.join(src, id + ".mp3")); fs.rmSync(tmp, { recursive: true, force: true }); }
