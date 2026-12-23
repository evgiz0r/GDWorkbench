// node tools/needs.js <level.gdlvl> [--spec specs/NN.json] [--sections 3,5] [--json out.json]   -- what the post-build fixers WOULD patch,
//   found and never patched, per section.
//
// Evgeni 2026-12-01: "i think we added some stuff that are not great like the fixing, it adds a lot of quirks and
// inconsistent. i want the joining at least to be almost instant ... and maybe also generating something good, we need to
// see how without just generating tons and throwing". The fixers (slidefix, deadend, landskip, spikebase, dropread,
// portalflat; lastfix) each bolted spikes / blocks onto a built level and the whole level was re-made after every round
// (15-23 of the Clubstep build's 43 min). Here their FINDERS run once, read-only:
//   slides     tools/slides.js      holding / letting go skips 3+ presses
//   deadend    tools/deadend.js     a side way off the route that dies later
//   landskip   tools/landskip.js    a re-timed jump lands on a block top the route never uses and lives
//   floating   tools/spikebase.js   a spike standing on nothing
//   drops      tools/dropread.js    a walk-off that reads like a jump
//   portalflat tools/portalflat.js  no 2 blocks of flat ground before a portal entered on the ground
//   orbskip    tools/orbneed.js     an orb the player gets past with 0-2 plain taps (every mode; g197)
//   lastclick  tools/lastclick.js   the last click of a mode stretch far looser than the stretch (level only: needs the next portal)
// Two uses:
//   ofCheck(c, z)      a SECTION's check (tools/layoutcheck.js: its level alone + its route): what lands inside its columns.
//                      typebuild scores seeds by it (NEED_PEN a finding), so the seed picked needs no patch -- the generator's
//                      output is chosen right instead of fixed after.
//   ofLevel(file, spec) the built level: each finding put in its section (spec.sectionsInfo from / to, in columns); typebuild
//                      --run reports them and rerolls a section that has them, never patches (brief.fixers "patch" = the old way).
"use strict";
const FLYING = new Set(["ship", "wave", "swing"]);
const KINDS = ["slides", "deadend", "landskip", "floating", "drops", "portalflat", "orbskip", "lastclick"];

