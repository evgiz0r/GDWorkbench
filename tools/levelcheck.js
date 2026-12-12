// node tools/levelcheck.js [<file.gdlvl> ... | --list rated | --dir local/community] [--json]
//   Is a downloaded level file complete, and how much of it does our sim know (Evgeni 2026-12-12: "the levels we are playing
//   have all the required object count?"): the record's k48 (object count GD stored) against the objects parsed from the
//   level string, an empty / truncated level string, the record's game version (k17 / k50), and the object ids lib/objects.js
//   does not know (by count; an unknown id is drawn as nothing and never collides in the sim). Light: no solve.
//   Prints one line per level: OK / MISMATCH / EMPTY / BAD, parsed vs k48, unknown ids, and a total.
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const O = require("../lib/objects.js");
const ROOT = path.join(__dirname, "..");
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };

// lib/objects.js info() caches every id it knows (own table, GD 2.2's deco list, OpenGD's table) in OBJECTS; an id none of
// them has falls through to "decoration" uncached -- that fall-through is what "unknown" means here
function known(id) { O.objInfo(id); return !!O.OBJECTS[id]; }
function check(file) {
  const out = { file: path.basename(file) };
  try {
    const r = readGdlvl(file), rec = r.rec || r.record;
    const get = k => { try { return GD.getField(rec, k); } catch (e) { return undefined; } };
    out.name = get("k2"); out.k48 = +(get("k48") || 0) || null; out.k17 = get("k17"); out.k50 = get("k50");
    if (!r.levelStr || r.levelStr.length < 10) { out.state = "EMPTY"; return out; }
    out.parsed = r.level.objects.length;
    const unk = {};
    for (const o of r.level.objects) if (known(o.id) === false) unk[o.id] = (unk[o.id] || 0) + 1;
    out.unknown = unk; out.unknownN = Object.values(unk).reduce((a, b) => a + b, 0);
    // GD's k48 counts every object; a file whose string parses to far fewer was cut short
    out.state = out.k48 && Math.abs(out.k48 - out.parsed) > Math.max(2, out.k48 * 0.01) ? "MISMATCH" : "OK";
  } catch (e) { out.state = "BAD"; out.err = String(e.message || e).slice(0, 120); }
  return out;
}
if (require.main === module) {
  let files = args.filter(a => a.endsWith(".gdlvl"));
  if (opt("--list") === "rated") files = require("../knowledge/levels/rated_ladder.json").levels.map(l => path.join(ROOT, "local", "community", l.id + ".gdlvl")).filter(f => fs.existsSync(f));
  if (opt("--list") === "gauntlets") files = [...new Set(require("../knowledge/levels/gauntlets.json").gauntlets.flatMap(g => g.levels))].map(id => path.join(ROOT, "local", "community", id + ".gdlvl")).filter(f => fs.existsSync(f));
  if (opt("--dir")) files = fs.readdirSync(opt("--dir")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(opt("--dir"), f));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const rows = files.map(check);
  if (args.includes("--json")) { console.log(JSON.stringify(rows)); process.exit(0); }
  const tot = {};
  for (const r of rows) {
    tot[r.state] = (tot[r.state] || 0) + 1;
    const u = r.unknown ? Object.entries(r.unknown).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}x${v}`).join(" ") : "";
    console.log(`${r.state.padEnd(8)} ${String(r.name || r.file).slice(0, 28).padEnd(28)} parsed ${r.parsed ?? "-"} k48 ${r.k48 ?? "-"} ver ${r.k17 ?? "-"}/${r.k50 ?? "-"}  unknown ${r.unknownN ?? 0}${u ? " (" + u + ")" : ""}${r.err ? " " + r.err : ""}`);
  }
  console.log("total:", JSON.stringify(tot));
}
module.exports = { check };
