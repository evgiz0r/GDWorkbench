// usage: node tools/skiersheet.js <out.png> [--angles -45,-20,0,20,45] [--mode wave] -- the Snow Games skier as GD draws him, turned
// to each angle (the skis turn the whole angle; the body leans 1 / BODY_K of it and shows its pre-turned view, S3.yawOf), blue and yellow jacket, one row each
// (Evgeni 2026-12-04: "how it looks when he is rotated in various angles"). Parts from lib/snow3d.js skierParts / iconParts, as
// tools/snowgd.js builds them; the skis as snowgd.js draws them (two bars + a tip, 30 units long).
"use strict";
const S3 = require("../lib/snow3d.js"), fs = require("fs");
const a = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = process.argv[2] || "skier_sheet.png", angles = a("--angles", "-45,-20,0,20,45").split(",").map(Number), mode = a("--mode", "wave");
const Z = 4, W = 70 * Z, H = 80 * Z, JC = { blue: "#2f7de1", yellow: "#ffcc1f" };
function skier(cx, cy, deg, jc) { let s = "";
  const sk = (x, y, w, h, c) => `<rect x="${x - w / 2}" y="${-y - h / 2}" width="${w}" height="${h}" fill="${c}"/>`;
  s += `<g transform="translate(${cx} ${cy}) scale(${Z}) rotate(${-deg})">` + sk(0, -2, 30, 2.4, "#1d2235") + sk(0, 2, 30, 2.4, "#e0393e") + sk(15, 0, 3.9, 6.3, "#e0393e") + S3.skiBoots().map(q => sk(q.x, q.y, q.w, q.h, S3.SKIER_COL[q.c])).join("") + `</g>`;
  s += `<g transform="translate(${cx} ${cy}) rotate(${-deg / S3.BODY_K}) translate(0 ${3 * Z}) scale(${Z})">`;
  for (const q of S3.skierParts(S3.yawOf(deg)).concat(S3.iconParts(mode))) { const col = q.c === "jacket" ? jc : S3.SKIER_COL[q.c];
    const tr = `translate(${q.x} ${-q.y})` + (q.rot ? ` rotate(${q.rot})` : "");
    s += q.t === "r" ? `<rect transform="${tr}" x="${-q.w / 2}" y="${-q.h / 2}" width="${q.w}" height="${q.h}" fill="${col}"/>` : `<ellipse transform="${tr}" rx="${q.w / 2}" ry="${q.h / 2}" fill="${col}"/>`; }
  return s + `</g>`; }
let body = "";
["blue", "yellow"].forEach((j, r) => angles.forEach((d, i) => { body += skier(W * i + W / 2, H * r + H * 0.78, d, JC[j]);
  body += `<text x="${W * i + 8}" y="${H * r + 22}" font-family="sans-serif" font-size="18" fill="#1d2b44">${d}°</text>`; }));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * angles.length}" height="${H * 2}" style="background:#eef4fb">${body}</svg>`;
(async () => { const { chromium } = require("playwright"), b = await chromium.launch(), p = await b.newPage({ viewport: { width: W * angles.length, height: H * 2 } });
  await p.setContent(`<body style="margin:0">${svg}</body>`); await p.screenshot({ path: out }); await b.close(); console.log(out); })();
