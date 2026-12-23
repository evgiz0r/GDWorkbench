#!/usr/bin/env node
// node tools/gaps.js                                 the ranked list of where we are weak (from the last round), also written into GAPS.md
// node tools/gaps.js round <level.gdlvl> [--note ".."] [--dry]   ONE ROUND: every measure on the level at once (~1.5 min), against the last round
// node tools/gaps.js spots <level.gdlvl | row.json.gz> [--only gap,gap] [--from s --to s]   the same, only the spots, nothing written
// node tools/gaps.js cases [--only id]               our checks against Evgeni's own complaints: how many of them do they find
//
// WHERE WE ARE WEAK, AS NUMBERS (GAPS.md; Evgeni 2026-12-23: "identifying where we're weak, in the deco, in the gameplay, in
// understanding how to do stuff, and then iterate in a way also to close those gaps"). knowledge/gaps/gaps.json holds each gap: his words,
// how often he said it, the measure, the goal, what is being done. A round runs every measure on a level and adds a line to
// knowledge/gaps/rounds.jsonl. Rank = how often he said it x how far the number is over its goal (up to 3x); a gap with no measure counts
// as 2x over: not being able to see it is a weakness of its own.
// Test: node tests/gaps.js.
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), cp = require("child_process"), ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "knowledge", "gaps"), F = n => path.join(DIR, n);
const TPS = 240, isRow = f => /\.json\.gz$/.test(f);

// every measure: file -> {spots: [{gap, t, text}], values: {gap: number}} ; `row` = also works on a workbench version, not only a .gdlvl
const open = f => require("./awkward.js").open(f);
const timeOf = (L, block) => { const x = block * 30, k = L.path.findIndex(s => s.x >= x); return +((k < 0 ? L.end : k) / TPS).toFixed(2); };
const aw = kinds => async f => { const A = require("./awkward.js"), L = A.open(f); return { spots: A.find(L, { only: kinds, trials: 16 }).map(r => ({ gap: r.kind === "flip" ? "portal-flip" : r.kind, t: r.t, to: r.to, text: r.text })) }; };
const MEASURES = {
  spike: { row: true, gaps: ["spike"], run: aw(["spike"]) },
  ignore: { row: true, gaps: ["ignore", "useless"], run: aw(["ignore", "useless"]) },
  play: { row: true, gaps: ["trap", "double", "unseen", "slide", "open", "hole", "idle", "fast", "portal-flip"], run: aw(["trap", "double", "unseen", "slide", "open", "hole", "idle", "fast", "flip"]) },
  notes: { row: true, gaps: ["stiff-wave", "long-join", "dip", "samemode"], run: async f => { const L = open(f), N = require("./playnotes.js").ofLevel(L.GD, L.w, L.ev).filter(n => n.kind !== "FREE FLIP"), M = { "STIFF WAVE": "stiff-wave", "LONG JOIN": "long-join", EMPTY: "long-join", DIP: "dip", "SAME MODE": "samemode" }; return { spots: N.map(n => ({ gap: M[n.kind] || n.kind, t: +n.t, text: n.text })) }; } },
  dash: { row: true, gaps: ["dash"], run: async f => { const L = open(f), D = require("./dashease.js"); return { spots: D.dashes(L.GD, L.w, L.ev).map(r => ({ r, tight: D.tightOf(r, 60) })).filter(q => q.tight.length).map(q => ({ gap: "dash", t: +q.r.t.toFixed(2), text: `dash orb: the ${q.tight.join(" and ")} has under 60 ms on one side` })) }; } },
  struct: { row: true, gaps: ["broken"], run: async f => { const L = open(f), a = require("./loneblock.js").ofLevel(L.GD, L.level.objects), b = require("./roofpocket.js").ofLevel(L.GD, L.w, L.path);
    return { spots: a.map(c => ({ gap: "broken", t: timeOf(L, c[0][0]), text: "a block or two hanging alone in the air" })).concat(b.map(n => ({ gap: "broken", t: timeOf(L, n.c), text: n.side === "point" ? "a lone tooth before a way out" : "a notch left in the " + n.side }))) }; } },
  dull: { row: true, gaps: ["dull", "still"], run: async f => { const D = require("./dull.js"), r = await D.measure(require("./wbshots.js").loadRow(f), { every: 1.5, pages: 1 }); if (r.skipped) return { spots: [], skipped: r.skipped };
    const n = r.frames.length || 1, E = r.frames.filter(q => q.empty > 0.5), S = r.frames.filter(q => q.moving < D.MOVING); return { spots: r.parts.flatMap(q => [q.empty > 0.4 && { gap: "dull", t: q.from, to: q.to, text: `${q.mode} part: ${Math.round(q.empty * 100)}% of the structure cells are plain` }, q.moving < D.MOVING && { gap: "still", t: q.from, to: q.to, text: `${q.mode} part: ${Math.round(q.moving * 100)}% of the structures' area moves` }].filter(Boolean)), values: { dull: +(E.length / n).toFixed(2), still: +(S.length / n).toFixed(2) } }; } },
  lights: { row: true, gaps: ["lights", "samelook"], run: async f => { const r = await require("./seeplay.js").measure(require("./wbshots.js").loadRow(f), { every: 2 }); if (r.skipped) return { spots: [], skipped: r.skipped }; return { spots: r.frames.filter(q => q.lit > 0.25).map(q => ({ gap: "lights", t: q.t, text: `added light over ${Math.round(q.lit * 100)}% of the play` })), values: { lights: +(r.frames.filter(q => q.lit > 0.25).length / r.frames.length).toFixed(2), samelook: +r.same.toFixed(2) } }; } },
  empty: { gaps: ["emptyview"], run: async f => { const r = require("./emptyview.js").check(f); return { spots: r.issues.map(i => ({ gap: "emptyview", t: i.t0 != null ? i.t0 : i.from != null ? i.from : +(String(i).match(/([\d.]+)-/) || [0, 0])[1], text: "the view is half empty" })) }; } },
  music: { gaps: ["offbeat"], run: async f => { const r = require("./beatmarks.js").check(f); return { spots: (r.issues || []).map(i => ({ gap: "offbeat", t: +(i.match(/at ([\d.]+) s/) || i.match(/([\d.]+) s/) || [0, 0])[1], text: i })) }; } },
  flow: { gaps: ["flow"], run: async f => { if (!fs.existsSync(path.join(__dirname, "flowcheck.js"))) return { spots: [], skipped: "no flowcheck.js" }; return { spots: require("./flowcheck.js").check(f).issues.filter(i => !/^RELEASE/.test(i)).map(i => ({ gap: "flow", t: +((i.match(/(?:at|from) ([\d.]+) s/) || [0, 0])[1]), text: i })) }; } },
  repeat: { gaps: ["decorepeat"], run: async f => { const L = open(f), r = require("./decorepeat.js").check(L.level); return { spots: r.repeats.map(s => ({ gap: "decorepeat", t: timeOf(L, s.blocks[0]), text: `the same set piece ${s.n} times` })) }; } },
};

