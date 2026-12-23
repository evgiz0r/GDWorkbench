// node tools/fresheyes.js strips <level.gdlvl | row.json.gz> [--out dir] [--from s --to s]    the level as strips to look at + the reviewer's brief
// node tools/fresheyes.js put <level | row.json.gz> <review.txt> [--by name]                  keep a review (knowledge/fresheyes/), print it worst first
// node tools/fresheyes.js score <dir with <level name>.<n>.txt reviews>                       the reviews against Evgeni's own complaints (GAPS.md "Fresh eyes")
//
// A FRESH PAIR OF EYES (the coordinator, 2026-12-23, after the number checks ranked hardly better than luck): somebody who did not build the
// level watches it as a player would and names the awkward moments. What they watch: each strip is the level where the player goes, every
// column drawn AS IT IS WHEN THE PLAYER IS THERE (moving pieces and colours included), about 52 blocks long, all at one scale, with the route
// on it: green = button up, thick yellow = held, a white numbered ring at each press, the player's own size as a box every half second, the
// seconds under it, and what is off the screen darkened. A session gives the sheets + brief.txt to a helper that knows nothing about the
// level (never to itself: it built it), and stores the answer with `put`.
// Trial 2026-12-23: not clearly better than the number checks, so a second opinion and NOT a gate. Test: node tests/fresheyes.js.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const TPS = 240, W = 1560, SCALE = 1, SLICE = 40, ROWS = 3, OVER = 90, GAMEH = 320;   // px, px a unit, px a slice, strips a sheet, units shown twice, units of view at zoom 1
const nameOf = f => { const b = path.basename(f).replace(/\.(json\.gz|json|gdlvl)$/, ""), d = path.basename(path.dirname(f)); return /^\d{8}T/.test(b) ? d + "_" + b.split("__")[0] : b; };

const BRIEF = (name, secs, n, want) => `You are an experienced Geometry Dash player and level creator. Somebody hands you a level you have never seen. You cannot play it, so you
watch it: ${n} sheets, read top to bottom, left to right, ${secs} s of play in all. Each strip shows the level where the player goes, and each
column is drawn as it looks at the moment the player is there. The line is the route of a player who clears it: green = button not pressed,
thick yellow = button held, a white numbered ring = a press. The small white boxes show the player's size every half second; the seconds are
written under each strip. The darkened part above or below is not on the player's screen. The game mode is written over the strip where it changes
(cube jumps, ball / spider / swing flip gravity on a click, ship and ufo fly, the wave goes diagonally up while held and down while not).
At normal speed the screen shows about 12 blocks ahead of the player and one second is about 10 blocks (more when the speed is higher).

Play it in your head, second by second, as a person with human reactions who does not know what comes next, and name the moments that would feel
WRONG to that player. Both what you do and what you see count. For example (not a complete list, and not every level has them all): a jump or click that is
unfair or cannot be read in time, one that is far harder than the rest, clicks you do not need or gameplay you can pass by without playing, nothing to do for too
long, the same thing again and again, a passage with no danger at all, a mode that is over before it starts or that changes awkwardly, an odd portal, structures
that look broken, cut off, empty, floating or patched at a join, holes, spikes in odd places, a stretch that looks dull or is hard to read.
Follow the line closely: what kills a click that is a little early or late, what if you do nothing here, does this block or spike serve anything?

Answer with EXACTLY ${want} lines, the worst moment first, each at a different moment (at least 2 s apart), nothing else before or after:
<seconds, one decimal> | <kind, one or two words> | <what a player would say about it, one short sentence>
The time is where the trouble is, read from the scale under the strip.`;

