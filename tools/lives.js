// node tools/lives.js add <level.gdlvl> [--lives 5] [--checkpoints auto | --every <s> | --at x1,x2 (units)] [--out <file>] [--name <in-game name>] [--route <events.json>] [--gain 1 [--gain-at x1,x2]] [--mid a,b,c (a checkpoint mid each span too)] [--respawn off | --respawn-pause 1.5] [--hud-relock] [--groups g0]
// node tools/lives.js check <level.gdlvl> [--attempts 6] [--route] [--solve]   (--route: the level's own route from each checkpoint, seconds; --solve: a full solve each)
// node tools/lives.js spots <level.gdlvl> [--every <s>]
// node tools/lives.js noshake <level.gdlvl> [--out f]   (a finished lives level: no shakes replayed by a respawn teleport)
//   Lives and checkpoints on ANY classic level (LIVES.md; lib/lives.js builds the GD 2.2 trigger logic):
//   --gain N: N lives more at each checkpoint the player reaches on foot (the tower: 3 lives, +1 a floor); --respawn off: no
//          slow-motion "-1 LIFE 3 2 1" (a level with its own countdown at each checkpoint, the tower's doors)
//   add    shifts the level right by the start lane (lib/lives.js LANE, ~0.5 s of flat run at the start speed, the player hidden until it is placed; the saved
//          route's ticks shift with it), puts the start logic in the lane, a checkpoint at each spot and the reset before
//          the end. --lives N (default 5). Spots: --at x (units, in the ORIGINAL level), --every s (one about every s seconds
//          of the route), or auto (= --every 15). Each spot is a calm moment of the saved route: a cube on its floor at the
//          start speed and normal gravity, no press for 0.4 s either side, the column above clear.
//   check  plays a session in the sim (every attempt runs the saved route's presses until the death that the route
//          itself never meets, so it dies where the level kills a player who stops pressing -- a session, not a skill
//          model), and with --solve solves the level once from each checkpoint (persistent items set as a respawn
//          there would have them): every checkpoint must be a start the level can be beaten from.
//   spots  prints the candidate spots only.
//   The start lane needs a level that starts as a cube on the ground (no start mode in the header).
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const LV = require("../lib/lives.js"), CAM = require("../lib/camera.js");
const args = process.argv.slice(2), cmd = args[0], file = args[1];
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
if (!cmd || !file) { console.log("usage: node tools/lives.js add|check|spots <level.gdlvl> [--lives N] [--every s | --at x,..] [--out f]"); process.exit(2); }

