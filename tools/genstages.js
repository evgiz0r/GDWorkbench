// node tools/genstages.js [--out dir] [--pieces type:tier[:cols],...] [--seeds 6] [--cols 36] [--bpm 130]
//   -- HOW A GENERATED LAYOUT GETS BUILT, stage by stage (Evgeni 2026-12-08: "show on a generated layout, on small parts the
//   steps that got them"). Each piece is made the way layoutstats / typebuild make a section (tools/layoutstats.js section(),
//   sectiongen.make), and the stages are the same make() with its later passes switched off, so every stage is real output:
//     0 seeds      N seeds made in full; the throw terms typebuild uses (sparse, low cps, gaps, too easy / hard, unforced,
//                  dies) -> the worst one shown as THROWN, the best one is the piece below
//     1 plan       the generator's planned clicks and planned mechanics (gravity / mode portals, orbs, pads) on an EMPTY band,
//                  beat lines drawn (motif lengths snap to half beats): what the sim flies before any block exists
//     2 built      the generator's own map around that path (make verify:false, every later pass off)
//     3 checked    the plan replayed in the real physics (a dying seed -> the next seed), then forced: hazards where a held /
//                  missing press still lives (unhold), wall hazards (ship / wave), release windows, cleanup passes
//     4 blockers   + blockers by tier and orb clicks (a click turned into an orb click, the orb forced): layoutstats' piece
//     5 timing     + the timing knob (each click's window nudged to the tier's ms; cube / ball / robot / spider only)
//   -> <out>/stages.json (entries for tools/layoutpage.js: name, level, events, about, lines) and the page (layoutpage build).
// Heavy (many replays): takes the heavy slot. ~1-3 min a piece (cloud, 2026-12-08).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), LSTAT = require("./layoutstats.js");
const { GD } = require("./io.js"); Object.assign(GD, require("../lib/difficulty.js"));
const { build } = require("./make.js");
const quiet = f => { const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };

