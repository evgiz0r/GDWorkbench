// node tools/make.js specs/<name>.json [--look] [--full]  -> levels/<name>.gdlvl, checked, and added to the viewer
//   an existing level with a saved route is re-solved only where the spec changed it (lib/incsolve.js);
//   --full: solve the whole level
//   --look: decoration-only change: keep the last solve if the gameplay is the same (see lookOnly)
//
// A spec is written in grid squares, not GD units: column 0 is where the player starts,
// row 0 is the first square above the ground.
// {
//   "name": "01 one jump",            // the name shown in GD's level list
//   "title": "FamilyGuard GDWB",     // optional: the name in GD (the upload name), when it differs from the file name
//   "desc": "one spike",              // optional
//   (a plain string in "objects", e.g. "// S2 the ship", is a comment and is skipped)
//   "objects": [                      // [type, column, row, {extra}] -- extra: rot, flipX, flipY
//     ["spike", 12, 0],
//     ["block", 20, 0],
//     ["spike", 24, 3, {"rot": 180}]
//   ]
// }
// type is a name from TYPES below or a raw object id number.
//
// "structures": true | {design, pal, effects, holders, interior, sections: [{from, design, pal, effects}]} -- the structure
//                          deco pass after the solve (tools/structdeco.js: designs that follow whole structures, one look per
//                          section, 3D, the inside of big ones, holders for islands); deco only, the solve is kept
// "answers": true | {trail, orb, pad, gate, dash, landing: false} | false -- the level answers the player (tools/answers.js), on with "dress"
// "dress": "forge" -- the living forge (tools/forgedeco.js, DECOART.md) instead of "structures", "scene" and "areafx": hammers,
//                          pistons and conveyors in the structures, moving on the song's beats
// Style (see STYLE.md; tools/patterns.js, tools/decorate.js):
//   extra may also hold "group": n (fade/move target) and "ch": n (colour channel).
//   ["pattern", name, col, row, {args}, {extra for every object}]   a named chunk
//   ["colour", col, {"ch": "bg"|"ground"|"obj"|n, "rgb": [r,g,b], "secs": 0.5}]
//   ["fade", col, {"group": n, "to": 0, "secs": 0.2}]   alpha trigger: hide (or show) a group
//   ["zoom", col, {"to": 0.7}]                             camera zoom (0.7 = see more)
//   "style": "classic" -> outlined block skins + ground decoration; any other style name
//            (e.g. "hell") -> skins only, the look comes from its colours
//   "colours": {"bg": [r,g,b], "ground": [r,g,b], ...}   start colours in the header
//   "art": {"bg": n, "ground": n, "mg": n, "line": n}    background / ground / middleground (0 = none) / ground-line art
//   "modern": {"sections": [{from, to, kind, fill, light}], "title": "...", "end": "..."}   the modern
//                          decoration pass (tools/decorate.js modernPass; compose.js fills it in)
//   "scene": "tools/scenes/<name>.js"   a scene script: fn({objects, header, spec, ctx, tl, beatX, xOfT, GD})
//                          -> {objects (deco + triggers to add), header, signature?: {col, shirt}}; tools/scenekit.js recipes (SHOWCASE.md)
//   "craft": true | {rods, underRods, chains, lanterns, skipCols}   the craft pass (CRAFT.md): rods on
//                          pillar tops, chains holding floating pieces and orbs (tools/craftkit.js)
//   extra "dy": n          shift an object n units up from its row centre (the low pit spikes 9/61 sit at -13)
//   extra "dx": n          shift it n units right (sub-block offsets of a generated section: tools/sectiongen.js z.offsets)
//   "decoDensity": [[fromCol, share], ...]   classic style: share of free columns with ground
//                          decoration from that column on (default 0.25; compose.js sets it per section)
//   "indicators": {"id": N, "rot": n, "at": [cols], "all": false}   a small arrow pointing down over
//                          the jumps a player cannot read in time (far cue, ledge, after a portal,
//                          first of a new pattern), from the solver's run (tools/decorate.js)
//
// Music (optional; see SYNC.md):
//   "song": {"custom": 233860} or {"official": 1} (1 = Stereo Madness ... 22 = Dash)
//   "offset": 120          // the song second the level starts at (GD's kA13)
//   "speed": "1x"          // start speed: 0.5x 1x 2x 3x 4x
//   "grid": {"bpm": 165.01, "t0": 0.064}  // the song's beat grid; left out = taken from
//                          // local/beats (node tools/beats.js) and printed, so it can be pinned here
//   "snap": 0              // round beat positions to this many units (0 = exact, 15 = half a block)
//   "music": [             // the song changing mid-level: GD 2.2 Song / Edit Song triggers (MUSIC.md)
//     {"at": "b65", "song": 1234567, "from": 42.5, "fadeIn": 0.3},   // switch to another custom song at beat 65,
//                          // from its second 42.5 ("grid": {...} for its beats; else local/beats). "song": "main" = jump
//                          // within the main song (a seek). "to": end second, "fadeOut", "volume", "channel" (0 = the
//                          // main song's; 1-4 play on top), "prep": seconds of preload before (default 2, 0 = none)
//     {"at": "t40", "volume": 0.2, "over": 1.5},   // fade what plays to 20% over 1.5 s;  {"at": "s95", "stop": true}
//   ]                      // "at": "b.." a beat (counting on through the switched songs' own beats), "t.." level
//                          // seconds, "s.." a second of the main song. After a switch, "b" columns use the new song's beats.
// With a song, any column (also a pattern's or a trigger's) can be a beat instead of a number:
//   "b12"     the column where the player's centre is on beat 12 (beat 1 = the first beat at or
//             after the level start; "b12.5" = halfway to beat 13). Orbs, pads and portals put
//             here are hit on the beat: that is how the official levels place them (SYNC.md).
//   "j12"     where a spike on the ground must go for the jump over it to be pressed on beat 12;
//             everything placed at "j12..." moves together until the press is on the beat
//   "b12+3"   three columns after that ("j12-0.5" etc. also work)
// Speed portals placed by beat change the timing of everything after them; they are placed first.
// After building, make.js prints where each press's timing window falls in beats.
if (require.main === module) require("./heavy.js").claim();   // one heavy job at a time (tools/heavy.js)
const fs = require("fs");
const path = require("path");
const { GD } = require("./io.js");
// every write of a made level drops move / alpha / rotate / toggle / scale triggers aimed at a group NO object has (the judge's
// "missing creature", tools/actorview.js orphans: the short Hellgate's deco pass left 16 such groups -- heat-wave columns past
// the last block, run-out towers that found no room -- 59 triggers moving nothing)
const MOVERS = new Set([901, 1007, 1346, 1049, 2067]);
function dropEmptyTargets(level) {
  const have = new Set();
  for (const o of level.objects) for (const g of String((o.props || {})[57] || "").split(".")) if (g) have.add(+g);
  const n0 = level.objects.length;
  level.objects = level.objects.filter(o => !(MOVERS.has(o.id) && o.props && +o.props[51] && !have.has(+o.props[51])));
  if (level.objects.length < n0) console.log(`   ${n0 - level.objects.length} trigger(s) aimed at empty groups dropped`);
}
// and every colour channel past GD's range (1-999 + the named 1000-1014) moved under 1000: GD draws the rest WHITE (tools/chanfix.js;
// ThroughHell v5's sky, cracks and lava on 1150-1199, 2026-11-30)
// the level's end x once the quiet sign is placed: every write clips what later passes (structure deco, sky, props) put past it,
// since GD ends a level at its furthest object (ThroughHell v5.16: deco to 1.2 s past the run-on made a 2% tail 4.5%)
let CLIP_END = null;
const writeGdlvl = (out, rec, level) => { dropEmptyTargets(level);
  if (CLIP_END != null) level.objects = level.objects.filter(o => o.x <= CLIP_END); const cf = require("./chanfix.js").remap(level); if (cf.n) console.log(`   ${Object.keys(cf.map).length} colour channel(s) past GD's range moved under 1000 (tools/chanfix.js)`);
  // blending deco under plain pieces of its own layer: GD draws a layer's blending objects under all its plain ones (GDLM 84
  // render lab): lifted one layer so it shows as the viewer draws it (tools/blendlayer.js)
  // GD's own white through a dressed level (Evgeni 2026-11-30, ThroughHell v5.5: bare blocks, white spike rims, white fires):
  // two-part objects' detail coloured always; Obj (1004) set to the design's glowing edge colour when the spec asks ("objColour":
  // "auto" or [r, g, b]: a white Obj is sometimes the look, e.g. BoringAuto's pong) (tools/basecolour.js)
  const bc = require("./basecolour.js").fix(level, { obj: OBJ_COLOUR }); if (bc.obj || bc.detail) console.log(`   base colour: ${bc.obj ? "Obj (1004) -> rgb " + bc.obj.join(",") + ", " : ""}${bc.detail} two-part object detail(s) coloured (tools/basecolour.js)`);
  // zooms about the view's middle: GD keeps the view's bottom on a zoom, so each zoom gets the camera offset that centres it
  // (Evgeni 2026-11-30: "we need to see the gameplay we generated top to bottom"; tools/zoomcentre.js, spec "zoomCentre": false = off)
  if (CAMERA) { const n = require("./camplan.js").onlyPlan(level, MARK_SPEC); if (n) console.log(`   ${n} camera trigger(s) of the effects left out: the level has its own camera plan (tools/camplan.js)`); }
  else if (ZOOM_CENTRE) { const zc = require("./zoomcentre.js").fix(level); if (zc) console.log(`   ${zc} camera offset(s) keep the zooms centred (tools/zoomcentre.js)`); }
  if (MARK_SPEC) recolourMarks(level, MARK_SPEC, true);   // the marks' colour from the whole finished look
  if (MARK_SPEC && MARK_SPEC.dress && MARK_SPEC.portalSeat !== false) { const n = require("./portalseat.js").fix(GD, level); if (n) console.log(`   ${n} portal(s) half sunk into a floor or roof: their picture stands clear of it, the real one stays (tools/portalseat.js)`); }
  const bl = require("./blendlayer.js").fix(level); if (bl) console.log(`   ${bl} blending object(s) lifted a layer above the plain pieces they cover (tools/blendlayer.js)`); const se = require("./spikeedge.js").fix(level); if (se) console.log(`   ${se} spike(s) over a structure edge made smaller to sit flush on it (tools/spikeedge.js)`); const pt = require("./playtop.js").fix(level); if (pt) console.log(`   ${pt} portal / orb / pad lift(s) above the blocks and deco over them (tools/playtop.js)`);
  // fewer objects, the same picture and play: duplicates, deco under opaque squares, squares merged, twin groups joined
  // (Evgeni 2026-12-12: "we probably can optimize many stuff"; tools/objopt.js, PERF.md "Objects and lag"; spec "objopt": false = off)
  // on a copy: later passes of this build still see the level as built (a group joined here would lose a trigger added later)
  if (OBJOPT) { const oo = require("./objopt.js"), w = { header: level.header, objects: level.objects.map(o => Object.assign({}, o, { props: Object.assign({}, o.props) })) };
    const r = oo.opt(w); if (r.before > r.after) { console.log(`   objects: ${oo.line(r)} (tools/objopt.js)`); return require("./io.js").writeGdlvl(out, rec, Object.assign({}, level, { objects: w.objects })); } }
  return require("./io.js").writeGdlvl(out, rec, level); };
Object.assign(GD, require("../lib/sync.js"));
const { report } = require("./check.js");
const { sightread } = require("./sightread.js");
const { indexLevel } = require("./index_levels.js");
// GDLM_NO_INDEX=1: leave viewer/routes.jsonl alone (batch builders that keep their levels elsewhere: tools/decobook.js)
const listLevel = file => { if (process.env.GDLM_NO_INDEX !== "1") indexLevel(file); };
const { expand } = require("./patterns.js");
const deco = require("./decorate.js");

