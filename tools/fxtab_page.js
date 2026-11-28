// The catalogue's EFFECTS tab (browser; built by tools/fxtab.js into the catalogue as fxtab.js, data fx.json).
// Evgeni (2026-11-28): "give me one in strcutures after themes. where i can see on some small structure and play. and rate.
// and comment". One card per effect of tools/effects.js on the same small auto structure: ▶ plays it (a small interpreter of
// GD's move / alpha / toggle / rotate / scale / colour / pulse / zoom / camera triggers -- a preview, GD is the truth), a
// 0-10 rating (db fxrating) and a note (db fxnotes, part "fx:<name>") that save as they change, one 📨 that sends only
// what is new, and Claude's answers (claudestatus, part "fx:<name>") under each card. Cards start folded to one line.
(function () {
  "use strict";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const W = 560, H = 330, YB = -40;                    // the view: 560 x 330 units, ground 40 units over the bottom
  const SIZE = { 211: [30, 30], 1293: [15, 30], 1753: [30, 1.2], 1764: [8, 8], 236: [50, 50], 129: [79, 31], 131: [38, 18], 223: [57, 64], 224: [36, 37] };
  const ZDEF = { 211: 1, 1293: 1, 1753: 3, 1764: 3, 236: 3, 129: 1, 131: 1, 223: 1, 224: 1, 914: 5 };
  // GD's easings (key 30) at rate 2: 0 none, 1-3 ease, 4-6 elastic, 7-9 bounce, 10-12 exponential, 13-15 sine, 16-18 back
  const bounceOut = x => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + 0.75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + 0.9375 : n * (x -= 2.625 / d) * x + 0.984375; };
  const elOut = x => x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * 2 * Math.PI / 3) + 1;
  const IN = [x => x, x => x * x, x => 1 - elOut(1 - x), x => 1 - bounceOut(1 - x), x => x === 0 ? 0 : Math.pow(2, 10 * x - 10), x => 1 - Math.cos(x * Math.PI / 2), x => 2.70158 * x * x * x - 1.70158 * x * x];
  const fam = e => e === 0 ? 0 : e <= 3 ? 1 : e <= 6 ? 2 : e <= 9 ? 3 : e <= 12 ? 4 : e <= 15 ? 5 : e <= 18 ? 6 : 0;
  function ease(e, x) { x = Math.max(0, Math.min(1, x)); const f = IN[fam(e)], k = e === 0 ? 0 : (e - 1) % 3;   // 0 in-out, 1 in, 2 out
    if (!e) return x; if (k === 1) return f(x); if (k === 2) return 1 - f(1 - x); return x < 0.5 ? f(2 * x) / 2 : 1 - f(2 - 2 * x) / 2; }
  const prog = (t, ts, secs) => secs > 0 ? Math.max(0, Math.min(1, (t - ts) / secs)) : t >= ts ? 1 : 0;

  let D = null, DB = null, CM = null, root = null;
  const RATE = {}, NOTE = {}, ANS = {}, ST = {};
  let FOLD = {}; try { FOLD = JSON.parse(localStorage.getItem("fxtab-open") || "{}"); } catch (e) {}
  const saveFold = () => { try { localStorage.setItem("fxtab-open", JSON.stringify(FOLD)); } catch (e) {} };

  // ---------------------------------------------------------------- one effect, played at time t
  function prep(e) {
    const G = {}, gr = g => G[g] || (G[g] = { mv: [], al: [], tg: [], rot: [], sc: [], objs: [] });
    e.objs.forEach((o, i) => { for (const g of o.g || []) gr(g).objs.push(i); });
    const col = {}, cam = { zoom: [], off: [], shake: [] };
    for (const [x, id, p, ts] of e.trig) {
      const secs = +(p[10] || 0), g = p[51];
      if (id === 901) { const m = { ts, secs, dx: +(p[28] || 0), dy: +(p[29] || 0), e: +(p[30] || 0), px: +p[58] === 1, py: +p[59] === 1, cx: +p[141] === 1, cy: +p[142] === 1, mx: p[143] != null ? +p[143] : 1, my: p[144] != null ? +p[144] : 1 }; gr(g).mv.push(m); }
      else if (id === 1007) gr(g).al.push({ ts, secs, to: +(p[35] ?? 1) });
      else if (id === 1049) gr(g).tg.push({ ts, on: +p[56] === 1 });
      else if (id === 1346) gr(g).rot.push({ ts, secs, deg: +(p[68] || 0) + 360 * +(p[69] || 0), e: +(p[30] || 0), c: p[71] });
      else if (id === 2067) gr(g).sc.push({ ts, secs, sx: +(p[150] ?? 1), sy: +(p[151] ?? 1), div: +p[153] === 1, e: +(p[30] || 0), c: p[71] });
      else if (id === 899) (col[p[23]] = col[p[23]] || []).push({ ts, secs, rgb: [+p[7], +p[8], +p[9]] });
      else if (id === 1006) (col[p[51]] = col[p[51]] || []).push({ ts, pulse: [+p[45], +p[46], +p[47]], rgb: [+p[7], +p[8], +p[9]] });
      else if (id === 1913) cam.zoom.push({ ts, secs, to: +(p[371] ?? 1), e: +(p[30] || 0) });
      else if (id === 1916) cam.off.push({ ts, secs, dx: +(p[28] || 0), dy: +(p[29] || 0), e: +(p[30] || 0) });
      else if (id === 1520) cam.shake.push({ ts, secs, s: +(p[75] || 1) });
    }
    return { G, col, cam };
  }
  const pAt = t => { const P = D.path, i = Math.max(0, Math.min(P.length - 1, t * D.fps)), a = P[Math.floor(i)], b = P[Math.min(P.length - 1, Math.floor(i) + 1)], f = i - Math.floor(i); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  const camX = t => pAt(t)[0] + 85;                      // the camera's centre: 195 behind / 365 ahead of the player at 1x
  // a value that tweens from wherever it was to each trigger's target (alpha, zoom, a colour)
  function tween(list, t, v0, lerp) { let cur = { from: v0, to: v0, ts: -1, secs: 0, e: 0 }, val = c => lerp(c.from, c.to, ease(c.e || 0, prog(t, c.ts, c.secs)));
    for (const q of list) { if (q.ts > t) break; const at = lerp(cur.from, cur.to, ease(cur.e || 0, prog(q.ts, cur.ts, cur.secs))); cur = { from: at, to: q.to, ts: q.ts, secs: q.secs, e: q.e }; }
    return val(cur); }
  const lerp = (a, b, f) => a + (b - a) * f, lerpC = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
  function chanColour(S, ch, base, t) {
    const L = (S.col[ch] || []).filter(q => !q.pulse).map(q => ({ ts: q.ts, secs: q.secs, to: q.rgb }));
    let c = tween(L, t, base, lerpC);
    for (const q of S.col[ch] || []) if (q.pulse && t >= q.ts) { const [fi, ho, fo] = q.pulse, u = t - q.ts;
      const k = u < fi ? u / fi : u < fi + ho ? 1 : u < fi + ho + fo ? 1 - (u - fi - ho) / fo : 0; if (k > 0) c = lerpC(c, q.rgb, k); }
    return c;
  }
  function groupState(S, g, t) {
    const q = S.G[g]; if (!q) return { dx: 0, dy: 0, a: 1, on: true };
    let dx = 0, dy = 0;
    for (const m of q.mv) { if (m.ts > t) continue; const f = ease(m.e, prog(t, m.ts, m.secs)); dx += m.dx * f; dy += m.dy * f;
      const te = Math.min(t, m.ts + m.secs);
      if (m.px) dx += (pAt(te)[0] - pAt(m.ts)[0]) * m.mx; if (m.py) dy += (pAt(te)[1] - pAt(m.ts)[1]) * m.my;
      if (m.cx) dx += (camX(te) - camX(m.ts)) * m.mx; }
    const a = tween(q.al.map(x => ({ ts: x.ts, secs: x.secs, to: x.to })), t, 1, lerp);
    let on = true; for (const x of q.tg) if (x.ts <= t) on = x.on;
    return { dx, dy, a, on };
  }
  // a rotate / scale centre: where the centre group's objects are now (every group they are in moves them)
  function centreOf(S, e, g, t) { const q = S.G[g]; if (!q || !q.objs.length) return null; let x = 0, y = 0;
    for (const i of q.objs) { const o = e.objs[i]; x += o.x; y += o.y; for (const h of o.g || []) { const st = groupState(S, h, t); x += st.dx; y += st.dy; } }
    return [x / q.objs.length, y / q.objs.length]; }

  function draw(cv, e, S, t) {
    const c = cv.getContext("2d"), k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
    const bg = chanColour(S, 1000, D.bg, t), gd = chanColour(S, 1001, D.ground, t);
    c.fillStyle = `rgb(${bg.map(Math.round)})`; c.fillRect(0, 0, W, H);
    const zoom = tween(S.cam.zoom.map(z => ({ ts: z.ts, secs: z.secs, to: z.to, e: z.e })), t, 1, lerp);
    let ox = 0, oy = 0; for (const o of S.cam.off) if (o.ts <= t) { const f = ease(o.e, prog(t, o.ts, o.secs)); ox = lerp(ox, o.dx, f); oy = lerp(oy, o.dy, f); }
    let shx = 0, shy = 0; for (const s of S.cam.shake) if (t >= s.ts && t < s.ts + s.secs) { shx += (Math.random() - 0.5) * 4 * s.s; shy += (Math.random() - 0.5) * 4 * s.s; }
    const cx = camX(t) + ox + shx, cy = YB + H / 2 + oy + shy - (e.kind === "blocks" || e.kind === "inblocks" ? 120 : 0);   // the block cards show the 5 ground rows
    c.save(); c.translate(W / 2, H / 2); c.scale(zoom, -zoom); c.translate(-cx, -cy);   // world units, y up
    // the objects, by layer; the player and the gameplay between B1 and T1
    const items = [];
    e.objs.forEach((o, i) => {
      let x = o.x, y = o.y, a = 1, on = true, rot = o.r || 0, sc = 1;
      for (const g of o.g || []) { const st = groupState(S, g, t); x += st.dx; y += st.dy; a *= st.a; on = on && st.on; }
      if (!on || a <= 0.003) return;
      for (const g of o.g || []) { const q = S.G[g]; if (!q) continue;
        for (const r of q.rot) { if (r.ts > t) continue; const d = r.deg * ease(r.e, prog(t, r.ts, r.secs)), p = r.c != null && centreOf(S, e, r.c, t);
          if (p) { const A = -d * Math.PI / 180, ux = x - p[0], uy = y - p[1]; x = p[0] + ux * Math.cos(A) - uy * Math.sin(A); y = p[1] + ux * Math.sin(A) + uy * Math.cos(A); } rot += d; }
        for (const s of q.sc) { if (s.ts > t) continue; const f = ease(s.e, prog(t, s.ts, s.secs)), kk = s.div ? 1 / lerp(1, s.sx, f) : lerp(1, s.sx, f), p = s.c != null && centreOf(S, e, s.c, t);
          if (p) { x = p[0] + (x - p[0]) * kk; y = p[1] + (y - p[1]) * kk; } sc *= kk; } }
      items.push({ o, x, y, a, rot, sc, z: o.z != null ? o.z : (ZDEF[o.id] ?? 1) });
    });
    items.sort((p, q) => p.z - q.z);
    const chs = e.ch || {}, colOf = n => { const d = chs[n]; return d ? { rgb: chanColour(S, n, d.slice(0, 3), t), op: d[3], blend: d[4] } : { rgb: [235, 232, 255], op: 1, blend: 0 }; };
    const one = it => { const o = it.o, cc = colOf(o.c ?? 1); c.save(); c.globalAlpha = Math.max(0, Math.min(1, it.a * cc.op)); if (cc.blend) c.globalCompositeOperation = "lighter";
      c.translate(it.x, it.y); c.rotate(-it.rot * Math.PI / 180); const s = (o.s || 1) * it.sc; c.scale(s * (o.sx || 1) * (o.fx ? -1 : 1), s * (o.sy || 1) * (o.fy ? -1 : 1));
      const col = `rgb(${cc.rgb.map(Math.round)})`; c.fillStyle = col; c.strokeStyle = col; const [w, h] = SIZE[o.id] || [30, 30];
      if (o.id === 914) { c.scale(1, -1); c.font = "800 30px Archivo,system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(o.t || "", 0, 0); }
      else if (o.id === 1764) { c.beginPath(); c.arc(0, 0, w / 2, 0, 7); c.fill(); }
      else if (o.id === 236) { c.lineWidth = 4; c.beginPath(); c.arc(0, 0, w / 2 - 2, 0, 7); c.stroke(); }   // d_circle: an outline
      else if (SIZE[o.id] && o.id >= 129 && o.id <= 224 && o.id !== 211) { c.globalAlpha *= 0.8; c.beginPath(); c.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); c.fill(); }
      else if (o.id === 1293) { const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(-w / 2, -h / 2, w, h); }
      else c.fillRect(-w / 2, -h / 2, w, h);
      c.restore(); };
    for (const it of items) if (it.z <= 3) one(it);
    // ground, the structure, the player
    c.fillStyle = `rgb(${gd.map(Math.round)})`; c.fillRect(cx - W, YB - 400, 2 * W + 600, 400 - YB); c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(cx - W, -1, 2 * W + 600, 2);
    for (const q of D.play) { if (q.id === 35) { c.fillStyle = "#ffd84a"; c.fillRect(q.x - 12, 0, 24, 5); } else { c.fillStyle = "#0f0c2b"; c.fillRect(q.x - 15, q.y - 15, 30, 30); c.strokeStyle = "#e9e6ff"; c.lineWidth = 2; c.strokeRect(q.x - 14, q.y - 14, 28, 28); } }
    const pp = pAt(t); c.fillStyle = "#7dff9c"; c.fillRect(pp[0] - 15, pp[1] - 15, 30, 30); c.fillStyle = "#16123a"; c.fillRect(pp[0] - 7, pp[1] - 2, 14, 9);
    for (const it of items) if (it.z > 3) one(it);
    if (e.kind === "blocks" || e.kind === "inblocks") { c.strokeStyle = "rgba(233,230,255,.35)"; c.lineWidth = 1; for (let x = Math.floor((cx - W) / 30) * 30; x < cx + W; x += 30) for (let r = 1; r <= ((D.blocks && D.blocks.rows) || 2); r++) c.strokeRect(x, -30 * r, 30, 30); blockLight(c, e, t); }
    c.restore();
  }
  // ON THE BLOCKS: a theme card's block light style (tools/blockfx.js) over this structure's blocks, in world units (y up);
  // the cells are in card units as the theme cards have them (0.75 a unit, y down), so the styles run unchanged
  function blockLight(c, e, t) { const BF = window.BlockFX, B = D.blocks; if (!BF || !B) return; const st = BF.FXS[e.name]; if (!st || !st.light) return;
    const N = 4, C = BF.fxPal(B.cols, N), b = t * B.bpm / 60, tp = B.taps.filter(q => q[0] <= t), tk = tp.length ? tp[tp.length - 1] : null;
    const F = { b, n: Math.floor(b), ph: b - Math.floor(b), N, f: 1, sl: 0, cx: 0, cy: 0, tap: tk ? [tk[1], tk[2]] : null, tapAge: tk ? t - tk[0] : 9, taps: tp.length };
    const K = st.fine ? Math.max(1, Math.round(N / 4)) : 1, cx = camX(t);
    for (const cell of B.cells) { const wx = cell[0] / 0.75, wy = 390 - cell[1] / 0.75 - (B.lift || 90); if (Math.abs(wx - cx) > W) continue;
      let L = K > 1 ? Array.from({ length: K }, (_, k) => { const o = (k + 0.5) / K - 0.5, q = st.light([cell[0] + o * 22.5, cell[1], cell[2] + o, 0], F), r = Array.isArray(q) ? { a: q[0], ci: q[1] } : q; return Object.assign({}, r, { part: [k / K, 1 / K] }); }) : st.light(cell, F);
      if (Array.isArray(L) && typeof L[0] === "number") L = { a: L[0], ci: L[1] };
      for (const q of [].concat(L)) { if (!q || q.a < 0.03) continue; const col = C[q.ci % C.length]; c.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${Math.min(1, q.a).toFixed(3)})`;
        const s = 30 * (q.scale || 1);
        if (q.part) c.fillRect(wx - 15 + q.part[0] * 30, wy - 15, q.part[1] * 30, 30); else c.fillRect(wx - s / 2, wy - s / 2, s, s); } } }

  // ---------------------------------------------------------------- the cards
  let playing = null;
  function card(e) {
    const r = RATE[e.name], n = NOTE[e.name], a = ANS[e.name], open = !!FOLD[e.name];
    return `<div class="fxc${open ? " open" : ""}" data-fx="${esc(e.name)}">`
      + `<div class="fxh" role="button" tabindex="0"><span class="fxar">${open ? "▾" : "▸"}</span> <b>${esc(e.kind === "blocks" && window.BlockFX && BlockFX.FXS[e.name] ? BlockFX.FXS[e.name].name : e.name)}</b> <span class="fxk">${e.kind === "moment" ? "moment" : e.kind === "blocks" ? "on the blocks" : e.kind === "inblocks" ? "in the blocks" : "effect"}</span>`
      + `<span class="fxr">${r && r.score != null ? "⭐ " + r.score + "/10" : "not rated"}${n && n.note ? " · 💬" : ""}${a ? " · Claude answered" : ""}</span></div>`
      + (open ? `<div class="fxb"><canvas class="fxcv" width="1120" height="660"></canvas>`
        + `<div class="fxctl"><button class="fxplay">▶ play</button><input class="fxt" type="range" min="0" max="${D.dur}" step="0.01" value="${e.kind === "moment" ? 4.2 : 3}"><span class="fxtt"></span></div>`
        + `<div class="fxd">${esc(e.doc)}</div>`
        + `<div class="fxctl"><label>rating <input class="fxrate" type="range" min="0" max="10" step="1" value="${r && r.score != null ? r.score : 5}"${r ? "" : ' style="opacity:.55"'}></label><b class="fxrv">${r && r.score != null ? r.score : "–"}</b><span class="fxst" data-k="${esc(e.name)}">${esc(ST[e.name] || "")}</span></div>`
        + `<textarea class="fxnote" rows="2" placeholder="your note on this effect (saves as you type)">${esc(n && n.note || "")}</textarea>`
        + (a ? `<div class="fxans">Claude: ${esc(a.reply || a.state || "")}</div>` : "")
        + `</div>` : "") + `</div>`;
  }
  function unsent() { const out = [];
    for (const e of D.effects) { const r = RATE[e.name], n = NOTE[e.name];
      const rs = r && r.score != null && r.score !== r.sentScore, ns = n && n.note && n.note !== n.sentNote;
      if (rs || ns) out.push({ name: e.name, r, n, rs, ns }); }
    return out; }
  // every section folds (Evgeni 2026-11-28: "the effects are not collapible, need to scroll a lot between these sections"),
  // remembered with the cards' folds; a folded section shows how many of its cards are rated
  const isB = e => e.kind === "blocks" || e.kind === "inblocks";
  function sec(k, title, sub, body) { const open = FOLD[k] !== 0, list = D.effects.filter(e => (k === "sec:blocks") === isB(e)), nr = list.filter(e => RATE[e.name] && RATE[e.name].score != null).length;
    return `<div class="fxsec" data-sec="${k}"><h3 class="fxsub" role="button" tabindex="0"><span class="fxar">${open ? "▾" : "▸"}</span> ${esc(title)} <span class="fxk">${nr} rated</span><span class="fxk" style="margin-left:auto">${open ? "▾ fold" : "▸ open"}</span></h3>`
      + (open ? (sub ? `<p class="fxd fxsubp" style="padding:0 0 8px;cursor:pointer" title="click to fold this section">${esc(sub)}</p>` : "") + body : "") + `</div>`; }
  function render() {
    if (playing) { cancelAnimationFrame(playing.raf); playing = null; }
    const u = unsent();
    root.innerHTML = `<div class="fxtop"><h2 class="stitle" style="margin:0">Effects</h2>`
      + `<button id="fxsend">📨 send to Claude${u.length ? " (" + u.length + " new)" : ""}</button><button id="fxfoldall" title="fold every section and card">▸ fold all</button><span id="fxsst" class="fxst"></span></div>`
      + `<details class="fxabout"><summary>what this is</summary><p>Every effect of tools/effects.js on the same small auto structure (two pads, two pillars, 140 bpm). ▶ plays it; the preview copies GD's triggers roughly, so GD is the truth. Rate 0-10 and leave a note: both save as you change them, 📨 sends only what is new.</p></details>`
      + sec("sec:effects", `Effects (${D.effects.filter(e => !isB(e)).length})`, "",
        `<div class="fxgrid">${D.effects.filter(e => !isB(e)).map(card).join("")}</div>`)
      + sec("sec:blocks", `On the blocks (${D.effects.filter(e => isB(e)).length})`, "the theme cards' block light styles and little scenes inside the blocks (pong, stick fight, ants), on the ground blocks",
        `<div class="fxgrid">${D.effects.filter(e => isB(e)).map(card).join("")}</div>`);
    root.querySelectorAll(".fxc.open").forEach(still);
  }
  const effect = name => D.effects.find(e => e.name === name);
  function still(el) { const e = effect(el.dataset.fx), S = e._S || (e._S = prep(e)), cv = el.querySelector(".fxcv"), tt = el.querySelector(".fxt");
    draw(cv, e, S, +tt.value); el.querySelector(".fxtt").textContent = (+tt.value).toFixed(1) + " s"; }
  function play(el) {
    if (playing && playing.el === el) { cancelAnimationFrame(playing.raf); playing = null; el.querySelector(".fxplay").textContent = "▶ play"; return; }
    if (playing) { cancelAnimationFrame(playing.raf); playing.el.querySelector(".fxplay").textContent = "▶ play"; }
    const e = effect(el.dataset.fx), S = e._S || (e._S = prep(e)), cv = el.querySelector(".fxcv"), tt = el.querySelector(".fxt");
    let t0 = performance.now() - (+tt.value >= D.dur - 0.05 ? 0 : +tt.value) * 1000;
    el.querySelector(".fxplay").textContent = "⏸ pause";
    const step = now => { let t = (now - t0) / 1000; if (t > D.dur) { t0 = now; t = 0; }
      tt.value = t; el.querySelector(".fxtt").textContent = t.toFixed(1) + " s"; draw(cv, e, S, t); playing.raf = requestAnimationFrame(step); };
    playing = { el, raf: requestAnimationFrame(step) };
  }
  const status = (k, s) => { ST[k] = s; const st = root.querySelector(`.fxst[data-k="${CSS.escape(k)}"]`); if (st) st.textContent = s; };
  const docId = k => k.replace(/[^A-Za-z0-9_-]/g, "_");
  async function saveRate(k, v) { RATE[k] = Object.assign({}, RATE[k] || {}, { key: k, score: v, at: new Date().toISOString() }); status(k, "saving …");
    try { if (!DB) throw new Error("saves on the claude.ai page"); await DB.collection("fxrating").doc(docId(k)).set(RATE[k]); status(k, "saved"); }
    catch (x) { status(k, "not saved: " + (x && x.message || x)); } sendLabel(); }
  const noteT = {};
  function queueNote(k, v) { NOTE[k] = Object.assign({}, NOTE[k] || {}, { part: "fx:" + k, note: v, at: new Date().toISOString() }); status(k, "…");
    clearTimeout(noteT[k]); noteT[k] = setTimeout(async () => { try { if (!DB) throw new Error("saves on the claude.ai page"); await DB.collection("fxnotes").doc(docId(k)).set(NOTE[k]); status(k, "saved"); }
      catch (x) { status(k, "not saved: " + (x && x.message || x)); } sendLabel(); }, 700); }
  function sendLabel() { const b = root.querySelector("#fxsend"); if (b) { const n = unsent().length; b.textContent = "📨 send to Claude" + (n ? " (" + n + " new)" : ""); } }
  async function send() {
    const u = unsent(), say = s => { const el = root.querySelector("#fxsst"); if (el) el.textContent = s; };
    if (!u.length) { say("nothing new to send"); return; }
    if (!CM || !CM.sendToClaude) { say("not sent: only on the claude.ai page"); return; }
    const text = "Effects tab (catalogue): " + u.map(q => `${q.name}: ${q.r && q.r.score != null ? q.r.score + "/10" : "not rated"}${q.n && q.n.note ? ' -- "' + q.n.note + '"' : ""}`).join("; ");
    try { await CM.sendToClaude({ anchor: await CM.anchorFor(root.querySelector("#fxsend") || root), text: text.slice(0, 4000) }); }
    catch (x) { say("not sent (" + (x && (x.code || x.message) || x) + "): press again in a few seconds"); return; }
    for (const q of u) {
      if (q.rs) { q.r.sentScore = q.r.score; try { await DB.collection("fxrating").doc(docId(q.name)).set(q.r); } catch (e) {} }
      if (q.ns) { q.n.sentNote = q.n.note; try { await DB.collection("fxnotes").doc(docId(q.name)).set(q.n); } catch (e) {} }
    }
    say("sent " + u.length + " ✓ " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })); sendLabel();
  }
  function wire() {
    root.addEventListener("click", ev => {
      const sh = ev.target.closest(".fxsub, .fxsubp"); if (sh) { const k = sh.parentNode.dataset.sec; FOLD[k] = FOLD[k] === 0 ? 1 : 0; saveFold(); render(); return; }
      const h = ev.target.closest(".fxh"); if (h) { const k = h.parentNode.dataset.fx, was = !!FOLD[k];
        // one card open at a time (Evgeni 2026-11-28: "need to scroll a lot"): opening one folds the others
        for (const e of D.effects) delete FOLD[e.name]; if (!was) FOLD[k] = 1; saveFold(); render();
        if (!was) { const el = root.querySelector(`.fxc[data-fx="${CSS.escape(k)}"]`); if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" }); } return; }
      if (ev.target.closest("#fxfoldall")) { for (const k of Object.keys(FOLD)) if (!k.startsWith("sec:")) delete FOLD[k]; FOLD["sec:effects"] = 0; FOLD["sec:blocks"] = 0; saveFold(); render(); return; }
      if (ev.target.closest(".fxplay")) { play(ev.target.closest(".fxc")); return; }
      if (ev.target.closest("#fxsend")) send();
    });
    root.addEventListener("keydown", ev => { const h = ev.target.closest && ev.target.closest(".fxh, .fxsub"); if (h && ev.key === "Enter") h.click(); });
    root.addEventListener("input", ev => { const el = ev.target.closest(".fxc"); if (!el) return; const k = el.dataset.fx;
      if (ev.target.classList.contains("fxt")) { if (playing && playing.el === el) play(el); still(el); }
      else if (ev.target.classList.contains("fxrate")) { el.querySelector(".fxrv").textContent = ev.target.value; ev.target.style.opacity = 1; }
      else if (ev.target.classList.contains("fxnote")) queueNote(k, ev.target.value); });
    root.addEventListener("change", ev => { const el = ev.target.closest(".fxc"); if (el && ev.target.classList.contains("fxrate")) saveRate(el.dataset.fx, +ev.target.value); });
  }
  const css = `#effects .fxtop{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:8px}
#effects .fxabout{color:var(--mute);font-size:13px;margin:0 0 12px}#effects .fxabout summary{cursor:pointer}
#effects .fxgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:10px;align-items:start}
#effects .fxc{background:var(--panel);border:1px solid var(--line);border-radius:8px;overflow:hidden}#effects .fxc.open{grid-column:1/-1}#effects .fxb{max-width:820px}
#effects .fxh{padding:8px 10px;cursor:pointer;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
#effects .fxsub{position:sticky;top:0;z-index:5;box-shadow:0 2px 6px rgba(0,0,0,.35);margin:14px 0 6px;font-size:17px;padding:6px 10px;background:var(--panel);border:1px solid var(--line);border-radius:8px;cursor:pointer;display:flex;gap:8px;align-items:baseline}#effects .fxsub:hover{color:#fff}#effects .fxk{font-size:11px;color:var(--mute);border:1px solid var(--line);border-radius:10px;padding:0 6px}
#effects .fxr{margin-left:auto;font-size:12px;color:var(--mute)}
#effects .fxcv{display:block;width:100%;aspect-ratio:${W}/${H};background:#0f0c2b}
#effects .fxctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:6px 10px;font-size:12px}#effects .fxt{flex:1;min-width:120px}
#effects .fxrate{width:160px;vertical-align:middle}
#effects .fxd{padding:2px 10px 6px;font-size:12px;color:var(--mute);line-height:1.35}
#effects .fxnote{display:block;width:calc(100% - 20px);margin:0 10px 8px;background:#0f0c2b;color:inherit;border:1px solid var(--line);border-radius:6px;padding:5px 8px;font:13px system-ui;resize:vertical}
#effects .fxst{font-size:11px;color:var(--mute)}#effects .fxans{margin:0 10px 10px;font-size:12px;color:#7dff9c}
#effects button{background:#241d3d;color:#ddd;border:1px solid #444;border-radius:6px;padding:3px 9px;font-size:12px;cursor:pointer}`;

  window.initEffects = async function (el) {
    root = el; if (!document.getElementById("fxcss")) { const s = document.createElement("style"); s.id = "fxcss"; s.textContent = css; document.head.appendChild(s); }
    root.textContent = "loading the effects …";
    try { D = await (await fetch("fx.json?v=" + Date.now(), { cache: "no-store" })).json(); } catch (e) { root.textContent = "fx.json did not load"; return; }
    wire(); render();
    try { if (window.claude && window.claude.use) DB = await window.claude.use("db"); } catch (e) {}
    if (DB) {
      const fresh = () => { if (playing || root.hidden || (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && root.contains(document.activeElement))) sendLabel(); else render(); };
      // db data comes back frozen (WORKBOOKS.md): copy it
      const rows = snap => (snap.docs || []).map(d => JSON.parse(JSON.stringify((typeof d.data === "function" ? d.data() : d.data) || {})));
      try { DB.collection("fxrating").onSnapshot(s => { for (const r of rows(s)) if (r.key && (!RATE[r.key] || (r.at || "") >= (RATE[r.key].at || ""))) RATE[r.key] = r; fresh(); }, () => {}); } catch (e) {}
      try { DB.collection("fxnotes").onSnapshot(s => { for (const r of rows(s)) if (r.part) { const k = r.part.replace(/^fx:/, ""); if (!NOTE[k] || (r.at || "") >= (NOTE[k].at || "")) NOTE[k] = r; } fresh(); }, () => {}); } catch (e) {}
      try { DB.collection("claudestatus").onSnapshot(s => { for (const r of rows(s)) if (/^fx:/.test(r.part || "")) { const k = r.part.slice(3); if (!ANS[k] || (r.at || "") >= (ANS[k].at || "")) ANS[k] = r; } fresh(); }, () => {}); } catch (e) {}
    }
    try { if (window.claude && window.claude.use) CM = await window.claude.use("comments"); } catch (e) {}
  };
})();
