// node tests/toggle_all.js -- a cube's press on a toggle orb (1594) also takes the orb on the same spot, kA40 off (GDLM_TOGGLEALL; Forest #2 86517581 in GD,
// 2026-12-29, 9130: a yellow orb; 75603568, 10970 and 11174: blue and red orbs, a held button); a dash orb under it gets nothing (Dash, 10001).
const { execFileSync } = require("child_process");
if (process.argv[2] === "run") {
  const GD = require("../lib/physics.js");
  const go = (id) => {
    const w = GD.makeWorld([{ id: 1594, x: 300, y: 60, props: { "32": "1.5", "51": "9", "56": "1" } }, { id, x: 300, y: 60, props: {} }, { id: 1, x: 1500, y: 600, props: {} }], "kA4,0"), s = GD.startState(w);
    let up = -99, jumped = false, dash = false;
    for (let t = 0; t < 400 && !s.dead; t++) {
      const jump = !jumped && s.x > 215, orb = jumped && Math.abs(s.x - 300) < 1; if (jump) jumped = true;   // a jump, then a fresh press inside both orbs
      const y = s.vy; GD.step(w, s, { press: jump || orb, held: jump || orb }); if (orb) up = Math.max(up, s.vy - y); if (s.dash) dash = true; }
    return { up, dash }; };
  console.log(JSON.stringify([go(36), go(1704)]));
} else {
  let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
  const run = (v) => JSON.parse(execFileSync(process.execPath, [__filename, "run"], { env: { ...process.env, GDLM_TOGGLEALL: v }, windowsHide: true }));
  const a = run("1"), b = run("0");
  ok(a[0].up > 3, `the yellow orb under the toggle orb throws the cube (vy up by ${a[0].up.toFixed(2)})`);
  ok(b[0].up < 1, `without the rule it does not (${b[0].up.toFixed(2)})`);
  ok(!a[1].dash, "a dash orb under it gets nothing");
  console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
}
