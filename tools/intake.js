#!/usr/bin/env node
// node tools/intake.js new <key> --song <NG id | Official> [--from s] [--to s] [--name "..."] [--tier T] [--marks <marks.json>]
//                      list | show <key> | preview <key> [--looks a,f] [--palettes ember,ice] [--at 3,10,15,24] [--clips]
//                      page [--out <dir>] | pull <key> <db dump.json> | brief <key> [--out briefs/NN_x.types.json]
//   -> THE INTAKE: before a new level is built, the user steers it (INTAKE.md; Evgeni 2026-11-30: "as we are not great at
//      cutting music, lets suggest the user to say where he thinks the transitions and events should happen ... asking what
//      color palette, suggesting the design (like a screenshot of set of videos that are going to be the level)").
//   new      -> knowledge/intake/<key>.json: the song (loudness every 0.25 s from knowledge/song_notes, its beat grid), OUR
//               proposed cuts (tools/songplan.js) and big hits (tools/moments.js strongBeats), the palette candidates
//               (tools/palettecheck.js levelPalette, one card per base hue) and the looks to pick from (tools/decochunk.js
//               variants). --marks seeds the user's marks from a marks file (knowledge/song_notes/hellgate_marks.json's shape).
//   preview  -> pictures of the looks (each in its own colours) and of every palette on the picked look (or f): the look's
//               dressed 30 s reference chunk recoloured into the palette's hue (recolourLevel: header channels, colour and
//               pulse triggers; same saturation and value), shot by tools/shoot.js at --at level seconds -> local/intake/<key>/img/.
//               --clips: 4 s mp4s of the picked look + palette at the same moments (tools/video.js). It is a reference
//               stretch, NOT the new level: the real per-section look comes after the layout (typebuild's deco sheet).
//   page     -> the intake page (tools/intake_page.html): mark the song (play it, M = mark, kinds), pick the palette, rate the
//               looks, 📨 send / 🔨 build. Publish it as the private artifact (link in INTAKE.md). Its db: `intake` (a revision doc
//               per change: {id, lv, type: mark | pick | note, at, ...}, newest per id wins), `intakesend` (sent / asked per level).
//   pull     -> his answers from a db dump (ArtifactData list of collection `intake`: a JSON array, or {collection: [...]}) into knowledge/intake/<key>.json `answers`.
//   brief    -> a typebuild brief from the answers: his cut marks -> brief.marks + marksOnly (his marks win), his events ->
//               brief.moments.events (a moment on each hit), the palette -> brief.palette {hue, accent}, the look -> brief.intake
//               (with the decochunk command that dresses the built level in it). Fills or updates --out.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "knowledge", "intake"), LOCAL = path.join(ROOT, "local", "intake");
const PC = require("./palettecheck.js");

// the kinds a mark can have (the page's menu); CUT kinds start a section, events are moments on the hit
const KINDS = { transition: "a section change", change: "the music changes: a transition or a gameplay change", release: "a big energy release",
  build: "a build-up (a stretch)", break: "the music calms down (a stretch)", event: "a hit: something happens in the game", outro: "the ending" };
const CUT = new Set(["transition", "change", "release", "build", "break", "outro"]);
// palette candidates: one base hue each (accent = split complement, palettecheck.levelPalette); the user may also set his own
const PALETTES = [
  { id: "ember", name: "Ember", hue: 15 }, { id: "blood", name: "Blood", hue: 352 }, { id: "gold", name: "Gold", hue: 42 },
  { id: "toxic", name: "Toxic", hue: 95 }, { id: "ice", name: "Ice", hue: 195 }, { id: "night", name: "Night", hue: 232 },
  { id: "violet", name: "Violet", hue: 278 }, { id: "rose", name: "Rose", hue: 325 }];
const TYPE_KIND = { break: "break", drop: "drop", build: "build", entry: "entry", groove: "groove" };

