// node tools/no138.js <level.gdlvl> [--out f.gdlvl]
//   Copy of a level with every object that carries key 138 (the "player 1" target: move-to-player 901, P1 collision 1815)
//   taken out. Upload hunt 2026-12-01: every release level GD's server refused had key 138 objects, the one that uploaded
//   (BoringAuto GDWB) had none; PUBLISH.md "Names". Prints what it removed, then replays the original's saved route
//   (tools/solutions.js, else <level>.planned.json) on the original and the copy: both must clear.
"use strict";
const fs = require("fs"), z = require("zlib"), { unpack, pack, GD } = require("./io.js");
const args = process.argv.slice(2), f = args[0];
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : f.replace(/\.gdlvl$/, ".no138.gdlvl");
const rec = GD.parseRecord(unpack(fs.readFileSync(f, "utf8")));
const ls = z.gunzipSync(Buffer.from(GD.getField(rec, "k4"), "base64url")).toString();
const objs = ls.split(";"), keep = [objs[0]];
let cut = 0;
for (const o of objs.slice(1)) { const a = o.split(","); let has = false; for (let i = 0; i < a.length; i += 2) if (a[i] === "138") has = true; if (has) { cut++; console.log("cut", o.slice(0, 120)); } else keep.push(o); }
GD.setField(rec, "k4", "s", z.gzipSync(Buffer.from(keep.join(";"))).toString("base64url"));
const n = GD.getField(rec, "k48"); if (n) GD.setField(rec, "k48", "i", String(Number(n) - cut));
fs.writeFileSync(out, pack(GD.serializeRecord(rec)));
console.log(`${cut} removed -> ${out}`);
const { levelOf } = require("./shoot.js"), G = require("../lib/physics.js"), GL = require("../lib/gd.js");
let sol = levelOf(f).solution;
if (!sol) try { sol = JSON.parse(fs.readFileSync(f.replace(/\.gdlvl$/, ".planned.json"), "utf8")); } catch (e) {}
if (!sol || !sol.events) { console.log("no saved route: not checked"); process.exit(0); }
let bad = 0;
for (const g of [f, out]) { const P = GL.parseLevel(levelOf(g).levelStr), r = G.run(G.makeWorld(P.objects, P.header), sol.events);
  console.log(`${r.dead ? "DIES" : r.done ? "clears" : "stops"}  ${g}`); if (r.dead || !r.done) bad++; }
process.exit(bad ? 1 : 0);
