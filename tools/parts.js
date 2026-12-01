// The parts library: a level's finished parts (typebuild sections, tower floors ...) playable while the rest still builds
// (Evgeni 2026-12-01: "while we build we can already play sections/parts of the level. i would do a library of such and update
// when needed, but ... its a hassle and spams the gd"). PARTS.md has the whole flow.
//
// Every builder hands each part over the moment it is checked: typebuild after each section, towergen after each floor.
// The library keeps the newest version of each part (a new version only when the part really changed) and, after every
// change, joins the ready parts into ONE preview level per level being built -- the parts end to end, each behind a reset gate
// (cube, gravity down, normal size, its own speed: stretched portal stacks) and a seek of the song to its own part -- named
// "GDLM P <level>" (a fixed name: installing it again REPLACES that one entry in My Levels, so GD's list gets one slot per
// level, never a pile; "GDLM ..." names hot-install with GD open). The preview also goes to the viewer's in-progress list
// (build stage, session "parts") with the parts' own routes joined, and to the project's shared folder
// (/mnt/project-files/previews/), where the PC thread picks it up.
//
//   const PT = require("./parts.js");
//   PT.begin(level, { name, ids?, song? })        a new build: which parts it will have (ids, in order); old parts stay
//                                                 playable (marked old) until their new version lands
//   PT.put(level, id, { levelStr | spec, events?, label?, order?, songFrom?, song? })
//                                                 a part is ready (spec: built with make.js's build(), no solve)
//   PT.compose(level, { only?, from? })           -> { levelStr, events, ok, parts } the joined preview
//   PT.preview(level, o)                          compose + write local/parts/<level>/preview.gdlvl (+ share, + viewer stage)
//
//   node tools/parts.js list                      every level with parts: name, parts ready / expected, newest change
//   node tools/parts.js show <level>              its parts, versions, when, whether the preview's route clears
//   node tools/parts.js preview <level> [--only s3,s4 | --from s3] [--out f.gdlvl]   rebuild the preview (a subset too)
//   node tools/parts.js install <level | preview.gdlvl> [--only ... | --from ...]   ON THE PC: the newest preview (local/parts or
//        local/previews, the copy the PC thread brought from the shared folder) into GD under its one fixed name
//        (tools/install.js --local: GD closed -> the save; GD open -> the probe mod's inbox)
//   node tools/parts.js remove <level>            drop a level's parts (the finished level replaced them)
// Env: GDLM_PARTS_DIR (default local/parts), GDLM_PARTS_SHARE (default /mnt/project-files/previews when that folder exists;
// "off" = none), GDLM_PARTS=off (builders hand nothing over). Test: node tests/parts.js
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const DIR = () => process.env.GDLM_PARTS_DIR || path.join(ROOT, "local", "parts");
const SHARE = () => { const e = process.env.GDLM_PARTS_SHARE; if (e === "off") return null; if (e) return e;
  return fs.existsSync("/mnt/project-files") ? "/mnt/project-files/previews" : null; };
const keyOf = level => String(level).replace(/\.gdlvl$/, "").replace(/^.*[\\/]/, "").replace(/[^\w-]+/g, "_");
const dirOf = level => path.join(DIR(), keyOf(level));
const MODE_PORTAL = 12, GRAV_DOWN = 10, SIZE_NORMAL = 99, DUAL_OFF = 287;
const SPEED_PORTAL = { 0: 201, 1: 200, 2: 202, 3: 203, 4: 1334 };   // header kA4 -> its speed portal (kA4 0 = 1x, 1 = 0.5x)
const GAP = 4;          // empty columns between one part's end and the next part's gate
const STACK_TOP = 1500; // the gate's portals reach this high (a flying part can end anywhere in its band)

function readIdx(level) { try { return JSON.parse(fs.readFileSync(path.join(dirOf(level), "index.json"), "utf8")); } catch (e) { return null; } }
function writeIdx(level, idx) { const d = dirOf(level); fs.mkdirSync(d, { recursive: true }); idx.at = new Date().toISOString();
  const f = path.join(d, "index.json"), tmp = f + ".tmp" + process.pid; fs.writeFileSync(tmp, JSON.stringify(idx, null, 1)); fs.renameSync(tmp, f); return idx; }
// GD's name for the preview: one fixed name per level, "GDLM" first (the probe mod hot-installs only those), GD's 20 characters
function gdName(name) { const n = String(name || "").replace(/^GDLM\s*\d*\s*/i, "").replace(/-GDWB$/i, "").replace(/[^\w ]+/g, " ").trim();
  return ("GDLM P " + (n || "level")).slice(0, 20).trim(); }