// each measure in its own process, at most 4 at once; a line per finished one
function measure(file, o = {}) { const keys = Object.keys(MEASURES).filter(k => (!isRow(file) || MEASURES[k].row) && (!o.only || MEASURES[k].gaps.some(g => o.only.includes(g)))), out = { spots: [], values: {}, missing: [], ms: {} }, order = ["empty", "spike", "lights", "ignore", "dull", "play", "dash"]; keys.sort((a, b) => (order.indexOf(a) + 99 * (order.indexOf(a) < 0)) - (order.indexOf(b) + 99 * (order.indexOf(b) < 0)));
  return new Promise(done => { let live = 0; const next = () => { if (!keys.length && !live) return done(out); while (keys.length && live < (o.jobs || 4)) { const k = keys.shift(), t0 = Date.now(), tmp = path.join(require("os").tmpdir(), `gaps_${process.pid}_${k}.json`); live++;
        cp.execFile(process.execPath, [__filename, "measure", k, file, tmp], { windowsHide: true, timeout: 240000, env: { ...process.env, GDLM_HEAVY: "off" }, maxBuffer: 1e8 }, err => { live--; let r = null; try { r = JSON.parse(fs.readFileSync(tmp, "utf8")); fs.unlinkSync(tmp); } catch (e) {} out.ms[k] = Date.now() - t0;
          if (!r || r.skipped) { out.missing.push(...MEASURES[k].gaps); if (!o.quiet) console.log(`  !! ${k}: ${r ? r.skipped : "failed: " + String(err && (err.stderr || err.message)).trim().split("\n").filter(l => /Error|rror:/.test(l)).slice(0, 1)}`); }
          else { out.spots.push(...r.spots); Object.assign(out.values, r.values || {}); out.dur = out.dur || r.dur; if (!o.quiet) console.log(`  ${k.padEnd(7)} ${(out.ms[k] / 1000).toFixed(0).padStart(3)} s  ${MEASURES[k].gaps.map(g => g + " " + (r.values && r.values[g] != null ? Math.round(r.values[g] * 100) + "%" : r.spots.filter(s => s.gap === g).length)).join(", ")}`); } next(); }); } }; next(); }); }

