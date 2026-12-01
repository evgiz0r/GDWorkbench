// Node-side reading and writing of .gdlvl files (the gzip layers).
const fs = require("fs");
const zlib = require("zlib");
// GD.run with lib/runcache.js (exact: a run starts where it first differs from an earlier one): installed on the
// physics module itself before anything copies it, so lib/natural.js, windows.js and difficulty.js get it too
const PHYSICS = require("../lib/physics.js"); require("../lib/runcache.js").installRunCache(PHYSICS);
const GD = Object.assign({}, require("../lib/gd.js"), require("../lib/objects.js"), PHYSICS);

function unpack(b64) { return zlib.gunzipSync(Buffer.from(GD.b64urlToBytes(b64))).toString("utf8"); }
function pack(text) {
  // GD writes a gzip header with mtime 0 ("H4sIAAAAAAAA..."); node's gzip does the same
  return GD.bytesToB64url(zlib.gzipSync(Buffer.from(text, "utf8")));
}

function readGdlvl(file) {
  const rec = GD.parseRecord(unpack(fs.readFileSync(file, "utf8")));
  const levelStr = unpack(GD.getField(rec, "k4"));
  return { rec, level: GD.parseLevel(levelStr), levelStr, name: GD.getField(rec, "k2"), desc: GD.decodeDesc(GD.getField(rec, "k3")) };
}
// Key 155 is GD 2.2's colour-batch index: objects that share a value share ONE colour in the game (Brave Blue: 617 of its
// 638 values go with exactly one colour pair). We wrote "1" on every object, so the game painted all our deco in one
// colour -- the user's colour test (2026-11-24_19-16-56.mkv): every row flips to the colour of the leftmost one on screen.
// Levels without it (Dreamy, 17736 objects) are coloured right: GD works it out on load. So it is never written.
function strip155(level) { for (const o of level.objects) if (o.props && "155" in o.props) delete o.props[155]; return level; }
// A detail key (22) alone is NOT honoured on an object with no detail part (211, 693, 1764 ...: catalogue ch_detail
// empty): the game takes its main colour from its default channel (1: white unless defined). The user's colour test,
// 2026-11-24_19-30-12.mkv, row C (211 with only 22 = red): WHITE. So such an object gets its 22 as its 21 too.
let DETAIL = null;
function detailFix(level) {
  if (!DETAIL) { DETAIL = new Set(); try { for (const l of fs.readFileSync(require("path").join(__dirname, "..", "knowledge", "objects", "catalogue.tsv"), "utf8").split(/\r?\n/).slice(1)) { const c = l.split(String.fromCharCode(9)); if (c.length >= 10 && c[9] !== "") DETAIL.add(+c[0]); } } catch (e) {} }
  for (const o of level.objects) { const p = o.props; if (p && p[22] != null && p[22] !== "" && (p[21] == null || p[21] === "") && !DETAIL.has(o.id)) p[21] = p[22]; }
  return level;
}
// k64 = the level's user coin count (1329). GD sets it when the editor saves; a record without it shows NO coins on the
// level complete screen though the coins are there to take (Evgeni 2026-11-30, HouseAdventure: "i dont get the coin
// thingies, like they dont exist"). Key from gdlib's GDLevel map (k61-k63 = coin 1-3 taken, k65 = verified coins).
const coinCount = level => Math.min(3, level.objects.filter(o => o.id === 1329).length);
function setCoins(rec, level) { const n = coinCount(level); if (n) GD.setField(rec, "k64", "i", String(n)); else if (GD.dropField && GD.getField(rec, "k64") != null) GD.dropField(rec, "k64"); }
function writeGdlvl(file, rec, level) {
  strip155(level); detailFix(level);
  // a name GD's server accepts: letters, digits, spaces (tools/gdname.js; "-GDWB" names failed to upload, 2026-12-01)
  const nm = GD.getField(rec, "k2"); if (nm != null) GD.setField(rec, "k2", "s", require("./gdname.js").clean(nm));
  GD.setField(rec, "k4", "s", pack(GD.serializeLevel(level)));
  GD.setField(rec, "k48", "i", String(level.objects.length));
  setCoins(rec, level);
  fs.writeFileSync(file, pack(GD.serializeRecord(rec)));
}

module.exports = { GD, unpack, pack, readGdlvl, writeGdlvl, strip155, detailFix, coinCount, setCoins };
