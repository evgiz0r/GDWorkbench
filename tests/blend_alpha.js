// node tests/blend_alpha.js
// GD adds a blending object at its opacity SQUARED (lib/look.js blendAlpha; VISUALS.md "Blending at part opacity"). The numbers are
// the ball gate's light column in Night Slalom's first GD run (2026-12-22, 3.4 s, the red channel), next to what the viewer's rule gives.
"use strict";
const L = require("../lib/look.js").LOOK; let bad = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const base = [79, 109, 169], light = [255, 140, 70], add = (ops, i) => Math.min(255, base[i] + ops.reduce((a, o) => a + light[i] * L.blendAlpha(o), 0));
for (const [ops, i, game, tol] of [[[0.1], 0, 81, 4], [[0.1, 0.2], 0, 90, 5], [[0.1, 0.2, 0.75], 0, 235, 6], [[0.1, 0.2, 0.75], 1, 199, 8], [[0.1, 0.2, 0.75], 2, 218, 8]])
  ok(Math.abs(add(ops, i) - game) <= tol, "opacity " + ops.join(" + ") + ", channel " + "rgb"[i] + ": game " + game + ", ours " + add(ops, i).toFixed(0));
for (const g of [0, 0.03, 0.5, 1]) ok(Math.abs(L.blendAlpha(L.glowOpacity(g)) - g) < 0.002, "glowOpacity(" + g + ") adds " + L.blendAlpha(L.glowOpacity(g)).toFixed(3));
// what drawFlat hands the canvas
const ctx = { globalAlpha: 1, globalCompositeOperation: "source-over", save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, beginPath() {}, rect() {}, ellipse() {}, arc() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() { this.seen = [this.globalAlpha, this.globalCompositeOperation]; } };
const o = { id: 211, x: 0, y: 0, rot: 0, props: { 21: "7" } }, st = b => ({ colors: { 7: [255, 0, 0] }, opacity: { 7: 0.5 }, blend: { 7: b } });
try { L.drawFlat(ctx, o, st(true), ["sq", 30, 30]); ok(ctx.seen && ctx.seen[0] === 0.25 && ctx.seen[1] === "lighter", "drawFlat, blending at 0.5: alpha " + (ctx.seen || [])[0]);
  L.drawFlat(ctx, o, st(false), ["sq", 30, 30]); ok(ctx.seen[0] === 0.5, "drawFlat, plain at 0.5: alpha " + ctx.seen[0]); } catch (e) { ok(false, "drawFlat: " + e.message); }
process.exit(bad ? 1 : 0);
