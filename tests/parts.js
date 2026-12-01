// node tests/parts.js -- the parts library (tools/parts.js, PARTS.md): two generated sections (a cube piece and a ship piece)
// checked alone, handed over as parts, joined into one preview level under one fixed GDLM name; its joined route clears;
// a part handed over again unchanged keeps its version, a changed one gets the next; a subset preview; begin() marks the old
// parts. Works on a temp folder (GDLM_PARTS_DIR, GDLM_WIP_DIR, share off). ~20-40 s (two section checks).
const fs = require("fs"), path = require("path"), os = require("os");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gdlm-parts-"));
process.env.GDLM_PARTS_DIR = path.join(tmp, "parts"); process.env.GDLM_WIP_DIR = path.join(tmp, "wip"); process.env.GDLM_PARTS_SHARE = "off";
const PT = require("../tools/parts.js"), SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js"), { GD, readGdlvl } = require("../tools/io.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const sec = (type, seed) => quiet(() => LC.check(SG.make(type, { cols: 30, seed, tier: "easy" })));
const a = sec("opencube", 2), b = sec("fly", 3);
ok(a.ok && a.levelStr && a.events && b.ok && b.levelStr, `two sections checked alone (${a.ok} ${b.ok})`);

PT.begin("test_level", { name: "GDLM 99 Test Level", ids: ["s1", "s2", "s3"], song: { id: 0 } });
PT.put("test_level", "s1", { levelStr: a.levelStr, events: a.events, label: "opencube", quiet: true });
let p2 = PT.put("test_level", "s2", { levelStr: b.levelStr, events: b.events, label: "fly", quiet: true });
const idx = PT.read("test_level");
ok(idx.gdName === "GDLM P Test Level" && idx.gdName.length <= 20 && /^GDLM/.test(idx.gdName), `one fixed GD name: "${idx.gdName}"`);
const f = path.join(PT.dirOf("test_level"), "preview.gdlvl"), R = readGdlvl(f);
ok(R.name === idx.gdName, "the preview level carries that name");
const ports = R.level.objects.filter(q => q.id === 12), xs = R.level.objects.map(q => q.x);
ok(ports.length > 5 && Math.min(...ports.map(q => q.x)) > 0, `a reset gate between the parts (${ports.length} cube portals stacked)`);
ok(R.level.objects.filter(q => q.id === 3600).length === 1 && Math.max(...xs) === R.level.objects.find(q => q.id === 3600).x, "one end trigger, at the end");
ok(idx.preview && idx.preview.ok, "the parts' own routes, joined, clear the preview: " + (idx.preview && (idx.preview.ok || idx.preview.why)));
const st = JSON.parse(fs.readFileSync(path.join(tmp, "wip", "parts", "test_level_preview.stages", "index.json"), "utf8"));
ok(st.stages[0].stage === "layout" && st.stages[0].data && st.stages[0].data.events.length, "in the viewer's in-progress list, with the joined route");
p2 = PT.put("test_level", "s2", { levelStr: b.levelStr, events: b.events, quiet: true });
ok(p2.v === 1, "the same part again keeps its version");
p2 = PT.put("test_level", "s2", { levelStr: a.levelStr, events: a.events, quiet: true });
ok(p2.v === 2, "a changed part gets the next version");
const sub = PT.preview("test_level", { only: ["s2"], quiet: true });
ok(sub.parts.length === 1 && sub.parts[0].id === "s2" && /preview_part/.test(sub.file), "a preview of one part alone");
PT.begin("test_level", { ids: ["s1", "s2"] });
ok(Object.values(PT.read("test_level").parts).every(p => p.old), "a new build marks the parts old until they land again");
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0);
