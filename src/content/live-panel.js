/*
 * Golden Pattern Number — live panel content script for official SIM shop number pages.
 *
 * Watches visible DOM only, highlights golden numbers, archives visible batches locally
 * and offers a bounded, opt-in refresh using the shop's own uniquely named control.
 * Never submits forms, books, pays or calls hidden APIs.
 */
"use strict";
(() => {
  if (globalThis.__gpnLive) return;
  globalThis.__gpnLive = true;

  const E = globalThis.GPN, C = globalThis.GPNLiveCore, A = globalThis.GPNShops, T = globalThis.GPNTarget;
  const shop = A.identify(location.hostname, location.pathname);
  if (!shop) return;

  const defaults = { enabled: true, brand: "NABIAD", contains: "", prefixes: E.ACTIVE_PREFIXES.slice(), ps: E.patterns };
  const WAIT = 12000, SESSION_LIMIT = 500;
  const exact = E.isExact, golden = E.isGolden;

  let prefs = { ...defaults };
  let host = null, shadow = null, timer = null, collapsed = false, onlyExact = false, showAll = false, historyMode = false;
  const marked = new Map(), history = new Map(), alerted = new Set();
  let current = [], sig = "", batches = 0, scopeMode = "", lastScan = "—", notice = "Watching visible list", renderKey = "";
  let auto = false, attempts = 0, waiting = null, nextAt = 0, lastRequest = 0, MAX = 10, INTERVAL = 20000;
  let archiveState = "Archive ready", archivePending = false, lastArchiveSig = "";
  let targetOpen = false, targetValue = "", alertEnabled = false, audio = null;
  let learned = null, learning = false, savedSet = new Set();

  /* ---------- refresh control ---------- */
  function refreshControl() {
    if (!A.ready(shop, document)) return null;
    const named = A.refreshControl(document, shop);
    if (named) return named;
    if (learned && A.iconControl(learned.element) && A.fingerprint(learned.element) === learned.key) return learned.element;
    return null;
  }

  function pickIcon(e) {
    for (const item of e.composedPath()) {
      if (!(item instanceof Element) || item === document.body) continue;
      if (item === host) return null;
      if (item.matches("button,[role=button]") && A.iconControl(item)) return item;
    }
    return null;
  }

  document.addEventListener("click", e => {
    if (!learning || !e.isTrusted || e.composedPath().includes(host)) return;
    learning = false;
    const t = pickIcon(e);
    if (!t) { notice = "Not a recognized icon button; use manual refresh."; paint(); return; }
    learned = { element: t, key: A.fingerprint(t) };
    notice = "Refresh icon linked for this page. Click Start auto to use it.";
    paint();
  }, true);

  function stop(t) { auto = false; waiting = null; notice = t; }

  function request() {
    if (document.hidden || !prefs.enabled || !current.length || waiting || !A.ready(shop, document)) return false;
    if (Date.now() - lastRequest < INTERVAL) { notice = "Wait " + Math.round(INTERVAL / 1000) + " seconds between refreshes."; return false; }
    const t = refreshControl();
    if (!t) { stop("Stopped: refresh control unavailable."); return false; }
    lastRequest = Date.now(); nextAt = lastRequest + INTERVAL;
    waiting = { sig, deadline: lastRequest + WAIT };
    notice = "Waiting for changed list…";
    try { t.click(); } catch { stop("Stopped: refresh failed."); return false; }
    schedule();
    return true;
  }

  function tick() {
    if (document.hidden) { if (auto || waiting) stop("Stopped: tab hidden."); return; }
    const now = Date.now();
    if (waiting && now >= waiting.deadline) stop("Stopped: no changed list within 12s.");
    if (auto && !waiting && now >= nextAt) {
      if (!current.length || !A.ready(shop, document)) { stop("Stopped: no number-selection list."); return; }
      if (attempts >= MAX) stop("Completed " + MAX + " refresh attempts.");
      else if (current.some(exact)) stop("Exact / brand match found.");
      else if (request()) attempts++;
    }
  }

  /* ---------- helpers ---------- */
  const el = (tag, t, cls) => { const e = document.createElement(tag); if (t !== undefined) e.textContent = t; if (cls) e.className = cls; return e; };
  const btn = (t, f, cls) => { const b = el("button", t, cls); b.type = "button"; b.addEventListener("click", f); return b; };
  const badge = count => chrome.runtime.sendMessage({ type: "GPN_LIVE_BADGE", count }).catch(() => {});

  function clearMarks() { for (const [e, s] of marked) { e.style.outline = s.outline; e.style.outlineOffset = s.offset; } marked.clear(); }
  function mark(e, isExact) {
    if (!e || marked.has(e)) return;
    marked.set(e, { outline: e.style.outline, offset: e.style.outlineOffset });
    e.style.outline = "2px solid " + (isExact ? "#0a9a61" : "#d79b25");
    e.style.outlineOffset = "3px";
  }

  async function saveToShortlist(a) {
    const x = await chrome.storage.local.get("shortlist");
    const list = Array.isArray(x.shortlist) ? x.shortlist : [];
    if (list.some(s => s.n === a.n)) return "Already saved";
    if (list.length >= 1000) return "Shortlist full (1,000)";
    list.push({ n: a.n, status: "Live · " + A.definitions[shop].name, url: location.origin + location.pathname, price: "", note: "", starred: false, addedAt: Date.now() });
    await chrome.storage.local.set({ shortlist: list });
    return "Saved ✓";
  }

  /* ---------- panel ---------- */
  const CSS = `
  :host{all:initial}*{box-sizing:border-box}
  .panel{background:linear-gradient(180deg,#0f1b30f2,#0a1324f5);color:#eef4ff;font:13px/1.45 "Inter","Segoe UI",system-ui,sans-serif;border:1px solid #2f4768;border-radius:16px;box-shadow:0 0 0 1px #f5cf7a22,0 18px 50px #000a;overflow:hidden;backdrop-filter:blur(10px)}
  .head{padding:11px 12px 10px 14px;display:flex;align-items:center;gap:8px;background:linear-gradient(90deg,#f5cf7a1f,#5dd8ff12);border-bottom:1px solid #2a3f5e}
  .dot{width:8px;height:8px;border-radius:50%;background:#3ee6a3;box-shadow:0 0 10px #3ee6a3;flex:none}
  .dot.off{background:#7d8ea6;box-shadow:none}
  .title{flex:1;min-width:0}.title strong{font-size:13.5px;color:#f5cf7a;letter-spacing:.02em}.title small{display:block;color:#9fb2cb;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .body{padding:11px 12px 12px;max-height:min(560px,66vh);overflow:auto}
  .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:8px}
  .stats div{background:#16253d;border:1px solid #263a57;padding:7px 8px;border-radius:10px;font-size:10px;color:#9fb2cb;text-transform:uppercase;letter-spacing:.05em}
  .stats b{display:block;font:700 18px "JetBrains Mono",Consolas,monospace;color:#fff;letter-spacing:-.02em;text-transform:none}
  .stats .hit b{color:#3ee6a3}
  .notice{font-size:11px;color:#f5cf7a;padding:2px 0 6px}
  .row{border-top:1px solid #23354f;padding:8px 0;display:flex;gap:6px;align-items:center}
  .info{flex:1;min-width:0}
  .number{font:700 16px "JetBrains Mono",Consolas,monospace;letter-spacing:.02em;color:#f5cf7a}
  .exact .number{color:#3ee6a3}
  .meta{font-size:10.5px;color:#9fb2cb;overflow-wrap:anywhere}
  .tag{font-size:10px;font-weight:700;color:#3ee6a3;letter-spacing:.03em}
  .tier{display:inline-block;margin-left:6px;padding:0 6px;border-radius:999px;border:1px solid currentColor;font:700 9.5px system-ui;vertical-align:middle}
  .t-legend{color:#ff9ad5}.t-diamond{color:#7fe3ff}.t-gold{color:#f5cf7a}.t-silver{color:#c4d0df}.t-standard{color:#7d8ea6}
  button{background:#1a2a44;border:1px solid #35507a;color:#eef4ff;padding:5px 9px;border-radius:8px;cursor:pointer;font:inherit;font-size:11px}
  button:hover{border-color:#f5cf7a}button.primary{background:linear-gradient(135deg,#ffdf8e,#f5cf7a);color:#1a1406;border-color:transparent;font-weight:700}
  select,input[type=text]{background:#16253d;color:#fff;border:1px solid #35507a;border-radius:8px;padding:5px 6px;max-width:100%;font:inherit;font-size:11.5px}
  button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #f5cf7a;outline-offset:1px}
  .foot{font-size:10px;color:#6f84a1;margin:9px 0 0}
  .actions{display:flex;gap:5px;flex-wrap:wrap;margin:6px 0}
  .empty{color:#9fb2cb;padding:12px 0;text-align:center}
  label{font-size:11px;color:#c6d2e0;display:flex;align-items:center;gap:5px;margin:5px 0}
  input[type=checkbox]{accent-color:#f5cf7a}
  .box{background:#111f35;border:1px solid #263a57;border-radius:10px;padding:8px;margin:6px 0}
  [hidden]{display:none!important}
  @media (prefers-reduced-motion:reduce){*{transition:none!important}}`;

  function makePanel() {
    if (host?.isConnected) return;
    host = el("div"); host.id = "gpn-live-panel";
    host.style.cssText = "position:fixed!important;right:16px!important;bottom:16px!important;z-index:2147483646!important;width:min(400px,calc(100vw - 32px))!important;display:block!important;";
    shadow = host.attachShadow({ mode: "closed" });
    const style = el("style"); style.textContent = CSS;
    shadow.append(style);
    document.documentElement.append(host);
  }

  function paint() {
    makePanel();
    const scroll = shadow.querySelector(".body")?.scrollTop || 0, style = shadow.querySelector("style");
    shadow.replaceChildren(style);
    const panel = el("div", undefined, "panel"), head = el("div", undefined, "head"), title = el("div", undefined, "title");
    title.append(el("strong", "Golden Pattern · LIVE"), el("small", A.definitions[shop].name + " · " + (scopeMode || "waiting for SIM options")));
    head.append(el("span", undefined, "dot" + (current.length ? "" : " off")), title,
      btn("Dashboard", () => chrome.runtime.sendMessage({ type: "GPN_OPEN_DASHBOARD" }).catch(() => {})),
      btn(collapsed ? "▴" : "▾", () => { collapsed = !collapsed; paint(); }));
    head.lastChild.setAttribute("aria-label", collapsed ? "Expand panel" : "Minimize panel");
    panel.append(head);
    const body = el("div", undefined, "body"); body.hidden = collapsed;

    const stats = el("div", undefined, "stats");
    for (const [label, count, cls] of [["Current", current.length], ["Exact", current.filter(exact).length, "hit"], ["Seen", history.size], ["Batches", batches]]) {
      const d = el("div", label, cls); d.append(el("b", String(count))); stats.append(d);
    }
    body.append(stats, el("div", "Last scan " + lastScan + " · " + notice, "notice"));

    const actions = el("div", undefined, "actions");
    actions.append(btn("Rescan", () => { notice = "Manual rescan"; safeScan(true); }), btn(historyMode ? "Current list" : "History", () => { historyMode = !historyMode; paint(); }));
    if (A.ready(shop, document) && current.length) {
      actions.append(btn("New numbers", () => { if (!auto && !waiting) request(); paint(); }));
      actions.append(btn(auto ? "Stop auto" : "Start auto", () => {
        if (auto) { stop("Stopped by user."); paint(); return; }
        if (!current.length || current.some(exact)) { notice = current.length ? "Exact match already visible." : "Select a district first."; paint(); return; }
        if (!refreshControl()) { notice = "Refresh button not identified. Use Link refresh icon or refresh manually."; paint(); return; }
        attempts = 0; auto = true; nextAt = Math.max(Date.now(), lastRequest + INTERVAL);
        notice = "Auto: max " + MAX + ", " + Math.round(INTERVAL / 1000) + "s apart.";
        tick(); paint();
      }, auto ? "" : "primary"));
      if (!refreshControl()) actions.append(btn(learning ? "Cancel link" : "Link refresh icon", () => {
        learning = !learning;
        notice = learning ? "Click the shop’s refresh ICON once. Only an icon button can be linked." : "Link cancelled.";
        paint();
      }));
    }
    if (["bl", "robi", "cirkle"].includes(shop)) actions.append(btn(targetOpen ? "Hide targets" : "Targeted search", () => { targetOpen = !targetOpen; paint(); }));
    body.append(actions);

    const settings = el("div", undefined, "actions"), limit = el("select"), delay = el("select");
    limit.setAttribute("aria-label", "Refresh attempts per run"); delay.setAttribute("aria-label", "Delay between refreshes");
    for (const v of [1, 3, 5, 10]) { const o = el("option", v + " refreshes"); o.value = v; limit.append(o); }
    for (const v of [20, 30, 45, 60, 120]) { const o = el("option", v + " sec apart"); o.value = v; delay.append(o); }
    limit.value = MAX; delay.value = INTERVAL / 1000; limit.disabled = delay.disabled = auto || !!waiting;
    limit.onchange = () => { MAX = Number(limit.value); };
    delay.onchange = () => { INTERVAL = Number(delay.value) * 1000; };
    settings.append(limit, delay, btn(alertEnabled ? "🔔 Sound on" : "🔕 Sound off", async () => {
      try { if (!alertEnabled) { audio = audio || new AudioContext(); await audio.resume(); } alertEnabled = !alertEnabled; paint(); }
      catch { notice = "Audio unavailable"; paint(); }
    }));
    body.append(settings);

    if (targetOpen) {
      const target = el("div", undefined, "box"), pick = el("select"), input = el("input");
      for (const v of T.targets(E, prefs.brand)) { const o = el("option", v); o.value = v; pick.append(o); }
      input.type = "text"; input.inputMode = "numeric"; input.maxLength = 8; input.placeholder = "3–8 digit target";
      input.value = targetValue || pick.value;
      input.oninput = () => { targetValue = input.value; };
      pick.onchange = () => { targetValue = pick.value; input.value = targetValue; };
      target.append(el("div", "Targeted suffix / number search", "tag"), pick, input, btn("Copy target", async () => {
        if (!T.query(input.value)) { notice = "Enter 3–8 digits"; paint(); return; }
        try { await navigator.clipboard.writeText(input.value); notice = "Copied. Paste into the shop search field and submit manually."; } catch { notice = "Copy failed"; }
        paint();
      }), el("p", "Use the shop’s own search field. Banglalink accepts 3–6 suffix digits. Robi/Cirkle may require the full 8 digits after the prefix. No automatic submission.", "foot"));
      body.append(target);
    }

    body.append(el("div", archiveState, "meta"));
    const allLabel = el("label"), allCheck = el("input");
    allCheck.type = "checkbox"; allCheck.checked = showAll;
    allCheck.onchange = () => { showAll = allCheck.checked; if (showAll) onlyExact = false; paint(); };
    allLabel.append(allCheck, document.createTextNode("Show all detected SIM numbers"));
    const label = el("label"), check = el("input");
    check.type = "checkbox"; check.checked = onlyExact;
    check.onchange = () => { onlyExact = check.checked; if (onlyExact) showAll = false; paint(); };
    label.append(check, document.createTextNode("Exact template / brand only"));
    body.append(allLabel, label);
    if (auto) body.append(el("div", "Auto search: " + attempts + "/" + MAX + " requests", "tag"));

    const rows = historyMode ? C.rank([...history.values()], exact) : current;
    const show = onlyExact ? rows.filter(exact) : showAll ? rows : rows.filter(a => exact(a) || golden(a));
    const liveSet = new Set(current.map(r => r.n));
    body.append(el("div", historyMode ? "Session history — not current stock" : "Current visible list", "meta"));
    if (!show.length) body.append(el("div", rows.length ? "No matching golden pattern in this batch." : "No number detected yet.", "empty"));
    for (const a of show.slice(0, 100)) {
      const row = el("div", undefined, "row" + (exact(a) ? " exact" : "")), info = el("div", undefined, "info"), num = el("div", E.format(a.n), "number");
      num.append(el("span", a.tierLabel, "tier t-" + a.tier));
      info.append(num,
        el("div", (exact(a) ? "EXACT / BRAND MATCH" : golden(a) ? "OTHER GOLDEN PATTERN" : "NO SPECIAL PATTERN") + (historyMode ? (liveSet.has(a.n) ? " · CURRENT" : " · SEEN EARLIER") : ""), "tag"),
        el("div", ([...a.hits, ...a.tags].join(" · ") || "—") + " · " + a.score + " pts", "meta"));
      if (historyMode) info.append(el("div", "Last seen " + new Date(a.lastSeen).toLocaleTimeString(), "meta"));
      const copy = btn("Copy", async () => { try { await navigator.clipboard.writeText(a.n); copy.textContent = "Copied"; } catch { copy.textContent = "Failed"; } });
      const save = btn(savedSet.has(a.n) ? "★" : "☆", async () => {
        try {
          const r = await saveToShortlist(a);
          if (r.startsWith("Shortlist full")) { notice = r; paint(); return; }
          savedSet.add(a.n); save.textContent = "★";
        } catch { save.textContent = "!"; }
      });
      save.title = "Save to shortlist";
      row.append(info, copy, save);
      body.append(row);
    }
    if (show.length > 100) body.append(el("div", "Showing top 100 of " + show.length, "foot"));
    if (historyMode) {
      body.append(btn("Copy all matches", async () => {
        try { await navigator.clipboard.writeText(show.map(a => a.n).join("\n")); notice = "Copied " + show.length + " numbers"; } catch { notice = "Copy failed"; }
        paint();
      }), btn("Clear history", () => { history.clear(); C.merge(history, current, Date.now(), SESSION_LIMIT); batches = current.length ? 1 : 0; paint(); }));
    }
    body.append(el("p", "Session history 500 · dashboard archive 50,000, local only. Auto refresh is opt-in and bounded; no booking. Confirm stock with the operator.", "foot"));
    panel.append(body);
    shadow.append(panel);
    body.scrollTop = scroll;
  }

  /* ---------- scanning ---------- */
  function scan(force = false) {
    timer = null;
    if (!prefs.enabled) { stop("Disabled"); clearMarks(); host?.remove(); renderKey = ""; badge(0); return; }
    if (!document.body) return;
    let locations = new Map();
    if (A.ready(shop, document)) { const d = A.candidates(document, shop, E); locations = d.nums; scopeMode = d.mode; }
    else { scopeMode = "Waiting for number selection"; stop("Complete delivery selection manually."); }

    const ps = E.safeTemplates(prefs.ps), rows = [];
    for (const n of locations.keys()) {
      if (!prefs.prefixes.includes(n.slice(0, 3)) || !n.includes(prefs.contains || "")) continue;
      rows.push(E.analyze(n, ps, prefs.brand));
    }
    rows.sort((a, b) => Number(exact(b)) - Number(exact(a)) || b.score - a.score || a.n.localeCompare(b.n));

    const key = JSON.stringify(rows.map(r => r.n + r.score)), newSig = C.signature(rows), now = Date.now();
    if (rows.length && newSig !== sig) {
      sig = newSig; batches++; C.merge(history, rows, now, SESSION_LIMIT);
      if (waiting && sig !== waiting.sig) { waiting = null; notice = "New batch received."; }
      else if (!auto) notice = "Visible list updated.";
    }
    if (rows.length && newSig !== lastArchiveSig && !archivePending) {
      archivePending = true;
      const batchSig = newSig;
      chrome.runtime.sendMessage({ type: "GPN_ARCHIVE", shop, nums: rows.map(r => r.n) })
        .then(r => { archiveState = r?.ok ? "Archived locally ✓" : "Archive write failed"; lastArchiveSig = batchSig; })
        .catch(() => { archiveState = "Archive unavailable"; lastArchiveSig = batchSig; })
        .finally(() => { archivePending = false; renderKey = ""; schedule(); });
    }
    if (alertEnabled && audio && rows.some(a => exact(a) && !alerted.has(a.n))) {
      try {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; g.gain.value = .08; o.connect(g); g.connect(audio.destination);
        o.start(); o.stop(audio.currentTime + .25);
      } catch {}
    }
    for (const a of rows.filter(exact)) alerted.add(a.n);

    current = rows; lastScan = new Date(now).toLocaleTimeString();
    if (auto && rows.some(exact)) stop("Exact / brand match found.");
    clearMarks();
    for (const a of rows) if (exact(a) || golden(a)) for (const p of locations.get(a.n) || []) mark(p, exact(a));
    tick();
    const rk = JSON.stringify([key, history.size, batches, notice, auto, attempts, !!waiting, archiveState]);
    if (rk !== renderKey || force || !host?.isConnected) { renderKey = rk; paint(); badge(rows.filter(exact).length); }
    else { const s = shadow?.querySelector(".notice"); if (s) s.textContent = "Last scan " + lastScan + " · " + notice; }
  }

  function safeScan(force = false) { try { scan(force); } catch (e) { stop("Scan error — try Rescan."); console.warn("Golden Pattern live scan:", e); } }
  function schedule() { clearTimeout(timer); timer = setTimeout(safeScan, 250); }

  const poll = setInterval(() => { if (!document.hidden && prefs.enabled) { clearTimeout(timer); safeScan(); } }, 2000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { if (auto || waiting) stop("Stopped: tab hidden."); } else schedule(); });
  document.addEventListener("click", e => {
    if (!e.isTrusted) return;
    const t = refreshControl();
    if (t && (e.target === t || t.contains(e.target))) { lastRequest = Date.now(); if (auto || waiting) stop("Manual refresh detected."); notice = "Waiting for manual refresh…"; schedule(); }
  }, true);

  chrome.storage.local.get(["livePrefs", "shortlist"]).then(x => {
    prefs = { ...defaults, ...x.livePrefs };
    savedSet = new Set((Array.isArray(x.shortlist) ? x.shortlist : []).map(s => s.n));
    schedule();
  }).catch(schedule);
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== "local") return;
    if (c.shortlist) { savedSet = new Set((Array.isArray(c.shortlist.newValue) ? c.shortlist.newValue : []).map(s => s.n)); renderKey = ""; schedule(); }
    if (c.livePrefs) { prefs = { ...defaults, ...c.livePrefs.newValue }; stop("Preferences updated."); history.clear(); sig = ""; batches = 0; renderKey = ""; schedule(); }
  });
  const observer = new MutationObserver(records => {
    if (records.some(r => r.type === "attributes" || r.type === "characterData" || [...r.addedNodes, ...r.removedNodes].some(n => n !== host))) schedule();
  });
  observer.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "aria-hidden", "value"] });
  window.addEventListener("pagehide", () => { stop("Page closed"); clearTimeout(timer); clearInterval(poll); observer.disconnect(); clearMarks(); });
})();
