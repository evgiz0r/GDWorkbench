// tools/looks/papercut.js -- PAPERCUT: a paper theatre. Every structure is a stack of cut sheets, one set back behind the other, each
// throwing a soft shadow on the next; deep inside, paper waves roll. Hills, sun and clouds are sheets too.
"use strict";
const crest = (S, x0, x1, y, amp, len, th, c, z, zo, a) => { const n = Math.max(2, Math.round((x1 - x0) / (len / (len > 200 ? 12 : 6)))), f = x => y + Math.sin(x / len * Math.PI * 2) * amp; for (let i = 0; i < n; i++) { const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n; S.bar(xa, f(xa), xb, f(xb), th, c, z, zo, a); } };
const wave = (S, x0, x1, yb, y, amp, len, c, z, zo, a) => { // a sheet with a scalloped top edge
  const n = Math.max(2, Math.round((x1 - x0) / (len / (len > 200 ? 12 : 6)))); for (let i = 0; i < n; i++) { const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n, f = x => y + Math.sin(x / len * Math.PI * 2) * amp, ya = f(xa), yb2 = f(xb), lo = Math.min(ya, yb2);
    S.box(xa - 0.4, yb, xb + 0.4, lo, c, z, zo, a); if (Math.abs(ya - yb2) > 0.8) S.poly(ya > yb2 ? [[xa, lo - 0.4], [xb, lo - 0.4], [xa, ya]] : [[xa, lo - 0.4], [xb, lo - 0.4], [xb, yb2]], c, z, zo, a); } };