const rd = f => JSON.parse(fs.readFileSync(f, "utf8"));
const fileOf = key => path.join(DIR, key + ".json");
const load = key => { if (!fs.existsSync(fileOf(key))) throw new Error("no intake " + key + " (node tools/intake.js new " + key + " --song <id>)"); return rd(fileOf(key)); };
const save = r => { fs.mkdirSync(DIR, { recursive: true }); r.at = new Date().toISOString(); fs.writeFileSync(fileOf(r.key), JSON.stringify(r, null, 1) + "\n"); };
const r2 = x => Math.round(x * 100) / 100;

// the song's loudness every `step` s, 0..1 over the song (all bands summed in power), from the committed song notes
function loudness(j, step = 0.25) {
  const E = j.env; if (!E || !E.db) return [];
  const per = Math.max(1, Math.round(step / E.step)), out = [];
  for (let i = 0; i < E.db.length; i += per) { let m = -Infinity;
    for (let k = i; k < Math.min(E.db.length, i + per); k++) { const p = 10 * Math.log10(E.db[k].reduce((a, d) => a + Math.pow(10, d / 10), 0)); if (p > m) m = p; }
    out.push(m); }
  const s = out.slice().sort((a, b) => a - b), lo = s[Math.floor(s.length * 0.03)], hi = s[Math.floor(s.length * 0.995)];
  return out.map(v => r2(Math.max(0, Math.min(1, (v - lo) / ((hi - lo) || 1)))));
}

// one palette card: levelPalette per section kind + the blocks of the look recoloured into it
const BLOCKS = { base: [186, 64, 30], deep: [134, 46, 22], line: [255, 120, 40], glow: [255, 110, 30], inline: [24, 5, 4] };   // decochunk COHERENT rock
function paletteCard(p, kinds) {
  const LP = PC.levelPalette({ hue: p.hue, accent: p.accent, kinds });
  return { id: p.id, name: p.name, hue: LP.hue, accent: LP.accent, sections: LP.sections.map(s => ({ kind: s.kind, bg: s.sky.bg, ground: s.sky.ground })),
    blocks: PC.recolour(BLOCKS, LP.hue), accentRgb: LP.sections[0] ? LP.sections[0].accent : PC.rgbOf(LP.accent, 0.75, 1) };
}

function looks() {
  // each decochunk variant's built level, whichever base it was dressed on (the 30 s chunk, or the short Hellgate for the
  // per-section looks g-j: tools/sectionlook.js); a section look carries its {change, seed} into the brief
  const DC = require("./decochunk.js"), slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const files = fs.readdirSync(path.join(ROOT, "levels")).filter(f => f.endsWith(".gdlvl"));
  return DC.VARIANTS.map(v => { const tail = `_${v.id}_${slug(v.name)}.gdlvl`, f = files.filter(x => x.endsWith(tail)).sort()[0];
    return f && Object.assign({ id: v.id, name: v.name, idea: v.idea, level: path.join("levels", f) }, v.look ? { sectionLook: v.look, spread: true } : {}); })
    .filter(Boolean);
}

function create(key, o) {
  const SX = require("./sections.js"), { j, music, end } = SX.load(o.song);
  const from = o.from != null ? +o.from : 0, to = o.to != null ? +o.to : Math.floor(end);
  const SP = require("./songplan.js").plan(String(o.song), { from: o.from != null ? from : undefined, to });
  const off = SP.from || 0;   // songplan's section times are level seconds from SP.from (song seconds)
  const proposed = SP.sections.slice(1).map(s => ({ t: r2(off + s.t0), kind: "transition", type: s.type, mode: s.mode }));
  const hits = require("./moments.js").strongBeats(music).filter(b => b.s >= 0.6 && b.t >= from && b.t <= to && proposed.every(p => Math.abs(p.t - b.t) > 1.5))
    .map(b => ({ t: r2(b.t), kind: "event", s: b.s, why: b.kind }));
  const kinds = [...new Set(SP.sections.map(s => TYPE_KIND[s.type] || "groove"))];
  const free = (rd(path.join(ROOT, "knowledge", "free_songs.json")).songs || []).find(s => s.id === String(o.song));
  const r = { key, name: o.name || key, song: String(o.song), songKey: (/^\d+$/.test(String(o.song)) ? "custom_" : "official_") + o.song,
    title: free ? free.title + " by " + free.artist : null, free: !!(free && free.hostable), from, to, tier: o.tier || "Normal",
    bpm: j.bpm, period: j.period, t0: j.t0, end: r2(end), step: 0.25, loud: loudness(j, 0.25),
    proposed, hits, palettes: PALETTES.map(p => paletteCard(p, kinds)), kinds, looks: looks(), preview: null, answers: { marks: [], pick: null, notes: [] } };
  if (o.marks) { const M = rd(path.resolve(o.marks)); r.answers.marks = (M.marks || M).map((m, i) => ({ id: "seed" + i, t: m.t, t1: m.t1, kind: m.kind || "transition", what: m.what || "", by: "user" })); }
  save(r); return r;
}

