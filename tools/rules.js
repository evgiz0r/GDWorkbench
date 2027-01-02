// node tools/rules.js [levels/*.gdlvl | all] [--fast] [--json] [--from B --to B | --since old.gdlvl] [--jobs N] [--cap s] [--progress]
//
// A fix to one spot needs one stretch checked: --from / --to = blocks, --since = what changed since that version (every changed
// object, what it can reach, what a changed trigger acts on, 8 blocks more each side; the whole level when a change acts everywhere).
// Same findings there as a full run (tests/rules_parallel.js); findings that name no place are listed apart, read off the stretch.
// Run the full sweep once before the level goes to Evgeni. The rules share one read level and run on all cores (--jobs);
// --cap = seconds a rule may take before it is given up on and named, --progress = each rule as it ends.
// Every soft rule from the user's notes, swept over levels at once, counted per rule (the user,
// 2026-11-23: "each fix to be somewhat a soft rule. and reapplied across the level and anything in the
// future"). Uses each level's SAVED route (tools/solutions.js: the player's natural replay); no solving,
// so a level without a saved solution gets only the rules that need no route. `all` = every
// levels/gdlm_*.gdlvl. --fast skips the per-jump window scan (player timing, a jump cut by a block).
// The same checks are score.js gates (one per rule); a brief may accept one with a reason
// ("accept": {"<gate>": "why"}). Families, their notes and checklist lines: knowledge/checklist.md.
//   reactive        exact-hop chains, a lone landing block, a spike then a step 2-5 blocks after it,
//                   a jump over a spike that must be timed around a block (+ player timing windows)
//   hazards matter  hazards walked over without a jump
//   symmetry        an orb off the centre of its spike row
//   deco coverage   screen-wide stretches under half the level's deco per block
//   jump marks      a mark over a hazard, two marks under 2 blocks apart
//   attempt counter text under GD's "Attempt N" at the start
//   height          floor changes, range, flat stretches, bare floor (tools/flow.js)
//   repetition      4-move patterns repeated within 10 s
//   orbs used       every orb / pad the route takes, and an orb press the level cannot clear without (skips.js, skippress.js)
//   background      GD's ground beside designed structures, a sky layer's edge mid-view, the sky ending in view (tools/bgseam.js)
//   ending          a black, empty or still last scene, or the world still scrolling 1 s+ after the last press (tools/endscene.js)
//   coins           a coin a scene hides with no shiny drawn coin for it (tools/coinshine.js)
//   coin view       a coin out of GD's view where its way leaves the main route, or one the main route takes (tools/coinview.js)
//   coin count      user coins GD does not count: the record's k64 missing or wrong, so the complete screen shows none (tools/coincount.js)
//   entry marks     a threat in the air coming in from off screen with no mark at the edge 0.8 s+ ahead (tools/entrymark.js)
//   grounded        a creature / set piece (12+ objects) locked to the player's height for 2 s+ (tools/grounded.js check)
//   empty views     1 s+ with a 6x6 block hole of bare sky in view and under 60% of it filled (tools/emptyview.js)
//   text            words with no plate behind them, or on screen too short to read (tools/loosetext.js)
//   beat early      an effect that lands 40-350 ms before a strong beat with nothing on it (tools/beatearly.js)
//   music first     a strong song change (entry / drop) with its section portal 0.15-2.5 s after it: the music moved on first (tools/musicfirst.js; Evgeni 2026-12-02)
//   sign during play the end sign fades in 0.3 s+ after the last hazard / orb / pad / portal (tools/signplay.js; Evgeni 2026-12-01)
//   outline joins  an outline line (minimal.js crystal EDGE / LINE / IN2 / IN3) that stops with nothing joining it (tools/outline.js; Evgeni 2026-12-12)
//   band ride      the route rolling on GD's ground or a band's invisible edge, no structure under it (tools/bandride.js)
//   play notes     flips done by portals instead of clicks, a wave of short even legs, a dip before a ground portal, over 1.6 s with no input across a change, over 1.3 s inside a part, a mode portal that changes nothing (tools/playnotes.js; Evgeni 2026-12-22)
//   portal stack   mode, speed and gravity portals drawn on top of each other at one gate (tools/portalstack.js; full Hellgate in GD, 2026-12-23)
//   corner pinch   structures that touch only by a corner, outlines crossed there (tools/cornerpinch.js; full Hellgate in GD, 2026-12-23)
//   spike before a step   a spike, 1-3 clear blocks and then a raised block: the jump lands in the gap and dies on it (tools/stepspike.js; Evgeni 2026-12-23: "you die because you get to the floor")
//   notches        a narrow notch left in a roof / floor where a flying section's wall meets the join (tools/roofpocket.js; Hellgate 1:34 v25 2026-12-22)
//   pad seat       pads hanging off the block they belong to (tools/padseat.js; GD pictures of the full Hellgate 2026-12-23)
//   lone blocks    one or two blocks hanging in the air, touching nothing (tools/loneblock.js; Hellgate 1:34 v25 2026-12-22)
//   slope trap     a hazard right where a slope ends (CREST), or a slope whose way past a hazard is a reflex (TRAP) (tools/slopetrap.js; Evgeni 2026-12-12)
//   open gate      a mode change out of a flying mode in open air, not through a corridor (tools/opengate.js; Evgeni 2026-12-12)
//   split move     a structure's drawing that comes apart: part moved by a trigger, part left behind (tools/splitmove.js; Evgeni 2026-12-12)
//   pattern edge   a structure's pattern motif touching its outline, outside a block cell, over the lines, or blocks left bare (tools/patcheck.js; Evgeni 2026-12-12)
//   structure motion  windows where the structures' visible changes cover under all their deco once (DULL) or nothing on them moves (STATIC; tools/structmotion.js; Evgeni 2026-12-12, 12-14)
//   sign clear      a sign (text + its plate) partly off the view, or under other deco (tools/signclear.js; Evgeni 2026-11-30)
//   word clash      two words over each other while he plays, GD's own text and drawn lettering alike (tools/wordclash.js; 2027-01-02)
//   ship edge      a ship stretch's spike on a cliff edge / slope end, floor or roof (tools/shipedge.js; Evgeni 2026-12-01)
//   portal taken   the route rides past one of the level's own mode / gravity portals (tools/portaltaken.js; Evgeni 2026-12-01)
//   end fall        the player falls off the last platform before GD ends the level (last object + 35), or it ends 6 s+ late (tools/endfall.js)
//   load triggers  a setup trigger (colour / alpha / zoom / camera / move / ground) on the start line, 0 <= x < 30: GD may not fire
//                  it at load, x < 0 is confirmed (dream lab v6 in GD, 2026-12-12: windows early, the real blocks shown, the ground scrolling)
//   respawn run-in  a checkpoint respawn meets a hazard / needed press within 1.5 s (tools/respawnrun.js; Evgeni 2026-12-01)
//   play flow      SAME / JOINS (nothing changes for long, or only at the joins), FLAT, SWEEPS, RELEASE (dash), EVEN, TAIL, ZOOM (tools/flowcheck.js)
//   awkward        the level played badly from its route: jumps that die on the block behind the spike, modes under a second, clicks and parts
//                  that can be ignored, holes at joins, two clicks at once, moves and turns nobody can read (tools/awkward.js; Evgeni 2026-12-23)
//   alive          LOW: skin, hazards, still, moves, zoom, objects, player against 105 popular levels (tools/alive.js)
//   click density  mode stretches with almost no clicks (SPARSE) and long no-click joins (JOIN, 1.2 s), GAP over 1.5 s, FALL after the last press (tools/clickdensity.js; Evgeni 2026-12-01 / 12-02)
//   on the music   mode and speed portals off the beat, the song's big hits with nothing on them (tools/beatmarks.js; Evgeni 2026-12-23)
//   hazard pattern  hazards strewn along a roof / floor off the path with no pattern (tools/hazpattern.js; Evgeni 2026-12-02)
//   late press      route presses on the late edge of their window (tools/latepress.js; Evgeni 2026-12-02)
//   no room         clicks with under 2 ticks either way for the next 0.8 s (tools/edgecentre.js --soon)
//   portal in block a portal's box 4+ units into a block (tools/playtop.js inBlock; Evgeni 2026-12-02)
//   short flip      upside down under 1.5 s between two gravity portals outside ball / spider / swing (tools/reverseplay.js; Evgeni 2026-12-02)
//   checkpoint visible  a checkpoint marker off the view, under blocks / deco drawn in front, dim or small as the player passes (tools/markvis.js; Evgeni 2026-11-30)
//   hud             a camera-locked HUD off screen, drifting, not in a corner, too wide, covered, or GAP: gone for a while (tools/hudcheck.js)
//   door camera     the player high (low) in the view in the first 2 s after a teleport up (down) a floor (tools/doorcam.js)
//   spike bed       a hazard floor / ceiling half bare, cells to land on and hop along (tools/spikebed.js)
//   camera          zoom changes under a camera-locked HUD, 3+ camera moves in 2 s (tools/camjank.js)
//   death           the player hidden in a drawn scene with no on-death burst (tools/deathvis.js)
//   depth flip      a moved background piece (B5-B2) passing over static deco of its own layer: its order can flip in GD (tools/depthflip.js)
//   bare blocks     a run of 3+ play blocks with no design over them in a designed level, or one PLAIN block a fixer added, or a GRID row dressed block by block (tools/bareblocks.js)
//   hazard layer    a spike standing on a structure drawn over its body instead of behind it (tools/hazlayer.js)
//   z layer         objects on a key 24 value GD has no layer for (2, 4 ...): drawn out of the intended order (tools/zlayer.js)
//   block pattern   play blocks whose dressing is too faint to read as dressed (tools/blockpattern.js)
//   off palette     grey ash / pale bone in a loud section of a section-look plan (tools/sectionlook.js offPalette)
//   dark slot       GD's own black block on top of a dressed cell, by GD's draw order (tools/blockpattern.js slots)
//   off grid        a play block moved off the 30-unit grid (it loses its design): only spikes / saws may move off it (tools/offgrid.js)
//   raw seam        two block looks meeting inside one structure with no pillar / trim over the cut (tools/blockpattern.js seams)
//   floor pit       a near-black background ridge right over the floor's lit line, a hole in the ground (tools/floorpit.js)
//   bare hazards    a spike / saw with no design on it in a level where most are dressed (tools/barehaz.js; --fix dresses it)
//   play on top     a portal / orb / pad with a block or deco piece drawn over it (tools/playtop.js; make.js lifts them)
//   invisible hazards  a hidden spike or saw with nothing drawn where it stands, in reach of the route (tools/airhaz.js; Evgeni 2026-12-24 on the turning tower)
//   unseen floors   he lands or runs on something that is not drawn, or was not drawn half a second before (tools/airfloor.js; Evgeni 2026-12-27 on Clean Slate)
//   deco over player  front-layer deco (T1-T4) the player's box runs through, outside the structures (tools/overplayer.js; GDLM 113 v3's glow band)
//   phone view      drawings that pop up, vanish or end at the sides of a 20:9 phone, where a 16:9 screen shows nothing of it (tools/phoneview.js; Evgeni 2026-12-27)
//   machinery shows a portal / orb / pad drawn over a scene's camera-locked cover, so the hidden 2D level shows through
//                   (tools/playtop.js throughCover; Evgeni 2026-12-03, HouseAdventure's real yellow pads)
//   idle prop       a panel / prop slid into view that waits 2.5 s+ before anything in it moves (tools/idleprop.js)
//   island motion   a floating strip of blocks left out of the board-wide light pattern, or the board light dim (under a quarter of the blocks in view lit) for 0.5 s+ (tools/islandmotion.js)
//   grow pulse      a big deco group (30+ objects) scaled up and back 4+ times, or 3+ groups growing together (tools/growpulse.js; Evgeni 2026-12-13)
//   shock wave      a GD shock wave shader (2905 / 2907) during play: it tears the picture along its front for ~0.8 s (GD frames, knowledge/shaders.md)
//   hazard 3d       spikes / saws next to 3D structures drawn flat, with no depth of their own (tools/hazard3d.js)
//   hazard decoy    bright pointed deco standing beside a spike / saw (a fake hazard), or a dressed spike with nothing bright (tools/hazdecoy.js)
//   path arrows   a dressed level's ship / UFO stretch over 1.5 s with no chevron along its route (tools/patharrows.js)
//   hazard contrast a hazard in its block's colour (BLEND), big background deco in the hazards' body colour (LOOKALIKE), white-hot glow away from hazards (HOT) (tools/hazcontrast.js)
//   read the play   the background in the structures' colour (LOOKALIKE), made of many shapes (BUSY), or with round things of an orb's size (ORBLIKE) (tools/readplay.js)
//   edge glow       an edge halo lying on the ground line under structures that stand on it: a lit line cut across them (tools/edgeglow.js)
//   clusters        overlapping / ragged spike groups, a hazard right before a pad (polish's tools/clusters.js)
//   start           late start (first press after 1.5 s, under 3 presses in 4 s) and dull cube stretches (4 s+ under 1 press/s)
//   corridor room   a ship / wave stretch tighter than its tier's rows, a ship stretch with too few hazards near the flight (EMPTY), brushing wall hazards near the flight, or a ship spike on a cliff edge / by a slope (tools/corridorroom.js)
//   band floor      a ball / spider / flying band whose floor (roof) is not the level's: hazards under it, rolling on air (tools/bandfloor.js)
//   band camera     a flying / ball band the camera offset lifts (LIFT) or a zoom opens over a route with no roof block (TALL) (tools/bandcam.js)
//   lock fall       deco locked to the player's height still locked (and shown) through a mode change, so it falls with the player (tools/lockfall.js)
//   ground play     the player on GD's own ground 0.25 s+ (no block of ours under it), or a dressed level showing GD's ground (tools/groundplay.js)
//   top hug         a flying stretch of 2 s+ riding the top quarter of its band, or the level's flying mostly up there (tools/tophug.js)
//   start fade      the first 0.9 s teleports or changes the camera with no black cover fading out (tools/startfade.js)
//   respawn look    a lives level's respawn looks like a normal run there; no lane trigger past the respawn teleport (tools/respawnlook.js)
//   respawn         a lives level with no slow-motion countdown on a respawn (tools/lives.js)
//   saw room        a saw leaving a flying player less room than the tier's rule, a UFO a hop more (tools/shiproom.js)
//   reverse wave    the wave flown upside down (Extreme levels only)
//   reverse play    under 8% of the play upside down outside ball / spider / swing in a 30 s+ level (mains 17%)
//   reverse balance the reverse play costing over 2x the rest a second (v2 with REV_K; tools/reverseplay.js balance)
//   fall time       a cube / robot press left out that takes over 0.8 s to die (falling into the sky upside down) (tools/falltime.js)
//   transition length  over 1.4 s with no input around a mode / size / dual change (the mains: 97% of gaps under 1.37 s)
//   release window     a press that must be let go within 120 ms (tools/releasewin.js; on purpose at hard+ only)
//   blockers           under 25% of 8+ press gaps kill a spammed tap (tools/blockers.js; typebuild adds them by tier)
//   hold start      a button held from the first frame (or a stray tap before a lock to player y) that kills, leaves the player
//                   off the route or a player-y lock's group off its place (tools/holdstart.js)
//   band roof       the route rides a band roof (or raised floor) with no block on it, hazards hung on it (tools/bandroof.js)
//   portal skip     a section entered at a portal but not played as built: an early / late / dropped / extra input round the
//                   portal leaves the player 0.75 s+ off the route's height alive, or lets it reach the section's end with no
//                   input (tools/portalskip.js)
//   portal pass     a portal the route takes that a nearby input gets past without taking it: a jump over it, a run under it,
//                   a dropped / moved press, a hold (tools/portalpass.js; Evgeni 2026-11-30 on Tower v9: "we miss some portals")
//   portal frame    a section's way in at the view's edge, or its first 2 s cut by the view or far off its middle (tools/portalframe.js)
//   transitions     a portal (mode / size / dual change, or gravity / speed on the ground) that kills a player who lets go or holds
//                   within 0.5 s (tools/transitions.js; with no saved route each portal from its way in)
//   portal press    a tap / hold / nothing within 0.6 s of a mode change that leaves the player out of the play with no single
//                   tap or release bringing the route back (STUCK; tools/portalpress.js)
const { Worker, isMainThread, workerData, MessageChannel, receiveMessageOnPort } = require("worker_threads");
if (isMainThread && require.main === module) require("./heavy.js").claim();   // one heavy job at a time (tools/heavy.js)
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, ONE } = require("./io.js");
const S = require("./score.js"), F = require("./flow.js"), deco = require("./decorate.js");
const ROOT = path.join(__dirname, "..");
// the level's path as the caller knows it (a run from pinned code, tools/heavy.js, has another ROOT)
const shown = f => { const r = path.relative(process.cwd(), f); return (r.startsWith("..") ? path.relative(ROOT, f) : r).replace(/\\/g, "/"); };
// the spec a level was made from (make.js names the level after the slug of spec.name), or null
function specOfLevel(file) { const dir = path.join(ROOT, "specs"), base = path.basename(file, ".gdlvl");
  const slug = n => String(n || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  for (const f of fs.readdirSync(dir)) { if (!f.endsWith(".json")) continue; try { const S = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); if (slug(S.name) === base) return S; } catch (e) {} }
  return null; }

