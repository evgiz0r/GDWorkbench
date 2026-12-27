// node tools/wbshots.js <row.json.gz | level.gdlvl> [--route r.json] [--at t1,t2,..] [--n 6] [--out sheet.png] [--zoom 3 --shift dx,dy] [--pos] [--phone]
// (--phone: a 20:9 phone's view, yellow dashes where a 16:9 screen ends)
// (--zoom / --shift: a close-up, the view scaled about its centre moved dx, dy world units: small drawn avatars, joints) (--pos prints the player's world x, y per frame)
// What the workbench viewer (WORKBENCH.md) shows at a level's busiest spots, BEFORE he opens it. Evgeni 2026-12-14: "maybe
// take like 1-2 screenshots before posting a level in the viewer especially in more complex parts its all bugged and could
// be found by you". It runs the page's own libs (lib/scene.js prepare / follow / draw) in headless Chromium, at the page's
// game zoom with GD's own zoom and offset (follow().z), and writes one sheet of frames, each labelled with its time and why
// it was picked (start, mode change, zoom / camera trigger, the route's death, the end). Look at the sheet before you tell
// him a version is up; fix what is broken first.
// It also prints machine checks per frame: DEATH (the route dies before the end), OFFVIEW (the player outside the frame).
// tools/wip.js put runs it by itself after writing a workbench row (sheet beside the row as <stamp>__<session>.png;
// `--no-shots` skips it); exit code 0 even with findings (they are printed as "wbshots: !! ...").
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const ROOT = path.join(__dirname, "..");
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js"];
const TPS = 240;

