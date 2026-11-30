// node tools/coinshine.js [level.gdlvl ...]   -- every coin reads as a coin: shiny
//
// Evgeni 2026-11-30: "all coins should be shiny somehow so its clear". GD's own coins (142, 1329) spin and glow by themselves,
// so a coin GD draws is fine; a coin a scene HIDES (in a group an alpha trigger takes to 0: under a 3D table, a room, a TV) is
// seen only through what the scene draws for it, which must be a shiny coin from tools/coinkit.js (glow, sparkles, highlight,
// bob; its glow disc is tagged editor layer 2 = 1). FAIL: more hidden coins than drawn shiny coins. No args: every level in
// levels/. rules.js "coins".
"use strict";
const fs = require("fs"), path = require("path");
const { readGdlvl } = require("./io.js");
const COIN = new Set([142, 1329]);

function check(level) {
  const objs = level.objects || level, gs = q => String((q.props || {})[57] || "").split(".").filter(Boolean).map(Number);
  const zero = new Set(objs.filter(q => q.id === 1007 && +((q.props || {})[35] || 0) === 0).map(q => +(q.props || {})[51] || 0));
  const coins = objs.filter(q => COIN.has(q.id)), hidden = coins.filter(q => gs(q).some(g => zero.has(g)));
  const drawn = objs.filter(q => q.id === 497 && String((q.props || {})[20]) === "77" && String((q.props || {})[61]) === "1").length;
  const issues = hidden.length > drawn ? [`${hidden.length - drawn} of ${hidden.length} hidden coin(s) have no shiny drawn coin (tools/coinkit.js art): coins at blocks ${hidden.map(q => Math.round((q.x - 15) / 30)).join(", ")}`] : [];
  return { coins: coins.length, hidden: hidden.length, drawn, issues };
}

if (require.main === module) {
  let files = process.argv.slice(2).filter(a => a.endsWith(".gdlvl"));
  if (!files.length) { const d = path.join(__dirname, "..", "levels"); files = fs.readdirSync(d).filter(f => f.endsWith(".gdlvl")).map(f => path.join(d, f)); }
  let bad = 0;
  for (const f of files) { const r = check(readGdlvl(f).level); if (!r.coins) continue;
    console.log(`${r.issues.length ? "!!" : "ok"} ${path.basename(f)}: ${r.coins} coin(s), ${r.hidden} hidden, ${r.drawn} drawn shiny${r.issues.length ? "\n   " + r.issues.join("\n   ") : ""}`); if (r.issues.length) bad++; }
  console.log(`${bad} level(s) with a coin that does not shine`); process.exit(bad ? 1 : 0);
}
module.exports = { check };