const TYPES = { block: 1, spike: 8, slope: 1338, "small spike": 39, "yellow orb": 36, "blue orb": 84, "yellow pad": 35, "blue pad": 67,
  "pink orb": 141, "red orb": 1333, "pink pad": 140, "mirror portal": 45, "mirror off": 46,
  "red pad": 1332, "spider orb": 3004, "spider pad": 3005, "green dash orb": 1704,
  "cube portal": 12, "ship portal": 13, "ball portal": 47, "ufo portal": 111, "wave portal": 660,
  "robot portal": 745, "spider portal": 1331, "swing portal": 1933,
  // careful: "gravity down" is 11, the YELLOW portal that turns the player upside down (it then falls up);
  // "gravity up" is 10, the blue one back to normal. The plain names below say what they do.
  "gravity down": 11, "gravity up": 10, "upside down": 11, "normal gravity": 10,
  "0.5x speed": 200, "1x speed": 201, "2x speed": 202, "3x speed": 203, "4x speed": 1334 };
const SPEED_NAMES = { "0.5x": 1, "1x": 0, "2x": 2, "3x": 3, "4x": 4 }; // -> kA4
const SPECIAL = ["pattern", "colour", "fade", "zoom"];

function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); }

function toObj([type, col, row, extra], specFile) {
  const id = typeof type === "number" ? type : TYPES[type];
  if (!id) throw new Error(`unknown type "${type}" in ${specFile}`);
  const e = extra || {};
  const props = { 155: "1" };
  if (e.group != null) props[57] = String(e.group);
  if (e.ch != null) props[21] = String(e.ch);
  if (e.props) Object.assign(props, e.props);   // raw object keys, e.g. a text object's 31
  return { id, x: +(col * 30 + 15 + (e.dx || 0)).toFixed(3), y: row * 30 + 15 + (e.dy || 0), rot: e.rot || 0, flipX: !!e.flipX, flipY: !!e.flipY, props };
}

// how far ahead of the press a lone ground spike sits when the press is in the middle of its
// window, and how long a jump stays in the air, at each speed (found by solving a one-spike level)
const jumpInfo = {};
function jumpAt(kA4) {
  if (jumpInfo[kA4]) return jumpInfo[kA4];
  const x = 900;
  const header = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + kA4);
  const w = GD.makeWorld([{ id: 8, x, y: 15, rot: 0, props: {} }], header);
  const r = GD.solve(w);
  if (!r.ok || !r.clicks.length) throw new Error("cannot work out the jump lead at kA4 " + kA4);
  const path = GD.run(w, r.events).path, t = r.clicks[0].tick;
  let land = t + 2;
  while (land < path.length - 1 && !path[land].grounded) land++;
  return (jumpInfo[kA4] = { lead: x - r.clicks[0].x, air: (land - t) / GD.PHYS.TPS });
}

function songOf(spec) {
  const s = spec.song;
  if (!s) return null;
  const { OFFICIAL } = require("./beats.js");
  if (s.custom) return { url: "/song/custom/" + s.custom + ".mp3", k45: String(s.custom) };
  const n = typeof s.official === "number" ? s.official : OFFICIAL.findIndex(o => o.toLowerCase() === String(s.official).replace(/\W/g, "").toLowerCase()) + 1;
  if (!(n >= 1 && n <= 22)) throw new Error("unknown official song " + JSON.stringify(s.official));
  return { url: "/song/official/" + OFFICIAL[n - 1] + ".mp3", k8: String(n - 1) };
}
function committedGrid(url) {
  try {
    const src = require("fs").readFileSync(require("path").join(__dirname, "..", "viewer", "song_grids.js"), "utf8");
    const m = src.match(/window\.SONG_GRIDS = (\{[\s\S]*?\n\});/);
    const g = m && JSON.parse(m[1])[url];
    return g && g.period ? Object.assign({ ok: true }, g) : null;
  } catch (e) { return null; }
}
function gridOf(spec, song) {
  if (spec.grid) {
    const period = spec.grid.period || 60 / spec.grid.bpm;
    return { period, t0: spec.grid.t0 || 0, bpm: 60 / period };
  }
  let b = require("./beats.js").loadBeats(song.url);
  // no measured grid on this computer (a cloud session, a fresh clone): the committed numbers in viewer/song_grids.js
  if (!b || !b.ok) b = committedGrid(song.url) || b;
  if (!b || !b.ok) throw new Error(`no beat grid for ${song.url}: run "node tools/beats.js" (the song must be on this PC) or put "grid": {"bpm", "t0"} in the spec`);
  console.log(`   grid from local/beats: "grid": {"bpm": ${b.bpm}, "t0": ${b.t0}}  (${b.conf} confidence; paste it into the spec to pin it)`);
  return { period: b.period, t0: b.t0, bpm: b.bpm, conf: b.conf };
}

// level beat <-> level time: on the main song's grid, or, when "music" switches the song, through each song's own
// grid in turn (lib/sync.js beatToTimeSegs; MUSIC.md "Beats after a switch")
function beatTime(ctx, b) { return ctx.segs ? GD.SYNC.beatToTimeSegs(ctx.segs, b) : GD.SYNC.beatToTime(ctx.grid, ctx.offset, b); }
function timeBeat(ctx, t) { return ctx.segs ? GD.SYNC.timeToBeatSegs(ctx.segs, t) : GD.SYNC.timeToBeat(ctx.grid, ctx.offset, t); }
// spec "music" (MUSIC.md): song switches, seeks, stops and volume changes at level times. Resolved in time first
// (each entry's "at" may be a beat of what plays before it), placed in x once the speed timeline is known.
function musicPlan(spec, ctx, song) {
  if (!Array.isArray(spec.music) || !spec.music.length) return null;
  const mainId = spec.song && spec.song.custom ? +spec.song.custom : null, out = [];
  const segs = [{ from: 0, grid: ctx.grid, songStart: ctx.offset }];
  for (const e of spec.music) {
    if (typeof e === "string") continue;   // a comment
    const at = String(e.at), m = /^([bts])(-?\d+(?:\.\d+)?)$/.exec(at);
    if (!m) throw new Error(`music: "at" must be "b33" (a beat), "t20.5" (level seconds) or "s95" (a second of the main song), not ${JSON.stringify(e.at)}`);
    const t = m[1] === "t" ? +m[2] : m[1] === "s" ? +m[2] - ctx.offset : GD.SYNC.beatToTimeSegs(segs, +m[2]);
    if (!(t >= 0)) throw new Error(`music: ${at} is before the level starts`);
    let id = e.song;
    if (id === "main") { if (!mainId) throw new Error('music: "song": "main" needs a custom main song (GD does not let Song triggers play official songs)'); id = mainId; }
    const ch = e.channel || 0, r = Object.assign({}, e, { t, song: id != null ? +id : undefined, channel: ch });
    out.push(r);
    if (ch !== 0) continue;
    if (id != null) {
      let grid = null;
      if (e.grid) grid = gridOf({ grid: e.grid });
      else if (+id === mainId) grid = ctx.grid;
      else try { grid = gridOf({}, { url: "/song/custom/" + id + ".mp3" }); } catch (err) { console.log(`   music: no beat grid for song ${id} (beats after ${at} cannot be used): ${err.message.split(":")[0]}`); }
      segs.push({ from: t, grid, songStart: e.from || 0 });
    } else if (e.stop) segs.push({ from: t, grid: null, songStart: 0 });
  }
  segs.sort((a, b) => a.from - b.from);
  if (segs.length > 1) ctx.segs = segs;
  return out;
}

