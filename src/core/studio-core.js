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
  const MAX_RECORDS = 50000, MAX_TEMPLATES = 100, MAX_CANDIDATES = 500000;

  function shopFor(n) { return Object.keys(prefixes).find(k => prefixes[k].includes(n.slice(0, 3))) || null; }

  /**
   * Generate candidates for the options and rank them: historically observed first,
   * then studio score (analysis score + 12 for a sequential middle triple).
   */
  function rank(E, o, archive = []) {
    const ps = [...new Set(o.patterns)], pre = [...new Set(o.prefixes)];
    if (!ps.length || ps.length > MAX_TEMPLATES || !pre.length || pre.some(p => !Object.hasOwn(E.operators, p))) throw new Error("Select 1–" + MAX_TEMPLATES + " templates and valid series.");
    ps.forEach(E.clean);
    const size = E.estimate(pre, ps);
    if (size > MAX_CANDIDATES) throw new Error("This selection would create up to " + size.toLocaleString() + " candidates (limit " + MAX_CANDIDATES.toLocaleString() + "). Pick one series or fewer large templates such as XX ABC ABC.");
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

  /** RFC 4180-ish CSV parser (quotes, escaped quotes, CRLF, BOM). Returns an array of string arrays. */
  function parseCsv(text) {
    const rows = []; let row = [], cell = "", q = false;
    const src = String(text ?? "").replace(/^\ufeff/, "");
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (q) {
        if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && src[i + 1] === "\n") i++;
        row.push(cell); cell = "";
        if (row.some(v => v !== "")) rows.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell);
    if (row.some(v => v !== "")) rows.push(row);
    return rows;
  }

  const SHOP_NAMES = { grameenphone: "gp", gp: "gp", banglalink: "bl", bl: "bl", robi: "robi", "cirkle / airtel": "cirkle", cirkle: "cirkle", airtel: "cirkle", teletalk: "tt", tt: "tt" };

  /**
   * Convert an archive CSV export (v1.3.0 "gpn-observations.csv" or the v2 export) into validated
   * archive records. Columns are found by header name, so extra columns are ignored. Invalid rows
   * are skipped and counted instead of failing the whole file. Returns { records, skipped, total }.
   */
  function historyCsv(text) {
    const rows = parseCsv(text);
    if (!rows.length) throw new Error("CSV file is empty.");
    const head = rows[0].map(h => h.trim().toLowerCase());
    const col = name => head.indexOf(name);
    const iN = col("number"), iShop = col("shop"), iFirst = col("first seen"), iLast = col("last seen"), iUrl = col("source");
    if (iN < 0 || iShop < 0 || iLast < 0) throw new Error("Not a Golden Pattern archive CSV: needs Number, Shop and Last seen columns.");
    if (rows.length - 1 > MAX_RECORDS) throw new Error("CSV exceeds 50,000 rows.");
    const good = []; let skipped = 0;
    for (const r of rows.slice(1)) {
      const n = String(r[iN] || "").replace(/^'/, "").replace(/\D/g, "").replace(/^(?:880|88)(?=01)/, "");
      const shopName = String(r[iShop] || "").trim().toLowerCase();
      const shop = SHOP_NAMES[shopName] || (Object.hasOwn(prefixes, shopName) ? shopName : shopFor(n));
      const lastSeen = Date.parse(r[iLast]);
      const firstSeen = iFirst >= 0 && r[iFirst] ? Date.parse(r[iFirst]) : lastSeen;
      const record = { n, shop, firstSeen, lastSeen, url: iUrl >= 0 ? r[iUrl] : "" };
      try { backup({ schema: "gpn-history-v1", records: [record] }); good.push(record); }
      catch { skipped++; }
    }
    return { records: good.length ? backup({ schema: "gpn-history-v1", records: good }) : [], skipped, total: rows.length - 1 };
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

  globalThis.GPNStudio = { prefixes, hosts, MAX_RECORDS, MAX_TEMPLATES, MAX_CANDIDATES, shopFor, rank, query, backup, historyCsv, parseCsv, shortlist, insights };
})();
