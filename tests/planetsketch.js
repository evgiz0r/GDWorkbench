// node tests/planetsketch.js -- lib/planetsketch.js reads spikes he draws side by side as ONE hazard (that many spikes touching,
// round the middle of his row) and a lone spike as one spike (Evgeni 2026-12-15 on Rainbow Road: "when i draw 2 spikes together,
// they are together not apart like placed ... its a single hazard not something to jump in the middle")
const PS = require("../lib/planetsketch.js").PLANETSKETCH;
const spike = (x0, w) => [{ k: "stroke", col: "#ffffff", pts: [[x0, 8], [x0 + w / 2, 100]] }, { k: "stroke", col: "#ffffff", pts: [[x0 + w / 2 + 4, 98], [x0 + w, 8]] }];
const sk = { items: [...spike(300, 90), ...spike(1000, 85), ...spike(1105, 85), ...spike(1208, 85), ...spike(1310, 85)] };
const L = PS.read(sk, { shift: 0 }), sp = L.items.filter(i => i.k === "spike").map(i => i.x);
const fail = m => { console.error("planetsketch: FAIL " + m + " (" + sp.join(",") + ")"); process.exit(1); };
if (sp.filter(x => x < 600).length !== 1) fail("a lone spike is not one spike");
const row = sp.filter(x => x > 600);
if (row.length !== 4) fail("4 spikes drawn side by side are not 4 spikes");
for (let i = 1; i < row.length; i++) if (row[i] - row[i - 1] !== 30) fail("the row is not touching");
const mid = (row[0] + row[3]) / 2; if (mid < 1080 || mid > 1280) fail("the row left the middle of his drawing");
console.log("planetsketch: ok");