// a spec column -> a (possibly fractional) column number. Numbers pass through; "b12", "j12.5+2"
// are beats. tl = the speed timeline so far.
function toCol(col, ctx, tl) {
  if (typeof col === "number") return col;
  const m = /^([bj])(-?\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?$/.exec(String(col).trim());
  if (!m) throw new Error(`bad column "${col}": use a number, "b12", "j12" or "b12+3"`);
  if (!ctx.grid) throw new Error(`column "${col}" needs a "song" in the spec`);
  const t = beatTime(ctx, +m[2]);
  if (t < 0) throw new Error(`beat ${m[2]} is before the level starts`);
  let x = GD.SYNC.xOfT(tl, t);
  if (m[1] === "j") x += jumpAt(ctx.kA4).lead;
  if (m[3]) x += +m[3] * 30;
  if (ctx.snap) x = Math.round(x / ctx.snap) * ctx.snap;
  return (x - 15) / 30;
}
const colAt = entry => entry[0] === "pattern" ? 2 : 1;

// Orbs on the arc (orb-ladder, orb-pit from the ground; args "fixed": true keeps the pattern's rows;
// the first at the top of the jump's arc, the next ones level -- see below).
// The user on GDLM 44's ladder: "very awkward; in lower difficulty levels there should be better space
// to click the orb, and clicking in the middle is almost the point (where you can mostly buffer)". So
// each orb goes at the TOP of the arc that reaches it -- the jump before the pit, then each orb's own
// launch: the cube passes through the orb's centre and is slowest there, so a press in the middle (or
// a held button) takes it. Simulated in an empty world (lib/physics.js) at the level's speed; the spike
// pit runs from the pattern's column to one column before the landing.
function arcOrbs(name, col, args, header, specFile, speedPortals = []) {
  const n = name === "orb-pit" ? 1 : (args.n || (args.rows || [2, 3, 4]).length);
  if (n === 1 && !args.asym) { const s = symmetricOrbPit(col, args, header, specFile, speedPortals); if (s) return s; }
  const orbType = args.orb || "yellow orb";
  const end = toObj(["block", col + 80, 12], specFile);   // the world's end, out of the way
  const orbs = [];
  // the level's speed portals come along, so an orb chunk in a 2x part gets its 2x arc
  const world = () => GD.makeWorld(orbs.concat(speedPortals, [end]), header);
  // the takeoff: half a column before the pit
  const p0 = GD.run(world(), []).path;
  let t = p0.findIndex(p => p.x >= col * 30 - 20);
  const events = [{ tick: t, type: "press" }, { tick: t + 1, type: "release" }];
  for (let k = 0; k < n; k++) {
    const path = GD.run(world(), events).path;
    let a = t + 2;
    while (a + 1 < path.length && path[a + 1].y > path[a].y) a++;          // the apex
    // after the first orb: where the arc comes back down to the last orb's height (+ a third of a
    // block), not its apex -- rated Easy/Normal chains stay level (~1 block of climb in all, ~3 blocks
    // apart; knowledge/levels/obstacles.md section 5); apex to apex climbed 2.3 rows per orb ("cant
    // adjust", GDLM 46 v2). args.climb: true keeps the apex chain.
    if (k > 0 && !args.climb) { const h = orbs[k - 1].y + 10; while (a + 1 < path.length && path[a + 1].y > h) a++; }
    const ox = Math.round(path[a].x / 7.5) * 7.5, oy = Math.round(path[a].y / 7.5) * 7.5;
    const o = toObj([orbType, (ox - 15) / 30, (oy - 15) / 30], specFile);
    o.x = ox; o.y = oy; orbs.push(o);
    // press where the cube is closest to the orb's centre
    const p2 = GD.run(world(), events).path;
    let best = a, bd = Infinity;
    for (let i = t + 1; i < p2.length && p2[i].x < ox + 40; i++) { const d = Math.hypot(p2[i].x - ox, p2[i].y - oy); if (d < bd) { bd = d; best = i; } }
    t = best;
    events.push({ tick: t, type: "press" }, { tick: t + 1, type: "release" });
  }
  // an orb chain must not carry the cube to the screen's edge (knowledge/design.md "Cues and orb
  // chains"): each yellow orb on the arc climbs ~2 rows
  const top = Math.max(...orbs.map(q => q.y));
  if (top > 7 * 30 + 15) console.log(`   NOTE orb chain at column ${col.toFixed(0)} climbs to row ${((top - 15) / 30).toFixed(1)}: near the screen's top; fewer orbs, or a blue/pink orb to come down`);
  // landing after the last orb: the pit ends one column before it
  const path = GD.run(world(), events).path;
  let l = t + 2;
  while (l < path.length && !(path[l].grounded && path[l].y < 20)) l++;
  const landCol = Math.floor(((path[Math.min(l, path.length - 1)].x) - 15) / 30);
  const out = orbs.slice();
  for (let c = col; c < landCol - 1; c++) out.push(toObj(["spike", c, 0], specFile));
  return out;
}

// One orb over a spike pit, centred over it (the user on GDLM 45 v6: an orb over the 2nd of 5 spikes,
// "it's not pretty that the orbs are not symmetrical to their structure. symmetry = good"). The orb goes
// on the jump's arc at a column (or half column) X from the apex on; pressing at it gives a landing,
// the pit ends one column before that, and its start is mirrored about X. Taken: the first X where the
// pit starts at or after the pattern's column (the takeoff stays on the ground) and a plain jump without
// the orb dies (the orb stays needed). None fits: null (the old apex placement). args.asym: true = off.
function symmetricOrbPit(col, args, header, specFile, speedPortals) {
  const orbType = args.orb || "yellow orb";
  const end = toObj(["block", col + 80, 12], specFile);
  const run = (objs, events) => GD.run(GD.makeWorld(objs.concat(speedPortals, [end]), header), events);
  const p0 = run([], []).path;
  const t0 = p0.findIndex(p => p.x >= col * 30 - 20);
  const jump = [{ tick: t0, type: "press" }, { tick: t0 + 1, type: "release" }];
  const arc = run([], jump).path;
  let a = t0 + 2;
  while (a + 1 < arc.length && arc[a + 1].y > arc[a].y) a++;
  let land = a; while (land < arc.length && !arc[land].grounded) land++;
  for (let X = Math.ceil((arc[a].x - 15) / 15) * 15 + 15; X < arc[land].x - 30; X += 15) {
    const i = arc.findIndex(p => p.x >= X);
    if (i < 0 || arc[i].y < 45) break;                         // too low on the arc to be an orb jump
    const orb = toObj([orbType, (X - 15) / 30, 0], specFile);
    orb.x = X; orb.y = Math.round(arc[i].y / 7.5) * 7.5;
    // the press where the cube is closest to the orb's centre
    let best = i, bd = Infinity;
    for (let k = t0 + 1; k < arc.length && arc[k].x < X + 40; k++) { const d = Math.hypot(arc[k].x - X, arc[k].y - orb.y); if (d < bd) { bd = d; best = k; } }
    const ev = jump.concat([{ tick: best, type: "press" }, { tick: best + 1, type: "release" }]);
    const p = run([orb], ev).path;
    let l = best + 2; while (l < p.length && !(p[l].grounded && p[l].y < 20)) l++;
    if (l >= p.length) continue;
    // the pit can end before the landing (ground there is fine), not after it; it starts at the
    // pattern's column or later (never under the takeoff)
    const landE = Math.floor((p[l].x - 15) / 30) - 2;
    let E = landE, P = Math.round(2 * (X - 15) / 30 - E);
    if (P < col) { P = col; E = Math.round(2 * (X - 15) / 30 - P); }
    if (E > landE || E - P + 1 < 3) continue;
    const spikes = []; for (let c = P; c <= E; c++) spikes.push(toObj(["spike", c, 0], specFile));
    const withOrb = run([orb, ...spikes], ev), plain = run(spikes, jump);
    if (withOrb.dead && withOrb.path.length - 1 < l + 10) continue;
    if (!plain.dead) continue;                               // a plain jump clears it: the orb is not needed
    return [orb, ...spikes];
  }
  console.log(`   NOTE orb-pit at column ${col}: no centred layout found, the orb stays at the apex (off-centre)`);
  return null;
}

// spec (already parsed) -> { level, rec, ctx, objects, header }: everything but writing and checking
// The in-game description is for players (the user, 2026-11-23): one or two short sentences with a bit
// of flavour, ending with the signature line, at most ~150 characters (GD's limit is about 180). Notes
// for us (beats, dB, song ids, versions, who asked) go in the spec's "notes", never in "desc".
// Over 180: the build stops. Over 150, or anything that reads like an internal note: a warning.
const DESC_MAX = 180, DESC_TARGET = 150;
const INTERNAL = /\b\d{5,}\b|\bdB\b|\bBPM\b|\bb\d+\b|\bv\d+\b|\(the user\)|\bbeats?\b|\bsections?\b|\bspec\b|\bbrief\b/i;
function checkDesc(desc, name) {
  if (desc.length > DESC_MAX) throw new Error(`description of "${name}" is ${desc.length} characters (GD's limit is about ${DESC_MAX}): write one or two short sentences for players in "desc", move notes to "notes"`);
  if (desc.length > DESC_TARGET) console.log(`   WARN description is ${desc.length} characters; aim for ${DESC_TARGET} or less (STYLE.md "Name and description")`);
  const m = INTERNAL.exec([...require("./signature.js").OLD_SIGNS, require("./signature.js").SIGN].reduce((d, t) => d.split(t).join(""), desc));
  if (m) console.log(`   WARN description reads like an internal note ("${m[0]}"): it is shown to players; notes go in "notes"`);
}

// the player's state at a column of the last build of this level (its saved route replayed): the outro's arrival
// the signature's spot in the view: its camera at t0 and its plate's top over the camera (signature.js overlay opts.cam / top),
// the candidate with the least route under it while it shows. null when no route is known (the old default stays)
function signPlace(spec, objects, header, t0, t1, sc, dx) {
  try {
    let events = null;
    if (spec.seedPresses && spec.seedPresses.length) events = require("./seedsolve.js").seedEvents(spec.seedPresses);
    let w = GD.makeWorld(objects, header), p = events ? GD.run(w, events).path : null;
    if (!p || p[p.length - 1].dead) {
      const f = path.join(__dirname, "..", "levels", slug(spec.name) + ".gdlvl"); if (!fs.existsSync(f)) return null;
      const ls = require("./io.js").readGdlvl(f).levelStr, sol = require("./solutions.js").get(ls, true); if (!sol || !sol.events) return null;
      p = GD.run(w, sol.events).path; }
    const CAM = require("../lib/camera.js"), TPS = 240, cams = []; let cam = null;
    for (let k = 0; k < p.length; k++) { const want = CAM.want(p[k]); cam = cam == null ? want : CAM.ease(cam, want, 1 / TPS, p[k]); cams.push(cam); }
    const k0 = Math.max(0, Math.min(p.length - 1, Math.round(t0 * TPS))), k1 = Math.min(p.length - 1, Math.round(t1 * TPS));
    const H = 168 * sc, halfW = 135, DX = dx == null ? 220 : dx, top0 = 215;
    // candidates: plate top under the view's top (the default), the view's bottom, and between
    const cands = [{ where: "top", top: top0 }, { where: "bottom", top: -CAM.BELOW + 8 + H }, { where: "middle-high", top: top0 - 60 }];
    for (const c of cands) { let n = 0, hit = 0;
      for (let k = k0; k <= k1; k += 12) { n++;
        const x0 = GD.progressX(p[k]) + DX - halfW, x1 = x0 + 2 * halfW, yTop = cams[k] + c.top, yBot = yTop - H;
        if (p.some((q, j) => j >= k && j % 4 === 0 && GD.progressX(q) > x0 - 20 && GD.progressX(q) < x1 + 20 && q.y > yBot - 25 && q.y < yTop + 25)) hit++; }
      c.cover = n ? hit / n : 0; }
    cands.sort((a, b) => a.cover - b.cover || (a.where === "top" ? -1 : 1));
    const best = cands[0];
    return { cam: cams[k0], top: best.top, where: best.where, cover: best.cover, why: cands.map(c => c.where + " " + Math.round(c.cover * 100) + "%").join(", ") };
  } catch (e) { return null; }
}
let LAST_RUN = null, OWN_RUN = null;
// THE PLAN OF THE LEVEL BEING BUILT COMES FIRST (2026-12-23): its own presses (spec.seedPresses) played on the objects placed so far.
// The last build's route alone made a build depend on what was built before it: after section 8 of Hellgate 1:34 was swapped, the first
// build put the run-on on the roof, where the OLD level's ball had ended, and the second one on the floor (tests/end_runon.js)
function ownRun(spec, objects, header) {
  if (!Array.isArray(spec.seedPresses) || !spec.seedPresses.length || !objects) return null;
  if (!OWN_RUN || OWN_RUN.spec !== spec || OWN_RUN.n !== objects.length) {
    const SS = require("./seedsolve.js"), w = GD.playWorld(GD.makeWorld(objects.slice(), header));
    OWN_RUN = { spec, n: objects.length, path: GD.run(w, SS.seedEvents(SS.timed(w, spec.seedPresses))).path };
  }
  return OWN_RUN.path;
}
function outroArrival(spec, col, objects, header) {
  try {
    const own = arrivalAt(ownRun(spec, objects, header), col); if (own) return own;
    const f = path.join(__dirname, "..", "levels", slug(spec.name) + ".gdlvl");
    if (!fs.existsSync(f)) return null;
    // the last build's route is replayed once per process and level file, without the triggers that only move deco (GD.playWorld:
    // the same play): a build of a built spec was 1.5 s, over a second of it this replay (PERF.md, 2026-12-23)
    const st = fs.statSync(f), key = f + "|" + st.size + "|" + st.mtimeMs;
    if (!LAST_RUN || LAST_RUN.key !== key) {
      const { level: lv, levelStr: ls } = require("./io.js").readGdlvl(f), sol = require("./solutions.js").get(ls, true);
      LAST_RUN = { key, path: sol && sol.ok && sol.events ? GD.run(GD.playWorld(GD.makeWorld(lv.objects, lv.header)), sol.events).path : null };
    }
    return arrivalAt(LAST_RUN.path, col);
  } catch (e) { return null; }
}
function arrivalAt(run, col) {
  const s = run && run.find(q => GD.progressX(q) >= col * 30);
  if (!s || s.dead) return null;
  const SP = { 0: "0.5x", 1: "1x", 2: "2x", 3: "3x", 4: "4x" }, sp = typeof s.sp === "string" ? s.sp : SP[s.sp] || "1x";
  return { mode: s.mode, grav: s.grav, mini: !!s.mini, speed: sp, row: +((s.y - 15) / 30).toFixed(1) };
}
let OBJ_COLOUR = null, ZOOM_CENTRE = true, CAMERA = false, MARK_SPEC = null, OBJOPT = true;
function build(spec, specFile = "spec", opts = {}) {
  // every level sets Obj (1004): "auto" unless the spec names a colour or "white" (BoringAuto's pong look); per section look when
  // it has several (structdeco). TowerOfSkill 2026-12-01: never set, its designed spikes drew GD's white rims
  spec = require("./forgedeco.js").bareSpec(spec);   // "dress": "forge": no scene, no structure pass
  if (spec.objColour == null) spec.objColour = "auto";
  OBJ_COLOUR = spec.objColour === "white" ? null : spec.objColour; MARK_SPEC = spec; ZOOM_CENTRE = spec.zoomCentre !== false; CAMERA = !!spec.camera; OBJOPT = spec.objopt !== false;   // opts.placementsOnly: stop after placing (tools/pieces.js: each piece's span, no solve)
  spec = Object.assign({}, spec, { objects: spec.objects.filter(e => Array.isArray(e)) });   // a string entry is a comment
  const song = songOf(spec);
  const kA4 = spec.speed ? SPEED_NAMES[spec.speed] : 0;
  if (kA4 === undefined) throw new Error("speed must be one of " + Object.keys(SPEED_NAMES).join(" "));
  let header = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + kA4);
  if (spec.offset) header = header.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + spec.offset);
  if (spec.colours) header = deco.setHeaderColours(header, spec.colours);
  // spec.channels {ch: [r, g, b]}: extra colour channels straight into the header (tools/smoothfly.js's curved walls, 890-892)
  if (spec.channels) header = require("../lib/props.js").header(header, spec.channels);
  if (spec.art) header = deco.setHeaderArt(header, spec.art.bg, spec.art.ground);
  // middleground (kA25: 0 none, 1.. the hill bands) and ground line (kA17)
  if (spec.art) for (const [k, v] of [["kA25", spec.art.mg], ["kA17", spec.art.line]]) if (v != null) header = header.replace(new RegExp(k + ",\\d+"), k + "," + v);
  const ctx = { grid: song ? gridOf(spec, song) : null, offset: spec.offset || 0, kA4, snap: spec.snap || 0, placements: [] };
  // beat 1 is the first beat AT OR AFTER the song offset: an offset a hair past a beat (GDLM 44 v5-v6: 0.07 ms) makes beat 1
  // the NEXT beat, ~a beat later than a builder counting from the level start meant (SYNC.md "bN")
  if (ctx.grid && ctx.offset) {
    const f = ((ctx.offset - ctx.grid.t0) / ctx.grid.period) % 1;
    if (f > 1e-9 && f < 0.02) console.log("!! offset " + ctx.offset + " is " + (f * ctx.grid.period * 1000).toFixed(2) + " ms past a beat: beat 1 is the NEXT beat, " + ((1 - f) * ctx.grid.period).toFixed(3) + " s into the level. Put the offset on the beat (t0 + k*period) if beat 1 should be the level start.");
  }
  const music = musicPlan(spec, ctx, song);

  // speed portals first, in order along the level, each one updating the timeline
  const timelineOf = objs => GD.SYNC.timeline(GD.makeWorld(objs, header));
  const idOf = e => SPECIAL.includes(e[0]) ? null : typeof e[0] === "number" ? e[0] : TYPES[e[0]];
  const isSpeed = e => { const id = idOf(e); return !!id && GD.objInfo(id).kind === "speed"; };
  const speedObj = new Map(), placed = [];
  const speeds = spec.objects.filter(isSpeed);
  while (speeds.length) {
    const tl0 = timelineOf(placed);
    speeds.sort((a, b) => toCol(a[1], ctx, tl0) - toCol(b[1], ctx, tl0));
    const e = speeds.shift(), o = toObj([e[0], toCol(e[1], ctx, tl0), e[2], e[3]], specFile);
    speedObj.set(e, o); placed.push(o);
  }
  const tl = timelineOf(placed);

  const objects = [], jGroups = new Map();
  for (const entry of spec.objects) {
    const start = objects.length;
    const col = toCol(entry[colAt(entry)], ctx, tl);
    const [type, , row] = entry;
    // where each pattern lands: its intended inputs come with it (tools/intent.js)
    if (type === "pattern") ctx.placements.push({ name: entry[1], col, row: entry[3] || 0, args: entry[4] || {} });
    else if (type === "block" || type === "spike") (ctx.raw || (ctx.raw = [])).push({ type, col, row: row || 0 });   // terrain: intents from its rises (tools/intent.js)
    if (speedObj.has(entry)) objects.push(speedObj.get(entry));
    else if (type === "pattern" && /^orb-(ladder|pit)$/.test(entry[1]) && !(entry[4] || {}).fixed && !entry[3]) objects.push(...arcOrbs(entry[1], col, entry[4] || {}, header, specFile, placed));
    else if (type === "pattern") { for (const e of expand(entry[1], col, entry[3], entry[4], entry[5])) objects.push(toObj(e, specFile)); }
    else if (type === "colour") { const a = entry[2]; objects.push(deco.colourTrigger(col, a.ch, a.rgb, a.secs ?? 0.5)); }
    else if (type === "fade") { const a = entry[2]; objects.push(deco.fadeTrigger(col, a.group, a.to ?? 0, a.secs ?? 0.2)); }
    else if (type === "zoom") { const a = entry[2] || {}; objects.push(deco.zoomTrigger(col, a.to ?? 0.7, a.secs ?? 0.5)); }
    else objects.push(toObj([type, col, row, entry[3]], specFile));
    // each piece's span in blocks, so pictures can show where pieces meet (tools/pieces.js)
    if (type === "pattern" && objects.length > start) { const xs = objects.slice(start).map(o => o.x); Object.assign(ctx.placements[ctx.placements.length - 1], { x0: Math.min(...xs) / 30 - 0.5, x1: Math.max(...xs) / 30 + 0.5, n: objects.length - start }); }
    const jm = /^j(-?\d+(?:\.\d+)?)/.exec(String(entry[colAt(entry)]));
    if (jm) { if (!jGroups.has(jm[1])) jGroups.set(jm[1], []); for (let i = start; i < objects.length; i++) jGroups.get(jm[1]).push(i); }
  }
  // THE START HEIGHT (Evgeni 2026-12-14: "can we just start somewhere else ( on height for example ) instead of teleporting or
  // blacking the screen"; "surely there is better solution ( than the slope for example )"): spec.spawn = the row of the
  // floor the level starts on. GD's level setting "spawn group" (header kA36) starts the player at the height of that group's
  // 38xx marker (checked in GD on 4 rated levels, LABS.md "rated ladder starts"; lib/physics.js spawnY), so the player is
  // born standing on the first floor: no start ramp, no teleport lane, no black cover. tools/startcheck.js checks it.
  if (spec.spawn != null && spec.spawn > 0) {
    const SG_SPAWN = 9990;
    header = /(^|,)kA36,/.test(header) ? header.replace(/(^|,)kA36,\d+/, "$1kA36," + SG_SPAWN) : header + ",kA36," + SG_SPAWN;
    objects.push({ id: 3801, x: 15, y: spec.spawn * 30 + 15, rot: 0, flipX: false, flipY: false, props: { 155: "1", 57: String(SG_SPAWN), 135: "1" } });
  }
  if (opts.placementsOnly) return { ctx, objects, header };

  if (ctx.grid && jGroups.size) {
    // jumps closer together than a jump lasts cannot all be pressed on their beats
    const js = [...jGroups.keys()].map(Number).sort((a, b) => a - b);
    const air = jumpAt(kA4).air, need = air / ctx.grid.period;
    for (let i = 1; i < js.length; i++) if (js[i] - js[i - 1] < need)
      console.log(`   NOTE jumps on beats ${js[i - 1]} and ${js[i]} are closer than a jump lasts (${air.toFixed(2)} s = ${need.toFixed(2)} beats here): the second cannot be on its beat`);
    nudgeJumps(jGroups, objects, header, ctx, tl);
    // nudging jumps onto beats can push spike groups into each other or against a pad (GDLM 44 v13 at
    // block ~85, the user: "this looks like very bad jump"): polish's tools/clusters.js on what was placed
    for (const s of require("./clusters.js").check(objects)) console.log(`   WARN ${s.kind} at block ${(s.x / 30 - 0.5).toFixed(1)}: ${s.note} (tools/clusters.js)`);
  }

  if (music) {   // Song / Edit Song triggers where the player is at each entry's time; a prep trigger loads a new song early
    const M = require("../lib/music.js").MUSIC, row = 40;
    objects.push(...M.objects(music.map(e => Object.assign({}, e, { x: GD.SYNC.xOfT(tl, e.t),
      prep: e.song != null && e.prep !== 0 ? Math.min(e.prep != null ? e.prep : 2, e.t) * GD.SYNC.speedAtT(tl, e.t) / 30 : 0 })), { y: row * 30 + 15 }));
    console.log(`   music: ${music.length} change(s): ` + music.map(e => `${e.at} ${e.song != null ? "song " + e.song + (e.from ? " from " + e.from + " s" : "") : e.stop ? "stop" : "volume " + e.volume}${e.channel ? " ch " + e.channel : ""}`).join(", "));
  }
  let sceneSig = null;  // a scene may place the signature itself (its scenery runs on past the end): {col, shirt}
  if (spec.scene) { // a scene script (tools/scenes/<name>.js, SHOWCASE.md): deco + triggers + header channels
    const scene = require(path.resolve(__dirname, "..", spec.scene));
    const beatX = b => GD.SYNC.xOfT(tl, beatTime(ctx, b));
    const n0 = objects.length, r = scene({ objects, header, spec, ctx, tl, beatX, xOfT: t => GD.SYNC.xOfT(tl, t), GD });
    // a scene returns only its NEW objects; one that returned objects.concat(out) doubled every play object (5 galleries did)
    const own = r.objects.length >= n0 && n0 && r.objects[0] === objects[0] ? r.objects.slice(n0) : r.objects;
    if (own !== r.objects) console.log(`   !! ${spec.scene} returned the level's own objects too: only its ${own.length} new ones kept`);
    objects.push(...own);
    if (r.header) header = r.header;
    if (r.signature) sceneSig = r.signature;
  }
  if (spec.props) { // illustrated props by name (lib/props.js, ART.md): [{"prop": "pumpkin", "col": 30, "row": 0}, {"prop": "tree", "from": 40, "to": 80, "density": 2}]
    const P = require("../lib/props.js"), alloc = P.allocator(spec.propsCh0 || 600), cols = {};
    const play = objects.filter(o => { const k = (GD.objInfo(o.id) || {}).kind; return k && k !== "decoration" && k !== "trigger" && k !== "deco"; });
    for (const it of spec.props) {
      const o = Object.assign({ alloc, theme: spec.propTheme }, it), y = (it.row || 0) * 30 + (it.y || 0);
      const r = it.from != null ? P.place(it.prop, it.from * 30, it.to * 30, Object.assign(o, { y, avoid: it.avoid === false ? null : objects })) : P.put(it.prop, it.col * 30 + 15, y, o);
      objects.push(...r.objects); Object.assign(cols, r.colours);
      // soft rule (ART.md): a prop on the ground near gameplay can read as an obstacle -- say so
      for (const x of r.xs || [it.col * 30 + 15]) {
        const near = play.filter(p => Math.abs(p.x - x) < 60 && p.y < y + 90 && p.y > y - 30);
        if (near.length && (it.layer || P.DEFS[P.ALIAS[it.prop] || it.prop].layer) !== "B4" && P.DEFS[P.ALIAS[it.prop] || it.prop].attach !== "bg")
          console.log(`   WARN prop "${it.prop}" at block ${(x / 30).toFixed(1)} stands within 2 blocks of gameplay (${near.length} objects): it may read as an obstacle; move it or put it on "layer": "B4"`);
      }
    }
    header = P.header(header, cols);
    console.log(`   props: ${spec.props.length} placements, ${Object.keys(cols).length} channels from ${spec.propsCh0 || 600}`);
  }
  // a theme kit (spec.theme, tools/scenes/theme.js) dresses the level itself: the modern pass keeps only the title and end card
  if (spec.modern && spec.theme) objects.push(...deco.modernPass(objects, spec.modern.sections || [], Object.assign({}, spec.modern, { textOnly: true })));
  else if (spec.modern) {
    const secs = spec.modern.sections || [];
    objects.push(...deco.modernPass(objects, secs, spec.modern)); // before skins: fills follow gameplay blocks
    // the 2.2 kit (tools/vfxkit.js, the visuals session's): parallax backgrounds per section, pulses
    // on bar starts and a strong one on each section's drop ("flash"); speed from the header
    const kit = require("./vfxkit.js");
    const speed = tl[0].v;   // units per second at the start (the timeline's first segment)
    objects.push(...kit.parallax(secs, Object.assign({ speed }, spec.modern.light ? { value: [0.95, 1] } : {})));  // light palette: no darkened layers
    if (ctx.grid && spec.modern.pulses !== false) objects.push(...kit.beatPulses(secs, ctx.grid, { speed, songOffset: spec.offset || 0, xOfT: t => GD.SYNC.xOfT(tl, t) }));
  }
  // The auto ending (tools/autobricks.js outro, AUTO.md "Outro"): "outro": true | <seed> | {seed} -- a no-click run
  // after the last gameplay object (any arrival -> plain cube, effects, a big fall up and down), before the signature
  if (spec.outro) {
    const seed = typeof spec.outro === "number" ? spec.outro : spec.outro.seed || 1;
    const col = Math.ceil(Math.max(...objects.filter(o => !["decoration", "trigger"].includes(GD.objInfo(o.id).kind)).map(o => o.x)) / 30) + 3;
    // where the player comes in: spec.outro.arrive, else the last build's saved route at that column (the reset is then
    // one portal per change, never the old full-height walls: 2026-11-28, tools/portalwalls.js)
    const arrive = (spec.outro && spec.outro.arrive) || outroArrival(spec, col, objects, header);
    if (!arrive) console.log("   outro: arrival not known yet (no saved route of the last build) -- full-height reset walls; build again to slim them");
    const o = require("./autobricks.js").outro(seed, arrive);
    for (const e of o.entries(col)) objects.push(toObj(e, specFile));
    console.log(`   outro ${seed}: ${o.width} columns (${o.secs} s, no click) from column ${col}`);
  }
  // The signature (tools/signature.js): quiet over the last 5 s, a human with a Claude wand, "Made by evgiz0r".
  // On by default for every "GDLM ..." level (the user approved it for all, 2026-11-23); a spec opts out
  // with "signature": false. Its column: spec.signature.col, a scene's, else 3 blocks after the last gameplay object.
  let signCol = null, signEndX = null;
  const signed = spec.signature !== false && (spec.signature || /^GDLM /.test(spec.name || ""));
  if (signed) {
    const sig = require("./signature.js"), secs = (spec.modern && spec.modern.sections) || [];
    const col = spec.signature && spec.signature.col != null ? spec.signature.col
      : sceneSig && sceneSig.col != null ? sceneSig.col
      // 3 blocks after the last gameplay object (scenery and triggers may run on past the end: hellgate's
      // parallax put it 25 blocks late)
      : Math.ceil(Math.max(...objects.filter(o => !["decoration", "trigger"].includes(GD.objInfo(o.id).kind)).map(o => o.x)) / 30) + 3;
    // the shirt takes the last section's accent colour (a fixed rgb: the editor shows header colours only)
    const last = secs.length ? secs[secs.length - 1] : null, acc = last && (last.light || last.fill);   // compose.js looks: light = the section bg brightened
    const sopts = { col, floorY: 0 };
    if (Array.isArray(acc) && acc.length === 3) sopts.shirt = acc;
    if (sceneSig && sceneSig.shirt) sopts.shirt = sceneSig.shirt;
    // its colours go in the header: the editor runs no colour triggers (hellgate v12 showed placeholder colours)
    header = sig.header(header, sopts);
    // the quiet sign (the default since 2026-11-27, Evgeni: "cut our signature for now from actual gameplay and make it appear
    // in like the last 5 seconds of the level not bothering the game play with whatever effects"): no stage, no beat effects,
    // fades in over the last 5 s and rides with the camera; the level ends at its own last gameplay object.
    // "signature": {"style": "stage"} = the old sign on its stage after the end (with beat bobs when the song has a grid).
    const style = (spec.signature && spec.signature.style) || "overlay";
    if (style === "overlay") {
      // the play ends at the last hazard, orb, pad or portal (as tools/signplay.js counts it): blocks the last piece runs on with
      // after it are no gameplay, so they count toward the short tail (ThroughHell v5.16: 1.2 s of plain floor after the last
      // spike made a 2% tail 4.5%); blocks past the run-on are clipped below with everything else past the sign
      const pe = require("./signplay.js").playEndOf(objects);
      const playEnd = pe > -Infinity ? pe : Math.max(...objects.filter(o => !["decoration", "trigger"].includes(GD.objInfo(o.id).kind)).map(o => o.x));
      const xOfT = t => GD.SYNC.xOfT(tl, t), tOfX = x => GD.SYNC.tOfX(tl, x);
      // NEVER DURING THE PLAY (Evgeni 2026-12-01, ThroughHell v5.13: "the sign comes too early, it cant come during gameplay"):
      // the sign fades in 0.3 s after the last gameplay object (hazard, orb, pad, portal, block) and holds spec.signature.hold
      // (default: the tail is 2% of the play, see below); the level runs on past the play for it -- on a run-on surface where the player is (the
      // last build's saved route: a floor, or a roof upside down) -- and ends there. Before, it showed over the last 5 s
      // OF the play. Check: rules.js "sign during play" (tools/signplay.js). spec.signature.during: true = the old way.
      const during = spec.signature && spec.signature.during;
      // the tail is SHORT (Evgeni 2026-12-01, ThroughHell: "the ending in hell gate is too long, lets make the sign appear in like
      // 98% in the corner? but like 1-2% of no gameplay , not 10%"): by default the run-on after the play is 2% of the play's
      // length (0.3 s lead + the sign's hold, the hold at least 0.6 s); spec.signature.hold sets it. Check: tools/signplay.js
      // (rules.js "sign during play": the tail over 3% too)
      const hold = (spec.signature && spec.signature.hold) || Math.max(0.6, +(0.02 * tOfX(playEnd) - 0.3).toFixed(2));
      let endX = playEnd, secsRun = null;
      if (!during) {
        const tRun = tOfX(playEnd) + 0.3 + hold, runX = xOfT(tRun), c0 = Math.ceil(playEnd / 30) + 1, c1 = Math.ceil(runX / 30) + 1;
        const arr = outroArrival(spec, c0, objects, header), grounded = arr && /^(cube|ball|robot|spider)$/.test(arr.mode);
        let added = 0;
        if (grounded && arr.row > 0.5) {   // the player runs on a block row (on the ground row GD's ground holds it)
          const r = arr.grav < 0 ? Math.round(arr.row) + 1 : Math.round(arr.row) - 1;
          for (let c = c0 - 1; c <= c1; c++) { objects.push(toObj(["block", c, r], specFile)); added++; }
        } else if (grounded && arr.grav < 0) {   // upside down on the ground row: a roof one row over it
          for (let c = c0 - 1; c <= c1; c++) { objects.push(toObj(["block", c, Math.round(arr.row) + 1], specFile)); added++; }
        }
        // NO ARRIVAL KNOWN (a first build, or the last build's route dies or differs): the play's last block column runs on as it
        // is, floor and roof, so the player keeps the surface it is on (GDLM 101 regen, Evgeni 2026-12-02: "falling up to the
        // skies, not great" -- a spider on a roof ran off its end into the sky; GENERATOR_ISSUES g045; tools/endscene.js FALL)
        // NEVER ON GD'S GROUND (2026-12-22, Hellgate 1:34 v25: typebuild's edge fill laid a floor row under the ball's last roll, the
        // saved route from before it said "on the ground", so the floor stopped 3 blocks after the play and the ball dropped off it
        // onto GD's ground for the last 1.4 s): a play whose last blocks have a floor row at the ground runs that row on
        const bl = (spec.objects || []).filter(e => Array.isArray(e) && e[0] === "block" && !e[3] && e[1] * 30 <= playEnd + 30);
        const lastC = bl.reduce((m, e) => Math.max(m, e[1]), -1), rows = [...new Set(bl.filter(e => e[1] === lastC).map(e => e[2]))];
        const onGround = grounded && arr && arr.row <= 0.5 && arr.grav > 0;
        if (!added && (!onGround || rows.includes(0))) {
          const had = new Set((spec.objects || []).filter(e => Array.isArray(e) && e[0] === "block").map(e => e[1] + "," + e[2]));
          if (lastC >= c0 - 8) for (let c = lastC + 1; c <= c1; c++) for (const r of onGround ? [0] : rows) if (!had.has(c + "," + r)) { objects.push(toObj(["block", c, r], specFile)); added++; }
          // A WAVE SLIDES OUT (2027-01-02, GDLM 141: the run-on copied the blocks, not the D tiles on them, so the last 1.5 s were 22 taps in a flat tunnel): the last
          // column's D tiles run on with its rows; a wave that comes in unarmed gets one on every floor and under every roof of the run-on
          const isD = e => Array.isArray(e) && e[0] === 1755, dR = [...new Set((spec.objects || []).filter(e => isD(e) && e[1] === lastC).map(e => e[2]))], R9 = new Set(rows);
          if (!dR.length && arr && arr.mode === "wave") for (const r of rows) { if (!R9.has(r + 1)) dR.push(r + 1); if (!R9.has(r - 1) && r > 0) dR.push(r - 1); }
          if (added && !onGround && dR.length) { const hadD = new Set((spec.objects || []).filter(isD).map(e => e[1] + "," + e[2])); for (let c = lastC; c <= c1; c++) for (const r of dR) if (!hadD.has(c + "," + r)) objects.push(toObj([1755, c, r, { props: { 129: "3" } }], specFile)); }
          if (added) console.log(`   run-on: ${onGround ? "the floor row under the last roll runs" : `no arrival from a saved route, the last column's ${rows.length} block row(s) run`} on to the end`);
        }
        endX = runX; secsRun = hold;
        console.log(`   signature: after the play -- fades in 0.3 s after the last gameplay object (x ${Math.round(playEnd)}), holds ${hold} s; run-on to x ${Math.round(runX)}${added ? ` on ${added} blocks (${arr ? (arr.grav < 0 ? "roof" : "floor") + ", " + arr.mode : "the last column's rows, no saved route"})` : arr ? ` (${arr.mode}, no surface added)` : " (no saved route yet: build again to place the run-on surface)"}`);
      }
      const sx = {}; for (const k of ["dx", "scale", "top"]) if (spec.signature && spec.signature[k] != null) sx[k] = spec.signature[k];
      // the sign in the view's top-LEFT corner (behind the player) by default: GD ends a level at its furthest object, and a
      // sign drawn ahead of the player (dx 220) stretched ThroughHell's tail by ~0.6 s past the run-on (v5.16, 2026-12-01)
      // dx -30 (was -90): on a 16:10 screen GD's view is ~57 units narrower and the left of the sign was cut ("ADE BY EVGIZOR",
      // Evgeni's 2560x1600 laptop, RainbowRoad v4, 2026-12-12); the sign must fit 16:9 AND 16:10
      if (!during && sx.dx == null) sx.dx = -30;   // a level that ends zoomed in places its sign for that zoom
      // WHERE IN THE VIEW (2026-11-30, short Hellgate v5: the sign sat over the last ship corridor -- it was placed for a camera
      // at 0, a cube on the ground, while the ship's camera rode higher): the camera at the moment it appears, from the
      // level's own route (its pieces' presses, else the last build's saved route), and the spot in the view -- top, bottom --
      // that covers the least of the route still ahead (no sign over the play lane: the tower signs' rule)
      const secsS = secsRun || (spec.signature && spec.signature.secs) || 5;
      if (!sx.top) { const pl = signPlace(spec, objects, header, tOfX(endX) - secsS, tOfX(endX), sx.scale || 0.7, sx.dx);
        if (pl) { sopts.cam = pl.cam; sx.top = pl.top; console.log(`   signature: ${pl.where} of the view (covers the route ahead ${Math.round(pl.cover * 100)}% of its time; ${pl.why})`); } }
      objects.push(...sig.overlay(Object.assign({}, sopts, sx, { endX, xOfT, tOfX, secs: secsS })));
      console.log(`   signature: quiet, the last ${secsS} s (fades in at x ${Math.round(xOfT(tOfX(endX) - secsS))})`);
      signEndX = endX; if (!spec.endRun) CLIP_END = endX + 30;
    } else {
    // bob / flash on the song's beats the player hears while running up to it
    if (ctx.grid) {
      const xOfT = t => GD.SYNC.xOfT(tl, t), tOfX = x => GD.SYNC.tOfX(tl, x), beats = [];
      for (let b = 1; b < 4000; b++) { const t = beatTime(ctx, b); if (xOfT(t) > col * 30 + 300) break; if (t > 0) beats.push(t); }
      Object.assign(sopts, { beats, period: ctx.grid.period, xOfT, tOfX });
    }
    objects.push(...sig.signature(sopts));
    signCol = col;
    }
  }
  if (spec.style && spec.style !== "classic") deco.skinBlocks(objects); // e.g. "hell": outlined blocks, no ground decoration
  if (spec.style === "classic") {
    deco.skinBlocks(objects);
    const end = Math.max(...objects.map(o => o.x)) / 30 + 4;
    const dd = (spec.decoDensity || []).slice().sort((a, b) => a[0] - b[0]);
    const densityAt = c => { let v = 0.25; for (const [from, share] of dd) if (c >= from) v = share; return v; };
    objects.push(...deco.groundDeco(objects, end, spec.seed || 7, densityAt));
  }
  // the craft pass (CRAFT.md, tools/craftkit.js): rods on pillar tops, chains holding floating pieces
  // and orbs -- deco that belongs to the structures; "craft": true or an options object
  if (spec.craft) objects.push(...require("./craftkit.js").craftPass(objects, Object.assign({ seed: spec.seed || 1 }, spec.craft === true ? {} : spec.craft)));
  // the level ends right after the signature: GD ends a level at its FURTHEST object, so scenery and
  // triggers past the sign (parallax, clouds, the end card, an end marker) are clipped ~5 blocks after it.
  // The user on 45 v7: "ending still bit too long". Official levels: 0.8 s from the last input to the end
  // (median of 16); 281 rated community levels: 0.9 s from the last hazard/orb/pad. With the sign 3 blocks
  // after the last gameplay object (7 wide) this ends ~1.5 s after the last input at 1x.
  // spec.endRun: blocks of run after the sign (default 5); "signature": false levels are not clipped.
  // the quiet sign: nothing may run on past the last gameplay object (GD ends the level at its furthest object)
  if (signed && signEndX != null && !spec.endRun) for (let i = objects.length - 1; i >= 0; i--) if (objects[i].x > signEndX + 30) objects.splice(i, 1);
  if (signed && signCol != null) {
    // 2026-11-26 (Evgeni: "the end screen has to include our sign, it extends bit too much so our signature goes away"):
    // nothing past the sign's right edge, blocks included (signature.js extent: the last screen shows ~229 units before the
    // furthest object). spec.endRun: blocks allowed past it (default 0; deco / triggers only, as before).
    const limit = require("./signature.js").extent(signCol).x1 + (spec.endRun || 0) * 30;
    for (let i = objects.length - 1; i >= 0; i--) {
      const k = GD.objInfo(objects[i].id).kind;
      if (objects[i].x > limit && (spec.endRun ? (k === "decoration" || k === "trigger") : true)) objects.splice(i, 1);
    }
  }
  // colour by ROLE (the user: "clear contrasts between the different things (ground, spikes, deco)"; gd-art's tools/roles.js):
  // spec.colours.path (the block / slope rims, key 21: GD draws a block as a dark see-through body with rims in that colour)
  // and spec.colours.hazard (the spikes' own colour), each on its own channel -- by default both use the object channel.
  // decokit.rolePalette(hue) gives a palette that passes the roles gate (pathEdge, hazardEdge).
  if (spec.colours && (spec.colours.path || spec.colours.hazard)) {
    const CH_PATH = 70, CH_HAZ = 71, kd = o => (GD.objInfo(o.id) || {}).kind, defs = {};
    if (spec.colours.path) { defs[CH_PATH] = { rgb: spec.colours.path, blend: false, opacity: 1 }; for (const o of objects) if (kd(o) === "solid" || kd(o) === "slope") o.props = Object.assign({}, o.props, { 21: String(CH_PATH) }); }
    if (spec.colours.hazard) { defs[CH_HAZ] = { rgb: spec.colours.hazard, blend: false, opacity: 1 }; for (const o of objects) if (kd(o) === "hazard") o.props = Object.assign({}, o.props, { 21: String(CH_HAZ) }); }
    header = require("./scenekit.js").channels(header, defs);
  }
  const level = { header, objects };
  let desc = spec.desc || "";
  if (signed) desc = require("./signature.js").describe(desc);
  checkDesc(desc, spec.name);
  // no text under GD's "Attempt N" counter at the start (decorate.js ATTEMPT_ZONE; GDLM 47's title)
  {
    const Z = deco.ATTEMPT_ZONE;
    for (const o of objects.filter(o => o.id === 914)) {
      const t = Buffer.from(String((o.props || {})[31] || ""), "base64").toString(), half = deco.textHalfWidth(t, +((o.props || {})[32] || 1));
      if (o.x - half < Z.x1 && o.x + half > Z.x0 && o.y > Z.y0 - 20 && o.y < Z.y1 + 20)
        console.log(`   WARN text "${t}" at block ${((o.x - 15) / 30).toFixed(0)} sits under GD's "Attempt N" counter: start it after block ${Math.ceil(Z.x1 / 30)}`);
    }
  }
  const rec = GD.newRecord(spec.title || spec.name, desc);   // spec.title: the upload name (FamilyGuard GDWB); spec.name keeps the file
  if (song && song.k45) GD.setField(rec, "k45", "i", song.k45);
  if (song && song.k8) GD.setField(rec, "k8", "i", song.k8);
  // every custom song the level plays, so GD fetches the switched-to ones too (gdlib: k104 = the song list; MUSIC.md)
  if (music) { const ids = [...new Set([song && song.k45 && +song.k45].concat(music.map(e => e.song)).filter(Boolean))]; GD.setField(rec, "k104", "s", ids.join(",")); }
  return { level, rec, ctx, objects, header };
}

