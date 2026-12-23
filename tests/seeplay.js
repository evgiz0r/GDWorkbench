// node tests/seeplay.js -- tools/seeplay.js: Night Slalom (v4) is big enough, unlit and changes; the same level zoomed out, lit over and
// in one place is flagged.
"use strict";
const { GD } = require("../tools/io.js"), { loadRow } = require("../tools/wbshots.js"), { measure } = require("../tools/seeplay.js");
let bad = 0; const ok = (n, v, x) => { console.log((v ? "ok   " : "FAIL ") + n + (x === undefined ? "" : "  " + x)); if (!v) bad = 1; };
(async () => {
  const row = loadRow(require("path").join(__dirname, "../levels/gdlm_121_night_slalom.gdlvl")), r = await measure(row, { every: 6 });
  if (r.skipped) { console.log("skipped: " + r.skipped); return; }
  ok("night slalom has no findings", !r.found.length, r.found.join(" | ")); ok("its hazard edges stand out", r.edge > 60, r.edge.toFixed(0)); ok("no added light over the play", r.lit < 0.05, r.lit.toFixed(2));
  const lv = GD.parseLevel(row.level); for (const o of lv.objects) if (o.id === 1913) o.props[371] = "0.6";
  const x1 = Math.max(...lv.objects.map(o => o.x));
  lv.header = lv.header.replace(/^kS38,/, "kS38,1_120_2_120_3_200_5_1_6_998_7_0.6_15_1_18_0_8_1|");
  for (let x = 0; x < Math.min(x1, 40000); x += 90) for (let y = 60; y < 1200; y += 180) lv.objects.push({ id: 211, x, y, props: { 1: "211", 2: String(x), 3: String(y), 21: "998", 24: "9", 128: "7", 129: "3" } });
  const b = await measure(Object.assign({}, row, { level: GD.serializeLevel(lv) }), { every: 6 });
  ok("zoomed out: SMALL", b.found.some(f => /^SMALL/.test(f))); ok("lights over the play: LIGHTS", b.found.some(f => /^LIGHTS/.test(f)), b.lit.toFixed(2));
  process.exit(bad);
})().catch(e => { console.log("FAIL " + e.stack); process.exit(1); });