// ---- recolour a whole dressed level into a hue: every coloured channel turned by (hue - the level's dominant hue)
function domHue(cols) { const F = PC.families(cols.map(c => ({ rgb: c, w: 1, role: "x" }))); return F.length ? F[0].h : 0; }
function recolourLevel(L, hue) {
  const header = L.level.header, cols = [];
  const m = /kS38,([^,]*)/.exec(header), chans = m ? m[1].split("|") : [];
  const parse = c => { const a = c.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = a[i + 1]; return f; };
  for (const c of chans) { const f = parse(c); if (f[1] != null) cols.push([+f[1], +f[2], +f[3]]); }
  const trig = L.level.objects.filter(o => (o.id === 899 || o.id === 1006) && o.props && o.props[7] != null);
  for (const t of trig) cols.push([+t.props[7], +t.props[8] || 0, +t.props[9] || 0]);
  // turn so the SKY (channel 1000, the biggest area) lands on the palette's hue; else the most used family
  const sky = chans.map(parse).find(f => f[6] === "1000"), skyRgb = sky && [+sky[1], +sky[2], +sky[3]];
  const d = hue - (skyRgb && PC.hsv(skyRgb)[1] >= 0.12 ? PC.hsv(skyRgb)[0] : domHue(cols));
  const turn = rgb => { const [h, s, v] = PC.hsv(rgb); return s < 0.12 ? rgb : PC.rgbOf((h + d + 720) % 360, s, v); };
  const nh = m ? header.replace(m[0], "kS38," + chans.map(c => { const f = parse(c); if (f[1] == null) return c;
    const [r, g, b] = turn([+f[1], +f[2], +f[3]]); return c.replace(/^1_[^_]*_2_[^_]*_3_[^_]*/, `1_${r}_2_${g}_3_${b}`); }).join("|")) : header;
  L.level.header = nh;
  for (const t of trig) { const [r, g, b] = turn([+t.props[7], +t.props[8] || 0, +t.props[9] || 0]); t.props[7] = String(r); t.props[8] = String(g); t.props[9] = String(b); }
  return { turned: d, channels: chans.length, triggers: trig.length };
}

function run(args) { return cp.execFileSync(process.execPath, args, { cwd: ROOT, encoding: "utf8", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY_NOSYNC: "1" }) }); }
function shots(level, at, outDir, tag, pct) {
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = path.join(LOCAL, "tmp_shots", tag); fs.rmSync(tmp, { recursive: true, force: true });
  run([path.join(__dirname, "shoot.js"), level].concat(pct ? ["--pct", pct.join(",")] : ["--at", at.join(",")], ["--out", tmp]));
  const pngs = []; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith(".png")) pngs.push(p); } }; walk(tmp);
  pngs.sort();
  return pngs.map((p, i) => { const name = `${tag}_${i}.jpg`;
    cp.execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", p, "-vf", "scale=960:-2", "-q:v", "4", path.join(outDir, name)], { windowsHide: true });
    return name; });
}

