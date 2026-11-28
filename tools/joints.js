// node tools/joints.js <level.gdlvl> [--max 18] [--scale 3] [--shapes] [--3d] -- the joint sheet: zoomed crops of every place
//                                                                          where pieces meet, for the visual judge
//
// Evgeni 2026-11-28: "how do we judge deco, structure? just small patches, screenshot where the AI looks? connections?
// maybe worth giving some connection/holding points without anything else to find the issues, some more zoomed detailed
// bugs". Full frames hide small faults (a holder ending a few units short, a 3D face poking past a corner, an outline
// on an inner edge). So: find the JOINTS from the level's objects, render the level once (tools/levelmap.js --clean,
// a seamless strip with known geometry), cut an 8 x 5 block crop around each joint, and give the judge only those.
//   joints, by priority:
//     issue    a spot tools/decogeom.js already flags (MERGE3D / WEDGED / INTO / BARE / LONG): look at it
//     attach   a deco piece meeting a block's top or bottom edge and reaching away from it (holders: chains, rods, ropes)
//     seam     two structures with a 1-2 block gap between them on one row (where 3D faces and outlines meet)
//     corner   an inner corner of a structure (notches, 3D faces turning, outlines on inner edges)
//     edge     an outer corner of a structure, where its 3D side and bottom faces turn
//   --3d: only the 3D kinds (3D issues, seams, corners, edges; Evgeni 2026-11-28: "the issues were with the 3d usually")
//   joints closer than 2 blocks are one; the list is cut to --max, issues first, the rest spread over the level.
// -> local/visual_judge/<level>_joints/: crops/jNN.png, sheet_N.jpg (3 x 3, each tile labelled "col N · kind"),
//    prompt.txt, manifest.json; review with a Haiku helper, store with
//    `node tools/visualjudge.js put <level> <answer.txt> --focus joints` (report.js shows it as "Joints" warnings).
// Rendering needs a current route for the level (levelmap); GD art on the PC, --shapes (or the cloud) the look render.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), io = require("./io.js"), GD = io.GD;

const PROMPT = (name, n) => `You are checking the JOINTS of a Geometry Dash level (${name}) in ${n} contact sheets of zoomed crops. Each tile is 8 x 5 blocks around one place where pieces meet; its label says the column and the kind of joint (attach = a holder meeting a block, seam = two structures close together, corner = an inner corner of a structure, issue = a spot a geometry check flagged). Look closely, like a level creator checking details. Most faults are in the 3D: the side and bottom faces that give a structure depth.
Not faults (the design's own look): a lit stripe on a block's top that stops before the corners; dark round background shapes; a hollow outline shape in the background.
Report only faults you can actually see:
- a holder (chain, rod, rope, pillar) that stops short of the block it holds, passes through it, or ends in mid-air
- a 3D side / bottom face that pokes past a corner, sticks out into the air or into the path, overlaps another structure or its 3D, is cut off, runs the wrong way (one block's depth going left, the next's right), or is missing on part of a structure's edge
- 3D faces of two structures (or of a structure and a slope) that meet badly: a gap, a doubled face, a step in the depth
- outlines or edge lines drawn on an inner edge, or missing on an outer edge; a seam or a one-block step inside a structure
- deco that floats with no hold, or covers a block's edge so the play surface reads wrong
- spikes inside / overlapping blocks or other spikes
Max 15 lines, each exactly: <col> | <category> | <one short sentence saying where in the tile>
category one of: holder, 3d, outline, seam, floating, overlap, other. Then "OVERALL: <one sentence>".`;