// spec file (or an already parsed spec) -> levels/<name>.gdlvl, checked, added to the viewer
// Every build puts its stages for the viewer (the user: "partial steps like song/layout/path/deco available in
// the process, not just the end result"; visuals' tools/stages.js): layout (the gameplay objects), path (the
// layout and its planned presses, tools/intent.js), deco (the whole level before the check), final (after it).
// The song stage comes from compose (it has the sections). Session: spec.session, GDLM_SESSION, or the
// worktree's name. A failure here never stops a build.
const STAGE_PLAY = new Set(["solid", "hazard", "orb", "pad", "mode", "gravity", "speed", "size", "teleport", "slope", "dual"]);
function putStages(spec, level, ctx, which) {
  let STG; try { STG = require("./stages.js"); } catch (e) { return; }
  const session = spec.session || process.env.GDLM_SESSION || path.basename(path.join(__dirname, "..")).replace(/-[0-9a-f]{6}$/, "") || "make";
  const base = slug(spec.name), put = (stage, extra) => { try { const idx = STG.put(Object.assign({ session, base, name: spec.name, stage }, extra));
    // the build's progress store (tools/progress.js), when this level has one
    const PG = require("./progress.js"); if (PG.read(base)) PG.stage(base, stage, { file: path.relative(path.join(__dirname, ".."), path.join(STG.dirOf ? STG.dirOf(session, base) : "", stage + ".gdlvl")).replace(/\\/g, "/"), note: extra && extra.note, session });
  } catch (e) {} };
  if (which.includes("layout") || which.includes("path")) {
    const layout = { header: level.header, objects: level.objects.filter(o => STAGE_PLAY.has(GD.objInfo(o.id).kind)) };
    const ls = GD.serializeLevel(layout);
    // the planned presses: cached intents only, never a solve (patterns not yet in local/intent/ are left out;
    // node tools/intent.js <spec> fills the cache through the heavy lock). Shown with the layout too (the user:
    // "the layout doesnt include the clicks themselves?")
    let planned = [], missing = [];
    try {
      const I = require("./intent.js"), w = GD.makeWorld(layout.objects, layout.header), tl = GD.SYNC.timeline(w);
      const r = I.intents(ctx.placements || [], tl, { cacheOnly: true }); missing = r.missing;
      planned = r.intents.map(i => ({ t: +GD.SYNC.tOfX(tl, i.x).toFixed(3), what: i.type === "press" ? "jump" : "release" }));
    } catch (e) {}
    const pnote = missing.length ? ` (${missing.length} pattern(s) not planned yet)` : "";
    if (which.includes("layout")) put("layout", { levelStr: ls, data: { planned }, note: "gameplay and its planned presses" + pnote });
    if (which.includes("path")) put("path", { levelStr: ls, data: { planned }, note: "planned presses from each pattern's intended inputs" + pnote });
  }
  if (which.includes("deco")) put("deco", { levelStr: GD.serializeLevel(level), note: "with the look" });
  if (which.includes("layout") && !which.includes("final")) try { STG.drop(session, base, "final"); } catch (e) {}   // the last build's final is another level
  if (which.includes("final")) put("final", { levelStr: GD.serializeLevel(level), note: which.note || "built" });
  // the checked route onto every stage it clears (the plan alone can die: its unrepaired intents)
  if (which.events) try { const got = STG.route(session, base, which.events, GD); if (got.length) console.log("   stages with the route: " + got.join(", ")); } catch (e) {}
}