const SPREAD = [8, 30, 52, 76];   // % along a per-section look: one picture in each part, short of the end sign
function preview(key, o) {
  const r = load(key), io = require("./io.js"); r.looks = looks();   // new looks show up as they are built
  const img = path.join(LOCAL, key, "img"), lvDir = path.join(LOCAL, key, "lv");
  fs.mkdirSync(lvDir, { recursive: true });
  const at = o.at ? o.at.split(",").map(Number) : [3, 10, 15, 24];
  const pick = (r.answers && r.answers.pick) || {}, base = o.look || pick.look || "f";
  const L0 = r.looks.filter(l => !o.looks || o.looks.split(",").includes(l.id));
  const P0 = r.palettes.filter(p => !o.palettes || o.palettes.split(",").includes(p.id));
  if (pick.palette && typeof pick.palette === "object" && !P0.some(p => p.id === "custom")) P0.push(paletteCard({ id: "custom", name: "yours", hue: pick.palette.hue, accent: pick.palette.accent }, r.kinds));
  const pv = r.preview || { at, looks: {}, palettes: {}, clips: {} }; pv.at = at; pv.base = base;
  const t0 = Date.now();
  for (const l of L0) { pv.looks[l.id] = shots(path.join(ROOT, l.level), at, img, "look_" + l.id, l.spread ? SPREAD : null); console.log(`look ${l.id}: ${pv.looks[l.id].length} shots`); }
  const baseLook = r.looks.find(l => l.id === base) || r.looks[0];
  pv.palettes = pv.palettes || {}; pv.paletteLook = baseLook.id;
  for (const p of P0) { const L = io.readGdlvl(path.join(ROOT, baseLook.level)), info = recolourLevel(L, p.hue);
    const f = path.join(lvDir, `${baseLook.id}_${p.id}.gdlvl`); io.writeGdlvl(f, L.rec, L.level);
    pv.palettes[p.id] = shots(f, at, img, `pal_${baseLook.id}_${p.id}`, baseLook.spread ? SPREAD : null);
    console.log(`palette ${p.id} on ${baseLook.id}: turned ${info.turned.toFixed(0)} deg (${info.channels} channels, ${info.triggers} triggers)`); }
  if (o.clips) { const pid = typeof pick.palette === "string" ? pick.palette : pick.palette ? "custom" : null;
    const f = pid ? path.join(lvDir, `${baseLook.id}_${pid}.gdlvl`) : path.join(ROOT, baseLook.level), vid = path.join(LOCAL, key, "clips");
    fs.mkdirSync(vid, { recursive: true }); pv.clips = { look: baseLook.id, palette: pid, files: [] };
    for (const t of at) { const name = `clip_${baseLook.id}_${pid || "own"}_${t}.mp4`, tmp = path.join(LOCAL, "tmp_clip.mp4");
      run([path.join(__dirname, "video.js"), f, "--from", String(Math.max(0, t - 2)), "--to", String(t + 2), "--out", tmp]);
      if (fs.existsSync(tmp)) { fs.renameSync(tmp, path.join(vid, name)); pv.clips.files.push(name); } } }
  pv.made = new Date().toISOString(); pv.secs = Math.round((Date.now() - t0) / 1000);
  r.preview = pv; save(r);
  console.log(`preview ${key}: ${Object.keys(pv.looks).length} looks, ${Object.keys(pv.palettes).length} palettes, ${pv.secs} s -> local/intake/${key}/img/`);
}

