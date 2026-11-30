# Architecture

Golden Pattern Number is a dependency-free Manifest V3 extension. Every script is plain JavaScript that registers one namespace on `globalThis`, so the same core files run in the popup, dashboard, content script, service worker, Web Worker and Node tests without a build step.

```
manifest.json
assets/icons/                 icon.svg + 16/32/48/128 PNG
src/
  core/                       pure logic, no DOM at load time
    engine.js        GPN          templates, extraction, matching, generation, scoring, tiers
    studio-core.js   GPNStudio    Pattern Studio ranking, shop queries, backup/shortlist validation, insights
    target-core.js   GPNTarget    brand quick targets
    live-core.js     GPNLiveCore  batch signature, LRU session history, ranking
    shop-adapters.js GPNShops     route identification, portals, visible-number + refresh-control detection
    history-db.js    GPNHistory   IndexedDB archive (50,000, LRU by lastSeen)
    ui-kit.js        GPNUI        DOM helpers, CSV/download, toast, theme (extension pages only)
  styles/tokens.css           shared design tokens (dark / light / system)
  background/service-worker.js badge, validated archive writes, context menu, shortcut, welcome tab
  content/live-panel.js       live panel on official shop number pages (closed shadow DOM)
  popup/                      popup.html / .css / .js
  dashboard/                  dashboard.html / .css / .js + studio-worker.js (Web Worker)
tests/                        node:test suites (engine, studio, shops, manifest integrity)
scripts/                      check.mjs (static safety), package.mjs (zip), e2e.mjs (Playwright)
```

## Data flow

1. **Shop page → live panel.** `live-panel.js` identifies the route with `GPNShops.identify`, reads visible SIM options (or compact number-only text), analyses each number with `GPN.analyze`, outlines matches and renders the panel.
2. **Live panel → archive.** Each changed batch is sent as `GPN_ARCHIVE`. The service worker re-validates the sender (top frame, HTTPS, supported route, same shop, shop prefixes) before `GPNHistory.write`.
3. **Dashboard.** Reads the archive, analyses it in `studio-worker.js` with the current preferences, then renders analytics, the ranked table, the drawer and Pattern Studio. Generation also runs in the worker; if a worker cannot start, the same functions run on the main thread.
4. **Preferences and shortlist** live in `chrome.storage.local` and update every open view through `storage.onChanged`.

## Scoring

`GPN.analyze(n, templates, brand)` returns `{ hits, tags, points, score, tier, tierLabel, operator }`. Score is the sum of `points`; `GPN.SCORE_GUIDE` documents each signal and a test keeps the guide in sync with the engine. Tiers are display labels over the score (Legend 100+, Diamond 65+, Gold 40+, Silver 20+). Scores are not probabilities or prices.

## Safety rules (enforced by `npm run check` and tests)

- No `eval`, `new Function`, `fetch`, XHR, `innerHTML` assignment or remote scripts in extension code.
- Strict extension-page CSP (`script-src 'self'`), no inline scripts.
- Permissions limited to `activeTab`, `scripting`, `storage`, `contextMenus`; no host permissions.
- Refresh automation only clicks one uniquely named or user-linked control, bounded by attempts and delay, and stops on a hidden tab, a match or an unchanged list.