async function strips(file, o = {}) {
  const { chromium } = require("playwright"), WS = require("./wbshots.js"), row = WS.loadRow(file, o.route), out = o.out || path.join(ROOT, "local", "fresheyes", nameOf(file));
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: W, height: 800 } }); await pg.setContent("<canvas id=c></canvas><canvas id=s></canvas>");
  let eng = null; if (row.engine) try { eng = require("./workbench.js").loadEngine(row.engine); } catch (e) {}
  if (eng) { await pg.addScriptTag({ content: eng }); await pg.evaluate(() => { window.GD = window.WB_ENGINE; }); }
  else for (const f of ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js"]) await pg.addScriptTag({ content: fs.readFileSync(path.join(ROOT, "lib", f), "utf8") });
  const info = await pg.evaluate(({ level, events, OVER, len, from, to }) => { const L = window.L = GD.SCENE.prepare(level, events), p = L.path, rows = []; const T = 240, end = Math.min(p.length - 1, Math.round(to * T)); let k = Math.round(from * T);
    // presses, numbered over the whole level
    window.PR = []; for (let j = 1; j < p.length; j++) if (L.held[j] && !L.held[j - 1]) { let e = j; while (e < p.length - 1 && L.held[e + 1]) e++; PR.push({ a: j, b: e }); }
    while (k < end - 30) { const x0 = p[k].x; let e = k; while (e < end && p[e + 1].x - x0 < len && p[e + 1].x >= p[e].x - 1) e++; if (e - k < 20) { k = e + 1; continue; } rows.push({ a: k, b: e, x0 }); if (e >= end) break; let n = e; while (n > k + 40 && p[e].x - p[n].x < OVER) n--; k = p[e + 1].x < p[e].x - 1 ? e + 1 : n; }
    return { rows, dur: (p.length - 1) / T, death: L.death && !L.death.noRoute ? L.death.t : null }; },
    { level: row.level, events: row.solution && row.solution.events, OVER, len: W / SCALE, from: o.from || 0, to: o.to || 1e6 });
  const sheets = [];
  for (let i = 0; i < info.rows.length; i += ROWS) { const imgs = [];
    for (const r of info.rows.slice(i, i + ROWS)) imgs.push(await pg.evaluate(({ r, W, S, SL, GAMEH }) => {
      const L = window.L, p = L.path, c = document.getElementById("c"), g = c.getContext("2d"), s = document.getElementById("s"), h = s.getContext("2d"), T = 240;
      const V = []; for (let k = r.a; k <= r.b; k += 12) { const f = GD.SCENE.follow(L, k, 570, GAMEH, 1), z = f.z || 1; V.push({ k, lo: f.cy - GAMEH / 2 / z, hi: f.cy + GAMEH / 2 / z }); }
      let lo = Infinity, hi = -Infinity; for (let k = r.a; k <= r.b; k += 4) { lo = Math.min(lo, p[k].y); hi = Math.max(hi, p[k].y); }
      let H = Math.max(360, Math.min(560, hi - lo + 220)), cy = (lo + hi) / 2, sc = S; if (hi - lo + 120 > H) sc = Math.max(0.6, H / (hi - lo + 120)); H = Math.round(H);
      const HX = 26, HB = 24; c.width = W; c.height = H + HX + HB; g.fillStyle = "#101014"; g.fillRect(0, 0, W, c.height); const PAD = 60; s.width = SL + 2 * PAD; s.height = H;
      const X = x => (x - r.x0) * sc, Y = y => HX + H / 2 - (y - cy) * sc; let k = r.a;
      for (let q = 0; q < W; q += SL) { const mid = r.x0 + (q + SL / 2) / sc; while (k < r.b && p[k].x < mid) k++; h.clearRect(0, 0, s.width, H); GD.SCENE.draw(h, L, { W: s.width, H, scale: sc, cx: mid, cy }, k, { player: false }); g.drawImage(s, PAD, 0, SL, H, q, HX, SL, H); }
      // off the screen: darker
      g.fillStyle = "rgba(0,0,0,.62)"; for (let j = 0; j < V.length; j++) { const a = j ? X(p[V[j].k].x) : 0, e = j + 1 < V.length ? X(p[V[j + 1].k].x) : W; const yt = Math.max(HX, Y(V[j].hi)), yb = Math.min(HX + H, Y(V[j].lo)); if (yt > HX) g.fillRect(a, HX, e - a, yt - HX); if (yb < HX + H) g.fillRect(a, yb, e - a, HX + H - yb); }
      // the route
      for (const [held, wd] of [[false, 5], [true, 8]]) for (const [col, w2] of [["rgba(0,0,0,.8)", wd], [held ? "#ffe14d" : "#3dffb0", wd - 3]]) { g.strokeStyle = col; g.lineWidth = w2; g.lineJoin = "round"; g.beginPath(); let on = false; for (let j = r.a; j <= r.b; j++) { if (!!L.held[j] === held && Math.abs(p[j].y - (p[j - 1] || p[j]).y) < 40) { if (on) g.lineTo(X(p[j].x), Y(p[j].y)); else { g.moveTo(X(p[j].x), Y(p[j].y)); on = true; } } else on = false; } g.stroke(); }
      g.font = "bold 13px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      for (let j = Math.ceil(r.a / 120) * 120; j <= r.b; j += 120) { const z = p[j].mini ? 9 : 15; g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.5; g.strokeRect(X(p[j].x) - z * sc, Y(p[j].y) - z * sc, 2 * z * sc, 2 * z * sc);
        g.fillStyle = j % 240 ? "#888" : "#fff"; g.fillText((j / T).toFixed(1), Math.max(14, Math.min(W - 14, X(p[j].x))), HX + H + 13); g.fillRect(X(p[j].x) - 1, HX + H, 2, 5); }
      PR.forEach((q, n) => { if (q.a < r.a || q.a > r.b) return; const x = X(p[q.a].x), y = Y(p[q.a].y); g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#000"; g.lineWidth = 2; g.stroke();
        g.strokeStyle = "#000"; g.lineWidth = 4; const up = y > HX + 40 ? -17 : 17; g.strokeText(n + 1, x, y + up); g.fillStyle = "#fff"; g.fillText(n + 1, x, y + up); });
      // modes and speed over the strip
      g.textAlign = "left"; let was = null, lastX = -1e9; for (let j = r.a; j <= r.b; j++) { const q = p[j], m = q.mode + "|" + q.sp + "|" + !!q.mini; if (m === was) continue; was = m; let x = Math.max(4, X(q.x)); if (x < lastX) x = lastX; const t = `${q.mode.toUpperCase()}${q.mini ? " mini" : ""} ${["0.5x", "1x", "2x", "3x", "4x"][q.sp] || q.sp}`; g.fillStyle = "#ffd27d"; g.fillText("▼ " + t, x, 13); lastX = x + g.measureText("▼ " + t).width + 8; }
      return c.toDataURL("image/jpeg", 0.9); }, { r, W, S: SCALE, SL: SLICE, GAMEH }));
    const f = path.join(out, `sheet${String(sheets.length + 1).padStart(2, "0")}.jpg`); const u = await pg.evaluate(async imgs => { const I = []; for (const s of imgs) { const m = new Image(); m.src = s; await m.decode(); I.push(m); } const c = document.createElement("canvas"); c.width = I[0].width; c.height = I.reduce((a, m) => a + m.height + 6, 0); const g = c.getContext("2d"); let y = 0; for (const m of I) { g.drawImage(m, 0, y); y += m.height + 6; } return c.toDataURL("image/jpeg", 0.9); }, imgs);
    fs.writeFileSync(f, Buffer.from(u.split(",")[1], "base64")); sheets.push(f); }
  await b.close(); const span = Math.min(info.dur, o.to || 1e9) - (o.from || 0), want = Math.max(4, Math.round(span / 8)), brief = BRIEF(row.name, span.toFixed(0), sheets.length, want);
  fs.writeFileSync(path.join(out, "brief.txt"), brief); return { out, sheets, dur: info.dur, death: info.death, want, brief };
}

