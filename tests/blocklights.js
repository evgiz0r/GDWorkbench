// node tests/blocklights.js -- block lights (tools/blocklights.js): a style per section, calm, only light roles, and
// --apply leaves the gameplay alone and replaces its own triggers (group 992)
"use strict";
const assert = require("assert"), fs = require("fs"), BL = require("../tools/blocklights.js"), { readGdlvl, GD } = require("../tools/io.js");
const st = BL.plan([{ kind: "break" }, { kind: "break" }, { kind: "break" }, { kind: "drop" }, { kind: "groove" }], { seed: 3 });
assert(st.every(s => BL.STYLES.includes(s) && s !== "still"), "a light on every section unless a spec asks for still");
for (let i = 2; i < st.length; i++) assert(!(st[i] === st[i - 1] && st[i] === st[i - 2]), "never the same style three sections running");
assert.deepStrictEqual(BL.turn([255, 0, 0], 120), [0, 255, 0]);
const spec = JSON.parse(fs.readFileSync("specs/44_hellgate.json", "utf8")), R = readGdlvl("levels/gdlm_44_hellgate.gdlvl");
const r = BL.forLevel(R.level, spec), LIGHT = new Set([914, 915, 917, 918, 921]);
assert(r.objects.length > 20 && r.objects.every(o => o.id === 899 && LIGHT.has(+o.props[23]) && o.props[57] === "992"), "colour triggers on the light channels only");
const again = BL.forLevel({ header: R.level.header, objects: r.keep.concat(r.objects) }, spec);
assert.strictEqual(again.keep.length, r.keep.length, "re-applying replaces, never stacks");
console.log(`ok: block lights (${st.join(", ")}; Hellgate ${r.objects.length} triggers)`);