function points(level, max, opt3d) {
  const ob = level.objects, kind = id => (GD.objInfo(id) || {}).kind;
  const solids = ob.filter(q => kind(q.id) === "solid" || kind(q.id) === "slope");
  const cell = new Set(solids.map(q => Math.round((q.x - 15) / 30) + "," + Math.round((q.y - 15) / 30)));
  const has = (c, r) => cell.has(c + "," + r), out = [];
  try { for (const i of require("./decogeom.js").check(level).issues) out.push({ x: i.x, y: i.y, kind: "issue", note: i.kind }); } catch (e) {}
  // attach: a deco piece whose drawn box touches a block's top / bottom edge and reaches 10+ units past it
  const { drawn } = require("./decogeom.js");
  for (const q of ob) { if (kind(q.id) !== "decoration" && kind(q.id)) continue; const b = drawn(q), c = Math.round((q.x - 15) / 30);
    if (b.x1 - b.x0 > 24) continue;   // holders are thin
    for (const dc of [0]) { const cc = c + dc;
      const rTop = Math.round((b.y0 - 30) / 30), rBot = Math.round(b.y1 / 30);   // a block whose top meets the piece's foot, or whose bottom meets its head
      if (has(cc, rTop) && Math.abs((rTop + 1) * 30 - b.y0) < 6 && b.y1 - (rTop + 1) * 30 > 10) out.push({ x: q.x, y: b.y0, kind: "attach" });
      else if (has(cc, rBot) && Math.abs(rBot * 30 - b.y1) < 6 && rBot * 30 - b.y0 > 10) out.push({ x: q.x, y: b.y1, kind: "attach" }); } }
  for (const k of cell) { const [c, r] = k.split(",").map(Number);
    // seam: a 1-2 block gap on this row to another solid
    for (const g of [2, 3]) if (!has(c + 1, r) && has(c + g, r) && (g === 2 || !has(c + 2, r))) { out.push({ x: (c + 1 + g / 2) * 30, y: r * 30 + 15, kind: "seam" }); break; }
    // inner corner: an empty cell with solids on two sides that meet (left or right, and below or above) and the diagonal
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (!has(c + dx, r + dy) && has(c + dx, r) && has(c, r + dy))
      out.push({ x: (c + 0.5 + dx * 0.5) * 30, y: (r + 0.5 + dy * 0.5) * 30, kind: "corner" }); }
  // outer corner: a structure's top-right / bottom-right / top-left / bottom-left block where its 3D faces turn
  for (const k of cell) { const [c, r] = k.split(",").map(Number);
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!has(c + dx, r) && !has(c, r + dy) && !has(c + dx, r + dy) && (has(c - dx, r) || has(c, r - dy)))
      out.push({ x: (c + 0.5 + dx * 0.5) * 30, y: (r + 0.5 + dy * 0.5) * 30, kind: "edge" }); }
  // one joint per 2 blocks, by priority; then cut to max: issues first, the rest spread over the level by x
  const pri = { issue: 0, attach: 1, seam: 2, corner: 3, edge: 4 }, kept = [];
  for (const p of out.sort((a, b) => pri[a.kind] - pri[b.kind])) if (!kept.some(k => Math.abs(k.x - p.x) < 60 && Math.abs(k.y - p.y) < 60)) kept.push(p);
  // issues get a third of the crops at most (one kind of check, e.g. dozens of BARE blocks, must not crowd out the rest),
  // spread over their kinds and the level
  const IS = kept.filter(p => p.kind === "issue" && (!opt3d || /3D|WEDGED|INTO/.test(p.note))).sort((a, b) => a.x - b.x), iq = Math.min(IS.length, Math.ceil(max / 3)), byK = {};
  for (const p of IS) (byK[p.note] = byK[p.note] || []).push(p);
  const iss = []; for (let i = 0; iss.length < iq; i++) { let any = false; for (const L of Object.values(byK)) { const j = Math.round(i * (L.length - 1) / Math.max(1, Math.ceil(iq / Object.keys(byK).length) - 1)); if (i < Math.ceil(iq / Object.keys(byK).length) && L[j] && !iss.includes(L[j]) && iss.length < iq) { iss.push(L[j]); any = true; } } if (!any) break; }
  const rest = kept.filter(p => p.kind !== "issue").sort((a, b) => a.x - b.x), n = max - iss.length, pick = [];
  // spread: each kind gets its share, evenly over x
  const kinds = (opt3d ? ["seam", "corner", "edge"] : ["attach", "seam", "corner", "edge"]).filter(k => rest.some(p => p.kind === k));
  for (const k of kinds) { const L = rest.filter(p => p.kind === k), m = Math.min(L.length, Math.ceil(n / kinds.length));
    for (let i = 0; i < m; i++) pick.push(L[Math.round(i * (L.length - 1) / Math.max(1, m - 1))]); }
  return iss.concat(pick.slice(0, n)).sort((a, b) => a.x - b.x);
}