// a review's text -> [{t, kind, text}], worst first
const parse = txt => String(txt).split(/\r?\n/).map(l => /^\W*(?:\d+\.\s+)?(\d+(?:\.\d+)?)\s*s?\s*\|\s*([^|]+?)\s*\|\s*(.+)$/.exec(l.trim())).filter(Boolean).map(m => ({ t: +m[1], kind: m[2], text: m[3] }));
// how often a list of moments lands within `near` seconds of a complaint, and how often a list with the same cover would by luck
function hits(moments, cases, dur, near = 2) { const ok = t => moments.some(m => Math.abs(m.t - t) <= near); let c = 0, n = 0; for (let x = 0; x < dur; x += 0.25) { n++; if (ok(x)) c++; } return { n: cases.length, hit: cases.filter(q => ok(q.t)).length, luck: cases.length * c / n }; }

module.exports = { strips, parse, hits, nameOf };

if (require.main === module) (async () => { const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "strips") { require("./heavy.js").claim(); const r = await strips(a[1], { out: opt("--out"), from: +opt("--from") || 0, to: +opt("--to") || 0, route: opt("--route") }); console.log(`fresheyes: ${r.sheets.length} sheets, ${r.dur.toFixed(1)} s${r.death ? `, !! the route DIES at ${r.death.toFixed(1)} s` : ""}, ${r.want} moments asked\n${r.out}`); return; }
  if (a[0] === "put") { const m = parse(fs.readFileSync(a[2], "utf8")); if (!m.length) throw new Error("no lines like '12.3 | kind | words' in " + a[2]); const d = path.join(ROOT, "knowledge", "fresheyes"); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, nameOf(a[1]) + ".json"), old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [], ver = require("crypto").createHash("sha1").update(fs.readFileSync(a[1])).digest("hex").slice(0, 10);
    old.push({ at: new Date().toISOString(), ver, by: opt("--by") || "fresh eyes", moments: m }); fs.writeFileSync(f, JSON.stringify(old, null, 1) + "\n"); m.forEach((q, i) => console.log(`${String(i + 1).padStart(2)}. ${q.t.toFixed(1).padStart(6)} s  ${q.kind}: ${q.text}`)); return; }
  if (a[0] === "score") { const C = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge/gaps/cases.json"), "utf8")), sum = {}; const add = (k, r) => { const s = sum[k] = sum[k] || { n: 0, hit: 0, luck: 0 }; s.n += r.n; s.hit += r.hit; s.luck += r.luck; };
    const durs = JSON.parse(fs.readFileSync(path.join(a[1], "durs.json"), "utf8"));
    for (const f of fs.readdirSync(a[1]).filter(x => /\.txt$/.test(x)).sort()) { const lv = f.replace(/\.[^.]+\.txt$/, ""), who = f.split(".").slice(-2)[0], M = parse(fs.readFileSync(path.join(a[1], f), "utf8")), all = C.filter(c => nameOf(c.level) === lv && c.t < durs[lv]);
      for (const [per, tag] of [[10, "one per 10 s"], [1e-9, "all named"]]) { const top = M.slice(0, Math.max(1, Math.round(durs[lv] / per))); for (const side of ["aside", "seen"]) add(`${side === "aside" ? "kept aside" : "worked on "} | ${tag} | ${who}`, hits(top, all.filter(c => !!c.aside === (side === "aside")), durs[lv])); } }
    for (const k of Object.keys(sum).sort()) { const s = sum[k]; if (s.n) console.log(`${k.padEnd(48)} ${s.hit} of ${s.n}, ${s.luck.toFixed(1)} by luck`); } return; }
  console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 3).join("\n")); })().catch(e => { console.error("fresheyes: " + e.stack); process.exit(2); });