// "orbsNeeded": true -- every cube orb the route takes is needed, no plain-jump line past it (the project rule; Evgeni
// 2026-12-02: general fixes, no hand-placed patches). The blockers tools/orbneed.js finds are kept in the sidecar
// specs/<name>.orbblock.json (generated: a builder that rewrites the spec keeps them), added to the objects on every build;
// after the solve the orbs are checked and, when one is skippable, new blockers are searched and the level made once more.
const orbBlockFile = specFile => specFile && /\.json$/.test(specFile) ? specFile.replace(/\.json$/, ".orbblock.json") : null;
function make(specFile, specObj, opts = {}) {
  let spec = require("./forgedeco.js").bareSpec(specObj || JSON.parse(fs.readFileSync(specFile, "utf8")));
  const obf = spec.orbsNeeded ? orbBlockFile(specFile) : null;
  if (obf && fs.existsSync(obf)) { const add = JSON.parse(fs.readFileSync(obf, "utf8")).objects || [];
    if (add.length) { spec = Object.assign({}, spec, { objects: [...spec.objects, ...add] }); console.log(`   orbsNeeded: ${add.length} blocker(s) from ${path.relative(process.cwd(), obf)}`); }
    // the line through each orb (orbneed.js bestLine) replaces the spec's own seed presses in its stretch
    const lines = JSON.parse(fs.readFileSync(obf, "utf8")).lines || [];
    if (lines.length && spec.seedPresses) { let sp = spec.seedPresses.filter(p => !lines.some(l => p.t >= l.from && p.t <= l.to));
      for (const l of lines) sp = sp.concat(l.presses); spec = Object.assign({}, spec, { seedPresses: sp.sort((a, b) => a.t - b.t) });
      console.log(`   orbsNeeded: ${lines.length} orb line(s) in the seed presses`); } }
  const { level, rec, ctx, objects, header } = build(spec, specFile);
  const out = path.join(__dirname, "..", "levels", slug(spec.name) + ".gdlvl");
  putStages(spec, level, ctx, ["layout", "path", "deco"]);
  if (LOOK_ONLY && lookOnly(out, rec, level, spec)) {
    // --look keeps the saved route: the final stage and the route on every stage, as a full build does
    let ev = null; try { const s = require("./solutions.js").get(require("./io.js").readGdlvl(out).levelStr, true); ev = s && s.ok ? s.events : null; } catch (e) {}
    putStages(spec, level, ctx, Object.assign(["final"], { note: "beaten (--look: the saved route)", events: ev }));
    return { out, r: { ok: true } };
  }
  // the previous build and its saved route: an edit re-solves only what it changed (lib/incsolve.js,
  // PHYSICS.md "Incremental solving"); --full solves the whole level
  let base = null;
  if (!process.argv.includes("--full") && fs.existsSync(out)) try {
    const old = require("./io.js").readGdlvl(out), sol = require("./solutions.js").get(old.levelStr, true);
    if (sol && sol.ok && sol.events && sol.events.length) base = { level: old.level, levelStr: old.levelStr, events: sol.events };
  } catch (e) { /* no base: solve whole */ }
  writeGdlvl(out, rec, level);
  let r = report(out, { base, seed: spec.seedPresses });   // spec.seedPresses: the pieces' presses (tools/seedsolve.js)
  // spec.hazardsAlong: {tier, seed} -- guards and pits along the solved route (lib/hazards.js hazardsAlongPath, HAZARDS.md:
  // rated levels frame the lane, ~45% of hazards 1-3 blocks off the path; a brick-built level's are nearly all threats). Each
  // new piece is replayed against the route and dropped where it would kill, so the route still clears and no re-solve is needed.
  if (spec.hazardsAlong && r.ok) try {
    const HZ = require("../lib/hazards.js"), wH = GD.makeWorld(level.objects, header), pth = GD.run(wH, r.events).path;
    const opt = spec.hazardsAlong === true ? {} : spec.hazardsAlong;
    // nothing new from 2 blocks before a mode / gravity portal to 8 after it: the transition keeps its quiet
    const avoid = level.objects.filter(o => { const k = (GD.objInfo(o.id) || {}).kind; return k === "mode" || k === "gravity"; }).map(o => [o.x - 60, o.x + 240]);
    const res = HZ.hazardsAlongPath(pth, level.objects, { tier: opt.tier || "normal", seed: opt.seed || 1, avoid, verify: { header, events: r.events } });
    const add = res.objects.map(o => ({ rot: 0, flipX: false, flipY: false, props: {}, ...o }));
    const q = GD.run(GD.playWorld(GD.makeWorld(level.objects.concat(add), header)), r.events), e = q.path[q.path.length - 1];
    if (e.done && !e.dead) { level.objects.push(...add); writeGdlvl(out, rec, level);
      console.log(`   hazards along the route: +${add.length} (${JSON.stringify(res.notes)})`); }
    else console.log(`   hazards along the route: left out (the route dies at block ${(e.x / 30).toFixed(1)} with them)`);
  } catch (err) { console.log("   hazards along the route: skipped (" + err.message + ")"); }
  // the structure deco pass (tools/structdeco.js), before the indicators so their colour sees the dressed hazards
  if (r.ok) { require("./structdeco.js").apply(level, r.events, spec);
    for (const n of require("./forgedeco.js").apply(level, r.events, spec)) console.log("   " + n);   // "dress": "forge" (tools/forgedeco.js)
    for (const n of require("./answers.js").apply(level, r.events, spec)) console.log("   " + n);   // orbs, pads, portals, dashes answer; a small trail (tools/answers.js)
    // the mode's name at each section gate (spec.gateSigns, typebuild brief "gateSigns"; tools/gatesigns.js), placed from the route
    if (spec.gateSigns) for (const n of require("./gatesigns.js").apply(level, r.events, spec).notes) console.log("   " + n);
    for (const n of require("./patharrows.js").apply(level, r.events, spec)) console.log("   " + n);  // ship / UFO path arrows (tools/patharrows.js)
    for (const n of require("./areafx.js").apply(level, r.events, spec)) console.log("   " + n);  // deco that reacts to the player (tools/areafx.js)
    writeGdlvl(out, rec, level); }
  // the human route, planned once: the jump indicators, the saved solution and the prejump check all use it (before
  // 2026-11-29 the natural plan ran twice and sightread solved the whole level again: ~70% of a make, PERF.md)
  let human = { events: [], kind: "unbeaten" };
  if (r.ok) try { const L1 = { objects: level.objects, header: level.header }; human = require("./solutions.js").humanPlan(L1, r, { name: spec.name, file: out, base }); }
    catch (e) { console.log("   (human plan failed: " + e.message + ")"); }
  if (spec.indicators && r.ok) {
    // jump indicators come from the solved run, so they go in after the first check (no hitbox:
    // the solution does not change); then the file is written again. Without the arrow's id yet,
    // only say where they would go.
    const iid = spec.indicators.id || deco.INDICATOR.id;
    // from the natural plan (taps, no empty jumps), not the solver's held-button run
    // the human route (the one saved below and replayed in the viewer), planned once for all three (PERF.md)
    const wI = GD.makeWorld(level.objects, header);
    let plan = r;
    if (human.kind === "human") plan = { ok: true, events: human.events };
    else try { const n = require("../lib/natural.js").naturalPlan(wI, r, level.objects); if (n && n.path[n.path.length - 1].done) plan = { ok: true, events: n.events }; } catch (e) {}
    const ind = deco.jumpIndicators(wI, plan, iid || 0, GD, spec.indicators);
    if (iid) {
      { const IS = require("./indstyles.js"); spec.indicators = require("./structdeco.js").indicators(spec); const c = IS.applyColour(level.objects, level.header, spec.indicators);
      if (c.ch) { level.header = c.header; console.log(`   indicator colour rgb(${c.rgb}) on channel ${c.ch}: ${c.why}`); }
      level.objects.push(...IS.expand(ind, c.ch ? Object.assign({}, spec.indicators, { ch: c.ch, chAt: c.chAt, style: spec.indicators.style || "chevron" }) : spec.indicators).map(o => { const c = Object.assign({}, o); delete c.why; return c; })); }  // the style's pieces and colour (tools/indstyles.js)
      if (ind.length) level.objects.push(deco.indicatorFade(spec.indicators));  // soft: faded group
      writeGdlvl(out, rec, level);
      console.log(`   ${ind.length} jump indicators (object ${iid}): ` + ind.map(o => `${(o.x / 30).toFixed(0)} ${o.why}`).join("; "));
    } else console.log(`   ${ind.length} jump indicators planned (arrow object id not known yet): ` + ind.map(o => `${(o.x / 30).toFixed(0)} ${o.why}`).join("; "));
  }
  if (r.ok) { lanePass(level, r.events, spec); recolourMarks(level, spec); writeGdlvl(out, rec, level); }
  // the beat report (each press window against the beats: printed only) costs ~40% of a make on a long level (GDLM 100: 30 of
  // 71 s, PERF.md); typebuild's makes skip it (GDLM_MAKE_BEATS=0), a make run by hand prints it
  if (ctx.grid && r.ok && process.env.GDLM_MAKE_BEATS !== "0") beatReport(objects, header, r, ctx);
  // what nobody can see or touch along the route goes last (tools/thin.js: deco never in view, block insides), so a long dressed
  // level stays light: always for "dress", or spec "thin": true; "thin": false = off
  if (r.ok && spec.thin !== false && (spec.thin || spec.dress)) { const io = require("./io.js"), R = io.readGdlvl(out), t = require("./thin.js").thin(R, r.events, { dt: 0.1 });
    // GD fades each object in and out at the screen's sides by its own centre: a dressed level is pictures of many small pieces, so
    // its deco stays as it is there (keys 64 / 67, tools/gdedge.js; seen on Canvas Run in GD 2026-12-23; "enterFade": true = GD's fade)
    const flat = spec.enterFade ? [] : require("./gdedge.js").still(R.level.objects.filter(o => !["trigger", undefined].includes((GD.objInfo(o.id) || {}).kind)));
    if (t.before > t.after || flat.length) io.writeGdlvl(out, R.rec, R.level); console.log("   " + t.note + " (tools/thin.js)"); }
  // save the solution (the human route, natural replay) so the viewer and the phone replay it, not solve it again
  // r: the check's solve (indicators have no hitbox, so it still holds)
  let saved = null;
  try { const L2 = require("./io.js").readGdlvl(out); saved = require("./solutions.js").fromRun(L2.level, L2.levelStr, r, { name: L2.name, file: out, human: human.w ? human : undefined }); } catch (e) { console.log("   (solution not saved: " + e.message + ")"); }
  // spec "sightread": false skips the prejump check (galleries and labs: on the 123 s design-themes gallery it ran 30+ min
  // after the solve, 2026-11-27); every real level keeps it. It judges the saved route with its windows (no new solve);
  // only when those are missing does it solve the level itself.
  if (r.ok && spec.sightread === false) console.log("   prejump check skipped (spec sightread: false)");
  else if (r.ok) { // the user's fairness rule: no prejumps (see tools/sightread.js)
    const route = require("./solutions.js").routeOf(saved);
    const s = sightread(level, 1.5, route ? { route } : {});
    const bad = s.ok ? s.presses.filter(p => p.flag) : [];
    for (const p of bad) console.log(`   PREJUMP at block ${p.from.toFixed(1)}-${p.to.toFixed(1)}: jump ${p.lead.toFixed(1)} blocks before ${p.cue} at ${p.cueAt.toFixed(1)}`);
    console.log(bad.length ? `   NOT sight-readable: ${bad.length} prejump(s)` : "   sight-readable: every press is cued by what is right in front");
  }
  putStages(spec, level, ctx, Object.assign(["final"], { note: r && r.ok ? "beaten" : "not beaten", events: r && r.ok ? r.events : null }));
  listLevel(out);
  if (obf && r && r.ok && !opts.orbPass) {
    const ON = require("./orbneed.js"), t0 = Date.now(), b = ON.blockers(out, undefined, { low: spec.orbsNeeded === "low" });
    for (const l of b.log) console.log("   orbsNeeded: " + l);
    console.log(`   orbsNeeded: checked in ${Math.round((Date.now() - t0) / 1000)} s`);
    if (b.add.length) { const old = fs.existsSync(obf) ? JSON.parse(fs.readFileSync(obf, "utf8")).objects || [] : [];
      fs.writeFileSync(obf, JSON.stringify({ note: "generated by tools/orbneed.js (make.js orbsNeeded): blockers that make every orb needed, and the line through each orb (seed presses)", objects: [...old, ...b.add], lines: b.lines || [] }, null, 1));
      console.log(`   orbsNeeded: ${b.add.length} blocker(s) -> ${path.relative(process.cwd(), obf)}; making it again`);
      return make(specFile, specObj, { orbPass: true }); }
  }
  return { out, r };
}

