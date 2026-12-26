#!/usr/bin/env node
"use strict";
// node tools/partinglook.js <n | id.route> --at <tick> [--p2] [--r 60] [--raw file.json]
//   One spot where the simulation and a recorded GD play part (tools/gdruns.js), to read the physics there: 6 ticks before to 6 after from
//   both sides, then every gameplay object whose box comes within --r units of GD's player, posed as the triggers have it in the
//   simulation at that tick: id, kind, box centre as an offset from GD's player, box size, turn, flips, scale, moved / off.
//   --p2: the second player. --raw: the same objects with ALL their keys, into a file under local/ (other people's level data: never git).
const fs = require("fs"), path = require("path"), { GD } = require("./io.js"), G = require("./gdruns.js");
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf("--" + k); return i < 0 ? d : A[i + 1]; };
if (!A[0] || !opt("at")) { console.log("usage: node tools/partinglook.js <n | id.route> --at <tick> [--p2] [--r 60] [--raw local/x.json]"); process.exit(1); }
const T = +opt("at"), R = +opt("r", 60), two = A.includes("--p2"), { run, w, sim } = G.compare(/^\d{1,2}$/.test(A[0]) ? +A[0] : A[0]);
const S = t => { const s = sim.path[t]; return s && two ? (s.p2 ? Object.assign(GD.cloneState(s), s.p2, { x: s.p2.x === undefined ? s.x : s.p2.x }) : null) : s; }, g = t => (two ? run.rows2 : run.rows)[t];
const row = (p, x, y) => `${x.toFixed(2).padStart(9)} ${y.toFixed(3).padStart(9)} ${p.vy.toFixed(3).padStart(8)} ${p.mode}${p.grav < 0 ? "^" : ""}${p.mini ? " mini" : ""}`;
console.log(`${A[0]}${two ? ", second player" : ""}\n   tick |   sim x         y       vy          |   game x         y       vy`);
for (let t = T - 6; t <= T + 6; t++) { const s = S(t), q = g(t), h = (run.rows[t] || {}).held; console.log(`${t} ${h ? "#" : "."} | ${s ? row(s, ...GD.worldXY(s)) + (s.act ? ` (${s.act})` : "") + (s.dead ? " DEAD " + s.why : "") : "-"} | ${q ? row(q, q.x, q.y) : "-"}`); }
const st = sim.path[T], q = g(T), pose = new Map(GD.posedObjects(w, st).map(p => [p.i, p])), out = [], raw = [];
for (const b of w.items) {
  const p = pose.get(b.i), o = p ? p.o : b.o, h = GD.hitbox(o); if (!h) continue;
  const pr = o.props || {}, x0 = h.x0 !== undefined ? h.x0 : o.x - h.w / 2, x1 = h.x1 !== undefined ? h.x1 : o.x + h.w / 2, y0 = h.y0 !== undefined ? h.y0 : o.y - h.h / 2, y1 = h.y1 !== undefined ? h.y1 : o.y + h.h / 2;
  if (!(x0 < q.x + R && x1 > q.x - R && y0 < q.y + R && y1 > q.y - R)) continue;
  out.push([o.id, b.kind, ((x0 + x1) / 2 - q.x).toFixed(2), ((y0 + y1) / 2 - q.y).toFixed(2), `${(x1 - x0).toFixed(1)} x ${(y1 - y0).toFixed(1)}`, +(o.rot || 0).toFixed(2), `${o.flipX ? "x" : ""}${o.flipY ? "y" : ""}` || "-", pr["128"] || pr["129"] ? `${pr["128"] || 1}, ${pr["129"] || 1}` : pr["32"] || "1", p ? (p.off ? "off" : Math.hypot(o.x - b.o.x, o.y - b.o.y) > 1e-6 ? "moved" : "in a moved group") : "-"]);
  raw.push({ i: b.i, kind: b.kind, box: [x0, y0, x1, y1], posed: { x: o.x, y: o.y, rot: o.rot || 0 }, off: !!(p && p.off), props: b.o.props });
}
console.log(`\n| id | kind | dx | dy | box | turn | flip | scale | triggers |\n|---|---|---|---|---|---|---|---|---|\n${out.map(r => `| ${r.join(" | ")} |`).join("\n")}`);
if (opt("raw")) { const f = path.resolve(opt("raw")); if (!fs.realpathSync(path.dirname(f)).startsWith(fs.realpathSync(path.join(__dirname, "..", "local")))) { console.log("--raw writes only under local/"); process.exit(1); } fs.writeFileSync(f, JSON.stringify(raw, null, 1)); }
