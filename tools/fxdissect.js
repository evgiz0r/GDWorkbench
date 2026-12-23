// node tools/fxdissect.js events | riders | area <level.gdlvl ...>
// How other levels build an effect, read off their triggers (numbers to learn from; the levels stay in local/, never committed):
//   events   what each event trigger (3604: a jump, a landing, an orb ...) sets off, as a timed chain of triggers
//   riders   what rides the player (901 locks on both axes, 1814, 3016) and the particle strings among it
//   area     the area triggers (3006 move, 3007 turn, 3008 scale, 3009 fade, 3010 tint): how many objects each reaches, and per
//            key how often it is set, its quartiles and its commonest values
// Results so far: knowledge/levels/popular_effects.md. The keys by name: EFFECTS.md, tools/areafx.js census.
"use strict";
const path = require("path"), EV = { 1: "tiny landing", 2: "feather landing", 3: "soft landing", 4: "landing", 5: "hard landing", 6: "head hit", 7: "orb touched", 8: "orb used", 9: "pad", 10: "gravity turned", 11: "gravity back", 12: "jump", 13: "robot boost", 14: "robot boost end", 15: "ufo jump", 16: "ship boost", 17: "ship boost end", 18: "spider teleport", 19: "ball switch", 20: "swing switch", 69: "press", 70: "release" };
const TR = { 901: "move", 1346: "rotate", 2067: "scale", 1007: "alpha", 1049: "toggle", 1006: "pulse", 899: "colour", 1268: "spawn", 1347: "follow", 1585: "animate", 1814: "follow player y", 3016: "advanced follow", 1520: "shake", 1912: "random", 2068: "adv random", 1913: "zoom", 1914: "static camera", 1916: "camera offset", 2015: "camera rotate", 3033: "keyframe", 3608: "spawn particle", 3602: "sfx", 1616: "stop", 2905: "shock wave", 2916: "bulge", 2914: "radial blur", 2910: "chromatic", 2913: "lens circle", 1611: "count", 1811: "instant count", 3006: "area move", 3009: "area fade", 3008: "area scale" };
const AREA = { 3006: "move", 3007: "turn", 3008: "scale", 3009: "fade", 3010: "tint" };
const groupsOf = p => p[57] ? String(p[57]).split(".") : p[33] ? [String(p[33])] : [];
const index = L => { const G = new Map(); for (const o of L.objects) for (const g of groupsOf(o.props || {})) (G.get(g) || G.set(g, []).get(g)).push(o); return G; };
const plain = p => Object.entries(p).filter(([k]) => ![1, 2, 3, 11, 13, 20, 21, 24, 25, 33, 36, 57, 61, 62, 64, 67, 87, 155].includes(+k)).map(e => e.join("=")).join(" ");
const what = os => os.length ? `${os.length} obj ${[...new Set(os.map(o => o.id))].slice(0, 4).join("/")}` : "";

function events(L, G, out) { const seen = new Set();
  for (const e of L.objects) { if (e.id !== 3604) continue; const key = e.props[430] + ">" + e.props[51]; if (seen.has(key)) continue; seen.add(key); if (seen.size > 8) break;
    out(` on ${String(e.props[430]).split(".").map(v => EV[v] || v).join(" / ")} -> group ${e.props[51]}`); const been = new Set(); let lines = 0;
    const go = (g, t, d) => { if (d > 3 || been.has(g)) return; been.add(g); for (const c of G.get(g) || []) { if (!TR[c.id]) continue; if (++lines > 14) return;
      out(`   ${"  ".repeat(d)}${t.toFixed(2)} s ${TR[c.id]} ${plain(c.props).slice(0, 150)} [${what((G.get(c.props[51]) || []).filter(o => !TR[o.id]))}]`); if (c.id === 1268) go(c.props[51], t + (+c.props[63] || 0), d + 1); } };
    go(e.props[51], 0, 0); } }
function riders(L, G, out) { const R = new Map();
  for (const o of L.objects) { const p = o.props || {}; if ((o.id === 901 && p[58] === "1" && p[59] === "1") || o.id === 1814 || o.id === 3016) { const e = R.get(p[51]) || { n: 0, o }; e.n++; R.set(p[51], e); } }
  for (const [g, e] of [...R].filter(([g]) => { const n = (G.get(g) || []).length; return n && n < 80; }).slice(0, 8)) { const os = G.get(g); out(` ${TR[e.o.id]} x${e.n} ${plain(e.o.props).slice(0, 140)} [${what(os)}]`);
    const em = os.find(o => o.id === 2065); if (em) out(`     particles ${em.props[145]}`); } }
function area(levels, out) { const all = {}, q = (a, p) => +a[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(2), qs = a => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? [0.25, 0.5, 0.75].map(p => q(a, p)).join(" / ") : "-"; };
  for (const { L, G } of levels) { const seen = new Set(); for (const o of L.objects) if (AREA[o.id]) { const k = o.id + "/" + o.props[51]; if (seen.has(k)) continue; seen.add(k); (all[o.id] = all[o.id] || []).push({ p: o.props, n: (G.get(o.props[51]) || []).length }); } }
  for (const id in all) { const a = all[id], ks = {}; out(`${AREA[id]}: ${a.length} triggers, objects each ${qs(a.map(x => x.n))}`); for (const x of a) for (const k in x.p) (ks[k] = ks[k] || []).push(x.p[k]);
    for (const k in ks) { if ([1, 2, 3, 20, 21, 24, 25, 36, 51, 57, 61, 96, 108, 155].includes(+k) || ks[k].length < a.length * 0.08) continue; const m = {}; for (const v of ks[k]) m[v] = (m[v] || 0) + 1;
      out(`  key ${k}: ${Math.round(100 * ks[k].length / a.length)}%, ${qs(ks[k].map(Number))}, most ${Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 4).map(e => `${e[0]} (${e[1]})`).join(", ")}`); } } }

module.exports = { events, riders, area, index };
if (require.main === module) { const [mode, ...files] = process.argv.slice(2), C = require("./corpus.js"), log = s => console.log(s), kept = [];
  if (!["events", "riders", "area"].includes(mode) || !files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const f of files) { let L; try { L = C.file(f); } catch (e) { console.log(`${path.basename(f)}: ${e.message}`); continue; } const G = index(L); if (mode === "area") { kept.push({ L: { objects: L.objects.filter(o => AREA[o.id]) }, G }); continue; }
    console.log(`== ${L.name} (${path.basename(f)})`); (mode === "events" ? events : riders)(L, G, log); }
  if (mode === "area") area(kept, log); }