function routeOf(R) {
  // --route <file.json> ({events}): a route of your own, used only if it clears this level (e.g. the old solve after a small fix)
  if (opt("route")) {
    const ev = JSON.parse(fs.readFileSync(opt("route"), "utf8")).events || [], r = GD.run(GD.makeWorld(R.level.objects, R.level.header), ev);
    if (!r.done) { console.log(`--route ${opt("route")} does not clear this level (dies at x ${Math.round(r.path[r.path.length - 1].x)})`); process.exit(1); }
    console.log(`using --route ${opt("route")} (${ev.length} events, it clears)`);
    return ev;
  }
  const sol = R.level.solution || require("./solutions.js").get(R.levelStr, true);
  if (sol && sol.ok && sol.events) return sol.events;
  // no saved solve: the build's planned presses beside the level (<level>.planned.json), used only if they clear it
  const pl = file.replace(/\.gdlvl$/, ".planned.json");
  if (!fs.existsSync(pl)) return null;
  const ev = (JSON.parse(fs.readFileSync(pl, "utf8")).events || []);
  const r = GD.run(GD.makeWorld(R.level.objects, R.level.header), ev);
  if (r.dead) { console.log(`planned presses (${pl}) die at x ${Math.round(GD.progressX ? GD.progressX(r.path[r.path.length - 1]) : r.path[r.path.length - 1].x)}: not used`); return null; }
  console.log(`no saved solve: using the planned presses (${pl}, ${ev.length} events, they clear)`);
  return ev;
}
// calm spots on the route, in any mode but wave / swing (they move at once on arrival), never mini or dual:
//   a ground mode (cube, ball, robot, spider): on its floor (or ceiling), no press within QUIET ticks, room around;
//   a flying mode (ship, ufo): the route holds its height (+-25 units) for QUIET ticks after, nothing solid or deadly within
//   ROOM units above / below for the next ~0.6 s. The respawn's mode, speed and gravity are set by portals at the spot.
const GROUND = { cube: 1, ball: 1, robot: 1, spider: 1 }, FLY = { ship: 1, ufo: 1 }, ROOM = 55;
function spots(R, events) {
  const w = GD.makeWorld(R.level.objects, R.level.header), r = GD.run(w, events), P = r.path, TPS = GD.PHYS.TPS, QUIET = 0.4 * TPS;
  // GRACE after the respawn (Evgeni 2026-11-30 on Hellgate lives v8: "in some places after checkpoint i dont have much time to
  // click, but its nice countdown"): the cube comes out APPEAR s (game time) after the exit -- the slow motion's crawl, lib/lives.js
  // RS.pause * RS.warp -- and must then have GRACE s with no press and nothing in its way. --grace s (default 0.5).
  const APPEAR = 2.4 * 0.1, GRACE = +opt("grace", 0.5), AHEAD = Math.round((APPEAR + GRACE) * TPS), BEHIND = Math.round(0.2 * TPS);
  const presses = events.filter(e => e.type === "press").map(e => e.tick);
  const hit = (x0, x1, y0, y1, slopes = true) => w.items.some(b => (b.kind === "solid" || b.kind === "hazard" || (slopes && b.kind === "slope")) && b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1);
  // RESPAWN RUN-IN (Evgeni 2026-12-01 on TowerOfSkill v21: "i respawn into a spike"): GD's camera settles ~1.5 s after a respawn, so
  // a checkpoint wants --runin s (1.5) of the route with no hazard within 45 units of the player; tools/respawnrun.js checks it
  const RUNIN = +opt("runin", 1.5), HZ = w.items.filter(b => b.kind === "hazard");
  const hzIn = t => { for (let u = t; u < Math.min(P.length, t + RUNIN * TPS); u++) { const q = P[u];
    if (HZ.some(b => b.x1 > q.x - 15 && b.x0 < q.x + 45 && b.y1 > q.y - 45 && b.y0 < q.y + 45)) return (u - t) / TPS; } return 9; };
  const out = [], raw = [];
  for (let t = Math.round(2 * TPS); t < P.length - 3 * TPS; t += 6) {
    const s = P[t];
    if (s.mini || s.p2 || !(GROUND[s.mode] || FLY[s.mode])) continue;
    const x = Math.round(s.x / 30) * 30 + 15, y = Math.round(s.y);
    // every grounded ground-mode tick, unfiltered, as a fallback for an asked-for spot (--at) with no calm one near it
    if (GROUND[s.mode] && s.grounded && s.grav === 1) { const np = presses.find(p => p > t); raw.push({ x, y, floor: Math.round(s.y - 15), mode: s.mode, sp: s.sp, grav: s.grav, t: +(t / TPS).toFixed(2), grace: np == null ? 9 : +((np - t) / TPS - APPEAR).toFixed(2), cam: Math.round(CAM.want(s)), v: GD.PHYS.SPEEDS[s.sp].x * 60, raw: true }); }
    if (GROUND[s.mode]) {
      if (!s.grounded || presses.some(p => p > t - BEHIND && p < t + AHEAD)) continue;
      const up = s.grav === 1, reach = Math.round((APPEAR + GRACE) * GD.PHYS.SPEEDS[s.sp].x * 60);   // room on the open side, to the end of the grace
      // a slope ahead is walked up, not run into (the tower's v8 doors land at a ramp up to the floor's piece)
      if (hit(x - 60, x + Math.max(120, reach), up ? y - 14 : y - 75, up ? y + 75 : y + 14, false)) continue;
    } else {
      const ahead = P.slice(t, t + Math.max(QUIET, AHEAD));
      if (ahead.some(q => Math.abs(q.y - s.y) > 25 || q.mode !== s.mode)) continue;
      if (hit(x - 30, x + 0.6 * TPS * GD.PHYS.SPEEDS[s.sp].x, y - ROOM, y + ROOM)) continue;
    }
    const np = presses.find(p => p > t), grace = np == null ? 9 : +((np - t) / TPS - APPEAR).toFixed(2);
    out.push({ x, y, floor: Math.round(s.y - 15), mode: s.mode, sp: s.sp, grav: s.grav, t: +(t / TPS).toFixed(2), grace, cam: Math.round(CAM.want(s)), v: GD.PHYS.SPEEDS[s.sp].x * 60 });
  }
  for (const c of [...out, ...raw]) Object.defineProperty(c, "hz", { get() { return this._hz ?? (this._hz = hzIn(Math.round(this.t * TPS))); }, enumerable: false, configurable: true });
  return { list: out, raw, endT: P.length / TPS, w };
}
function pick(S, o) {
  // --mid a,b,c,...: also one checkpoint inside each span (a, b), (b, c), ...: the calm spot nearest its middle, 600+ units from
  // both ends and with 0.5 s+ before the next press (the tower's mid-floor checkpoints; a span with none gets none)
  const mids = [];
  if (o.mid) { const B = o.mid.split(",").map(Number); for (let i = 0; i + 1 < B.length; i++) { const lo = B[i] + 600, hi = B[i + 1] - 600, m = (B[i] + B[i + 1]) / 2;
    const c = S.list.filter(s => s.x > lo && s.x < hi && s.grace >= 0.5).sort((a, b) => Math.abs(a.x - m) - Math.abs(b.x - m))[0]; if (c) mids.push(c); } }
  // --at: the calm spot nearest each x; when none is within 300 units (the tower's v8 doors land on a ramp, 0.8 s before the
  // floor's first press), the first grounded tick at or after x with grace 0.25 s+ (the respawn's own pause comes before it)
  // (and a spot with its 1.5 s hazard-free run-in first: the nearest calm one, else the first grounded one after x)
  const RI = +opt("runin", 1.5), near = x => { const L0 = S.list.filter(s => s.hz >= RI), L1 = L0.length ? L0 : S.list;
    const c = L1.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a, L1[0]);
    if (c && Math.abs(c.x - x) <= 300) return c; return S.raw.find(s => s.x >= x && s.x < x + 300 && s.grace >= 0.25 && s.hz >= RI) || S.raw.find(s => s.x >= x && s.x < x + 300 && s.grace >= 0.25) || c; };
  if (o.at) return o.at.split(",").map(Number).map(near).filter(Boolean).concat(mids).filter((c, i, a) => a.findIndex(d => d.x === c.x) === i).sort((a, b) => a.x - b.x);
  const every = +(o.every || 8), got = [];
  for (let T = every; T < S.endT - 3; T += every) {
    const c = S.list.filter(s => Math.abs(s.t - T) < every / 2 && !got.includes(s));
    if (c.length) got.push(c.reduce((a, b) => Math.abs(b.t - T) < Math.abs(a.t - T) ? b : a));
  }
  return got.filter((s, i) => !i || s.x > got[i - 1].x + 240);
}

