/* Golden Pattern Number — MV3 service worker: badge, archive writes, dashboard, context menu, shortcuts. */
importScripts("../core/history-db.js", "../core/shop-adapters.js");
"use strict";

const DASHBOARD = "src/dashboard/dashboard.html";
const openDashboard = (hash = "") => chrome.tabs.create({ url: chrome.runtime.getURL(DASHBOARD) + hash }).catch(() => {});

chrome.runtime.onInstalled.addListener(details => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "gpn-analyze", title: "Analyze numbers with Golden Pattern", contexts: ["selection"] });
  });
  if (details.reason === "install") openDashboard("#welcome");
});

chrome.contextMenus.onClicked.addListener(info => {
  if (info.menuItemId !== "gpn-analyze") return;
  const text = String(info.selectionText || "").slice(0, 200000);
  chrome.storage.session.set({ pendingAnalysis: { text, at: Date.now() } })
    .then(() => openDashboard("#analyzer"))
    .catch(() => openDashboard("#analyzer"));
});

chrome.commands?.onCommand.addListener(cmd => { if (cmd === "open-dashboard") openDashboard(); });

chrome.runtime.onMessage.addListener((m, s, reply) => {
  switch (m?.type) {
    case "GPN_LIVE_BADGE": {
      const n = Number(m.count);
      if (!s.tab?.id || !Number.isInteger(n) || n < 0) return;
      chrome.action.setBadgeText({ tabId: s.tab.id, text: n ? String(Math.min(99, n)) + (n > 99 ? "+" : "") : "" }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ tabId: s.tab.id, color: "#0a9a61" }).catch(() => {});
      return;
    }
    case "GPN_OPEN_DASHBOARD":
      if (s.tab) openDashboard();
      return;
    case "GPN_ARCHIVE": {
      // Only accept batches from the top frame of a supported HTTPS shop route, for that shop's prefixes.
      let url;
      try { url = new URL(s.url || s.tab?.url || ""); } catch { reply({ ok: false }); return; }
      const shop = GPNShops.identify(url.hostname, url.pathname);
      if (!s.tab || s.frameId !== 0 || url.protocol !== "https:" || !shop || shop !== m.shop || !Array.isArray(m.nums)) { reply({ ok: false }); return; }
      const prefixes = GPNShops.definitions[shop].prefixes;
      const nums = m.nums.filter(n => typeof n === "string" && prefixes.includes(n.slice(0, 3)));
      GPNHistory.write(shop, nums, url.origin + url.pathname)
        .then(() => reply({ ok: true }))
        .catch(e => reply({ ok: false, error: String(e) }));
      return true;
    }
  }
});

chrome.tabs.onUpdated.addListener((id, change) => {
  if (change.status === "loading" || change.url) chrome.action.setBadgeText({ tabId: id, text: "" }).catch(() => {});
});
