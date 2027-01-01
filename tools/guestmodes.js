// node tools/guestmodes.js <dir of .gdlvl | level.gdlvl ...> [--each]
//   -- how often a level leaves a mode for a short while and comes back to it (cube -> ship -> cube): "guest modes" inside a section.
//   Evgeni 2027-01-01: "changing actual game modes more often, inside sections themselves, maybe for small times and maybe for bigger ones".
//   Layout only (mode portals left to right, seconds by the speed portals: playflow.js's clock), numbers only. Streams one line a level with --each.
"use strict";
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), { clock } = require("./playflow.js");
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; };
const key = (L, k) => typeof L.header === "string" ? (new RegExp("(?:^|,)" + k + ",([^,]*)").exec(L.header) || [])[1] || 0 : (L.header || {})[k] || 0;
// [{mode, t0, t1}] of a level; portals of one mode within 2 blocks are one, a portal of the mode he already is in is none
function stretches(L) {
  const end = L.objects.reduce((m, o) => { const k = (GD.objInfo(o.id) || {}).kind; return k && !/trigger|deco/.test(k) ? Math.max(m, o.x) : m; }, 0), far = { id: 1, x: end, y: 0, rot: 0, flipX: false, flipY: false, props: {} };
  const w = GD.makeWorld(L.objects.filter(o => /^(mode|speed)$/.test((GD.objInfo(o.id) || {}).kind)).concat(far), L.header), C = clock(w, { kA4: key(L, "kA4") }), T = C.t(end), K = { 0: "cube", 1: "ship", 2: "ball", 3: "ufo", 4: "wave", 5: "robot", 6: "spider", 7: "swing" };
  const kA2 = +key(L, "kA2"), out = [{ mode: K[kA2] || "cube", t0: 0 }];
  for (const p of w.items.filter(i => i.kind === "mode" && i.x0 > 30).sort((a, b) => a.x0 - b.x0)) { const l = out[out.length - 1], t = C.t(p.x0); if (p.d.mode === l.mode) continue; if (t - l.t0 < 0.15 && out.length > 1) { l.mode = p.d.mode; continue; } out.push({ mode: p.d.mode, t0: t }); }
  out.forEach((s, i) => { s.t1 = i + 1 < out.length ? out[i + 1].t0 : T; }); return { secs: T, list: out.filter(s => s.t1 > s.t0) };
}
const guests = S => S.list.filter((s, i) => i && i + 1 < S.list.length && S.list[i - 1].mode === S.list[i + 1].mode && s.t1 - s.t0 < 8).map(s => ({ mode: s.mode, secs: s.t1 - s.t0, home: S.list[S.list.indexOf(s) - 1].mode }));
module.exports = { stretches, guests };
if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--")).flatMap(f => fs.statSync(f).isDirectory() ? fs.readdirSync(f).filter(n => /\.gdlvl$/.test(n)).map(n => path.join(f, n)) : [f]), all = [], len = [], rate = [], share = [], kinds = {};
  for (const f of files) try { const L = readGdlvl(f).level; if (key(L, "kA22") === "1") continue; const S = stretches(L); if (S.secs < 20 || S.secs > 400) continue; const g = guests(S), l = S.list.map(s => s.t1 - s.t0);
    all.push(...g); len.push(...l); rate.push((S.list.length - 1) / S.secs * 60); share.push(g.length / S.secs * 60); for (const x of g) { const k = x.home + ">" + x.mode; kinds[k] = (kinds[k] || 0) + 1; }
    if (a.includes("--json")) console.log(JSON.stringify({ rate: rate[rate.length - 1], share: share[share.length - 1], g, l })); else if (a.includes("--each")) console.log(path.basename(f), S.secs.toFixed(0) + " s", "mode changes", S.list.length - 1, "guests", g.map(x => `${x.home}>${x.mode} ${x.secs.toFixed(1)}`).join(", ")); } catch (e) { console.log(path.basename(f), "not read:", e.message.slice(0, 80)); }
  console.log(`${rate.length} levels | mode changes a minute: median ${q(rate, .5)} (p25 ${q(rate, .25)}, p75 ${q(rate, .75)}) | a stretch in one mode: median ${q(len, .5)} s (p25 ${q(len, .25)}, p75 ${q(len, .75)})\nguests (away under 8 s and back): median ${q(share, .5)} a minute (p75 ${q(share, .75)}), levels with any ${share.filter(x => x).length} of ${share.length}, each ${q(all.map(x => x.secs), .25)} / ${q(all.map(x => x.secs), .5)} / ${q(all.map(x => x.secs), .75)} s (p25 / median / p75)\n${Object.entries(kinds).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, n]) => k + " " + n).join(", ")}`);
}
