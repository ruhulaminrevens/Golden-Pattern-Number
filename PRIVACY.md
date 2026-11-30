# Privacy

Golden Pattern Number is local-first. It has no servers, accounts, analytics or remote code.

| Data | Where it lives | Leaves the browser? |
|---|---|---|
| Observed shop numbers (archive, max 50,000) | IndexedDB in this browser profile | No |
| Shortlist, notes, seller quotes | `chrome.storage.local` | No |
| Preferences and theme | `chrome.storage.local` | No |
| Right-click selected text | `chrome.storage.session` until the dashboard reads it | No |

**Permissions:** `activeTab` and `scripting` (scan the current tab only when you press *Scan current tab*), `storage` (the data above), `contextMenus` (the right-click analyzer). Content scripts run only on the official operator SIM pages listed in `manifest.json`.

**What it never does:** book, buy or reserve numbers; submit search forms; call hidden operator APIs; read cross-origin frames, images or canvas; upload backups.

Exports (CSV/JSON) are files you download yourself. Keep them private: they contain the numbers you looked at.
