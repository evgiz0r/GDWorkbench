// Node-side reading and writing of .gdlvl files (the gzip layers).
const fs = require("fs");
const zlib = require("zlib"), path = require("path");
// GD.run with lib/runcache.js (exact: a run starts where it first differs from an earlier one): installed on the
// physics module itself before anything copies it, so lib/natural.js, windows.js and difficulty.js get it too
const PHYSICS = require("../lib/physics.js"); require("../lib/runcache.js").installRunCache(PHYSICS);
// and lib/difficulty.js measures a long route's timing windows on every core (tools/winpar.js; GDLM_WINPAR=0 = one)
PHYSICS.windowPool = (w, events, opts, ticks) => require("./winpar.js").pool(w, events, opts, ticks);
const GD = Object.assign({}, require("../lib/gd.js"), require("../lib/objects.js"), PHYSICS);

function unpack(b64) { return zlib.gunzipSync(Buffer.from(GD.b64urlToBytes(b64)), { maxOutputLength: 1 << 29 }).toString("utf8"); }
function pack(text) {
  // GD writes a gzip header with mtime 0 ("H4sIAAAAAAAA..."); node's gzip does the same
  return GD.bytesToB64url(zlib.gzipSync(Buffer.from(text, "utf8")));
}

// Many questions about one finished level in one process (tools/rules.js): ONE.on = true reads the file once and gives every
// check the same world, without the triggers that only move deco (GD.playWorld), so the route is played once instead of once
// per check and a nudged replay finds its way back onto it. A check that changes the level's objects or its world takes a
// copy first (tests/rules_parallel.js freezes the level and runs them all).
// ONE.stretch (tools/rules.js --from / --to / --since) narrows the slow checks to a stretch of the level: their main loops ask
// inX (a place, units), inTick (a tick of the route) or inSec (its time) and go on to the next one outside it. No stretch: all in.
const ONE = { on: false, file: null, level: null, world: null, stretch: null,
  inX: x => { const s = ONE.stretch; return !s || s.ranges.some(([a, b]) => x >= a && x <= b); },
  inTick: t => { const s = ONE.stretch; return !s || !!s.ticks[Math.max(0, Math.min(s.ticks.length - 1, Math.round(t)))]; },
  inSec: t => ONE.inTick(t * GD.PHYS.TPS) };
{ const plain = GD.makeWorld;
  GD.makeWorld = (objects, header, fx) => {
    if (!ONE.on || fx) return plain(objects, header, fx);
    if (!ONE.level || objects !== ONE.level.level.objects || header !== ONE.level.level.header) return GD.playWorld(plain(objects, header));
    return ONE.world || (ONE.world = GD.playWorld(plain(objects, header)));
  }; }

function readGdlvl(file) {
  if (!ONE.on) return readFile(file);
  const f = path.resolve(file);
  if (ONE.file !== f) { ONE.level = readFile(f); ONE.file = f; ONE.world = null; }
  return ONE.level;
}
function readFile(file) {
  const raw = fs.readFileSync(file, "utf8"), rec = GD.parseRecord(/^\uFEFF?\s*</.test(raw) ? raw.replace(/^\uFEFF?\s*/, "") : unpack(raw));   // a .gmd (GDShare) is the record's XML as it is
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
// GD scales the 497 disk (and 236 / 50 / 148 / 405) with the music by itself, 0.8x-1.4x, whatever its scale keys or No Touch
// (pulse lab, laptop 2026-12-13; Evgeni: "when i say pulsing i mean that object scale up and down"). 1764 is a disk GD leaves
// still: 8 units across against 497's 50, so the swap keeps the size with scale x 6.25. GDLM_STILLDISK=0 = off.
const PULSE_DISK = 497, STILL_DISK = 1764, DISK_K = 50 / 8;
function stillDisks(level) {
  if (process.env.GDLM_STILLDISK === "0") return level;
  const r = v => String(+(v * DISK_K).toFixed(3));
  for (const o of level.objects) { if (o.id !== PULSE_DISK) continue; const p = o.props = o.props || {};
    o.id = STILL_DISK; p[1] = String(STILL_DISK);
    if (p[128] != null || p[129] != null) { p[128] = r(+(p[128] ?? 1)); p[129] = r(+(p[129] ?? 1)); if (p[32] != null) p[32] = r(+p[32]); }
    else p[32] = r(+(p[32] ?? 1)); }
  return level;
}
function writeGdlvl(file, rec, level) {
  strip155(level); detailFix(level); stillDisks(level);
  // squares wider / taller than 150 units cut into pieces: GD culls by the centre, so a wide strip vanished on screen
  // (prison v4 in GD, 2026-12-15: "the deco starts cutting behind me"). tools/widesplit.js; GDLM_WIDESPLIT=0 = off
  if (process.env.GDLM_WIDESPLIT !== "0") require("./widesplit.js").split(level);
  // the order inside a z layer as GD reads it: whole numbers, never 0 (tools/zorder.js, 2026-12-23). GDLM_ZWHOLE=0 = off
  if (process.env.GDLM_ZWHOLE !== "0") require("./zorder.js").whole(level);
  // a name GD's server accepts: letters, digits, spaces (tools/gdname.js; "-GDWB" names failed to upload, 2026-12-01)
  const nm = GD.getField(rec, "k2"); if (nm != null) GD.setField(rec, "k2", "s", require("./gdname.js").clean(nm));
  GD.setField(rec, "k4", "s", pack(GD.serializeLevel(level)));
  GD.setField(rec, "k48", "i", String(level.objects.length));
  setCoins(rec, level);
  fs.writeFileSync(file, pack(GD.serializeRecord(rec)));
}

module.exports = { ONE, stillDisks, GD, unpack, pack, readGdlvl, writeGdlvl, strip155, detailFix, coinCount, setCoins };
