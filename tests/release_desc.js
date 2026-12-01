// node tests/release_desc.js -- the description a level goes out with (tools/signature.js release, used by install.js):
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
  if (link) assert(r.includes("github.com/evgiz0r/GDWorkbench") && !r.includes("https://"), `link: ${r}`);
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
