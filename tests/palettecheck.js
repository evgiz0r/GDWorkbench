// node tests/palettecheck.js -- colour combinations (tools/palettecheck.js): the orchestrator's level palette and each
// section's subset pass the GD colour rules, end to end through the structure deco pass on GDLM 76, and the judge reads it back
"use strict";
const assert = require("assert"), path = require("path"), R = path.join(__dirname, "..", "tools") + "/";
const PC = require(R + "palettecheck.js"), T = require(R + "designthemes.js"), B = require(R + "blockdesigns.js");
const palOf = th => (typeof th.pal === "string" ? B.PAL[th.pal] : th.pal);
// a discordant pair is caught
assert(PC.check([{ role: "bg", rgb: [40, 60, 120], w: 0.5 }, { role: "block", rgb: [120, 40, 110], w: 0.5 }]).issues.length);
// every theme as the level's base, every look inside it: no issues per section, none for the level
const kinds = ["calm", "drop", "break", "calm", "drop", "groove", "build", "drop"], names = Object.keys(T.THEMES);
for (const base of names) { const LP = PC.levelPalette({ hue: PC.hsv(palOf(T.resolve(base)).base)[0], kinds });
  const secs = kinds.map((k, i) => { const e = T.resolve(PC.sectionTheme(names[i % names.length], LP.sections[i], LP.hue));
    return PC.themeSection(e, e.skies[0]).concat([{ role: "accent", rgb: LP.sections[i].accent, w: 0.03 }]); });
  secs.forEach((s, i) => assert.deepStrictEqual(PC.check(s).issues, [], base + " section " + i));
  assert.deepStrictEqual(PC.checkLevel(secs).issues, [], base); }
// end to end: GDLM 76's gameplay dressed by the structure deco pass with the palette, read back from the built objects
const io = require(R + "io.js"), SD = require(R + "structdeco.js"), O = require("../lib/objects.js");
const spec = require("../specs/76_night_shift.json"), L = io.readGdlvl(path.join(__dirname, "..", "levels", "gdlm_76_night_shift.gdlvl")).level;
const keep = o => { const k = (O.objInfo(o.id) || {}).kind; return k && k !== "decoration" && k !== "deco" && ![899, 1006, 1007].includes(o.id); };
const dress = secs => { const lv = { header: L.header, objects: L.objects.filter(keep) }, r = SD.pass(lv, null, Object.assign({}, spec.structures, { sections: secs }), spec);
  return { header: r.header || lv.header, objects: lv.objects.concat(r.objects || []) }; };
const old = spec.structures.sections, LP = PC.levelPalette({ hue: 15, kinds: old.map((s, i) => (spec.sectionsInfo[i] || {}).kind || "calm") });
const before = PC.judgeLevel(dress(old)), after = PC.judgeLevel(dress(old.map((s, i) => Object.assign({ from: s.from, backdrop: s.backdrop }, PC.sectionTheme(s.theme || "void", LP.sections[i], LP.hue)))));
assert(before.bad + before.level.issues.length > 0, "the old per-look skies should break a rule");
assert.strictEqual(after.bad, 0); assert.deepStrictEqual(after.level.issues, []);
console.log(`ok palettecheck (GDLM 76: before ${before.bad}/${before.sections} sections + ${before.level.issues.length} level issues, after 0)`);
