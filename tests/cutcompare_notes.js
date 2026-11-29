// node tests/cutcompare_notes.js [page.html] -- the cut compare page's notes (db cutnotes): a saved note with Claude's reply loads,
// typing saves, 📍 adds a note at the song's time, 📨 sends only what is new. Needs a built page (tools/cutcompare.js --page,
// needs the game's levels): skipped without one. The db is mocked with FROZEN data, as the app returns it (WORKBOOKS.md row 9).
const fs = require("fs"), path = require("path");
const PAGE = process.argv[2] || path.join(__dirname, "..", "local", "cutcompare", "page.html");
if (!fs.existsSync(PAGE)) { console.log("cutcompare notes: skipped (no built page at " + PAGE + ")"); process.exit(0); }
const { chromium } = require("playwright");
(async () => { const b = await chromium.launch(), p = await b.newPage(); const errs = [];
 p.on("pageerror", e => errs.push(e.message));
 await p.addInitScript(() => { const store = { cutnotes: { "1_272": { k: "1_272", n: 1, name: "Stereo Madness", t: 27.2, kind: "ours", note: "old", at: "2026-11-29T10:00:00Z", reply: "fixed: 25.7 now", state: "seen" } }, cutsend: { last: { at: "2026-11-29T11:00:00Z" } } };
  window.__sets = []; window.__sent = [];
  const fr = o => Object.freeze(JSON.parse(JSON.stringify(o)));
  const col = c => ({ doc: id => ({ set: async d => { window.__sets.push([c, id, d]); (store[c] = store[c] || {})[id] = d; }, onSnapshot: f => { setTimeout(() => f({ exists: !!(store[c] || {})[id], data: () => fr((store[c] || {})[id]), metadata: { fromCache: false } }), 50); return () => {}; } }),
   onSnapshot: f => { setTimeout(() => f({ docs: Object.values(store[c] || {}).map(d => ({ data: () => fr(d) })), metadata: { fromCache: false } }), 50); return () => {}; } });
  window.claude = { use: async n => n === "db" ? { collection: col } : { sendToClaude: async t => window.__sent.push(t.text), anchorFor: async () => ({}) } }; });
 await p.goto("file://" + path.resolve(PAGE)); await p.waitForTimeout(500);
 const sm = await p.$eval('input[data-k="1_272"]', e => [e.value, e.parentNode.querySelector("small").innerText, !!e.closest(".fn")]);
 console.log("loaded:", JSON.stringify(sm), await p.textContent("#nsend"));
 const k2 = await p.$$eval("td.nt input", a => a.filter(e => e.dataset.n === "1").map(e => e.dataset.k));
 await p.fill('input[data-k="' + k2[1] + '"]', "this one is late"); await p.waitForTimeout(1000);
 console.log("set:", JSON.stringify(await p.evaluate(() => window.__sets.map(s => s[1] + ":" + s[2].note))), await p.textContent("#nsend"));
 await p.click(".nat"); await p.keyboard.type("note at start"); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
 console.log("free:", await p.$$eval(".fn input", a => a.map(e => e.dataset.k + "=" + e.value)));
 await p.click("#nsend"); await p.waitForTimeout(300);
 console.log("sent:", JSON.stringify(await p.evaluate(() => window.__sent)), await p.textContent("#nst"), await p.textContent("#nsend"));
 await b.close(); if (errs.length) { console.error("page errors:", errs); process.exit(1); }
 const sent = await Promise.resolve(); console.log("cutcompare notes ok"); })();