const order = (idx, p) => idx.expect && idx.expect.includes(p.id) ? idx.expect.indexOf(p.id) : 1000 + (p.order ?? 0);

function begin(level, o = {}) {
  const idx = readIdx(level) || { level: keyOf(level), parts: {} };
  idx.name = o.name || idx.name || keyOf(level); idx.gdName = gdName(idx.name);
  if (o.song) idx.song = o.song;
  if (Array.isArray(o.ids)) { idx.expect = o.ids.slice(); for (const p of Object.values(idx.parts)) p.old = true; }
  idx.build = new Date().toISOString();
  return writeIdx(level, idx);
}

function put(level, id, o = {}) {
  if (process.env.GDLM_PARTS === "off") return null;
  const { GD } = require("./io.js");
  let levelStr = o.levelStr;
  if (!levelStr && o.spec) { const { build } = require("./make.js"); levelStr = GD.serializeLevel(build(Object.assign({}, o.spec, { signature: false, outro: false }), "parts:" + keyOf(level) + ":" + id, {}).level); }
  if (!levelStr) throw new Error("parts.put: a levelStr or a spec is needed");
  // presses by place ([{x, x1}], a builder's seed plan: tools/seedsolve.js) -> the part's route, timed on its own speed portals
  if (!o.events && Array.isArray(o.presses) && o.presses.length) try { const L = GD.parseLevel(levelStr), tl = GD.SYNC.timeline(GD.makeWorld(L.objects, L.header));
    o = Object.assign({}, o, { events: require("./seedsolve.js").seedEvents(o.presses.map(q => ({ t: GD.SYNC.tOfX(tl, q.x), hold: q.x1 != null ? Math.max(0.02, GD.SYNC.tOfX(tl, q.x1) - GD.SYNC.tOfX(tl, q.x)) : 0.02 }))) }); } catch (e) {}
  const idx = readIdx(level) || begin(level, { name: o.name });
  if (o.song) idx.song = o.song;
  const hash = crypto.createHash("sha1").update(levelStr).digest("hex").slice(0, 12), old = idx.parts[id];
  const changed = !old || old.hash !== hash;
  const p = { id, label: o.label || (old && old.label) || id, order: o.order ?? (old && old.order), hash, v: changed ? ((old && old.v) || 0) + 1 : old.v,
    at: changed ? new Date().toISOString() : old.at, songFrom: o.songFrom ?? null, file: id + ".gdlvl" };
  if (Array.isArray(o.events)) p.events = o.events.map(e => ({ tick: e.tick, type: e.type }));
  idx.parts[id] = p;
  fs.mkdirSync(dirOf(level), { recursive: true });
  if (changed) fs.writeFileSync(path.join(dirOf(level), p.file), levelStr);
  writeIdx(level, idx);
  if (changed && o.compose !== false) try { preview(level, { quiet: o.quiet }); } catch (e) { if (!o.quiet) console.log("parts: preview of " + keyOf(level) + " failed: " + e.message); }
  return p;
}

// the ready parts in play order (o.only: ids; o.from: that id on)
function pick(idx, o = {}) {
  let list = Object.values(idx.parts).sort((a, b) => order(idx, a) - order(idx, b));
  if (o.only) { const want = [].concat(o.only); list = list.filter(p => want.includes(p.id)); }
  if (o.from) { const i = list.findIndex(p => p.id === o.from); if (i >= 0) list = list.slice(i); }
  return list;
}

// fresh group numbers per part (a trigger of one part never moves another part's objects); GD ignores groups past 9999
function renameGroups(objs, next, GD) {
  const isTrig = q => ((GD.objInfo(q.id) || {}).kind) === "trigger";
  const map = new Map(), g = v => { v = +v; if (!map.has(v)) map.set(v, next.n++); return map.get(v); };
  for (const q of objs) { const p = q.props || {};
    if (p[57] != null && p[57] !== "") p[57] = String(p[57]).split(".").filter(Boolean).map(g).join(".");
    if (isTrig(q)) { if (q.id !== 899 && p[51] != null && +p[51] > 0) p[51] = String(g(p[51])); if (p[71] != null && +p[71] > 0) p[71] = String(g(p[71])); } }
  if (next.n > 9999) throw new Error("parts: more than 9999 groups in the preview");
}
const kA = (h, k) => { const m = String(h).match(new RegExp("(?:^|,)" + k + ",([-0-9.]*)")); return m ? +m[1] || 0 : 0; };

