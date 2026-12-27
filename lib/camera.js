// The viewer's vertical camera, one copy for the viewer and the tools that check it against the game (tools/camfit.js,
// VISUALS.md "Camera"). Units are level units (a block = 30); cam = the level y at the ground line's screen row (the
// viewer's camY); the window's bottom edge is cam - below.
//   want(s, {look, viewH, below}) -> the camera the player's state s asks for; viewH = the view's height in units
//     (game look at 16:9: 10.67 blocks), below = units shown under the ground line (3.1 blocks; schematic 1.6), zoom = the
//     camera's zoom at that moment (1 without it)
//   ease(cam, want, dt, s?, look?) -> the camera after dt seconds of easing toward want
// Measured on the user's GDLM 68 camera-lab run (recording 2026-11-24_19-47-52, attempt at 22.1 s, 2399 frames; tools/camfit.js):
// - flying modes (ship, UFO, wave, ...): GD centres the camera on the portal's band and HOLDS it there -- the band's floor and
//   ceiling bars sit at the window's edges, the camera does not follow the player inside the band (was: followed within
//   40 units). Moving to a new band eases at ~4/s.
// - cube and the other ground modes: the camera follows the player, keeping it 205 units (6.8 blocks) above the window's
//   bottom, never below the ground's rest view; it eases up at 3/s and down at 10/s. Mean error 0.47 -> 0.27 blocks over
//   1800 cube frames (the old rule: 0.38 x (height - 2 blocks), fitted on 19 Hexagon Force frames).
// - cube DEAD ZONE (2026-12-18, VALIDATION.md, tools/camvs.js on 5 probe logs: GD's own per-tick camera): GD's cube camera does
//   not follow at a fixed height. It holds still while the player's centre stays 120-230 units above the window's bottom
//   (mirrored in a 320-unit view upside down), moves its target only when the player leaves that zone, and eases to the target
//   at 0.02 a tick. track() does it for the cube and robot in the game look (DZ_*; GDLM_CAMDZ=0 = the old follow): mean error on
//   Stereo Madness's cube 0.91 -> 0.10 block. want() stays the stateless follow (it has no history).
(function (root) {
  const VIEW_H = 30 * 10.67, BELOW = 30 * 3.1;
  // half the view's width at zoom 1. GD keeps the HEIGHT (320) on every screen, so a 16:10 one (Evgeni's laptop) shows 512 units
  // across, not 569: whatever is pinned to the screen has to stay within NARROW_HW of its middle (tools/hudcheck.js NARROW)
  const WIDE_HW = 284.5, NARROW_HW = 256;
  // ... and a phone of 20:9 shows 711: what waits "out of the view" just past WIDE_HW is in his picture there (tools/phoneview.js)
  const PHONE_HW = 355.6;
  const FOLLOW = 205, GROUND_BELOW = 90, UP = 3, DOWN = 10, BAND_RATE = 4, OLD = 9.75;
  function flying(s) { return isFinite(s.ceilY) && s.mode !== "cube" && s.mode !== "robot"; }   // robot: a ground mode, followed like the cube
  // THE BAND THE VIEW HOLDS (2026-12-23, GD's own camera in the band lab's and the camera lab's probe logs, 14 settled stretches, all
  // within 3 units; knowledge/camera_gd.md "Zoomed bands"): the view is centred on the band as it is taken at its zoom, BEFORE a camera
  // offset (1916) moves it: s.floorY has the offset in it (lib/physics.js offsetBand) and the camera offset is added on top by the
  // caller, so reading the band's own floor counted an offset twice; a negative offset moves the view, not a band on the ground.
  function bandMid(s) {
    const H = s.ceilY - s.floorY;
    if (s.obB == null || s.obA == null || s.obA !== s.floorY) return s.floorY + H / 2;
    const z = s.obZ > 0 ? s.obZ : 1;
    return Math.max(0, s.obB - H * (1 - z) / 2) + H / 2;
  }
  // the band as its portal alone sets it, with neither the zoom's growth nor an offset: [floor, roof] = where the play is built
  function bandPlain(s) {
    if (s.obB == null || s.obA == null || s.obA !== s.floorY) return [s.floorY, s.ceilY];
    return [s.obB, s.obB + (s.ceilY - s.floorY) * (s.obZ > 0 ? s.obZ : 1)];
  }
  // o.zoom: the camera's zoom now. The zoomed view stays centred on a band (its bottom goes down by half the growth); a ground mode's
  // keeps its bottom. Without it the answer is the view at zoom 1.
  function want(s, o = {}) {
    const vh = o.viewH || VIEW_H, below = o.below != null ? o.below : BELOW, look = o.look !== false;
    if (flying(s)) {
      const off = vh / 2 - below, mid = (s.floorY + s.ceilY) / 2 - off;
      if (look) return bandMid(s) - off - (o.zoom > 0 ? vh / 2 * (1 / o.zoom - 1) : 0);
      // schematic view: keep the player in view inside its corridor (the corridor can be taller than the view)
      const above = vh - below, lo = s.floorY - 30 + below, hi = s.ceilY + 30 - above;
      return s.ceilY - s.floorY + 60 <= vh || lo > hi ? mid : Math.max(lo, Math.min(hi, s.y - off));
    }
    // game look: the window's bottom at the player's y - 205, never below the ground's rest view (3 blocks under the ground)
    if (look) return Math.max(0, s.y - FOLLOW + GROUND_BELOW);
    return Math.max(0, s.y - 30 * 4.5);
  }
  function ease(cam, w, dt, s, look) {
    const rate = look === false || !s ? OLD : flying(s) ? BAND_RATE : w > cam ? UP : DOWN;
    return cam + (w - cam) * (1 - Math.exp(-rate * Math.max(0, dt)));
  }
  // A TELEPORT (a jump of 200+ units in y between two ticks): GD's camera goes most of the way with it at once. The tower's death
  // run (2026-11-30, LIVES.md v16): a floor-1 door with a +449 offset pulse went cam 338 -> 683 and settled at 477, so GD's own
  // lag after the jump was ~0.31 of the eased camera's: TP_FOLLOW = 0.69 of the gap is closed on the teleport's tick.
  const TP_FOLLOW = 0.69;
  const tpJump = (a, b, GD) => { const ya = GD && GD.worldXY ? GD.worldXY(a)[1] : a.y, yb = GD && GD.worldXY ? GD.worldXY(b)[1] : b.y; return Math.abs(yb - ya) >= 200; };
  // The camera over a whole run, one value per 240 Hz tick: the eased follow / band camera with GD's teleport follow. ONE
  // definition for the viewer and the tools (tools/sceneview.js, towercam.js, doorcam.js ...). The viewer once eased its camera
  // frame to frame from wherever it was (2026-12-02, GDLM 102 tower regen: "this camera bug again in the tower"): after a seek
  // or a door teleport the view sat floors below the player and climbed for seconds; with the track the view at any moment is
  // the one GD shows there, whatever was drawn before. (A camera offset trigger, 1916, comes on top: lib/vfx.js camOff.)
  // o.zoom: k -> the camera's zoom at tick k (want).
  const DZ_LO = 120, DZ_HI = 230, DZ_VIEW = 320, DZ_K = 0.02;
  const dzOn = () => !(typeof process !== "undefined" && process.env && process.env.GDLM_CAMDZ === "0");
  function track(path, o = {}) {
    const G = o.GD, out = new Float64Array(path.length), opt = { look: o.look !== false, viewH: o.viewH, below: o.below };
    const below = opt.below != null ? opt.below : BELOW, dz = opt.look && o.deadZone !== false && dzOn();
    let c = null, tg = null, wasDz = false;
    for (let k = 0; k < path.length; k++) {
      if (o.zoom) opt.zoom = o.zoom(k);
      const s = path[k], w = want(s, opt), ground = dz && !flying(s);
      if (ground) {
        // the dead zone, in camera terms (cam = the window's bottom + below)
        const ud = s.grav === -1, lo = ud ? DZ_VIEW - DZ_HI : DZ_LO, hi = ud ? DZ_VIEW - DZ_LO : DZ_HI;
        if (!wasDz || tg == null) tg = c == null ? w : c;
        tg = Math.max(0, Math.min(Math.max(tg, s.y - hi + below), s.y - lo + below));
        c = c == null ? tg : c + (tg - c) * DZ_K;
      } else c = c == null ? w : ease(c, w, 1 / 240, s, opt.look);
      if (k && tpJump(path[k - 1], s, G)) { const to = ground ? tg : w; c += TP_FOLLOW * (to - c); }
      wasDz = ground; out[k] = c;
    }
    return out;
  }
  // GD'S VIEW OVER A ZOOMED BAND (Hellgate 1:34 v23 probe run, 2026-12-21, tools/camvs.js on its log): in a flying band set
  // under a zoom z (lib/physics.js offsetBand, s.obZ: the band is its height / z, grown about its centre) GD's view is VIEW_H / z tall
  // and centred where the unzoomed view is: band 52.1-367.9 at zoom 0.95 -> GD's view 41.6-378.4, exactly the unzoomed
  // 50-370 scaled about its centre. view(s, cam) -> [bottom, top]; the ground modes keep the plain window (their zoom is not
  // modelled here). tools/inview.js uses it.
  function view(s, cam, o = {}) {
    const vh = o.viewH || VIEW_H, below = o.below != null ? o.below : BELOW, bot = cam - below;
    const z = flying(s) && s.obZ > 0 ? s.obZ : 1; if (Math.abs(z - 1) < 1e-3) return [bot, bot + vh];   // s.obZ: the zoom the band was set under
    const k = 1 / z;
    const mid = bot + vh / 2; return [mid - vh * k / 2, mid + vh * k / 2];
  }
  const CAM = { want, bandMid, bandPlain, ease, track, view, DZ_LO, DZ_HI, DZ_VIEW, DZ_K, VIEW_H, BELOW, WIDE_HW, NARROW_HW, PHONE_HW, FOLLOW, UP, DOWN, BAND_RATE, TP_FOLLOW, tpJump };
  if (typeof module !== "undefined") module.exports = CAM; else root.CAM = CAM;
})(typeof window !== "undefined" ? (window.GD = window.GD || {}) : {});
