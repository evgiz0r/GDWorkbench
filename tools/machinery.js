// node tools/machinery.js [level.gdlvl ...]   (no args: every levels/*.gdlvl)
//   Visible machinery: objects that only make a feature work and that the player should never see (Evgeni 2026-11-29: "if
//   something is to implement a feature like tower/checkpoints/lives, we dont want to see the implementation"):
//   2.2 teleports (2902) and their exits (2064) not faded to 0 at the start (an alpha trigger; key 135 alone fails in GD), checkpoint flags (2063) in a classic level, a portal in the level's last 6% or stretched over 2.5x not faded ("finale portal"), deco squares
//   (211) that are only a camera / move target's aim; any group id past 9999 (GD ignores it); portals left visible while the
//   player is hidden (a story scene that draws its own player).
//   Prints one line per level with counts; exit 1 when any level has some. knowledge/checklist.md.
const fs = require("fs"), path = require("path");
const { readGdlvl } = require("./io.js");
const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join("levels", f));
const PORTAL_IDS = new Set([10, 11, 12, 13, 47, 111, 660, 745, 1331, 1933, 99, 101, 286, 287, 200, 201, 202, 203, 1334, 2926]);   // gravity, cube / ship / ball / ufo / wave / robot / spider / swing, size, dual, speeds, gravity toggle
function check(level) {
  const plat = /(^|,)kA22,1/.test(level.header || ""), out = {};
  // groups that only serve as a trigger's aim (static camera 1914 / move-to-target 901 key 71): a visible object there is a
  // helper square on screen (Evgeni 2026-11-29 on GDLM 86: "some white square here and there")
  const aims = new Set(level.objects.filter(o => (o.id === 1914 || o.id === 901) && o.props && o.props["71"]).map(o => o.props["71"]));
  // hidden = in a group an alpha trigger (1007) sets to 0 in no time near the start. Key 135 alone did NOT hide teleports in
  // GD (GDLM 86 v3, Evgeni 2026-11-29: he saw all 12 portals), so 135 counts only together with that fade.
  const xs = level.objects.map(o => o.x).filter(Number.isFinite), x0 = Math.max(0, xs.length ? xs.reduce((a, b) => Math.min(a, b), Infinity) : 0);   // the player starts at x 0 (a HUD drawn left of it is not the start)
  const xEnd = xs.length ? xs.reduce((a, b) => Math.max(a, b), -Infinity) : 0;
  const faded = new Set(level.objects.filter(o => o.id === 1007 && o.props && o.props["35"] === "0" && !(+o.props["10"] > 0) && o.x < x0 + 300).map(o => String(o.props["51"])));
  for (const o of level.objects) {
    const hidden = String((o.props && o.props["57"]) || "").split(".").some(g => faded.has(g));
    if (!hidden && !(o.props && (o.props["121"] || o.props["134"])) && o.id === 211 && o.props && String(o.props["57"] || "").split(".").some(g => aims.has(g))) out["aim 211"] = (out["aim 211"] || 0) + 1;
    if ((o.id === 2902 || o.id === 2064) && !hidden) out[o.id] = (out[o.id] || 0) + 1;
    if (o.id === 2063 && !plat && !hidden) out[2063] = (out[2063] || 0) + 1;
    // a portal in the finale (the last 6% of the level, after the play): a reset nobody plays, shown as a big frame at the end
    // (Evgeni on TowerOfSkill v5.1, 2026-11-30: "the portal near the end is realyl ugly, lets just hide it")
    if (PORTAL_IDS.has(o.id) && !hidden && o.x > xEnd - 0.06 * (xEnd - x0)) out["finale portal"] = (out["finale portal"] || 0) + 1;
    // a portal stretched over a whole room (key 129 / 32 over 2.5): a reset gate, a giant frame on screen (the same note)
    else if (PORTAL_IDS.has(o.id) && !hidden && +((o.props || {})["129"] || (o.props || {})["32"] || 1) > 2.5) out["stretched portal"] = (out["stretched portal"] || 0) + 1;
    // group ids past 9999 do nothing in GD (Hellgate lives v7, 2026-11-30: its HUD groups 10150+ never locked or hid)
    for (const k of ["57", "51", "71"]) if (o.props && o.props[k] && String(o.props[k]).split(".").some(g => +g > 9999)) { out["group > 9999"] = (out["group > 9999"] || 0) + 1; break; }
  }
  // portals where the player is hidden (a story scene drawing its own player, 1612 hide player .. 1613 show player): the real
  // portals that steer the hidden player are machinery there (Evgeni 2026-11-30, GDLM 90: "when i enter the last computer, i see
  // the portal spam behind me"). Visible = in no group faded to 0 at the start and in no group a later alpha trigger sets to 0.
  const PORTALS = new Set([10, 11, 12, 13, 45, 46, 47, 99, 101, 111, 200, 201, 202, 203, 286, 287, 660, 745, 747, 1331, 1334, 1933, 2926]);
  // only the hides every run meets: a 1612 / 1613 in a group is conditional (lives' respawn hides the cube for its countdown
  // only when that checkpoint's teleport group is on: a normal run never hides there)
  const hides = level.objects.filter(o => (o.id === 1612 || o.id === 1613) && !(o.props && o.props["57"])).sort((a, b) => a.x - b.x);
  if (hides.some(o => o.id === 1612)) {
    const offLater = new Set(level.objects.filter(o => o.id === 1007 && o.props && +o.props["35"] === 0).map(o => String(o.props["51"])));
    const hiddenAt = x => { let h = false; for (const o of hides) { if (o.x > x) break; h = o.id === 1612; } return h; };
    for (const o of level.objects) if (PORTALS.has(o.id) && hiddenAt(o.x)) {
      const gs = String((o.props && o.props["57"]) || "").split(".").filter(Boolean);
      if (!gs.some(g => faded.has(g) || offLater.has(g))) out["portal while the player is hidden"] = (out["portal while the player is hidden"] || 0) + 1; }
  }
  return out;
}
if (require.main === module) {
  let bad = 0;
  for (const f of files) {
    let R; try { R = readGdlvl(f); } catch (e) { continue; }
    const c = check(R.level), n = Object.values(c).reduce((a, b) => a + b, 0);
    if (n) { bad++; console.log(`${path.basename(f)}: visible machinery ${Object.entries(c).map(([k, v]) => `${v} x ${k}`).join(", ")}`); }
  }
  console.log(bad ? `${bad} level(s) show machinery` : "no visible machinery");
  process.exit(bad ? 1 : 0);
}
module.exports = { check };
