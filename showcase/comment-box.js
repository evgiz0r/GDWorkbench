// The comment box, one copy for every page of evgiz0r.github.io (comments/README.md in the GDWorkbench repo).
//   <section data-comment-home hidden> <div data-comment-box="gdworkbench"></div> </section>
//   <script src="comment-box.js" defer></script>       (from another page: /GDWorkbench/comment-box.js)
// Everything marked data-comment-home stays hidden until ENDPOINT is set, so no page ever shows a box that goes nowhere.
// It takes the page's own colours and fonts. The limits in here are only a courtesy; the real ones are in comments/Code.gs.
{
const ENDPOINT = window.COMMENT_ENDPOINT ?? "https://script.google.com/macros/s/AKfycbwGo9BKnv5U3emkEQ9MSrOtCtyu5GSXM4EeNd82Vbr-JB6xLKetwaYkNVtITy256hrP9w/exec";
const MAX = 1000, PER_10MIN = 3, PER_DAY = 20;
const mem = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const WHY = { long: "That is a bit too long. Please shorten it and send again.", empty: "Write a few words first.",
  full: "A lot of comments came in just now. Your text is kept here, please try again later.", busy: "The box is busy. Please try again in a moment." };
const CSS = `.cbx{display:grid;gap:14px;max-width:620px}.cbx label{display:grid;gap:6px;font-weight:600}
.cbx textarea,.cbx input{width:100%;font:inherit;font-weight:400;color:#231a2e;background:#fff;border:2px solid #6b6178;border-radius:10px;padding:10px 12px}
.cbx textarea{min-height:120px;resize:vertical}.cbx .cbx-row{display:flex;flex-wrap:wrap;gap:12px 18px;align-items:center}.cbx p{margin:0}.cbx .cbx-say{flex:1 1 220px;font-weight:600}
.cbx .cbx-note{font-size:15px}.cbx .cbx-trap{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}.cbx button:disabled{opacity:.55;cursor:default}`;
function start(host) {
  const page = host.dataset.commentBox, K = "comment-draft-" + page, SENT = "comment-sent";
  host.innerHTML = `<form class="cbx" novalidate>
<label>Your comment<textarea name="text" maxlength="${MAX}" required></textarea></label>
<label>Name (optional)<input name="name" maxlength="60" autocomplete="nickname"></label>
<div class="cbx-trap" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
<div class="cbx-row"><button type="submit" class="main btn">Send</button><p class="cbx-say" role="status"></p></div>
<p class="cbx-note">It goes to Evgeni, who reads comments together with Claude, an AI. It is not shown on this page. If you want an answer, say where to reach you.</p></form>`;
  const f = host.firstChild, el = f.elements, send = f.querySelector("button"), out = f.querySelector(".cbx-say"), say = t => { out.textContent = t; };
  const d = mem.get(K); if (d) { el.text.value = d.text || ""; el.name.value = d.name || ""; }
  f.addEventListener("input", () => { mem.set(K, { text: el.text.value, name: el.name.value }); if (!send.disabled) say(MAX - el.text.value.length <= 100 ? `${MAX - el.text.value.length} characters left` : ""); });
  f.addEventListener("submit", async e => {
    e.preventDefault(); if (send.disabled) return;
    const text = el.text.value.trim(), now = Date.now(), sent = (mem.get(SENT) || []).filter(t => now - t < 864e5);
    if (text.length < 2) { say(WHY.empty); el.text.focus(); return; }
    if (sent.length >= PER_DAY || sent.filter(t => now - t < 6e5).length >= PER_10MIN) { say("Thanks, that is plenty for now. Your text is kept here, please send it a bit later."); return; }
    send.disabled = true; say("Sending…");
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20000);
    let r = null;
    // plain text on purpose: Google's side cannot answer the extra question a browser asks before sending JSON
    try { r = await (await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ page, text, name: el.name.value.trim(), website: el.website.value }), signal: stop.signal, credentials: "omit", referrerPolicy: "no-referrer" })).json(); } catch (x) {}
    clearTimeout(timer); send.disabled = false;
    if (r && r.ok) { el.text.value = ""; mem.set(K, { text: "", name: el.name.value }); mem.set(SENT, sent.concat(now)); say("Thank you, it arrived."); }
    else say(r && WHY[r.why] || "It may not have arrived. Your text is kept here, please try again.");
  });
}
const go = () => { if (!ENDPOINT) return; const s = document.createElement("style"); s.textContent = CSS; document.head.append(s);
  document.querySelectorAll("[data-comment-box]").forEach(start); document.querySelectorAll("[data-comment-home]").forEach(h => { h.hidden = false; }); };
document.readyState === "loading" ? addEventListener("DOMContentLoaded", go) : go();
}
