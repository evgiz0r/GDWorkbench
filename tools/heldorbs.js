// node tools/heldorbs.js [--dir <attempts folder>] [--min 4] [--level <name part>] [--out f.jsonl]   scan every probe log
//   --names only says which logs have a level file.  --resume carries on (one line per finished level name in <out>.done); it exits 3 past 1.8 GB: run it again with --resume
// node tools/heldorbs.js --table [f.jsonl]                                                  the grouped table (markdown)
//   A player that REACHES an orb (first touch) on a button already held --min ticks: did GD take the orb, and does our sim? One row per case,
//   written as it is found (default local/heldorbs/cases.jsonl). Numbers only. Built 2026-12-25 for Blissful Anguish 3361 (a held
//   ship, a dash orb: the sim dashes, GD does not) and Crystal #4 (the held wave).
//   GD "taken" is read off the motion while the boxes overlap (and 2 ticks after): the vertical speed jumps by over KICK in the
//   air, gravity flips, a dash (speed 0 on a straight line) or a spider jump; a tick where a portal, pad or landing explains it is
//   "unclear". Cases left out: No Touch orbs (key 121), toggle orbs (they move nothing), duals, platformer. Orbs in a group some trigger moves, turns or
//   toggles are marked "movable" and counted apart. "same" = our sim, fed the same presses, stands within 2 units there: only
//   then is the level the one that was played and the sim's answer comparable (levels are edited; practice starts have no sim).
const fs = require("fs"), path = require("path");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const OUT = opt("--out", path.join(process.cwd(), "local", "heldorbs", "cases.jsonl"));
const FLY = ["ship", "ufo", "swing", "wave"];
if (a.includes("--table")) { const i = a.indexOf("--table"); table(a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : OUT); } else if (require.main === module) scan(a.includes("--names"));

