// node tests/intake.js -- the intake (tools/intake.js, INTAKE.md): the song lane's numbers, the palette cards, a whole level
// recoloured into a palette's hue, his answers -> a brief (his cuts win, events -> moments), hand events in moments.js, the page.
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, ".."), I = require("../tools/intake.js"), PC = require("../tools/palettecheck.js"), io = require("../tools/io.js");
// loudness: 0..1, one value per 0.25 s
const SX = require("../tools/sections.js"), { j, music } = SX.load("343707"), L = I.loudness(j, 0.25);
assert(L.length > 800 && L.every(v => v >= 0 && v <= 1), "loudness 0..1 every 0.25 s");
// a palette card: its sections follow the kinds, the drop brighter than the break
const card = I.paletteCard({ id: "x", name: "x", hue: 195 }, ["break", "drop"]);
assert.strictEqual(card.sections.length, 2);
assert(PC.hsv(card.sections[1].bg)[2] > PC.hsv(card.sections[0].bg)[2], "the drop's sky brighter than the break's");
assert(Math.abs(PC.dh(PC.hsv(card.blocks.base)[0], 195)) < 31, "the blocks recoloured into the hue");
// a dressed level recoloured: the sky (channel 1000) lands on the hue, greys stay
const lv = path.join(ROOT, "levels", "gdlm_44_deco_chunk_f_coherent_energetic.gdlvl");
if (fs.existsSync(lv)) { const Lv = io.readGdlvl(lv); I.recolourLevel(Lv, 200);
  const m = /kS38,([^,]*)/.exec(Lv.level.header), sky = m[1].split("|").map(c => { const a = c.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = a[i + 1]; return f; }).find(f => f[6] === "1000");
  if (sky && PC.hsv([+sky[1], +sky[2], +sky[3]])[1] >= 0.12) assert(PC.dh(PC.hsv([+sky[1], +sky[2], +sky[3]])[0], 200) < 3, "sky on the palette hue"); }
// newest revision per id, deleted ones gone
const N = I.newest([{ id: "a", at: "1", t: 1 }, { id: "a", at: "2", t: 2 }, { id: "b", at: "1" }, { id: "b", at: "3", deleted: true }]);
assert.deepStrictEqual(N.map(x => x.t), [2]);
// answers -> brief: cut kinds become cuts (a span's end too when nothing marks it), events become moments, marksOnly
const r = { key: "t", name: "t", song: "343707", from: 0, to: 60, tier: "Normal", palettes: [card],
  answers: { marks: [{ t: 2, kind: "event" }, { t: 15.5, kind: "transition" }, { t: 28, t1: 41, kind: "build" }, { t: 50, t1: 55, kind: "break" }, { t: 55.2, kind: "release" }],
    pick: { palette: "x", look: "f" } } };
const b = I.toBrief(r);
assert.deepStrictEqual(b.marks.map(m => m.t), [15.5, 28, 41, 50, 55.2], "cuts at his marks (+ the build's end)");
assert.strictEqual(b.marksOnly, true); assert.deepStrictEqual(b.moments.events, [2]);
assert.deepStrictEqual(b.palette, { hue: 195, accent: 345 }); assert.strictEqual(b.intake.look, "f");
{ const rs = { ...r, looks: [{ id: "j", sectionLook: { change: "new", seed: 3 } }], answers: { marks: [], pick: { look: "j" } } }, bs = I.toBrief(rs);
  assert.deepStrictEqual(bs.sectionLook, { change: "new", seed: 3 }, "a per-section look goes to typebuild"); assert.strictEqual(bs.intake.dress, null); }
assert.strictEqual(I.toBrief({ ...r, answers: { marks: [], pick: { palette: { hue: 10, accent: 200 } } } }).palette.hue, 10, "his own hue");
// moments: a hand event gets a moment on its hit
const MO = require("../tools/moments.js"), parts = [{ i: 0, b0: 1, b1: 200, floor: 2, hue: 10 }];
const plain = MO.plan({ music, from: 0, P: j.period, parts, opts: { booms: false, fills: false, layers: false } });
const hand = MO.plan({ music, from: 0, P: j.period, parts, opts: { booms: false, fills: false, layers: false, events: [20] } });
assert.strictEqual(hand.length, plain.length + 1); assert(hand.some(m => m.hand && Math.abs(m.t - 20) <= 0.2), "a moment within 0.2 s of his mark");
// the page builds, with the snippets and the data in
const out = fs.mkdtempSync(path.join(os.tmpdir(), "intake-")); I.page(out);
const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
assert(html.includes("HOVER ON EVERY BUTTON") && html.includes('id="rfb"') && !html.includes("/*DATA*/"), "page: hover, refresh, data");
console.log("intake: ok");