// where a finding is, in blocks: [[from, to], ...] read from its own words ("block 38", "blocks 435, 606", "x 11437", "at 7.0 s"), or
// null for one about the whole level ("LOW zoom: 2", "52 hazards ... (first at block 43)"). blockAt(s): the route's block then
function placesOf(text, blockAt) {
  const N = "(\\d+(?:\\.\\d+)?)", t = String(text), out = [];
  if (/first at|^error/.test(t)) return null;
  for (const m of t.matchAll(new RegExp(`\\bblocks? ${N}(?:-${N})?((?:, ${N}(?![\\d.]*x))*)`, "g"))) { out.push([+m[1], +(m[2] || m[1])]); for (const q of (m[3] || "").match(/[\d.]+/g) || []) out.push([+q, +q]); }
  if (!out.length) for (const m of t.matchAll(new RegExp(`\\bx ${N}`, "g"))) out.push([m[1] / 30, m[1] / 30]);
  if (!out.length) { const m = t.match(new RegExp(`\\b(?:at|from) ${N}(?:-${N})? s\\b`)) || t.match(new RegExp(`${N}-${N} s\\b(?! (?:after|before))`)) || t.match(new RegExp(`^(?:[A-Z]+:? )?${N}() s\\b`));
    if (m) out.push([blockAt(+m[1]), blockAt(+(m[2] || m[1]))]); }
  return out.length ? out : null;
}
// a rule's findings on the stretch; the ones about the whole level apart, as { whole: text }
const cut = (rules, ranges, blockAt) => { const o = {};
  for (const [name, items] of Object.entries(rules)) o[name] = items.map(q => { const p = placesOf(q, blockAt); return !p ? { whole: q } : p.some(([a, b]) => ranges.some(([c, d]) => a <= d && b >= c)) ? q : null; }).filter(Boolean);
  return o; };