function table(f) {
  const R = fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map(l => JSON.parse(l)), U = new Map();
  // GD acts on the first touching tick, a tick before the scan's slightly smaller box: a kick or flip then is this orb, not an earlier use
  for (const r of R) if (r.used && +r.used.split("+")[1] >= r.held - 1 && r.gd === "taken") r.used = null;
  // speed 0 from the first tick on: already dashing (into this orb a tick earlier, or from the one before), not readable as "not taken"
  for (const r of R) if (r.gd === "not" && !/ship|ufo|swing|wave/.test(r.mode) && r.next.every(q => q[1] === 0)) { r.gd = "unclear"; r.why = "already dashing"; }
  // one spot = level + orb + mode + the press used or not + GD's answer; attempts on the same spot count once
  for (const r of R) { const k = [r.level, r.ox, r.oy, r.mode, !!r.used, r.gd].join("|"), u = U.get(k); if (!u) U.set(k, { ...r, n: 1 }); else { u.n++; if (!u.same && r.same) Object.assign(u, r, { n: u.n }); } }
  const L = [...U.values()], sel = L.filter(r => r.same && !r.movable && r.gd !== "unclear");
  console.log(`${R.length} cases, ${L.length} spots; ${sel.length} spots counted (sim on the same path, orb fixed, answer clear)\n`);
  for (const [t, m] of [["Flying modes", r => FLY.includes(r.mode)], ["Control", r => !FLY.includes(r.mode)]]) {
    const G = new Map(); for (const r of sel.filter(m)) { const k = [r.mode, r.orb, r.used ? "used" : "unused", r.pmode === r.mode ? "same mode" : "earlier mode"].join(" | "), g = G.get(k) || { t: 0, n: 0, st: 0, sn: 0, d: 0 }; g[r.gd === "taken" ? "t" : "n"]++; g[r.sim === "taken" ? "st" : "sn"]++; if (r.sim !== r.gd) g.d++; G.set(k, g); }
    console.log(`### ${t}\n\n| mode | orb | press before | began in | GD taken | GD not | sim taken | sim not | disagree |\n|---|---|---|---|---|---|---|---|---|`);
    for (const [k, g] of [...G].sort()) console.log(`| ${k} | ${g.t} | ${g.n} | ${g.st} | ${g.sn} | ${g.d || ""} |`); console.log(""); }
  console.log("### Disagreements\n\n| level | tick | mode | held | press began in | used by | orb | scale | GD | sim | GD vy, next 5 |\n|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of sel.filter(r => r.sim !== r.gd)) console.log(`| ${r.level} | ${r.n0} | ${r.mode} | ${r.held} | ${r.pmode} | ${r.used || "-"} | ${r.orb} | ${r.scale} | ${r.gd} | ${r.sim} | ${r.next.map(q => q[1]).join(" ")} |`);
}

function scan(names) {
  try { require("os").setPriority(19); } catch (e) { }
  const probe = require("./probe.js"), { GD, readGdlvl } = require("./io.js"), { levelOf } = require("./shoot.js"), O = require("../lib/objects.js");
  const dir = opt("--dir", probe.defaultDir()), MIN = +opt("--min", 4), filt = opt("--level", null), KICK = 1.2;
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); const RES = a.includes("--resume"), DONEF = OUT + ".done", did = new Set(RES && fs.existsSync(DONEF) ? fs.readFileSync(DONEF, "utf8").split("\n") : []);
  if (!RES) { fs.writeFileSync(OUT, ""); fs.writeFileSync(DONEF, ""); for (const e of [".nolevel", ".read"]) fs.writeFileSync(OUT + e, ""); }
  // level name -> file, for every local/community/*.gdlvl: names only, kept on disk (all the level strings together are GBs)
  const cdir = path.join(process.cwd(), "local", "community"), nf = path.join(path.dirname(OUT), "names.json"); let CBN = null;
  const community = name => { if (!CBN) { CBN = fs.existsSync(nf) ? JSON.parse(fs.readFileSync(nf)) : {}; const have = new Set(Object.values(CBN).flat()); let add = 0;
      for (const f of fs.existsSync(cdir) ? fs.readdirSync(cdir).filter(f => f.endsWith(".gdlvl") && !have.has(f)) : []) { let n = "?"; try { n = (readGdlvl(path.join(cdir, f)).name || "?").trim(); } catch (e) { } (CBN[n] = CBN[n] || []).push(f); add++; if (add % 10 === 0 && global.gc) global.gc(); }
      if (add) fs.writeFileSync(nf, JSON.stringify(CBN)); }
    const f = CBN[name]; return f ? readGdlvl(path.join(cdir, f[0])).levelStr : null; };
  // a log's level, by its name without spaces, dashes and case: our files (every version; the one whose object count is nearest the
  // log's), then the ladder's copies, the user's own save (read only), the online levels in it, and local/community by name
  const N = q => String(q).toLowerCase().replace(/[^a-z0-9]/g, ""), ourf = path.join(path.dirname(OUT), "ours.json"); let OURS = null, GMF = null;
  const cntOf = q => (q.match(/;/g) || []).length;
  const ours = name => { if (!OURS) { OURS = {}; let raw = fs.existsSync(ourf) ? JSON.parse(fs.readFileSync(ourf)) : null;
      if (!raw) { raw = {}; const main = fs.realpathSync(path.join(process.cwd(), "local", "..")), walk = (d, dep) => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const f = path.join(d, e.name); if (e.isDirectory()) { if (dep && !/community/.test(e.name)) walk(f, dep - 1); } else if (/\.gdlvl$/.test(e.name)) try { const r = readGdlvl(f), k = (r.name || "").trim(); (raw[k] = raw[k] || []).push({ f, n: cntOf(r.levelStr) }); } catch (x) { } } };
        for (const [d, k] of [["levels", 3], ["examples", 2]]) walk(path.join(main, d), k); for (const d of ["wip", "wip_archive"]) walk(path.join(process.cwd(), "local", d), 2); fs.writeFileSync(ourf, JSON.stringify(raw)); }
      for (const k in raw) (OURS[N(k)] = OURS[N(k)] || []).push(...raw[k]); } return OURS[N(name)] || OURS[N("GDLM " + name)] || null; };
  const saved = name => { if (!GMF) { GMF = {}; try { const z = require("zlib"), S0 = require("./gdpaths.js").SAVE, f = path.join(/\.dat$/i.test(S0) ? path.dirname(S0) : S0, "CCGameManager.dat");
        const t = z.gunzipSync(Buffer.from(Buffer.from(fs.readFileSync(f).map(b => b ^ 11)).toString("latin1").replace(/\0/g, "").trim().replace(/-/g, "+").replace(/_/g, "/"), "base64")).toString("utf8");
        for (const e of t.split("<k>kCEK</k>").slice(1)) { const n = /<k>k2<\/k><s>([^<]*)</.exec(e), q = /<k>k4<\/k><s>([^<]+)</.exec(e); if (n && q) GMF[N(n[1])] = q[1]; } } catch (e) { console.log("online levels in the save not read: " + e.message); } }
    const q = GMF[N(name)]; return q ? (q.startsWith("H4s") ? require("zlib").gunzipSync(Buffer.from(q.replace(/-/g, "+").replace(/_/g, "/"), "base64")).toString("utf8") : q) : null; };
  const strOf = (name, objs) => { const m = name.match(/^GDLM c(\d+)$/); if (m) return readGdlvl(path.join(process.cwd(), "local", "community", m[1] + ".gdlvl")).levelStr;
    if (/^official/.test(probe.whatOf(name))) return levelOf(probe.whatOf(name)).levelStr;
    const cand = []; const o = ours(name); if (o) { const best = [...o].sort((p, q) => Math.abs(p.n - objs) - Math.abs(q.n - objs))[0]; try { cand.push(readGdlvl(best.f).levelStr); } catch (e) { } }
    try { cand.push(levelOf(probe.whatOf(name)).levelStr); } catch (e) { } const c = community(name) || community(name.replace(/^GDLM /, "").trim()); if (c) cand.push(c); if (!cand.length) { const g = saved(name); if (g) cand.push(g); }
    return cand.sort((p, q) => Math.abs(cntOf(p) - objs) - Math.abs(cntOf(q) - objs))[0] || null; };
  const byName = new Map(); for (const f of probe.files(dir)) { const k = path.basename(f).replace(/^\d+_/, "").replace(/_\d+\.jsonl$/, ""); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(f); }
  if (names) { let ok = 0, no = []; for (const [k, fs0] of byName) { const b = Buffer.alloc(3000), h = fs.openSync(fs0[0], "r"); fs.readSync(h, b, 0, 3000, 0); fs.closeSync(h); let st = null; for (const l of b.toString("utf8").split("\n")) if (l.includes('"t":"start"')) { try { st = JSON.parse(l); } catch (e) { } break; } let q = null; try { q = st && strOf(st.level, st.objects); } catch (e) { } if (q) ok += fs0.length; else no.push(k + ":" + fs0.length); if (global.gc) global.gc(); } console.log(ok, "logs have a level; none for", no.join(" ")); return; }
  let nl = 0, nc = 0, noLevel = 0, seen = new Set(), i = 0;
  for (const [k, files] of byName) { i++; if ((filt && !k.includes(filt)) || did.has(k)) continue; const lvs = new Map(), seenRun = new Set();
    for (const f of files) { let r; try { r = probe.read(f); } catch (e) { continue; } const st = r.start || {}, T = r.ticks;
      if (!st.level || st.dual || st.platformer || !T || T.length < 20 || seen.has(st.wall_ms)) continue; seen.add(st.wall_ms);
      const vk = st.level + "|" + st.objects; let lv = lvs.get(vk);
      if (lv === undefined) { let s = null; try { s = strOf(st.level, st.objects); } catch (e) { } lv = null; if (s) { const L = GD.parseLevel(s), g = new Set();
          for (const o of L.objects) if (/^(901|1049|1346|1347|1814|1585|2067|3006|3007|3008|3009|3010|3011|3016|3032)$/.test(String(o.id)) && +o.props["51"]) g.add(+o.props["51"]);
          const w = GD.makeWorld(L.objects, L.header), S = [];
          for (const b of w.items) if (b.kind === "orb" && b.d.act !== "toggle" && b.o.props["121"] !== "1") { const p = b.o.props; S.push({ b, x: b.o.x, y: b.o.y, s: +(p["32"] || p["128"] || 1), mv: String(p["57"] || "").split(".").some(q => g.has(+q)) || !!b.dyn }); }
          S.sort((p, q) => p.x - q.x);
          const other = w.items.filter(b => ["mode", "size", "gravity", "speed", "pad", "teleport", "dual"].includes(b.kind)); lv = { w, S, other }; } if (lvs.size > 2) lvs.clear(); lvs.set(vk, lv); }
      if (!lv) { noLevel++; fs.appendFileSync(OUT + ".nolevel", st.level + "\n"); continue; } nl++; fs.appendFileSync(OUT + ".read", st.level + "\t" + st.practice + "\n"); if (!lv.S.length) continue;
      const btn = r.btn.filter(b => b.button === 1 && b.p1), y0 = T[0].p[1] !== undefined ? 90 : 0; let bi = 0, held = false, pt = -1, pm = "", used = null; const cases = [], done = new Set();
      if (st.hold) { held = true; pt = T[0].n - 99; pm = T[0].p[3]; }
      const near = (list, x, y, d) => list.some(b => Math.abs(b.o.x - x) < d && Math.abs(b.o.y - y) < d + 30);
      for (let j = 2; j < T.length; j++) { const t = T[j], p = t.p, q = T[j - 1].p, x = p[8], y = p[9] - y0;
        while (bi < btn.length && btn[bi].n <= t.n) { const b = btn[bi++]; if (b.down && !held) { held = true; pt = b.n; pm = q[3]; used = null; } else if (!b.down) held = false; }
        if (held && t.n > pt && !used && p[3] === q[3]) { const dv = Math.abs(p[2] - q[2]); if (p[4] !== q[4]) used = "flip+" + (t.n - pt); else if (dv > KICK && p[2] !== 0 && p[3] !== "wave") used = "kick+" + (t.n - pt); }
        const early = !held || t.n - pt < MIN;   // reached before the press is MIN ticks old: the press may be meant for it, no case
        const h = p[3] === "wave" ? 6 : (p[3] === "spider" ? 13.5 : 15) * (p[6] < 1 ? 0.6 : 1);
        let lo = 0, hi = lv.S.length; while (lo < hi) { const m = (lo + hi) >> 1; if (lv.S[m].x < x - 90) lo = m + 1; else hi = m; }
        for (let c = lo; c < lv.S.length && lv.S[c].x < x + 90; c++) { const o = lv.S[c], e = 18 * o.s + h - 1; if (done.has(c) || Math.abs(o.x - x) > e || Math.abs(o.y - y) > e) continue; done.add(c); if (early) continue;
          // what GD does while they overlap
          let gd = "not", why = ""; const just = used && t.n - pt - +used.split("+")[1] <= 2;
          for (let m = j; m < T.length; m++) { const P = T[m].p, Q = T[m - 1].p, X = P[8], Y = P[9] - y0; const off = Math.abs(o.x - X) > e + 2 || Math.abs(o.y - Y) > e + 2; if (off && m > j + 1) break;
            if (P[3] !== Q[3] || P[6] !== Q[6]) { why = "portal"; if (gd === "not") gd = "unclear"; break; }
            const dv = P[2] - Q[2], ddy = Math.abs((P[9] - Q[9])), flip = P[4] !== Q[4];
            const dash = Q[2] !== 0 && P[2] === 0 && m + 2 < T.length && T[m + 1].p[2] === 0 && T[m + 2].p[2] === 0 && ddy > 0.05 && Math.abs(ddy - Math.abs(T[m + 1].p[9] - P[9])) < 0.02 && P[3] !== "wave";
            const kick = P[3] === "wave" ? Math.abs(ddy) > 15 : Math.abs(dv) > KICK && P[2] !== 0;
            if (flip || kick || dash || ddy > 25) { if (near(lv.other, X, Y, 45)) { gd = "unclear"; why = "portal/pad near"; } else if (Q[2] === 0 && !flip && !dash && !FLY.includes(P[3])) { gd = "unclear"; why = "from the ground"; } else { gd = "taken"; why = (flip ? "flip" : dash ? "dash" : "kick") + "@" + T[m].n; } break; }
            const hn = btn.some(b => !b.down && b.n === T[m].n); if (hn) { why = "released"; break; } }
          if (gd === "not" && just) { gd = "unclear"; why = "used just before"; }
          if (gd === "not" && T[T.length - 1].n - t.n < 6) { gd = "unclear"; why = "run ends"; }
          cases.push({ level: st.level, log: path.basename(f).split("_")[0], n0: t.n, x: +x.toFixed(2), y: +y.toFixed(2), mode: p[3], mini: p[6] < 1 ? 1 : 0, held: t.n - pt, pmode: pm, used, orb: o.b.d.act || o.b.d.name, id: o.b.o.id, scale: o.s, ox: o.x, oy: o.y, i: o.b.i, movable: o.mv ? 1 : 0, gd, why, next: T.slice(j, j + 6).map(z => [z.n, z.p[2], z.p[4], +(z.p[9] - y0).toFixed(2)]) }); } }
      if (!cases.length) continue;
      const ev = []; for (const b of btn) ev.push({ tick: b.n, type: b.down ? "press" : "release" }); const key = ev.map(e => e.tick + e.type[0]).join() + "|" + st.lt;
      if (seenRun.has(key)) continue; seenRun.add(key);
      let P = null; if (!st.practice || !(st.lt > 0)) try { P = GD.run(lv.w, ev).path; } catch (e) { }
      for (const c of cases) { const s = P && P[c.n0 - 1]; c.same = s && Math.abs(s.x - c.x) < 2 && Math.abs(s.y - c.y) < 2 && s.mode === c.mode ? 1 : 0;
        c.sim = null; if (c.same) { c.sim = "not"; const nx = btn.find(b => b.down && b.n > c.n0), stop = Math.min(P.length, c.n0 + 60, nx ? nx.n - 1 : 1e9);   // a fresh press after a release is another press
          for (let m = Math.max(0, c.n0 - 4); m < stop; m++) { if (Math.abs(P[m].x - c.ox) > 90 && m > c.n0 + 3) break; if ((P[m].used || []).includes(c.i)) { c.sim = "taken"; c.simAt = m + 1; break; } } }
        delete c.i; fs.appendFileSync(OUT, JSON.stringify(c) + "\n"); nc++; } }
    fs.appendFileSync(DONEF, k + "\n"); if (global.gc) global.gc();
    if (process.memoryUsage().rss > 1.8e9) { console.log(`MEMORY ${(process.memoryUsage().rss / 1e9).toFixed(1)} GB after ${k}: stopping, run again with --resume`); process.exit(3); }
    if (i % 10 === 0) console.log(`${i} of ${byName.size} levels, ${nl} attempts, ${nc} cases`); }
  console.log(`DONE ${nl} attempts, ${nc} cases, ${noLevel} levels not found -> ${OUT}`);
}
