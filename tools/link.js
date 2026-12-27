// node tools/link.js <level file | base | name> [--t 40] [--both] [--md]
// The link that opens a level in the workbench viewer (WORKBENCH.md, `link:workbench`), at a moment with --t.
// Every session that names a level in a report gives it (CLAUDE.md). The page lists every level any thread put
// (tools/wip.js put -> tools/workbench.js putRow), newest version first; the link is <page>#<base>[--t<s>][--both].
// --both: opened as game + layout, the layout playing along under the game.
// --md: one markdown line [base](link) for a chat report. (Until 2026-12-14 this printed the phone viewer and the
// localhost viewer; both are retired: Evgeni found them unworkable.)
const path = require("path");
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const clean = b => String(b).replace(/[^\w.-]+/g, "_");
function links(w, o = {}) {
  const base = clean(path.basename(String(w)).replace(/\.(gdlvl|json(\.gz)?)$/, ""));
  const t = o.t != null && o.t !== "" ? +o.t : 0;
  const hash = "#" + base + (t ? "--t" + t : "") + (o.both ? "--both" : "");
  let page = null; try { page = require("./privlinks.js").get("workbench"); } catch (e) {}
  return { level: { base }, url: (page || "link:workbench") + hash, hash };
}
module.exports = { links };
if (require.main === module) {
  if (!args.length || args[0].startsWith("--")) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const r = links(args[0], { t: opt("--t"), both: args.includes("--both") });
  console.log(args.includes("--md") ? `[${r.level.base}](${r.url})` : r.url);
}
