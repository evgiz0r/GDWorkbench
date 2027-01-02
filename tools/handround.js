#!/usr/bin/env node
// The hand's round, by itself.  Usage: node tools/handround.js <spec.json> --route r.json [--write] [--skip camplan,mustplay] [--only ...]
//
// Evgeni 2026-12-23, after the full Hellgate was gone over by hand: "i dont want everything local patches and to iterate. I want everything
// that we are doing again to be for everyone for later". This runs the same tools, in the order that worked there, on any BUILT spec with
// its route: holes and wave pits at joins, saws set in a roof's own row, pockets nobody can enter, corners that only touch, curved walls
// cut short, no spike with a short gap before a raised block, fair ways into each mode, no part a player can sit out or ride over, a click in every join over 1.0 s without one, portals apart, and a camera that shows the next target. Each step works on a copy
// and is kept only when the route still clears the whole level and no mode change got worse (tools/transitions.js); else what it
// added round the worse change goes out, and if that is not enough the whole step is dropped and said so. Nothing moves in time. typebuild --run does it on every new level (brief "handRound": false = off).
// Test: node tests/handround.js.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const T = f => path.join(__dirname, f);
const STEPS = [
  ["holes", (s, r) => [T("joinseal.js"), s, "--route", r, "--write"]],
  ["pits", (s, r) => [T("joinseal.js"), s, "--route", r, "--pits", "--write"]],
  ["over the picture", (s, r) => [T("rideover.js"), s, "--route", r, "--write"]],
  ["saw rows", s => [T("sawblock.js"), "--row", s]],
  ["pockets", (s, r) => [T("sealedhaz.js"), "--built", s, "--route", r, "--write"]],
  ["spikes at steps", (s, r) => [T("stepspike.js"), s, "--route", r, "--write"]],
  ["fair doors", (s, r) => [T("gateopen.js"), s, "--route", r, "--write"]],
  ["must play", (s, r) => [T("mustplay.js"), s, "--route", r, "--write"]],
  ["clicks in joins", (s, r) => [T("handpolish.js"), s, "--route", r, "--joins", "1.0"]],   // (1.0 since 2026-12-23, Evgeni: "those joins just look like cost a lot of clicks that we could have"; before 1.4, his rule: at most 1.4 s with no click across a change; GDLM 130 had 1.6 s twice)
  ["slots", (s, r) => [T("roofpocket.js"), s, "--route", r, "--write"]],
  ["corners", (s, r) => [T("cornerpinch.js"), s, "--route", r, "--write"]],
  ["curved walls", (s, r) => [T("curvejoin.js"), s, "--route", r, "--write"]],
  ["portal stacks", (s, r) => [T("portalstack.js"), s, "--route", r, "--write"]],
  ["portals caught", (s, r) => [T("gatecatch.js"), s, "--route", r, "--write"]],   // after the stacks: they may move or hide one
  ["loose hazards", (s, r) => [T("loosehaz.js"), s, "--route", r, "--write"]],   // a saw in a portal's ring, a spike on nothing (GDLM 141, 2027-01-02)
  ["over it again", (s, r) => [T("rideover.js"), s, "--route", r, "--write"]],   // (a fair door opened a roof after the first look: a wave held from its gate rode 6 s over GDLM 130, 2026-12-23)
  ["join clicks again", (s, r) => [T("handpolish.js"), s, "--route", r, "--joins", "1.0"]],   // (portals moved apart leave room for a click the first look had none for: 1.75 s into the lab's cube, 2026-12-23)
  ["bare floors", (s, r) => [T("slidefloor.js"), s, "--route", r, "--write"]],   // flies the route calmly first: what a person's flight lies down on, the mended one never touched (GDLM 141, 2027-01-02)
  ["camera", (s, r) => [T("camplan.js"), s, "--route", r, "--write"]],
  ["screen edge", (s, r) => [T("camplan.js"), s, "--route", r, "--edges", "--write"]],
];
// {done, bad}: does the route clear, and how many mode changes give no grace
function state(spec, route) {
  const { GD } = require("./io.js"), MK = require("./make.js"), log = console.log; let level; console.log = () => {};
  try { level = MK.build(JSON.parse(fs.readFileSync(spec, "utf8")), spec).level; } finally { console.log = log; }
  const R = JSON.parse(fs.readFileSync(route, "utf8")), ev = R.events || R, w = GD.playWorld(GD.makeWorld(level.objects, level.header)), run = GD.run(w, ev);
  if (!run.done) return { done: false, bad: 0, end: run.path.length };
  const bad = require("./transitions.js").routeChecks(GD, w, ev, run.path, { secs: 0.5 }).filter(q => q.fail);
  return { done: true, bad: bad.length, at: bad.map(q => q.x), end: run.path.length };
}
// what a step ADDED round a mode change it made worse goes out again, the rest of its work stays (2026-12-23: 99 blocks at 27 joins of the
// full Hellgate were dropped for one bad change)
function spare(cur, keep, was, now) {
  const colOf = e => Array.isArray(e) && e[0] !== "pattern" && typeof e[1] === "number" ? e[1] : null, worse = now.at.filter(c => !was.at.some(d => Math.abs(c - d) < 2)); if (!worse.length) return 0;
  const old = new Map(); for (const e of JSON.parse(keep).objects) { const k = JSON.stringify(e); old.set(k, (old.get(k) || 0) + 1); }
  const S = JSON.parse(fs.readFileSync(cur, "utf8")); let n = 0;
  S.objects = S.objects.filter(e => { const k = JSON.stringify(e), left = old.get(k) || 0; if (left) { old.set(k, left - 1); return true; } const c = colOf(e); if (c == null || !worse.some(w => c > w - 10 && c < w + 16)) return true; n++; return false; });
  if (n) require("./specjson.js").write(cur, S); return n; }
