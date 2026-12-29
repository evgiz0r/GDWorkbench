#!/usr/bin/env node
// node tools/playpic.js <spec.json | level.gdlvl> --at 776-880[,1500-1560] [--route r.json] [--out local/playpic.png] [--px 12]
//   -- the PLAY of a stretch as one picture, no dressing: what is solid, what kills, portals and orbs by name, the route with its
//   presses (white dots) and releases (grey), one strip per stretch, the height that is played. A spec needs no make: ~4 s for a four
//   minute level. For judging structures and joins while a level is still being cut together (tools/swapsection.js --pic).
"use strict";
const fs = require("fs"), io = require("./io.js"), { GD } = io;
const COL = { solid: "#4a72b8", hazard: "#e0483c", orb: "#ffd23c", pad: "#ff9b3c", mode: "#64e08c", gravity: "#5cc8ff", speed: "#c9a0ff", size: "#ff8ce0", teleport: "#8cf" };
function strip(w, objs, run, ev, a, b, S, y0) {
  const X = x => ((x / 30 - a) * S).toFixed(1), pts = run.path.filter(p => p.x >= a * 30 && p.x <= b * 30), ys = pts.map(p => p.y / 30); if (!ys.length) return { svg: "", h: 0 };
  const lo = Math.max(-1, Math.floor(Math.min(...ys)) - 5), hi = Math.ceil(Math.max(...ys)) + 6, H = (hi - lo) * S, Y = y => ((hi - y / 30) * S).toFixed(1); let s = `<g transform="translate(0,${y0})"><rect width="${(b - a) * S}" height="${H}" fill="#10131f"/>`;
  for (let c = Math.ceil(a / 10) * 10; c < b; c += 10) s += `<path d="M${(c - a) * S} 0V${H}" stroke="#2a3150"/><text x="${(c - a) * S + 2}" y="11" font-size="11" fill="#8a94bb">${c}</text>`;
  for (const q of objs) { const c = q.x / 30; if (c < a - 3 || c > b + 3 || q.y / 30 < lo - 3 || q.y / 30 > hi + 3) continue; const d = GD.objInfo(q.id, q); if (!d) continue; const f = COL[d.kind], sc = +((q.props || {})[128] || (q.props || {})[32] || 1);
    if (d.kind === "slope") { const g = ((q.rot || 0) * Math.PI) / 180, wd = (d.w || 30) / 2 * sc, hd = (d.h || 30) / 2 * (+((q.props || {})[129] || sc)), P = [[-wd, -hd], [wd, -hd], [wd, hd]].map(([x, y]) => { if (q.flipX) x = -x; if (q.flipY) y = -y; return [q.x + x * Math.cos(g) + y * Math.sin(g), q.y - x * Math.sin(g) + y * Math.cos(g)]; }); s += `<path d="M${P.map(p => X(p[0]) + " " + Y(p[1])).join("L")}Z" fill="${COL.solid}"/>`; continue; }
    if (q.id === 1755) { s += `<rect x="${X(q.x - 5)}" y="${Y(q.y + 5)}" width="${S / 3}" height="${S / 3}" fill="#bff"/>`; continue; }
    if (!f) continue; const r = d.r ? d.r * sc : 0, wd = (d.w || 30) * sc, hd = (d.h || 30) * sc, hidden = (q.props || {})[135];
    s += r ? `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="${(r / 30 * S).toFixed(1)}" fill="${hidden ? "#7a3a4a" : f}" ${hidden ? 'opacity=".45"' : ""}/>` : d.kind === "orb" ? `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="${S * .45}" fill="${f}"/>` : /^(mode|gravity|speed|size|teleport)$/.test(d.kind) ? `<rect x="${X(q.x - wd / 2)}" y="${Y(q.y + hd / 2)}" width="${(wd / 30 * S).toFixed(1)}" height="${(hd / 30 * S).toFixed(1)}" fill="none" stroke="${f}"/>` : d.kind === "hazard" && /spike/i.test(d.name || "") ? `<path d="M${X(q.x)} ${Y(q.y)}m${-S / 2} ${S / 2}h${S}l${-S / 2} ${-S}Z" fill="${f}" transform="rotate(${q.rot || 0} ${X(q.x)} ${Y(q.y)})${q.flipY ? ` translate(0 ${2 * Y(q.y)}) scale(1 -1)` : ""}"/>` : `<rect x="${X(q.x - wd / 2)}" y="${Y(q.y + hd / 2)}" width="${(wd / 30 * S).toFixed(1)}" height="${(hd / 30 * S).toFixed(1)}" fill="${f}"/>`;
    if (!/solid|hazard/.test(d.kind)) s += `<text x="${X(q.x)}" y="${(+Y(q.y) - S * .6).toFixed(1)}" font-size="${Math.max(8, S * .7)}" fill="${f}" text-anchor="middle">${String(d.name).replace(/ portal| orb| pad| speed/, "")}</text>`; }
  s += `<path d="M${pts.filter((_, i) => i % 3 === 0).map(p => X(p.x) + " " + Y(p.y)).join("L")}" fill="none" stroke="#fff" stroke-width="1.4"/>`;
  for (const e of ev) { const p = run.path[e.tick]; if (p && p.x >= a * 30 && p.x <= b * 30) s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${e.type === "press" ? 3 : 2}" fill="${e.type === "press" ? "#fff" : "#889"}"/>`; }
  return { svg: s + "</g>", h: H + 8, w: (b - a) * S }; }
// strips = [{objs, header, w?, events, a, b}] -> one svg
function picture(strips, S = 12) { let y = 0, W = 0, out = ""; for (const q of strips) { const w = q.w || GD.makeWorld(q.objs, q.header), r = strip(w, q.objs, GD.run(w, q.events), q.events, q.a, q.b, S, y); out += r.svg; y += r.h; W = Math.max(W, r.w || 0); }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}" font-family="sans-serif">${out}</svg>`, w: Math.ceil(W), h: Math.ceil(y) }; }
async function save(pic, out) { if (/\.svg$/.test(out)) return fs.writeFileSync(out, pic.svg); const { chromium } = require("playwright"), B = await chromium.launch(), p = await B.newPage({ viewport: { width: pic.w, height: pic.h } });
  await p.setContent(`<body style="margin:0;background:#000">${pic.svg}`); await p.screenshot({ path: out }); await B.close(); }
module.exports = { picture, save };
if (require.main === module) { const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }; if (!a[0] || !arg("--at")) { console.log("node tools/playpic.js <spec.json | level.gdlvl> --at a-b[,c-d] [--route r.json] [--out local/playpic.png]"); process.exit(1); }
  let objs, header, events; if (/\.json$/.test(a[0])) { const L = require("./swapsection.js").load(a[0], arg("--route")); ({ objs, header } = L); events = L.ev; }
  else { const l = io.readGdlvl(a[0]); header = l.level.header; objs = l.level.objects; const rf = arg("--route") || [a[0].replace(/\.gdlvl$/, ".route.json"), a[0].replace(/\.gdlvl$/, ".planned.json")].find(f => fs.existsSync(f)); events = rf ? JSON.parse(fs.readFileSync(rf, "utf8")).events : []; }
  save(picture(arg("--at").split(",").map(q => { const [x, y] = q.split("-").map(Number); return { objs, header, events, a: x, b: y }; }), +(arg("--px") || 12)), arg("--out") || (fs.mkdirSync("local", { recursive: true }), "local/playpic.png")); }
