/* Golden Pattern Number — Intelligence Studio dashboard controller. */
"use strict";
(() => {
  const E = GPN, H = GPNHistory, T = GPNTarget, S = GPNStudio, SH = GPNShops, U = GPNUI;
  const { el, button, link, toast } = U;
  const $ = id => document.getElementById(id);
  const GEN_PAGE = 50, DAY = 86400000;

  let data = [], filtered = [], generated = [], gFiltered = [], analyzed = [], saved = [];
  let aPage = 0, gPage = 0, prefs = { brand: "NABIAD", ps: E.patterns }, generation = null, lastFocus = null;

  const status = t => { $("status").textContent = t; };
  const fail = e => { status(e.message || String(e)); toast(e.message || String(e)); };
  const opt = (s, v, t) => { const o = el("option", t); o.value = v; s.append(o); };
  const ago = ts => { const s = Math.round((Date.now() - ts) / 1000); return s < 60 ? s + "s ago" : s < 3600 ? Math.round(s / 60) + "m ago" : s < 86400 ? Math.round(s / 3600) + "h ago" : Math.round(s / 86400) + "d ago"; };
  const signals = a => {
    const d = el("div", null, "sig"), parts = [...a.hits.map(h => h), ...a.tags.filter(t => t !== "Exact template")];
    d.textContent = parts.length ? parts.join(" · ") + " " : "No special pattern ";
    d.append(el("b", "· " + (a.studioScore ?? a.score) + " pts"));
    return d;
  };

  /* ---------- background worker (falls back to the main thread) ---------- */
  const worker = (() => { try { return new Worker("studio-worker.js"); } catch { return null; } })();
  let seq = 0; const waiting = new Map();
  if (worker) {
    worker.onmessage = ({ data: m }) => { const w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.ok ? w.resolve(m) : w.reject(new Error(m.error)); };
    worker.onerror = e => { for (const w of waiting.values()) w.reject(new Error(e.message || "Worker failed")); waiting.clear(); };
  }
  function task(msg) {
    const local = () => {
      const t0 = performance.now();
      const result = msg.type === "rank" ? S.rank(E, msg.options, msg.archive)
        : msg.rows.map(r => ({ ...r, ...E.analyze(r.n, E.safeTemplates(msg.ps), msg.brand) }));
      return { result, ms: Math.round(performance.now() - t0) };
    };
    if (!worker) return Promise.resolve().then(local);
    const id = ++seq;
    return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker.postMessage({ ...msg, id }); })
      .catch(e => { if (/Worker failed/.test(e.message)) return local(); throw e; });
  }

  /* ---------- static setup ---------- */
  const version = chrome.runtime.getManifest().version;
  $("sideVersion").textContent = "v" + version + " · Intelligence Studio";
  $("footer").textContent = "Golden Pattern Number v" + version + " · Local-first · Historical observations are not live stock.";
  for (const [k, v] of Object.entries(H.names)) { opt($("shop"), k, v); opt($("targetShop"), k, v); }
  for (const t of E.TIERS) opt($("tierFilter"), t.id, t.label);
  for (const [p, o] of Object.entries(E.operators)) opt($("prefix"), p, p + " · " + o);
  $("prefix").value = "013";
  // Template library grouped by family; Classic 14 selected by default.
  for (const g of E.LIBRARY) {
    const fs = el("fieldset", null, "tgroup"), lg = el("legend"), grid = el("div", null, "pattern-grid"), count = el("span", "", "count");
    const setAll = v => { for (const c of grid.querySelectorAll("input")) c.checked = v; updateEstimate(); };
    lg.append(el("span", g.label), count, el("span", g.hint, "muted"), button("All", () => setAll(true)), button("None", () => setAll(false)));
    for (const p of g.templates) {
      const l = el("label", null, null, { title: E.templateSize(p).toLocaleString() + " numbers per series" }), c = el("input");
      c.type = "checkbox"; c.value = p; c.checked = g.id === "classic";
      l.append(c, document.createTextNode(p)); grid.append(l);
    }
    fs.append(lg, grid); $("patterns").append(fs);
  }
  function updateEstimate() {
    for (const fs of $("patterns").querySelectorAll(".tgroup")) {
      const all = fs.querySelectorAll("input").length, on = fs.querySelectorAll("input:checked").length;
      fs.querySelector(".count").textContent = on + "/" + all;
    }
    try {
      const o = options(), n = E.estimate(o.prefixes, o.patterns.filter(p => { try { E.clean(p); return true; } catch { return false; } }));
      $("estimate").textContent = o.patterns.length + " templates · up to " + n.toLocaleString() + " candidates" + (n > S.MAX_CANDIDATES ? " — over the " + S.MAX_CANDIDATES.toLocaleString() + " limit, pick one series or fewer templates" : "");
      $("estimate").style.color = n > S.MAX_CANDIDATES ? "var(--danger)" : "";
    } catch { $("estimate").textContent = ""; }
  }
  $("patterns").addEventListener("change", updateEstimate);
  for (const [label, pts] of E.SCORE_GUIDE) $("scoreTable").append(el("span", label), el("span", "+" + pts));

  U.loadTheme().then(t => { $("themeName").textContent = t; }); U.watchTheme();
  $("themeBtn").onclick = async () => { $("themeName").textContent = await U.cycleTheme(); };

  /* ---------- overview ---------- */
  function stat(k, v, cls = "") { const d = el("div", k, "stat " + cls); d.append(el("b", typeof v === "number" ? v.toLocaleString() : v)); $("stats").append(d); }

  function hbars(box, items, color) {
    box.replaceChildren();
    const max = Math.max(1, ...items.map(i => i[1]));
    if (!items.some(i => i[1])) { box.append(el("div", "No observations yet — open an official shop to start the archive.", "empty-chart")); return; }
    for (const [label, val, c] of items) {
      const row = el("div", null, "hbar"), track = el("div", null, "track"), fill = el("div", null, "fill");
      fill.style.width = (val / max * 100) + "%";
      if (c || color) fill.style.background = c || color;
      track.append(fill); row.append(el("span", label, "lbl", { title: label }), track, el("span", val.toLocaleString(), "val"));
      box.append(row);
    }
  }

  function spark(box, daily, start) {
    const NS = "http://www.w3.org/2000/svg", w = 280, h = 92, pad = 14, n = daily.length, max = Math.max(1, ...daily), bw = (w - 4) / n;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Observations per day for the last " + n + " days: " + daily.join(", "));
    daily.forEach((v, i) => {
      const bh = Math.max(v ? 3 : 1, (v / max) * (h - pad - 6)), r = document.createElementNS(NS, "rect");
      r.setAttribute("x", 2 + i * bw + 1); r.setAttribute("y", h - pad - bh); r.setAttribute("width", Math.max(2, bw - 3)); r.setAttribute("height", bh); r.setAttribute("rx", 2);
      r.setAttribute("class", "bar" + (i === n - 1 ? " today" : ""));
      const t = document.createElementNS(NS, "title"); t.textContent = new Date(start + i * DAY).toLocaleDateString() + ": " + v; r.append(t);
      svg.append(r);
    });
    for (const [i, txt] of [[0, new Date(start).toLocaleDateString(undefined, { month: "short", day: "numeric" })], [n - 1, "today"]]) {
      const t = document.createElementNS(NS, "text"); t.setAttribute("x", i ? w - 2 : 2); t.setAttribute("y", h - 2); t.setAttribute("class", "axis");
      t.setAttribute("text-anchor", i ? "end" : "start"); t.textContent = txt; svg.append(t);
    }
    box.replaceChildren(svg);
  }

  function renderOverview() {
    const ins = S.insights(data);
    $("stats").replaceChildren();
    stat("Stored observations", data.length, "accent");
    stat("Exact / brand", data.filter(E.isExact).length, "good");
    stat("Golden patterns", data.filter(a => E.isGolden(a) || E.isExact(a)).length);
    stat("Legend + Diamond", (ins.byTier.legend || 0) + (ins.byTier.diamond || 0));
    stat("Shortlist", saved.length);
    const latest = data.reduce((m, a) => Math.max(m, a.lastSeen || 0), 0);
    stat("Last observation", latest ? ago(latest) : "—");
    hbars($("tierChart"), E.TIERS.map(t => [t.label, ins.byTier[t.id] || 0, "var(--tier-" + t.id + ")"]));
    hbars($("tagChart"), ins.topTags);
    hbars($("shopChart"), Object.entries(H.names).map(([k, v]) => [v, ins.byShop[k] || 0]));
    spark($("activityChart"), ins.daily, ins.start);
    const total = ins.daily.reduce((a, b) => a + b, 0);
    $("activityHint").textContent = total.toLocaleString() + " numbers last seen in the past 14 days (by most recent sighting).";
    for (const a of $("shopLinks").querySelectorAll("[data-shop]")) a.querySelector(".cnt").textContent = (ins.byShop[a.dataset.shop] || 0).toLocaleString() + " archived";
  }

  /* ---------- archive table ---------- */
  function emptyRow(tbody, cols, text) { const tr = el("tr", null, "empty-row"), td = el("td", text); td.colSpan = cols; tr.append(td); tbody.append(tr); }
  function stop(fn) { return (ev, b) => { ev.stopPropagation(); return fn(ev, b); }; }

  function render(reset = false) {
    if (reset) aPage = 0;
    const q = $("query").value.replace(/\D/g, ""), mode = $("match").value, shop = $("shop").value, tier = $("tierFilter").value;
    const sort = $("sort").value, size = Number($("top").value), since = Number($("since").value), cutoff = since ? Date.now() - since * DAY : 0;
    filtered = data.filter(a => (!shop || a.shop === shop) && (!tier || a.tier === tier) && a.n.includes(q) && a.lastSeen >= cutoff &&
      (mode === "all" || E.isExact(a) || (mode === "golden" && E.isGolden(a))));
    const cmp = {
      recent: (a, b) => b.lastSeen - a.lastSeen,
      first: (a, b) => b.firstSeen - a.firstSeen,
      number: (a, b) => a.n.localeCompare(b.n),
      rank: (a, b) => Number(E.isExact(b)) - Number(E.isExact(a)) || b.score - a.score || b.lastSeen - a.lastSeen || a.n.localeCompare(b.n)
    }[sort];
    filtered.sort(cmp);
    const pages = Math.ceil(filtered.length / size);
    aPage = Math.min(aPage, Math.max(0, pages - 1));
    $("count").textContent = filtered.length.toLocaleString() + " matched · showing " + (filtered.length ? aPage * size + 1 : 0) + "–" + Math.min((aPage + 1) * size, filtered.length) + " of " + data.length.toLocaleString() + " archived";
    const tbody = $("rows"); tbody.replaceChildren();
    if (!filtered.length) emptyRow(tbody, 6, data.length ? "No archived number matches these filters." : "Archive is empty. Open an official shop (Operator directory) and display its numbers.");
    for (const a of filtered.slice(aPage * size, (aPage + 1) * size)) {
      const tr = el("tr"), act = el("td", null, "act"), tierTd = el("td");
      tierTd.append(U.tierBadge(a));
      act.append(button("Copy", stop(() => U.copy(a.n))), button("Target", stop(() => choose(a.n, a.shop))), button(isSaved(a.n) ? "★" : "☆", stop((ev, b) => saveNumber(a, b))));
      const sig = el("td"); sig.append(signals(a));
      tr.append(el("td", E.format(a.n), "num" + (E.isExact(a) ? " exact" : "")), tierTd, el("td", H.names[a.shop]), sig, el("td", ago(a.lastSeen), null, { title: new Date(a.lastSeen).toLocaleString() }), act);
      tr.tabIndex = 0;
      tr.onclick = () => openDrawer(a, "archive");
      tr.onkeydown = ev => { if (ev.key === "Enter") openDrawer(a, "archive"); };
      tbody.append(tr);
    }
    pager("a", aPage, filtered.length, size);
  }

  function pager(p, page, total, size) {
    const count = Math.ceil(total / size);
    $(p + "Page").textContent = count ? (page + 1) + " / " + count : "0 / 0";
    $(p + "Prev").disabled = page === 0; $(p + "Next").disabled = page + 1 >= count;
  }

  /* ---------- Pattern Studio ---------- */
  function showTargets() {
    const brand = $("brand").value, code = E.phoneword(brand);
    $("brandCode").textContent = "Keypad code: " + (code || "—") + (code && code.length < 3 ? " (needs 3+ letters to score)" : "");
    $("targetList").replaceChildren();
    for (const n of T.targets(E, brand)) {
      const d = el("div", null, "target");
      d.append(el("strong", n), button("Copy", () => U.copy(n)), button("Use", () => { $("suffix").value = n; toast("Required ending set to " + n); }));
      $("targetList").append(d);
    }
  }

  function choose(n, shop) {
    $("targetNumber").value = n;
    const k = shop || S.shopFor(n);
    if (k) $("targetShop").value = k;
    showQuery();
    closeDrawer();
    $("queryResult").scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function showQuery() {
    const k = $("targetShop").value, q = S.query($("targetNumber").value.trim(), k);
    $("queryResult").textContent = q ? q.prefix + " · " + q.value + " — " + q.note : "Enter a full candidate belonging to the selected operator.";
    $("copyQuery").disabled = !q;
    $("openShop").href = SH.portals[k];
  }

  function options() {
    const p = $("prefix").value;
    return {
      prefixes: p === "active" ? E.ACTIVE_PREFIXES : [p],
      patterns: [...$("patterns").querySelectorAll("input:checked")].map(x => x.value).concat($("custom").value.split(/\n/).map(x => x.trim()).filter(Boolean)),
      middle: $("middle").value.trim(), suffix: $("suffix").value.trim(), digits: $("digits").value.trim(), brand: $("brand").value
    };
  }

  async function generate() {
    const btn = $("generate");
    try {
      const o = options();
      btn.disabled = true; $("generatedSummary").replaceChildren(el("span", null, "busy-dot"), document.createTextNode("Generating in background…"));
      const { result, ms } = await task({ type: "rank", options: o, archive: data.map(r => ({ n: r.n })) });
      generation = o; generated = result; gPage = 0; renderGenerated();
      status("Generated " + generated.length.toLocaleString() + " theoretical candidates in " + ms + " ms.");
    } catch (e) { fail(e); $("generatedSummary").textContent = e.message; }
    finally { btn.disabled = false; }
  }

  function renderGenerated() {
    gFiltered = $("observedOnly").checked ? generated.filter(a => a.observed) : generated;
    gPage = Math.min(gPage, Math.max(0, Math.ceil(gFiltered.length / GEN_PAGE) - 1));
    if (generated.length || generation) $("generatedSummary").textContent = generated.length.toLocaleString() + " theoretical candidates · " + generated.filter(a => a.observed).length.toLocaleString() + " historically observed · " + gFiltered.length.toLocaleString() + " in view";
    const tbody = $("generated"); tbody.replaceChildren();
    if (!gFiltered.length) emptyRow(tbody, 5, generation ? "No candidate matches these constraints." : "Configure templates and press Generate & rank.");
    for (const a of gFiltered.slice(gPage * GEN_PAGE, (gPage + 1) * GEN_PAGE)) {
      const tr = el("tr"), act = el("td", null, "act"), tierTd = el("td"), sig = el("td");
      tierTd.append(U.tierBadge(a)); sig.append(signals(a));
      act.append(button("Copy", stop(() => U.copy(a.n))), button("Target", stop(() => choose(a.n))), button(isSaved(a.n) ? "★" : "☆", stop((ev, b) => saveNumber({ ...a, status: "Generated · not stock" }, b))));
      tr.append(el("td", E.format(a.n), "num"), tierTd, sig, el("td", a.observed ? "Seen previously" : "Theoretical only", a.observed ? "seen" : "muted"), act);
      tr.tabIndex = 0;
      tr.onclick = () => openDrawer(a, "generated");
      tr.onkeydown = ev => { if (ev.key === "Enter") openDrawer(a, "generated"); };
      tbody.append(tr);
    }
    pager("g", gPage, gFiltered.length, GEN_PAGE);
    $("candidateExport").disabled = !gFiltered.length;
  }

  /* ---------- quick analyzer ---------- */
  function analyzeText(text) {
    const ps = E.safeTemplates(prefs.ps), nums = E.extract(String(text).slice(0, 2000000));
    const known = new Map(data.map(a => [a.n, a]));
    analyzed = nums.map(n => ({ ...E.analyze(n, ps, prefs.brand), observed: known.has(n), status: "Analyzer · unverified" }))
      .sort((a, b) => Number(E.isExact(b)) - Number(E.isExact(a)) || b.score - a.score || a.n.localeCompare(b.n));
    renderAnalyzed();
  }
  function renderAnalyzed() {
    const only = $("anGolden").checked, rows = only ? analyzed.filter(a => E.isExact(a) || E.isGolden(a)) : analyzed;
    $("anSummary").textContent = analyzed.length ? analyzed.length.toLocaleString() + " numbers found · " + analyzed.filter(E.isExact).length + " exact/brand · " + rows.length + " shown" : "";
    $("anExport").disabled = !rows.length;
    const tbody = $("anRows"); tbody.replaceChildren();
    if (!rows.length) emptyRow(tbody, 5, analyzed.length ? "No golden numbers in this text." : "Paste text above and press Analyze.");
    for (const a of rows.slice(0, 500)) {
      const tr = el("tr"), act = el("td", null, "act"), tierTd = el("td"), sig = el("td");
      tierTd.append(U.tierBadge(a)); sig.append(signals(a));
      act.append(button("Copy", stop(() => U.copy(a.n))), button(isSaved(a.n) ? "★" : "☆", stop((ev, b) => saveNumber(a, b))));
      tr.append(el("td", E.format(a.n), "num" + (E.isExact(a) ? " exact" : "")), tierTd, el("td", a.operator), sig, act);
      tr.onclick = () => openDrawer(a, "analyzer");
      tbody.append(tr);
    }
    return rows;
  }

  /* ---------- shortlist ---------- */
  const isSaved = n => saved.some(s => s.n === n);
  async function persistSaved() { await chrome.storage.local.set({ shortlist: saved }); }
  async function saveNumber(a, b) {
    if (isSaved(a.n)) { toast("Already in shortlist"); return; }
    if (saved.length >= 1000) throw new Error("Shortlist limit: 1,000.");
    saved.push({ n: a.n, status: a.status || (a.shop ? "Archive · " + H.names[a.shop] : "Saved"), url: a.url || "", price: "", note: "", starred: false, addedAt: Date.now() });
    await persistSaved();
    if (b) b.textContent = "★";
    toast("Saved " + E.format(a.n));
  }
  function shortlistRows() {
    const ps = E.safeTemplates(prefs.ps);
    return saved.map(s => ({ ...E.analyze(s.n, ps, prefs.brand), ...s })).sort((a, b) => Number(!!b.starred) - Number(!!a.starred) || b.score - a.score);
  }
  function renderShortlist() {
    const tbody = $("slRows"); tbody.replaceChildren();
    const rows = shortlistRows();
    if (!rows.length) emptyRow(tbody, 6, "No saved numbers yet. Use ☆ on any row to save it.");
    for (const r of rows) {
      const tr = el("tr"), tierTd = el("td"), sig = el("td"), priceTd = el("td"), noteTd = el("td"), act = el("td", null, "act");
      tierTd.append(U.tierBadge(r)); sig.append(signals(r));
      const price = el("input", null, null, { type: "number", min: "0", step: ".01", placeholder: "—", "aria-label": "Seller quote BDT for " + r.n }); price.value = r.price || "";
      price.onclick = ev => ev.stopPropagation(); price.onchange = () => update(r.n, { price: price.value });
      const note = el("input", null, null, { type: "text", maxlength: "200", placeholder: "Add note", "aria-label": "Note for " + r.n }); note.value = r.note || "";
      note.onclick = ev => ev.stopPropagation(); note.onchange = () => update(r.n, { note: note.value.slice(0, 200) });
      priceTd.append(price); noteTd.append(note);
      act.append(button(r.starred ? "★" : "☆", stop(() => update(r.n, { starred: !r.starred }))), button("Copy", stop(() => U.copy(r.n))), button("Remove", stop(async () => { saved = saved.filter(x => x.n !== r.n); await persistSaved(); }), "danger"));
      tr.append(el("td", E.format(r.n), "num"), tierTd, sig, priceTd, noteTd, act);
      tr.onclick = () => openDrawer(r, "shortlist");
      tbody.append(tr);
    }
  }
  async function update(n, patch) { const s = saved.find(x => x.n === n); if (!s) return; Object.assign(s, patch); await persistSaved(); }

  /* ---------- detail drawer ---------- */
  function openDrawer(a, ctx) {
    lastFocus = document.activeElement;
    const arch = data.find(r => r.n === a.n);
    $("dOperator").textContent = a.operator + (arch && H.names[arch.shop] !== a.operator ? " · seen on " + H.names[arch.shop] : "");
    $("dNumber").textContent = E.format(a.n);
    $("dTier").replaceChildren(U.tierBadge(a));
    $("dScore").textContent = a.score;
    const items = [...(a.points || [])].sort((x, y) => y.points - x.points).map(p => [p.tag, p.points]);
    if (a.studioScore && a.studioScore > a.score) items.push(["Studio: sequential middle", a.studioScore - a.score]);
    hbars($("dPoints"), items.length ? items : [["No special pattern", 0]]);
    if (a.hits.length) $("dPoints").append(el("p", "Templates: " + a.hits.join(", "), "hint mono"));
    const ds = E.digitStats(a.n), max = Math.max(...ds.counts);
    $("dDigits").replaceChildren(...ds.counts.map((c, d) => { const col = el("div"), bar = el("i"); bar.style.height = (c / max * 64) + "px"; col.title = d + ": " + c; col.append(bar, document.createTextNode(String(d))); return col; }));
    $("dDigitHint").textContent = ds.distinct + " distinct digits · digit sum " + ds.sum + ". Fewer distinct digits are easier to remember.";
    const ev = $("dEvidence"); ev.replaceChildren();
    if (arch) {
      ev.append(el("div", "Archived from " + H.names[arch.shop] + " · first seen " + new Date(arch.firstSeen).toLocaleString() + " · last seen " + new Date(arch.lastSeen).toLocaleString()));
      if (/^https:\/\//.test(arch.url || "")) ev.append(link("Source page ↗", arch.url, ""));
    } else ev.append(el("div", ctx === "generated" ? "Theoretical candidate — never observed in your archive." : "Not in your archive. Unverified observation."));
    ev.append(el("div", "Historical sightings are not stock. Confirm with the operator or seller."));
    const k = S.shopFor(a.n), q = k ? S.query(a.n, k) : null;
    $("dQuery").textContent = q ? H.names[k] + ": " + q.prefix + " · " + q.value + " — " + q.note : "No supported official shop for this prefix.";
    const acts = $("dActions"); acts.replaceChildren(
      button("Copy number", () => U.copy(a.n), "primary"),
      button(isSaved(a.n) ? "★ Saved" : "☆ Save", (e2, b) => saveNumber(a, b)),
      button("Use as target", () => choose(a.n, arch?.shop))
    );
    if (q) acts.append(button("Copy query", () => U.copy(q.value)), link("Open shop ↗", SH.portals[k]));
    $("drawer").hidden = false; $("drawerBackdrop").hidden = false;
    $("dClose").focus();
  }
  function closeDrawer() {
    if ($("drawer").hidden) return;
    $("drawer").hidden = true; $("drawerBackdrop").hidden = true;
    lastFocus?.focus?.();
  }
  $("dClose").onclick = closeDrawer; $("drawerBackdrop").onclick = closeDrawer;

  /* ---------- data loading ---------- */
  async function load() {
    try {
      status("Loading archive…");
      const x = await chrome.storage.local.get(["livePrefs", "shortlist"]);
      prefs = { ...prefs, ...x.livePrefs };
      saved = Array.isArray(x.shortlist) ? x.shortlist : [];
      const raw = await H.read();
      const { result, ms } = await task({ type: "analyze", rows: raw, ps: prefs.ps, brand: prefs.brand });
      data = result;
      renderOverview(); render(); renderShortlist();
      if (generation) { const r = await task({ type: "rank", options: generation, archive: data.map(r => ({ n: r.n })) }); generated = r.result; renderGenerated(); }
      status("Archive refreshed " + new Date().toLocaleTimeString() + " · " + data.length.toLocaleString() + " / " + H.LIMIT.toLocaleString() + " capacity · analysed in " + ms + " ms");
    } catch (e) { fail(e); }
  }

  /* ---------- events ---------- */
  for (const id of ["shop", "match", "sort", "top", "tierFilter", "since"]) $(id).addEventListener("change", () => render(true));
  $("query").addEventListener("input", U.debounce(() => render(true), 140));
  $("globalSearch").addEventListener("input", U.debounce(() => {
    $("query").value = $("globalSearch").value.replace(/\D/g, "");
    render(true);
    if ($("query").value) document.getElementById("numbers").scrollIntoView({ behavior: "smooth" });
  }, 220));
  $("aPrev").onclick = () => { aPage--; render(); }; $("aNext").onclick = () => { aPage++; render(); };
  $("gPrev").onclick = () => { gPage--; renderGenerated(); }; $("gNext").onclick = () => { gPage++; renderGenerated(); };
  $("allPatterns").onclick = () => { for (const c of $("patterns").querySelectorAll("input")) c.checked = true; updateEstimate(); };
  $("noPatterns").onclick = () => { for (const c of $("patterns").querySelectorAll("input")) c.checked = false; updateEstimate(); };
  for (const id of ["prefix", "custom"]) $(id).addEventListener(id === "custom" ? "input" : "change", updateEstimate);
  $("brand").oninput = showTargets;
  $("targetShop").onchange = showQuery; $("targetNumber").oninput = showQuery;
  $("copyQuery").onclick = () => { const q = S.query($("targetNumber").value.trim(), $("targetShop").value); if (q) U.copy(q.value).catch(fail); };
  $("generate").onclick = generate;
  $("observedOnly").onchange = () => { gPage = 0; renderGenerated(); };
  $("refresh").onclick = load;
  $("anRun").onclick = () => analyzeText($("anInput").value);
  $("anGolden").onchange = renderAnalyzed;
  $("anExport").onclick = () => {
    const rows = $("anGolden").checked ? analyzed.filter(a => E.isExact(a) || E.isGolden(a)) : analyzed;
    U.download("gpn-analyzer.csv", U.csv([["Number", "Operator", "Tier", "Score", "Templates", "Signals", "In archive"], ...rows.map(a => ["'" + a.n, a.operator, a.tierLabel, a.score, a.hits.join(" | "), a.tags.join(" | "), a.observed ? "yes" : "no"])]), "text/csv;charset=utf-8");
  };

  $("export").onclick = () => U.download("gpn-observations.csv", U.csv([["Number", "Shop", "Tier", "Score", "Templates", "Signals", "First seen", "Last seen", "Source"],
    ...filtered.map(a => ["'" + a.n, H.names[a.shop], a.tierLabel, a.score, a.hits.join(" | "), a.tags.join(" | "), new Date(a.firstSeen).toISOString(), new Date(a.lastSeen).toISOString(), a.url])]), "text/csv;charset=utf-8");
  $("candidateExport").onclick = () => U.download("gpn-candidates.csv", U.csv([["Number", "Tier", "Score", "Templates", "Signals", "Evidence"],
    ...gFiltered.map(a => ["'" + a.n, a.tierLabel, a.studioScore, a.hits.join(" | "), a.tags.join(" | "), a.observed ? "Historical observation" : "Theoretical"])]), "text/csv;charset=utf-8");
  $("slCsv").onclick = () => U.download("gpn-shortlist.csv", U.csv([["Number", "Operator", "Tier", "Score", "Signals", "Seller quote BDT", "Note", "Starred", "Status", "Source"],
    ...shortlistRows().map(r => ["'" + r.n, r.operator, r.tierLabel, r.score, r.tags.join(" | "), r.price || "", r.note || "", r.starred ? "yes" : "", r.status || "", r.url || ""])]), "text/csv;charset=utf-8");
  $("slJson").onclick = () => U.download("golden-pattern-shortlist.json", JSON.stringify({ schema: "gpn-shortlist-v1", createdAt: new Date().toISOString(), items: saved }, null, 1), "application/json");

  $("backupDownload").onclick = async () => {
    try { U.download("gpn-history-backup.json", JSON.stringify({ schema: "gpn-history-v1", createdAt: new Date().toISOString(), records: await H.read() }), "application/json"); toast("Backup downloaded"); }
    catch (e) { fail(e); }
  };
  $("restoreBtn").onclick = () => $("restoreFile").click();
  $("restoreFile").onchange = async () => {
    try {
      const file = $("restoreFile").files[0];
      if (!file) return;
      if (file.size > 30000000) throw new Error("Backup too large");
      const text = await file.text();
      // JSON backup, or a CSV archive export (v1.3.0 or v2) detected by extension or content.
      const isCsv = /\.csv$/i.test(file.name) || /^\ufeff?\s*"?number"?\s*,/i.test(text);
      let rows, skipped = 0, kind = "backup";
      if (isCsv) { const r = S.historyCsv(text); rows = r.records; skipped = r.skipped; kind = "CSV"; }
      else rows = S.backup(JSON.parse(text));
      if (!rows.length) throw new Error("No valid observations found" + (skipped ? " (" + skipped + " rows skipped)." : "."));
      const before = data.length, newCount = rows.filter(r => !data.some(a => a.id === r.id)).length;
      const msg = "Merge " + rows.length.toLocaleString() + " validated observations from " + kind + "?\n" + newCount.toLocaleString() + " new, " + (rows.length - newCount).toLocaleString() + " already archived (dates are combined, nothing is deleted)." + (skipped ? "\n" + skipped + " invalid rows will be skipped." : "");
      if (confirm(msg)) {
        await H.restore(rows); await load();
        const m = "Imported " + kind + ": " + rows.length.toLocaleString() + " records merged · archive " + before.toLocaleString() + " → " + data.length.toLocaleString() + (skipped ? " · " + skipped + " skipped" : "");
        status(m); toast(m);
      }
    } catch (e) { fail(e); } finally { $("restoreFile").value = ""; }
  };
  $("clear").onclick = async () => {
    try { if (confirm("Delete all archived observations? Shortlist is unaffected.")) { await H.clear(); await load(); } } catch (e) { fail(e); }
  };

  for (const [k, def] of Object.entries(SH.definitions)) {
    const a = link("", SH.portals[k], ""); a.dataset.shop = k;
    a.append(el("strong", def.name + " ↗"), el("small", def.prefixes.join(" · ")), el("span", "0 archived", "cnt"));
    $("shopLinks").append(a);
  }

  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== "local") return;
    if (c.shortlist) { saved = Array.isArray(c.shortlist.newValue) ? c.shortlist.newValue : []; renderShortlist(); renderOverview(); }
    if (c.livePrefs) { prefs = { ...prefs, ...c.livePrefs.newValue }; load(); }
  });

  /* ---------- navigation: scroll spy, drawer, shortcuts ---------- */
  const navLinks = [...document.querySelectorAll("#sidebar nav a")];
  const spy = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) for (const a of navLinks) a.classList.toggle("active", a.hash === "#" + e.target.id);
  }, { rootMargin: "-20% 0px -70% 0px" });
  for (const s of document.querySelectorAll("main section[id]")) spy.observe(s);
  const closeMenu = () => { $("sidebar").classList.remove("open"); $("menu").setAttribute("aria-expanded", "false"); };
  $("menu").onclick = () => { const open = $("sidebar").classList.toggle("open"); $("menu").setAttribute("aria-expanded", String(open)); };
  for (const a of navLinks) a.addEventListener("click", closeMenu);
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape") { closeDrawer(); closeMenu(); }
    if (ev.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { ev.preventDefault(); $("globalSearch").focus(); }
  });

  /* ---------- first run + context-menu hand-off ---------- */
  (async () => {
    try {
      const x = await chrome.storage.local.get("uiPrefs");
      if (location.hash === "#welcome" || !x.uiPrefs?.welcomed) $("welcome").hidden = false;
    } catch {}
  })();
  $("dismissWelcome").onclick = async () => {
    $("welcome").hidden = true;
    try { const x = await chrome.storage.local.get("uiPrefs"); await chrome.storage.local.set({ uiPrefs: { ...x.uiPrefs, welcomed: true } }); } catch {}
  };
  async function pending() {
    try {
      const x = await chrome.storage.session.get("pendingAnalysis");
      if (!x.pendingAnalysis?.text) return;
      await chrome.storage.session.remove("pendingAnalysis");
      $("anInput").value = x.pendingAnalysis.text;
      analyzeText(x.pendingAnalysis.text);
      document.getElementById("analyzer").scrollIntoView({ behavior: "smooth" });
    } catch {}
  }

  showQuery(); renderGenerated(); renderAnalyzed(); updateEstimate();
  load().then(() => { $("brand").value = prefs.brand || "NABIAD"; showTargets(); pending(); });
  window.addEventListener("focus", pending);
})();