// typebuild's knobs by tier (the same table as tools/layoutstats.js)
const BLOCK_SHARE = { easy: 0, normal: 0.15, hard: 0.3, harder: 0.45, insane: 0.6, extreme: 0.7 };
const QUICK_FLIP = { hard: 0.25, harder: 0.45, insane: 0.6, extreme: 0.75 };
const ORB_RATE = { easy: 0.2, normal: 0.3, hard: 0.45, harder: 0.55, insane: 0.6, extreme: 0.6 };
const MIN_PPS = { easy: 0.5, normal: 0.7, hard: 0.9, harder: 1.05, insane: 1.2, extreme: 1.4 };
const LBL = ["Easy", "Normal", "Hard", "Harder", "Insane", "Extreme", "Demon"];
const MODE_OF = { fly: "ship", "my-mwz1s7po": "ship", opencube: "cube", closecube: "cube", staircase: "cube", ball: "ball", flappy: "ufo", wave: "wave", "my-mwzejbmf": "robot", "my-mwz7nxue": "spider", "my-mwz1890c": "swing" };
const NAME = { closecube: "cube", fly: "ship", opencube: "cube", ball: "ball", flappy: "ufo", wave: "wave", "my-mwzejbmf": "robot", "my-mwz7nxue": "spider", "my-mwz1890c": "swing" };
const SOLID = /[#:\/\\7r^vjnoqsDT]/g;   // blocks, slopes, hazards, slide tiles: everything a plan does NOT put in

function gopts(type, tier, seed, o) {
  return { cols: o.cols, seed, tier, knobTier: tier, bpm: o.bpm, speed: 1, window: false, blockers: BLOCK_SHARE[tier] ?? 0,
    quickFlip: QUICK_FLIP[tier] ?? 0, orbs: ORB_RATE[tier] ?? 0.3, orbKinds: tier === "easy" ? ["Y"] : ["Y", "B"], releaseWin: true,
    ...(type === "wave" ? { gap: 7, grav: false } : {}) };
}
// a piece -> {level string, events, x0 (world units of the piece's start)} on layoutcheck's test level (run-up, portal, joins)
function asEntry(key, z) {
  const S = LC.specOf(Object.assign({ key }, z)), lv = quiet(() => build(S.spec, "genstages:" + key, {}).level);
  const w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
  const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
  for (const q of z.presses || []) if (Array.isArray(q)) { const a = tk(q[0]); ev.push({ tick: a, type: "press" }, { tick: Math.max(a + 1, tk(q[1])), type: "release" }); }
    else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
  ev.sort((a, b) => a.tick - b.tick || (a.type === "release" ? -1 : 1));
  const r = GD.run(w, ev);
  return { level: GD.serializeLevel(lv), events: ev, x0: S.x0 * 30, ok: !!r.done && !r.dead, why: r.dead ? r.why : null };
}
const beatLines = (x0, W, bpm) => { const bc = 311.58 / 30 * 60 / bpm, out = [];
  for (let i = 0; i * bc / 2 <= W; i++) out.push({ x: x0 + i * bc / 2 * 30, color: i % 8 === 0 ? "rgba(255,210,77,.45)" : i % 2 === 0 ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.07)", w: i % 8 === 0 ? 2 : 1, label: i % 8 === 0 ? "bar" : "" });
  return out; };
const count = (m, re) => m.join("").split("").filter(ch => re.test(ch)).length;

// the throw terms (tools/genfirst.js, tools/genreject.js) on a layoutstats row
function terms(row, tier) { const t = {};
  if (row.err || !row.presses) { t.noplan = 1; return t; }
  if (row.dies) t.dies = 1;
  const st = row.st || {};
  if (st.ips != null && st.ips < (MIN_PPS[tier] ?? 0.8)) t.sparse = +((MIN_PPS[tier] ?? 0.8) - st.ips).toFixed(2);
  if (st.gapS != null && st.gapS > 1.2) t["long gap"] = +st.gapS.toFixed(2);
  const want = LBL.indexOf(tier[0].toUpperCase() + tier.slice(1)), got = LBL.indexOf(row.label);
  if (got >= 0 && want - got >= 2) t["too easy"] = want - got; if (got >= 0 && got - want >= 2) t["too hard"] = got - want;
  if (row.presses && row.unforced / row.presses > 0.34) t.unforced = +(row.unforced / row.presses).toFixed(2);
  for (const f of row.flags || []) if (!["unforced", "dies"].includes(f) && !t[f]) t[f] = 1;
  return t; }
const badness = t => Object.entries(t).reduce((a, [k, v]) => a + (k === "dies" || k === "noplan" ? 100 : k === "too hard" || k === "too easy" ? 3 * v : 1 + (+v || 0)), 0);
const fmtT = t => Object.keys(t).length ? Object.entries(t).map(([k, v]) => v === 1 ? k : `${k} ${v}`).join(", ") : "none";

function piece(type, tier, o) { if (o.cols0 == null) o.cols0 = o.cols;
  const mode = MODE_OF[type] || "cube", nm = `${NAME[type] || type} (${tier})`, out = [], t0 = Date.now();
  // 0: seeds, as layoutstats makes and measures them
  const cand = [];
  for (let k = 0; k < o.seeds; k++) { const seed = 11 + k * 37; let s;
    try { s = quiet(() => LSTAT.section(type, mode, tier, seed, { cols: o.cols, bpm: o.bpm })); } catch (e) { s = { row: { err: e.message } }; }
    const tm = terms(s.row || {}, tier); cand.push({ seed, row: s.row || {}, z: s.z, tm, bad: badness(tm), feat: s.z && s.z.map ? count(s.z.map, /[GNYBEOFQMJK]/) : 0 });
    console.log(`  ${nm} seed ${seed}: ${s.row && s.row.label || "-"}, ${s.row && s.row.presses || 0} presses, terms: ${fmtT(tm)}`); }
  // among equal seeds (the same throw terms), one with orbs / gravity first: this page is here to show them
  const ranked = cand.filter(c => c.z).sort((a, b) => a.bad - b.bad || b.feat - a.feat); if (!ranked.length) return [];
  const best = ranked[0], worst = ranked[ranked.length - 1], seed = best.seed;
  const tag = (i, s) => `${nm} · ${i} ${s}`, grp = e => Object.assign(e, { group: nm });
  if (worst !== best) { const e = asEntry(type, worst.z);
    out.push({ name: tag(0, "thrown seed"), level: e.level, events: e.events, x0: e.x0, W: worst.z.map[0].length, about: `Seed ${worst.seed} of ${o.seeds}, THROWN. Throw terms: ${fmtT(worst.tm)}. Difficulty ${worst.row.label || "?"} (asked ${tier}). ${e.ok ? "" : "Its plan dies here (" + e.why + "). "}The best seed (${seed}: ${fmtT(best.tm)}${ranked.filter(c => c.bad === best.bad).length > 1 && best.feat ? "; of the equally good seeds, one with orbs / gravity was taken to show them" : ""}) is the one built below, stage by stage.` }); }
  const G = gopts(type, tier, seed, o);
  // 2 first (1 is its plan on an empty band)
  const draft = quiet(() => SG.make(type, Object.assign({}, G, { verify: false, force: false, gates: false, hazPattern: false, orbs: 0, blockers: 0, releaseWin: false, quickFlip: 0 })));
  const W = draft.map[0].length, bare = draft.map.map(l => l.replace(SOLID, "."));
  const e1 = asEntry(type, Object.assign({}, draft, { map: bare }));
  const mech = count(bare, /[GNXZISYBEOFQMJK]/);
  out.push({ name: tag(1, "plan"), level: e1.level, events: e1.events, x0: e1.x0, W, lines: beatLines(e1.x0, W, o.bpm),
    about: `The generator's plan alone: ${draft.presses.length} ${mode === "ship" || mode === "wave" || mode === "swing" ? "holds" : "clicks"} (motif lengths on half beats at ${o.bpm} bpm, the lines; gold = bar), ${mech ? mech + " planned mechanic cells (portals / orbs / pads)" : "no portals or orbs planned in"}. No blocks yet: the sim flies the clicks on an empty band.` });
  const e2 = asEntry(type, draft);
  out.push({ name: tag(2, "built around the path"), level: e2.level, events: e2.events, x0: e2.x0, W, lines: beatLines(e2.x0, W, o.bpm),
    about: `The generator's own blocks and hazards placed around that path (the ${type} motif, its sizes set by the tier). ${e2.ok ? "The plan clears it." : "The plan DIES here (" + e2.why + "): the next stage replays every piece and makes it again from the next seed."}` });
  const s3 = quiet(() => SG.make(type, Object.assign({}, G, { orbs: 0, blockers: 0 }))), e3 = asEntry(type, s3);
  const hz = m => count(m, /[\^vjnoqs]/), dh = hz(s3.map) - hz(draft.map);
  out.push({ name: tag(3, "checked + forced"), level: e3.level, events: e3.events, x0: e3.x0, W, lines: beatLines(e3.x0, W, o.bpm),
    about: `Replayed in the real physics${s3.seedUsed ? ` (the first plan died: seed ${s3.seedUsed} used)` : " (it clears)"}, then FORCED: a hazard where holding / not pressing / a lazy slide still lives, ${mode === "ship" || mode === "wave" ? "wall hazards kept off the flight, " : ""}portal gates filled, edge / tail fill. Hazards ${dh >= 0 ? "+" + dh : dh}.` });
  const s4 = best.z, W4 = s4.map[0].length, e4 = asEntry(type, s4), oc = (s4.orbClicks || []).length, bl = s4.blockers && (s4.blockers.placed ?? (Array.isArray(s4.blockers) ? s4.blockers.length : null));
  out.push({ name: tag(4, "blockers + orb clicks"), level: e4.level, events: e4.events, x0: e4.x0, W, lines: beatLines(e4.x0, W, o.bpm),
    about: `+ blockers (share ${BLOCK_SHARE[tier]} at ${tier}: a spammed tap or a held press dies in the gaps) and orb clicks: a click turned into an orb click where the orb is NEEDED and every way round it is blocked (${oc} landed here; orbs are still added after the plan, not planned in, and most tries die or are skippable). Measured: ${best.row.label || "?"}, ${best.row.presses} presses, ${best.row.unforced || 0} unforced. This is the piece layout stats / typebuild get.` });
  if (/^(cube|ball|robot|spider)$/.test(mode)) { const s5 = quiet(() => SG.make(type, Object.assign({}, G, { window: true }))), e5 = asEntry(type, s5);
    out.push({ name: tag(5, "timing knob"), level: e5.level, events: e5.events, x0: e5.x0, W, lines: beatLines(e5.x0, W, o.bpm),
      about: `+ the timing knob: each click's window nudged toward ${tier}'s target by moving the spike / edge that bounds it a few units off the grid (never restructured). typebuild runs it on the kept seed.` }); }
  out.forEach(grp); for (const e of out) { e.fit = "all"; if (e.x0 != null) { e.bands = [{ x0: e.x0, x1: e.x0 + e.W * 30, label: "the piece", color: "#3dffb0" }]; } delete e.x0; delete e.W; }
  console.log(`${nm}: ${out.length} stages, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return out;
}

// CLICK-BY-CLICK PIECES (tools/stepgen.js, Evgeni 2026-12-08): one stage per click -- the piece as far as it is built after that
// click, what the click chose and why it stayed (the real physics placed it and checked its window) -- then the piece as make()
// hands it on (checked, forced, blockers)
const ACT = (q) => { const k = q.k, n = q.n, rows = v => `${v} row${v === 1 ? "" : "s"}`, ud = q.ud ? " (upside down now)" : "";
  return ({ spike: `a jump over ${n} spike${n > 1 ? "s" : ""}`, up: `a jump up ${rows(k)}`, down: k ? `a jump over a pit, ${rows(k)} down` : "a jump over a pit",
    orb: `a walk off the edge into a yellow orb, landing ${k ? rows(k) + " up" : "at the same height"}`, jorb: `a jump, then a yellow orb in the air, landing ${rows(k)} up`,
    flip: "a walk off the edge into a blue orb: gravity flips", jflip: "a jump, then a blue orb in the air: gravity flips",
    portal: "a jump through a gravity portal in its arc (the portal needs no click of its own)", fall: `the platform drops ${rows(k || 1)} (no click)` })[q.a] + ud; };
function stepPiece(type, tier, o) { const t0 = Date.now(), nm = `click by click (${tier})`, out = [];
  require("./stepgen.js");
  const G = Object.assign(gopts(type, tier, o.seed || 11, o), { orbs: 0 });
  const z = quiet(() => SG.make(type, G)), W = z.map[0].length, steps = z.steps || [];
  steps.forEach((s, i) => { const e = asEntry(type, { map: s.map, presses: s.presses, mode: "cube" }), q = z.actions[i];
    out.push({ name: `${nm} · click ${i + 1}: ${q.a}`, level: e.level, events: e.events, x0: e.x0, W, lines: beatLines(e.x0, W, o.bpm),
      about: `${i + 1} of ${steps.length}. At column ${q.at}: ${ACT(q)}. Drawn from the ${tier} menu, then placed by the real physics: the landing platform under the real arc, the orb where the cube really is at the press; kept because the press clears, the press moved by the tier's window still clears, and without the press the cube dies. The piece ends here for now (nothing built past it).` }); });
  const e = asEntry(type, z), mix = {}; for (const q of z.actions) mix[q.a] = (mix[q.a] || 0) + 1;
  out.push({ name: `${nm} · done: checked + blockers`, level: e.level, events: e.events, x0: e.x0, W, lines: beatLines(e.x0, W, o.bpm),
    about: `The whole piece: ${z.presses.length} clicks, ${Object.entries(mix).map(([k, v]) => v + " " + k).join(", ")}; ${z.flips || 0} gravity changes. Then what make() does to every piece: replayed (${z.planOk ? "it clears" : "it DIES"}), forced (a hazard where a held or missing press still lives) and blockers by tier. No orbs added after: they were all chosen on the way.` });
  out.forEach(q => { q.group = nm; q.fit = "all"; q.bands = [{ x0: q.x0, x1: q.x0 + q.W * 30, label: "the piece", color: "#3dffb0" }]; delete q.x0; delete q.W; });
  console.log(`${nm}: ${out.length} stages, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return out; }

// A LONGER LAYOUT FROM ONE DESIGNER PLAN (Evgeni 2026-12-08: "see how a combination of these might look in a longer layout"):
// one stepcube piece whose tier and design change along it (stepgen PLANS), a band per designer segment
function longPiece(o) { const t0 = Date.now(), S = require("./stepgen.js"), plan = S.PLANS[o.plan || "long"];
  const TY = o.type || "stepcube", z = quiet(() => SG.make(TY, { tier: "hard", seed: o.seed || 2, cols: o.cols || 400, bpm: o.bpm, segments: plan, orbs: 0 }));
  const W = z.map[0].length, e = asEntry(TY, z), by = {};
  for (const q of z.actions) (by[q.seg] = by[q.seg] || {})[q.a] = ((by[q.seg] || {})[q.a] || 0) + 1;
  const cols = [0, ...plan.map(g => Math.round((g.to <= 1 ? g.to * W : g.to)))], hues = ["#3dffb0", "#ffd23d", "#5fa8ff", "#ff5f7a", "#c07dff"];
  const segTxt = plan.map((g, i) => `${g.name} (${g.tier}; ${Object.entries(by[i] || {}).map(([k, v]) => v + " " + k).join(", ") || "none"})`).join(" · ");
  const orbs = z.actions.filter(q => q.buffer != null).map(q => `col ${q.at} ${q.a}: ${q.buffer ? "bufferable" : "NOT bufferable"}${q.aimMs != null ? `, jump into it ${q.aimMs} ms` : ""}${q.blocks ? `, ${q.blocks} saw${q.blocks > 1 ? "s" : ""} to block` : ""}`);
  const asked = (z.asked || []).map(r => { const g = plan[r.seg] || {}, want = r.script ? `script ${r.script.join(" > ")}` : r.counts ? Object.entries(r.counts).map(([k, v]) => `${v} ${k}`).join(", ") : r.motif ? `runs of ${r.motif[0]}-${r.motif[1]}` : "";
    let got = ""; const acts = z.actions.filter(q => q.seg === r.seg && q.a !== "fall").map(q => Object.assign({}, q, { a: q.chain ? "chain:" + q.chain : q.a }));
    if (r.script) { let best = 0, run = 0, k = 0; for (const q of acts) { if (q.a === r.script[k]) { run++; k = (k + 1) % r.script.length; best = Math.max(best, run); } else { run = q.a === r.script[0] ? 1 : 0; k = run; } } got = r.script.every(x => /^chain:/.test(x)) ? `chains ${acts.filter(q => q.chain).map(q => q.chain).join(", ")}${r.scriptLeft.length ? `, not placed: ${r.scriptLeft.join(", ")}` : ""}` : `${best} of ${r.script.length} in a row${r.scriptLeft.length ? `, not placed: ${r.scriptLeft.join(", ")}` : ""}`; }
    else if (r.counts) got = Object.keys(r.counts).map(k => `${r.placed[k] || 0} ${k}`).join(", ");
    else if (r.motif) { let best = 0, mn = 1e9, run = 0, pa = null; const runs = []; for (const q of acts) { if (q.a === pa) run++; else { if (pa) runs.push(run); run = 1; pa = q.a; } } if (pa) runs.push(run); got = `runs ${runs.join(" ")}`; }
    return `${g.name}: asked ${want}, got ${got}`; });
  const MD = TY === "stepcube" ? "" : TY.replace("step", "") + " ", ent = { name: `${MD}${o.plan === "exact" ? "exact inputs" : "longer layout"} · ${o.plan || "long"} plan, seed ${o.seed || 2}`, group: o.plan === "exact" ? "click by click: exact inputs" : TY === "stepcube" ? "click by click: a longer layout" : `click by click: ${MD.trim()}`, fit: "all", level: e.level, events: e.events,
    lines: beatLines(e.x0, W, o.bpm), bands: plan.map((g, i) => ({ x0: e.x0 + cols[i] * 30, x1: e.x0 + cols[i + 1] * 30, label: g.name.split(":")[0], color: hues[i % hues.length] })),
    about: `One piece, ${(W / (311.58 / 30)).toFixed(0)} s, ${z.presses.length} clicks, built click by click from a designer plan: ${segTxt}. Each part sets its tier and its knobs (which actions, how often a click sits on the beat, repeats, pace, gravity); no joins, the parts flow into each other. ${z.planOk ? "Its planned clicks clear." : "Its planned clicks DIE."}${asked.length ? " ASKED vs GOT: " + asked.join("; ") + "." : ""} ORB TIMINGS (bufferable = a click held from early takes it; the jump's window with the orb buffered): ${orbs.join("; ") || "none"}.` };
  console.log(`longer layout: ${W} cols, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return [ent]; }

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
  const o = { cols: +opt("--cols", 48), seeds: +opt("--seeds", 6), bpm: +opt("--bpm", 130) };
  const out = path.resolve(opt("--out", path.join(__dirname, "..", "local", "genstages")));
  const pieces = opt("--pieces", "fly:harder:64,closecube:hard,ball:harder,flappy:harder,my-mwz7nxue:hard").split(",").map(s => s.split(":"));
  fs.mkdirSync(out, { recursive: true }); const all = [];
  const kept = []; if (a.includes("--keep") && fs.existsSync(path.join(out, "stages.json"))) kept.push(...JSON.parse(fs.readFileSync(path.join(out, "stages.json"), "utf8")).filter(e => a.includes("--long") && !a.includes("--pieces") ? !/^click by click \(/.test(e.group || "") && !((e.name || "").includes(`· ${opt("--plan", "long")} plan`) && (opt("--type", "stepcube") === "stepcube" ? !/^(ball|spider|robot|ufo) /.test(e.name) : (e.name || "").startsWith(opt("--type", "").replace("step", "") + " "))) : !/^click by click/.test(e.group || "")));   // the per-click steps are dropped (Evgeni 2026-12-08: no step spam)
  if (a.includes("--long")) { all.push(...longPiece({ seed: +opt("--seed", 2), cols: +opt("--long-cols", 400), bpm: o.bpm, plan: opt("--plan", "long"), type: opt("--type", "stepcube") })); fs.writeFileSync(path.join(out, "stages.json"), JSON.stringify(all)); }
  for (const [type, tier, cols] of (a.includes("--long") && !a.includes("--pieces") ? [] : pieces)) { if (/^step/.test(type)) { all.push(...stepPiece(type, tier || "hard", Object.assign({}, o, { cols: +cols || 64 }))); fs.writeFileSync(path.join(out, "stages.json"), JSON.stringify(all)); continue; }
    all.push(...piece(type, tier || "hard", Object.assign({}, o, { cols: +cols || o.cols }))); fs.writeFileSync(path.join(out, "stages.json"), JSON.stringify(all)); }
  all.push(...kept); fs.writeFileSync(path.join(out, "stages.json"), JSON.stringify(all));
  const LP = require("./layoutpage.js"), r = LP.build(all, { out: path.join(out, "page"), key: "genstages", title: "How a layout gets built",
    description: "Generated layout pieces stepped through the generator's stages (plan, built, checked + forced, blockers + orbs, timing knob, thrown vs kept seed), in the shared layout player." });
  console.log(`${all.length} entries -> ${r.out}`);
}
module.exports = { piece, stepPiece, longPiece, gopts, asEntry };
