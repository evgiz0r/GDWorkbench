// node tools/ladderstuck.js [--list rated|top1|ladder] [--watch] [--existing] [--only <id,id>]
//   A picture and a verdict for every ladder level that does not clear (Evgeni 2026-12-12: "can you show me pictures of the
//   places we are stuck, is it something about the search or timeout?"). For each failed row of local/demons/<list>.jsonl
//   (the newest row per level): tools/wallwhy.js on its raw solve (local/difficulty/c<id>.json: the death, the killer, moving
//   or not, gameplay triggers the sim does not model before it), tools/spotmap.js render() from 25 blocks before the stop
//   to 10 after, and a PNG of it by headless Edge / Chrome (a fresh temp profile) ->
//   local/shots/stuck/ladder/<id>_<name>.png, plus one line per level in local/shots/stuck/ladder/<list>.jsonl and a table in
//   local/shots/stuck/ladder/<list>.md. Verdict: SEARCH (the time cap ran out / it ended late still pushing -- the search),
//   PHYSICS (the search ended early on its own: every state died at one spot; with what killed it and what is unmodelled
//   before it). --watch: every minute until the ladder's run log has no running rung for 10 min (Ctrl+C to stop).
//   --existing: also levels of the list with no row this run but a raw solve from an earlier one (verdict from wallwhy alone).
//   Light: one replay per level, no heavy slot. Other people's levels: the pictures stay in local/, never committed.
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), OUTD = path.join(ROOT, "local", "shots", "stuck", "ladder");
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const LIST = opt("--list", "rated"), JL = path.join(ROOT, "local", "demons", LIST === "ladder" ? "ladder.jsonl" : LIST + ".jsonl");
const ONLY = opt("--only") ? new Set(opt("--only").split(",").map(Number)) : null;