// The lane pass (tools/lane.js, ART.md "The play lane"): from the route, keep the strip the player moves through clear of
// front deco and frame it -- the densest art at its edges, fading out; lit trims on flying corridors' walls. OFF unless the
// spec asks ("lane": true, or {"frame": false} = only clear; other keys go to lane.pass: density, ids, ch, seed): the user,
// 2026-11-25, "just evenly putting things is not good enough" -- the composition model (ART.md "Deco composition") comes first.
// the jump marks' colour again once the whole look is on (the lane pass adds the lights that are the theme's colour): an
// "auto" colour is picked from what is dressed by then (tools/indstyles.js colourFor), only the mark channels change
function recolourMarks(level, spec, quiet) {
  // every mark the same seen gap from its block, floor and roof (decorate.js placeMarksOnVisible; rules.js "mark gap")
  try { if (level.objects.some(o => o.props && o.props[57] === "990")) { const D = require("./decorate.js"), n = D.placeMarksOnVisible(level.objects, GD.makeWorld(level.objects, level.header)); if (n && !quiet) console.log(`   ${n} jump mark(s) moved to sit ${D.INDICATOR.lift} units from the face as drawn (3D lips)`); } } catch (e) { if (!quiet) console.log("   mark gap: skipped (" + e.message + ")"); }
  const I = spec.indicators; if (!I || !I.colour || !level.objects.some(o => o.props && o.props[57] === "990")) return;
  try { const c = require("./indstyles.js").applyColour(level.objects, level.header, I); if (c.ch) { level.header = c.header; if (!quiet) console.log(`   indicator colour rgb(${c.rgb}) once the look is on: ${c.why}`); } } catch (e) {}
}
function lanePass(level, events, spec) {
  if (!spec.lane || !events) return;
  try {
    const LN = require("./lane.js"), L = LN.lane(level, events), before = LN.measure(level, L);
    const p = LN.pass(level.objects, L, typeof spec.lane === "object" ? spec.lane : {});
    level.objects = p.objects;
    const after = LN.measure(level, L);
    console.log(`   lane: cleared ${p.removed.length} front deco from the play lane, framed it with ${p.added.length} pieces; clutter ${before.clutter} -> ${after.clutter}, edge share ${before.edge} -> ${after.edge}, unseen ${before.waste} -> ${after.waste}`);
  } catch (e) { console.log("   lane: skipped (" + e.message + ")"); }
}

