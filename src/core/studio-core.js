/* Golden Pattern Number — Pattern Studio ranking, shop queries and backup validation (pure). */
"use strict";
(() => {
  const prefixes = { gp: ["013", "017"], bl: ["014", "019"], robi: ["018"], cirkle: ["016"], tt: ["015"] };
  const hosts = {
    gp: ["grameenphone.com", "www.grameenphone.com"],
    bl: ["d2c.banglalink.net"],
    robi: ["robi.com.bd", "www.robi.com.bd"],
    cirkle: ["cirkle.digital", "www.cirkle.digital", "bd.airtel.com", "www.bd.airtel.com"],
    tt: ["sim.teletalk.com.bd"]
  };
  const MAX_RECORDS = 50000;

  function shopFor(n) { return Object.keys(prefixes).find(k => prefixes[k].includes(n.slice(0, 3))) || null; }

  /**
   * Generate candidates for the options and rank them: historically observed first,
   * then studio score (analysis score + 12 for a sequential middle triple).
   */
  function rank(E, o, archive = []) {
    const ps = [...new Set(o.patterns)], pre = [...new Set(o.prefixes)];
    if (!ps.length || ps.length > 30 || !pre.length || pre.some(p => !Object.hasOwn(E.operators, p))) throw new Error("Select 1–30 templates and valid series.");
    ps.forEach(E.clean);
    const middle = o.middle || "", suffix = o.suffix || "", digits = o.digits || "";
    if (!/^(\d{2})?$/.test(middle) || !/^\d{0,8}$/.test(suffix) || !/^\d{0,10}$/.test(digits)) throw new Error("Invalid middle, ending or allowed digits.");
    const known = new Set(archive.map(r => r.n));
    const allowed = digits ? new Set(digits) : null;
    const rows = [];
    for (const n of E.generate(pre, ps)) {
      if (middle && n.slice(3, 5) !== middle) continue;
      if (!n.endsWith(suffix)) continue;
      if (allowed && ![...n.slice(3)].every(d => allowed.has(d))) continue;
      const r = E.analyze(n, ps, o.brand);
      const d = [...n.slice(5, 8)].map(Number), step = d[1] - d[0];
      const sequence = Math.abs(step) === 1 && d[2] - d[1] === step;
      rows.push({ ...r, observed: known.has(n), studioScore: r.score + (sequence ? 12 : 0), sequence });
    }
    return rows.sort((a, b) => Number(b.observed) - Number(a.observed) || b.studioScore - a.studioScore || a.n.localeCompare(b.n));
  }

  /** How to type a full number into each operator's own search field. */
  function query(n, shop) {
    if (!/^01[1-9]\d{8}$/.test(n) || !prefixes[shop]?.includes(n.slice(0, 3))) return null;
    if (shop === "bl") return { prefix: n.slice(0, 5), value: n.slice(-6), note: "Select the matching 5-digit prefix, then search the last 6 digits." };
    if (shop === "robi" || shop === "cirkle") return { prefix: n.slice(0, 3), value: n.slice(3), note: "Search the 8 digits after the operator prefix." };
    return { prefix: n.slice(0, 3), value: n, note: "Compare against the visible list; targeted search field not verified." };
  }

  /** Validate a gpn-history-v1 backup and merge duplicates. Throws on any invalid record. */
  function backup(obj) {
    if (obj?.schema !== "gpn-history-v1" || !Array.isArray(obj.records) || obj.records.length > MAX_RECORDS) throw new Error("Invalid backup or exceeds 50,000 records.");
    const map = new Map();
    for (const r of obj.records) {
      if (!r || !/^01[1-9]\d{8}$/.test(r.n) || !prefixes[r.shop]?.includes(r.n.slice(0, 3)) ||
        !Number.isFinite(r.firstSeen) || !Number.isFinite(r.lastSeen) || r.firstSeen < 0 ||
        r.lastSeen < r.firstSeen || r.lastSeen > 8640000000000000) throw new Error("Invalid observation.");
      const m = /^https:\/\/([a-z0-9.-]+)(:8443)?(\/[^?#\s]*)?(?:[?#].*)?$/i.exec(String(r.url || ""));
      if (!m || !hosts[r.shop].includes(m[1].toLowerCase()) || (m[2] && r.shop !== "tt")) throw new Error("Invalid source URL.");
      const id = r.shop + ":" + r.n, old = map.get(id);
      map.set(id, {
        id, n: r.n, shop: r.shop,
        url: old && old.lastSeen > r.lastSeen ? old.url : "https://" + m[1] + (m[2] || "") + (m[3] || "/"),
        firstSeen: Math.min(old?.firstSeen ?? r.firstSeen, r.firstSeen),
        lastSeen: Math.max(old?.lastSeen ?? r.lastSeen, r.lastSeen)
      });
    }
    return [...map.values()];
  }

  /** Validate a gpn-shortlist-v1 file. Returns clean shortlist rows (max 1000). */
  function shortlist(obj) {
    if (obj?.schema !== "gpn-shortlist-v1" || !Array.isArray(obj.items) || obj.items.length > 1000) throw new Error("Invalid shortlist file or more than 1,000 items.");
    const out = new Map();
    for (const r of obj.items) {
      if (!r || !/^01[1-9]\d{8}$/.test(r.n)) throw new Error("Invalid shortlist number.");
      if (out.has(r.n)) continue; // first occurrence wins
      const price = r.price === undefined || r.price === "" ? "" : String(r.price);
      if (price && !/^\d{1,9}(\.\d{1,2})?$/.test(price)) throw new Error("Invalid price for " + r.n);
      out.set(r.n, {
        n: r.n, price,
        note: String(r.note ?? "").slice(0, 200),
        starred: r.starred === true,
        addedAt: Number.isFinite(r.addedAt) ? r.addedAt : Date.now(),
        status: String(r.status ?? "Imported").slice(0, 60),
        url: /^https:\/\//.test(String(r.url || "")) ? String(r.url).replace(/[?#].*$/, "") : ""
      });
    }
    return [...out.values()];
  }

  /** Aggregate archive rows (already analysed) into dashboard analytics. */
  function insights(rows, now = Date.now(), days = 14) {
    const byShop = {}, byTier = {}, byTag = {}, daily = new Array(days).fill(0);
    const dayMs = 86400000, start = Math.floor(now / dayMs) * dayMs - (days - 1) * dayMs;
    for (const r of rows) {
      byShop[r.shop] = (byShop[r.shop] || 0) + 1;
      byTier[r.tier] = (byTier[r.tier] || 0) + 1;
      for (const t of r.tags) byTag[t] = (byTag[t] || 0) + 1;
      const i = Math.floor((r.lastSeen - start) / dayMs);
      if (i >= 0 && i < days) daily[i]++;
    }
    const topTags = Object.entries(byTag).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
    return { byShop, byTier, topTags, daily, start };
  }

  globalThis.GPNStudio = { prefixes, hosts, MAX_RECORDS, shopFor, rank, query, backup, shortlist, insights };
})();
