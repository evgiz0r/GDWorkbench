// node tools/deathvis.js <level.gdlvl ...> | all [--json]   -- can the player see how they died where the real player is hidden?
//
// Evgeni 2026-11-30: "some animation of when I'm dead. sometimes i cant understand what kills me". DESIGN_RULES.md section 7.
// In a drawn scene (3D table, a TV screen, a room) the real player is hidden (hide player 1612) and a drawn avatar plays; GD's
// own death burst is hidden with it, so a death reads as nothing. tools/depth3d.js puts a death burst on GD's on-death trigger
// (1812, effects.js T.onDeath) for each station. For every stretch of the run where the player is hidden for 1 s+ while there
// is something to die on (a hazard or solid within 3 blocks of the path, or a press):
//   NODEATH  no on-death trigger (1812) placed before the stretch's end turns on a group with drawn objects
// What it cannot see: whether the burst sits at the avatar's spot or the drawn killer flashes (look at the frames).
// check(file) -> {name, spans, issues}; rules.js "death".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SV = require("./sceneview.js");
const { GD } = require("./io.js");

function check(file, o = {}) {
  const P = SV.prepare(file, o), objs = P.objs, V = P.V, out = { name: P.R.name, file, spans: [], issues: [] };
  if (!(V.hideP || []).length) return out;
  // hidden spans over the run
  const spans = []; let cur = null;
  for (const e of V.hideP) { if (e.hide && !cur) cur = { t0: e.t }; else if (!e.hide && cur) { cur.t1 = e.t; spans.push(cur); cur = null; } }
  if (cur) { cur.t1 = P.endT; spans.push(cur); }
  const danger = objs.filter(q => { const k = (GD.objInfo(q.id) || {}).kind; return k === "hazard" || k === "solid" || k === "slope"; });
  const drawnG = new Set(); for (const i of P.drawn) for (const g of V.groups[i] || []) drawnG.add(+g);
  const deaths = objs.filter(q => q.id === 1812 && drawnG.has(+((q.props || {})[51] || 0)) && ((q.props || {})[56] ?? "1") !== "0").map(q => P.tOfX(q.x));
  for (const s of spans) {
    if (s.t1 - s.t0 < 1) continue;
    const k0 = P.tick(s.t0), k1 = P.tick(s.t1), pts = P.path.slice(k0, k1 + 1).filter((_, j) => j % 24 === 0);
    const press = P.route.events.some(e => e.type === "press" && e.tick >= k0 && e.tick <= k1);
    const near = pts.some(p => danger.some(q => Math.abs(q.x - p.x) < 90 && Math.abs(q.y - p.y) < 90));
    if (!press && !near) continue;
    const ok = deaths.some(t => t <= s.t1);
    const r = { t0: +s.t0.toFixed(1), t1: +s.t1.toFixed(1), ok }; out.spans.push(r);
    if (!ok) out.issues.push(`NODEATH: the player is hidden ${r.t0}-${r.t1} s with something to die on, and no on-death trigger (1812) shows a death there (tools/depth3d.js deathBurst)`);
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json");
  let files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  if (files[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => "levels/" + f);
  let bad = 0;
  for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(`${f}: error ${e.message}`); continue; }
    if (json) { console.log(JSON.stringify(r)); continue; }
    if (!r.spans.length) continue;
    if (r.issues.length) bad++;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name}: ${r.spans.length} hidden-player stretch(es) with play`);
    for (const s of r.issues) console.log("   " + s); }
  if (!json) console.log(`${bad} of ${files.length} with a death the player cannot see`);
}
