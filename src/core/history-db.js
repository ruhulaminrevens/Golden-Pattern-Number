/* Golden Pattern Number — local IndexedDB archive of observed shop numbers (max 50,000). */
"use strict";
(() => {
  const LIMIT = 50000, DB = "gpn-history", STORE = "numbers";
  const names = { gp: "Grameenphone", bl: "Banglalink", robi: "Robi", cirkle: "Cirkle / Airtel", tt: "Teletalk" };
  let pending;

  function open() {
    if (!pending) pending = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        const s = r.result.createObjectStore(STORE, { keyPath: "id" });
        s.createIndex("lastSeen", "lastSeen");
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => { pending = null; reject(r.error); };
    });
    return pending;
  }

  function valid(shop, n) { return Object.hasOwn(names, shop) && /^01[1-9]\d{8}$/.test(n); }

  /** Evict the oldest (by lastSeen) observations above LIMIT inside the same transaction. */
  function trim(store) {
    const count = store.count();
    count.onsuccess = () => {
      let extra = count.result - LIMIT;
      if (extra <= 0) return;
      const cursor = store.index("lastSeen").openCursor();
      cursor.onsuccess = () => {
        const cur = cursor.result;
        if (cur && extra-- > 0) { cur.delete(); cur.continue(); }
      };
    };
  }

  function run(mode, body) {
    return open().then(db => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode), store = tx.objectStore(STORE);
      let result;
      body(store, v => { result = v; });
      tx.oncomplete = () => resolve(result);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error("Archive transaction failed"));
    }));
  }

  /** Upsert up to 500 numbers from one shop batch, keeping firstSeen. */
  function write(shop, nums, url, now = Date.now()) {
    if (!Object.hasOwn(names, shop)) return Promise.reject(new Error("Invalid shop"));
    const batch = [...new Set(nums)].filter(n => valid(shop, n)).slice(0, 500);
    return run("readwrite", (store, done) => {
      let remaining = batch.length;
      if (!remaining) { trim(store); done(true); return; }
      for (const n of batch) {
        const id = shop + ":" + n, r = store.get(id);
        r.onsuccess = () => {
          store.put({ id, n, shop, url, firstSeen: r.result?.firstSeen ?? now, lastSeen: now });
          if (--remaining === 0) { trim(store); done(true); }
        };
      }
    });
  }

  function read() {
    return run("readonly", (store, done) => { const r = store.getAll(); r.onsuccess = () => done(r.result); });
  }

  function count() {
    return run("readonly", (store, done) => { const r = store.count(); r.onsuccess = () => done(r.result); });
  }

  function clear() { return run("readwrite", store => { store.clear(); }); }

  /** Merge validated backup rows, preserving earliest firstSeen / latest lastSeen and newest URL. */
  function restore(records) {
    return run("readwrite", store => {
      let remaining = records.length;
      if (!remaining) { trim(store); return; }
      for (const row of records) {
        const r = store.get(row.id);
        r.onsuccess = () => {
          const old = r.result;
          store.put({
            ...row,
            url: old && old.lastSeen > row.lastSeen ? old.url : row.url,
            firstSeen: Math.min(old?.firstSeen ?? row.firstSeen, row.firstSeen),
            lastSeen: Math.max(old?.lastSeen ?? row.lastSeen, row.lastSeen)
          });
          if (--remaining === 0) trim(store);
        };
      }
    });
  }

  globalThis.GPNHistory = { LIMIT, names, valid, write, read, count, clear, restore };
})();