const R = readGdlvl(file);
if (/(^|,)kA2,[1-7]/.test(R.level.header)) { console.log("!! the level starts in another mode than cube: the start lane is not built for that yet"); process.exit(1); }
// NO SHAKE ON A RESPAWN (Evgeni 2026-12-04: "can we make the respawn in the tower without the level shaking"): a forward
// teleport FIRES the x triggers it jumps over (CONFIRMED, GDLM 87), so a respawn at checkpoint k played every shake (1520)
// between the start and k at once. Each x-fired shake goes in a group per checkpoint span; tp_k switches spans 1..k off in the
// lane before it teleports (x 61, under lib/lives.js LANE_SAFE; the teleports sit at TP_X 100+; group toggles reset each attempt, so a run from the start shakes as
// built). cps = [{x: checkpoint x, tp: its tp group}]. `add` does it (--keep-shakes = off); `noshake` on a finished lives level.
function quietShakes(L, cps, x0) {
  if (!cps.length) return 0;
  cps = cps.slice().sort((a, b) => a.x - b.x);
  const used = new Set(L.objects.flatMap(o => ["57", "51", "71"].flatMap(k => o.props && o.props[k] ? String(o.props[k]).split(".").map(Number) : [])));
  const free = []; for (let g = 9999; g > 0 && free.length < cps.length; g--) if (!used.has(g)) free.push(g);
  let n = 0;
  for (const q of L.objects) { const p = q.props || (q.props = {});
    if (q.id !== 1520 || p["62"] === "1" || q.x < (x0 || 0)) continue;
    const j = cps.findIndex(c => q.x <= c.x); if (j < 0) continue;
    p["57"] = p["57"] ? p["57"] + "." + free[j] : String(free[j]); n++; }
  cps.forEach((c, k) => { for (let j = 0; j <= k; j++)
    L.objects.push({ id: 1049, x: 61 + j * 0.1, y: 1500 + 30 * k, rot: 0, flipX: false, flipY: false, props: { 51: String(free[j]), 56: "0", 57: String(c.tp) } }); });
  console.log(`respawn: ${n} shakes put in ${cps.length} checkpoint spans, switched off before each respawn teleport`);
  return n;
}
// the checkpoints of a finished lives level: each lane teleport (2902 at x < LANE) -> its exit 2064 (x) and its tp group
function cpsOf(L) {
  const exits = new Map(L.objects.filter(o => o.id === 2064 && o.props && o.props["57"]).flatMap(o => String(o.props["57"]).split(".").map(g => [+g, o.x])));
  const lane = L.objects.filter(o => o.id === 2902 && o.x < LV.LANE && o.props && o.props["57"]);
  const cnt = {}; for (const o of lane) for (const g of String(o.props["57"]).split(".")) cnt[g] = (cnt[g] || 0) + 1;
  return lane.map(o => ({ x: exits.get(+o.props["51"]), tp: +String(o.props["57"]).split(".").find(g => cnt[g] === 1) })).filter(c => c.x != null && c.tp);
}
if (cmd === "noshake") {
  const R = readGdlvl(file), L = R.level;
  if (L.objects.some(o => o.id === 1049 && o.x >= 61 && o.x < 62 && o.y >= 1500)) { console.log("already done"); process.exit(0); }
  quietShakes(L, cpsOf(L), LV.LANE);
  const out = opt("out", file); writeGdlvl(out, R.rec, L); console.log("wrote", out);
  process.exit(0);
}