// every rule of a level as a unit { name, fn }; run(k) runs one, in any order
function collect(file, opts) {
  ONE.on = true;   // every check reads the same level and world (tools/io.js)
  const L = readGdlvl(file), units = [];
  const at = opts.ranges ? ONE.inTick : undefined;   // a rule on a stretch: the route's ticks it is about
  let out = null;   // where the rule running now writes
  const add = (rule, items) => { out[rule] = items; };
  const once = f => { let v, done = false; return () => { if (!done) { v = f(); done = true; } return v; }; };
  const rule = (name, fn, notFast) => { if (!(notFast && opts.fast)) units.push({ name, fn }); };
  // the route rules' state, each part built when a rule first asks for it
  const svp = once(() => { try { return require("./sceneview.js").prepare(file); } catch (e) { return null; } });
  const best = once(() => require("./solutions.js").clearing(L, file)), solution = () => { const b = best(); return b && b.ok ? b : null; };
  const world = once(() => { const w = GD.makeWorld(L.level.objects, L.level.header); require("./solutions.js").warmWindows(w, L.levelStr); return w; });
  const flow = once(() => F.measure(L.level, solution().events));
  const R = { get sol() { return solution(); }, get w() { return world(); }, get r() { return { ok: true, events: solution().events }; },
    get presses() { return solution().events.filter(e => e.type === "press").map(e => ({ tick: e.tick })); }, get auto() { return !solution().events.some(e => e.type === "press"); }, get m() { return flow(); } };
  // the stretch (opts.ranges, blocks): two blocks more on each side are looked at, so a spot on its edge is found too; its ticks
  // are the ones where the route stands in it (in the world: turned gameplay comes back over the same blocks)
  const path = once(() => best() && best().events ? GD.run(world(), best().events.filter(e => typeof e === "object")).path : (svp() || { path: [] }).path);
  ONE.stretch = !opts.ranges ? null : { ranges: opts.ranges.map(([a, b]) => [(a - 2) * 30, (b + 2) * 30]),
    blockAt: s => { const p = path(), q = p[Math.max(0, Math.min(p.length - 1, Math.round(s * 240)))]; return q ? GD.worldXY(q)[0] / 30 : 0; },
    get ticks() { const p = path(), v = new Uint8Array(Math.max(1, p.length));
      p.forEach((s, t) => { if (this.ranges.some(([a, b]) => { const x = GD.worldXY(s)[0]; return x >= a && x <= b; })) v[t] = 1; });
      Object.defineProperty(this, "ticks", { value: v }); return v; } };
  const route = (name, fn, notFast) => rule(name, () => { if (solution()) fn(R); }, notFast);

  rule("static", () => { for (const g of S.staticRules(L.level)) add(g.name, g.status === "PASS" ? [] : (g.note ? g.note.split("; ") : [g.value])); });
  rule("attempt counter", () => { const Z = deco.ATTEMPT_ZONE, att = [];
    for (const o of L.level.objects.filter(o => o.id === 914)) {
      const t = Buffer.from(String((o.props || {})[31] || ""), "base64").toString(), half = deco.textHalfWidth(t, +((o.props || {})[32] || 1));
      if (o.x - half < Z.x1 && o.x + half > Z.x0 && o.y > Z.y0 - 20 && o.y < Z.y1 + 20) att.push(`"${t}" at block ${((o.x - 15) / 30).toFixed(0)}`);
    }
    add("attempt counter", att); });
  // one world from top to bottom (Evgeni 2026-11-30, deco chunk: "a cut in the middle ... half old half new looks ugly"): GD's
  // ground beside designed structures, a background layer's hard edge mid-view, the background stopping in view (tools/bgseam.js)
  rule("background", () => add("background", require("./bgseam.js").lines(require("./bgseam.js").checkLevel(file))));
  // what the player sees (DESIGN_RULES.md, 2026-11-30): black / empty / still endings, loose or short text, effects before their
  // beat, the HUD off screen or drifting, a hidden player's death with nothing shown. Each runs the level as the viewer draws it
  // (tools/sceneview.js: the saved route, the viewer's, the planned presses, else a ghost)
  for (const [name, tool] of [["ending", "endscene"], ["end fall", "endfall"], ["empty views", "emptyview"], ["text", "loosetext"], ["beat early", "beatearly"], ["music first", "musicfirst"], ["hud", "hudcheck"], ["death", "deathvis"], ["sign clear", "signclear"], ["word clash", "wordclash"], ["sign during play", "signplay"], ["spike top", "spiketop"], ["checkpoint visible", "markvis"], ["island motion", "islandmotion"], ["grow pulse", "growpulse"]])
    rule(name, () => { const r = require("./" + tool + ".js").check(file); add(name, r.skipped ? [] : r.issues); });
  // 3D blocks, 3D hazards (Evgeni 2026-12-03: "if 3d structures we need to make sure spike and hazards also bit of 3d")
  rule("hazard 3d", () => { const r = require("./hazard3d.js").check(require("./io.js").readGdlvl(file).level);
    add("hazard 3d", r.flat.length ? [`FLAT ${r.flat.length} of ${r.near3d} hazards next to 3D structures have no depth (first at block ${(r.flat[0].x / 30).toFixed(1)})`] : []); });
  // fake hazards beside real ones, dark hazards (Evgeni 2026-12-03: "those non hazards should have weaker features than the
  // hazards themelves"; "the spikes are still much weaker than the structures")
  rule("hazard decoy", () => { const r = require("./hazdecoy.js").check(require("./io.js").readGdlvl(file).level);
    add("hazard decoy", [].concat(r.decoy.length ? [`DECOY ${r.decoy.length} bright pointed deco beside hazards (first at block ${(r.decoy[0].x / 30).toFixed(1)})`] : [], r.weak.length ? [`WEAK ${r.weak.length} of ${r.dressed} dressed spikes with nothing bright`] : [])); });
  // hazards that blend in, background that looks like hazards (Evgeni 2026-12-11 on Hellgate 1:30 v11: "its hard to tell from
  // background to the actual hazards")
  rule("hazard contrast", () => { const r = require("./hazcontrast.js").check(require("./io.js").readGdlvl(file).level);
    add("hazard contrast", [].concat(r.blend.length ? [`BLEND ${r.blend.length} hazards in their block's colour (first at block ${(r.blend[0].x / 30).toFixed(1)})`] : [], r.lookalike.length ? [`LOOKALIKE ${r.lookalike.length} screens of big background deco in the hazards' body colour (first at block ${(r.lookalike[0].x / 30).toFixed(0)})`] : [], r.hot.length ? [`HOT ${r.hot.length} big white-hot glows away from any hazard`] : [])); });
  // is the play told from the picture behind it (Evgeni 2026-12-23 on Canvas Run: "it's hard to tell where the gameplay is, whether the red is
  // the gameplay or the blue"; "big things that look like orbs in the background ... but they are not")
  rule("read the play", () => { const R = require("./readplay.js"), r = R.check(file), by = k => r.spots.filter(q => q.kind === k), one = (k, t) => by(k).length ? [`${k} ${by(k).length} ${t} (first ${R.say(by(k)[0]).replace(/^\S+ /, "")})`] : [];
    add("read the play", [].concat(one("LOOKALIKE", "stretches with the background in a structure's colour"), one("BUSY", "stretches with the background made of shapes"), one("ORBLIKE", "round things behind the play of an orb's size"))); });
  // edges that are not there (Evgeni 2026-12-03, decobook th-p5 / th-p11: "those cutting lines are a bit annoying")
  rule("edge glow", () => { const r = require("./edgeglow.js").check(require("./io.js").readGdlvl(file).level);
    add("edge glow", r.ground.length ? [`GROUND ${r.ground.length} edge halos along the ground under structures (first at block ${(r.ground[0].x / 30).toFixed(1)})`] : []); });
  // each section's way in framed (Evgeni 2026-11-30: "the screen should center around the entrance portal"): the portal off
  // the view's edge, the section's first 2 s inside the view and round its middle (tools/portalframe.js)
  // and sections entered but not played as built (Evgeni 2026-11-30 on HouseAdventure's ball: "if i reverse bit early maybe
  // gameplay jumps out" -- "can we identify such sections where we enter portal but we dont play the full gameplay"): the inputs
  // round each portal moved / dropped / an extra tap, then the route, nothing or a hold (tools/portalskip.js). Both on the route
  // sceneview finds (saved, the viewer's, the planned presses)
  rule("portal pass", () => { const ev = svp() && svp().route && svp().route.events; add("portal pass", ev && ev.length ? require("./portalpass.js").passOf(L.level.objects, L.level.header, ev, { at }).map(q => `${q.name} at block ${q.block} (${q.t} s, ${q.mode}): ${q.how} gets past it`) : []); });
  rule("portal skip", () => { const ev = svp() && svp().route && svp().route.events; add("portal skip", ev && ev.length && !GD.run(GD.makeWorld(L.level.objects, L.level.header), ev.filter(e => typeof e === "object")).dead ? require("./portalskip.js").skipsOf(GD, GD.makeWorld(L.level.objects, L.level.header), ev, { at }).map(q => `${q.kind} ${q.mode} from ${q.t} s (block ${q.block}): ${q.how}${q.kind === "OFFPATH" ? `, ${q.off} s off the route` : ", reaches the section's end"}`) : []); });
  // the gameplay we generated in GD's view top to bottom, centred, in every mode (Evgeni 2026-11-30; tools/gdframe.js)
  // every jump mark points into a block from the same distance (Evgeni 2026-11-30, Hellgate: "they should always point to a block")
  rule("indicator target", () => { const D = require("./decorate.js"); add("indicator target", D.targetIssues(L.level.objects, GD.makeWorld(L.level.objects, L.level.header)).map(q => `mark at block ${(q.x / 30 - 0.5).toFixed(1)}, row ${(q.y / 30).toFixed(1)}: ${q.why} (make.js --look places them again)`)); });
  rule("indicator spike", () => { const D = require("./decorate.js"), W = GD.makeWorld(L.level.objects, L.level.header); add("indicator spike", D.indicatorIssues(L.level.objects, W).map(q => `mark at block ${(q.x / 30 - 0.5).toFixed(1)} on or next to a hazard (Evgeni 2026-11-30: "an indicator directly into a spike")`)); });
  // spike glow as a thin halo, not a wider spike (2026-12-14, RainbowRoad v19: "doesnt look real glow just extended spike"): tools/spikehalo.js
  rule("spike halo", () => add("spike halo", require("./spikehalo.js").check(L.level.objects).map(q => `${q.kind} block ${(q.x / 30 - 0.5).toFixed(1)}, row ${(q.y / 30 - 0.5).toFixed(1)}: ${q.why}`)));
  // a hazard's drawing never moves off its hitbox (2026-12-14, RainbowRoad v19: "rotating saws or something on the screen during flying - bug"): tools/hazart.js
  rule("hazard art moves", () => add("hazard art moves", require("./hazart.js").check(L.level.objects).map(q => `MOVES block ${q.block}: group ${q.group} by (${q.dx}, ${q.dy}), ${q.pieces} piece(s) of ${q.hazards} hazard(s)`)));
  rule("indicator pair", () => { const D = require("./decorate.js"); add("indicator pair", D.adjacentIssues(L.level.objects).map(q => `two marks ${q.dx} units apart at block ${(q.x / 30 - 0.5).toFixed(1)} (Evgeni 2026-11-30: "two adjustent indicators"; make.js --look places them again)`)); });
  // the last click of a ball / spider / ufo / robot / cube stretch is as timed as the rest: the merge is no free timing (Evgeni 2026-11-30)
  rule("last click", () => add("last click", require("./lastclick.js").check(file).issues));
  // every click as timed as its tier (Evgeni 2026-12-02 on GDLM 101: "click too free", "fake timing as it jumps so late"): one
  // line per mode with the free inputs' times (tools/freeclick.js)
  rule("free clicks", () => { const r = require("./freeclick.js").check(file), by = {}; for (const q of r.items.filter(q => q.free)) (by[q.mode] = by[q.mode] || []).push(q);
    add("free clicks", Object.entries(by).filter(([m, qs]) => qs.length >= 2).map(([m, qs]) => `FREE: ${qs.length} of ${r.items.filter(q => q.mode === m).length} ${m} inputs wider than ${require("./freeclick.js").FREE_X}x their tier window (at ${qs.slice(0, 6).map(q => q.t).join(", ")}${qs.length > 6 ? " ..." : ""} s) (Evgeni 2026-12-02: "click too free")`)); });
  // a level never outlasts its song (Evgeni 2026-12-02: "if some song ends, and restarts its really bad"; tools/songend.js)
  rule("song end", () => add("song end", require("./songend.js").check(file).issues.filter(q => q.startsWith("OVER"))));
  // no naked floor or roof: the play never rests on the band's own edge, a flying player never pinned to a surface (Evgeni 2026-12-02: "just always structure"; tools/nakedsurf.js, g061)
  rule("naked floor", () => add("naked floor", require("./nakedsurf.js").check(file).issues));
  rule("click density", () => add("click density", require("./clickdensity.js").check(file).issues));
  rule("on the music", () => { const r = require("./beatmarks.js").check(file); if (!r.skipped) add("on the music", r.issues); });
  // awkward moments, found by playing the route badly; the slow kinds (spike, unseen) are in tools/gaps.js (Evgeni 2026-12-23, GAPS.md)
  rule("awkward", () => { try { const A = require("./awkward.js"), W = A.open(file, { at }); add("awkward", A.find(W, { only: ["trap", "double", "fast", "hole", "ignore", "useless", "short", "wait", "rush", "bare", "out", "pit", "lost"] }).map(r => `${r.kind} at ${r.t} s (block ${r.block}): ${r.text}`)); } catch (e) { if (!/no route/.test(e.message)) throw e; } });
  // play changes and moves as real levels do: inside the sections too, short sweeps, dashes with room to let go (Evgeni 2026-12-23; tools/flowcheck.js)
  rule("play flow", () => add("play flow", require("./flowcheck.js").check(file).issues));
  // alive to look at, as popular levels are: structures and hazards that do something, zoom that breathes, the player answered (Evgeni 2026-12-23: "nothing moves"; tools/alive.js)
  rule("alive", () => add("alive", require("./alive.js").check(file).issues));
  // 2026-12-02, Evgeni's GDLM 101 marks: hazards strewn off the path with no pattern, presses on their window's late edge, a
  // saw in a slope, a portal with a block over its box (tools/hazpattern.js, latepress.js, sawblock.js, gateseal.js)
  rule("portal in block", () => add("portal in block", require("./playtop.js").inBlock(L.level).map(q => `portal ${q.id} at block ${q.block} row ${q.row}: a block ${q.depth} units into its box (Evgeni 2026-12-02: "portal hidden with half block")`)));
  rule("hazard pattern", () => add("hazard pattern", require("./hazpattern.js").check(file).map(q => `SCATTER: ${q.side} run at block ${q.block} row ${q.row}: ${q.cells} (Evgeni 2026-12-02: "we want some patterns instead of randomness")`)));
  rule("late press", () => add("late press", require("./latepress.js").check(file).map(q => `LATE: press at ${q.t} s, ${Math.round(q.at * 100)}% into its window (Evgeni 2026-12-02: "solver clicking way too late")`)));
  rule("unseen floors", () => { const ev = svp() && svp().route && svp().route.events; add("unseen floors", ev && ev.length ? (A => A.check(require("../lib/scene.js").prepare(GD.serializeLevel(L.level), ev)).map(q => (q.kind === "MISSING" ? "FAIL " : "") + A.say(q)))(require("./airfloor.js")) : []); });
  rule("invisible hazards", () => { const ev = svp() && svp().route && svp().route.events; add("invisible hazards", ev && ev.length ? (A => A.check(require("../lib/scene.js").prepare(GD.serializeLevel(L.level), ev)).map(q => (q.fly ? "FAIL " : "") + A.say(q)))(require("./airhaz.js")) : []); });
  rule("no room", () => add("no room", require("./edgecentre.js").checkNoRoom(file).map(q => `NO ROOM: ${q.mode} ${q.type} at ${(q.tick / 240).toFixed(2)} s may move ${q.lo}..+${q.hi} ticks before the next 0.8 s kill (tools/edgecentre.js --soon)`)));
  // after a checkpoint respawn GD's camera settles ~1.5 s: nothing to hit or press before then (Evgeni 2026-12-01: "i respawn into a spike")
  rule("ship edge", () => add("ship edge", require("./shipedge.js").check(file).issues));
  rule("portal taken", () => { const io = require("./io.js"), PT = require("./portaltaken.js"), fs2 = require("fs"), R = io.readGdlvl(file), pf = file.replace(/\.gdlvl$/, ".planned.json"), ev = fs2.existsSync(pf) ? JSON.parse(fs2.readFileSync(pf, "utf8")).events : (R.level.solution || {}).events; if (ev) add("portal taken", PT.check(R.level, ev, io.GD).missed.map(m => `MISSED ${m.name} at x ${m.x} (${m.t} s)`)); });
  rule("respawn run-in", () => add("respawn run-in", require("./respawnrun.js").check(file).issues));
  rule("robot free", () => add("robot free", require("./robotfree.js").check(file).issues));
  // a side way off the route that kills only later: block falls off the map where they start (Evgeni 2026-11-30)
  rule("dead end", () => add("dead end", require("./deadend.js").check(file, { at }).issues));
  // a drop off a ledge over a short gap that reads like a jump (Evgeni 2026-11-30, tower floor 2): tools/dropread.js
  rule("confusing drop", () => add("confusing drop", require("./dropread.js").check(file).issues));
  // sections balanced in difficulty (Evgeni 2026-11-30: "cant be like stereo madness and deadlocked diff"): tools/secbalance.js
  rule("section balance", () => { add("section balance", require("./secbalance.js").check(file).issues); }, NOT_FAST);
  rule("framing", () => add("framing", require("./gdframe.js").check(file).issues.map(q => q.what)));
  rule("portal frame", () => add("portal frame", svp() && svp().route && svp().route.events && svp().route.events.length ? require("./portalframe.js").framesOf(svp()).map(q => `${q.kind} ${q.mode} at ${q.t} s (block ${q.block}): ${q.what}${q.teleport ? " (after a teleport)" : ""}`) : []));
  // GDLM 95 v3 (Evgeni 2026-11-30): "lets mark where the ghost is coming from, so we can aim properly" -- a threat in the air
  // that comes in from off screen shows a mark at the edge first (tools/entrymark.js); "the family is on air when we jump" --
  // no creature / set piece locked to the player's height (tools/grounded.js check)
  rule("entry marks", () => add("entry marks", require("./entrymark.js").check(file).issues));
  rule("grounded", () => add("grounded", require("./grounded.js").check(L.level).map(q => `x ${Math.round(q.x)}: group ${q.group} (${q.objects} objects) follows the player's y x${q.mod} for ${q.secs} s: grounded.js runner / glide`)));
  // visible machinery: teleports, aims, portals left on screen while the player is hidden (tools/machinery.js)
  rule("machinery", () => add("machinery", Object.entries(require("./machinery.js").check(L.level)).map(([k, v]) => `${v} x ${k}`)));
  // "the moon is a bit glitchy with the deco, sometimes its hidden sometimes it hides" (GDLM 95 v3): a moving background
  // piece on the same z layer as static deco it passes over (tools/depthflip.js)
  rule("depth flip", () => add("depth flip", require("./depthflip.js").check(file).issues));
  // a prop that comes in and then sits idle (Evgeni 2026-11-30 on GDLM 93: "the tetris pops up too early and pieces fall only
  // after a while"): a panel slid into view with nothing happening in it for 2.5 s+ (tools/idleprop.js)
  // Evgeni 2026-11-30 on HouseAdventure: "if i hold before the level starts im somewhere else" (tools/holdstart.js)
  // "in the first floor already the camera went janky" (TowerOfSkill v8 in GD, 2026-11-30): zoom punches that slide the HUD,
  // 3+ camera moves in 2 s (tools/camjank.js)
  rule("camera", () => add("camera", require("./camjank.js").check(file).issues));
  rule("band roof", () => add("band roof", require("./bandroof.js").check(file).issues.map(q => `${q.sev} ${q.what}`)));
  // "there is still a music glitch in the trasition to the ball. there are no lives ... not sure why we change the music"
  // (HouseAdventure, 2026-11-30): a Song trigger mid-level with no lives to need it (tools/songjump.js)
  rule("song jump", () => add("song jump", require("./songjump.js").check(file).issues.map(q => `${q.sev} ${q.what}`)));
  rule("hold start", () => add("hold start", require("./holdstart.js").check(file).issues.map(q => `${q.sev} ${q.what}`)));
  rule("bare hazards", () => add("bare hazards", require("./barehaz.js").check(L.level.objects, L.level.header).bare.map(q => `block ${(q.x / 30).toFixed(1)}, row ${Math.floor(q.y / 30)}: a plain id ${q.id} with no design on it`)));
  rule("off grid", () => add("off grid", require("./offgrid.js").offgrid(L.level).slice(0, 12).map(e => `block ${e.id} at ${e.x},${e.y}: off the grid by ${e.dx},${e.dy} -- its design is drawn on the grid; move the spike / saw instead (sectiongen tuneWindows)`)));
  rule("bare blocks", () => add("bare blocks", (B => B.runs.map(q => `blocks ${q.from}-${q.to}, rows ${q.rows[0]}..${q.rows[1]}: ${q.count} blocks with GD's plain grid look`).concat(B.plain.map(([x, y]) => `block ${x}, row ${y}: PLAIN, a block added with no colour or deco (a fixer's "plaster")`)).concat((B.grid || []).map(g => `blocks ${g.from}-${g.to}, row ${g.row}: GRID, ${g.count} blocks dressed one block at a time (a seam every block reads as GD's plain blocks)`)))(require("./bareblocks.js").bare(L.level, { file }))));
  // "keep the spikes on the lower layers so we see ony the outside" (Evgeni 2026-11-30, Thumper jumper): a spike on a structure sits behind its body (tools/hazlayer.js)
  rule("hazard layer", () => add("hazard layer", require("./hazlayer.js").check(L.level).map(q => `block ${q.block}: a spike on a structure drawn over its body`)));
  // 12-15 Rainbow Road v5 in GD, "they're all white": spike rims on z 2 (no GD layer) drew over the bodies on B1 (tools/zlayer.js)
  rule("z layer", () => add("z layer", require("./zlayer.js").check(L.level).map(q => `${q.n} object(s) on z ${q.z}, not a GD layer: GD draws them out of the viewer's order`)));
  // "corridor in jumper still is like hole in the ground" (Evgeni 2026-11-30): a near-black ridge right over the floor's lit line (tools/floorpit.js)
  // block dressing that reads as none (Evgeni 2026-12-01, ThumperJumper v3: "many blocks with no deco"): tools/blockpattern.js
  rule("block pattern", () => { const BP = require("./blockpattern.js"), r = BP.weak(file);
    add("block pattern", r.weak.map(w => `blocks ${w.b0}-${w.b1} (${w.t} s): the blocks' pattern spreads only ${w.median} L* -- reads undressed: a stronger texture (tiles / inlay) or more contrast`));
    // two looks glued together inside one structure with no pillar / trim over the cut (Evgeni 2026-12-01: "Pillar or trim")
    // GD's own black block left on top of a dressed cell (deco ordered under it, or none): "those black wierd bricks" (Thumper v3.3)
    add("dark slot", BP.slots(file, { pre: r }).map(e => `x ${e.x} y ${e.y} (${e.t} s): GD's black block shows over ${e.bare}% of the cell -- deco ordered under the block (T1 order 0) or missing`));
    const z = BP.seams(file, { pre: r }); add("raw seam", z.cols.length >= 3 ? z.raw.slice(0, 12).map(e => `x ${e.x} y ${e.y} (${e.t} s): two materials meet (dE ${e.dE}) with no joint -- a pillar / trim (structdeco seam pillar) or change at a gap`) : []); });
  // grey ash / pale bone only in calm parts (the level's spec.sectionLook; tools/sectionlook.js offPalette)
  rule("off palette", () => { const S = specOfLevel(file); add("off palette", S && S.sectionLook ? require("./sectionlook.js").offPalette(S.sectionLook.sections, S.sectionLook.theme || "hellgate") : []); });
  rule("floor pit", () => add("floor pit", require("./floorpit.js").spots(L.level).map(q => `blocks ${q.block}-${Math.round(q.x1 / 30)}: a near-black ridge over the lit floor reads as a hole`)));
  // "the portal is behind the blocks or the deco" (Evgeni 2026-12-01, ThroughHell v5.11): play objects draw over everything (tools/playtop.js)
  // "sometimes the thing of the next thing appears a bit too early ... I'm playing on my phone" (Evgeni 2026-12-27, Singularity Race): a 20:9 phone shows 71 more at each side (tools/phoneview.js)
  rule("phone view", () => { const PV = require("./phoneview.js"), P = svp(); add("phone view", P ? PV.check(P).sort((a, b) => (b.kind === "SHORT") - (a.kind === "SHORT") || b.area - a.area).slice(0, 12).map(PV.say) : []); });
  rule("deco over player", () => { const ev = svp() && svp().route && svp().route.events; add("deco over player", ev && ev.length ? require("./overplayer.js").check(L.level, ev).map(q => `OVER block ${Math.round(q.x / 30)}: id ${q.id} ch ${q.ch}, ${q.secs} s`) : []); });
  rule("play on top", () => add("play on top", require("./playtop.js").check(L.level).map(q => `block ${q.block}: id ${q.id} under id ${q.by}`)));
  rule("machinery shows", () => add("machinery shows", require("./playtop.js").throughCover(L.level).map(q => `block ${q.block}: id ${q.id} drawn over the cover (id ${q.cover})`)));
  rule("idle prop", () => add("idle prop", require("./idleprop.js").idle(file).map(q => `${q.arrive} s: group ${q.group} (${q.objects} objects) waits ${q.idle} s for its first move`)));
  // "all coins should be shiny somehow so its clear" (Evgeni 2026-11-30): a coin a scene hides has a shiny drawn coin (tools/coinshine.js)
  rule("coins", () => add("coins", require("./coinshine.js").check(L.level).issues));
  // a coin is a choice you can see: in GD's view where its way leaves the main route, and not on the main route (tools/coinview.js)
  rule("coin view", () => add("coin view", require("./coinview.js").check(file).issues));
  rule("coin count", () => add("coin count", require("./coincount.js").check(file).issues));
  rule("clusters", () => add("clusters", require("./clusters.js").check(L.level.objects).map(s => `block ${(s.x / 30 - 0.5).toFixed(1)} ${s.kind}: ${s.note}`)));
  // every transition safe (Evgeni 2026-11-30: "doesnt die instantly after some portal if on the ground normally"): after each
  // mode / size / dual change a player who lets go and one who holds live 0.5 s; a gravity / speed portal on the ground, one who
  // lets go. Along the saved route, or each portal from its way in when there is none (tools/transitions.js)
  // Evgeni 2026-11-30 on HouseAdventure's ball: "stuck in the middle ... depends what i clicked in the portal": a press at a
  // portal may put the player somewhere else; that's fine only if one tap or release brings the route back (tools/portalpress.js)
  rule("portal press", () => { const R = require("./shiproom.js").routeOf(L, file); if (R) add("portal press", require("./portalpress.js").check(GD, L.level, R.events).filter(q => q.kind === "STUCK")
    .map(q => `${q.from}->${q.mode} at ${q.portal} s: ${q.input} from ${q.at} s leaves the play with no way back`)); });
  rule("transitions", () => add("transitions", require("./transitions.js").checkLevel(file, { at }).checks.filter(q => q.fail).map(q => `${q.t != null ? q.t + " s, " : ""}block ${q.x} ${q.change}: ${q.noinput.dies ? "no input" : "held"} dies`)));
  // the first attempt opens without a jump of the view (startfade.js), and a lives level gives a death a countdown (Evgeni on the
  // tower, 2026-11-30: "no slowdown when you die, you almost instantly reset, we wanted some small countdown")
  rule("start fade", () => { const SF = require("./startfade.js"), R0 = require("./shiproom.js").routeOf(L, file), w0 = GD.makeWorld(L.level.objects, L.level.header);
    add("start fade", SF.check(L.level, GD.run(w0, R0 ? R0.events : []).path)); });
  // a respawn shows the level as a normal run does (Evgeni 2026-12-05 on GDLM 105: the raw layout first, floor 2's deco gone)
  if (L.level.objects.some(q => q.id === 2902 && q.x < 150)) rule("respawn look", () => { add("respawn look", require("./respawnlook.js").check(file).issues); });
  // a wave entry or exit with a bare floor / roof (tools/wavearm.js would add D tiles: Evgeni on the tower v6, 2026-11-30: "i cant
  // slide with my wave into the swing, need d blocks in the entrance")
  rule("wave D", () => { const WA = require("./wavearm.js").arm({ objects: L.level.objects.slice(), header: L.level.header }); add("wave D", WA.per.filter(p => p.tiles).map(p => `block ${p.block}: wave ${p.exit ? "exit" : "entry"} with ${p.tiles} bare surface cell(s): node tools/wavearm.js <level>`)); });
  rule("load triggers", () => { add("load triggers", L.level.objects.filter(q => [899, 1007, 1913, 1916, 901, 2899, 1612, 1613, 1346].includes(q.id) && q.x >= 0 && q.x < 30 && q.props[62] !== "1")
    .slice(0, 20).map(q => `trigger ${q.id} at x ${q.x}: on the start line, may not fire at load in GD (dream lab v6); put load triggers at x < 0 (x -2)`)); });
  rule("respawn", () => add("respawn", L.level.objects.some(q => q.id === 3641) && !L.level.objects.some(q => q.id === 1935) ? ["a lives level whose respawn has no slow-motion countdown (tools/lives.js add without --respawn off)"] : []));
  // saws too tight for a flying player, a UFO with a whole hop more (Evgeni 2026-11-29 on Hellgate's ship, 2026-11-30 on the
  // tower's UFO: "that saw in the ufo its too hard"): tools/shiproom.js on the route it finds (saved, beside the level, planned)
  rule("saw room", () => { const q = require("./shiproom.js").check(file, opts.tier || "normal"); add("saw room", q ? q.bad.map(b => `block ${b.x} (${b.t} s, ${b.mode}): ${b.room} units of room past the saw, want ${b.rule}+`) : []); });
  // saws inside a structure (Evgeni 2026-11-30: "just put on top of the block if possible, or scale it"): tools/sawblock.js
  rule("saw in block", () => add("saw in block", require("./sawblock.js").check(L.level).map(q => `block ${(q.x / 30).toFixed(1)}, row ${(q.y / 30).toFixed(1)}: a saw ${q.depth} units inside a block`)));
  // saws merged into a spike or another saw (Evgeni 2026-12-02: "no merged saws into other saws or spikes"): tools/hazoverlap.js
  rule("hazard overlap", () => add("hazard overlap", require("./hazoverlap.js").check(L.level).map(q => `block ${(q.x / 30).toFixed(1)}, row ${(q.y / 30).toFixed(1)}: a saw ${q.depth} units into a ${q.with}`)));
  // (portals need no route: run on every level)
  // Evgeni 2026-11-30 on ThroughHell v5.3: "the big stretched portals are ugly": a portal scaled past 1.3 (keys 32 / 128 / 129)
  rule("stretched portal", () => { const PK = new Set(["mode", "gravity", "speed", "size", "dual", "mirror"]);
    add("stretched portal", L.level.objects.filter(o => PK.has((GD.objInfo(o.id) || {}).kind)).filter(o => { const p = o.props || {}, s = +(p[32] || 1);
      return Math.max(s * +(p[128] || 1), s * +(p[129] || 1)) > 1.3; }).map(o => { const p = o.props || {}; return `block ${(o.x / 30).toFixed(1)}: ${(GD.objInfo(o.id) || {}).name} scaled x${(+(p[32] || 1) * Math.max(+(p[128] || 1), +(p[129] || 1))).toFixed(2)}: one plain portal on the route's row`; }));
    // and static (Evgeni 2026-11-30: "those moving ones are soso, especially if you pass through the same place exactly"): a
    // portal in a group a move trigger (901) moves or locks to the player
    // -- except in a flying mode's big open space ("its fine to do something in big open space"): not flagged when nothing solid
    // is within 3 rows above and below it
    const moved = new Set(L.level.objects.filter(o => o.id === 901).map(o => String((o.props || {})[51])).filter(Boolean));
    const solids = L.level.objects.filter(o => /^(solid|slope)$/.test((GD.objInfo(o.id) || {}).kind || ""));
    const openAt = o => !solids.some(q => Math.abs(q.x - o.x) < 45 && Math.abs(q.y - o.y) < 105);
    add("moving portal", L.level.objects.filter(o => PK.has((GD.objInfo(o.id) || {}).kind) && [].concat(o.groups || [], o.props && o.props[57] ? String(o.props[57]).split(".") : []).some(g => moved.has(String(g))) && !openAt(o))
      .map(o => `block ${(o.x / 30).toFixed(1)}: ${(GD.objInfo(o.id) || {}).name} moves (a follower): use a static portal on the route's row`)); });
  // 2 blocks of flat ground before a portal entered on the ground (Evgeni 2026-11-30)
  rule("portal flat", () => add("portal flat", require("./portalflat.js").check(file).issues));
  // the wave sliding into its exit, run in the sim (Evgeni on TowerOfSkill v7: "i die when i try to slide with my wave into the
  // swing"; the D tiles were there by the count above but on the wrong rows): on the saved route, else the planned one beside it
  rule("wave slide", () => { let ev = (solution() || {}).events; const pf = file.replace(/\.gdlvl$/, ".planned.json");
    if (!ev && fs.existsSync(pf)) { const pj = JSON.parse(fs.readFileSync(pf, "utf8")); ev = pj.events || (Array.isArray(pj) ? pj : null); }
    if (ev) add("wave slide", require("./wavearm.js").slides(GD, GD.makeWorld(L.level.objects, L.level.header), ev).map(b => `block ${b.block}: a wave sliding into the ${b.to} portal dies (${b.how.join(", ")}): D tiles on that surface through the portal (tools/wavearm.js)`)); });
  // every door the player goes into shines up (Evgeni 2026-11-30: "when we go inside a door, there should be ideally some animation
  // by that door"): tools/doorfx.js
  rule("door entry", () => add("door entry", require("./doorfx.js").check(file).issues));
  rule("tower framing", () => add("tower framing", require("./towercam.js").check(file).issues));
  // the view right after a teleport up a floor (Evgeni 2026-11-30 on TowerOfSkill v10: "the gameplay on the upper and upper towers
  // in the beggining is too hght on the screen"): GD's camera climbs after the player for ~2 s; tools/doorcam.js
  rule("door camera", () => add("door camera", require("./doorcam.js").check(file).issues));
  // a hazard floor half bare (Evgeni 2026-11-30, TowerOfSkill v10: "not the whole floor/roof is covered in hazard and i could skip
  // through the floor"): tools/spikebed.js, beds the route can land on
  rule("spike bed", () => { let path = null; const ev = require("./sceneview.js").routeOf(file, L).events; if (ev && ev.length) path = GD.run(GD.makeWorld(L.level.objects, L.level.header), ev).path;
    add("spike bed", require("./spikebed.js").check(L.level, { path }).holes.map(h => `${h.side} bed blocks ${h.run} (row ${h.row}): ${h.cells} bare cell(s) between its hazards to land on and hop along`)); });
  // a route that dies today hides every route rule after it, so it is a finding of its own
  rule("route", () => { const b = best(); add("route", b && !b.ok ? [`DIES at ${b.pct}% (block ${Math.round(b.x / 30)}${b.why ? ", " + b.why : ""}) on today's physics: the route rules did not run (node tools/routefix.js or a new solve)`] : []); });
  // -- the route rules: on the route that clears today (tools/solutions.js clearing) --
  // every orb and pad is used, and needed (Evgeni 2026-11-30 on GDLM 90: "we have an orb still in the level i dont need to take.
  // i want some orb used"): ORB = one the saved route never takes (tools/skips.js); SKIP = a press on an orb the route still
  // clears without (tools/skippress.js), so the orb asks for nothing
  route("orbs used", ({ sol, w }) => { const SK = require("./skips.js").skipsOf(L.level.objects, L.level.header, sol.events), runO = GD.run(w, sol.events).path;
    const orbIdx = new Set(w.items.filter(b => b.kind === "orb").map(b => b.i));
    const spots = SK.missedOrbs.filter(b => !b.far && !b.moves).map(b => `ORB block ${b.block}: a ${b.name || "orb / pad"} the route never takes`);
    for (const q of require("./skippress.js").skips(L.levelStr, sol.events).list) if (q.kind === "SKIP") {
      const k = q.tick, was = new Set((runO[k - 1] || {}).used || []), onOrb = [k, k + 1, k + 2].some(j => runO[j] && (runO[j].used || []).some(i => orbIdx.has(i) && !was.has(i)));   // newly taken (used is kept along the run)
      if (onOrb) spots.push(`SKIP ${q.t} s (x ${q.x}): the orb press can be left out and the level still clears`); }
    add("orbs used", spots); });
  // flying up at the top (Evgeni 2026-11-30 on Hellgate: "a lot of flying on the top, i dont want them to get stuck in some bad
  // generation"): each flying stretch's height inside its band (tools/tophug.js)
  // every jump has its mark (Evgeni 2026-11-30, ThroughHell 17%: "missing indicator before 2 spikes"): decorate.js missingMarks
  route("mark gap", ({ w }) => { const D = require("./decorate.js"); add("mark gap", D.markGaps(L.level.objects, w).map(q => `${q.up ? "floor" : "roof"} mark at block ${(q.x / 30 - 0.5).toFixed(1)} sits ${q.gap} from the face as drawn (want ${D.INDICATOR.lift}; Evgeni 2026-12-01: "distances are not fully consistent ... ground/roof"; make.js --look places them again)`)); });
  // a mark over a jump that changes nothing (2026-12-14, RainbowRoad v19: "two indicators in the start idk why just bug"): decorate.js unneededMarks
  route("indicator needed", ({ sol, w }) => { const D = require("./decorate.js"); add("indicator needed", D.unneededMarks(L.level.objects, GD, w, sol.events).map(q => `mark over the jump at block ${(q.x / 30 - 0.5).toFixed(1)} (${q.t} s): the run without that press lives and is back on the route in 1.2 s (make.js --look places the marks again)`)); });
  route("missing marks", ({ sol, w }) => { const D = require("./decorate.js"); add("missing marks", D.missingMarks(L.level.objects, GD.run(w, sol.events).path, { GD, w, events: sol.events }).map(q => `jump at block ${(q.x / 30 - 0.5).toFixed(1)} with no mark before it (make.js --look places them again)`)); });
  // ship / wave room by tier (Evgeni 2026-12-01: "the ship wave corridors still too hard ... if i just slide on the wall i die"):
  // the open rows over the player and the wall hazards near his flight, per stretch (tools/corridorroom.js; opts.tier, else harder)
  route("corridor room", ({ sol, w }) => { const CR = require("./corridorroom.js"); const cp = GD.run(w, sol.events).path; add("corridor room", CR.ofPath(cp, w, CR.tierOf(opts.tier || "harder")).filter(q => q.why).map(q => `${q.mode} ${q.t0}-${q.t1} s: ${q.why}`).concat(CR.edgeSpikes(L.level.objects, cp, GD).map(e => `EDGE: ship corridor spike on a cliff edge / by a slope at block ${e.block} (Evgeni 2026-12-01: "if you slide the slope you done instantly die")`))); });
  // the band's floor on the level's floor (Evgeni 2026-12-02 on GDLM 103: "bugs will ball and ground, it hits the spike"): a
  // ball / spider / flying band set a block over the ground spikes by its portal's height (tools/bandfloor.js HAZ / AIR)
  route("band floor", ({ sol, w }) => { add("band floor", require("./bandfloor.js").ofPath(GD.run(w, sol.events).path, w).spots.map(q => `${q.kind} ${q.mode} ${q.t} s, block ${q.block}: band ${q.floorY}-${q.ceilY}, ${q.kind === "HAZ" ? "a hazard under the band's invisible floor / over its roof touches the player" : "the player rolls on the band's floor with no block under it"} (typebuild bandPortalY)`)); });
  // the camera moving a flying / ball band (tools/bandcam.js; the band lab, 2026-12-04)
  route("band camera", ({ sol, w }) => { const BC = require("./bandcam.js"), br = BC.bandsOfPath(GD.run(w, sol.events).path, w);
    add("band camera", br.stretches.filter(q => q.why).map(q => `${q.mode} ${q.t0}-${q.t1} s: ${q.why}`)); });
  // deco locked to the player's height still following it through a mode change (tools/lockfall.js; HouseAdventure 2026-12-04)
  route("lock fall", ({ sol, w }) => { add("lock fall", require("./lockfall.js").lockFalls(L.level.objects, GD.run(w, sol.events).path, w.warps).map(q => q.why)); });
  route("top hug", ({ sol, w }) => { const TH = require("./tophug.js"), hr = TH.hugOfPath(GD.run(w, sol.events).path, w);
    add("top hug", hr.stretches.filter(q => q.why).map(q => `${q.mode} ${q.t0}-${q.t1} s: ${q.why}`).concat(hr.flyTop > TH.FLY_TOP_MAX ? [`${Math.round(hr.flyTop * 100)}% of the level's flying in the top quarter`] : [])); });
  // no ground (Evgeni 2026-12-14: "no playing on the ground ( i dont want those ground blocks anywhere please if possible ) alwys
  // our structures"; a rule for every level, g165): play on GD's ground, and GD's ground showing in a dressed level
  route("ground play", ({ sol }) => { const GP = require("./groundplay.js"), gr = GP.check(L.level, sol.events);
    add("ground play", gr.ground.map(q => `${q.mode} on GD's ground ${q.t0}-${q.t1} s`).concat(gr.bare ? ["GD's ground shows (structdeco floor off): our own structures only"] : [])); });
  // start height (Evgeni 2026-12-14: "can we just start somewhere else ( on height for example ) instread of teleporting or
  // blacking the screen"): no start ramp / teleport / black cover -- the spawn group puts the player on the first floor
  rule("start height", () => add("start height", require("./startcheck.js").check(L.level).issues));
  // shock wave (2026-12-21, the RGB dream's torn picture at 46.5 s): GD frames show 2905 tears platforms apart along its front,
  // at strength 0.3 and still at 0.1; only GD draws it, so no render of ours shows it (knowledge/shaders.md, tools/warpvariants.js)
  route("shock wave", ({ sol, w }) => { const run = GD.run(w, sol.events).path, end = GD.progressX(run[run.length - 1]);
    add("shock wave", L.level.objects.filter(q => (q.id === 2905 || q.id === 2907) && +(q.props[176] || 0) > 0 && q.x < end).map(q => `shock wave shader at x ${Math.round(q.x)}, strength ${q.props[176]}: tears the picture along its front`)); });
  rule("teleport target", () => add("teleport target", require("./tpcheck.js").issues(L.level.objects)));
  // reverse play (Evgeni 2026-11-30: "im missing some more reverse play though"; the mains spend 17% of their time upside
  // down, 15-36% from Dry Out on, knowledge/levels/variety.md "Mode share"): the share of the route upside down in a mode that
  // does not flip by a click (cube, ship, ufo, wave, robot), under 8% in a level of 30 s+ of play (tools/reverseplay.js)
  route("reverse play", ({ sol, w }) => { const RV = require("./reverseplay.js"), sh = RV.shareOf(GD.run(w, sol.events).path);
    add("reverse play", sh.secs >= 30 && sh.share < RV.MIN ? [`${Math.round(sh.share * 100)}% of the play upside down outside ball / spider / swing (want ${Math.round(RV.MIN * 100)}%+; the mains 17%)`] : []); });
  // reverse wave only on Extreme (Evgeni 2026-11-30: "reverse wave bit too hard, lets keep it only for extreme for now")
  route("short flip", ({ sol, w }) => { const RV = require("./reverseplay.js"); add("short flip", RV.shortFlips(GD.run(w, sol.events).path).map(q => `${q.mode} upside down only ${q.t0}-${q.t1} s: two gravity portals for under ${RV.SHORT_FLIP} s (Evgeni 2026-12-02: "no need to portal")`)); });
  route("reverse wave", ({ sol, w }) => { const RV = require("./reverseplay.js"); add("reverse wave", RV.reverseWave(GD.run(w, sol.events).path).map(q => `wave upside down ${q.t0}-${q.t1} s: Extreme levels only`)); });
  // reverse balance (Evgeni 2026-12-02: "every reverse gameplay is slightly harder than normal"): v2 (with REV_K) a second of the
  // reverse play against the rest; over 2x = a reverse section not built a tier easier (tools/reverseplay.js balance)
  route("reverse balance", ({ sol, w }) => { add("reverse balance", require("./reverseplay.js").balance(GD, w, sol.events).issues); }, NOT_FAST);
  // fall time (Evgeni 2026-11-30 on ThroughHell v5.2: "if i die in the reverse mode in the cube ... i just die to the top flying
  // a lot of time ... we need to die sooner if we fall. same as we would on the bottom"): each cube / robot press left out,
  // the time until the death; over 0.8 s (a fall into the sky) is flagged (tools/falltime.js)
  route("fall time", ({ sol, w }) => { const FT = require("./falltime.js");
    add("fall time", FT.fallsOf(GD, w, sol.events).filter(q => q.long).map(q => `${q.secs} s to die after a missed press at ${q.t} s (${q.mode}${q.up ? ", upside down" : ""}; want ${FT.LIM} s or less)`)); }, NOT_FAST);
  // transition length (Evgeni 2026-11-30: "many transitions still feel long"): the stretch with no input around each mode /
  // size / dual change on the route, over 1.4 s (the mains' human routes: 97% of their input gaps are under 1.37 s,
  // knowledge/genscore_ref.json); report.js "dead transition" uses the same number
  route("transition length", ({ sol, w }) => { const pth = GD.run(w, sol.events).path, ins = sol.events.map(e => e.tick).sort((a, b) => a - b), out = [];
    for (let k = 1; k < pth.length; k++) { const a = pth[k - 1], b = pth[k]; if (!a || !b || (a.mode === b.mode && !!a.mini === !!b.mini && !!a.dual === !!b.dual)) continue;
      const before = ins.filter(t => t <= k).pop(), after = ins.find(t => t > k); if (before == null || after == null) continue;
      const gap = (after - before) / 240; if (gap > 1.4) out.push(`${gap.toFixed(2)} s with no input around the ${a.mode} -> ${b.mode} change at ${(k / 240).toFixed(1)} s`); }
    add("transition length", out); });
  // blockers (Evgeni 2026-11-30: "people put a "blocker" to a jump, to avoid just somebody clicking too much. or holding ...
  // we are not doing almost any of those"): the share of press gaps where a spammed tap dies (tools/blockers.js); under 25%
  // with 8+ gaps is a level a spammer gets through (the generators add them by tier: typebuild BLOCK_SHARE)
  route("blockers", ({ sol, w, presses }) => { const B = require("./blockers.js").blockersOf(GD, w, sol.events, { at });
    add("blockers", B.gaps >= 8 && B.spam < 0.25 ? [`spam blocked in ${Math.round(B.spam * 100)}% of ${B.gaps} press gaps, held presses in ${Math.round(B.hold * 100)}% (want 25%+ against spam)`] : []); }, NOT_FAST);
  // release window (Evgeni 2026-11-30: "you click and have to release not to jump again ... from a blue orb close to the
  // ground its sometimes really really hard"): presses that must be let go within SHORT_MS (tools/releasewin.js) -- a known
  // difficulty spike: fine on purpose at hard+, a WARN so nobody gets one by accident on an easy level
  route("release window", ({ sol, w }) => { const RW = require("./releasewin.js");
    add("release window", RW.releaseOf(GD, w, sol.events, { at }).filter(r => !r.open && r.ms < RW.SHORT_MS).map(r => `a press at ${r.t} s (${r.mode}) must be let go within ${r.ms} ms or it jumps again (hard on purpose only)`)); }, NOT_FAST);
  // the start and the cube's density (Evgeni 2026-11-30 on ThroughHell v5: "the initial cube is way too dull in general ...
  // that entrance is too long too bad, straight decent gameplay from the start"): LATE START = the first press after 1.5 s or
  // fewer than 3 presses in the first 4 s; DULL CUBE = a cube stretch of 4 s+ under 1 press a second (official Normal ~1.5)
  route("start", ({ sol, w, presses }) => { const pt = sol.events.filter(e => e.type === "press").map(e => e.tick / 240), pth = GD.run(w, sol.events).path, out = [];
    if (pt.length && (pt[0] > 1.5 || pt.filter(t => t < 4).length < 3)) out.push(`late start: first press at ${pt[0].toFixed(1)} s, ${pt.filter(t => t < 4).length} press(es) in the first 4 s`);
    let k0 = null; const close = k => { if (k0 == null) return; const a = k0 / 240, b = k / 240, n = pt.filter(t => t >= a && t < b).length;
      if (b - a >= 4 && n / (b - a) < 1) out.push(`dull cube: ${a.toFixed(1)}-${b.toFixed(1)} s, ${n} presses (${(n / (b - a)).toFixed(1)} a second, want 1+)`);
      // the same jump again and again (v5's opening: a press every ~0.62 s, always back to one floor height): even gaps and 2 or
      // fewer heights in a 4 s+ cube stretch
      else if (b - a >= 4 && n >= 4) { const ts = pt.filter(t => t >= a && t < b), gs = ts.slice(1).map((t, i) => t - ts[i]), m = gs.reduce((x, y) => x + y, 0) / gs.length,
          cv = Math.sqrt(gs.reduce((x, g) => x + (g - m) * (g - m), 0) / gs.length) / m, rows = new Set(ts.map(t => Math.round((pth[Math.round(t * 240)] || {}).y / 30)));
        if (cv < 0.2 && rows.size <= 2) out.push(`dull cube: ${a.toFixed(1)}-${b.toFixed(1)} s, the same jump ${n} times (gaps ${m.toFixed(2)} s +-${Math.round(cv * 100)}%, from ${rows.size} height(s))`); }
      k0 = null; };
    for (let k = 0; k < pth.length; k += 6) { const c = pth[k].mode === "cube"; if (c && k0 == null) k0 = k; if (!c) close(k); }
    close(pth.length - 1);
    add("start", out); });
  // a spike stands on something (Evgeni 2026-11-30, ThroughHell at 74%: "a reversed spike" hanging in mid air): tools/spikebase.js
  rule("slope inline", () => add("slope inline", (require("./slopeinline.js").bare(L.level) || []).map(q => `block ${(q.x / 30).toFixed(1)}, row ${Math.floor(q.y / 30)}: a slope with no inlines where the flat edges have them`)));
  rule("outline joins", () => add("outline joins", ((r => r.outlined ? r.gaps : [])(require("./outline.js").check(L.level, GD))).map(g => `block ${(g.x / 30).toFixed(1)}, row ${(g.y / 30).toFixed(1)}: an outline line stops with nothing joining it (channel ${g.ch})`)));
  route("slope trap", ({ sol, presses }) => { add("slope trap", require("./slopetrap.js").slopeTraps(L.level, sol.events).map(q => `${q.t} s, block ${q.block} (${q.mode}): ${q.crest ? `a hazard at block ${q.at} right where the slope ends` : `only presses within ${q.span} ms get past`}`)); });
  rule("pattern edge", () => { add("pattern edge", (r => [].concat(r.outside ? [`OUTSIDE ${r.outside} of ${r.n} pattern pieces outside a block cell (first at block ${r.spots[0].block}, row ${r.spots[0].row})`] : [],
    r.over ? [`OVER ${r.over} pattern pieces drawn over the outline`] : [], r.n && r.coverage < 0.9 ? [`BARE only ${Math.round(r.coverage * 100)}% of block cells carry the pattern`] : []))(require("./patcheck.js").patCheck(L.level))); });
  rule("split move", () => add("split move", (r => (r.floor.length ? [`FLOOR ${r.floor.length} floor pieces moved by triggers (first at block ${r.floor[0]})`] : []).concat(r.split.length ? [`SPLIT ${r.split.length} block cells where part of the structure's drawing moves and part stays (first at blocks ${r.split.slice(0, 4).map(q => q[0]).join(", ")})`] : []))(require("./splitmove.js").splitMove(L.level))));
  rule("structure motion", () => add("structure motion", (r => [...(r.dull.length > r.windows * 0.25 ? [`DULL in ${r.dull.length} of ${r.windows} 3 s windows: ${r.dull.slice(0, 8).join(", ")} s`] : []), ...(r.static.length > r.windows * 0.25 ? [`STATIC (nothing on the structures moves) in ${r.static.length} of ${r.windows} 3 s windows: ${r.static.slice(0, 8).join(", ")} s`] : [])])(require("./structmotion.js").structMotion(L.level))));
  route("open gate", ({ sol }) => { add("open gate", require("./opengate.js").openGates(L.level, GD.run(GD.makeWorld(L.level.objects, L.level.header), sol.events).path).map(q => `${q.t} s, block ${q.block}: ${q.from} -> ${q.to} in open air (${Math.round(q.open * 100)}% of the way in has no roof + floor)`)); });
  rule("spike edge", () => add("spike edge", require("./spikeedge.js").over(L.level).map(q => `block ${(q.x / 30).toFixed(1)}, row ${Math.floor(q.y / 30)}: a spike over its structure's edge (fits at size ${q.need})`)));
  route("band ride", ({ sol }) => { add("band ride", ((rw, BR) => { const P = GD.run(rw, sol.events).path; return BR.rides(rw, P).filter(q => q.i1 - q.i0 > 24).map(q => `${q.mode} on ${q.e} ${(q.i0 / 240).toFixed(1)}-${(q.i1 / 240).toFixed(1)} s`); })(GD.makeWorld(L.level.objects, L.level.header), require("./bandride.js"))); });
  route("play notes", ({ sol }) => { add("play notes", ((rw, PN) => PN.ofLevel(GD, rw, sol.events).map(q => `${q.t} s, block ${q.block}: ${q.kind.toLowerCase()}, ${q.text}`))(GD.makeWorld(L.level.objects, L.level.header), require("./playnotes.js"))); });
  rule("portal stack", () => add("portal stack", require("./portalstack.js").ofLevel(L.level.objects).map(q => `x ${Math.round(q.a.x)} (block ${Math.floor(q.a.x / 30)}): portals ${q.a.id} and ${q.b.id} drawn on top of each other, ${q.gap} units apart`)));
  route("corner pinch", ({ sol }) => { add("corner pinch", ((rw, CP) => CP.ofLevel(GD, rw, GD.run(rw, sol.events).path))(GD.makeWorld(L.level.objects, L.level.header), require("./cornerpinch.js")).map(q => `block ${q.c}, row ${q.r}: two ${q.side} pieces touch only by a corner`)); });
  route("spike before a step", ({ sol }) => { add("spike before a step", ((rw, SS) => SS.ofLevel(GD, rw, GD.run(rw, sol.events).path))(GD.makeWorld(L.level.objects, L.level.header), require("./stepspike.js")).map(q => `block ${q.c}, row ${q.r}: ${q.gap} clear, then a step of ${q.step}; put the spike at the step's foot`)); });
  route("notches", ({ sol }) => { add("notches", ((rw, RP) => RP.ofLevel(GD, rw, GD.run(rw, sol.events).path))(GD.makeWorld(L.level.objects, L.level.header), require("./roofpocket.js")).map(q => q.side === "point" ? `block ${q.c}: a rock point hanging to row ${q.r} right before the portal at block ${q.exit}` : `blocks ${q.c}-${q.e}, row ${q.r}: a ${q.cells.length}-cell notch in the ${q.side} at the way out at block ${q.exit}`)); });
  rule("pad seat", () => add("pad seat", require("./padseat.js").hanging(GD, L.level.objects).map(p => `block ${(p.x / 30).toFixed(1)}: a pad ${p.gap == null ? "with nothing to lie on" : p.gap + " units off its surface"}`)));
  rule("lone blocks", () => add("lone blocks", require("./loneblock.js").ofLevel(GD, L.level.objects).map(c => `block ${c[0][0]}, row ${c[0][1]}: ${c.length > 1 ? "two blocks" : "one block"} alone in the air`)));
  // structure deco hanging over empty cells (2026-12-20, GDLM 120 room 7: a fixer block dressed with a 4-row strip; tools/decoair.js)
  route("deco over air", ({ sol }) => { add("deco over air", (h => h.filter(q => { const p = q.o.props || {}; return 30 * +(p[32] || 1) * +(p[128] || 1) <= 31; }).map(q => `block ${(q.o.x / 30).toFixed(1)}, row ${(q.o.y / 30).toFixed(1)}: a one-block design strip over ${q.cells.length} empty cell(s) (tools/decoair.js --fix --narrow)`))(require("./decoair.js").over(L.level, sol.events))); });
  rule("spike base", () => add("spike base", require("./spikebase.js").floating(L.level).map(q => `block ${q.block}, row ${Math.floor(q.y / 30)}: a ${q.rot === 180 ? "hanging" : q.rot ? "side" : "standing"} spike with nothing on its base side`)));
  rule("spike on slope", () => add("spike on slope", require("./slopespike.js").onSlope(L.level).map(q => `block ${q.block}, row ${Math.floor(q.y / 30)}: a spike square to the grid on a slope -- turn it to the slope or use a saw`)));
  // blending deco GD draws under the plain pieces of its layer (GDLM 84 render lab, Evgeni 2026-11-30: "no lava from the game")
  // ship / UFO path arrows (Evgeni 2026-12-12: "ship/ufo can show a general 'path'"); only on levels the structure pass dressed
  // (its rim channel 836 is there), so labs and bare layouts are left alone
  if (L.level.objects.some(o => o.props && o.props[21] === "836")) route("path arrows", ({ sol }) => { add("path arrows", require("./patharrows.js").check(GD, L.level, sol.events).map(q => `${q.t} s, block ${q.block}: ${q.secs} s of ${q.mode} with no path arrow`)); });
  route("flat flight", ({ sol }) => { add("flat flight", require("./flatflight.js").flatOfLevel(GD, L.level, sol.events).spots.map(q => `${q.t} s, block ${q.block}: the ${q.mode} flies level (${q.rows} rows in ${require("./flatflight.js").FLAT_S} s): nothing to do`)); });
  route("portal room", ({ sol }) => { const pr = require("./portalroom.js").check(L.level, sol.events); add("portal room", pr.offPath.map(q => `${q.t} s: ${q.from} -> ${q.to} portal at y ${q.py} taken by its edge from y ${q.y}${q.wall ? " through a block" : ""} (OFFPATH: not in the corridor)`).concat(pr.crowded.map(q => `${q.t} s: ${q.from} -> ${q.to} with ${q.n} ${q.what} piece(s) within 1.5 blocks of the player at the portal`))); });
  rule("deco repeat", () => { const d = require("./decorepeat.js").check(L.level); add("deco repeat", d.repeats.map(r => `${r.n}x the same ${r.size}-object piece (${r.w} x ${r.h} blocks): blocks ${r.blocks.slice(0, 8).join(", ")}`)); });
  rule("base colour", () => { const b = require("./basecolour.js").check(L.level); add("base colour", [...(b.objWhite ? [`${b.objWhite} plain blocks / spikes on a white default channel (${Object.entries(b.byCh).map(([c, n]) => c + ": " + n).join(", ")}; blocks ${b.wspots.join(", ")}) in a dressed level: GD shows their white rim wherever the design leaves an edge -- set Obj per section look ("objColour": "auto")`] : []), ...(b.detail ? [`${b.detail} fires / smoke / lava tops coloured on the base only: the detail draws white (ids ${b.ids.join(", ")}; blocks ${b.spots.join(", ")})`] : [])]); });
  rule("deco behind play", () => { const b = require("./behindplay.js").check(L.level); add("deco behind play", b.spots.length ? [`${b.spots.length} spot(s) where bright glow / fountains crowd the blocks and hazards (worst ${b.worst} block^2 per 3 blocks): blocks ${b.spots.slice(0, 10).map(s => s.block).join(", ")}`] : []); });
  rule("z order", () => { const z2 = require("./zorder.js").check(L.level), n = z2.reduce((s, e) => s + e.n, 0); add("z order", n ? [`${n} overlap(s) GD draws the other way round (an order inside a layer of 0 or with a fraction; the next build fixes them): ${z2.slice(0, 3).map(e => `layer ${e.layer} x${e.n} (${e.ids.slice(0, 2).join(", ")})`).join("; ")}`] : []); });
  rule("area tear", () => { const m = require("./areatear.js").check(L.level); add("area tear", m.map(e => `group ${e.group}: ${e.n} touching pieces an area move pushes up to ${e.worst} units apart in GD (block ${e.block}); move the drawing as one group instead`)); });
  rule("blocky discs", () => { const e = require("./gdedge.js").check(L.level.objects); add("blocky discs", e.big.length ? [`${e.big.length} big circle(s) scaled up from the 8-unit still disc: their edges are blocky in GD, not in the viewer (gdedge.js round() builds them from squares): ${e.big.slice(0, 5).map(q => "block " + Math.round(q.x / 30) + " " + q.w + "x" + q.h).join(", ")}`] : []); });
  rule("wide pieces", () => { const w2 = require("./widesplit.js").check(L.level); const left = w2.wide.filter(q => !q.keep); add("wide pieces", left.length ? [`${left.length} plain square(s) wider / taller than 150 units (GD culls them by their centre while still on screen): ${left.slice(0, 6).map(q => q.w + "x" + q.h + " at x " + q.x).join(", ")}`] : []); });
  rule("holes", () => { const H = require("./holes.js"), h = H.check(L.level), k = H.cracks(L.level); add("holes", (h.holes.length ? [`${h.holes.length} hole(s) 1-2 blocks wide cut into a floor / ceiling (a merge bug look, an edge a flyer dies on): ${h.holes.slice(0, 8).map(q => "block " + q.block + " row " + q.row).join(", ")}`] : []).concat(k.length ? [`${k.length} crack(s): a block against a slope's low side leaves a wedge of air drawn as a horn: ${k.slice(0, 8).map(q => "block " + q.block + " row " + q.row).join(", ")}`] : [])); });
  rule("glow joints", () => { const g = require("./glowjoints.js").check(L.level); add("glow joints", g.rough + g.fold ? [`${g.rough} rough and ${g.fold} folded joints in drawn lines (channels ${Object.keys(g.byCh).join(", ")}): blocks ${g.spots.join(", ")}`] : []); });
  rule("sheet order", () => { const m = require("./sheetorder.js").check(L.level); add("sheet order", m.map(e => `${e.what}: ${e.n} overlap(s) where GD may flip which is in front (blocks ${e.spots.join(", ")})`)); });
  rule("blend layer", () => { const b = require("./blendlayer.js").check(L.level); add("blend layer", b.covered ? [`${b.covered} blending object(s) under plain pieces of their own layer (GD hides them): channels ${Object.keys(b.byChannel).join(", ")}; blocks ${b.spots.join(", ")}`] : []); });
  route("reactive", ({ w, r, presses }) => { add("reactive", S.reactiveSpots(L.level, w, r, presses, { natural: true, noWindows: !!opts.fast, at }).map(s => `block ${s.block}: ${s.why}`)); });
  route("player timing", ({ sol, w }) => { // lib/windows.js's player windows (the viewer's number), every input of the route
  rule("dim glows", () => add("dim glows", require("./dimglow.js").of(L.level).map(q => `channel ${q.ch}: a light at opacity ${q.opacity} adds ${Math.round(q.adds * 100)}% in GD (${q.objects} objects); write LOOK.glowOpacity(g)`)));
    const WI = require("../lib/windows.js"), p = GD.run(w, sol.events).path;
    const ws = WI.inputWindows(w, sol.events, p, {}).map(x => ({ x: (p[x.tick] || {}).x || 0, t: x.tick / GD.PHYS.TPS, type: x.type, ms: Math.round((x.hi - x.lo + 1) / GD.PHYS.TPS * 1000) }));
    add("player timing", ws.filter(x => x.ms < (opts.minMs || 60)).map(x => `block ${(x.x / 30).toFixed(1)} (${x.t.toFixed(2)} s) ${x.type} ${x.ms} ms`)); }, NOT_FAST);
  // an auto level (its route has no press) is not judged on the player's inputs, as in score.js: a hazard there need not make
  // anyone jump, and the floor-change targets are for played levels (an auto's motion: tools/autojank.js, autocheck.js)
  route("hazards matter", ({ w, r, auto }) => { add("hazards matter", auto ? [] : S.inertHazards(L.level, w, r).map(s => `blocks ${s.a}-${s.b}: ${s.why}`)); });
  route("orb buffer", ({ sol, w }) => { const N = require("../lib/natural.js");   // physics' route checks (the user's buffer / walk-off rules)
    if (N.unbufferedOrbs) add("orb buffer", N.unbufferedOrbs(w, sol.events).map(o => `block ${(o.x / 30).toFixed(0)}: only a precise click takes it`));
    if (N.pointlessJumps) add("pointless jumps", N.pointlessJumps(w, sol.events).map(j => `block ${(j.x / 30).toFixed(0)}: a jump over nothing${j.down ? " (off a step)" : ""}`)); });
  route("height", ({ m, auto }) => { const h = [];
    if (m.jumpS >= 10 && !auto) {
      if (m.changesPer10s < 10) h.push(`${m.changesPer10s} floor changes per 10 s (want 10+)`);
      if (m.range != null && m.range < 3) h.push(`range ${m.range} blocks (want 3+)`);
      if (m.flat10 > 0) h.push(`${Math.round(m.flat10 * 100)}% of 10 s windows flat`);
      if (m.ground > 0.45) h.push(`${Math.round(m.ground * 100)}% on the bare floor (want 45% or less)`);
    }
    add("height", h); });
  route("repetition", ({ m, auto }) => { add("repetition", !auto && m.jumpS >= 10 && m.repeat > 0.05 ? [`${Math.round(m.repeat * 100)}% of 4-move patterns repeat within 10 s`] : []); });

  // one rule: its findings and its time; a rule that throws says so instead of taking the others down
  const run = k => { const u = units[k], t = Date.now(); out = {};
    try { u.fn(); } catch (e) { out[u.name] = ["error: " + e.message]; }
    if (opts.ranges) out = cut(out, opts.ranges, s => ONE.stretch.blockAt(s));
    return { k, name: u.name, rules: out, ms: Date.now() - t }; };
  const head = () => { const s = solution(), h = {};
    if (!s) h.note = "no route that clears: route rules not run (node tools/solutions.js " + shown(file) + ")";
    else { if (R.auto) h.auto = true; h.flow = flow(); }
    return h; };
  return { L, units, run, head, route: best };
}

