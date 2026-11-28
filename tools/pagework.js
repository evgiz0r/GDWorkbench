// node tools/pagework.js thumb <image> <out.jpg> [--crop x,y,w,h]   -- the 480 px JPEG to upload as the page's asset (preferred)
// node tools/pagework.js doc --tab <pieces|designs|themes|effects> --title "..." --state <doing|waiting|todo|done>
//        [--about "..."] [--owner "..."] [--est 12 --basis "last 3 runs"] [--pic <image>] [--crop x,y,w,h] --out <doc.json>
//
// One row of a page's work panel ("THIS PAGE'S WORK", tools/lego_page.html; PREFERENCES.md) as a JSON file for ArtifactData
// set / update (file_path). --pic (Evgeni 2026-11-28: "add something visual if possible to represent the issue or what is
// being worked on", a general rule): a screenshot, sheet or render of the issue, shrunk to a 480 px JPEG data URL (~20-40
// KB) in the doc's `pic` field; the panel shows it as a thumbnail that opens big on a click. --crop picks the spot first.
// Preferred over a data URL (the db is for data, not files): `thumb` -> upload it with the Artifact tool (publish, url, asset:
// true, file_paths: [...]; the catalogue declares the `assets` capability) -> write the returned url as `pic`.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
function thumb(file, out, crop) {
  const py = `import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB")\nc=sys.argv[2]\nif c:\n x,y,w,h=map(int,c.split(","));im=im.crop((x,y,x+w,y+h))\nim.thumbnail((480,480))\nim.save(sys.argv[3],"JPEG",quality=72)`;
  cp.execFileSync(process.platform === "win32" ? "python" : "python3", ["-c", py, file, crop || "", out], { windowsHide: true });
  return out;
}
function picOf(file, crop) {
  const py = `import sys,io,base64\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB")\nc=sys.argv[2]\nif c:\n x,y,w,h=map(int,c.split(","));im=im.crop((x,y,x+w,y+h))\nim.thumbnail((480,480))\nb=io.BytesIO();im.save(b,"JPEG",quality=72)\nprint(base64.b64encode(b.getvalue()).decode())`;
  const b64 = cp.execFileSync(process.platform === "win32" ? "python" : "python3", ["-c", py, file, crop || ""], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26 }).trim();
  return "data:image/jpeg;base64," + b64;
}
if (require.main === module) {
  const a = process.argv.slice(2), oi = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  if (a[0] === "thumb" && a[2]) { thumb(a[1], a[2], oi("--crop")); console.log("-> " + a[2]); process.exit(0); }
  if (a[0] !== "doc" || !oi("--title") || !oi("--out")) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const now = new Date().toISOString(), st = oi("--state") || "todo";
  const d = { tab: oi("--tab") || "themes", title: oi("--title"), state: st, at: now };
  for (const [k, f] of [["about", "--about"], ["owner", "--owner"], ["basis", "--basis"]]) if (oi(f)) d[k] = oi(f);
  if (oi("--est")) d.est_min = +oi("--est");
  if (st === "doing") d.started = now; if (st === "done") d.done_at = now;
  if (oi("--pic")) d.pic = picOf(oi("--pic"), oi("--crop"));
  fs.writeFileSync(oi("--out"), JSON.stringify(d));
  console.log(`-> ${oi("--out")} (${(fs.statSync(oi("--out")).size / 1024).toFixed(0)} KB)`);
}
module.exports = { picOf, thumb };