function sheet(file, opt = {}) {
  const L = io.readGdlvl(file), base = path.basename(file, ".gdlvl"), max = opt.max || 18, S = opt.scale || 3;
  const P = points(L.level, max, opt.only3d); if (!P.length) throw new Error("no joints found");
  const out = path.join(ROOT, "local", "visual_judge", base + "_joints"); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, "crops"), { recursive: true });
  const name = "joints_" + base;
  cp.execFileSync(process.execPath, [path.join(__dirname, "levelmap.js"), file, "--clean", "--scale", String(S), "--name", name].concat(opt.shapes ? ["--shapes"] : []),
    { stdio: "inherit", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY_NOSYNC: "1" }) });
  const stem = path.join(ROOT, "local", "maps", name + (opt.shapes ? "_shapes" : "")), geo = JSON.parse(fs.readFileSync(stem + ".geo.json", "utf8"));
  // the clean strip: x px = x * S, y px = sceneH - GROUND * S - (y - camY0) * S (checked on GDLM holders)
  const job = path.join(out, "points.json"); fs.writeFileSync(job, JSON.stringify(P.map(p => ({ px: p.x * S, py: geo.sceneH - geo.GROUND * S - (p.y - geo.camY0) * S, lab: `col ${Math.round(p.x / 30)} · ${p.kind}${p.note ? " " + p.note : ""}` }))));
  const py = `import sys,json,os
from PIL import Image,ImageDraw,ImageFont
Image.MAX_IMAGE_PIXELS=None  # a full-level map is ~200 Mpx (GDLM 78 v12): not a bomb
src,job,out,S=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]);im=Image.open(src).convert("RGB");P=json.load(open(job))
try: font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",22)
except Exception: font=ImageFont.load_default()
W,H=8*30*S,5*30*S;tiles=[]
for i,p in enumerate(P):
  x,y=int(p["px"]),int(p["py"]);c=Image.new("RGB",(W,H),(0,0,0));c.paste(im.crop((x-W//2,y-H//2,x+W//2,y+H//2)),(0,0))
  d=ImageDraw.Draw(c);k=14;cx,cy=W//2,H//2
  for sx,sy in((-1,-1),(1,-1),(-1,1),(1,1)): d.line([(cx+sx*k*2,cy+sy*k),(cx+sx*k*2,cy+sy*k*2),(cx+sx*k,cy+sy*k*2)],fill=(0,255,255),width=2)
  d.rectangle([0,H-30,len(p["lab"])*13+10,H],fill=(0,0,0));d.text((5,H-28),p["lab"],fill=(255,255,0),font=font)
  f=os.path.join(out,"crops","j%02d.png"%i);c.save(f);tiles.append(f)
TW=640;TH=TW*H//W
for s in range(0,len(tiles),9):
  sh=Image.new("RGB",(3*TW+8,3*TH+8),(255,255,255))
  for i,f in enumerate(tiles[s:s+9]): sh.paste(Image.open(f).resize((TW,TH),Image.LANCZOS),((i%3)*(TW+4),(i//3)*(TH+4)))
  o=os.path.join(out,"sheet_%d.jpg"%(s//9+1));sh.save(o,quality=88);print(o)`;
  const sheets = cp.execFileSync(process.platform === "win32" ? "python" : "python3", ["-c", py, stem + ".png", job, out, String(S)], { encoding: "utf8", windowsHide: true }).trim().split(/\r?\n/).filter(Boolean);
  fs.writeFileSync(path.join(out, "prompt.txt"), PROMPT(L.name, sheets.length));
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify({ level: L.name, file: path.relative(ROOT, path.resolve(file)).replace(/\\/g, "/"), joints: P, sheets }, null, 1));
  return { out, joints: P, sheets };
}

module.exports = { points, sheet, PROMPT };
if (require.main === module) {
  require("./heavy.js").claim();
  const a = process.argv.slice(2), oi = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0] || a[0].startsWith("--")) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const r = sheet(a[0], { max: +(oi("--max") || 18), scale: +(oi("--scale") || 3), shapes: a.includes("--shapes"), only3d: a.includes("--3d") });
  const by = {}; for (const p of r.joints) by[p.kind] = (by[p.kind] || 0) + 1;
  console.log(`${r.joints.length} joints (${Object.entries(by).map(([k, n]) => k + " " + n).join(", ")}) -> ${r.sheets.length} sheets\n` + r.sheets.join("\n") + "\nprompt: " + path.join(r.out, "prompt.txt"));
}
