// node tools/signplay.js <level.gdlvl ...>
//
// The end sign never shows during the play (Evgeni 2026-12-01, ThroughHell v5.13: "the sign comes too early, it cant come
// during gameplay"): the sign's fade-in (the alpha trigger 1007 on the signature's group with opacity > 0, signature.js
// overlay) must sit at least 0.3 s past the last hazard, orb, pad or portal on the route. make.js places it there by itself
// (the level runs on past the play for the sign). And the tail after the play is at most 3% of the level (2% by default). rules.js "sign during play". Static, milliseconds.
const { GD, readGdlvl } = require("./io.js");
Object.assign(GD, require("../lib/sync.js"));
const PLAY = new Set(["hazard", "orb", "pad", "portal"]);
// the x the play ends at. A level that ends flown between bare walls (a wave's tunnel) has no hazard there, its walls are what kills: their last
// slope counts (GDLM 141, 2027-01-01: the sign and the level's end came 130 blocks early and cut the whole last wave part off)
const FLOWN = new Set(["wave", "ship", "ufo", "swing"]);
function playEndOf(objects) {
  let end = -Infinity, mode = null, slope = -Infinity;
  for (const o of objects) { const d = GD.objInfo(o.id) || {}; if (PLAY.has(d.kind)) end = Math.max(end, o.x); if (d.kind === "slope") slope = Math.max(slope, o.x); if (d.mode && (!mode || o.x > mode.x)) mode = { x: o.x, m: d.mode }; }
  return end > -Infinity && mode && FLOWN.has(mode.m) && slope > mode.x ? Math.max(end, slope) : end;
}
function issues(objects, header) {
  const texts = objects.filter(o => o.id === 914 && o.props && o.props[31] && /EVGIZ0R|MADE BY/i.test(Buffer.from(String(o.props[31]).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString()));
  const groups = new Set(texts.flatMap(o => String((o.props || {})[57] || "").split(".").filter(Boolean)));
  if (!groups.size) return [];
  const fades = objects.filter(o => o.id === 1007 && o.props && groups.has(String(o.props[51])) && +(o.props[35] || 0) > 0);
  if (!fades.length) return [];
  const fx = Math.min(...fades.map(o => o.x));
  const tl = GD.SYNC.timeline(GD.makeWorld(objects, header));
  const last = playEndOf(objects.filter(o => !(o.props && o.props[57] && String(o.props[57]).split(".").some(g => groups.has(g)))));
  const dt = GD.SYNC.tOfX(tl, fx) - GD.SYNC.tOfX(tl, last);
  const out = dt < 0.3 ? [{ x: Math.round(fx), last: Math.round(last), dt: +dt.toFixed(2) }] : [];
  // the tail after the play: at most 3% of the level (Evgeni 2026-12-01: "like 1-2% of no gameplay , not 10%")
  const endX = Math.max(...objects.map(o => o.x)), tEnd = GD.SYNC.tOfX(tl, endX), tail = tEnd - GD.SYNC.tOfX(tl, last);
  if (last > -Infinity && tail / tEnd > 0.03) out.push({ tail: +tail.toFixed(2), share: +(tail / tEnd * 100).toFixed(1) });
  return out;
}
if (require.main === module) {
  const args = process.argv.slice(2).filter(a => !a.startsWith("--"));
  if (!args.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const f of args) { const L = readGdlvl(f), q = issues(L.level.objects, L.level.header);
    console.log(`${L.name}: ${q.length ? q.map(i => i.tail != null ? `tail ${i.tail} s, ${i.share}% of the level` : `sign fades in at x ${i.x}, ${i.dt} s after the last hazard / orb / pad / portal (x ${i.last}): want 0.3 s+`).join("; ") : "ok"}`); }
}
function check(file) { const L = readGdlvl(file); return { issues: issues(L.level.objects, L.level.header).map(i => i.tail != null ? `the ending runs ${i.tail} s (${i.share}% of the level) after the last hazard / orb / pad / portal: want 2-3% (Evgeni 2026-12-01: "like 1-2% of no gameplay , not 10%")` : `the sign fades in at x ${i.x}, ${i.dt} s after the last hazard / orb / pad / portal (x ${i.last}): it shows during the play (Evgeni 2026-12-01: "it cant come during gameplay"; make.js now runs the level on for it)`) }; }
module.exports = { issues, check, playEndOf };
