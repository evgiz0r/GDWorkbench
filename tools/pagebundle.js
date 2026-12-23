// require("./pagebundle.js").sectionGen() -> JS text that defines window.SectionGen (tools/sectiongen.js) in a page.
// Used by the catalogue's 🎲 generator (tools/designs.js) and the layout lab (tools/genlab.js); tests/sectiongen_page.js runs
// this same text, so what the test checks is what the pages run.
// sectiongen's node requires, as the page gets them:
//   ./layoutsections.js -> only grid() (the rest reads knowledge/ files)
//   ./corridorroom.js   -> the real module (its fs is only for its own command line). Missing before 2026-12-01: ship and
//                          wave threw "corridorroom is not defined" in the page since the corridor-room change
//   ./orbmatrix.js      -> works() from knowledge/orb_modes.json, inlined
//   ./blockers.js       -> the real module (blockersOf is pure; the layout lab uses it)
//   ./smoothfly.js, ./smoothship.js, ./wavemotif.js, ./flyphrases.js, ../lib/flyhand.js -> the real modules (the phrased flyers); they fly in
//                          the page's own window.GD, window.SceneJoin and window.PlanReplay (sectiongen.js flyDeps), null without them
//   anything else       -> throws, as before (layoutcheck, heavy, ...: sectiongen catches those and runs the page's way)
"use strict";
const fs = require("fs"), path = require("path");
const T = f => fs.readFileSync(path.join(__dirname, f), "utf8").replace(/\r\n/g, "\n");

function gridSrc() { const LS = T("layoutsections.js"), a = LS.indexOf("function grid("); return LS.slice(a, LS.indexOf("\n}\n", a) + 3); }
function orbTable() { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "knowledge", "orb_modes.json"), "utf8")).modes || {}; } catch (e) { return {}; } }
// a module's source wrapped as a factory(module, exports, require)
const factory = src => "function (module, exports, require) {\n" + src.replace(/^#!.*\n/, "").replace(/^"use strict";/m, "") + "\n}";

function sectionGen(o = {}) {
  const mods = { "./corridorroom.js": T("corridorroom.js"), "./blockers.js": T("blockers.js"), "./shipmoves.js": T("shipmoves.js"),
    "./smoothfly.js": T("smoothfly.js"), "./smoothship.js": T("smoothship.js"), "./wavemotif.js": T("wavemotif.js"), "./flyphrases.js": T("flyphrases.js"), "../lib/flyhand.js": T("../lib/flyhand.js") };
  return `window.SectionGen = (function () {
  const FACT = {${Object.entries(mods).map(([k, s]) => JSON.stringify(k) + ": " + factory("const process = { env: {}, argv: [] };\n" + s)).join(",\n")}}, CACHE = {};
  ${gridSrc()}
  const ORB = ${JSON.stringify(orbTable())};
  const FS = { readFileSync() { throw new Error("no files in the page"); }, existsSync: () => false };
  function req(n) {
    if (n === "fs") return FS; if (n === "path") return { join: (...a) => a.join("/"), dirname: p => p, basename: p => p };
    if (n === "./layoutsections.js") return { grid, SECTIONS: [] };
    if (n === "./orbmatrix.js") return { works(mode, thing) { const e = ORB[mode] && ORB[mode][thing]; return !e || !/^(none|not taken)$/.test(e.eff); } };
    if (n === "./sectiongen.js") return SGM.exports;
    if (FACT[n]) { if (!CACHE[n]) { const m = { exports: {} }; CACHE[n] = m; FACT[n](m, m.exports, req); } return CACHE[n].exports; }
    throw new Error("not in the page: " + n);
  }
  req.main = null;
  window.SectionGenRequire = req;
  const SGM = { exports: {} }; (${factory(T("sectiongen.js"))})(SGM, SGM.exports, req);
  return SGM.exports;
})();
`;
}
module.exports = { sectionGen };
