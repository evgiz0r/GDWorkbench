// tools/drum.js -- a round thing in the middle of the screen that TURNS as he runs (the turning tower, TOWERS.md A), as a kit any level can use.
// The play is an ordinary run to the right. The turn is a drawing: everything is cut into upright slices W wide, and each slice slides so
// that it stands where a round wall would show it: r sin(angle) from the axis instead of R angle. Under him (angle 0) that is no shift at
// all, so what he touches is where it is drawn.
//   const D = new Drum({ trg, out, group: c.group, tAt: c.tAt, W: 30, R: 305, xEnd });
//   D.on(k, d, g => rect(..., g))      draws on slice k at radius R + d (d = +13 stands out of the wall, -100 = a thinner tower)
//   D.turn()                           writes the moves, after everything is drawn. A slice met during a speed change moves in small steps
// timed from the run itself (tAt = the time he is at x), so the picture is right at any speed.
"use strict";
const K = require("./scenekit.js");
const f3 = v => +v.toFixed(3);
class Drum {
  constructor(o) { Object.assign(this, { TILT: 0.1, A0: 1.6, RATE: 2.82, SEE: 1.4 }, o); this.g = new Map(); this.moves = 0; }
  slice(X) { return Math.floor(X / this.W); }
  mid(k) { return (k + 0.5) * this.W; }
  // the shift a thing of column X needs when he is at px, at radius R + d
  shift(X, px, d) { const { R, A0, TILT } = this, a = Math.max(-A0, Math.min(A0, (X - px) / R)); return [R * (Math.sin(a) - a) + d * Math.sin(a), R * TILT * (1 - Math.cos(a))]; }
  on(k, d, fn) { d = Math.round(d); const id = k + "|" + d; let q = this.g.get(id); if (!q) this.g.set(id, q = { k, d, X: this.mid(k), g: this.group(), objs: [] }); const n = this.out.length; fn(q.g); for (let i = n; i < this.out.length; i++) q.objs.push(this.out[i]); return q; }
  // is his speed the same all the way from a to b
  even(a, b) { const { tAt } = this, t = tAt(b) - tAt(a), m = tAt((a + b) / 2) - tAt(a), q = tAt(a + (b - a) / 4) - tAt(a); return Math.abs(m - t / 2) < 0.012 && Math.abs(q - t / 4) < 0.012; }
  turn() {
    const { trg, R, A0, RATE, TILT, SEE, xEnd, tAt } = this, n0 = trg.length, A = R * (A0 - Math.sin(A0)), H = R * TILT, HP = R * Math.PI / 2;
    for (const q of this.g.values()) {
      const { X, g, d } = q, see = d > 0 ? SEE : SEE + 0.04, seen0 = X - R * see, seen1 = X + R * see, from = X - A0 * R, to = X + A0 * R;
      if (seen1 < 0 || seen0 > xEnd) { for (const o of q.objs) o.dead = true; continue; }
      const smooth = X - 2 * A0 * R >= 4 && to <= xEnd && this.even(Math.max(0, X - 2 * A0 * R), to);
      let [sx, sy] = smooth ? [-2 * A + d, H] : this.shift(X, Math.max(0, from), d);
      for (const o of q.objs) { o.x = f3(o.x + sx); o.y = f3(o.y + sy); }
      const go = (x, dx, dy, len, e, r) => { if (x < xEnd) trg.push(K.move(x, g, f3(dx), f3(dy), f3(tAt(x + len) - tAt(x)), e, r)); };
      if (smooth) { go(X - 2 * A0 * R, 2 * A, 0, 2 * A0 * R, 1, RATE); go(X - HP, 0, -H, HP, 15); if (d) go(X - HP, -2 * d, 0, 2 * HP, 13); go(X, A, 0, A0 * R, 2, RATE); go(X, 0, H, HP, 14); }
      else { const a = Math.max(0, from), b = Math.min(xEnd, to), m = Math.max(3, Math.ceil((b - a) / 45)), t = x => tAt(Math.max(0, x)); for (let i = 0; i < m; i++) { const p0 = a + (b - a) * i / m, p1 = a + (b - a) * (i + 1) / m, [bx, by] = this.shift(X, p1, d); trg.push(K.move(p0 <= 0 ? -5 : p0, g, f3(bx - sx), f3(by - sy), f3(t(p1) - t(p0)), 0, 2)); sx = bx; sy = by; } }
      const hid = X - R * 2.3; if (seen0 > 0) { trg.push(K.alpha(hid > 60 ? hid : -16, g, 0, 0)); trg.push(K.alpha(seen0, g, 1, 0.08)); }
      if (seen1 < xEnd) trg.push(K.alpha(seen1 - 20, g, 0, 0.07));
    }
    return this.moves = trg.length - n0;
  }
}
module.exports = { Drum };