if (cmd === "spots" || cmd === "add") {
  const ev = routeOf(R);
  if (!ev) { console.log("no saved route: node tools/solutions.js " + file + " first"); process.exit(1); }
  const S = spots(R, ev), chosen = pick(S, { at: opt("at"), every: opt("every"), mid: opt("mid") });
  console.log(`${S.list.length} calm spots; checkpoints at: ${chosen.map(c => `x ${c.x} (${c.t} s, ${c.mode}${c.grav < 0 ? " upside down" : ""}, grace ${c.grace} s, run-in ${c.hz >= 9 ? "3+" : c.hz} s)`).join(", ") || "none"}`);
  if (cmd === "spots") process.exit(0);
  const N = +opt("lives", 5), dx = LV.LANE, L = R.level;
  for (const o of L.objects) o.x += dx;
  // the level's start setup (instant colour, alpha, zoom, options triggers at its first 2 blocks) fires in the lane, before the
  // player is placed: shifted with the level it fired only after the lane, so GD showed the default colours, ground and
  // the level's hidden machinery for the lane's ~0.2 s (Evgeni on tower v5, 2026-11-30: "it flickered on the first 0.2
  // seconds from some layout"). Every attempt runs the lane, so they still fire on every attempt, as before.
  const SETUP = new Set([899, 1007, 1913, 2899, 1006]); let early = 0;
  // and before the hearts' copy B locks to the camera at x 21 (lib/lives.js): a first guess at TowerOfSkill v5.1's lost hearts
  // (the zoom 0.8 sat at x 50); the real cause was the teleport up (LIVES.md v12), the order costs nothing
  for (const o of L.objects) if (SETUP.has(o.id) && o.x - dx <= 60 && !(+(o.props || {})["10"] > 0) && !(o.props || {})["62"]) { o.x = Math.max(3, Math.min(o.x - dx, 15)); early++; }
  // and their colours go in the header too, so even the very first frame has them (the header's kS38 list, channel by channel)
  const cols = L.objects.filter(o => o.id === 899 && o.x <= 45 && !(+(o.props || {})["10"] > 0) && !(o.props || {})["62"] && o.props["23"]);
  if (cols.length) { const m = /(^|,)kS38,([^,]*)/.exec(L.header), list = m ? m[2].split("|").filter(Boolean) : [];
    for (const o of cols) { const ch = String(o.props["23"]), q = o.props, e = `1_${q["7"] ?? 255}_2_${q["8"] ?? 255}_3_${q["9"] ?? 255}_11_255_12_255_13_255_4_-1_6_${ch}_7_${q["35"] ?? 1}_15_1_18_0_8_1${q["17"] === "1" ? "_5_1" : ""}`;
      const i = list.findIndex(x => new RegExp("(^|_)6_" + ch + "(_|$)").test(x)); if (i >= 0) list[i] = e; else list.push(e); }
    const v = list.join("|") + "|"; L.header = m ? L.header.replace(/(^|,)kS38,[^,]*/, `$1kS38,${v}`) : "kS38," + v + "," + L.header; }
  if (early) console.log(`start setup: ${early} instant trigger(s) moved into the lane, ${cols.length} colour(s) into the header`);
  const endX = L.objects.reduce((m, o) => Math.max(m, o.x), -Infinity) + 90;   // no spread: 160k objects overflow the stack (tools/lagstress.js, 2026-12-13)
  // the song seeks to each checkpoint's moment on a respawn (custom songs only: GD's Song trigger cannot play RobTop's)
  const song = +(GD.getField(R.rec, "k45") || 0), off = +((/(?:^|,)kA13,([-0-9.]+)/.exec(L.header) || [])[1] || 0);
  if (!song) console.log("note: no custom song (k45): a respawn restarts the song from its start");
  // the route's ticks move by the lane's run time: the ticks the original start takes to reach x = LANE (no press)
  const P0 = GD.run(GD.makeWorld([{ id: 1, x: dx + 3000, y: 300, props: {} }], L.header), []).path, shift = P0.findIndex(q => q.x >= dx);
  // the lane must not push the music late: the song starts laneT earlier (kA13 - laneT); a level whose song starts
  // before laneT instead seeks back to its start at the lane's end (only on a run from the start)
  const laneT = shift / GD.PHYS.TPS;
  let startSeek = null;
  if (off >= laneT) L.header = /(^|,)kA13,/.test(L.header) ? L.header.replace(/((?:^|,)kA13,)[-0-9.]+/, "$1" + (off - laneT).toFixed(3)) : L.header + ",kA13," + (off - laneT).toFixed(3);
  else if (song) startSeek = { song, ms: Math.round(off * 1000) };
  // the hearts HUD's first-attempt copy locks once GD's first-attempt camera park is over: x 280 (~0.9 s) at zoom 1, later
  // under a zoom-out (tools/earlylock.js lockX: 376 at 0.7; TowerOfSkill v9 locked at 280 under 0.7 and sat 37 units left
  // on attempt 1 only); its height follows the camera's ground row there
  const EL = require("./earlylock.js"), hudLockX = EL.lockX(opt("hud-zoom") ? +opt("hud-zoom") : EL.startZoom(R.level)), Pr = GD.run(GD.makeWorld(R.level.objects.map(o => Object.assign({}, o, { x: o.x - dx })), L.header), ev).path;
  const sH = Pr.find(q => q.x >= hudLockX - dx) || Pr[0], hudCamY = CAM.want(sH) > 90 ? Math.round(CAM.want(sH)) : 0;   // GD's camera had not moved at x 280 on Hellgate's 3-row ramp (probe log: cam y 0) while want() said 18 -> the hearts sat 18 too high on the first attempt (Evgeni: "a bit too high on the first attempt")
  // --hud-relock (LIVES.md v12): past each checkpoint, where the camera has SETTLED after the teleport there (the eased camera
  // within 6 units of where it wants to be: GD eases too, and a copy placed by the wanted height while the camera still climbs
  // sat 160 too high in the sim), a HUD copy placed at that camera and locked
  const relocks = list => { const cam = new Float64Array(Pr.length); let c = null; for (let k = 0; k < Pr.length; k++) { const w = CAM.want(Pr[k], { look: true }); c = c == null ? w : CAM.ease(c, w, 1 / GD.PHYS.TPS, Pr[k], true); cam[k] = c; }
    // v13 (Evgeni 2026-11-30 on TowerOfSkill v10: "can we make the lives and floor UI not to dissapear between levels ... or
    // appear faster after we spawn"): the copy re-locks just past the exit (x + 10), not where the camera settles 2-3 s on --
    // the view is already there: tools/doorcam.js's pulse on a door (camY = where the camera wants to be) and lib/lives.js
    // camSnap on a respawn. And a start copy first, locked at the end of GD's first-attempt park on every attempt (li -1).
    const yOf = q => GD.worldXY(q)[1];
    return [{ x: hudLockX + 3, camY: hudCamY, li: -1 }].concat(list.map((ch, li) => { let i = Pr.findIndex(q => q.x >= ch.x + 10); if (i < 0) i = Pr.length - 1;
      let tele = false; for (let k = Math.max(1, i - 60); k <= i; k++) if (Math.abs(yOf(Pr[k]) - yOf(Pr[k - 1])) >= 200) tele = true;
      return { x: Math.round(Pr[i].x + dx), camY: Math.round(tele ? CAM.want(Pr[i], { look: true }) : cam[i]), li }; })); };
  // each checkpoint's banner in the level's own look (lib/lives.js banner): the blocks' and hazards' colour channels within 10
  // blocks of the spot, and the route's top there (the banner hangs 45 above it; under its bottom upside down)
  const OBJ = require("../lib/objects.js"), modeOf = a => { const m = new Map(); for (const v of a) m.set(v, (m.get(v) || 0) + 1); return [...m].sort((p, q) => q[1] - p[1])[0]; };
  for (const c of chosen) {
    const near = L.objects.filter(o => Math.abs(o.x - dx - c.x) < 300 && o.props && o.props["21"]), kind = o => (OBJ.objInfo(o.id) || {}).kind;
    const b = modeOf(near.filter(o => kind(o) === "solid").map(o => +o.props["21"])), h = modeOf(near.filter(o => kind(o) === "hazard").map(o => +o.props["21"]));
    c.body = b ? b[0] : undefined; c.accent = h ? h[0] : c.body;
    const ys = Pr.filter(q => Math.abs(q.x - c.x) < 150).map(q => q.y);
    if (ys.length) c.markY = c.grav === -1 ? Math.min(...ys) - 45 : Math.max(...ys) + 45;
    // OUT OF THE STRUCTURES (Evgeni 2026-11-30 on TowerOfSkill v15: "there is nothing where the checkpoint is in the middle"):
    // 45 over the route's top hung the banner INTO the room's roof, and the blocks drew over half of it (tools/markvis.js
    // COVERED). Step it up (down upside down) 15 at a time to the first spot where its box (lib/lives.js banner at S 2: 60 x
    // 160 behind the spot) meets no block, slope or hazard; keep the old height when none within 45 is free (higher left the view: markvis OFFVIEW on the first try) (lib/lives.js
    // draws it on T2 then, over the blocks)
    if (c.markY != null) { const s = c.grav === -1 ? -1 : 1, X = c.x + dx, solid = L.objects.filter(o => Math.abs(o.x - X) < 140 && ["solid", "slope", "hazard"].includes(kind(o)));
      const free = y0 => !solid.some(o => { const w = 15 * (+(o.props[128] || 1)) * (+(o.props[32] || 1)), h = 15 * (+(o.props[129] || 1)) * (+(o.props[32] || 1)), lo = s > 0 ? y0 : y0 - 160, hi = s > 0 ? y0 + 160 : y0;
        return o.x + w > X - 55 && o.x - w < X + 15 && o.y + h > lo && o.y - h < hi; });
      for (let d = 0; d <= 45; d += 15) if (free(c.markY + s * d)) { c.markY += s * d; break; } }
  }
  const usedG = Math.max(0, ...L.objects.flatMap(o => ["57", "51", "71"].flatMap(k => o.props && o.props[k] ? String(o.props[k]).split(".").map(Number) : [])));
  // --groups g0: the logic's first group, for a level whose own groups reach near 9999 but leave a free block lower (the tower:
  // its machinery at 9800-9953, free 9000-9799)
  // --gain-at x1,x2: only the checkpoints near these xs give the --gain lives (the tower: its doors, not its mid-floor ones)
  // --hud-floors x1,x2: the doors between floors -> "FLOOR k/N" beside the hearts (Evgeni 2026-11-30 on the tower: "static UI of the
  // floor instead of the signs at the start could be nice"); each relock copy shows its checkpoint's floor (needs --hud-relock)
  const hudFloors = opt("hud-floors") ? opt("hud-floors").split(",").map(Number) : null;
  const gainAt = opt("gain-at") ? opt("gain-at").split(",").map(Number) : null;
  // lives' own colours (flame, stand, "-1 LIFE", hearts, plates, frame) on channels the level does NOT use, under 1000 (GD has
  // 1-999 + the named 1000-1014; tools/chanfix.js moves a level's high channels into 990-999, where lives' defaults were:
  // Hellgate v12, 2026-11-30)
  const usedCh = new Set(); for (const q of L.objects) { const p = q.props || {}; for (const k of ["21", "22"]) if (p[k] != null) usedCh.add(+p[k]); if (q.id === 899) for (const k of ["23", "50"]) if (p[k] != null) usedCh.add(+p[k]); }
  for (const m of String(L.header).matchAll(/(?:^|\|)6_(\d+)/g)) usedCh.add(+m[1]);
  const freeCh = []; for (let ch = 989; ch >= 1 && freeCh.length < 11; ch--) if (!usedCh.has(ch)) freeCh.push(ch);
  if (freeCh.length < 11) throw new Error("lives: not 11 free colour channels under 990");
  const chOpts = { markCh: [freeCh[0], freeCh[1], freeCh[10]], lostCh: freeCh[2], hudCh: [freeCh[3], freeCh[4], freeCh[5]], plateCh: freeCh[6], frameDarkCh: freeCh[7] };
  const usedSet = new Set(L.objects.flatMap(o => ["57", "51", "71"].flatMap(k => o.props && o.props[k] ? String(o.props[k]).split(".").map(Number) : [])));
  // --hud-ui [--hud-ui-keys refX,refY[,relX,relY]] (LIVES.md v16): the HUD copies handed to GD's UI trigger (3613) at the
  // start of every attempt, no camera locks and no respawn camera pulses (camSnap); the copies only swap by x (needs --hud-relock
  // for the per-checkpoint copies)
  const RLK = args.includes("--hud-relock") ? relocks(chosen) : undefined;
  const sys = LV.build({ ...chOpts, ...(opt("groups") ? { groups: +opt("groups") } : { minGroup: usedG + 1, usedGroups: usedSet }), lives: N, hudLockX, hudCamY, checkpoints: chosen.map(c => ({ x: c.x + dx, gain: gainAt ? (gainAt.some(g => Math.abs(g - c.x) < 200) ? undefined : 0) : undefined, floor: c.floor, body: c.body, accent: c.accent, markY: c.markY, y: c.y, mode: c.mode, sp: c.sp, grav: c.grav, cam: c.cam, camL: RLK ? RLK[chosen.indexOf(c) + 1].camY : undefined, v: c.v, songMs: (off + c.t) * 1000 })), startSpeed: GD.makeWorld([], L.header).startSpeed, endX, song: song || null, startSeek, hudRelock: RLK, camSnap: !!RLK && !args.includes("--hud-ui"), hudUI: args.includes("--hud-ui") ? (([a, b, rx, ry]) => ({ refX: +a || 2, refY: +b || 6, relX: rx === "1", relY: ry === "1" }))(String(opt("hud-ui-keys") || "2,6").split(",")) : undefined, hudFade: RLK ? 0 : undefined, hudIcon: hudFloors && opt("hud-faces") ? (i, cx, cy, r) => { const tiers = opt("hud-faces").split(","), f = i < 0 ? 0 : hudFloors.filter(d => d <= chosen[i].x + 200).length, c0 = +opt("hud-face-ch", 1240) + f * 3;
    return require("./diffface.js").face(tiers[Math.min(f, tiers.length - 1)], cx, cy, r || 10, { body: c0, dark: c0 + 1, white: c0 + 2 }, { z: "T4", zo: 63, ring: 1.2 }); } : undefined, hudY: opt("hud-y") ? +opt("hud-y") : undefined, hudZoom: opt("hud-zoom") ? +opt("hud-zoom") : undefined, hudCamOff: opt("hud-cam-off") ? +opt("hud-cam-off") : undefined, hudStack: args.includes("--hud-stack"), hudScale: opt("hud-scale") ? +opt("hud-scale") : undefined, hudOffX: opt("hud-off") ? +opt("hud-off") + dx : undefined, hudLabels: hudFloors ? { start: `FLOOR 1/${hudFloors.length + 1}`, at: chosen.map(c => `FLOOR ${1 + hudFloors.filter(d => d <= c.x + 200).length}/${hudFloors.length + 1}`) } : undefined, gain: +opt("gain", 0) || 0, respawn: opt("respawn") === "off" ? false : opt("respawn-pause") ? { pause: +opt("respawn-pause") } : undefined });
  L.objects.push(...sys.objects.map(o => Object.assign({ rot: 0, flipX: false, flipY: false }, o)));
  if (!args.includes("--keep-shakes")) quietShakes(L, sys.marks.map(m => ({ x: m.x, tp: sys.groups.tp(m.k) })), dx);
  const out = opt("out", file.replace(/\.gdlvl$/, "_lives.gdlvl"));
  if (opt("name")) GD.setField(R.rec, "k2", "s", opt("name"));   // --name "GDLM 44 Hellgate lives": its own name in My Levels
  writeGdlvl(out, R.rec, L);
  // the old route, shifted by the lane, as the new level's planned presses (the viewer replays it at once)
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: ev.map(e => ({ tick: e.tick + shift, type: e.type })), from: "tools/lives.js add", lives: N, checkpoints: sys.marks }, null, 1));
  console.log(`wrote ${out} (+ .planned.json): ${N} lives, ${sys.marks.length} checkpoints, route shifted ${shift} ticks`);
  process.exit(0);
}
if (cmd === "check") {
  const L = R.level, keep = LV.persistentItems(L.objects);
  if (!keep.length) { console.log("no persistent items: not a lives level (node tools/lives.js add first)"); process.exit(1); }
  const pl = file.replace(/\.gdlvl$/, ".planned.json"), ev = fs.existsSync(pl) ? JSON.parse(fs.readFileSync(pl, "utf8")).events : (routeOf(R) || []);
  // each attempt: the route's presses, cut a little earlier every time, so attempts die further and further on
  const n = +opt("attempts", 6), presses = ev.filter(e => e.type === "press").length;
  const S = LV.session(GD, L.objects, L.header, { attempts: n, events: (k, it) => {
    if (it[LV.ITEMS.C]) return [];   // from a checkpoint the route's ticks no longer fit: no presses (dies at the first need)
    const keepN = Math.round(presses * (k / n)); let seen = 0; return ev.filter(e => e.type !== "press" || ++seen <= keepN).filter((e, i, a) => e.type === "press" || a.slice(0, i).some(q => q.type === "press")); } });
  for (const a of S) console.log(`attempt ${a.k}: lives ${a.items[LV.ITEMS.L] || 0} checkpoint ${a.items0[LV.ITEMS.C] || 0} -> starts x ${a.startX}, ${a.done ? "clears" : "dies x " + a.deathX}`);
  // --route: the cheap check (no solve) -- from each checkpoint, does the level's own route still clear? The respawn lands
  // on the checkpoint's floor at the start speed, where the route is a grounded cube too, so the route's presses after
  // that x are moved onto the respawn's clock (a few ticks either way tried) and played to the end.
  // the checkpoint markers (lib/lives.js banner): deco only, never on the route (Evgeni 2026-11-30: "its deco so much softer
  // and bit different"): the marker group is the one its alpha trigger (1007 at y -360) fades; every object in it must be a
  // plain deco shape (no solid / hazard id) and stay clear of the player's box along the route
  {
    const at = L.objects.find(o => o.id === 1007 && Math.round(o.y) === -360 && o.props && o.props["51"]);
    if (at) {
      const g = String(at.props["51"]), mk = L.objects.filter(o => String((o.props || {})["57"] || "").split(".").includes(g));
      const OBJ = require("../lib/objects.js"), bad = mk.filter(o => ["solid", "hazard", "slope"].includes((OBJ.objInfo(o.id) || {}).kind));
      const box = o => { const p = o.props || {}; if (o.id === 1764) { const r = 4 * (+p["32"] || 1); return [o.x - r, o.x + r, o.y - r, o.y + r]; }
        const w = 15 * (+p["128"] || +p["32"] || 1), h = 15 * (+p["129"] || +p["32"] || 1); return [o.x - w, o.x + w, o.y - h, o.y + h]; };
      const Pm = GD.run(GD.makeWorld(L.objects, L.header), ev).path, boxes = mk.map(box);
      let hit = 0; const where = [];
      for (const b of boxes) { const q = Pm.find(s => s.x + 15 > b[0] && s.x - 15 < b[1] && s.y + 15 > b[2] && s.y - 15 < b[3]); if (q) { hit++; where.push(Math.round(b[0])); } }
      console.log(`markers: ${mk.length} objects, ${bad.length} gameplay-like, ${hit} on the route${hit ? " (x " + [...new Set(where)].slice(0, 6).join(", ") + ")" : ""} -> ${bad.length || hit ? "FIX" : "ok"}`);
    }
  }
  if (args.includes("--route")) {
    const fresh = GD.run(GD.makeWorld(L.objects, L.header), ev), P = fresh.path;
    console.log(`from the start: the route ${fresh.done ? "clears" : "DIES at x " + Math.round(P[P.length - 1].x)}`);
    const K = L.objects.filter(o => o.id === 2902).length;
    for (let k = 1; k <= K; k++) {
      const mk = () => { const w = GD.makeWorld(L.objects, L.header); w.itemStart = { [LV.ITEMS.L]: 2, [LV.ITEMS.S]: 1, [LV.ITEMS.C]: k }; return w; };
      const P2 = GD.run(mk(), []).path;
      let jump = P2.findIndex((s, i) => i && s.x - P2[i - 1].x > 100), t2 = -1;
      for (let i = Math.max(jump, 0); i < P2.length; i++) if (P2[i].grounded) { t2 = i; break; }
      if (jump < 0 || t2 < 0) { console.log(`checkpoint ${k}: no respawn landing found (teleport at tick ${jump})`); continue; }
      const x2 = P2[t2].x;
      // after a slow-motion respawn (lib/lives.js RS: a time warp right after the exit) the clocks only match once it is
      // over: align both runs where they first pass the warp's end (+ a block), not at the landing
      const wb = L.objects.filter(o => o.id === 1935 && +(o.props || {})["120"] === 1 && o.x > x2 && o.x < x2 + 400).map(o => o.x)[0];
      const xa = wb != null ? wb + 30 : x2, t1 = P.findIndex(s => s.x >= xa);
      if (wb != null) t2 = P2.findIndex((s, i) => i > t2 && s.x >= xa);
      let best = null;
      for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
        const sh = t2 - t1 + d, ev2 = ev.filter(e => e.tick > t1 + 2).map(e => ({ tick: e.tick + sh, type: e.type }));
        while (ev2.length && ev2[0].type === "release") ev2.shift();
        const r = GD.run(mk(), ev2);
        if (r.done) { best = { d, n: ev2.filter(e => e.type === "press").length }; break; }
        if (!best || r.path.length > best.len) best = { d, len: r.path.length, x: Math.round(r.path[r.path.length - 1].x), dead: true };
      }
      console.log(`checkpoint ${k}: respawn lands x ${Math.round(x2)} (tick ${t2}, teleport tick ${jump}); ${best.dead ? "the route DIES at x " + best.x + " (try --solve)" : "the route clears from it (" + best.n + " presses, clock " + (best.d >= 0 ? "+" : "") + best.d + ")"}`);
    }
  }
  if (args.includes("--solve")) {
    const K = L.objects.filter(o => o.id === 2902).length;
    for (let k = 0; k <= K; k++) {
      const w = GD.makeWorld(L.objects, L.header); w.itemStart = { [LV.ITEMS.L]: 2, [LV.ITEMS.S]: 1, [LV.ITEMS.C]: k };
      const t0 = Date.now(), r = GD.solve(w);
      console.log(`from ${k ? "checkpoint " + k : "the start"}: ${r.ok ? "beatable, " + r.clicks.length + " presses" : "NOT beatable: dies x " + Math.round((r.dieAt || {}).x || 0) + " " + (r.why || "")} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }
  }
}