// The rules on all cores: worker threads that take the next rule when they are free, the slow ones first; the result is put
// together in the rules' own order, so it reads the same as one after the other. opts.jobs: 1 = this thread only.
const NOT_FAST = true;   // a rule --fast leaves out
const SLOW_FIRST = ["awkward", "portal press", "portal pass", "blockers", "empty views", "sign clear", "framing", "transitions", "block pattern", "ending", "robot free",
  "section balance", "coin view", "portal skip", "entry marks", "text"];
// a worker's memory: its share of what is free, so the garbage of four big levels never takes the whole computer (a worker past it ends)
const workerMb = jobs => Math.round(Math.max(1200, Math.min(4000, 0.7 * process.availableMemory() / 1e6 / jobs)));
function rulesOf(file, opts = {}) {
  const C = collect(file, opts), done = new Array(C.units.length).fill(null);
  const jobs = opts.jobs || Math.min(isMainThread ? require("./winpar.js").jobsFor(1e6, C.L.level.objects.length) : 1, C.units.length);
  // seven rules price every press by its timing window: measured once, on all cores, before they start
  if (jobs > 1 && C.route()) require("./solutions.js").warmRoute(C.L, C.route().events.filter(e => typeof e === "object"));
  if (jobs > 1) runParallel(file, opts, C, done, jobs);
  C.units.forEach((u, k) => { if (!done[k]) done[k] = C.run(k); });   // (all of them on one core; none after a parallel run)
  const out = { name: C.L.name, file: shown(file), rules: {}, ms: {} };
  if (opts.ranges) { out.ranges = opts.ranges; out.whole = {}; for (const d of done) for (const [n, v] of Object.entries(d.rules)) { const w = v.filter(q => q.whole); if (w.length) out.whole[n] = w.map(q => q.whole); d.rules[n] = v.filter(q => !q.whole); } }
  for (const d of done) { Object.assign(out.rules, d.rules); out.ms[d.name] = (out.ms[d.name] || 0) + d.ms; }
  return Object.assign(out, C.head());
}
function runParallel(file, opts, C, done, jobs) {
  const rank = u => { const i = SLOW_FIRST.indexOf(u.name); return i < 0 ? SLOW_FIRST.length : i; };
  const order = C.units.map((u, k) => k).sort((a, b) => rank(C.units[a]) - rank(C.units[b]) || a - b);
  const sig = new SharedArrayBuffer(8), S = new Int32Array(sig), ports = [], workers = [], running = [], live = new Set(), mb = workerMb(jobs);   // S[0] the next rule, S[1] messages sent
  const start = () => { const { port1, port2 } = new MessageChannel(), i = ports.push(port1) - 1; running.push(null); live.add(i);
    workers.push(new Worker(__filename, { workerData: { rules: true, file, opts, order, sig, port: port2 }, transferList: [port2], execArgv: [], resourceLimits: { maxOldGenerationSizeMb: mb } })); };
  const stop = i => { live.delete(i); workers[i].unref(); workers[i].terminate(); ports[i].close(); };
  for (let i = 0; i < jobs; i++) start();
  // this thread sleeps until a worker has something to say (the callers want an answer, not a promise). A rule past the cap is
  // given up and says so; its worker is stopped (it may also have run out of memory, which no message tells) and a new one goes on
  const cap = (opts.cap || 600) * 1000, t0 = Date.now(), log = d => { if (opts.progress) process.stderr.write(`${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s  ${d.name}: ${(d.ms / 1000).toFixed(1)} s, ${Object.values(d.rules).flat().length} spots\n`); };
  while (live.size) {
    const seen = Atomics.load(S, 1);
    for (const i of [...live]) {
      for (let m; (m = receiveMessageOnPort(ports[i]));) { m = m.message;
        if (m.end) { stop(i); break; }
        if (m.start !== undefined) running[i] = { k: m.start, t: Date.now() }; else { done[m.k] = m; running[i] = null; log(m); } }
      const q = running[i];
      if (!live.has(i) || !q || Date.now() - q.t <= cap) continue;
      const { name } = C.units[q.k];
      log(done[q.k] = { k: q.k, name, rules: { [name]: [`error: not finished after ${Math.round(cap / 1000)} s`] }, ms: Date.now() - q.t });
      stop(i); start();
    }
    if (live.size) Atomics.wait(S, 1, seen, 1000);
  }
}
function workerMain() {
  const { file, opts, order, sig, port } = workerData, S = new Int32Array(sig), say = m => { port.postMessage(m); Atomics.add(S, 1, 1); Atomics.notify(S, 1); };
  try { const C = collect(file, opts); for (let i; (i = Atomics.add(S, 0, 1)) < order.length;) { say({ start: order[i] }); say(C.run(order[i])); } }
  finally { say({ end: true }); }
}
// the stretches (blocks) an edit can touch: every object that went, came or looks different, what it can reach when the player can
// touch it, and what a changed trigger acts on; `margin` blocks more on each side, near ones joined. null: nothing changed;
// { all: why }: the whole level (start speed, a changed object that rides with the player ...)
function rangesSince(oldFile, file, margin = 8) {
  const was = ONE.on; ONE.on = false;
  try {
    const A = readGdlvl(oldFile).level, B = readGdlvl(file).level, I = require("../lib/incsolve.js").incsolve, key = o => o.id + JSON.stringify(Object.entries(o.props || {}).sort()), count = new Map(), spots = new Set();
    for (const o of A.objects) { const k = key(o); count.set(k, (count.get(k) || 0) + 1); }
    const added = B.objects.filter(o => { const k = key(o), n = count.get(k) || 0; if (n) count.set(k, n - 1); return !n; }), removed = A.objects.filter(o => { const k = key(o), n = count.get(k) || 0; if (n) count.set(k, n - 1); return n; });
    if (A.header !== B.header && I.playHeader(A.header) !== I.playHeader(B.header)) return { all: "the level header changed (start speed, mode, size, gravity ...)" };
    if (!added.length && !removed.length) return null;
    for (const [L, list] of [[A, removed], [B, added]]) {
      const w = GD.makeWorld(L.objects, L.header), at = new Map(L.objects.map((o, i) => [o, i])), groups = new Map();
      L.objects.forEach(o => { for (const g of String((o.props || {})[57] || "").split(".")) if (+g > 0) { if (!groups.has(+g)) groups.set(+g, []); groups.get(+g).push(o); } });
      for (const o of list) { spots.add(Math.round(o.x / 30));
        const g = +((o.props || {})[51] || 0); if (g && groups.has(g) && (GD.objInfo(o.id, o) || {}).kind === "trigger") for (const q of groups.get(g)) spots.add(Math.round(q.x / 30));
        const r = I.reachOf(w, at.get(o)); if (r) { if (!isFinite(r[0]) || !isFinite(r[1])) return { all: "a changed object moves with the player" }; for (let c = Math.floor(r[0] / 30); c <= r[1] / 30; c++) spots.add(c); } }
    }
    const out = []; for (const c of [...spots].sort((x, y) => x - y)) { const l = out[out.length - 1]; if (l && c - margin <= l[1] + 4) l[1] = c + margin; else out.push([c - margin, c + margin]); }
    return out;
  } finally { ONE.on = was; }
}
module.exports = { rulesOf, rangesSince, placesOf, _collect: collect };

