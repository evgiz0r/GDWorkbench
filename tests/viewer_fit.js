// node tests/viewer_fit.js -- the viewer fits the window and is easy to steer (Evgeni 2026-12-02: "its always streched below
// screen. hard to control where it is on the map ( its down ). i dont know where the "show path" or something is instead of
// playing"). At 1920x1080, 1366x768, 1280x720 and a phone: no page scroll, the timeline (strip + slider) between the top bar
// and the level, the level and its button band inside the window, "show path" a labelled button that draws the route and
// stops the replay, a drag on the level moves along it, PgDn steps 2 s, ℹ details opens beside the level (never over it on a
// wide screen). Headless, muted.
const { chromium } = require("playwright"), path = require("path"), { spawn } = require("child_process"), http = require("http");
const port = 8980 + Math.floor(Math.random() * 9);
const srv = spawn(process.execPath, [path.join(__dirname, "..", "tools", "serve.js"), String(port), "--no-update", "--local-only"], { windowsHide: true, stdio: "ignore" });
const up = () => new Promise(ok => http.get({ host: "127.0.0.1", port, path: "/viewer/" }, r => { r.resume(); ok(true); }).on("error", () => ok(false)));
let fails = 0; const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  for (let i = 0; i < 50 && !(await up()); i++) await new Promise(r => setTimeout(r, 200));
  const b = await chromium.launch();
  try {
    for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [390, 844]]) {
      const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      p.on("pageerror", e => { console.log("page error: " + e.message); fails++; });
      await p.goto(`http://127.0.0.1:${port}/viewer/?mute=1#lv=levels/gdlm_130_three_flyers.gdlvl`);   // one that runs left to right: the newest one may turn round or teleport
      await p.waitForFunction(() => typeof L !== "undefined" && L && L.path && L.path.length > 1, null, { timeout: 60000 });
      await p.waitForTimeout(1200);
      const g = await p.evaluate(() => { const R = id => document.getElementById(id).getBoundingClientRect();
        return { sh: document.documentElement.scrollHeight, ih: innerHeight, hdr: document.querySelector("header").getBoundingClientRect().bottom,
          strip: R("strip"), scrub: R("scrub"), cv: R("cv"), inbar: R("inbar"), path: R("pathBtn"), pathText: document.getElementById("pathBtn").innerText }; });
      const tag = `${w}x${h}:`;
      check(g.sh <= g.ih + 1, `${tag} no page scroll (page ${g.sh} px, window ${g.ih} px)`);
      check(g.strip.top >= g.hdr - 1 && g.scrub.bottom <= g.cv.top + 1, `${tag} the timeline sits between the top bar and the level (strip ${Math.round(g.strip.top)}, level ${Math.round(g.cv.top)})`);
      check(g.inbar.bottom <= g.ih + 1 && g.cv.height >= 200, `${tag} the level (${Math.round(g.cv.height)} px tall) and its button band end inside the window`);
      check(g.path.width > 0 && /show path/.test(g.pathText), `${tag} "show path" is a labelled button in the top bar (${JSON.stringify(g.pathText.trim())})`);
      if (w < 1300) { await p.close(); continue; }
      // show path: on, the replay stops, the route is drawn
      await p.evaluate(() => { t = 5; playing = true; setPlay(); });
      await p.click("#pathBtn"); await p.waitForTimeout(200);
      const s = await p.evaluate(() => ({ on: VIEW.path, playing }));
      check(s.on && !s.playing, `${tag} show path turns on and stops the replay`);
      // a drag on the level to the left moves on along the route
      const t0 = await p.evaluate(() => t), cb = await (await p.$("#cv")).boundingBox();
      await p.mouse.move(cb.x + cb.width * 0.7, cb.y + cb.height / 2); await p.mouse.down();
      for (let i = 1; i <= 8; i++) await p.mouse.move(cb.x + cb.width * 0.7 - 40 * i, cb.y + cb.height / 2);
      await p.mouse.up(); const t1 = await p.evaluate(() => t);
      check(t1 > t0 + 0.2, `${tag} a drag on the level moves along it (${t0.toFixed(2)} -> ${t1.toFixed(2)} s)`);
      await p.keyboard.press("PageDown"); const t2 = await p.evaluate(() => t);
      check(Math.abs(t2 - t1 - 2) < 0.05, `${tag} PgDn steps 2 s (${t1.toFixed(2)} -> ${t2.toFixed(2)})`);
      // ℹ details beside the level, not over it
      await p.click("#infoBtn"); await p.waitForTimeout(400);
      const d = await p.evaluate(() => ({ m: document.querySelector("main").getBoundingClientRect(), cv: document.getElementById("cv").getBoundingClientRect(), sh: document.documentElement.scrollHeight, ih: innerHeight }));
      check(d.m.width > 200 && d.cv.right <= d.m.left + 1 && d.sh <= d.ih + 1, `${tag} ℹ details opens beside the level (level ends ${Math.round(d.cv.right)}, panel starts ${Math.round(d.m.left)})`);
      await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await p.close();
    }
  } finally { await b.close(); srv.kill(); }
  console.log(fails ? fails + " failed" : "all ok"); process.exit(fails ? 1 : 0);
})();
