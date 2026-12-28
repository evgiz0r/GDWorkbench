// node tools/top1table.js [--now local/demons/top1_1227] [--replay <replay.jsonl>] [--then local/demons/top1.jsonl] [--until 2026-12-04] [--out knowledge/ladder/top1.md]
//   The Top 1 race as one table, all 44 levels on the servers, oldest first: how far the solver got then and gets now, whether a beam gets past the
//   stop (tools/beamroute.js's last line, kept as <now>/beam_<id>.txt: SEARCH or STUCK), what kills it, and how the plays in real GD ended.
//   Reads result files only (nothing solved); names and numbers, no level data. Run it again whenever a result lands.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const NOW = path.resolve(arg("--now", path.join(R, "local", "demons", "top1_1227"))), OUT = path.resolve(arg("--out", path.join(R, "knowledge", "ladder", "top1.md"))), UNTIL = arg("--until", "2026-12-04");
const rows = f => fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [], last = (l, ok = () => true) => { const m = new Map(); for (const r of l) if (ok(r)) m.set(r.id, r); return m; };
const then = last(rows(path.resolve(arg("--then", path.join(R, "local", "demons", "top1.jsonl")))), r => r.at < UNTIL), solved = last(rows(path.join(NOW, "top1.jsonl"))), mend = last(rows(path.join(NOW, "mend.jsonl")));
if (then.has(167264)) then.set(167264, { ...then.get(167264), ok: true });   // Heaven And Hell: cleared on 2026-12-03 by a resume that wrote no line (DIFFICULTY.md)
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
