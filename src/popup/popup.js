/* Golden Pattern Number — popup controller. */
"use strict";
(() => {
  const E = globalThis.GPN, S = globalThis.GPNStudio, SH = globalThis.GPNShops, U = globalThis.GPNUI;
  const { el, button, toast } = U;
  const $ = id => document.getElementById(id);
  const PAGE = 25, SHORTLIST_MAX = 1000;
  const TIER_ORDER = Object.fromEntries(E.TIERS.map((t, i) => [t.id, i]));

  let results = [], view = "find", page = 0, busy = false, saved = [];

  /* ---------- setup ---------- */
  $("version").textContent = "v" + chrome.runtime.getManifest().version;
  U.loadTheme(); U.watchTheme();
  $("theme").onclick = async () => toast("Theme: " + await U.cycleTheme());

  function chip(parent, value, checked, label) {
    const l = el("label", null, "chip"), i = el("input");
    i.type = "checkbox"; i.value = value; i.checked = checked;
    l.append(i, document.createTextNode(label));
    parent.append(l);
  }
  for (const [p, o] of Object.entries(E.operators)) chip($("prefixes"), p, p !== "011" && p !== "012", p + " · " + o);
  for (const g of E.LIBRARY) {
    const box = el("div", null, "tgroup"), head = el("div", null, "tgroup-head"), chips = el("div", null, "chips");
    const setAll = v => { for (const c of chips.querySelectorAll("input")) c.checked = v; $("controls").dispatchEvent(new Event("change")); };
    head.append(el("span", g.label), el("span", "", "count"), el("span", g.hint, "muted"), button("All", () => setAll(true), "btn-sm ghost"), button("None", () => setAll(false), "btn-sm ghost"));
    for (const p of g.templates) chip(chips, p, g.id === "classic", p);
    box.append(head, chips); $("templates").append(box);
  }
  for (const [k, def] of Object.entries(SH.definitions)) {
    const a = U.link("", SH.portals[k], "");
    a.append(el("strong", def.name + " ↗"), el("small", def.prefixes.join(" · ")));
    $("shopLinks").append(a);
  }
  const gp = el("a", null, ""); gp.href = "https://www.grameenphone.com/shop/devices/sim"; gp.target = "_blank"; gp.rel = "noopener noreferrer";
  gp.append(el("strong", "GP SIM shop ↗"), el("small", "All GP SIM offers"));
  $("shopLinks").prepend(gp);

  const selected = id => [...$(id).querySelectorAll("input:checked")].map(x => x.value);
  const message = s => { $("status").textContent = s; };

  function config() {
    const prefixes = selected("prefixes");
    if (!prefixes.length) throw new Error("Select at least one prefix.");
    const ps = [...selected("templates"), ...$("custom").value.split(/\n/).map(s => s.trim()).filter(Boolean)];
    ps.forEach(E.clean);
    if (ps.length > S.MAX_TEMPLATES) throw new Error("Use at most " + S.MAX_TEMPLATES + " templates.");
    const contains = $("contains").value.trim();
    if (!/^\d*$/.test(contains)) throw new Error("Contains must be digits only.");
    return { prefixes, ps, contains, brand: $("brand").value };
  }
  function safeConfig() { try { return config(); } catch { return { prefixes: E.ACTIVE_PREFIXES, ps: E.patterns, contains: "", brand: "NABIAD" }; } }

  function updateSummary() {
    const c = safeConfig(), code = E.phoneword($("brand").value);
    $("brandCode").textContent = code ? "Keypad code " + code + (code.length < 3 ? " · needs 3+ letters to score" : "") : "";
    $("prefsSummary").textContent = "· " + c.prefixes.length + " series · " + c.ps.length + " templates · brand " + (code || "—");
    const est = E.estimate(c.prefixes, c.ps);
    $("genEstimate").textContent = "Up to " + est.toLocaleString() + " candidates" + (est > S.MAX_CANDIDATES ? " — over the " + S.MAX_CANDIDATES.toLocaleString() + " limit" : "");
    for (const box of $("templates").querySelectorAll(".tgroup")) box.querySelector(".count").textContent = box.querySelectorAll("input:checked").length + "/" + box.querySelectorAll("input").length;
  }

  /* ---------- rendering ---------- */
  function visibleRows() {
    const q = $("filter").value.trim().toLowerCase(), sort = $("sort").value;
    let rows = q ? results.filter(r => r.n.includes(q.replace(/\D/g, "") || "\u0000") || [...r.hits, ...r.tags].some(t => t.toLowerCase().includes(q)) || (r.note || "").toLowerCase().includes(q)) : results.slice();
    if (sort === "number") rows.sort((a, b) => a.n.localeCompare(b.n));
    else if (sort === "tier") rows.sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || b.score - a.score || a.n.localeCompare(b.n));
    else rows.sort((a, b) => Number(!!b.starred) - Number(!!a.starred) || b.score - a.score || a.n.localeCompare(b.n));
    return rows;
  }

  function tierBar(rows) {
    const bar = $("tierBar"); bar.replaceChildren();
    if (!rows.length) return;
    for (const t of E.TIERS) {
      const n = rows.filter(r => r.tier === t.id).length;
      if (!n) continue;
      const s = el("span", null, null, { title: t.label + ": " + n.toLocaleString() });
      s.style.width = (n / rows.length * 100) + "%"; s.style.background = "var(--tier-" + t.id + ")";
      bar.append(s);
    }
  }

  function emptyState() {
    const d = el("div", null, "empty");
    const msg = {
      find: ["No results yet", "Scan the current tab or paste a list of numbers."],
      generate: ["Ready to generate", "Pick series and templates in Search preferences, then Generate."],
      saved: ["Shortlist is empty", "Save numbers from any result list to keep them here."]
    }[view] || ["Nothing to show", ""];
    if (results.length) { msg[0] = "No rows match the filter"; msg[1] = "Clear the filter to see all results."; }
    d.append(el("b", msg[0]), document.createTextNode(msg[1]));
    return d;
  }

  function render() {
    const rows = visibleRows(), total = rows.length, pages = Math.ceil(total / PAGE);
    page = Math.min(page, Math.max(0, pages - 1));
    $("count").textContent = total.toLocaleString() + " " + (view === "saved" ? "saved" : "results");
    $("savedCount").textContent = saved.length;
    tierBar(rows);
    const box = $("rows"); box.replaceChildren();
    if (!total) box.append(emptyState());
    const maxScore = Math.max(100, ...rows.slice(0, 1).map(r => r.score));
    for (const r of rows.slice(page * PAGE, (page + 1) * PAGE)) box.append(rowView(r, maxScore));
    $("page").textContent = pages ? (page + 1) + " / " + pages : "0 / 0";
    $("prev").disabled = page === 0; $("next").disabled = page + 1 >= pages; $("export").disabled = !total;
  }

  function rowView(r, maxScore) {
    const row = el("div", null, "result" + (E.isExact(r) ? " exact" : "")), info = el("div"), tools = el("div", null, "tools");
    const line = el("div", null, "numline");
    line.append(el("span", E.format(r.n), "number"), U.tierBadge(r));
    info.append(line, el("div", r.operator + " · " + r.score + " pts · " + (r.status || ""), "meta"));
    const tags = el("div", null, "tags");
    for (const h of r.hits) tags.append(el("span", h, "tag mono"));
    for (const p of r.points || []) { const t = el("span", p.tag, "tag"); t.append(el("b", "+" + p.points)); tags.append(t); }
    if (!r.hits.length && !(r.points || []).length) tags.append(el("span", "No special pattern", "tag"));
    info.append(tags);
    const bar = el("div", null, "scorebar"), fill = el("span"); fill.style.width = Math.min(100, r.score / maxScore * 100) + "%"; bar.append(fill); info.append(bar);
    if (r.url && /^https:\/\//.test(r.url)) { const a = U.link("Source page", r.url, "meta"); info.append(a); }

    tools.append(button("Copy", () => U.copy(r.n), "btn-sm"));
    if (view === "saved") {
      const star = button(r.starred ? "★" : "☆", async () => { setSaved(r.n, { starred: !r.starred }); }, "btn-sm star" + (r.starred ? " on" : ""));
      star.title = r.starred ? "Unstar" : "Star (pins to top)";
      const price = el("input", null, null, { type: "number", min: "0", step: ".01", placeholder: "BDT quote", "aria-label": "Seller quote in BDT" });
      price.value = r.price || "";
      price.addEventListener("change", () => setSaved(r.n, { price: price.value }));
      const note = el("input", null, "note", { type: "text", maxlength: "200", placeholder: "Note (seller, area…)", "aria-label": "Note" });
      note.value = r.note || "";
      note.addEventListener("change", () => setSaved(r.n, { note: note.value.slice(0, 200) }));
      tools.append(star, button("Remove", async () => { saved = saved.filter(x => x.n !== r.n); await persist(); load("saved"); }, "btn-sm danger"), price, note);
    } else {
      const isSaved = saved.some(x => x.n === r.n);
      tools.append(button(isSaved ? "Saved ✓" : "Save", async b => {
        if (saved.some(x => x.n === r.n)) return;
        if (saved.length >= SHORTLIST_MAX) throw new Error("Shortlist limit: 1,000.");
        saved.push({ n: r.n, status: r.status, url: r.url || "", price: "", note: "", starred: false, addedAt: Date.now() });
        await persist(); b.textContent = "Saved ✓"; $("savedCount").textContent = saved.length;
      }, "btn-sm"));
    }
    row.append(info, tools);
    return row;
  }

  async function setSaved(n, patch) {
    const item = saved.find(x => x.n === n);
    if (!item) return;
    Object.assign(item, patch);
    await persist();
    if (view === "saved") load("saved");
  }

  async function persist() { await chrome.storage.local.set({ shortlist: saved }); }

  /** Re-analyse saved numbers with the current preferences so tiers/tags stay current. */
  function load(v) {
    if (v !== "saved") return;
    const c = safeConfig();
    results = saved.map(s => ({ ...E.analyze(s.n, c.ps, c.brand), ...pick(s) }));
    render();
  }
  const pick = s => ({ status: s.status || "Saved", url: s.url || "", price: s.price || "", note: s.note || "", starred: !!s.starred, addedAt: s.addedAt });

  function switchView(v) {
    if (busy) return;
    view = v;
    for (const b of document.querySelectorAll(".tabs button")) { const on = b.dataset.view === v; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); }
    for (const s of document.querySelectorAll(".view")) s.hidden = s.id !== v;
    $("controls").hidden = v === "saved" || v === "shops";
    $("results").hidden = v === "shops";
    page = 0; results = [];
    message(v === "saved" ? "Stored on this browser only." : "Choose an action.");
    if (v === "saved") load("saved"); else render();
  }

  function run(numbers, c, status, url = "", scan = false) {
    const t0 = performance.now(), rows = [];
    for (const n of numbers) {
      if (!c.prefixes.includes(n.slice(0, 3)) || !n.includes(c.contains)) continue;
      const a = E.analyze(n, c.ps, c.brand);
      if (scan && $("exact").checked && !E.isExact(a)) continue;
      rows.push({ ...a, status, url });
    }
    results = rows; page = 0; render();
    message(numbers.length.toLocaleString() + " unique numbers checked in " + Math.round(performance.now() - t0) + " ms · " + status + ". No stock or price verification.");
  }

  async function guard(fn) {
    if (busy) return;
    busy = true; document.body.classList.add("busy");
    try { await fn(); } catch (e) { message(e.message); } finally { busy = false; document.body.classList.remove("busy"); }
  }

  /* ---------- actions ---------- */
  $("scan").onclick = () => guard(async () => {
    const c = config();
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https?:/.test(tab.url || "")) throw new Error("Open a public HTTP(S) SIM listing first.");
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({ text: (window.getSelection()?.toString().trim() || document.body?.innerText || "").slice(0, 2000000), url: location.origin + location.pathname })
    });
    if (!r?.result) throw new Error("Page not accessible. Paste the public number list instead.");
    run(E.extract(r.result.text), c, "Page text · unverified", r.result.url, true);
  });
  $("paste").onclick = () => guard(() => run(E.extract($("input").value.slice(0, 2000000)), config(), "Pasted · unverified", "", true));
  $("generateBtn").onclick = () => guard(() => {
    const c = config();
    if (!c.ps.length) throw new Error("Select or add a template.");
    const size = E.estimate(c.prefixes, c.ps);
    if (size > S.MAX_CANDIDATES) throw new Error("Up to " + size.toLocaleString() + " candidates — over the " + S.MAX_CANDIDATES.toLocaleString() + " limit. Select fewer series or large templates (e.g. XX ABC ABC).");
    run(E.generate(c.prefixes, c.ps), c, "Generated · not stock");
  });
  $("prev").onclick = () => { page--; render(); };
  $("next").onclick = () => { page++; render(); };
  $("filter").addEventListener("input", U.debounce(() => { page = 0; render(); }, 120));
  $("sort").onchange = () => { page = 0; render(); };
  $("allT").onclick = () => { for (const c of $("templates").querySelectorAll("input")) c.checked = true; $("controls").dispatchEvent(new Event("change")); };
  $("noneT").onclick = () => { for (const c of $("templates").querySelectorAll("input")) c.checked = false; $("controls").dispatchEvent(new Event("change")); };

  $("clearSaved").onclick = () => guard(async () => {
    if (!saved.length || !confirm("Clear all " + saved.length + " saved numbers?")) return;
    saved = []; await persist(); load("saved");
  });
  $("exportJson").onclick = () => U.download("golden-pattern-shortlist.json", JSON.stringify({ schema: "gpn-shortlist-v1", createdAt: new Date().toISOString(), items: saved }, null, 1), "application/json");
  $("importJson").onclick = () => $("importFile").click();
  $("importFile").onchange = () => guard(async () => {
    try {
      const f = $("importFile").files[0];
      if (!f) return;
      if (f.size > 2000000) throw new Error("File too large.");
      const items = S.shortlist(JSON.parse(await f.text()));
      const map = new Map(saved.map(s => [s.n, s]));
      for (const it of items) map.set(it.n, { ...it, ...(map.get(it.n) || {}), note: map.get(it.n)?.note || it.note, price: map.get(it.n)?.price || it.price });
      const merged = [...map.values()].slice(0, SHORTLIST_MAX);
      saved = merged; await persist(); load("saved");
      message("Merged " + items.length + " items · shortlist now " + saved.length + ".");
    } finally { $("importFile").value = ""; }
  });
  $("export").onclick = () => {
    const rows = visibleRows();
    U.download("golden-pattern-numbers.csv", U.csv([
      ["Number (text)", "Operator", "Tier", "Score", "Templates", "Pattern tags", "Status", "Seller quote BDT", "Note", "Source"],
      ...rows.map(r => ["'" + r.n, r.operator, r.tierLabel, r.score, r.hits.join(" | "), r.tags.join(" | "), r.status, r.price || "", r.note || "", r.url || ""])
    ]), "text/csv;charset=utf-8");
  };
  for (const b of document.querySelectorAll(".tabs button")) b.onclick = () => switchView(b.dataset.view);
  $("dashboard").onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("src/dashboard/dashboard.html") });

  /* ---------- preferences ---------- */
  $("controls").addEventListener("change", async () => {
    updateSummary();
    try {
      const c = config();
      await chrome.storage.local.set({ livePrefs: { enabled: $("liveEnabled").checked, brand: c.brand, contains: c.contains, prefixes: c.prefixes, selected: selected("templates"), custom: $("custom").value, ps: c.ps } });
    } catch (e) {
      message(e.message);
      if (!$("liveEnabled").checked) {
        const x = await chrome.storage.local.get("livePrefs");
        await chrome.storage.local.set({ livePrefs: { ...x.livePrefs, enabled: false } });
      }
    }
  });
  $("brand").addEventListener("input", updateSummary);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.shortlist) {
      saved = Array.isArray(changes.shortlist.newValue) ? changes.shortlist.newValue : [];
      $("savedCount").textContent = saved.length;
      if (view === "saved") load("saved");
    }
  });

  (async () => {
    try {
      const x = await chrome.storage.local.get(["shortlist", "livePrefs"]);
      saved = Array.isArray(x.shortlist) ? x.shortlist : [];
      const p = x.livePrefs;
      if (p) {
        $("liveEnabled").checked = p.enabled !== false;
        $("brand").value = p.brand ?? "NABIAD";
        $("contains").value = p.contains ?? "";
        $("custom").value = p.custom ?? "";
        if (Array.isArray(p.prefixes)) for (const e of $("prefixes").querySelectorAll("input")) e.checked = p.prefixes.includes(e.value);
        if (Array.isArray(p.selected)) for (const e of $("templates").querySelectorAll("input")) e.checked = p.selected.includes(e.value);
      }
    } catch (e) { message("Local storage unavailable: " + e.message); }
    updateSummary(); render();
  })();
})();
