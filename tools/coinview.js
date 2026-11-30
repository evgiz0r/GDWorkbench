// node tools/coinview.js <level.gdlvl> [...]   -- is every coin in GD's view before the player must choose to go for it?
//
// Evgeni 2026-11-30 on HouseAdventure's sofa coin: "it should be clear in the entrance of the sofa that there might be a path
// top. that its not hidden from sight ... otherwise you have to predict that the coin is there and its not sightreadable coin".
// The choice point of a coin = the last moment the coin route (tools/coinroute.js --save -> local/coins/<base>.json) and the
// main route are still together (same mode, within half a block in y). At that moment, with GD's camera and the level's zoom /
// offset triggers (tools/sceneview.js, the same view gdframe.js uses), the coin must be inside the view (a block in from its
// edges). A coin the main route takes is no choice. No coin route saved: the coins are not judged (run coinroute.js --save).
//   UNSEEN  a coin out of view at its choice point (where it is, where the view is)
//   FREE    the main route takes the coin with no choice at all (Evgeni: "if you just go normal way you miss the coin")
// check(file) -> {name, issues: [string], rows}; in tools/rules.js ("coin view").
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), SV = require("./sceneview.js"), { GD } = require("./io.js");
const COIN = new Set([142, 1329, 1614]), TPS = 240, M = 30;

function check(file) {
  const res = { name: path.basename(file), issues: [], rows: [] };
  const cf = path.join(__dirname, "..", "local", "coins", path.basename(file).replace(/\.gdlvl$/, ".json"));
  const P = SV.prepare(file); res.name = P.R.name;
  const coins = P.level.objects.filter(o => COIN.has(o.id)); if (!coins.length) return res;
  const w = GD.makeWorld(P.level.objects, P.level.header), mp = P.path, mainEnd = GD.run(w, P.route.events).end || {};
  // FREE first: needs only the main route
  const free = new Set(); for (const c of GD.coinList(w)) if ((mainEnd.coins || 0) & (1 << c.k)) { free.add(c.o.x + "," + c.o.y);
    res.issues.push(`FREE coin at block ${(c.o.x / 30).toFixed(1)} (y ${c.o.y}): the main route takes it, no choice to make`); }
  if (!fs.existsSync(cf)) { res.rows.push("no coin route saved (tools/coinroute.js --save): views not judged"); return res; }
  const cp = GD.run(w, JSON.parse(fs.readFileSync(cf, "utf8")).events).path;
  // where the two routes part (each stretch where they are apart; a coin belongs to the stretch whose coin path passes it)
  const parts = []; let apart = null;
  for (let k = 0; k < Math.min(cp.length, mp.length); k++) { const a = cp[k], b = mp[k]; if (a.dead || b.dead) break;
    const off = a.mode !== b.mode || Math.abs(a.y - b.y) > 15 || Math.abs(a.x - b.x) > 15;
    if (off && !apart) apart = { k0: Math.max(0, k - 1), k1: k }; else if (off) apart.k1 = k; else if (apart) { parts.push(apart); apart = null; } }
  if (apart) parts.push(apart);
  for (const q of coins) {
    if (free.has(q.x + "," + q.y)) continue;
    const kc = cp.findIndex(s => (Math.abs(s.x - q.x) < 25 && Math.abs(s.y - q.y) < 30)); if (kc < 0) continue;
    if (free.has(q.x + "," + q.y)) continue;
    // the main route passes the coin's spot and does not take it: the coin is not there for it (a story coin put in place by an
    // earlier catch, HouseAdventure's parachutes): its choice is that earlier play, which this check does not see
    if (mp.some(s => !s.dead && Math.abs(s.x - q.x) < 25 && Math.abs(s.y - q.y) < 30)) { res.rows.push(`coin at block ${(q.x / 30).toFixed(1)}: appears only after an earlier catch, not judged`); continue; }
    const pt = parts.find(p => p.k0 <= kc && p.k1 >= kc) || parts.filter(p => p.k0 <= kc).pop(); if (!pt) continue;
    const t = pt.k0 / TPS, st = P.state(t), v = P.view(t, st);
    const inside = q.x >= v.x0 + M && q.x <= v.x1 - M && q.y >= v.y0 + M && q.y <= v.y1 - M;
    res.rows.push(`coin at block ${(q.x / 30).toFixed(1)}, row ${Math.floor(q.y / 30)}: choice at ${t.toFixed(2)} s, ${inside ? "in view" : "OUT of view"}`);
    if (!inside) res.issues.push(`UNSEEN coin at block ${(q.x / 30).toFixed(1)} (y ${q.y}): out of GD's view at its choice point ${t.toFixed(2)} s ` +
      `(view x ${(v.x0 / 30).toFixed(0)}-${(v.x1 / 30).toFixed(0)}, y ${v.y0.toFixed(0)}-${v.y1.toFixed(0)}): the player must guess it is there`);
  }
  return res;
}
module.exports = { check };

if (require.main === module) {
  const files = process.argv.slice(2).filter(x => x.endsWith(".gdlvl"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  let bad = 0;
  for (const f of files) { const r = check(f); bad += r.issues.length;
    console.log(`${r.name}: ${r.issues.length ? r.issues.length + " coin issue(s)" : "every coin is in view before its choice"}`);
    for (const x of r.rows) console.log("   " + x); }
  process.exit(bad ? 2 : 0);
}