function loadRow(file, routeFile) {
  if (/\.json\.gz$/.test(file)) return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
  if (/\.json$/.test(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const { readGdlvl } = require("./io.js"), L = readGdlvl(file);
  let events = [];
  const rf = routeFile || [file.replace(/\.gdlvl$/, ".route.json"), file.replace(/\.gdlvl$/, ".planned.json")].find(f => fs.existsSync(f));
  if (rf) { const r = JSON.parse(fs.readFileSync(rf, "utf8")); events = r.events || r; }
  else { try { const c = require("./solutions.js").get(L.levelStr, true); if (c && c.events) events = c.events; } catch (e) {} }
  return { name: L.name, level: L.levelStr, solution: { events } };
}

// the spots: start, every mode change, zoom / camera triggers, the death, the end; then the n most spread out
function spots(L, n) {
  const p = L.path, out = [{ t: 1, why: "start" }];
  for (let k = 1; k < p.length; k++) if (p[k].mode !== p[k - 1].mode) out.push({ t: k / TPS + 0.6, why: "mode " + p[k].mode });
  const V = L.vfx || {};
  for (const e of (V.zoom || [])) if (e.t > 0.5) out.push({ t: e.t + Math.max(0.3, e.dur || 0), why: "zoom " + e.to });
  for (const e of (V.statics || [])) out.push({ t: e.t + Math.max(0.3, e.dur || 0), why: "static camera" });
  if (L.death && !L.death.noRoute) out.push({ t: Math.max(0, L.death.t - 0.3), why: "DEATH", death: true });
  out.push({ t: Math.max(0, (p.length - 1) / TPS - 1.5), why: "end" });
  out.sort((a, b) => a.t - b.t);
  const pick = out.filter(s => s.death || s.why === "start");
  const rest = out.filter(s => !pick.includes(s));
  while (pick.length < n && rest.length) {   // farthest from what is picked first
    let bi = 0, bd = -1;
    rest.forEach((s, i) => { const d = Math.min(...pick.map(q => Math.abs(q.t - s.t))); if (d > bd) { bd = d; bi = i; } });
    if (bd < 1.5 && pick.length >= 2) break;
    pick.push(rest.splice(bi, 1)[0]);
  }
  return pick.sort((a, b) => a.t - b.t);
}

async function shots(row, o = {}) {
  let chromium; try { ({ chromium } = require("playwright")); } catch (e) { return { skipped: "no playwright" }; }
  const H = 540, W = o.phone ? Math.round(H * 20 / 9) : 960, n = o.n || 6;   // phone: GD keeps the height and shows more at the sides
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: W, height: H } });
  await pg.setContent(`<canvas id=c width=${W} height=${H}></canvas>`);
  // the engine the row was checked with is what the page draws it with (WORKBENCH.md "Engines"); else this checkout's lib/
  let eng = null; if (row.engine) try { eng = require("./workbench.js").loadEngine(row.engine); } catch (e) {}
  if (eng) { await pg.addScriptTag({ content: eng }); await pg.evaluate(() => { window.GD = window.WB_ENGINE; }); }
  else for (const f of LIBS) await pg.addScriptTag({ content: fs.readFileSync(path.join(ROOT, "lib", f), "utf8") });
  const meta = await pg.evaluate(({ row, n, at }) => {
    const S = GD.SCENE; window.L = S.prepare(row.level, row.solution && row.solution.events); const L = window.L, TPS = 240;
    return { dur: (L.path.length - 1) / TPS, death: L.death, at };
  }, { row, n, at: o.at || null });
  const L0 = await pg.evaluate(() => ({ path: L.path.map(s => ({ mode: s.mode })), death: L.death, vfx: L.vfx ? { zoom: L.vfx.zoom, statics: L.vfx.statics.map(e => ({ t: e.t, dur: e.dur })) } : null }));
  const list = o.at ? o.at.map(t => ({ t, why: "asked" })) : spots(L0, n);
  const frames = [], found = [];
  for (const s of list) {
    const r = await pg.evaluate(({ t, W, H, zm, sh }) => {
      const S = GD.SCENE, c = document.getElementById("c"), ctx = c.getContext("2d"), base = Math.min(H / (30 * 10.67), W / (30 * 19));
      const k = Math.max(0, Math.min(L.path.length - 1, Math.round(t * 240))), f = S.follow(L, k, W, H, base), scale = base * (f.z || 1) * zm;
      f.cx += sh[0]; f.cy += sh[1];
      S.draw(ctx, L, { W, H, scale, cx: f.cx, cy: f.cy }, k, { route: true, mirror: true });
      const p = L.path[k]; const cx0 = f.cx, cy0 = f.cy; const X0 = 0, X = W / 2 + (p.x - f.cx) * scale, Y = H / 2 - (p.y - f.cy) * scale;
      return { png: (() => { if (W > 1000) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = "#ff0"; for (const x of [W / 2 - 480, W / 2 + 480]) for (let y = 0; y < H; y += 24) ctx.fillRect(x, y, 2, 8); } return c.toDataURL("image/png"); })(), X, Y, px: p.x, py: p.y, cx: cx0, cy: cy0 };
    }, { t: s.t, W, H, zm: o.zoom || 1, sh: o.shift || [0, 0] });
    const off = r.X < 0 || r.X > W || r.Y < 0 || r.Y > H;
    if (off && !o.zoom) found.push(`OFFVIEW at ${s.t.toFixed(2)} s (${s.why}): the player is outside the frame`);
    if (o.pos) console.log(`wbshots: ${s.t} s player at x ${Math.round(r.px)}, y ${Math.round(r.py)} (view centre ${Math.round(r.cx)}, ${Math.round(r.cy)})`);
    frames.push({ ...s, png: r.png, off });
  }
  if (meta.death && !meta.death.noRoute) found.unshift(`DEATH at ${meta.death.t.toFixed(2)} s (x ${Math.round(meta.death.x)}): the route does not clear`);
  if (meta.death && meta.death.noRoute) found.unshift("no route: a ghost run (the frames follow the level's speed)");
  // the sheet: 2 columns, a label under each frame
  const cols = 2, rows = Math.ceil(frames.length / cols), fw = o.phone ? 800 : 640, fh = 360, lh = 22;
  await pg.setViewportSize({ width: cols * fw, height: rows * (fh + lh) });
  await pg.setContent(`<body style="margin:0;background:#111;font:14px sans-serif;color:#eee">${frames.map(f =>
    `<div style="display:inline-block;width:${fw}px;vertical-align:top"><img src="${f.png}" width=${fw} height=${fh} style="display:block">` +
    `<div style="height:${lh}px;line-height:${lh}px;padding-left:6px;${f.death || f.off ? "color:#ff6b8b" : ""}">${(row.name || "")} · ${f.t.toFixed(2)} s · ${f.why}${f.off ? " · OFFVIEW" : ""}</div></div>`).join("")}</body>`);
  const out = o.out || "wbshots.png";
  await pg.screenshot({ path: out, fullPage: true });
  await b.close();
  return { out, frames: frames.map(f => ({ t: +f.t.toFixed(2), why: f.why, off: f.off })), found };
}

module.exports = { shots, spots, loadRow };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0] || a[0] === "-h") { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 10).join("\n")); process.exit(0); }
  const row = loadRow(a[0], opt("--route"));
  const out = opt("--out") || a[0].replace(/(\.json\.gz|\.json|\.gdlvl)$/, "") + ".png";
  shots(row, { out, phone: a.includes("--phone"), pos: a.includes("--pos"), n: +opt("--n") || 6, zoom: +opt("--zoom") || 0, shift: opt("--shift") ? opt("--shift").split(",").map(Number) : null, at: opt("--at") ? opt("--at").split(",").map(Number) : null }).then(r => {
    if (r.skipped) { console.log("wbshots: skipped (" + r.skipped + ")"); return; }
    console.log(`wbshots: ${r.out} (${r.frames.map(f => f.t + " s " + f.why).join(", ")})`);
    for (const f of r.found) console.log("wbshots: !! " + f);
    if (!r.found.length) console.log("wbshots: no machine findings; LOOK at the sheet before telling him it's up");
    // can the play be seen (small, washed out, lit over, one look): tools/seeplay.js, --no-see skips it
    if (!a.includes("--no-see") && !opt("--at") && r.found && row.solution) return require("./seeplay.js").measure(row, { every: 3 }).then(q => { if (!q.skipped) for (const f of q.found) console.log("wbshots: !! " + f); });
  }).catch(e => { console.log("wbshots: failed: " + e.message); });
}