function page(out) {
  out = path.resolve(out || path.join(LOCAL, "page")); fs.mkdirSync(path.join(out, "img"), { recursive: true });
  const recs = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith(".json")).map(f => rd(path.join(DIR, f))) : [];
  const files = {}, songs = fs.existsSync(path.join(LOCAL, "songs.json")) ? rd(path.join(LOCAL, "songs.json")) : {};
  for (const r of recs) { const src = path.join(LOCAL, r.key);
    const copy = (sub, n) => { const a = path.join(src, sub, n); if (!fs.existsSync(a)) return null; const rel = `img/${r.key}/${n}`;
      fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true }); fs.copyFileSync(a, path.join(out, rel)); files[rel] = path.join(out, rel); return rel; };
    if (r.preview) { const P = r.preview;
      for (const k of Object.keys(P.looks || {})) P.looks[k] = P.looks[k].map(n => copy("img", n)).filter(Boolean);
      for (const k of Object.keys(P.palettes || {})) P.palettes[k] = P.palettes[k].map(n => copy("img", n)).filter(Boolean);
      if (P.clips && P.clips.files) P.clips.files = P.clips.files.map(n => copy("clips", n)).filter(Boolean); }
    r.songUrl = songs[r.songKey] || null; }
  const data = { at: new Date().toISOString(), kinds: KINDS, cut: [...CUT], levels: recs, builds: buildRows() };
  let html = fs.readFileSync(path.join(__dirname, "intake_page.html"), "utf8");
  html = html.replace("/*HOVER*/", fs.readFileSync(path.join(__dirname, "snippets", "hover.css"), "utf8"))
    .replace("<!--REFRESH-->", fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8"))
    .replace("/*DATA*/", JSON.stringify(data).replace(/</g, "\\u003c"))
    .replace("/*ETA: tools/eta.js inlined by tools/intake.js page*/", () => fs.readFileSync(path.join(__dirname, "eta.js"), "utf8"));
  fs.writeFileSync(path.join(out, "index.html"), html);
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify({ file_path: path.join(out, "index.html"), root: out, files: Object.keys(files),
    capabilities: { db: {}, comments: {} }, url_file: "INTAKE.md (the page's link)" }, null, 1));
  console.log(`page -> ${path.relative(ROOT, out)}/index.html (${recs.length} levels, ${Object.keys(files).length} pictures; publish.json lists the files)`);
}

// newest revision per id (WORKBOOKS.md row 4: a revision doc per save; deleted: true removes it)
function newest(docs) { const by = {}; for (const d of docs) { const x = d.data || d; if (!x || !x.id) continue; if (!by[x.id] || String(x.at) > String(by[x.id].at)) by[x.id] = x; }
  return Object.values(by).filter(x => !x.deleted); }
function pull(key, dump) {
  const r = load(key), D = rd(path.resolve(dump));
  const all = Array.isArray(D) ? D : Object.values(D).flat();
  const mine = all.map(d => d.data || d).filter(x => x && x.lv === key);
  const marks = newest(mine.filter(x => x.type === "mark")).map(x => ({ id: x.id, t: x.t, t1: x.t1, kind: x.kind, what: x.what || "" })).sort((a, b) => a.t - b.t);
  const pick = newest(mine.filter(x => x.type === "pick")).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || null;
  const notes = newest(mine.filter(x => x.type === "note")).map(x => ({ id: x.id, card: x.card, rate: x.rate, note: x.note }));
  if (marks.length) r.answers.marks = marks; if (pick) r.answers.pick = { palette: pick.palette, look: pick.look }; if (notes.length) r.answers.notes = notes;
  save(r); console.log(`${key}: ${r.answers.marks.length} marks, palette ${JSON.stringify(r.answers.pick && r.answers.pick.palette)}, look ${r.answers.pick && r.answers.pick.look}, ${r.answers.notes.length} notes`);
}

