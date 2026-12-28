#!/usr/bin/env node
"use strict";
// node tools/spottext.js <n | c<id>> <x0> <x1> [--y0 0 --y1 420] [--cx 10 --cy 12] [--route f.json] [--list]
//   One spot of a level as text, with the saved route: # block, ^ hazard, / slope, o orb, _ pad, M mode, S size, V speed, G gravity, T teleport
//   portal, D dual, * the route; the portals, orbs and pads by name and place under it. --list = every box there with its exact edges.
//   For a stop the search cannot pass: look for a second way a person would take. Silent Club's "no press gets past" (2026-12-28) was the
//   upper of two corridors, a trap; the lower one leads on. Light: one replay, no heavy slot. Other people's levels: never commit its output.
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), ROOT = path.join(__dirname, "..");
const a = process.argv.slice(2), val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, key = a[0] || "", X0 = +a[1], X1 = +a[2];
if (!key || !(X1 > X0)) { console.log("node tools/spottext.js <n | c<id>> <x0> <x1> [--y0 --y1 --cx --cy --route f --list]"); process.exit(1); }
const L = /^c/.test(key) ? readGdlvl(path.join(ROOT, "local", "community", key.slice(1) + ".gdlvl")).level : GD.parseLevel(require("./difficulty_solve.js").levelText(+key));
const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), rf = val("--route", path.join(ROOT, "local", "difficulty", (/^c/.test(key) ? key : key.padStart(2, "0")) + ".json"));
const ev = []; if (fs.existsSync(rf)) for (const e of JSON.parse(fs.readFileSync(rf, "utf8")).events) if (typeof e === "number") ev.push({ type: "press", tick: e }, { type: "release", tick: e + 1 }); else ev.push(e);
const r = GD.run(w, ev), Y0 = +val("--y0", 0), Y1 = +val("--y1", 420), cx = +val("--cx", 10), cy = +val("--cy", 12), W = Math.ceil((X1 - X0) / cx), H = Math.ceil((Y1 - Y0) / cy);
const g = Array.from({ length: H }, () => Array(W).fill(" ")), K = { solid: "#", hazard: "^", slope: "/", orb: "o", pad: "_", mode: "M", size: "S", speed: "V", gravity: "G", teleport: "T", dual: "D" }, names = [];
// a slope only where it is filled: under its line, over it for a ceiling one
const inSlope = (b, x, y) => { const climbs = b.ceil ? b.down < 0 : b.up > 0, l = climbs ? b.y0 + (x - b.x0) * b.rise : b.y1 - (x - b.x0) * b.rise; return b.ceil ? y > l : y < l; };
const near = w.items.filter(b => b.kind !== "deco" && b.x1 > X0 && b.x0 < X1 && b.y1 > Y0 && b.y0 < Y1);
for (const b of near) {
  if (K[b.kind]) for (let y = Math.max(0, Math.floor((b.y0 - Y0) / cy)); y <= Math.min(H - 1, Math.floor((b.y1 - Y0 - .01) / cy)); y++) for (let x = Math.max(0, Math.floor((b.x0 - X0) / cx)); x <= Math.min(W - 1, Math.floor((b.x1 - X0 - .01) / cx)); x++) { if (b.kind !== "slope" || inSlope(b, X0 + (x + .5) * cx, Y0 + (y + .5) * cy)) g[y][x] = K[b.kind]; }
  if (!/solid|hazard|slope/.test(b.kind)) names.push(`${b.d.name} ${((b.x0 + b.x1) / 2).toFixed(0)},${((b.y0 + b.y1) / 2).toFixed(0)}`);
}
for (const s of r.path) { const x = Math.floor((s.x - X0) / cx), y = Math.floor((s.y - Y0) / cy); if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = "*"; }
for (let y = H - 1; y >= 0; y--) console.log(String(Y0 + y * cy).padStart(5), g[y].join(""));
console.log(`x ${X0} to ${X1}, a column = ${cx}, a row = ${cy}; the route ends at x ${r.end.x.toFixed(0)}, y ${r.end.y.toFixed(0)}, ${r.end.mode}, ${r.why || "clears"}`); if (names.length) console.log(names.join("  "));
if (a.includes("--list")) for (const b of near.sort((p, q) => p.x0 - q.x0 || p.y0 - q.y0)) console.log(b.kind, b.o.id, `${b.x0.toFixed(1)}-${b.x1.toFixed(1)}`, `${b.y0.toFixed(1)}-${b.y1.toFixed(1)}`, b.o.rot ? "rot " + b.o.rot : "");
