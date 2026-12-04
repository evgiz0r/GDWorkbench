// lib/layoutpick.js -- random layouts per slot, picked ONCE at the start of a run and kept through every respawn.
// Evgeni 2026-12-04 (the tower): "we want the player to have different layouts every time he starts over (not in the middle of
// the run)"; "the random should be decided on start somehow". RANDOM_LAYOUTS.md has the whole design; this is its machinery.
//
// GD's random triggers draw afresh on every firing and cannot be seeded, so the draw is made once and STORED: one persistent
// item P_s per slot (3641, 491 = 1: survives a classic restart, CONFIRMED in GD, LIVES.md). The start lane, on every attempt:
//   x  3  P_s persistent
//   x  9  toggle OFF: roll_s, every pick / door / room / reset group
//   x 15  P_s == 0 -> roll_s ON                      (no layout yet: a fresh run)
//   x 21  roll_s: a chain of random triggers 1912 (chance 100/(K-j+1) % -> pick_v, else the next link) -> spawns pick_v
//   x 21  pick_v (spawn-only, 62 = 1): P_s += v      (no override key: P_s is 0 when it rolls)
//   x 33  P_s == v -> door_s_v ON, room_s_v ON        (every attempt: the same layout as the first)
// Every room of every slot sits in its OWN x span (x-fired triggers fire by x whatever the y, and a forward teleport fires the
// x triggers it jumps over, CONFIRMED in GD on GDLM 87), and every trigger / marker of room v carries group room_s_v, so the
// rooms not picked are switched off: nothing of theirs fires. The door into a slot is K teleport stacks (2902), door_s_v
// -> room v's exit (2064); each room ends in its own always-on door to the next slot's hall.
// At the end (and on a game over, from lib/lives.js's over group): P_s == v -> reset_s_v ON -> P_s -= v, so the next run rolls.
//
//   LP.lane({slots: [K, K, ...], items: [i1, ...], g0, row}) -> {objects, groups}  groups.door(s, v), room(s, v), reset(s, v)
//   LP.doors({s, K, x, y0, y1, exitGroup: v => g}, groups) -> the K teleport stacks of slot s's door
//   LP.ends({x, slots, items, row}, groups) -> the end-of-run reset
//   LP.code(items, P) -> "2-1-3" (the layout code of a run, for the HUD and for notes)
(function (root) {
  const ID = { persist: 3641, icount: 1811, pickup: 1817, toggle: 1049, random: 1912, tpIn: 2902 };
  const mk = (out, id, x, y, props) => { const q = { id, x, y, rot: 0, flipX: false, flipY: false, props: {} };
    for (const [k, v] of Object.entries(props || {})) q.props[k] = String(v); out.push(q); return q; };
  const inG = (q, g) => { q.props["57"] = q.props["57"] ? q.props["57"] + "." + g : String(g); return q; };

  function groupsOf(slots, g0) {
    const off = []; let n = g0;
    const roll = slots.map(() => n++), link = slots.map(K => Array.from({ length: K }, () => n++)),
      pick = slots.map(K => Array.from({ length: K }, () => n++)), door = slots.map(K => Array.from({ length: K }, () => n++)),
      room = slots.map(K => Array.from({ length: K }, () => n++)), reset = slots.map(K => Array.from({ length: K }, () => n++));
    for (const a of [roll]) off.push(...a);
    for (const a of [link, door, room, reset]) a.forEach(r => off.push(...r));
    return { roll: s => roll[s], link: (s, j) => link[s][j], pick: (s, v) => pick[s][v - 1], door: (s, v) => door[s][v - 1],
      room: (s, v) => room[s][v - 1], reset: (s, v) => reset[s][v - 1], off, next: n };
  }

  function lane(o) {
    const slots = o.slots, items = o.items, row = o.row != null ? o.row : 600, out = [], G = groupsOf(slots, o.g0 || 9000);
    if (G.next > 10000) throw new Error("layoutpick: groups past 9999 do nothing in GD (LIVES.md v8)");
    const X = i => 3 + 6 * i;
    slots.forEach((K, s) => mk(out, ID.persist, X(0), row + 30 * s, { 80: items[s], 491: 1 }));
    G.off.forEach((g, i) => mk(out, ID.toggle, X(1), row + 30 * i, { 51: g, 56: 0 }));
    slots.forEach((K, s) => {
      mk(out, ID.icount, X(2), row + 30 * s, { 80: items[s], 77: 0, 51: G.roll(s), 56: 1, 88: 0 });
      // the chain: link 0 is x-fired in roll_s; link j (j >= 1) is spawn-only, spawned by link j-1's "else"
      for (let j = 0; j < K - 1; j++) {
        const q = mk(out, ID.random, X(3) + j, row + 30 * s, { 51: G.pick(s, j + 1), 71: j + 1 < K - 1 ? G.link(s, j + 1) : G.pick(s, K),
          10: +(100 / (K - j)).toFixed(3) });
        if (j === 0) inG(q, G.roll(s)); else { q.props["62"] = "1"; inG(q, G.link(s, j)); }
      }
      if (K === 1) inG(mk(out, ID.pickup, X(3), row + 30 * s, { 80: items[s], 77: 1 }), G.roll(s));
      for (let v = 1; v <= K; v++) inG(mk(out, ID.pickup, X(3) + 1, row + 900 + 30 * (s * 8 + v), { 80: items[s], 77: v, 62: 1 }), G.pick(s, v));
      for (let v = 1; v <= K; v++) {
        mk(out, ID.icount, X(5), row + 30 * (s * 8 + v), { 80: items[s], 77: v, 51: G.door(s, v), 56: 1, 88: 0 });
        mk(out, ID.icount, X(5) + 1, row + 30 * (s * 8 + v), { 80: items[s], 77: v, 51: G.room(s, v), 56: 1, 88: 0 });
      }
    });
    return { objects: out, groups: G };
  }

  // slot s's door: K stacks of hidden teleports at x, one per room, each on only when that room is the run's
  function doors(o, G) {
    const out = [];
    for (let v = 1; v <= o.K; v++) for (let y = o.y0; y <= o.y1; y += 90)
      inG(mk(out, ID.tpIn, o.x + 2 * (v - 1), y, { 51: o.exitGroup(v), 11: 1, 36: 1, 350: 1, 135: 1 }), G.door(o.s, v));
    return out;
  }

  // the end of a run: every P_s back to 0, so the next start rolls again (lib/lives.js's game over can spawn the same groups)
  function ends(o, G) {
    const out = [], row = o.row != null ? o.row : 600;
    o.slots.forEach((K, s) => { for (let v = 1; v <= K; v++) {
      mk(out, ID.icount, o.x, row + 30 * (s * 8 + v), { 80: o.items[s], 77: v, 51: G.reset(s, v), 56: 1, 88: 0 });
      inG(mk(out, ID.pickup, o.x + 6, row + 30 * (s * 8 + v), { 80: o.items[s], 77: -v }), G.reset(s, v)); } });
    return out;
  }

  const code = (items, P) => items.map(i => (P && P[i]) || 0).join("-");
  const LP = { lane, doors, ends, code, groupsOf, inG };
  if (typeof module !== "undefined" && module.exports) module.exports = LP; else root.LayoutPick = LP;
})(typeof window !== "undefined" ? window : this);