function browser() {
  const c = [process.env.GDLM_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe", "/opt/pw-browsers/chromium", "/usr/bin/chromium"];
  return c.find(p => p && fs.existsSync(p));
}
function toPng(svgFile, png, W, H) {
  const b = browser(); if (!b) return false;
  const html = svgFile.replace(/\.svg$/, ".html");
  fs.writeFileSync(html, `<html><body style="margin:0;background:#14161c">${fs.readFileSync(svgFile, "utf8")}</body></html>`);
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "ladderstuck-"));
  spawnSync(b, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", `--user-data-dir=${prof}`, `--window-size=${W},${H}`,
    `--screenshot=${png}`, "file:///" + html.replace(/\\/g, "/")], { windowsHide: true, timeout: 60000 });
  try { fs.rmSync(prof, { recursive: true, force: true }); fs.unlinkSync(html); } catch (e) {}
  return fs.existsSync(png);
}
function wallwhy(id) {
  const r = spawnSync(process.execPath, [path.join(__dirname, "wallwhy.js"), "c" + id, "--json"], { cwd: ROOT, encoding: "utf8", windowsHide: true, timeout: 180000 });
  const line = (r.stdout || "").split("\n").reverse().find(l => l.trim().startsWith("{"));
  try { return JSON.parse(line); } catch (e) { return null; }
}
function verdict(row, w) {
  const hit = w && w.unmodelled ? w.unmodelled.filter(u => ![3009, 3010, 3014, 3015].includes(u.id)) : [];   // area fade / tint move no hitbox
  const un = hit.length ? hit.map(u => `${u.name} x${u.n}`).join(", ") : "";
  const kill = w && w.killer ? `${w.killer.name}${w.killer.triggers && w.killer.triggers.length ? " (moving)" : ""}` : (w && w.why) || (row && row.why) || "?";
  const search = row && (row.capped || /search/.test(row.cls || ""));
  let v;
  if (row && /physics/.test(row.cls || "")) v = `PHYSICS: search ended early on its own; killed by ${kill}${un ? "; unmodelled before it: " + un : ""}`;
  else if (search) v = `SEARCH: ${row.capped ? "time cap ran out" : "ended late still pushing"}; furthest death by ${kill}${un ? "; note unmodelled before it: " + un : ""}`;
  else v = `${un ? "PHYSICS? unmodelled before it: " + un + "; " : "?: "}killed by ${kill} (earlier run, no class)`;
  return v;
}
const safe = s => String(s).replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 40);
function doOne(l, row) {
  let raw = path.join(ROOT, "local", "difficulty", "c" + l.id + ".json");
  const rawp = raw.replace(/\.json$/, ".part.json");   // capped: the checkpoint's route, when newer than an old full solve
  if (fs.existsSync(rawp) && (!fs.existsSync(raw) || fs.statSync(rawp).mtimeMs > fs.statSync(raw).mtimeMs)) raw = rawp;
  const lvl = path.join(ROOT, "local", "community", l.id + ".gdlvl");
  if (!fs.existsSync(raw) || !fs.existsSync(lvl)) return { id: l.id, name: l.name, err: "no raw solve or level file" };
  const w = wallwhy(l.id);
  const x = w && w.x != null ? w.x : row && row.dieX;
  if (x == null) return { id: l.id, name: l.name, err: "no stop x (wallwhy found no death)" };
  const pct = row && row.pct != null ? row.pct : w && w.pct;
  const v = verdict(row, w);
  const title = `${l.name} (${l.id}) ${pct}% at x ${Math.round(x)} -- ${v}`.slice(0, 200);
  const S = require("./spotmap.js");
  const r = S.render(lvl, { x0: x - 25 * 30, x1: x + 10 * 30, route: raw, title });
  fs.mkdirSync(OUTD, { recursive: true });
  const base = path.join(OUTD, `${l.id}_${safe(l.name)}`), svg = base + ".svg", png = base + ".png";
  // the map draws objects where they START: a moved killer is somewhere else, so say where it came from
  let svgText = r.svg;
  if (w && w.killer && (w.killer.x < x - 25 * 30 || w.killer.x > x + 10 * 30 || (w.killer.triggers || []).length))
    svgText = svgText.replace("</svg>", `<text x="8" y="22" fill="#ffb86c" font-size="16">killer ${w.killer.name} is placed at x ${Math.round(w.killer.x)}, y ${Math.round(w.killer.y)}` +
      ` and moved by triggers (moved objects drawn dashed, where they are at the stop)</text></svg>`);
  fs.writeFileSync(svg, svgText);
  const ok = toPng(svg, png, r.W, r.H);
  return { id: l.id, name: l.name, tier: l.tier, pct, x: Math.round(x), block: w && w.block, verdict: v, png: ok ? png : null, svg, at: row ? row.at : null, earlier: !row,
    cls: row && row.cls, killer: w && w.killer ? { id: w.killer.id, name: w.killer.name, moving: !!(w.killer.triggers || []).length } : null,
    unmodelled: w && w.unmodelled ? w.unmodelled.map(u => ({ id: u.id, name: u.name, n: u.n })) : [] };
}
function list() {
  if (LIST === "rated") return require("../knowledge/levels/rated_ladder.json").levels;
  return null;
}
function rows() {
  const m = new Map(); if (!fs.existsSync(JL)) return m;
  for (const s of fs.readFileSync(JL, "utf8").split("\n")) { if (!s.trim()) continue; try { const r = JSON.parse(s); m.set(r.id, r); } catch (e) {} }
  return m;
}
const DONE = path.join(OUTD, LIST + ".jsonl"), MD = path.join(OUTD, LIST + ".md");
function load() { const m = new Map(); if (fs.existsSync(DONE)) for (const s of fs.readFileSync(DONE, "utf8").split("\n")) { try { const r = JSON.parse(s); m.set(r.id + "|" + (r.at || "earlier"), r); } catch (e) {} } return m; }
function writeMd(done) {
  const last = new Map(); for (const r of done.values()) { const o = last.get(r.id); if (!o || (!r.earlier && o.earlier) || (r.at || "") > (o.at || "")) last.set(r.id, r); }
  let md = `# Where the ${LIST} ladder is stuck (${new Date().toISOString().slice(0, 16)}Z)\n\n| level | % | stop x | verdict | picture |\n|---|---|---|---|---|\n`;
  for (const r of last.values()) md += `| ${r.name} (${r.id})${r.earlier ? " (earlier run)" : ""} | ${r.pct ?? "-"} | ${r.x ?? "-"} | ${r.verdict || r.err} | ${r.png || "-"} |\n`;
  fs.writeFileSync(MD, md);
}
function pass(existing) {
  const done = load(), R = rows(), L = list() || [...R.values()].map(r => ({ id: r.id, name: r.name, tier: r.tier }));
  let n = 0;
  for (const l of L) {
    if (ONLY && !ONLY.has(l.id)) continue;
    const row = R.get(l.id);
    if (row && row.ok) continue;
    if (!row && !existing) continue;
    const key = l.id + "|" + (row ? row.at : "earlier");
    if (done.has(key) && (done.get(key).png || done.get(key).tries >= 3)) continue;   // a picture that failed is tried again (3 times)
    const tries = done.has(key) ? (done.get(key).tries || 1) + 1 : 1;
    if (!row && [...done.keys()].some(k => k.startsWith(l.id + "|"))) continue;
    const r = doOne(l, row); if (r.err && !row) continue; r.tries = tries;
    done.set(key, r); fs.mkdirSync(OUTD, { recursive: true }); fs.appendFileSync(DONE, JSON.stringify(r) + "\n"); n++;
    console.log(`${r.name} (${r.id}): ${r.pct ?? "-"}% x ${r.x ?? "-"} -- ${r.verdict || r.err}  ${r.png || ""}`);
  }
  writeMd(done);
  return n;
}
// --rank: the physics gaps ranked -- every unmodelled gameplay trigger kind by how many stuck stops it comes before (levels
// where it appears before the stop, the PHYSICS / SEARCH split, how many copies), plus the killers (moving or not). A stop
// whose row has no stored trigger list is read again with wallwhy.
const MODELLED_NOW = new Set([3619, 3620, 1814, 3008, 3016, 3032, 3033, 2066, 2899, 3641, 1812, 1595]);   // modelled (or not single-attempt gameplay) since rows were stored (Run 10-12; tools/wallwhy.js MODELLED)
function rank() {
  const last = new Map();
  for (const r of load().values()) { if (r.err) continue; const o = last.get(r.id); if (!o || (r.at || "") > (o.at || "")) last.set(r.id, r); }
  const T = {}, K = { moving: 0, still: 0 };
  for (const r of last.values()) {
    let un = r.unmodelled, kil = r.killer;
    if (!un) { const w = wallwhy(r.id); un = w && w.unmodelled ? w.unmodelled : []; kil = w && w.killer ? { moving: !!(w.killer.triggers || []).length } : null; }
    const phys = /^PHYSICS/.test(r.verdict || "");
    if (kil) K[kil.moving ? "moving" : "still"]++;
    for (const u of un) { if ([3009, 3010, 3014, 3015].includes(u.id) || MODELLED_NOW.has(u.id)) continue;   // rows stored before a trigger was modelled
      const t = T[u.id] || (T[u.id] = { id: u.id, name: u.name, levels: 0, physics: 0, search: 0, copies: 0, names: [] });
      t.levels++; t.copies += u.n; phys ? t.physics++ : t.search++; t.names.push(r.name); }
  }
  const rows = Object.values(T).sort((a, b) => b.levels - a.levels || b.physics - a.physics);
  let md = `# Physics gaps before the ${LIST} ladder's stuck stops (${new Date().toISOString().slice(0, 16)}Z)\n\n${last.size} stuck levels; killer moving ${K.moving}, static ${K.still}.\n\n| trigger | id | stops it precedes | physics / search | copies | levels |\n|---|---|---|---|---|---|\n`;
  for (const t of rows) md += `| ${t.name} | ${t.id} | ${t.levels} | ${t.physics} / ${t.search} | ${t.copies} | ${t.names.join(", ")} |\n`;
  fs.writeFileSync(path.join(OUTD, LIST + "_gaps.md"), md); console.log(md);
}
if (require.main === module && args.includes("--rank")) { rank(); process.exit(0); }
if (require.main === module) {
  pass(args.includes("--existing"));
  if (args.includes("--watch")) {
    let quiet = 0;
    const t = setInterval(() => {
      pass(false);
      const sum = path.join(ROOT, "local", "demons", LIST + "_summary.md");
      const running = fs.existsSync(sum) && /\nnow: /.test(fs.readFileSync(sum, "utf8"));
      quiet = running ? 0 : quiet + 1; if (quiet >= 10) { clearInterval(t); console.log("ladder idle 10 min: done"); }
    }, 60000);
  }
}
module.exports = { doOne, verdict };