function compose(level, o = {}) {
  const { GD } = require("./io.js");
  const idx = readIdx(level); if (!idx) throw new Error("no parts for " + keyOf(level));
  const list = pick(idx, o); if (!list.length) throw new Error("no parts ready for " + keyOf(level));
  const objects = [], next = { n: 1 }, placed = [];
  let header = null, X = 0;
  for (const [i, p] of list.entries()) {
    const L = GD.parseLevel(fs.readFileSync(path.join(dirOf(level), p.file), "utf8"));
    const objs = L.objects.filter(q => q.id !== 3600);   // each part's own end trigger goes
    renameGroups(objs, next, GD);
    const minX = Math.min(0, ...objs.map(q => q.x)), maxX = Math.max(0, ...objs.map(q => q.x));
    const dx = i === 0 ? 0 : X - minX, sp = kA(L.header, "kA4");
    if (i === 0) header = L.header;
    else {
      // the reset gate one column before the part: whatever the part before ended in, this one starts as it was built
      const gx = dx + minX - 30;
      for (let y = 15; y < STACK_TOP; y += 90) for (const id of [MODE_PORTAL, GRAV_DOWN, SIZE_NORMAL, DUAL_OFF, SPEED_PORTAL[sp] || 201])
        objects.push({ id, x: gx + (id === MODE_PORTAL ? 0 : id === GRAV_DOWN ? -10 : id === SIZE_NORMAL ? -20 : id === DUAL_OFF ? -30 : 10), y, rot: 0, flipX: false, flipY: false, props: { 1: String(id) } });
      // the song to this part's own place (a Song trigger on the main song's id = a seek, MUSIC.md)
      const song = idx.song && idx.song.id;
      if (song && p.songFrom != null) objects.push({ id: 1934, x: gx - 40, y: 15, rot: 0, flipX: false, flipY: false,
        props: { 1: "1934", 392: String(song), 406: "1", 409: "250", 10: "0.5", 421: "1", 422: "0.5", 408: String(Math.max(0, Math.round(p.songFrom * 1000))) } });
    }
    for (const q of objs) { q.x += dx; objects.push(q); }
    placed.push({ id: p.id, label: p.label, v: p.v, old: !!p.old, x0: dx, x1: maxX + dx, header: L.header, events: p.events });
    X = maxX + dx + (GAP + 1) * 30;
  }
  // the preview's header: the first part's, its song where the first part starts, not a lives / checkpoint level
  if (idx.song && list[0].songFrom != null) header = /(^|,)kA13,/.test(header) ? header.replace(/(^|,)kA13,[-0-9.]*/, "$1kA13," + list[0].songFrom.toFixed(2)) : header + ",kA13," + list[0].songFrom.toFixed(2);
  objects.push({ id: 3600, x: X + 60, y: 15, rot: 0, flipX: false, flipY: false, props: { 1: "3600" } });
  const lvl = { header, objects }, levelStr = GD.serializeLevel(lvl);
  // the parts' own routes, joined: each part's ticks shifted to where the player reaches that part (the speed portals' timeline)
  let events = [], ok = false, why = null;
  try {
    const w = GD.makeWorld(lvl.objects, lvl.header), tl = GD.SYNC.timeline(w);
    if (placed.every(q => q.events && q.events.length)) {
      for (const q of placed) { const pw = GD.makeWorld(GD.parseLevel(fs.readFileSync(path.join(dirOf(level), list.find(p => p.id === q.id).file), "utf8")).objects, q.header);
        const s0 = (GD.run(pw, []).path[0] || {}).x || 0, off = Math.round((GD.SYNC.tOfX(tl, q.x0 + s0) - GD.SYNC.tOfX(GD.SYNC.timeline(pw), s0)) * 240);
        for (const e of q.events) events.push({ tick: e.tick + off, type: e.type });
        if (events.length && events[events.length - 1].type === "press") events.push({ tick: events[events.length - 1].tick + 2, type: "release" }); }
      const r = GD.run(w, events); ok = !!(r.done && !r.dead); if (!ok) why = "the joined route dies at x " + Math.round(((r.path || [])[r.path.length - 1] || {}).x || 0);
    } else why = "a part has no route";
  } catch (e) { why = e.message; }
  return { levelStr, level: lvl, events: ok ? events : [], ok, why, parts: placed.map(q => ({ id: q.id, label: q.label, v: q.v, old: q.old, x0: q.x0, x1: q.x1 })), name: idx.gdName || gdName(idx.name), song: idx.song };
}

