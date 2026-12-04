// node tests/release_desc.js -- (no link GD would censor as ***: tools/signature.js linkish) the description a level goes out with (tools/signature.js release, used by install.js):
// player text + signature + the welcome page link (knowledge/public_links.json; the repo line when it is null) + the credit
// line, at most GD's ~180 characters, applied once; a song credit "(CC ...)" in the player's text survives the cut.
"use strict";
const assert = require("assert");
const S = require("../tools/signature.js");
const URL = "https://github.com/evgiz0r/GDWorkbench";
const cases = ["", "A fiery run through the gate.", "Old -- Made by Claude (and some humans)",
  "A fiery run. -- " + S.SIGN, "long " + "words ".repeat(60),
  "Tower of Skill: climb the tower from hard to insane, each in its difficulty colours, on Glorious Morning 2 by Waterflame (CC BY-NC-SA). " + S.SIGN,
  "Chased by a cat over the kitchen tables, into the TV, out into the room. Song: Swirl! by Waterflame (CC BY-NC-SA). " + S.SIGN];
for (const link of [URL, null]) for (const d of cases) {
  const r = S.release(d, link), tail = S.releaseTail(link);
  assert(r.length <= S.DESC_MAX, `too long (${r.length}): ${r}`);
  assert(r.endsWith(tail), `missing tail: ${r}`);
  // GD shows a link in a description as *** (Evgeni 2026-12-01): the repo goes out as plain words, never a link
  if (link) assert(r.includes("GitHub: evgiz0r GDWorkbench"), `repo words: ${r}`);
  assert(!S.linkish(r), `censorable link in: ${r}`);
  assert.strictEqual(r.split(S.SIGN).length, 2, `signature twice: ${r}`);
  assert.strictEqual(r.split(S.CREDIT).length, 2, `credit missing or twice: ${r}`);
  assert.strictEqual(S.release(r, link), r, `not idempotent: ${r}`);

}
assert(S.release("A fiery run through the gate.", null).startsWith("A fiery run through the gate --"));
// the default reads knowledge/public_links.json
const w = S.welcomeLink(); assert.strictEqual(S.release("x"), S.release("x", w));
console.log("ok release_desc:", S.release("A fiery run through the gate."));
// the release levels' own lines (knowledge/descriptions.json) go out whole, whatever the spec says
const lines = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "knowledge", "descriptions.json"), "utf8"));
for (const [name, line] of Object.entries(lines)) if (!name.startsWith("_")) {
  const r = S.release("spec text that loses", undefined, name);
  assert(r.startsWith(line.replace(/\.$/, "") + " -- "), `${name} cut or replaced: ${r}`);
  assert(r.length <= S.DESC_MAX, `${name} too long (${r.length})`);
  console.log(`${r.length} ${name}: ${r}`);
}
for (const [n] of Object.entries(lines)) if (!n.startsWith("_")) assert(!S.release("", undefined, n).includes("claude.ai"), "no artifact link in descriptions");
// the censor check itself: what GD turned into *** must be caught, the words we send must not
for (const bad of ["github.com/evgiz0r/GDWorkbench", "https://x", "see evgiz0r.github.io", "www.site", "youtube.com", "a/b"]) assert(S.linkish(bad), bad);
for (const ok of ["GitHub: evgiz0r GDWorkbench", "(song CC BY-NC-SA)", "Made by evgiz0r. Dont forget to credit :)"]) assert(!S.linkish(ok), ok);
assert.strictEqual(S.plainLink("https://evgiz0r.github.io/GDWorkbench/"), "Site: evgiz0r github io GDWorkbench");
assert.strictEqual(S.plainLink("github.com/evgiz0r/GDWorkbench"), "GitHub: evgiz0r GDWorkbench");
// the default tail names the welcome site (knowledge/public_links.json, Evgeni 2026-12-04)
assert(S.release("x").includes("Site: evgiz0r github io GDWorkbench"), S.release("x"));
// an old description with the link tail is rewritten, not doubled
const old = "Sit back -- Made by evgiz0r, with Claude. GDWorkbench: github.com/evgiz0r/GDWorkbench Dont forget to credit :)";
assert(!S.linkish(S.release(old)), S.release(old));
console.log("ok no censorable links");
// no Claude, no AI in what goes out (Evgeni 2026-12-04: "remove Claude and AI from descriptions and sign, just keep the GDWorkbench")
const NOAI = /claude|anthropic|\bA\.?I\b|artificial intelligence/i;
const outs = cases.concat([old, "Old -- Made by evgiz0r, with Claude", "x -- Made by humans, with Claude"]).flatMap(d => [S.release(d, URL), S.release(d, null), S.describe(d)]);
for (const [n] of Object.entries(lines)) if (!n.startsWith("_")) outs.push(S.release("", undefined, n), lines[n]);
for (const r of outs) assert(!NOAI.test(r), `Claude / AI in a description: ${r}`);
assert(S.release("", URL).includes("GDWorkbench"), "GDWorkbench stays");
const sig = S.overlay({ endX: 1800, xOfT: t => t * 311, tOfX: x => x / 311 }).concat(S.signature({ col: 50, floorY: 0 }));
const words = sig.filter(o => o.id === 914).map(o => Buffer.from(String(o.props[31]).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString());
assert(words.includes("GDWorkbench") && words.every(w => !NOAI.test(w)), "sign words: " + words.join(" / "));
console.log("ok no Claude / AI:", words.join(" / "));