// --look: only the look changed (decoration, colours, triggers that move deco). Keeps the last build's
// solution and jump indicators when the gameplay (every object the physics collides with) is the same,
// checks that the saved plan still clears the level with one replay (seconds, not a solve), and writes
// the file. Falls back to a full build when there is no previous build or the gameplay differs.
const LOOK_ONLY = process.argv.includes("--look");
function lookOnly(out, rec, level, spec) {
  const io = require("./io.js"), sols = require("./solutions.js");
  if (!fs.existsSync(out)) { console.log("   --look: no previous build, solving"); return false; }
  const old = io.readGdlvl(out), sol = sols.get(old.levelStr, true);
  // block insides nothing can reach are left out of the compare: the structure pass hollows them (tools/thin.js) after the
  // gameplay is built, so the saved level lacks them while a fresh build has them (2026-12-11: every --look solved again)
  const solidOnly = objs => { const d = require("./thin.js").hollow({ objects: objs }); return d.size ? objs.filter((q, i) => !d.has(i)) : objs; };
  // where every piece of gameplay stands, whatever the order. A solid's item keeps only its box and its object: its own x is not there
  // (until 2026-12-23 every solid compared equal, so only their number was checked)
  const sig = (objs, h, end) => new Set(GD.makeWorld(solidOnly(objs), h).items.map(b => { const o = b.o || b; return [b.kind, o.id, Math.round(o.x), Math.round(o.y), Math.round(o.rot || 0)]; })
    .filter(q => q[2] <= end).map(String));   // a set: objopt has taken the doubles out of the saved level
  if (!sol || !sol.ok) { console.log("   --look: no saved solution (none yet, or lib/physics.js changed since: saved solves go stale), solving"); return false; }
  // past the last input there is only the run-on under the end sign, which build() lays from the route it finds saved: a level
  // whose run-on differs plays the same (the replay below still has to reach the end)
  const wOld = GD.makeWorld(old.level.objects, old.level.header), turned = old.level.objects.some(o => o.id === 2900), lastIn = sol.events.length ? sol.events[sol.events.length - 1].tick : 0;
  const pOld = GD.run(wOld, sol.events).path, end = turned ? Infinity : (pOld[Math.min(lastIn, pOld.length - 1)] || {}).x;
  const was = sig(old.level.objects, old.level.header, end), now = sig(level.objects, level.header, end);
  const gone = [...was].filter(q => !now.has(q)), more = [...now].filter(q => !was.has(q));
  if (gone.length || more.length) {
    console.log(`   --look: gameplay changed (${gone.length} pieces gone, ${more.length} new; first at x ${Math.min(...gone.concat(more).map(q => +q.split(",")[2]))}), solving`); return false; }
  // the jump marks: placed again from the saved route (the rules in tools/decorate.js may have changed
  // since the last build), else the last build's (group 990 and the alpha trigger that fades them)
  const IG = String(deco.INDICATOR.group);
  let placed = false;
  require("./structdeco.js").apply(level, sol.events, spec || {});
  for (const n of require("./forgedeco.js").apply(level, sol.events, spec)) console.log("   " + n);
  for (const n of require("./answers.js").apply(level, sol.events, spec)) console.log("   " + n);   // orbs, pads, portals, dashes answer; a small trail (tools/answers.js)
  if (spec && spec.gateSigns) for (const n of require("./gatesigns.js").apply(level, sol.events, spec).notes) console.log("   " + n);
  for (const n of require("./patharrows.js").apply(level, sol.events, spec || {})) console.log("   " + n);  // ship / UFO path arrows (tools/patharrows.js)
  for (const n of require("./areafx.js").apply(level, sol.events, spec || {})) console.log("   " + n);  // deco that reacts to the player (tools/areafx.js)
  if (spec && spec.indicators) try {
    const wI = GD.makeWorld(level.objects, level.header);
    let plan = { ok: true, events: sol.events };
    // a saved route stamped with today's planner IS its natural plan (solutions.js fromRun sets the stamp): planning it again
    // took 81 of a 91 s --look on the short Hellgate (2026-12-01, Evgeni: "14 minutes" for a re-deco)
    if (!(sol.plan && sol.plan === sols.planCommit())) { const n = require("../lib/natural.js").naturalPlan(wI, plan, level.objects); if (n && n.path[n.path.length - 1].done) plan = { ok: true, events: n.events }; }
    const ind = deco.jumpIndicators(wI, plan, spec.indicators.id || deco.INDICATOR.id, GD, spec.indicators);
    { const IS = require("./indstyles.js"); spec.indicators = require("./structdeco.js").indicators(spec); const c = IS.applyColour(level.objects, level.header, spec.indicators);
      if (c.ch) { level.header = c.header; console.log(`   indicator colour rgb(${c.rgb}) on channel ${c.ch}: ${c.why}`); }
      level.objects.push(...IS.expand(ind, c.ch ? Object.assign({}, spec.indicators, { ch: c.ch, chAt: c.chAt, style: spec.indicators.style || "chevron" }) : spec.indicators).map(o => { const c = Object.assign({}, o); delete c.why; return c; })); }  // the style's pieces and colour (tools/indstyles.js)
    if (ind.length) level.objects.push(deco.indicatorFade(spec.indicators));
    console.log(`   --look: ${ind.length} jump indicators placed again from the saved route`);
    placed = true;
  } catch (e) { console.log("   --look: could not place the jump indicators again (" + e.message + "), keeping the old ones"); }
  if (!placed) level.objects.push(...old.level.objects.filter(o => o.props && (o.props[57] === IG || (o.id === 1007 && o.props[51] === IG))));
  lanePass(level, sol.events, spec || {}); recolourMarks(level, spec || {});
  const q = GD.run(GD.playWorld(GD.makeWorld(level.objects, level.header)), sol.events);
  if (!(q.done || (q.end && !q.dead))) { console.log("   --look: the saved plan no longer clears it, solving"); return false; }
  writeGdlvl(out, rec, level);
  const L2 = io.readGdlvl(out);
  sols.put(L2.levelStr, Object.assign({}, sol));
  listLevel(out);
  console.log(`   --look: ${level.objects.length} objects; gameplay unchanged, saved plan replayed to the end -> ${path.relative(process.cwd(), out)}`);
  return true;
}