function preview(level, o = {}) {
  const { GD, pack, writeGdlvl } = require("./io.js");
  const c = compose(level, o), idx = readIdx(level);
  const desc = "Preview of " + (idx.name || keyOf(level)) + " while it builds: " + c.parts.map(p => p.label + (p.old ? " (old)" : "")).join(", ");
  const rec = GD.newRecord(c.name, desc.slice(0, 170));
  if (c.song && c.song.id) GD.setField(rec, "k45", "i", String(c.song.id));
  const sub = o.only || o.from, out = o.out || path.join(dirOf(level), sub ? "preview_part.gdlvl" : "preview.gdlvl");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  writeGdlvl(out, rec, c.level);
  if (!sub) {
    idx.preview = { at: new Date().toISOString(), parts: c.parts.map(p => p.id + " v" + p.v + (p.old ? " old" : "")), ok: c.ok, why: c.why, name: c.name };
    writeIdx(level, idx);
    fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: c.events, from: "tools/parts.js" }));
    const sh = SHARE(); if (sh) try { fs.mkdirSync(sh, { recursive: true }); fs.copyFileSync(out, path.join(sh, keyOf(level) + ".gdlvl"));
      fs.writeFileSync(path.join(sh, keyOf(level) + ".json"), JSON.stringify({ name: c.name, level: idx.name, at: idx.preview.at, parts: idx.preview.parts, routeOk: c.ok }, null, 1)); } catch (e) {}
    // the viewer's in-progress list: a build stage the viewer plays with the joined route (or as a ghost)
    try { require("./stages.js").put({ session: "parts", base: keyOf(level) + "_preview", name: c.name, stage: "layout", levelStr: c.levelStr,
      note: c.parts.length + " parts ready: " + c.parts.map(p => p.id).join(" "), data: c.ok ? { events: c.events } : undefined }); } catch (e) {}
  }
  if (!o.quiet) console.log(`parts: ${path.relative(process.cwd(), out)} = ${c.name}: ${c.parts.map(p => `${p.id} v${p.v}${p.old ? " (old)" : ""}`).join(", ")}; route ${c.ok ? "clears" : "none (" + c.why + ")"}`);
  return Object.assign(c, { file: out });
}

function list() {
  let ds = []; try { ds = fs.readdirSync(DIR()); } catch (e) {}
  return ds.map(d => readIdx(d)).filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function remove(level) { fs.rmSync(dirOf(level), { recursive: true, force: true }); }

module.exports = { begin, put, compose, preview, list, read: readIdx, remove, gdName, keyOf, dirOf };

if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0], arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const sel = { only: arg("--only") ? arg("--only").split(",") : undefined, from: arg("--from") || undefined };
  if (cmd === "list" || !cmd) {
    for (const x of list()) { const ps = Object.values(x.parts), ready = ps.filter(p => !p.old).length;
      console.log(`${x.level.padEnd(34)} ${x.gdName}  ${ready}${x.expect ? "/" + x.expect.length : ""} parts new${ps.length > ready ? `, ${ps.length - ready} old` : ""}  ${x.at}`); }
  } else if (cmd === "show") {
    const x = readIdx(a[1]); if (!x) { console.log("no parts for " + a[1]); process.exit(1); }
    console.log(`${x.name} -> GD "${x.gdName}"${x.song ? `, song ${x.song.id}` : ""}`);
    for (const p of pick(x)) console.log(`  ${p.id.padEnd(8)} v${p.v}  ${p.old ? "old " : "new "} ${p.label}  ${p.at}${p.events ? "" : "  (no route)"}`);
    if (x.expect) { const miss = x.expect.filter(id => !x.parts[id]); if (miss.length) console.log("  not built yet: " + miss.join(" ")); }
    if (x.preview) console.log(`  preview ${x.preview.at}: route ${x.preview.ok ? "clears" : "none (" + x.preview.why + ")"}`);
  } else if (cmd === "preview") preview(a[1], Object.assign({ out: arg("--out") || undefined }, sel));
  else if (cmd === "install") {
    const k = keyOf(a[1]), cands = [/\.gdlvl$/.test(a[1]) ? path.resolve(a[1]) : null, path.join(dirOf(k), "preview.gdlvl"), path.join(ROOT, "local", "previews", k + ".gdlvl")].filter(f => f && fs.existsSync(f));
    let file = cands.sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs)[0];
    if (sel.only || sel.from) file = preview(k, sel).file;
    if (!file) { console.log(`no preview of ${k} on this computer (local/parts/${k}/ or local/previews/${k}.gdlvl)`); process.exit(1); }
    const r = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "install.js"), file, "--local"].concat(a.includes("--dry") ? ["--dry"] : []), { stdio: "inherit", windowsHide: true });
    process.exit(r.status || 0);
  } else if (cmd === "remove") { remove(a[1]); console.log("removed parts of " + keyOf(a[1])); }
  else { console.log("usage: node tools/parts.js list | show <level> | preview <level> [--only a,b | --from a] | install <level> | remove <level>"); process.exit(1); }
}
