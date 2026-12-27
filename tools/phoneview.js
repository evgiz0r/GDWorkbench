// node tools/phoneview.js <level.gdlvl ...> [--from s --to s] [--max 20] [--jumps]   -- what only a phone sees
//
// GD keeps the height of its picture and lets the width go with the screen: a 16:9 screen shows 569 units, a 20:9 phone 711. Whatever a level
// parks, hides or puts together "just out of the view" of a 16:9 screen is in the picture on a phone (Evgeni 2026-12-27, Singularity Race on the
// phone: "when the tower spins, I see some flashing ... as if something is not deleted properly": slices of the round wall, hidden 372 units to
// the right of him). In the two strips a phone shows and a 16:9 screen does not:
//   GONE     a drawing that is there and is switched off at once
//   POPS     a drawing that is switched on at once
//   SHORT    a see-through sheet as high as the picture (a storm, a dimmer) that ends inside it: a dark box in the middle ("we don't see the full screen")
//   JUMPS    a drawing put somewhere else at once: only with --jumps, as things that loop past in the distance do it all the time
// A figure drawn in turns (one picture off, the next one on, same place and time) is no finding. Pieces that change together are one finding; under AREA units^2 together, or bigger than the view, are left out. A soft fade (0.2 s+) is fine.
// Walks the level's own run through tools/sceneview.js ten times a second. rules.js "phone view"; test: node tests/phoneview.js.
"use strict";
const CAM = require("../lib/camera.js"), DT = 0.1, AREA = 4000, HARD = 0.5, FAR = 60;
// P = tools/sceneview.js prepare(level)
function check(P, o = {}) {
  const half = o.half || CAM.PHONE_HW, out = [], t1 = Math.min(o.to || 1e9, P.endT - 0.3); let was = null;
  const put = (kind, t, side, e, by) => { const a = 4 * e.w * e.h * e.a; let q = out.find(f => f.kind === kind && f.side === side && t - f.last < 0.35); if (!q) out.push(q = { kind, side, t: +t.toFixed(2), last: t, n: 0, area: 0, groups: new Set(), y: 0, dx: 0 });
    q.last = t; q.n++; q.area += a; q.y += e.q.y * a; q.dx += by * a; for (const g of P.V.groups[e.i] || []) q.groups.add(g); };
  for (let t = o.from || 0; t <= t1; t += DT) {
    const st = P.state(t), v = P.view(t, st), z = Math.max(0.2, st.zoom || 1), cx = (v.x0 + v.x1) / 2, hw = half / z, h16 = (v.x1 - v.x0) / 2, wide = Object.assign({}, v, { x0: cx - hw, x1: cx + hw });
    const now = new Map(); for (const e of P.inView(t, st, wide)) if (e.w < h16 && e.h < h16) now.set(e.i, Object.assign(e, { off: e.q.x - cx }));
    // whole in the strip = the 16:9 screen shows nothing of it, the phone most of it
    const strip = (e, k = 1) => Math.abs(e.off) - e.w > h16 - 2 && Math.abs(e.off) < hw - 6 * k && e.q.y < v.y1 - 4 && e.q.y > v.y0 + 4, side = e => e.off < 0 ? "left" : "right";
    if (was) {
      for (const [i, e] of was) { const q = now.get(i); if (e.a < HARD || !strip(e, 2)) continue; const a = q ? q.a : P.alphaOf(i, st);
        if (e.a - a >= HARD) put("GONE", t, side(e), e, e.off); else if (q ? Math.hypot(q.q.x - e.q.x, q.q.y - e.q.y) > FAR : false) put("JUMPS", t, side(e), e, e.off); }
      for (const [i, e] of now) if (e.a >= HARD && strip(e, 2) && !was.has(i)) { const a = P.alphaOf(i, o.prev); if (e.a - a >= HARD) put("POPS", t, side(e), e, e.off); }
    }
    const sheets = new Map(), ops = P.opacities(t); for (const [i, e] of now) if (e.w >= 30 && e.h >= 30 && !(e.q.rot % 90)) { const op = ops[+(e.q.props || {})[21]], al = e.a * (op == null ? 1 : op); if (al < 0.08 || al > 0.95) continue; const k = [e.q.id, (e.q.props || {})[21], e.z, e.q.sx].join(); let r = sheets.get(k); if (!r) sheets.set(k, r = { l: 1e9, r: -1e9, a: 0, e, g: P.V.groups[i] || [] }); r.l = Math.min(r.l, e.off - e.w); r.r = Math.max(r.r, e.off + e.w); r.a += 4 * e.w * Math.max(0, Math.min(v.y1, e.q.y + e.h) - Math.max(v.y0, e.q.y - e.h)); }
    for (const r of sheets.values()) if (r.a > 0.9 * (r.r - r.l) * (v.y1 - v.y0) && r.r - r.l > 1.4 * h16 && r.l > -hw + 4 && r.r < hw - 4) { const q = out.find(f => f.kind === "SHORT" && t - f.last < 0.35); if (q) q.last = t; else out.push({ kind: "SHORT", side: `${Math.round(r.l)} to ${Math.round(r.r)}`, t: +t.toFixed(2), last: t, n: 1, area: AREA, groups: new Set(r.g), y: 0, dx: 0, hw: Math.round(hw) }); }
    was = now; o.prev = st;
  }
  const turns = q => out.some(f => f !== q && f.side === q.side && (f.kind === "GONE") !== (q.kind === "GONE") && f.kind !== "SHORT" && f.kind !== "JUMPS" && f.t < q.last + 0.25 && f.last > q.t - 0.25 && f.area > q.area / 2);
  return out.filter(q => q.area >= AREA && (q.kind !== "JUMPS" || o.jumps) && (q.kind === "SHORT" || q.kind === "JUMPS" || !turns(q))).map(q => Object.assign(q, { y: Math.round(q.y / q.area), dx: Math.round(q.dx / q.area), area: Math.round(q.area), secs: +(q.last - q.t).toFixed(1) }));
}
const say = q => q.kind === "SHORT" ? `SHORT ${q.t} s to ${(q.t + q.secs).toFixed(1)} s: a sheet from ${q.side}, the phone sees -${q.hw} to ${q.hw}, groups ${[...q.groups].slice(0, 6).join(" ")}` : `${q.kind} ${q.t} s${q.secs > 0.15 ? " to " + (q.t + q.secs).toFixed(1) + " s" : ""}, ${q.side} (${q.dx} from the middle, y ${q.y}): ${q.n} pieces, groups ${[...q.groups].slice(0, 6).join(" ")}`;
module.exports = { check, say };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, files = a.filter((q, i) => !q.startsWith("--") && !(a[i - 1] || "").startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  let bad = 0; const SV = require("./sceneview.js");
  for (const f of files) { const r = check(SV.prepare(f), { from: +opt("--from") || 0, to: +opt("--to") || 0, jumps: a.includes("--jumps") }); bad += r.length;
    console.log(`${f}: ${r.length ? r.length + " finding(s) on a 20:9 phone" : "nothing pops or vanishes at the sides of a 20:9 phone"}`); r.slice(0, +opt("--max") || 20).forEach(q => console.log("  " + say(q))); }
  process.exit(bad ? 1 : 0);
}
