// node tests/names.js [file.js ...]  -- a name used and never defined (a missing require, a typo), a constant assigned, the same
// key twice in one object: in every file of lib/, tools/ and tests/. Found 2026-12-23: tools/entrymark.js used ONE without its
// require, and only a level with threats in the air ever ran that line; every other check still passed. ~15 s.
// Uses eslint when it is on this computer (the cloud containers have it); without it the test says so and passes.
// Code that runs inside a page (evaluate(() => ...)) uses the page's own names: list them for the file in PAGE.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), R = path.join(__dirname, "..");
const NODE = "require module exports process console Buffer __dirname __filename setTimeout clearTimeout setInterval clearInterval setImmediate global globalThis performance fetch URL URLSearchParams TextDecoder TextEncoder structuredClone queueMicrotask DecompressionStream CompressionStream Response Request AbortController SharedArrayBuffer Atomics WebAssembly atob btoa Blob crypto";
const BROWSER = "window document self navigator localStorage sessionStorage requestAnimationFrame cancelAnimationFrame Image HTMLCanvasElement CanvasRenderingContext2D OffscreenCanvas Path2D AudioContext alert confirm prompt location history DOMMatrix ResizeObserver IntersectionObserver MutationObserver KeyboardEvent MouseEvent PointerEvent Event CustomEvent WebSocket Worker getComputedStyle innerWidth innerHeight devicePixelRatio addEventListener matchMedia CSS Node Element HTMLElement FileReader Audio indexedDB createImageBitmap ImageData";
const PAGE = {
  "tests/draw_page.js": "DRAW", "tests/end_screen.js": "L P t playing endTime endStats", "tests/lab_play.js": "L playing t labGo loadWip",
  "tests/layoutplayer.js": "LAB_LP", "tests/note_typing.js": "L t playing setPlay draw askNote marking DRAWM MK levelMarks", "tests/snoweditor.js": "LP",
  "tests/stage_borrow.js": "ALL pick STG stageOpen", "tests/viewer_draw.js": "DRAW L sx sy playing t MAPCAM PLAY sk grid changed songInfo",
  "tests/viewer_fit.js": "L t playing setPlay VIEW", "tests/workbench_page.js": "audio cv draw lay st",
  "tools/dull.js": "L", "tools/fresheyes.js": "PR GD", "tools/fxtab_page.js": "BlockFX", "tools/mainmoments.js": "GD_LEVELS_LOCAL",
  "tools/scene_join.js": "ST", "tools/seeplay.js": "L D q", "tools/showcase_tower.js": "L GD", "tools/sketchshot.js": "DRAW", "tools/wbshot.js": "L GD", "tools/wbshots.js": "L GD",
};
const KNOWN = [
  /^lib\/physics\.js .*Duplicate key 'header'/,   // harmless, the same value twice; any edit of physics.js marks every saved route for a re-check
  /^tools\/seeplay\.js .*'q' is constant/,         // the page's own q
];
const want = process.argv.slice(2).filter(a => !a.startsWith("--"));
const cfg = path.join(R, `.eslint.names.${process.pid}.config.js`), g = s => JSON.stringify(Object.fromEntries(s.split(" ").map(k => [k, "readonly"])));
fs.writeFileSync(cfg, `const rules = { "no-undef": "error", "no-const-assign": "error", "no-dupe-keys": "error", "no-dupe-args": "error", "no-func-assign": "error", "no-dupe-else-if": "error", "no-duplicate-case": "error", "no-unreachable": "error" };
module.exports = [{ files: ["**/*.js"], languageOptions: { ecmaVersion: 2024, sourceType: "commonjs", globals: ${g(NODE + " " + BROWSER)} }, linterOptions: { reportUnusedDisableDirectives: "off", noInlineConfig: true }, rules },
  ${Object.entries(PAGE).map(([f, s]) => `{ files: [${JSON.stringify(f)}], languageOptions: { globals: ${g(s)} } }`).join(",\n  ")}];`);
let r;
try { r = cp.spawnSync("eslint", ["-c", cfg, "-f", "json", ...(want.length ? want : ["lib", "tools", "tests"])], { cwd: R, encoding: "utf8", maxBuffer: 1 << 28, windowsHide: true, shell: process.platform === "win32" }); }
finally { fs.unlinkSync(cfg); }
let out; try { out = JSON.parse(r.stdout); } catch (e) {
  if (r.error || /not found|not recognized/.test(r.stderr || "")) { console.log("skip: no eslint on this computer"); process.exit(0); }
  console.log("FAIL eslint did not run: " + (r.stderr || "").slice(0, 400)); process.exit(1); }
const bad = out.flatMap(f => f.messages.map(m => `${path.relative(R, f.filePath).replace(/\\/g, "/")} line ${m.line}: ${m.message}`)).filter(s => !KNOWN.some(k => k.test(s)));
for (const b of bad) console.log("FAIL " + b);
console.log(bad.length ? `${bad.length} problem(s)` : `ok: ${out.length} files, every name is defined`);
process.exit(bad.length ? 1 : 0);
