/* Golden Pattern Number — live panel helpers (pure, testable). */
"use strict";
globalThis.GPNLiveCore = {
  /** Order-independent signature of a batch of rows, used to detect a changed list. */
  signature(rows) {
    return [...new Set(rows.map(r => r.n))].sort().join("|");
  },
  /** Insert/refresh rows into an LRU Map keyed by number, keeping firstSeen and capping at limit. */
  merge(history, rows, now, limit = 500) {
    for (const r of rows) {
      const old = history.get(r.n);
      history.delete(r.n);
      history.set(r.n, { ...r, firstSeen: old?.firstSeen ?? now, lastSeen: now });
    }
    while (history.size > limit) history.delete(history.keys().next().value);
    return history;
  },
  /** Exact matches first, then score, then number. */
  rank(rows, exact) {
    return [...rows].sort((a, b) => Number(exact(b)) - Number(exact(a)) || b.score - a.score || a.n.localeCompare(b.n));
  }
};
