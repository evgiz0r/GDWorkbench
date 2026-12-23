// node tests/portalreact.js -- tools/portalreact.js: the stair path's presses right after its gravity portals are found
// (react under 600 ms, where the REACT term prices them; its pieces leave more time than in 11-2026), a plain cube piece has none, and scoreV2's REACT term prices them (and is off with REACT_MS 0).
process.env.GDLM_HEAVY = "off";
const assert = require("assert");
const { GD } = require("../tools/io.js"); Object.assign(GD, require("../lib/difficulty.js"));
const SG = require("../tools/sectiongen.js"), { specOf } = require("../tools/layoutcheck.js"), { build } = require("../tools/make.js");
const PR = require("../tools/portalreact.js");
const asLevel = (key, z) => { const S = specOf(Object.assign({ key }, z)), lv = build(S.spec, "t:" + key, {}).level, w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
  const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
  for (const q of z.presses) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
  return { w, ev }; };
let quick = 0, react = 0, off = 0, plain = 0;
for (let s = 1; s <= 3; s++) {
  const z = SG.make("my-mwz1637w", { seed: s, tier: "hard", cols: 48 }); if (!z || !z.presses || z.planOk === false) continue;
  const L = asLevel("my-mwz1637w", z), r = PR.reactOf(GD, L.w, L.ev);
  quick += r.rows.filter(x => x.react < 600).length;
  const pth = GD.run(L.w, r.d.events).path, fly = GD.flyRoom(L.w, pth);
  react += GD.scoreV2(L.w, pth, r.d.actions.map(a => ({ ...a })), fly, {}).parts.react || 0;
  off += GD.scoreV2(L.w, pth, r.d.actions.map(a => ({ ...a })), fly, { v2: { REACT_MS: 0 } }).parts.react || 0;
  const y = SG.make("staircase", { seed: s, tier: "hard", cols: 48 }); if (y && y.presses && y.planOk !== false) { const M = asLevel("staircase", y); plain += PR.reactOf(GD, M.w, M.ev).rows.filter(x => x.react < 600).length; }
}
assert(quick >= 2, "stair path: presses right after a gravity portal found (" + quick + ")");
assert(plain === 0, "staircase: no quick after-portal press (" + plain + ")");
assert(react > 0 && off === 0, "REACT term prices them (" + react + ") and is off at REACT_MS 0 (" + off + ")");
assert(Math.abs(PR.spearman([1, 2, 3, 4], [10, 20, 30, 40]) - 1) < 1e-9, "spearman");
console.log(`ok: stair path ${quick} quick after-portal presses (react ${react.toFixed(4)}), staircase ${plain}`);
