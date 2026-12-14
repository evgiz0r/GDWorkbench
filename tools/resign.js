#!/usr/bin/env node
// tools/resign.js -- swap an old end sign in a BUILT level for today's (Evgeni 2026-12-04: "remove Claude and AI from descriptions
// and sign, just keep the GDWorkbench"; 2026-12-13: the released levels still show "with Claude" in their end sign).
//
//   node tools/resign.js <level.gdlvl> [...]            report: which levels carry an old sign
//   node tools/resign.js <level.gdlvl> --fix [--out f]  replace it (in place unless --out)
//
// The old overlay sign (signature.js overlay() with text2 "with Claude" and the Claude spark badge) is found by its words: the
// 914 text "with Claude" and its group G (every object of the sign carries G). Its placement is read back from the objects --
// x0 (the fade-in alpha trigger), secs (the camera lock's time - 30), the scale (the big line's text scale / 0.86), cx and base
// (the big line's place), opacity, the channel block (the big line's colour = CH.text) -- and overlay() draws today's sign at the
// same spot, timing and channels, in the same group. Gameplay objects are never touched (only objects in group G go).
"use strict";
const IO = require("./io.js"), SIG = require("./signature.js");
const b64 = s => Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
const groupsOf = o => String((o.props && o.props[57]) || "").split(".").filter(Boolean).map(Number);

function find(level) {
  const objs = level.objects, texts = objs.filter(o => o.id === 914 && o.props && o.props[31]);
  const old = texts.find(o => /with claude/i.test(b64(o.props[31])));
  if (!old) return null;
  const G = groupsOf(old)[0];
  const big = texts.find(o => groupsOf(o).includes(G) && /MADE BY/i.test(b64(o.props[31])));
  if (!big) return { G, err: "no MADE BY line in the sign's group" };
  const alphas = objs.filter(o => o.id === 1007 && +o.props[51] === G).sort((a, b) => a.x - b.x);
  const lock = objs.find(o => o.id === 901 && +o.props[51] === G && o.props[141] === "1");
  const fadeIn = alphas.find(o => +o.props[35] > 0);
  if (!fadeIn || !lock) return { G, err: "no fade-in / camera lock for the sign" };
  const sc = +big.props[32] / 0.86, base = big.y - 146 * sc, x0 = fadeIn.x, secs = +lock.props[10] - 30;
  return { G, sc, base, cx: big.x, x0, secs, opacity: +fadeIn.props[35], ch0: +big.props[21] - 0 /* CH.text = ch0 + index of "text" */,
    textStr: b64(big.props[31]), count: objs.filter(o => groupsOf(o).includes(G)).length };
}

function fix(level) {
  const f = find(level);
  if (!f || f.err) return f;
  const NAMES_TEXT = SIG.channelsOf({}).CH.text - 976;   // where "text" sits in the channel block
  const ch0 = f.ch0 - NAMES_TEXT;
  const H = 168, cam = f.base - (227 - 12) + H * f.sc;   // overlay(): base = cam + (227 - 12) - H * sc
  const fresh = SIG.overlay({ ch0, scale: f.sc, secs: f.secs, opacity: f.opacity, group0: f.G - 5, cam, dx: f.cx - f.x0,
    text: f.textStr, endX: 1, tOfX: () => f.secs + 1, xOfT: () => f.x0 });
  const keep = level.objects.filter(o => !groupsOf(o).includes(f.G) && !(o.id === 1007 && +o.props[51] === f.G) && !(o.id === 901 && +o.props[51] === f.G));
  const dropped = level.objects.length - keep.length;
  level.objects = keep.concat(fresh.map(o => { o.props = Object.assign({}, o.props); delete o.props[155]; return o; }));
  // the header keeps its channels: today's sign uses a subset of the old one's (checked below), so its colours stay the level's own
  return Object.assign(f, { dropped, added: fresh.length });
}

module.exports = { find, fix };

if (require.main === module) {
  const a = process.argv.slice(2), doFix = a.includes("--fix"), oi = a.indexOf("--out"), out = oi >= 0 ? a[oi + 1] : null;
  const files = a.filter((x, i) => !x.startsWith("--") && a[i - 1] !== "--out");
  if (!files.length) { console.log("usage: node tools/resign.js <level.gdlvl> [...] [--fix] [--out f]"); process.exit(1); }
  for (const file of files) {
    const R = IO.readGdlvl(file), r = doFix ? fix(R.level) : find(R.level);
    if (!r) { console.log(`${file}: no old sign`); continue; }
    if (r.err) { console.log(`${file}: OLD SIGN in group ${r.G}, not replaced: ${r.err}`); continue; }
    console.log(`${file}: OLD SIGN ("with Claude") in group ${r.G}, ${r.count} objects at x ${Math.round(r.cx)}, scale ${r.sc.toFixed(2)}` +
      (doFix ? ` -> replaced (-${r.dropped} +${r.added})` : ""));
    if (doFix) IO.writeGdlvl(out || file, R.rec, R.level);
  }
}