// "jN" is placed for a lone spike. Runs of spikes, blocks and orbs change where the press goes,
// so solve, find the press that clears each jN group (the objects placed at "jN..."), and slide
// the group until the middle of that press's window is on beat N. A few rounds settle it.
function nudgeJumps(groups, objects, header, ctx, tl) {
  const beatUnits = GD.SYNC.xOfT(tl, ctx.grid.period * 1.5) - GD.SYNC.xOfT(tl, 0);
  for (let round = 0; round < 6; round++) {
    const w = GD.makeWorld(objects, header), r = GD.solveAny(w);
    if (!r.ok) return;
    const pw = GD.SYNC.pressWindows(w, r.events);
    if (!pw) return;
    let moved = 0;
    for (const [beat, idx] of groups) {
      const x0 = Math.min(...idx.map(i => objects[i].x));
      const want = GD.SYNC.xOfT(tl, beatTime(ctx, +beat));
      // the press that clears this group: the last one before it, if it is near the beat
      const before = pw.windows.filter(p => pw.path[p.tick].x < x0);
      const p = before[before.length - 1];
      if (!p) continue;
      const mid = pw.path[Math.round((p.lo + p.hi) / 2)].x;
      const d = want - mid;
      if (d > beatUnits || Math.abs(d) < 1) continue;
      for (const i of idx) objects[i].x = +(objects[i].x + d).toFixed(3);
      moved++;
    }
    if (!moved) return;
  }
}

// where each press's window lies in beats; "on beat" = the window holds a beat (or half-beat)
function beatReport(objects, header, r, ctx) {
  const w = GD.makeWorld(objects, header);
  const pw = GD.SYNC.pressWindows(w, r.events);
  if (!pw) return;
  const b = t => timeBeat(ctx, t);
  console.log(`   beats (${ctx.grid.bpm.toFixed(2)} BPM, beat 1 = first beat after the start):`);
  let on = 0;
  for (const p of pw.windows) {
    const b0 = b(p.lo / GD.PHYS.TPS), b1 = b((p.hi + 1) / GD.PHYS.TPS), mid = b(p.tick / GD.PHYS.TPS);
    const hit = Math.floor(b1) >= Math.ceil(b0) ? "on beat " + Math.ceil(b0) : Math.floor(b1 * 2) >= Math.ceil(b0 * 2) ? "on half-beat " + (Math.ceil(b0 * 2) / 2) : "off the beat";
    if (/^on/.test(hit)) on++;
    console.log(`     press at beat ${mid.toFixed(2)}  window ${b0.toFixed(2)}-${b1.toFixed(2)}  ${hit}`);
  }
  console.log(`   ${on}/${pw.windows.length} presses can land on a beat or half-beat`);
  // How much is pinned. The official levels sync transitions, not clicks: portals on bar starts
  // (61-78%), orbs loosely, presses barely (pooled R 0.07; most levels' press kappa near 0). Every
  // click on the beat sounds forced (the user). SYNC.md "How much to sync".
  const n = pw.windows.length, P = ctx.grid.period;
  const pinned = pw.windows.filter(p => { const m = b(p.tick / GD.PHYS.TPS); return Math.abs(m - Math.round(m)) * P < 0.035; }).length;
  const PORTALS = new Set([12, 13, 47, 111, 660, 745, 1331, 1933, 10, 11, 200, 201, 202, 203, 1334]);
  const tl = GD.SYNC.timeline(w), ports = objects.filter(o => PORTALS.has(o.id));
  const portOn = ports.filter(o => { const m = b(GD.SYNC.tOfX(tl, o.x)); return Math.abs(m - Math.round(m)) * P < 0.035; }).length;
  console.log(`   sync: ${pinned}/${n} presses centred on a beat` + (ports.length ? `, ${portOn}/${ports.length} portals on a beat` : ""));
  if (n >= 6 && pinned / n > 0.6) console.log(`   note: most clicks are pinned to beats; that can sound forced. Official levels sync portals,
         drops and some orbs, and leave most clicks free (fine for a test of the sync itself).`);
  if (ports.length >= 2 && portOn / ports.length < 0.5) console.log(`   note: under half the portals are on a beat; official levels put them on bar starts.`);
  if (ctx.grid.conf === "low") console.log(`   note: low-confidence beat grid (no steady beat, or the tempo moves): follow the song's
         sections and loudness here, not the beat lines.`);
}

// exported before the CLI runs: tools/autobricks.js (the outro) requires this file back while make() is running
module.exports = { make, build, slug, TYPES, toObj, songOf, gridOf, checkDesc, putStages };
if (require.main === module) {
  const specs = process.argv.slice(2).filter(a => a !== "--look" && a !== "--full");
  if (!specs.length) { console.log("usage: node tools/make.js specs/<name>.json [...]"); process.exit(1); }
  for (const s of specs) make(s);
}