const read = n => JSON.parse(fs.readFileSync(F(n), "utf8")), rounds = () => fs.existsSync(F("rounds.jsonl")) ? fs.readFileSync(F("rounds.jsonl"), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
// a gap's number in a round: a share as measured, else spots a minute
const valueOf = (g, r) => r && r.values[g.id] != null ? r.values[g.id] : null;
const show = (g, v) => v == null ? "not measured" : g.unit === "share" ? Math.round(v * 100) + "%" : g.unit === "min" ? v + " min" : (+v).toFixed(v < 1 ? 2 : 1) + " a minute";
function rank(gaps, R) { const lastOf = (id, skip = 0) => { const q = R.filter(r => r.values[id] != null); return q[q.length - 1 - skip]; };
  return gaps.map(g => { const a = lastOf(g.id), b = lastOf(g.id, 1), v = valueOf(g, a), over = v == null ? 2 : g.better === "more" ? (v >= g.goal ? 0 : Math.min(3, 1 + 2 * (g.goal - v) / g.goal)) : v <= g.goal ? 0 : Math.min(3, 1 + (v - g.goal) / (g.unit === "rate" ? 1 : g.unit === "min" ? g.goal : 0.2)); const was = valueOf(g, b);
    return { ...g, v, was, sameLevel: a && b && a.level === b.level, closed: over === 0, score: +(Math.sqrt(g.said) * over).toFixed(2), at: a && a.at }; }).sort((a, b) => b.score - a.score || b.said - a.said); }
function table(list) { const st = g => g.closed ? "closed" : g.v == null ? "**no measure yet**" : g.was == null || !g.sameLevel ? "open" : Math.abs(g.v - g.was) < 1e-9 ? "open, no change" : ((g.v < g.was) === (g.better !== "more")) ? "open, better" : "open, WORSE";
  return ["| # | area | where we are weak | now | round before | goal | state | what is being done |", "|---|---|---|---|---|---|---|---|"].concat(list.map((g, i) => `| ${g.closed ? "" : i + 1} | ${g.area} | ${g.title} | ${show(g, g.v)} | ${g.was == null || !g.sameLevel ? "" : show(g, g.was)} | ${g.goal == null ? "" : (g.better === "more" ? "over " : "under ") + show(g, g.goal)} | ${st(g)} | ${g.doing || "nobody on it"} |`)).join("\n"); }
function write() { const list = rank(read("gaps.json"), rounds()), f = path.join(ROOT, "GAPS.md"), T = table(list), s = fs.readFileSync(f, "utf8"), R = rounds(), last = R[R.length - 1]; fs.writeFileSync(f, s.replace(/<!-- ranked -->[\s\S]*<!-- \/ranked -->/, () => `<!-- ranked -->\n${last ? `Last round: ${last.level}, ${last.at.slice(0, 16).replace("T", " ")} UTC${last.note ? " (" + last.note + ")" : ""}. ${list.filter(g => g.closed).length} of ${list.length} closed.\n\n` : ""}${T}\n<!-- /ranked -->`)); return list; }
// the newest cold build and the newest one-section rebuild, from the build log (knowledge/timings/builds.jsonl)
function builds() { try { const R = fs.readFileSync(path.join(ROOT, "knowledge", "timings", "builds.jsonl"), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)).filter(r => r.secs && r.levelSecs), c = R.filter(r => r.cold && !(r.only || []).length).pop(), o = R.filter(r => (r.only || []).length === 1).pop(); return { build: c && +(c.secs / c.levelSecs).toFixed(1), fix: o && +(o.secs / 60).toFixed(1) }; } catch (e) { return {}; } }
const perMin = (r, g) => +((r.spots.filter(s => s.gap === g.id).length) / (r.dur / 60)).toFixed(2);

// his complaints on versions we still have: found = a spot of one of the gaps it names within SLACK s; chance = the share of the level such spots cover
const SLACK = 1.5;
function judge(c, r) { const S = r.spots.filter(s => c.gaps.includes(s.gap)), len = (c.to || c.t) - c.t, at = t => S.filter(s => t + len >= s.t - SLACK && t <= (s.to || s.t) + SLACK), hit = at(c.t), N = Math.max(1, Math.ceil((r.dur - len) * 4)); let cov = 0; for (let i = 0; i < N; i++) if (at(i / 4).length) cov++; return { hit: hit[0], chance: cov / N }; }

