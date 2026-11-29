// node [--max-old-space-size=3000] tools/teleportkeys.js [--json out.json] [--ids 3022,2902,2064,747]
// Read-only key census of GD 2.2's teleport objects on every level on this PC: the 22 main levels, local/community/*.gdlvl,
// the save's created levels (CCLocalLevels) and its online levels that carry a level string (CCGameManager GLM_03), and
// our levels/. Per id: levels / objects, every key with its count and most common values; for 3022 / 2902 also what the
// target group (key 51) holds and where it lies from the source (dx, dy), and how 3022 is fired. Numbers only (prints,
// never writes level data). Levels are scanned one by one (holding all of them ran out of heap). Results: knowledge/teleport_keys.md.
const fs = require("fs"), path = require("path"), crypto = require("crypto"), zlib = require("zlib");
const R = path.join(__dirname, "..");
const corpus = require("./corpus.js");
const { GD, unpack } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const IDS = arg("--ids", "3022,2902,2064,747").split(",").map(Number);
const seen = new Set(), counts = {};
const out = {};
for (const id of IDS) out[id] = { levels: 0, objects: 0, bySrc: {}, keys: {}, target: {}, d: [], fired: {}, perLevel: [] };
const groupsOf = (o) => (o.props["57"] || "").split(".").filter(Boolean).map(Number);

function scan(L) {
  let byG = null;
  for (const id of IDS) {
    const os = L.objects.filter((o) => o.id === id);
    if (!os.length) continue;
    const r = out[id]; r.levels++; r.objects += os.length; r.bySrc[L.src] = (r.bySrc[L.src] || 0) + 1; r.perLevel.push(os.length);
    for (const o of os) {
      for (const [k, v] of Object.entries(o.props)) {
        if (k === "1" || k === "2" || k === "3") continue;
        const e = r.keys[k] || (r.keys[k] = { n: 0, vals: {} }); e.n++; e.vals[v] = (e.vals[v] || 0) + 1;
      }
      if (o.props["51"] === undefined || L.src === "ours") continue;
      if (!byG) { byG = new Map(); for (const t of L.objects) for (const g of groupsOf(t)) { if (!byG.has(g)) byG.set(g, []); byG.get(g).push(t); } }
      const t = byG.get(+o.props["51"]) || [];
      const kind = t.length === 0 ? "nothing" : [...new Set(t.map((x) => x.id))].length === 1 ? "id " + t[0].id : "mixed";
      r.target[kind] = (r.target[kind] || 0) + 1;
      if (t.length) r.d.push([t[0].x - o.x, t[0].y - o.y]);
      const how = o.props["62"] === "1" ? "spawn" : o.props["11"] === "1" ? "touch" : "x-cross";
      r.fired[how] = (r.fired[how] || 0) + 1;
    }
  }
}
function add(name, src, objects) {
  const h = crypto.createHash("md5").update(objects.length + ":" + objects.slice(0, 50).map((o) => o.id + "," + o.x + "," + o.y).join(";")).digest("hex");
  if (seen.has(h)) return; seen.add(h); counts[src] = (counts[src] || 0) + 1;
  scan({ name, src, objects });
}
function walk(d, src) {
  if (!fs.existsSync(d)) return;
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f), st = fs.statSync(p);
    if (st.isDirectory()) walk(p, src);
    else if (f.endsWith(".gdlvl")) try { add(path.relative(R, p), src, corpus.file(p).objects); } catch (e) {}
  }
}
for (let n = 1; n <= 22; n++) try { const l = corpus.official(n); add(l.name, "official", l.objects); } catch (e) {}
walk(path.join(R, "local", "community"), "community");
try { for (const l of corpus.mine()) add(l.name, "save-local", l.objects); } catch (e) { console.error("save (created levels):", e.message); }
try {
  const xml = require("./save_stats.js").readSave(path.join(require("./gdpaths.js").SAVE, "CCGameManager.dat"));
  const a = xml.indexOf("<k>GLM_03</k>"), end = xml.indexOf("<k>GLM_", a + 10);
  const re = /<k>k4<\/k><s>([^<]+)<\/s>/g; re.lastIndex = Math.max(a, 0); let m;
  while (a >= 0 && (m = re.exec(xml)) && (end < 0 || m.index < end)) try { add("online", "save-online", GD.parseLevel(unpack(m[1])).objects); } catch (e) {}
} catch (e) { console.error("save (online levels):", e.message); }
walk(path.join(R, "levels"), "ours");

console.log("levels scanned:", JSON.stringify(counts));
const q = (a, p) => a[Math.floor(p * (a.length - 1))];
for (const id of IDS) {
  const r = out[id];
  console.log(`\n== ${id}: ${r.objects} objects in ${r.levels} levels ${JSON.stringify(r.bySrc)}; per level ${JSON.stringify(r.perLevel.sort((a, b) => a - b))}`);
  for (const [k, e] of Object.entries(r.keys).sort((a, b) => b[1].n - a[1].n)) {
    e.top = Object.entries(e.vals).sort((a, b) => b[1] - a[1]).slice(0, 6); e.distinct = Object.keys(e.vals).length; delete e.vals;
    console.log(`  key ${k.padEnd(4)} ${String(e.n).padStart(5)}  distinct ${String(e.distinct).padStart(4)}  ${e.top.map(([v, c]) => v + " x" + c).join(", ")}`);
  }
  if (r.d.length) {
    const dx = r.d.map((a) => a[0]).sort((a, b) => a - b), dy = r.d.map((a) => a[1]).sort((a, b) => a - b), n = r.d.length;
    const f = (c) => (r.d.filter(c).length / n).toFixed(2);
    console.log("  target group holds:", JSON.stringify(Object.entries(r.target).sort((a, b) => b[1] - a[1]).slice(0, 12)));
    console.log("  fired by:", JSON.stringify(r.fired));
    console.log(`  target - source (n ${n}): dx p10/50/90 ${q(dx, .1)} / ${q(dx, .5)} / ${q(dx, .9)}, dy ${q(dy, .1)} / ${q(dy, .5)} / ${q(dy, .9)}; ` +
      `dx 0: ${f((a) => Math.abs(a[0]) < 1)}, |dx|<=60: ${f((a) => Math.abs(a[0]) <= 60)}, back (dx<-60): ${f((a) => a[0] < -60)}, ahead (dx>60): ${f((a) => a[0] > 60)}, up: ${f((a) => a[1] > 0)}, down: ${f((a) => a[1] < 0)}`);
  }
  delete r.d;
}
if (arg("--json")) fs.writeFileSync(arg("--json"), JSON.stringify(out, null, 1));
