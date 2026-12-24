#!/usr/bin/env node
// Usage: node tools/genreject.js [typebuild log | jsonl ...] [--json]   (no file: knowledge/genissues/rejects.jsonl)
// Why typebuild throws seeds away, per section type (Evgeni 2026-12-01: "if the generation is bad and we keep throwing it
// will not converge if we dont improve the generator"). Every seed typebuild tries is scored down by named terms (empty ends,
// too easy for its tier, facing spikes taken out, lazy slides, top hug, flat flight, seams, spam, low / high cps, tight,
// flies around); this counts, per type, how often each term hits and what it costs, so the worst one is moved INTO the
// generator (sectiongen) and first tries pass. Sources: typebuild's own jsonl (local/genreject/results.jsonl, one line per
// seed, written as the build goes) or old typebuild logs (parsed from their seed lines). No args = the jsonl.
const fs = require("fs"), path = require("path");
const JSONL = path.join(__dirname, "..", "local", "genreject", "results.jsonl");
// THE COMMITTED LOG (Evgeni 2026-12-01: "we need to store all those issues and come back to the generator", "same for throwing
// things due to quality"): every seed typebuild scores (kind "seed"), every section it rerolls (kind "reroll": the join check
// found no way, or the fixers patched it) and every section the post-build fixers patched (kind "patch") -> one compact line
// in knowledge/genissues/rejects.jsonl (merge=union), so the ranking survives this PC and every session adds to it.
// tools/genissues.js ranks these with the play-test issues (GENERATOR_ISSUES.md).
const COMMITTED = path.join(__dirname, "..", "knowledge", "genissues", "rejects.jsonl");
function record(row) {
  const r = Object.assign({ at: new Date().toISOString(), kind: "seed" }, row);
  for (const f of [JSONL, COMMITTED]) try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, JSON.stringify(f === COMMITTED ? compact(r) : r) + "\n"); } catch (e) {}
}
const compact = r => ({ at: r.at, kind: r.kind, level: r.level || null, sec: r.sec, type: r.type, mode: r.mode, tier: r.tier, seed: r.seed, ok: r.ok,
  terms: (r.terms || []).map(x => typeof x === "string" ? x : (x.v === 1 || x.v === true ? x.name : x.name + "=" + (typeof x.v === "number" ? +x.v.toFixed(2) : String(x.v).slice(0, 40)))) });
const TERMS = [   // [name, test on a log line] -- the same names typebuild writes in its jsonl
  ["fail", /: no \(/], ["empty ends", /: empty [0-9.]+ s at its start/], ["too easy", /tiers under |, too easy \(/], ["too hard", /tiers over |, too hard \(/],
  ["facing spikes", /spike\(s\) pointing into a platform -> taken out/], ["slide blocked", /spike on the (release|hold) slide/],
  ["lazy slide", /: (release|hold) skips [0-9]/], ["top hug", /flies the top quarter/], ["flat flight", /flies level/],
  ["seam in", /comes in [0-9]+ rows from where/], ["seam out", /leaves at row .* can come in/], ["spam", /chain\(s\) of 3 presses/],
  ["flies around", /flies around the structure/], ["timing knob", /timing knob/], ["genscore ground", /genscore .*ground -/],
  ["genscore flat", /genscore .*flat -/], ["genscore lowcps", /genscore .*lowcps -/], ["genscore dead", /genscore .*dead -/],
  ["no way through", /join check found no way through/]];
function fromLog(txt) {
  const seeds = new Map(), out = []; let n = 0;
  for (const l of txt.split("\n")) {
    const m = l.match(/^\s+s(\d+) (?:([a-z0-9-]+) )?seed (\d+): (.*)$/); if (!m) continue;
    const k = m[1] + "/" + m[3]; if (!seeds.has(k)) seeds.set(k, { sec: +m[1], seed: +m[3], type: null, hits: new Set(), run: n });
    const q = seeds.get(k); if (m[2]) q.type = m[2];
    for (const [name, re] of TERMS) if (re.test(l)) q.hits.add(name);
    if (/^solves/.test(m[4]) || /^no \(/.test(m[4])) { q.done = true; n++; } }
  for (const q of seeds.values()) if (q.type) out.push({ type: q.type, sec: q.sec, seed: q.seed, terms: [...q.hits] });
  return out; }
function load(files) {
  const rows = []; for (const f of files) { if (!fs.existsSync(f)) continue; const t = fs.readFileSync(f, "utf8");
    if (/\.jsonl$/.test(f)) t.split("\n").filter(Boolean).forEach(l => { try { rows.push(JSON.parse(l)); } catch (e) {} });
    else rows.push(...fromLog(t)); }
  return rows; }
function tally(rows) {
  const T = {}; for (const r of rows) { if (r.kind && r.kind !== "seed") continue; const t = T[r.type] = T[r.type] || { seeds: 0, clean: 0, picked: 0, terms: {} }; t.seeds++;
    if (r.picked) t.picked++; const ts = (r.terms || []).map(x => typeof x === "string" ? x.replace(/=.*$/, "") : x.name); if (!ts.length) t.clean++;
    for (const x of ts) t.terms[x] = (t.terms[x] || 0) + 1; }
  return T; }
function print(T) {
  const all = {}; let N = 0, C = 0;
  for (const [type, t] of Object.entries(T).sort((a, b) => b[1].seeds - a[1].seeds)) { N += t.seeds; C += t.clean;
    const top = Object.entries(t.terms).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(100 * v / t.seeds)}%`);
    for (const [k, v] of Object.entries(t.terms)) all[k] = (all[k] || 0) + v;
    console.log(`${type.padEnd(14)} ${String(t.seeds).padStart(4)} seeds, clean first try ${Math.round(100 * t.clean / t.seeds)}%: ${top.join(", ")}`); }
  console.log(`ALL            ${N} seeds, clean ${Math.round(100 * C / Math.max(1, N))}%: ` + Object.entries(all).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(100 * v / N)}%`).join(", ")); }
// rerolls and patches by reason and type (the seed tally above is per seed tried)
function events(rows) { const E = {}; for (const r of rows) { if (!r.kind || r.kind === "seed") continue;
  for (const x of r.terms || []) { const t = typeof x === "string" ? x.replace(/=.*$/, "") : x.name, v = typeof x === "string" ? +(x.split("=")[1] || 1) : +x.v || 1;
    const k = r.kind + ": " + t, e = E[k] = E[k] || { n: 0, sum: 0, types: {} }; e.n++; e.sum += v; e.types[r.type] = (e.types[r.type] || 0) + v; } }
  return E; }
module.exports = { fromLog, load, tally, events, record, TERMS, JSONL, COMMITTED };
if (require.main === module) { const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--"));
  const rows = load(files.length ? files : [fs.existsSync(COMMITTED) ? COMMITTED : JSONL]), T = tally(rows), E = events(rows);
  if (a.includes("--json")) return console.log(JSON.stringify({ seeds: T, events: E }, null, 1));
  print(T); for (const [k, e] of Object.entries(E).sort((x, y) => y[1].n - x[1].n)) console.log(`${k}: ${e.n} time(s), ${e.sum} in all (${Object.entries(e.types).map(([t, n]) => t + " " + n).join(", ")})`); }