// every finder on one level + route; each finding as {kind, x (units), why}. o.skip: kinds left out; o.x0 / o.x1: only
// findings inside [x0, x1) units count (a section in its check level)
function find(GD, level, events, o = {}) {
  const ev = events.filter(e => typeof e === "object").slice().sort((a, b) => a.tick - b.tick), skip = new Set(o.skip || []), out = [], ms = {};
  const w = GD.playWorld(GD.makeWorld(level.objects, level.header)), run = GD.run(w, ev);   // (play only: no deco triggers)
  if (!run.done) return { ok: false, list: [], ms };
  const T = (k, f) => { if (skip.has(k)) return; const t0 = Date.now(); try { f(); } catch (e) { out.push({ kind: k, x: null, why: "finder failed: " + e.message, error: true }); } ms[k] = Date.now() - t0; };
  T("slides", () => { for (const q of require("./slides.js").slides(GD, w, ev, run.path, {})) out.push({ kind: "slides", x: q.x0 * 30, why: `${q.mode} ${q.input} skips ${q.skipped} presses (${q.t0}-${q.t1} s)` }); });
  // dead ends count in the grounded modes only: a ship / wave / swing that holds or lets go leaves a corridor sized for its tier
  // (tools/corridorroom.js) and dies on its wall a second later -- that is flying, not a fall off the map (tools/needstudy.js,
  // 2026-12-01: every fly piece "had" 1-3; the old deadend fixer spiked those corridors)
  const modeAt = x => { let best = null; for (let i = 0; i < run.path.length; i += 4) { const p = run.path[i]; if (!best || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p; } return best ? best.mode : null; };
  T("deadend", () => { for (const q of require("./deadend.js").deadends(GD, level.objects, level.header, ev, o)) { if (FLYING.has(modeAt(q.x))) continue; out.push({ kind: "deadend", x: q.x, why: `${q.pattern} at ${q.t} s lives ${q.life} s off the route` }); } });
  T("landskip", () => { for (const q of require("./landskip.js").landings(level, ev, { x0: o.x0, x1: o.x1 }).list) out.push({ kind: "landskip", x: q.x, why: `${q.kind}: press ${q.press} moved ${q.shift} ticks lands on block ${q.block} row ${q.row}` }); });
  T("floating", () => { for (const q of require("./spikebase.js").floating(level)) out.push({ kind: "floating", x: q.x, why: `spike on nothing at block ${q.block}` }); });
  T("drops", () => { for (const q of require("./dropread.js").drops(GD, level.objects, level.header, ev)) out.push({ kind: "drops", x: q.x0, why: `walk-off at ${q.t} s reads like a jump (gap ${q.gap}, drop ${q.drop})` }); });
  T("portalflat", () => { for (const q of require("./portalflat.js").spotsOf(GD, level.objects)) out.push({ kind: "portalflat", x: q.x, why: `${q.kinds[0]}: ${q.bad.map(b => b.why).join(", ")} before it` }); });
  T("orbskip", () => { for (const q of require("./orbneed.js").skippable(level.objects, level.header, ev, o)) if (!q.needed) out.push({ kind: "orbskip", x: q.x, why: `${q.mode} orb ${q.id} at block ${q.block}: ${q.ways} ways without it` }); });
  T("lastclick", () => { for (const q of require("./lastclick.js").lastOf(GD, w, ev, { x0: o.x0, x1: o.x1 })) if (q.loose) out.push({ kind: "lastclick", x: (run.path[q.tick] || {}).x, why: `${q.mode} ending ${q.t} s: last press ${q.open ? "open" : q.ms + " ms"} vs ${q.median} ms` }); });
  const inside = q => q.x == null || ((o.x0 == null || q.x >= o.x0) && (o.x1 == null || q.x < o.x1));
  return { ok: true, list: out.filter(inside), ms };
}
const count = list => { const n = {}; for (const q of list) if (!q.error) n[q.kind] = (n[q.kind] || 0) + 1; return n; };

// a section's check (layoutcheck.check result c; z = the piece): findings inside its own columns. lastclick needs a mode change
// after the section (its check level ends flat): left to the level. Cheap ones only by default; o.full adds deadend + landskip.
function ofCheck(c, z, o = {}) {
  if (!c || !c.ok || !c.levelStr || !c.events) return null;
  const { GD } = require("./io.js"), level = GD.parseLevel(c.levelStr), wcols = z.map[0].length;
  const r = find(GD, level, c.events, { x0: (c.x0 + 0.5) * 30, x1: (c.x0 + wcols - 0.5) * 30, skip: ["lastclick", "slides"].concat(o.skip || []) });
  return Object.assign(r, { n: count(r.list), total: r.list.filter(q => !q.error).reduce((n, q) => n + (q.kind === "orbskip" ? 3 : 1), 0) });   // (an orb that can be skipped is what he marks first: g197)
}

// the built level, each finding in its section
function ofLevel(file, spec, o = {}) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = o.events ? { events: o.events } : require("./shiproom.js").routeOf(L, file);
  if (!R) return { ok: false, why: "no route", list: [], bySection: [] };
  const info = (spec && spec.sectionsInfo) || [];
  // o.sections [i, ...]: only those sections and their joins (10 columns either side) -- a --section rebuild
  if (o.sections && o.sections.length && info.length) { const S = o.sections.map(i => info[i]).filter(Boolean);
    o = Object.assign({}, o, { x0: (Math.min(...S.map(q => q.from)) - 10) * 30, x1: (Math.max(...S.map(q => q.to)) + 10) * 30 }); }
  const r = find(GD, L.level, R.events, o);
  const secOf = x => { if (x == null) return null; const c = x / 30; const i = info.findIndex(q => c >= q.from && c < q.to); return i < 0 ? null : i; };
  for (const q of r.list) q.sec = secOf(q.x);
  const bySection = info.map((q, i) => ({ i, type: q.type, seed: q.seed, n: count(r.list.filter(f => f.sec === i)) })).map(q => Object.assign(q, { total: Object.values(q.n).reduce((a, b) => a + b, 0) }));
  return Object.assign(r, { bySection, joins: r.list.filter(q => q.sec == null && !q.error).length, total: r.list.filter(q => !q.error).length });
}
function line(r) {
  if (!r.ok) return "needs: " + (r.why || "the route does not clear");
  const n = count(r.list), parts = KINDS.filter(k => n[k]).map(k => `${k} ${n[k]}`);
  const where = (r.bySection || []).filter(q => q.total).map(q => `s${q.i} ${q.type}: ${Object.entries(q.n).map(([k, v]) => k + " " + v).join(", ")}`);
  return `would-be patches: ${r.total || 0}${parts.length ? " (" + parts.join(", ") + ")" : ""}${r.joins ? `, ${r.joins} at joins` : ""}${where.length ? "  [" + where.join("; ") + "]" : ""}`;
}
module.exports = { find, ofCheck, ofLevel, line, count, KINDS };

if (require.main === module) {
  require("./heavy.js").claim();
  const fs = require("fs"), a = process.argv.slice(2), file = a.find(x => x.endsWith(".gdlvl")), si = a.indexOf("--spec"), ji = a.indexOf("--json"), ki = a.indexOf("--sections");
  if (!file) { console.log("usage: node tools/needs.js <level.gdlvl> [--spec spec.json] [--json out.json]"); process.exit(1); }
  const spec = si >= 0 ? JSON.parse(fs.readFileSync(a[si + 1], "utf8")) : null, t0 = Date.now(), r = ofLevel(file, spec, ki >= 0 ? { sections: a[ki + 1].split(",").map(Number) } : {});
  for (const q of r.list) console.log(`  ${q.kind.padEnd(10)} ${q.x == null ? "" : "block " + Math.round(q.x / 30)}${q.sec != null ? " (s" + q.sec + ")" : ""}: ${q.why}`);
  console.log(line(r) + `  [${((Date.now() - t0) / 1000).toFixed(0)} s: ${Object.entries(r.ms || {}).map(([k, v]) => k + " " + (v / 1000).toFixed(1)).join(", ")}]`);
  if (ji >= 0) fs.writeFileSync(a[ji + 1], JSON.stringify(r, null, 1));
}
