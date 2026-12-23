// lib/foldplan.js -- mirror turns: a run planned as one long strip to the right (lib/beatplan.js), folded so that every part after a turn
// runs back the other way (Evgeni 2026-12-23: "like a mirror portal, to reverse the path, but it doesn't have to be the same one ... we could
// climb up or down in those directional changes as well"). The way back is a new one: the strip simply goes on, higher or lower.
//   const F = new Fold(P, [23, 34, 45]);          the beats of the turns
//   F.objects(flat) -> the strip's objects where they stand in the level, with a reverse turn (2900, exact in GD) on every fold
//   F.path()        -> P.path in world places (dir: 1 right, -1 left); conceptkit then needs { clock: true }
// The turn is best taken in the air, thrown up or falling, away from the next surface. Two strips that cross the same place need 5+ rows between.
"use strict";
const O = (id, x, y, props = {}, o = {}) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.assign({}, props) }, o);
class Fold {
  constructor(P, turns, o = {}) {
    this.P = P; this.turns = turns; this.CH = o.ch || 40; this.SW = o.group || 5980; this.at = turns.map(b => P.path[P.tickOf(b)].x);
    this.c = [0]; this.at.forEach((x, i) => { const s = i % 2 ? -1 : 1; this.c.push(this.c[i] + 2 * s * x); });   // strip k: world x = c[k] + sign * x
  }
  part(x) { let k = 0; while (k < this.at.length && x >= this.at[k]) k++; return k; }
  x(x, k = this.part(x)) { return this.c[k] + (k % 2 ? -x : x); }
  ch(k) { return k ? this.CH + k : 0; }
  obj(o, k = this.part(o.x)) { const q = Object.assign({}, o, { x: +this.x(o.x, k).toFixed(2), props: Object.assign({}, o.props) }); if (k % 2) { q.flipX = !o.flipX; q.rot = -(o.rot || 0); } return q; }
  trig(o) { const k = this.part(o.x), q = Object.assign({}, o, { x: +this.x(o.x, k).toFixed(2), props: Object.assign({}, o.props) }); if (k) q.props["170"] = String(this.ch(k)); return q; }
  path() { return this.P.path.map((p, i) => { const k = this.part(p.x); return Object.assign({}, p, { x: this.x(p.x, k), dir: k % 2 ? -1 : 1, part: k, tick: i }); }); }
  // gates, orbs and pads work only while he is on their own strip (a gate nine portals tall reaches into the strips over and under it): each strip
  // has a group, switched on by the turn into it and off by the turn out of it
  objects(flat) {
    const P = this.P, mine = o => P.gates.concat(P.orbs, P.kicks).some(g => Math.abs(g.x - o.x) < 2), out = [], used = new Set(), tog = (g, on) => ({ 51: String(this.SW + g), 56: on ? "1" : "0", 135: "1", 36: "1" });
    for (const o of flat) { const k = this.part(o.x), q = this.obj(o); if (mine(o)) { q.props["57"] = String(this.SW + k); used.add(k); } out.push(q); }
    for (const k of used) if (k) out.push(O(1049, 2, 240, tog(k, false)));
    this.turns.forEach((b, i) => { const k = i + 1, p = P.path[P.tickOf(b)], left = k % 2 === 1;
      if (used.has(k)) out.push(this.trig(O(1049, this.at[i] + 4, p.y - 60, tog(k, true)))); if (used.has(i)) out.push(this.trig(O(1049, this.at[i] + 4, p.y - 90, tog(i, false))));
      out.push(O(2900, this.x(this.at[i] - 0.01, i), p.y, { 166: p.grav < 0 ? "1" : "2", 167: left ? "3" : "4", 170: String(this.ch(i)), 171: "1", 173: String(this.ch(k)), 135: "1" }, { flipX: left })); });
    return out;
  }
}
module.exports = { Fold };
