/* Golden Pattern Number — shared helpers for extension pages (popup + dashboard). */
"use strict";
(() => {
  function el(tag, text, cls, attrs) {
    const e = document.createElement(tag);
    if (text !== undefined && text !== null) e.textContent = text;
    if (cls) e.className = cls;
    if (attrs) for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  }

  function button(label, fn, cls, onError) {
    const b = el("button", label, cls);
    b.type = "button";
    b.addEventListener("click", async ev => {
      try { await fn(ev, b); } catch (e) { (onError || toast)(e.message || String(e)); }
    });
    return b;
  }

  function link(text, url, cls = "btn") {
    const a = el("a", text, cls);
    a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
    return a;
  }

  function tierBadge(a) { return el("span", a.tierLabel || "Standard", "tier tier-" + (a.tier || "standard")); }

  function csv(rows) {
    const esc = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    return "﻿" + rows.map(r => r.map(esc).join(",")).join("\r\n");
  }

  function download(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = el("a");
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  let toastTimer;
  function toast(msg) {
    let t = document.getElementById("gpn-toast");
    if (!t) { t = el("div", "", "toast", { id: "gpn-toast", role: "status", "aria-live": "polite" }); document.body.append(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  async function copy(v) { await navigator.clipboard.writeText(v); toast("Copied " + (String(v).length > 40 ? "to clipboard" : v)); }

  function debounce(fn, ms = 160) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  /** Theme: "dark" (default) | "light" | "system", persisted in chrome.storage.local.uiPrefs. */
  const THEMES = ["dark", "light", "system"]; // dark is the default look
  function applyTheme(theme) { document.documentElement.dataset.theme = THEMES.includes(theme) ? theme : "dark"; }
  async function loadTheme() {
    try { const x = await chrome.storage.local.get("uiPrefs"); const t = THEMES.includes(x.uiPrefs?.theme) ? x.uiPrefs.theme : "dark"; applyTheme(t); return t; }
    catch { applyTheme("dark"); return "dark"; }
  }
  async function cycleTheme() {
    const cur = document.documentElement.dataset.theme || "dark";
    const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
    applyTheme(next);
    try { const x = await chrome.storage.local.get("uiPrefs"); await chrome.storage.local.set({ uiPrefs: { ...x.uiPrefs, theme: next } }); } catch {}
    return next;
  }
  function watchTheme() {
    try { chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && c.uiPrefs) applyTheme(c.uiPrefs.newValue?.theme); }); } catch {}
  }

  globalThis.GPNUI = { el, button, link, tierBadge, csv, download, toast, copy, debounce, applyTheme, loadTheme, cycleTheme, watchTheme, THEMES };
})();