if (!isMainThread && workerData && workerData.rules) workerMain();
else if (require.main === module) {
  const args = process.argv.slice(2), fast = args.includes("--fast"), num = n => { const i = args.indexOf(n); return i >= 0 ? +args[i + 1] : 0; };
  let files = args.filter((a, i) => a.endsWith(".gdlvl") && args[i - 1] !== "--since");
  if (args.includes("all")) files = fs.readdirSync(path.join(ROOT, "levels")).filter(f => /^gdlm_\d+.*\.gdlvl$/.test(f)).map(f => path.join(ROOT, "levels", f));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  // --from B --to B: that stretch only (blocks); --since <old.gdlvl>: what changed since that version
  const since = args.includes("--since") ? args[args.indexOf("--since") + 1] : null;
  let ranges = args.includes("--from") || args.includes("--to") ? [[num("--from"), num("--to") || 1e9]] : null;
  if (since) { const r = rangesSince(since, files[0]);
    if (!r) { console.log("nothing changed since " + since); process.exit(0); }
    if (r.all) console.log("the whole level is checked: " + r.all); else { ranges = r; console.log(`changed since ${path.basename(since)}: blocks ${r.map(q => q.join("-")).join(", ")}`); } }
  const res = files.map(f => rulesOf(f, { fast, ranges, jobs: num("--jobs"), cap: num("--cap"), progress: args.includes("--progress") }));
  if (args.includes("--json")) { console.log(JSON.stringify(res, null, 1)); process.exit(0); }
  const totals = {};
  for (const r of res) {
    console.log(`\n== ${r.name}${r.note ? "  (" + r.note + ")" : ""}`);
    if (r.ms) { const slow = Object.entries(r.ms).sort((x, y) => y[1] - x[1]).slice(0, 5).filter(q => q[1] > 2000); if (slow.length) console.log("   (slowest rules: " + slow.map(([k, v]) => `${k} ${(v / 1000).toFixed(0)} s`).join(", ") + ")"); }
    for (const [k, v] of Object.entries(r.rules)) { totals[k] = (totals[k] || 0) + v.length; if (v.length) console.log(`   ${k.padEnd(16)} ${v.length}: ${v.slice(0, 6).join("; ")}${v.length > 6 ? " ..." : ""}`); }
  }
  for (const r of res) if (r.whole) console.log(`\n== not about one place (${ranges ? "read off this stretch or the whole level" : ""}):\n` + Object.entries(r.whole).map(([k, v]) => `   ${k.padEnd(16)} ${v.slice(0, 2).join("; ").slice(0, 300)}`).join("\n"));
  console.log("\n== spots per rule, all levels: " + Object.entries(totals).map(([k, v]) => `${k} ${v}`).join(", "));
}
