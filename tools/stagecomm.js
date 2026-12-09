// node tools/stagecomm.js pack [--list rated | --ids a,b,c] [--out local/xfer/ladder]   (ON THE PC)
// node tools/stagecomm.js unpack <part_00.txt> <part_01.txt> ... [--sha <archive sha256>]  (IN THE CLOUD)
//   Community level files (local/community/<id>.gdlvl, other people's levels: never in git) from the PC into a cloud
//   container, where boomlings.com is blocked. Built 2026-12-09 (rated ladder run 8) when a cloud thread had no folder tools:
//   pack writes one tar of the files as base64 text parts of at most 4,000,000 characters (part_NN.txt + manifest.txt)
//   under local/xfer/... on the PC, which OneDrive syncs; the cloud thread reads each part with the Microsoft 365
//   connector (read_resource "file:///<driveId>/Documents/GDLevelMaker/local/xfer/ladder/part_00.txt?as=file": .txt is
//   allowed, .gdlvl is not; drive id from read_resource "drive:///users/me"), then unpack joins them in order, checks the
//   archive's sha256 and puts each <id>.gdlvl into local/community/. A Remote Control session on the PC can run pack.
//   Plain tar (ustar, no compression: .gdlvl is already gzip) written and read here, so no tar program is needed.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, ".."), COMM = path.join(ROOT, "local", "community");
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const sha = b => crypto.createHash("sha256").update(b).digest("hex");

function tarOf(files) {   // files: [{name, data}]
  const blocks = [];
  for (const f of files) {
    const h = Buffer.alloc(512);
    h.write(f.name, 0, 100); h.write("0000644\0", 100); h.write("0000000\0", 108); h.write("0000000\0", 116);
    h.write(f.data.length.toString(8).padStart(11, "0") + "\0", 124); h.write(Math.floor(Date.now() / 1000).toString(8).padStart(11, "0") + "\0", 136);
    h.write("        ", 148); h.write("0", 156); h.write("ustar\0", 257); h.write("00", 263);
    let s = 0; for (const c of h) s += c; h.write(s.toString(8).padStart(6, "0") + "\0 ", 148);
    blocks.push(h, f.data, Buffer.alloc((512 - f.data.length % 512) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return Buffer.concat(blocks);
}
function untar(buf) {
  const out = []; let p = 0;
  while (p + 512 <= buf.length) {
    const h = buf.subarray(p, p + 512); if (!h.some(c => c)) break;
    const name = h.toString("utf8", 0, 100).replace(/\0.*$/s, ""), size = parseInt(h.toString("utf8", 124, 136).replace(/\0.*$/s, "").trim() || "0", 8);
    out.push({ name, data: buf.subarray(p + 512, p + 512 + size) }); p += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

if (args[0] === "pack") {
  let ids = opt("--ids", null);
  if (!ids) { const L = require("../knowledge/levels/" + (opt("--list", "rated") === "rated" ? "rated_ladder.json" : "demonlist_top1.json"));
    ids = (Array.isArray(L) ? L : L.levels).map(l => l.id).join(","); }
  const out = path.join(ROOT, opt("--out", "local/xfer/ladder")); fs.mkdirSync(out, { recursive: true });
  const files = [], missing = [], man = [];
  for (const id of String(ids).split(",").filter(Boolean)) { const f = path.join(COMM, id + ".gdlvl");
    if (!fs.existsSync(f)) { missing.push(id); continue; } const data = fs.readFileSync(f); files.push({ name: id + ".gdlvl", data }); man.push(`${id} ${data.length} ${sha(data)}`); }
  const tar = tarOf(files), b64 = tar.toString("base64"), N = 4000000, parts = [];
  for (let i = 0; i * N < b64.length; i++) { const name = `part_${String(i).padStart(2, "0")}.txt`; fs.writeFileSync(path.join(out, name), b64.slice(i * N, (i + 1) * N)); parts.push(name); }
  man.push(`archive ${tar.length} ${sha(tar)} (plain tar, base64 in ${parts.join(" ")})`);
  fs.writeFileSync(path.join(out, "manifest.txt"), man.join("\n") + "\n");
  console.log(`${files.length} levels -> ${out} (${parts.length} parts), archive sha256 ${sha(tar)}${missing.length ? "; missing " + missing.join(",") : ""}`);
} else if (args[0] === "unpack") {
  const parts = args.slice(1).filter((a, i, A) => !a.startsWith("--") && A[i] !== opt("--sha", "\0"));
  let buf = Buffer.from(parts.map(p => fs.readFileSync(p, "utf8").trim()).join(""), "base64");
  const want = opt("--sha", null);
  if (want && sha(buf) !== want) { console.log(`sha256 ${sha(buf)} != ${want}: parts missing or out of order`); process.exit(1); }
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = require("zlib").gunzipSync(buf);   // a tar.gz (tar -czf on the PC) works too
  fs.mkdirSync(COMM, { recursive: true }); let n = 0;
  for (const f of untar(buf)) { const base = path.basename(f.name); if (!/^\d+\.gdlvl$/.test(base)) continue; fs.writeFileSync(path.join(COMM, base), f.data); n++; }
  console.log(`${n} levels -> local/community/`);
} else console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n"));