function round(specFile, routeFile, o) {
  o = o || {}; const dir = fs.mkdtempSync(path.join(os.tmpdir(), "handround-")), cur = path.join(dir, "spec.json"), out = [];
  fs.copyFileSync(specFile, cur);
  // every step and every look at the result in one warm worker (tools/inproc.js), not a new node each time: 83 -> 39 s on Hellgate 1:34
  const P = require("./inproc.js").pool({ timeoutMs: (o.stepS || 240) * 1000, env: { GDLM_HEAVY: "off", GDLM_HEAVY_PIN: "0" } });
  const stateNow = () => { const q = P.call(__filename, "state", [cur, routeFile]); if (!q.value) throw new Error("the look at the level failed: " + String(q.error).slice(0, 300)); return q.value; };
  try { return steps(); } finally { P.close(); }
  function steps() {
  let was = stateNow();
  if (!was.done) { fs.rmSync(dir, { recursive: true }); return { ok: false, why: "the route does not clear before the round", steps: [] }; }
  for (const [name, args] of STEPS) {
    if ((o.skip || []).includes(name) || (o.only && !o.only.includes(name))) continue;
    const keep = fs.readFileSync(cur), keepR = fs.readFileSync(routeFile), t = Date.now();
    const [tool, ...rest] = args(cur, routeFile), r = P.run(tool, rest);
    const last = ((r.stdout || "").trim().split("\n").pop() || (r.stderr || "").trim().split("\n").pop() || "").slice(0, 160), secs = Math.round((Date.now() - t) / 1000);
    let verdict = "nothing to do";
    if (r.status == null) { fs.writeFileSync(cur, keep); fs.writeFileSync(routeFile, keepR); verdict = "dropped: over its time"; }
    else if (!fs.readFileSync(cur).equals(keep)) { let now = stateNow(), out1 = 0;
      if (now.done && now.bad > was.bad && fs.readFileSync(routeFile).equals(keepR)) { out1 = spare(cur, keep, was, now); if (out1) now = stateNow(); }
      if (!now.done || now.bad > was.bad) { fs.writeFileSync(cur, keep); fs.writeFileSync(routeFile, keepR); verdict = now.done ? `dropped: ${now.bad - was.bad} mode change(s) got worse` : "dropped: the route dies"; }
      else { verdict = out1 ? `kept, ${out1} out` : "kept"; was = now; } }
    out.push({ name, verdict, secs, last }); if (o.log) o.log(out[out.length - 1]);
  }
  const changed = out.some(q => /^kept/.test(q.verdict)); if (changed && o.write) fs.copyFileSync(cur, specFile);
  fs.rmSync(dir, { recursive: true }); return { ok: true, changed, bad: was.bad, steps: out };
  }
}
if (require.main === module) {
  const A = process.argv.slice(2), at = f => { const i = A.indexOf(f); return i < 0 ? null : A[i + 1]; }, list = f => at(f) ? at(f).split(",") : null;
  if (!A[0] || !at("--route")) { console.log("usage: node tools/handround.js <spec.json> --route r.json [--write] [--skip a,b] [--only a,b]"); process.exit(2); }
  const q = round(A[0], at("--route"), { write: A.includes("--write"), skip: list("--skip") || [], only: list("--only"), log: s => console.log(`${s.verdict.padEnd(16)} ${s.name.padEnd(17)} ${String(s.secs).padStart(3)} s  ${s.last}`) });
  console.log(q.ok ? `${q.steps.filter(s => /^kept/.test(s.verdict)).length} step(s) kept, ${q.bad} mode change(s) without grace${A.includes("--write") ? "" : " (not written)"}` : "!! " + q.why); process.exit(q.ok ? 0 : 1);
}
module.exports = { round, state, STEPS };
