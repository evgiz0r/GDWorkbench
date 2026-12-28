// node tools/top1table.js [--now local/demons/top1_1227] [--replay <replay.jsonl>] [--then local/demons/top1.jsonl] [--until 2026-12-04] [--out knowledge/ladder/top1.md]
//   The Top 1 race as one table, all 44 levels on the servers, oldest first: how far the solver got then and gets now, whether a beam gets past the
//   stop (tools/beamroute.js's last line, kept as <now>/beam_<id>.txt: SEARCH or STUCK), what kills it, and how the plays in real GD ended.
//   Reads result files only (nothing solved); names and numbers, no level data. Run it again whenever a result lands.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const NOW = path.resolve(arg("--now", path.join(R, "local", "demons", "top1_1227"))), OUT = path.resolve(arg("--out", path.join(R, "knowledge", "ladder", "top1.md"))), UNTIL = arg("--until", "2026-12-04");
const rows = f => fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [], last = (l, ok = () => true) => { const m = new Map(); for (const r of l) if (ok(r)) m.set(r.id, r); return m; };
const then = last(rows(path.resolve(arg("--then", path.join(R, "local", "demons", "top1.jsonl")))), r => r.at < UNTIL), solved = last(rows(path.join(NOW, "top1.jsonl"))), mend = last(rows(path.join(NOW, "mend.jsonl")));
if (then.has(167264)) then.set(167264, { ...then.get(167264), ok: true });   // Heaven And Hell: cleared on 2026-12-03 by a resume that wrote no line (DIFFICULTY.md)
// --best <rows.jsonl> --push <results.jsonl,...>: the short form after a race: rows = the furthest saved route per level replayed on today's rules ({id, state: clean | skips |
// dies, pct, why, mode, block}), push = tools/pushon.js results ({id, from, to, done}): a level five minutes got further in is SEARCH, one it did not is STUCK
if (arg("--best")) {
  const zlib = require("zlib"), BR = path.join(R, "local", "ladder", "gdruns"), best = last(rows(path.resolve(arg("--best")))), push = last((arg("--push", "")).split(",").filter(Boolean).flatMap(f => rows(path.resolve(f))));
  const G = require("./ladderreplay.js").gdPlays(), HAND = (() => { try { return JSON.parse(fs.readFileSync(path.join(R, "knowledge", "ladder", "top1_walls.json"), "utf8")); } catch (e) { return {}; } })();
  const L = require("../knowledge/levels/demonlist_top1.json").levels.filter(l => l.kind === "top1" && l.onServer !== false).reverse(), N = { clean: 0, skips: 0, dies: 0, gd: 0, then: 0 }, out = [];
  const reach = (id, r, endX) => { try { const t = zlib.gunzipSync(fs.readFileSync(path.join(BR, `${id}.${r}.tsv.gz`))).toString().trim().split("\n"), x = Math.max(...t.slice(-1)[0].split("\t").slice(1, 2).map(Number)); return x > 0 && endX ? Math.min(99.9, 100 * x / endX) : null; } catch (e) { return null; } };
  for (const l of L) {
    const r = best.get(l.id) || {}, p = push.get(l.id), g = G.get(l.id) || [], won = g.some(q => q.outcome === "cleared"), t = then.get(l.id), endX = r.block && r.pct ? r.block * 30 / (r.pct / 100) : 0;
    N[r.state] = (N[r.state] || 0) + 1; if (won) N.gd++; if (t && t.ok) N.then++;
    const far = Math.max(0, ...g.map(q => reach(l.id, q.route, endX) || 0)), now = won || r.state === "clean" ? "**clear**" : r.state === "skips" ? "to the end, leaves a portal out" : r.pct + " %";
    const v = won || r.state !== "dies" ? "" : !p ? "not pushed" : p.to > p.from + 0.3 ? `SEARCH (${p.from} -> ${p.to} % in 5 min)` : "STUCK (5 min, no way past)";
    out.push(`| ${l.name} | ${(l.uploaded || "").match(/\d{4}/) || ""} | ${t ? (t.ok ? "clear" : t.pct + " %") : "-"} | ${now} | ${won ? "**yes**" : g.length ? `died${far ? ", best " + far.toFixed(0) + " %" : ""}` : "-"} | ${v} | ${[r.state === "dies" && !won ? `block ${r.block}: ${r.mode}, ${r.why}` : "", won ? "" : HAND[l.id] || ""].filter(Boolean).join("; ")} |`);
  }
  fs.writeFileSync(OUT, `# The Top 1 race: every former number 1 demon still on the servers, oldest first

Written by \`node tools/top1table.js --best ... --push ...\` (${new Date().toISOString().slice(0, 10)}); numbers only. "Then" = 2026-12-03 (DIFFICULTY.md "The Top 1 ladder").
**Cleared in real GD: ${N.gd} of ${L.length}.** In the simulation ${N.clean} are clear on today's rules, ${N.skips} more reach the end but leave a portal out, ${N.dies} stop on the way (${N.then} were counted clear then, most of them wrongly: GD killed them).
"Simulation" is not GD: a clear counts only in the "real GD" column. SEARCH = five minutes got further, so the way is there and more search or a better one helps;
STUCK = five minutes found no way past: look at the physics there, or at a window of a tick or two.

| level | year | then | simulation now | real GD | verdict | where it stops, and why |
|---|---|---|---|---|---|---|
` + out.join("\n") + "\n"); console.log(JSON.stringify(N)); process.exit(0);
}
const rep = last(rows(path.resolve(arg("--replay", path.join(NOW, "replay.jsonl"))))), gd = require("./ladderreplay.js").gdPlays();
const list = require("../knowledge/levels/demonlist_top1.json").levels.filter(l => l.kind === "top1" && l.onServer !== false).reverse();
const beam = id => { const f = path.join(NOW, `beam_${id}.txt`); if (!fs.existsSync(f)) return null; const t = fs.readFileSync(f, "utf8").split(/\r?\n/).filter(l => /^(SEARCH|STUCK)/.test(l)).pop(); return t || "no verdict"; };
// what kills the best beam route (the last run's furthest round), plus a line by hand for the levels looked at: knowledge/ladder/top1_walls.json {id: text}
const HAND = (() => { try { return JSON.parse(fs.readFileSync(path.join(R, "knowledge", "ladder", "top1_walls.json"), "utf8")); } catch (e) { return {}; } })();
const bests = id => fs.existsSync(NOW) ? fs.readdirSync(NOW).filter(f => new RegExp(`^beam\\d*_${id}\\.txt$`).test(f)).flatMap(f => fs.readFileSync(path.join(NOW, f), "utf8").split(/\r?\n/)).map(l => /^round \d+: ([\d.]+)% block ([\d.]+) y -?\d+ (\w+) (.*)/.exec(l)).filter(Boolean).sort((a, b) => b[1] - a[1])[0] : null;
const wall = id => { const b = bests(id); return [b ? `block ${b[2]}: ${b[3]}, ${b[4]}` : "", HAND[id] || ""].filter(Boolean).join("; "); };
let passBy = 0, tried = 0, clear = 0, thenClear = 0, inGd = 0; const out = [];
for (const l of list) {
  const t = then.get(l.id), s = solved.get(l.id), r = rep.get(l.id), m = mend.get(l.id), b = beam(l.id);
  const ok = (r && r.state === "clean") || (m && m.ok) || (s && s.ok && !s.skips); const by = !ok && r && r.state === "skips"; let pct = ok ? 100 : Math.max(0, ...[s && s.pct, m && m.pct, !s && r && r.state === "dies" ? r.pct : 0].filter(Number.isFinite));
  const top = bests(l.id), past = top && +top[1] > pct + 0.1 ? [0, top[1]] : null, g = (gd.get ? gd.get(l.id) || gd.get(String(l.id)) : gd[l.id]) || [], gc = g.some(q => q.outcome === "cleared");
  if (s || r || m) tried++; if (ok) clear++; if (by) passBy++; if (t && t.ok) thenClear++; if (gc) inGd++;
  const W = wall(l.id), why = ok ? "-" : by ? "a portal the solver took for a decoy: a GD play decides" : (s && (s.why || (s.capped ? "time cap (5 min)" : ""))) || (m && (m.stop2 || m.stop)) || (r && r.why) || (s || r ? "?" : "not run yet");
  out.push(`| ${l.name} | ${(l.uploaded || "").match(/\d{4}/) || ""} | ${t ? (t.ok ? "clear" : t.pct + " %") : "-"} | ${ok ? "**clear**" : by ? "to the end, passes a portal by" : s || r || m ? pct + " %" : "-"} | ${ok ? "-" : !b ? "" : past ? `SEARCH, a beam gets to ${past[1]} %` : /^STUCK/.test(b) ? "STUCK" : /^SEARCH/.test(b) ? "SEARCH, no further" : b} | ${ok || by ? why : W || why} | ${gc ? "**yes**" : g.length ? "died" : ok || by ? "not played" : "-"} |`);
}
const head = `# The Top 1 race: every former number 1 demon still on the servers, oldest first

Written by \`node tools/top1table.js\` (${new Date().toISOString().slice(0, 10)}); numbers only. "Then" = 2026-12-03 (DIFFICULTY.md "The Top 1 ladder"), "now" = today's physics, 5 minutes a level.
A clear here is one in the SIMULATION with every portal taken; "clear in GD" is a play of it in the real game. SEARCH = a beam of routes gets past the
stop, so the way is there and the solver lost it; STUCK = it does not: look at the physics there, or at a window of a tick or two.

**Clear in the simulation: ${tried < list.length ? `${clear} of the ${tried} tried so far (${list.length - tried} still to run)` : `${clear} of ${list.length} now`}, ${thenClear} of ${list.length} then.${passBy ? ` ${passBy} more reach the end but pass a portal by (counted as clears then).` : ""} Clear in real GD: ${inGd}.**

| level | year | then | now | beam | what stops it | clear in GD |
|---|---|---|---|---|---|---|
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, head + out.join("\n") + "\n"); console.log(`${clear} of ${tried} tried clear in the simulation (${thenClear} then), ${inGd} in GD -> ${path.relative(R, OUT)}`);