module.exports = { builds, MEASURES, measure, rank, table, judge, SLACK };
if (require.main === module) (async () => { const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a.splice(i, 2)[1] : null; }, note = arg("--note"), only = (x => x && x.split(","))(arg("--only")), from = +arg("--from") || 0, to = +arg("--to") || 1e9, dry = a.includes("--dry"), cmd = a[0], file = a[1];
  if (cmd === "measure") { const L = open(a[2]), r = await MEASURES[a[1]].run(a[2]); r.dur = +(L.end / TPS).toFixed(1); fs.writeFileSync(a[3], JSON.stringify(r)); process.exit(0); }
  if (cmd === "round" || cmd === "spots") { require("./heavy.js").claim(); console.log(`every measure on ${path.basename(file)}:`); const r = await measure(file, { only }), gaps = read("gaps.json"), name = id => (gaps.find(g => g.id === id) || { title: id }).title;
    if (cmd === "spots") { for (const s of r.spots.filter(s => (!only || only.includes(s.gap)) && s.t >= from && s.t <= to).sort((x, y) => x.t - y.t)) console.log(`${s.t.toFixed(2).padStart(7)} s  ${s.gap.padEnd(11)} ${s.text}`); return; }
    const values = {}; for (const g of gaps) if (r.values[g.id] != null) values[g.id] = r.values[g.id]; else if (Object.values(MEASURES).some(m => m.gaps.includes(g.id)) && !r.missing.includes(g.id)) values[g.id] = perMin(r, g);
    const git = (...x) => { try { return cp.execFileSync("git", x, { cwd: ROOT, windowsHide: true }).toString().trim(); } catch (e) { return ""; } }, line = { at: new Date().toISOString(), level: path.basename(file).replace(/\.(gdlvl|json\.gz)$/, ""), version: require("crypto").createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 10), commit: git("rev-parse", "--short", "HEAD"), note: note || "", dur: r.dur, values };
    const cr = rounds().filter(q => q.values.recall != null).pop(); if (cr) values.recall = cr.values.recall;
    const B = builds(); if (B.build != null) values.build = B.build; if (B.fix != null) values.fix = B.fix;
    if (dry) console.log(table(rank(gaps, rounds().concat(line)))); else { fs.appendFileSync(F("rounds.jsonl"), JSON.stringify(line) + "\n"); console.log(table(write())); } return; }
  if (cmd === "cases") { require("./heavy.js").claim(); const C = read("cases.json").filter(c => !only || only.includes(c.id) || only.includes(c.level)), W = process.env.GDLM_WORKBENCH || "/mnt/project-files/workbench/levels"; let hit = 0, n = 0, lost = 0, luck = 0, fresh = 0;
    for (const lv of [...new Set(C.map(c => c.level))]) { const f = fs.existsSync(path.join(ROOT, lv)) ? path.join(ROOT, lv) : path.join(W, lv), mine = C.filter(c => c.level === lv); if (!fs.existsSync(f)) { console.log(`-- ${lv}: not on this computer`); lost += mine.length; continue; }
      const r = await measure(f, { quiet: true, only: [...new Set(mine.flatMap(c => c.gaps))] }); console.log(`${lv} (${r.dur} s)`);
      for (const c of mine) { if (c.t > r.dur) { lost++; console.log(`  ??     ${c.t.toFixed(1).padStart(6)} s  "${c.words}": the old route stops earlier on today's physics`); continue; } const j = judge(c, r); n++; luck += j.chance; if (j.hit) hit++; if (c.first === undefined) { c.first = !!j.hit; fresh++; } console.log(`  ${j.hit ? "FOUND " : "missed"} ${c.t.toFixed(1).padStart(6)} s  "${c.words}"${j.hit ? " -> " + j.hit.gap + ": " + j.hit.text : ""}  (${Math.round(j.chance * 100)}% by chance)`); } }
    console.log(`${hit} of ${n} of his complaints found (${Math.round(100 * hit / n)}%), ${luck.toFixed(1)} expected by chance${lost ? ", " + lost + " could not be replayed" : ""}`); const F1 = C.filter(c => c.first != null); console.log(`at FIRST look, before the measures were changed for them: ${F1.filter(c => c.first).length} of ${F1.length} (${Math.round(100 * F1.filter(c => c.first).length / F1.length)}%), the honest number`);
    if (fresh && !dry && !only) fs.writeFileSync(F("cases.json"), JSON.stringify(C, null, 0).replace(/\},\{/g, "},\n{") + "\n");
    if (!dry && !only) { const line = { at: new Date().toISOString(), level: "cases", note: "his complaints", values: { recall: +(F1.filter(c => c.first).length / F1.length).toFixed(2) } }; fs.appendFileSync(F("rounds.jsonl"), JSON.stringify(line) + "\n"); } return; }
  console.log(table(write())); })().catch(e => { console.error("gaps: Error: " + (e.code === "MODULE_NOT_FOUND" ? e.message.split("\n")[0].replace(/.*'\.\/(.*)'.*/, "tools/$1 is not in this checkout") : e.stack)); process.exit(2); });
