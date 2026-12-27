// tools/drum.js -- a round thing in the middle of the screen that TURNS as he runs (the turning tower, TOWERS.md A), as a kit any level can use.
// The play is an ordinary run to the right. The turn is a drawing: everything is cut into upright slices W wide, and each slice slides so
// that it stands where a round wall would show it: r sin(angle) from the axis instead of R angle. Under him (angle 0) that is no shift at
// all, so what he touches is where it is drawn.
//   const D = new Drum({ trg, out, group: c.group, tAt: c.tAt, W: 30, xEnd, turns: [{ a, b, R: 305 }] });
//   D.on(k, d, g => rect(..., g))      draws on slice k at radius R + d (d = +13 stands out of the wall, -100 = a thinner tower)
//   SEES: { [d]: angle }               things at R + d are shown up to this angle only (1.22 = to the edge of the wall)
//   D.turn()                           writes the moves, after everything is drawn. A slice met during a speed change moves in small steps
// ONLY A STRETCH TURNS (Evgeni 2026-12-23: "we can't have all the level rotating ... some rotation in some bigger paths, as a feature").
// turns = the stretches, a..b in x. What stands outside them is an ordinary flat level and costs no move at all (g is null there). The
// tower comes in like any building; when he reaches a its front is under him and it stays there and turns; from b on it stands still again
// and goes by. The flat street in front of it hides both changes, as it touches the round wall exactly under him.
// timed from the run itself (tAt = the time he is at x), so the picture is right at any speed.
"use strict";
const K = require("./scenekit.js");
const f3 = v => +v.toFixed(3);
class Drum {
  constructor(o) { Object.assign(this, { TILT: 0.1, A0: 1.6, RATE: 2.82, SEE: 1.22, SEES: {} }, o); this.turns = this.turns || [{ a: 0, b: this.xEnd, R: this.R }]; this.g = new Map(); this.moves = 0; }
  // the stretch that column X turns in (null = flat), and the place of the axis when he is at px
  // wide = the wall itself: it also has the sides he sees before the turn starts and after it ends
  of(X, wide) { const m = wide ? 1.6 : 0; return this.turns.find(w => X >= w.a - m * w.R && X <= w.b + m * w.R) || null; }
  axis(w, px) { return Math.max(w.a, Math.min(w.b, px)); }
  slice(X) { return Math.floor(X / this.W); }
  mid(k) { return (k + 0.5) * this.W; }
  // the shift a thing of column X needs when he is at px, at radius R + d
  shift(X, px, d, w = this.of(X)) { if (!w) return [0, 0]; const { A0, TILT } = this, R = w.R, a = Math.max(-A0, Math.min(A0, (X - this.axis(w, px)) / R)); return [R * (Math.sin(a) - a) + d * Math.sin(a), R * TILT * (1 - Math.cos(a))]; }
  on(k, d, fn, wide) { const X = this.mid(k), w = this.of(X, wide); if (!w) { fn(null); return null; } d = Math.round(d); const id = k + "|" + d + (wide ? "w" : ""); let q = this.g.get(id); if (!q) this.g.set(id, q = { k, d, X, w, g: this.group(), objs: [] }); const n = this.out.length; fn(q.g); for (let i = n; i < this.out.length; i++) q.objs.push(this.out[i]); return q; }
  // is his speed the same all the way from a to b
  even(a, b) { const { tAt } = this, t = tAt(b) - tAt(a), m = tAt((a + b) / 2) - tAt(a), q = tAt(a + (b - a) / 4) - tAt(a); return Math.abs(m - t / 2) < 0.012 && Math.abs(q - t / 4) < 0.012; }
  turn() {
    const { W, trg, A0, RATE, TILT, SEE, xEnd, tAt } = this, n0 = trg.length;
    for (const q of this.g.values()) {
      const { X, g, d, w } = q, R = w.R, A = R * (A0 - Math.sin(A0)), H = R * TILT, HP = R * Math.PI / 2, see = d > 0 ? this.SEES[d] || SEE : Math.min(SEE, Math.asin(1 - W / 2 / (R + d))), seen0 = X - R * see, seen1 = X + R * see, from = X - A0 * R, to = X + A0 * R, b1 = Math.min(w.b, xEnd);
      const smooth = X - 2 * A0 * R >= Math.max(4, w.a) && to <= b1 && this.even(Math.max(0, X - 2 * A0 * R), to);
      let [sx, sy] = smooth ? [-2 * A + d, H] : this.shift(X, Math.max(w.a, from), d, w);
      const sx0 = sx; for (const o of q.objs) { o.x = f3(o.x + sx); o.y = f3(o.y + sy); }
      const go = (x, dx, dy, len, e, r) => { if (x < xEnd) trg.push(K.move(x, g, f3(dx), f3(dy), f3(tAt(x + len) - tAt(x)), e, r)); };
      if (smooth) { go(X - 2 * A0 * R, 2 * A, 0, 2 * A0 * R, 1, RATE); go(X - HP, 0, -H, HP, 15); if (d) go(X - HP, -2 * d, 0, 2 * HP, 13); go(X, A, 0, A0 * R, 2, RATE); go(X, 0, H, HP, 14); }
      else { const a = Math.max(w.a, from), b = Math.min(b1, to), m = Math.max(3, Math.ceil((b - a) / 45)), t = x => tAt(Math.max(0, x)); for (let i = 0; i < m && b > a; i++) { const p0 = a + (b - a) * i / m, p1 = a + (b - a) * (i + 1) / m, [bx, by] = this.shift(X, p1, d, w); trg.push(K.move(p0 <= 0 ? -5 : p0, g, f3(bx - sx), f3(by - sy), f3(t(p1) - t(p0)), 0, 2)); sx = bx; sy = by; } }
      // behind the edge = not there. The ones in front when the tower comes in are there from the start, the last ones stay on it
      // (hidden while it is still out of the view, 370 units to his right, wherever its first shift has put it)
      const hid = X - Math.max(R * 2.3, 372 - sx0); if (seen0 > w.a) { trg.push(K.alpha(hid > w.a ? hid : w.a > 700 ? w.a - 690 : -16, g, 0, 0)); trg.push(K.alpha(seen0, g, 1, 0.08)); }
      if (seen1 < b1) trg.push(K.alpha(seen1 - 20, g, 0, 0.07));
    }
    return this.moves = trg.length - n0;
  }
}
module.exports = { Drum };