module.exports = {
  name: "papercut", about: "a paper theatre: stacked cut sheets with shadows, waves of paper rolling deep inside, folded cone spikes, pinwheel saws, paper hills and sun",
  palettes: [
    m => ({ bg: [252, 190, 150], sky: [252, 190, 150], sun: [255, 236, 196], sun2: [255, 214, 170], h1: [240, 152, 128], h2: [214, 116, 112], h3: [172, 84, 100], s1: [226, 158, 130], s2: [204, 122, 112], s3: [176, 90, 96], ws: [18, 32, 54], ws2: [178, 80, 78], ws3: [204, 124, 88], cloud: [255, 224, 196], shade: { rgb: [60, 16, 40], opacity: 0.3 },
      p1: [58, 96, 124], p2: [44, 76, 106], p3: [32, 57, 86], p4: [22, 41, 66], w1: [232, 116, 96], w2: [246, 164, 110], w3: [255, 214, 150], lip: [150, 196, 206], hz: [26, 14, 26], hz2: [66, 34, 50], hzRim: [255, 252, 242], pin: [214, 40, 62], fleck: [255, 244, 222] }),
    m => ({ bg: [44, 52, 96], sky: [44, 52, 96], sun: [246, 240, 214], sun2: [110, 116, 164], h1: [60, 72, 122], h2: [42, 54, 98], h3: [28, 38, 74], s1: [34, 40, 78], s2: [46, 56, 98], s3: [32, 42, 78], ws: [58, 20, 38], ws2: [40, 94, 108], ws3: [74, 142, 142], cloud: [84, 94, 146], shade: { rgb: [6, 8, 30], opacity: 0.42 },
      p1: [206, 98, 84], p2: [170, 72, 74], p3: [128, 50, 64], p4: [84, 32, 52], w1: [58, 128, 140], w2: [104, 178, 170], w3: [196, 226, 196], lip: [255, 190, 150], hz: [12, 10, 26], hz2: [48, 40, 70], hzRim: [255, 252, 242], pin: [255, 196, 70], fleck: [255, 230, 200] }),
  ],
  sky(S) {
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); S.disk(a + (b - a) * 0.7, 250, 120, "sun2", "B5", 1); S.disk(a + (b - a) * 0.7, 250, 86, "sun", "B5", 2); });
    const hills = (par, z, zo, col, dark, y, amp, len) => S.layer(par, z, (a, b) => { crest(S, a, b, y + 1, amp, len, 13, dark, z, zo); wave(S, a, b, -260, y, amp, len, col, z, zo + 1); });
    S.layer(0.9, "B5", (a, b) => { for (let x = a + 60; x < b; x += 260 + S.R() * 120) { const y = 230 + S.R() * 170, w = 46 + S.R() * 40; for (const [dx, dy, r, k] of [[-w * 0.6, 0, 18], [0, 7, 26], [w * 0.55, 1, 20]]) S.disk(x + dx, y + dy, r, "cloud", "B5", 5); S.box(x - w * 0.6 - 18, y - 18, x + w * 0.55 + 20, y - 2, "cloud", "B5", 5); S.box(x - 1, y + 20, x, 700, "cloud", "B5", 4); } });
    hills(0.84, "B5", 8, "h1", "s1", 150, 46, 520); hills(0.7, "B4", 1, "h2", "s2", 84, 40, 390); hills(0.5, "B3", 1, "h3", "s3", 16, 30, 300);
  },
  structures(S) {
    for (const C of S.comps) { S.fill(C, "p3", "T1", 0);
      for (const p of S.panels(C, { minW: 2, minH: 2, maxW: 14, maxH: 6, inset: 15 })) { const h = p.y1 - p.y0, x0 = p.x0 - 1, x1 = p.x1 + 1; if (h < 20) continue; S.box(p.x0 - 5, p.y0 - 5, p.x1 + 5, p.y1 + 5, "p4", "T1", 0.2);
        [["w1", 0.72, 13, 120, 0], ["w2", 0.5, 11, 92, 1], ["w3", 0.26, 9, 74, 0]].forEach(([c, k, amp, len, d], i) => { const g = this.roll[i], y = p.y0 + h * k, A = Math.min(amp, h * 0.14); crest(S, x0, x1, y + 1, A, len, 7, ["ws", "ws2", "ws3"][i], "T1", 0.3 + i * 0.2, { g }); wave(S, x0, x1, p.y0 - 5, y, A, len, c, "T1", 0.4 + i * 0.2, { g }); }); S.frame(p, 15, 13, "p3", "T1", 1.5); } }
    S.lines([[2, 4, "lip", "T1", 2.9], [8, 8.2, "p1", "T1", 2.6], [17, 10.2, "p2", "T1", 2.2], [25.5, 7.2, "p3", "T1", 1.8]]);
    S.lines([[13.6, 4, "shade", "T1", 2.3], [23.4, 4, "shade", "T1", 1.9], [30.6, 4, "shade", "T1", 1.6]], {});
    this.roll.forEach((g, i) => S.osc(g, i % 2 ? 11 : -11, i === 1 ? 3 : -2, S.period * (i === 1 ? 2 : 3), i * 0.4));
  },
  get roll() { return this._r; },
  begin(S) { this._r = [S.group(), S.group(), S.group()]; },
  walls(S) { for (const c of S.curves) { S.wallFill(c, "p4", "T1", -1); S.strip(c, 0, 4, "lip", "T1", 2.9); S.strip(c, 4, 13, "p1", "T1", 2.6); S.strip(c, 13, 17, "shade", "T1", 2.3); S.strip(c, 12, 25, "p2", "T1", 2.2); S.strip(c, 25, 29, "shade", "T1", 1.9); S.strip(c, 24, 40, "p3", "T1", 1.8); S.strip(c, 40, 45, "shade", "T1", 1.6); [["w1", 0], ["w2", 1], ["w3", 2]].forEach(([k, i]) => S.wallFill(c, k, "T1", 0.4 + i * 0.1, 58 + i * 26)); } },
  spikes(S) {   // a folded cone: one side in the light, one in the dark, its shadow on the sheet behind
    for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h, lit = s.u[0] >= 0 ? -1 : 1;
      S.poly([L(-w - 0.5, 0), L(w + 0.5, 0), L(0, h + 2.4)], "hzRim", "T2", 0); S.poly([L(-w + 3.6, 1.2), L(w - 3.6, 1.2), L(0, h - 5)], "hz", "T2", 1);
      S.poly([L(lit * 1.5, 1.2), L(lit * (w - 3.6), 1.2), L(0, h - 5)], "hz2", "T2", 2); S.poly([L(lit * (w - 9.5), 1.2), L(lit * (w - 3.6), 1.2), L(lit * 1.2, h * 0.52)], "pin", "T2", 3); }
  },
  saws(S) {   // a paper pinwheel: eight blades folded over, light side and dark side, on a pin
    for (const s of S.saws) S.wheel(s.x, s.y, 210, () => { const r = s.r * 1.46, P = (q, a) => [s.x + Math.cos(a) * q, s.y + Math.sin(a) * q]; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; S.poly([P(0, a), P(r, a), P(r * 0.7, a + 0.78)], "hzRim", "T2", 0); S.poly([P(0, a), P(r * 0.84, a + 0.06), P(r * 0.6, a + 0.7)], k % 2 ? "pin" : "hz", "T2", 0.3); } S.disk(s.x, s.y, r * 0.2, "hzRim", "T2", 0.5); S.disk(s.x, s.y, r * 0.1, "hz", "T2", 0.6); });
  },
  react(S) { for (const l of S.lands) S.throw(l, dir => { for (let k = 0; k < 3; k++) { const x = l.x + dir * (8 + k * 6), y = l.y + l.side * (3 + k * 3), w = 5 - k; S.poly([[x, y], [x + dir * w, y + 1], [x + dir * w * 0.4, y + l.side * w]], k === 1 ? "w2" : "fleck", "T3", 1); } }, { dx: 24, dy: 18, secs: 0.55 }); },
};