function toBrief(r, base = {}) {
  const A = r.answers || {}, b = Object.assign({}, base);
  b.name = b.name || r.name; b.song = isNaN(+r.song) ? r.song : +r.song;
  if (r.from) b.from = r.from; b.to = r.to; b.tier = b.tier || r.tier;
  const cuts = [];
  for (const m of A.marks || []) { if (!CUT.has(m.kind)) continue; cuts.push({ t: m.t, kind: m.kind, what: m.what || "" });
    if (m.t1 && (A.marks || []).every(q => q === m || Math.abs(q.t - m.t1) > 2)) cuts.push({ t: m.t1, kind: "transition", what: `end of the ${m.kind}` }); }
  if (cuts.length) { b.marks = cuts.sort((x, y) => x.t - y.t); b.marksOnly = true; }   // his marks win (INTAKE.md)
  const ev = (A.marks || []).filter(m => m.kind === "event").map(m => m.t);
  if (ev.length) b.moments = Object.assign({}, typeof b.moments === "object" ? b.moments : {}, { events: ev });
  const P = A.pick && A.pick.palette;
  if (P) { const card = typeof P === "string" ? r.palettes.find(p => p.id === P) : P; if (card) b.palette = { hue: Math.round(card.hue), accent: Math.round(card.accent ?? (card.hue + 150) % 360) }; }
  const lk = A.pick && A.pick.look && (r.looks || []).find(l => l.id === A.pick.look);
  if (lk && lk.sectionLook) b.sectionLook = Object.assign({}, lk.sectionLook);
  if (A.pick && A.pick.look) b.intake = { key: r.key, look: A.pick.look, dress: lk && lk.sectionLook ? null   // typebuild dresses it per section itself
    : `node tools/decochunk.js build --spec ${b.out || "specs/<built spec>.json"} --only ${A.pick.look}` };
  return b;
}
function brief(key, out) {
  const r = load(key), f = out ? path.resolve(out) : null, base = f && fs.existsSync(f) ? rd(f) : {};
  if (f && !base.out) base.out = "specs/" + path.basename(f).replace(/\.types\.json$/, ".json");
  const b = toBrief(r, base);
  if (f) { fs.writeFileSync(f, JSON.stringify(b, null, 1) + "\n"); console.log("brief -> " + path.relative(ROOT, f)); } else console.log(JSON.stringify(b, null, 1));
  console.log(`  ${(b.marks || []).length} cuts from his marks, ${((b.moments || {}).events || []).length} events, palette ${JSON.stringify(b.palette || null)}, look ${b.intake ? b.intake.look : "-"}`);
  if (b.intake) console.log(b.intake.dress ? "  after typebuild --run, dress it: " + b.intake.dress : `  section look ${JSON.stringify(b.sectionLook)}: typebuild dresses each section itself`);
}

// ---- how long the build takes (tools/eta.js): his choices as the estimator reads them -- the page's choices() does the same
const buildRows = () => { const f = path.join(ROOT, "knowledge", "timings", "builds.jsonl"); return fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean) : []; };
function choices(r, o = {}) {
  const A = r.answers || {}, cuts = (A.marks || []).filter(m => CUT.has(m.kind)).length, lk = A.pick && A.pick.look && (r.looks || []).find(l => l.id === A.pick.look);
  return { secs: o.secs || Math.round(r.to - r.from), sections: (cuts || (r.proposed || []).length) + 1, modes: [...new Set((r.proposed || []).map(p => p.mode).filter(Boolean))],
    cold: o.warm ? false : true, look: lk ? (lk.sectionLook ? "section" : "chunk") : null, preview: !r.preview };
}
function eta(r, o) { return require("./eta.js").estimate(choices(r, o), buildRows()); }

module.exports = { KINDS, CUT, PALETTES, loudness, paletteCard, recolourLevel, newest, toBrief, create, page, load, choices, eta, buildRows };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const cmd = a[0];
  if (cmd === "new") { const r = create(a[1], { song: opt("--song"), from: opt("--from"), to: opt("--to"), name: opt("--name"), tier: opt("--tier"), marks: opt("--marks") });
    console.log(`${r.key}: song ${r.song} ${r.from}-${r.to} s, ${r.proposed.length} proposed cuts, ${r.hits.length} big hits, ${r.palettes.length} palettes, ${r.looks.length} looks, ${r.answers.marks.length} marks seeded -> knowledge/intake/${r.key}.json`); }
  else if (cmd === "list") { for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith(".json")) : []) { const r = rd(path.join(DIR, f));
    console.log(`${r.key.padEnd(18)} song ${r.song} ${r.from}-${r.to} s  marks ${r.answers.marks.length}  palette ${JSON.stringify(r.answers.pick && r.answers.pick.palette || null)}  preview ${r.preview ? r.preview.made : "-"}`); } }
  else if (cmd === "show") console.log(JSON.stringify(Object.assign({}, load(a[1]), { loud: "[...]" }), null, 1));
  else if (cmd === "preview") preview(a[1], { looks: opt("--looks"), palettes: opt("--palettes"), at: opt("--at"), look: opt("--look"), clips: a.includes("--clips") });
  else if (cmd === "page") page(opt("--out"));
  else if (cmd === "pull") pull(a[1], a[2]);
  else if (cmd === "brief") brief(a[1], opt("--out"));
  else { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
}
