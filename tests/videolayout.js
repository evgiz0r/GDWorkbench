// node tests/videolayout.js -- tools/videolayout.js: HouseAdventure's layout page with its video on top (Evgeni 2026-12-04):
// the layout is the gameplay alone and plays the saved route the same way, the page carries the video and the layout player.
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "vl-")), VL = require("../tools/videolayout.js");
const r = VL.build({ out, video: path.join(out, "none.mp4"), title: "HouseAdventure" });   // build() throws when the stripped level plays differently
assert(r.kept < r.objects / 10, `deco stripped (${r.kept} of ${r.objects} kept)`);
assert(r.presses > 0, "the route comes with it");
const page = fs.readFileSync(path.join(out, "index.html"), "utf8");
assert(/<video id="vl"/.test(page) && /LayoutPlayer\.mount/.test(page) && !/Snow3D|SNOW_ENTRY/.test(page), "video on top, the layout player under it");
assert(/LP\.on\("play"/.test(page) && /LP\.on\("draw"/.test(page), "the video follows the player");
console.log(`ok videolayout: ${r.kept} of ${r.objects} objects, ${r.presses} inputs`);
